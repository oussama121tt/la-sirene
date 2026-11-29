'use client';

// Les trois exports, chacun avec ses filtres.
import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../../lib/api';
import { brandsApi, type Brand } from '../../lib/brands';
import { categoriesApi, type Category } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { download } from '../../lib/excel';
import { STATUS_NAMES } from '../../lib/products';
import { REASON_NAMES } from '../../lib/stock';
import { Alert } from '../alert';
import { useAdmin } from '../auth-gate';
import { CONTROL } from '../field';
import { categoryOptions } from '../products/product-filters';
import { VariantSearch } from '../stock/variant-search';

export function Select({
  label,
  value,
  onChange,
  empty,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  empty: string;
  options: { id: string; name: string }[];
}) {
  const id = `select-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    // Libellé séparé : le nom du champ ne reprend pas ses options.
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <select
        id={id}
        className={CONTROL}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{empty}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Card({
  title,
  path,
  children,
}: {
  title: string;
  path: () => string;
  children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setError(null);
    try {
      await download(path());
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.kind === 'invalid'
          ? cause.message
          : errorMessage(cause),
      );
    }
    setPending(false);
  }

  return (
    <article
      aria-label={title}
      className="flex min-w-0 flex-col gap-3 rounded-ui border border-line bg-white p-3"
    >
      <h3 className="text-lg font-semibold text-brand-navy">{title}</h3>
      {children}
      {error && <Alert>{error}</Alert>}
      <Button
        fullWidth
        className="mt-auto"
        loading={pending}
        aria-label={`Télécharger : ${title}`}
        onClick={() => void run()}
      >
        {pending ? 'Génération…' : 'Télécharger'}
      </Button>
    </article>
  );
}

const query = (path: string, values: Record<string, string>) => {
  const params = new URLSearchParams(
    Object.entries(values).filter(([, value]) => value),
  );
  return params.size ? `${path}?${params}` : path;
};

export function ExportCards() {
  const { role, id: userId } = useAdmin();
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [familyId, setFamily] = useState('');
  const [brandId, setBrand] = useState('');
  const [reason, setReason] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mine, setMine] = useState(false);
  const [product, setProduct] = useState<{ id: string; name: string } | null>(
    null,
  );

  useEffect(() => {
    Promise.all([categoriesApi.list(), brandsApi.list()]).then(
      ([nextCategories, nextBrands]) => {
        setCategories(nextCategories);
        setBrands(nextBrands);
      },
      (cause: unknown) => setError(errorMessage(cause)),
    );
  }, []);

  const date = (label: string, value: string, set: (v: string) => void) => (
    <label className="block min-w-0 space-y-1">
      <span className="block font-semibold">{label}</span>
      <Input
        type="date"
        value={value}
        onChange={(event) => set(event.target.value)}
      />
    </label>
  );

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <Card
          title="Catalogue"
          path={() =>
            query('/api/admin/exports/catalog', {
              status,
              familyId,
              brandId,
            })
          }
        >
          <p className="text-sm">
            Un onglet par famille, une ligne par variante.
          </p>
          <Select
            label="Statut du catalogue"
            value={status}
            onChange={setStatus}
            empty="Tous"
            options={Object.entries(STATUS_NAMES).map(([id, name]) => ({
              id,
              name,
            }))}
          />
          <Select
            label="Famille du catalogue"
            value={familyId}
            onChange={setFamily}
            empty="Toutes"
            options={categoryOptions(categories, 'FAMILY')}
          />
          <Select
            label="Marque du catalogue"
            value={brandId}
            onChange={setBrand}
            empty="Toutes"
            options={brands}
          />
        </Card>

        <Card title="État du stock" path={() => '/api/admin/exports/stock'}>
          <p className="text-sm">Stock, seuil et état de chaque variante.</p>
        </Card>

        {role !== 'SUPPORT' && (
          <Card
            title="Historique des mouvements"
            path={() =>
              query('/api/admin/exports/movements', {
                reason,
                from,
                to,
                productId: product?.id ?? '',
                actorId: mine ? userId : '',
              })
            }
          >
            <Select
              label="Raison des mouvements"
              value={reason}
              onChange={setReason}
              empty="Toutes"
              options={Object.entries(REASON_NAMES).map(([id, name]) => ({
                id,
                name,
              }))}
            />
            <div className="grid grid-cols-1 gap-2">
              {date('Du', from, setFrom)}
              {date('Au', to, setTo)}
            </div>
            {product ? (
              <Button
                variant="secondary"
                className="max-w-full rounded-full text-sm"
                aria-label={`Retirer le produit ${product.name}`}
                onClick={() => setProduct(null)}
              >
                <span data-name>{product.name}</span>{' '}
                <span aria-hidden="true">×</span>
              </Button>
            ) : (
              <VariantSearch
                label="Produit (facultatif)"
                action="Choisir"
                onPick={(item) =>
                  setProduct({ id: item.productId, name: item.productName })
                }
              />
            )}
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-brand-navy"
                checked={mine}
                onChange={(event) => setMine(event.target.checked)}
              />
              Seulement mes opérations
            </label>
          </Card>
        )}
      </div>
    </div>
  );
}
