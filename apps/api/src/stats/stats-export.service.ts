import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { addTable, toBuffer, type CellValue } from '../excel/cells.js';
import type { RankedRow, StatsReport } from './admin-stats.service.js';

const rowsOf = (rows: RankedRow[]): CellValue[][] =>
  rows.map((row) => [row.label, row.quantity ?? null, Number(row.value)]);

@Injectable()
export class StatsExportService {
  async workbook(
    report: StatsReport,
    period: { from: string; to: string },
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();

    addTable(
      workbook,
      'Résumé',
      [{ header: 'Indicateur' }, { header: 'Valeur' }],
      [
        ['Période', `${period.from} au ${period.to}`],
        ['Chiffre d’affaires (DT)', Number(report.totals.revenue)],
        ['Commandes', report.totals.orderCount],
        ['Commandes annulées', report.totals.cancelledCount],
        ['Commandes retournées', report.totals.returnedCount],
        ['Articles vendus', report.totals.itemsSold],
        ['Codes promo utilisés', report.totals.couponUsedCount],
        ['Taux d’annulation (%)', report.cancellationRate],
        ...(report.margin !== undefined
          ? [['Marge (DT)', Number(report.margin)] as [string, number]]
          : []),
        ...(report.stockValue !== undefined
          ? [['Valeur du stock (DT)', Number(report.stockValue)] as [string, number]]
          : []),
      ],
    );

    addTable(
      workbook,
      'Ventes par jour',
      [{ header: 'Jour' }, { header: 'Chiffre d’affaires (DT)', format: 'money' }],
      report.series.map((point) => [point.date, Number(point.value)]),
    );

    addTable(
      workbook,
      'Meilleures ventes',
      [
        { header: 'Produit' },
        { header: 'Quantité' },
        { header: 'Chiffre d’affaires (DT)', format: 'money' },
      ],
      rowsOf(report.topProducts),
    );

    addTable(
      workbook,
      'Par gouvernorat',
      [
        { header: 'Gouvernorat' },
        { header: 'Commandes' },
        { header: 'Montant (DT)', format: 'money' },
      ],
      rowsOf(report.byGovernorate),
    );

    addTable(
      workbook,
      'Par famille',
      [
        { header: 'Famille' },
        { header: 'Quantité' },
        { header: 'Montant (DT)', format: 'money' },
      ],
      rowsOf(report.byFamily),
    );

    addTable(
      workbook,
      'Par marque',
      [
        { header: 'Marque' },
        { header: 'Quantité' },
        { header: 'Montant (DT)', format: 'money' },
      ],
      rowsOf(report.byBrand),
    );

    addTable(
      workbook,
      'Codes promo',
      [
        { header: 'Code' },
        { header: 'Commandes' },
        { header: 'Montant (DT)', format: 'money' },
      ],
      rowsOf(report.coupons),
    );

    return toBuffer(workbook);
  }
}
