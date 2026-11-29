// Import en deux temps : un aperçu sans écriture, puis une confirmation qui
// renvoie le même fichier et applique tout, ou rien.
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import { createHash } from 'node:crypto';
import { Actor, writeAudit } from '../common/audit.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AdminRole, ImportJob } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ERROR_COLUMN, headerKey } from './catalog-columns.js';
import { loadCatalog } from './catalog-context.js';
import { addTable, toBuffer } from './cells.js';
import { addMeta } from './exports.service.js';
import { applyPlan, type Applied } from './import-apply.js';
import { buildPlan, type ImportError, type Plan } from './import-plan.js';
import { parseWorkbook, type ParsedSheet } from './parse.js';
import { buildTemplate } from './template.js';
import { FileRefused } from './zip-guard.js';

export const PREVIEW_MINUTES = 30;
const HISTORY = 20;
// 5 000 lignes : quelques dizaines de secondes sous le verrou du catalogue.
const TRANSACTION = { maxWait: 30_000, timeout: 600_000 };

export interface Author {
  actor: Actor;
  role: AdminRole;
  name: string;
}

export interface Upload {
  name: string;
  content: Buffer;
}

const sha256 = (content: Buffer) =>
  createHash('sha256').update(content).digest('hex');

const json = (value: unknown) => value as Prisma.InputJsonValue;

function view(job: ImportJob) {
  return {
    id: job.id,
    createdAt: job.createdAt,
    userName: job.userName,
    fileName: job.fileName,
    status: job.status,
    counts: job.counts,
    result: job.result,
  };
}

