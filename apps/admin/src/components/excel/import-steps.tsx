'use client';

// L'import en étapes : modèle, envoi, aperçu, confirmation, résultat.
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Sheet } from '@la-sirene/ui/sheet';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '../../lib/api';
import { categoriesApi, type Category } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import {
  importsApi,
  MAX_IMPORT_BYTES,
  type ImportError,
  type ImportJob,
  type Preview,
} from '../../lib/excel';
import { formatDate } from '../../lib/stock';
import { Alert } from '../alert';
import { categoryOptions } from '../products/product-filters';
import { Select } from './export-cards';

const message = (cause: unknown) => {
  if (cause instanceof ApiError) {
    if (cause.errors?.file) {
      return cause.kind === 'invalid' && cause.status === 409
        ? `${cause.message} ${cause.errors.file}`
        : cause.errors.file;
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? 's' : ''}`;

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li
      aria-label={`Étape ${number} : ${title}`}
      className="min-w-0 space-y-3 rounded-ui border border-line bg-white p-3"
    >
      <h3 className="flex items-center gap-2 text-lg font-semibold text-brand-navy">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-base text-white"
        >
          {number}
        </span>
        {title}
      </h3>
      {children}
    </li>
  );
}

/** Erreurs rangées par onglet et par ligne. */
export function groupErrors(errors: ImportError[]) {
  const groups = new Map<string, ImportError[]>();
  for (const error of errors) {
    const key = `${error.sheet} · ligne ${error.line}`;
    groups.set(key, [...(groups.get(key) ?? []), error]);
  }
  return [...groups];
}

function History({ jobs }: { jobs: ImportJob[] }) {
  const result = (job: ImportJob) => {
    if (job.status === 'APPLIED' && job.result) {
      return `${plural(job.result.created, 'produit')} créé(s), ${job.result.updated} mis à jour`;
    }
    if (job.counts.errors) {
      return `${plural(job.counts.errors, 'erreur')}, non importé`;
    }
    return job.status === 'EXPIRED' ? 'Aperçu expiré' : 'Aperçu non confirmé';
  };
  return (
    <section aria-labelledby="history-title" className="space-y-2">
      <h2 id="history-title" className="text-heading font-semibold">
        Derniers imports
      </h2>
      {jobs.length === 0 && <p>Aucun import pour le moment.</p>}
      <ul aria-label="Derniers imports" className="space-y-2">
        {jobs.map((job) => (
          <li
            key={job.id}
            className="min-w-0 rounded-ui border border-line bg-white p-3"
          >
            <p data-name className="font-semibold">
              {job.fileName}
            </p>
            <p className="text-sm text-stock-order">
              {formatDate(job.createdAt)} · {job.userName}
            </p>
            <p>{result(job)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ImportSteps() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [familyId, setFamily] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [updateStock, setUpdateStock] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [history, setHistory] = useState<ImportJob[]>([]);
  const [busy, setBusy] = useState<
    'template' | 'preview' | 'import' | 'errors' | null
  >(null);
  const [error, setError] = useState<{ step: number; text: string } | null>(
    null,
  );
  const fileId = useId();
  const input = useRef<HTMLInputElement>(null);

  const reload = () =>
    importsApi.history().then(setHistory, () => {
      // L'historique n'empêche pas d'importer.
    });

  useEffect(() => {
    categoriesApi.list().then(setCategories, (cause: unknown) => {
      setError({ step: 1, text: message(cause) });
    });
    void reload();
  }, []);

  async function run(
    kind: NonNullable<typeof busy>,
    step: number,
    action: () => Promise<void>,
  ) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError({ step, text: message(cause) });
      setConfirming(false);
    }
    setBusy(null);
  }

  function choose(next: File | null) {
    setPreview(null);
    setJob(null);
    setUpdateStock(false);
    setError(null);
    setFile(next);
    if (!next) {
      return;
    }
    if (!next.name.toLowerCase().endsWith('.xlsx')) {
      setError({ step: 2, text: 'Choisissez un fichier .xlsx.' });
    } else if (next.size > MAX_IMPORT_BYTES) {
      setError({ step: 2, text: 'Fichier trop gros : 5 Mo au maximum.' });
    } else {
      void run('preview', 2, async () => {
        setPreview(await importsApi.preview(next));
        void reload();
      });
    }
  }

  const counts = preview?.counts;
  const alert = (step: number) =>
    error?.step === step && <Alert>{error.text}</Alert>;
  const figures = counts
    ? [
        ['À créer', counts.productsToCreate, 'produit'],
        ['À mettre à jour', counts.productsToUpdate, 'produit'],
        ['Changements de stock', counts.stockChanges, 'variante'],
        ['Erreurs', counts.errors, 'erreur'],
      ]
    : [];

  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        <Step number={1} title="Télécharger le modèle">
          <Select
            label="Famille du modèle"
            value={familyId}
            onChange={setFamily}
            empty="Choisissez une famille"
            options={categoryOptions(categories, 'FAMILY').filter((option) =>
              categories.some((category) => category.id === option.id),
            )}
          />
          {alert(1)}
          <Button
            variant="secondary"
            fullWidth
            disabled={!familyId}
            loading={busy === 'template'}
            onClick={() =>
              void run('template', 1, () => importsApi.template(familyId))
            }
          >
            Télécharger le modèle
          </Button>
        </Step>

        <Step number={2} title="Envoyer le fichier rempli">
          <label htmlFor={fileId} className="block font-semibold">
            Fichier Excel (.xlsx, 5 Mo et 5 000 lignes au maximum)
          </label>
          <input
            ref={input}
            id={fileId}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block min-h-11 w-full min-w-0 rounded-ui border border-ink/60 bg-white p-2"
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              // Le même fichier corrigé pourra être choisi à nouveau.
              event.target.value = '';
              choose(next);
            }}
          />
          {file && (
            <p data-name className="text-sm">
              Fichier choisi : {file.name}
            </p>
          )}
          {busy === 'preview' && <p role="status">Analyse du fichier…</p>}
          {alert(2)}
        </Step>

        <Step number={3} title="Vérifier l’aperçu">
          {!counts ? (
            <p>L’aperçu s’affiche après l’envoi du fichier.</p>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {figures.map(([label, value, unit]) => (
                  <div
                    key={label as string}
                    className="min-w-0 rounded-ui border border-line bg-surface p-2"
                  >
                    <dt className="text-sm">{label}</dt>
                    <dd
                      className={`font-display text-2xl font-semibold ${
                        label === 'Erreurs' && value
                          ? 'text-brand-orange-dark'
                          : ''
                      }`}
                    >
                      {value}
                      <span className="sr-only">
                        {' '}
                        {unit}
                        {(value as number) > 1 ? 's' : ''}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm">
                {plural(counts.rows, 'ligne')} ·{' '}
                {plural(counts.variantsToCreate, 'variante')} à créer,{' '}
                {counts.variantsToUpdate} à mettre à jour.
              </p>
              {preview!.errors.length > 0 && (
                <>
                  <Button
                    variant="secondary"
                    fullWidth
                    loading={busy === 'errors'}
                    onClick={() =>
                      void run('errors', 3, () =>
                        importsApi.errorsFile(preview!.previewId),
                      )
                    }
                  >
                    Télécharger le fichier avec les erreurs
                  </Button>
                  <ul aria-label="Erreurs du fichier" className="space-y-2">
                    {groupErrors(preview!.errors).map(([key, errors]) => (
                      <li
                        key={key}
                        className="min-w-0 rounded-ui border border-brand-orange-dark p-2"
                      >
                        <p data-name className="font-semibold">
                          {key}
                        </p>
                        <ul>
                          {errors.map((entry) => (
                            <li
                              key={`${entry.column}-${entry.message}`}
                              data-name
                            >
                              {entry.column && (
                                <strong>{entry.column} : </strong>
                              )}
                              {entry.message}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                  {counts.errors > preview!.errors.length && (
                    <p>
                      Seules les {preview!.errors.length} premières erreurs sont
                      affichées.
                    </p>
                  )}
                </>
              )}
              <label className="flex min-h-11 items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-6 shrink-0 accent-brand-navy"
                  checked={updateStock}
                  aria-describedby="update-stock-help"
                  onChange={(event) => setUpdateStock(event.target.checked)}
                />
                <span className="font-semibold">
                  Mettre à jour le stock à partir du fichier
                </span>
              </label>
              <p id="update-stock-help" className="text-sm text-stock-order">
                Décochée, la colonne Stock ne sert qu’aux nouvelles variantes.
                Cochée, le stock des variantes existantes prend la valeur du
                fichier, avec un mouvement « Import » dans l’historique.
              </p>
            </>
          )}
          {alert(3)}
        </Step>

        <Step number={4} title="Importer">
          {alert(4)}
          <Button
            size="lg"
            fullWidth
            disabled={!preview || preview.errors.length > 0 || job !== null}
            onClick={() => setConfirming(true)}
          >
            Importer
          </Button>
          {preview && preview.errors.length > 0 && (
            <p className="text-sm">
              Corrigez les erreurs dans le fichier, puis envoyez-le à nouveau.
            </p>
          )}
        </Step>

        <Step number={5} title="Résultat">
          {job?.result ? (
            <div role="status" className="space-y-2">
              <p className="font-semibold text-stock-available">
                Import terminé : {plural(job.result.created, 'produit')}{' '}
                créé(s), {job.result.updated} mis à jour,{' '}
                {plural(job.result.stockMovements, 'mouvement')} de stock.
              </p>
              <p className="text-sm">Référence : {job.result.reference}</p>
              <Link
                href={`/produits?import=${job.id}`}
                className={buttonVariants({
                  variant: 'secondary',
                  fullWidth: true,
                })}
              >
                Voir les produits importés
              </Link>
            </div>
          ) : (
            <p>Le résultat s’affiche après l’import.</p>
          )}
        </Step>
      </ol>

      <History jobs={history} />

      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Confirmer l’import"
      >
        {counts && (
          <div className="space-y-3">
            <ul className="list-disc pl-5">
              <li>{plural(counts.productsToCreate, 'produit')} à créer</li>
              <li>
                {plural(counts.productsToUpdate, 'produit')} à mettre à jour
              </li>
              <li>
                Stock :{' '}
                {updateStock
                  ? `${plural(counts.stockChanges, 'variante')} modifiée(s)`
                  : 'inchangé pour les variantes existantes'}
              </li>
            </ul>
            <Button
              size="lg"
              fullWidth
              loading={busy === 'import'}
              onClick={() =>
                void run('import', 4, async () => {
                  setJob(
                    await importsApi.confirm(
                      preview!.previewId,
                      file!,
                      updateStock,
                    ),
                  );
                  setConfirming(false);
                  void reload();
                })
              }
            >
              Confirmer l’import
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setConfirming(false)}
            >
              Annuler
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