@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}

  async template(familyId: string, role: AdminRole) {
    const catalog = await loadCatalog(this.prisma);
    const family = catalog.categories.get(familyId);
    if (family?.type !== 'FAMILY') {
      throw new BadRequestException('Choisissez une famille.');
    }
    return {
      family: catalog.rootOf(familyId).slug,
      content: await buildTemplate(catalog, familyId, role === 'ADMIN'),
    };
  }

  /** Analyse sans rien écrire dans le catalogue. */
  async preview(file: Upload, author: Author) {
    const hash = sha256(file.content);
    const sheets = await this.read(file, author, hash);
    const plan = await this.prisma.$transaction(
      (tx) => buildPlan(tx, sheets, author.role),
      TRANSACTION,
    );
    await this.expireOld();
    const job = await this.prisma.$transaction(async (tx) => {
      const created = await tx.importJob.create({
        data: {
          userId: author.actor.actorId,
          userName: author.name,
          fileName: file.name,
          sha256: hash,
          counts: json(plan.counts),
          errors: json(plan.errors),
          sheets: json(sheets),
          expiresAt: new Date(Date.now() + PREVIEW_MINUTES * 60_000),
        },
      });
      await this.audit(tx, author, 'IMPORT_PREVIEWED', created.id, {
        sha256: hash,
        fileName: file.name,
        ...plan.counts,
      });
      return created;
    });
    return {
      previewId: job.id,
      expiresAt: job.expiresAt,
      fileName: job.fileName,
      sha256: hash,
      counts: plan.counts,
      errors: plan.errors,
    };
  }

  async confirm(
    id: string,
    file: Upload,
    updateStock: boolean,
    author: Author,
  ) {
    const job = await this.own(id, author);
    const hash = sha256(file.content);
    if (job.sha256 !== hash) {
      throw new ConflictException(
        'Ce fichier n’est pas celui de l’aperçu : relancez l’aperçu.',
      );
    }
    if (job.status === 'APPLIED') {
      // Double envoi : on rend le même résultat, sans rien refaire.
      return view(job);
    }
    this.checkAlive(job);
    if ((job.counts as { errors: number }).errors > 0) {
      throw new ConflictException(
        'Corrigez les erreurs du fichier avant d’importer.',
      );
    }
    const sheets = await this.read(file, author, hash);
    const reference = `IMPORT-${job.id.slice(-8).toUpperCase()}`;

    return this.prisma.$transaction(async (tx) => {
      // Le verrou du catalogue : rien ne change entre contrôle et écriture.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('categories'))`;
      const { count } = await tx.importJob.updateMany({
        where: { id, status: 'PREVIEWED' },
        data: { status: 'APPLIED', appliedAt: new Date() },
      });
      if (!count) {
        return view(await tx.importJob.findUniqueOrThrow({ where: { id } }));
      }
      const plan: Plan = await buildPlan(tx, sheets, author.role);
      if (plan.errors.length) {
        // Le catalogue a changé depuis l'aperçu : tout est annulé.
        throw new ConflictException({
          statusCode: 409,
          message:
            'Le catalogue a changé depuis l’aperçu : rien n’a été importé. Relancez l’aperçu.',
          errors: { file: plan.errors[0].message },
        });
      }
      const applied: Applied = await applyPlan(tx, plan, {
        actor: author.actor,
        reference,
        updateStock,
      });
      const result = {
        reference,
        updateStock,
        created: applied.created,
        updated: applied.updated,
        stockMovements: applied.stockMovements,
      };
      const done = await tx.importJob.update({
        where: { id },
        data: {
          counts: json(plan.counts),
          result: json(result),
          productIds: applied.productIds,
          // Le contenu du fichier n'est plus utile.
          sheets: Prisma.DbNull,
        },
      });
      await this.audit(tx, author, 'IMPORT_APPLIED', id, {
        sha256: hash,
        fileName: job.fileName,
        ...plan.counts,
        ...result,
      });
      return view(done);
    }, TRANSACTION);
  }

  /** Les valeurs envoyées, avec la colonne « Erreur » et les fautes en rouge. */
  async errorsFile(id: string, author: Author): Promise<Buffer> {
    const job = await this.own(id, author);
    this.checkAlive(job);
    const sheets = job.sheets as unknown as ParsedSheet[] | null;
    if (!sheets) {
      throw new GoneException('Ce fichier n’est plus disponible.');
    }
    const errors = job.errors as unknown as ImportError[];
    const workbook = new ExcelJS.Workbook();
    const meta: [string, string][] = [];
    const red: ExcelJS.Fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF4B6A6' },
    };
    for (const sheet of sheets) {
      const kept = sheet.headers
        .map((header, index) => ({ header, index }))
        .filter(
          (column) => headerKey(column.header) !== headerKey(ERROR_COLUMN),
        );
      const own = errors.filter((error) => error.sheet === sheet.name);
      // Les erreurs d'en-tête (ligne 1) vont sur la première ligne.
      const lines = sheet.rows.map((row, i) => ({
        row,
        found: own.filter(
          (error) => error.line === row.line || (i === 0 && error.line === 1),
        ),
      }));
      const last = sheet.rows.at(-1)?.line ?? 1;
      const grid = Array.from({ length: last - 1 }, (_, i) => {
        const entry = lines.find((line) => line.row.line === i + 2);
        return [
          ...kept.map((column) => entry?.row.cells[column.index] ?? null),
          entry?.found
            .map((error) =>
              error.column
                ? `${error.column} : ${error.message}`
                : error.message,
            )
            .join('\n') || null,
        ];
      });
      const table = addTable(
        workbook,
        sheet.name,
        [
          ...kept.map((column) => ({
            header: column.header,
            format: 'text' as const,
          })),
          { header: ERROR_COLUMN },
        ],
        grid,
      );
      table.getColumn(kept.length + 1).alignment = { wrapText: true };
      table.getColumn(kept.length + 1).width = 60;
      for (const { row, found } of lines) {
        for (const error of found) {
          const at = kept.findIndex(
            (column) => headerKey(column.header) === headerKey(error.column),
          );
          if (at >= 0) {
            table.getRow(row.line).getCell(at + 1).fill = red;
          }
          table.getRow(row.line).getCell(kept.length + 1).fill = red;
        }
      }
      if (sheet.familyId) {
        meta.push([table.name, sheet.familyId]);
      }
    }
    addMeta(workbook, meta);
    return toBuffer(workbook);
  }

  async history() {
    await this.expireOld();
    const jobs = await this.prisma.importJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: HISTORY,
      omit: { sheets: true, errors: true },
    });
    return jobs.map((job) => view(job as ImportJob));
  }

  /** Taille ou contenu refusé : journalisé, puis expliqué. */
  private async read(file: Upload, author: Author, hash: string) {
    try {
      return await parseWorkbook(file.content);
    } catch (error) {
      if (!(error instanceof FileRefused)) {
        throw error;
      }
      await this.audit(this.prisma, author, 'IMPORT_REFUSED', hash, {
        sha256: hash,
        fileName: file.name,
        reason: error.message,
      });
      throw new BadRequestException({
        message: error.message,
        errors: { file: error.message },
      });
    }
  }

  private async own(id: string, author: Author) {
    const job = await this.prisma.importJob.findUnique({ where: { id } });
    // L'aperçu d'un autre n'existe pas.
    if (!job || job.userId !== author.actor.actorId) {
      throw new NotFoundException('Aperçu introuvable.');
    }
    return job;
  }

  private checkAlive(job: ImportJob) {
    if (
      job.status === 'EXPIRED' ||
      (job.status === 'PREVIEWED' && job.expiresAt <= new Date())
    ) {
      throw new GoneException('Aperçu expiré : envoyez à nouveau le fichier.');
    }
  }

  private expireOld() {
    return this.prisma.importJob.updateMany({
      where: { status: 'PREVIEWED', expiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED', sheets: Prisma.DbNull },
    });
  }

  private audit(
    tx: Prisma.TransactionClient,
    author: Author,
    action: string,
    id: string,
    after: object,
  ) {
    return writeAudit(tx, author.actor, action, 'ImportJob', id, { after });
  }
}
