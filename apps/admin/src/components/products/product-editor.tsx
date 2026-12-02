'use client';

// Fiche d'un produit. Une requête la charge ; chaque écriture renvoie la fiche
// à jour, avec la date à renvoyer à l'écriture suivante.
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Sheet } from '@la-sirene/ui/sheet';
import { Skeleton } from '@la-sirene/ui/skeleton';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import { categoriesApi } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { mediaUrl, type ProductImage } from '../../lib/images';
import {
  errorTarget,
  mergeForm,
  missingTarget,
  productForm,
  productPatch,
  type ProductForm,
  type Section,
} from '../../lib/product-form';
import {
  productsApi,
  type Product,
  type ProductStatus,
  type Variant,
} from '../../lib/products';
import { useLeaveGuard } from '../../lib/use-leave-guard';
import { useIsDesktop } from '../../lib/use-media';
import { Alert } from '../alert';
import { BackLink } from '../back-link';
import { AttributeFields } from '../attribute-fields';
import { useAdmin } from '../auth-gate';
import { CategoryPicker, type PickerCategory } from '../category-picker';
import { ConfirmDelete } from '../confirm-delete';
import { CONTROL, Field, type Errors } from '../field';
import { ProductImagesManager } from '../product-images-manager';
import { StatusBadge } from './badges';
import { BrandSelect } from './brand-select';
import { PriceFields } from './price-fields';
import { SaveBar } from './save-bar';
import { FicheSection } from './section';
import { VariantList } from './variant-list';
import { VariantPanel, type VariantEdit } from './variant-sheet';
import { AdjustSheet, type AdjustTarget } from '../stock/adjust-sheet';

interface State {
  product: Product;
  form: ProductForm;
}

interface Missing {
  code: string;
  message: string;
}

const message = (cause: unknown) =>
  cause instanceof ApiError && cause.kind === 'invalid'
    ? cause.message
    : errorMessage(cause);

/** Sans droit d'écriture, seules les catégories du produit sont connues. */
function ownCategories(product: Product): PickerCategory[] {
  const make = (
    entry: { id: string; name: string },
    type: PickerCategory['type'],
  ): PickerCategory => ({ ...entry, type, isActive: true, children: [] });
  return [
    ...(product.family ? [make(product.family, 'FAMILY')] : []),
    ...product.techniques.map((entry) => make(entry, 'TECHNIQUE')),
  ];
}

export function ProductEditor({
  productId,
  initialMissing = null,
}: {
  productId: string;
  /** Après « Enregistrer et publier » : ce qui empêche la publication. */
  initialMissing?: Missing[] | null;
}) {
  const { role } = useAdmin();
  const admin = role === 'ADMIN';
  const readOnly = role !== 'ADMIN' && role !== 'CATALOG';
  // PREPARATION corrige le stock sans pouvoir modifier la fiche.
  const canOperate = role !== 'SUPPORT';
  const desktop = useIsDesktop();
  const router = useRouter();

  const [state, setState] = useState<State | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [barError, setBarError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<Section[]>(['informations']);
  const [target, setTarget] = useState<string | null>(null);
  const [missing, setMissing] = useState<Missing[] | null>(initialMissing);
  const [categories, setCategories] = useState<PickerCategory[] | null>(null);
  const [brandName, setBrandName] = useState<string | null>(null);
  const [family, setFamily] = useState<{
    id: string;
    lost: string[];
    blocked: string | null;
  } | null>(null);
  const [edit, setEdit] = useState<VariantEdit | null>(null);
  const [removedVariant, setRemovedVariant] = useState<Variant | null>(null);
  const [removing, setRemoving] = useState(false);
  const [needsFeature, setNeedsFeature] = useState(false);
  const [adjust, setAdjust] = useState<AdjustTarget | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const latest = useRef<State | null>(null);
  // Une écriture à la fois : deux envois de la même date se contrediraient.
  const inFlight = useRef(false);

  useEffect(() => {
    latest.current = state;
  }, [state]);

  const product = state?.product;
  const form = state?.form;
  const patch =
    product && form ? productPatch(productForm(product), form, admin) : {};
  const dirty = !readOnly && Object.keys(patch).length > 0;
  const leave = useLeaveGuard(dirty);

  const load = useCallback(async () => {
    try {
      const next = await productsApi.get(productId);
      setState({ product: next, form: productForm(next) });
      setLoadError(null);
      setConflict(false);
      setErrors({});
      setBarError(null);
      setBrandName(null);
      setEdit(null);
      setVersion((value) => value + 1);
    } catch (cause) {
      setLoadError(
        cause instanceof ApiError && cause.status === 404
          ? 'Produit introuvable.'
          : message(cause),
      );
    }
  }, [productId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Les listes de catégories : seulement quand la section est visible.
  const wantsCategories = !readOnly && (desktop || open.includes('categories'));
  useEffect(() => {
    if (wantsCategories && !categories) {
      categoriesApi.list().then(setCategories, (cause: unknown) => {
        setNotice(message(cause));
      });
    }
  }, [wantsCategories, categories]);

  // Après ouverture d'une section : défiler jusqu'au champ et le désigner.
  useEffect(() => {
    if (target) {
      const element = document.getElementById(target);
      element?.scrollIntoView({ block: 'center' });
      element?.focus({ preventScroll: true });
      setTarget(null);
    }
  }, [target]);

  const goTo = (section: Section, field?: string) => {
    setOpen((list) => (list.includes(section) ? list : [...list, section]));
    setTarget(field ?? `section-${section}`);
  };

  /** Nouvelle version du serveur : les saisies non enregistrées restent. */
  const apply = useCallback((next: Product, sent?: ProductForm) => {
    setState((current) =>
      current
        ? {
            product: next,
            form: mergeForm(
              sent ?? productForm(current.product),
              productForm(next),
              current.form,
            ),
          }
        : current,
    );
  }, []);

  const setImages = useCallback((images: ProductImage[]) => {
    setState((current) =>
      current
        ? { ...current, product: { ...current.product, images } }
        : current,
    );
  }, []);

  function failed(cause: unknown) {
    const api = cause instanceof ApiError ? cause : null;
    if (api?.code === 'STALE') {
      setConflict(true);
      return;
    }
    if (api?.details) {
      setMissing(api.details);
      setBarError(api.message);
      return;
    }
    const fields = api?.errors;
    if (fields) {
      // Les erreurs de la variante unique reprennent le nom de ses champs.
      setErrors(
        Object.fromEntries(
          Object.entries(fields).map(([key, value]) => [
            key.replace('defaultVariant.', ''),
            value,
          ]),
        ),
      );
      const keys = Object.keys(fields).filter(
        (key) => key !== 'defaultVariant',
      );
      const first = keys[0] ?? 'defaultVariant';
      const { section, field } = errorTarget(first);
      goTo(section, field);
      setBarError(fields[first]);
      return;
    }
    setBarError(message(cause));
  }

  /** Vrai si tout est enregistré. */
  async function save(): Promise<boolean> {
    const current = latest.current;
    if (!current) {
      return false;
    }
    const body = productPatch(
      productForm(current.product),
      current.form,
      admin,
    );
    if (!Object.keys(body).length) {
      return true;
    }
    if (inFlight.current) {
      return false;
    }
    inFlight.current = true;
    setSaving(true);
    setErrors({});
    setBarError(null);
    try {
      const next = await productsApi.update(
        productId,
        current.product.updatedAt,
        body,
      );
      latest.current = { product: next, form: productForm(next) };
      apply(next, current.form);
      return true;
    } catch (cause) {
      failed(cause);
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  /** Une action immédiate à la fois (variantes, statut…). */
  async function run(action: () => Promise<Product>) {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    setBarError(null);
    try {
      apply(await action());
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      if (api?.code === 'STALE' || api?.details) {
        failed(cause);
      } else {
        setNotice(message(cause));
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  /** Suppression refusée pour version dépassée : le bandeau propose de recharger. */
  async function remove(action: () => Promise<void>) {
    try {
      await action();
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.code === 'STALE')) {
        throw cause;
      }
      setConflict(true);
    }
  }

  if (!state || !product || !form) {
    return loadError ? (
      <div className="space-y-3">
        <Alert>{loadError}</Alert>
        <BackLink fallback="/produits" />
      </div>
    ) : (
      <div role="status" className="space-y-3">
        <span className="sr-only">Chargement…</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  const change = (values: Partial<ProductForm>) =>
    setState((current) =>
      current ? { ...current, form: { ...current.form, ...values } } : current,
    );
  const single = form.single;
  const variant = product.variants[0];
  const definitions = product.definitions;
  const tree = readOnly ? ownCategories(product) : categories;
  const draft = product.status === 'DRAFT';

  const stockActions = (entry: Variant) => {
    const name = [product.name, entry.label].filter(Boolean).join(' · ');
    const history = new URLSearchParams({
      onglet: 'historique',
      variante: entry.id,
      nom: name,
    });
    const short = entry.label || entry.sku;
    return (
      <div className="flex flex-wrap gap-2">
        {canOperate && (
          <Button
            variant="secondary"
            className="px-2"
            aria-label={`Corriger le stock de ${short}`}
            onClick={() => {
              setSuccess(null);
              setAdjust({ variantId: entry.id, name, stock: entry.stock });
            }}
          >
            Corriger
          </Button>
        )}
        <Link
          href={`/stock?${history}`}
          aria-label={`Historique de ${short}`}
          className={buttonVariants({
            variant: 'secondary',
            className: 'px-2',
          })}
        >
          Historique
        </Link>
      </div>
    );
  };

  async function setStatus(status: ProductStatus) {
    if (status === 'ACTIVE' && !(await save())) {
      return;
    }
    const current = latest.current!;
    await run(() =>
      productsApi.setStatus(productId, current.product.updatedAt, status),
    );
  }

  async function duplicate() {
    if (!leave()) {
      return;
    }
    setBusy(true);
    try {
      const copy = await productsApi.duplicate(productId);
      router.push(`/produits/${copy.id}`);
    } catch (cause) {
      setNotice(message(cause));
      setBusy(false);
    }
  }

  /** Les saisies d'abord enregistrées : l'aperçu porte sur la base. */
  async function chooseFamily(id: string) {
    if (id === form!.familyId || !(await save())) {
      return;
    }
    try {
      const preview = await productsApi.familyPreview(productId, id);
      setFamily({ id, ...preview });
    } catch (cause) {
      failed(cause);
    }
  }

  async function confirmFamily() {
    const id = family!.id;
    setFamily(null);
    const current = latest.current!;
    await run(() =>
      productsApi.update(productId, current.product.updatedAt, {
        categoryIds: [id, ...current.form.techniqueIds],
      }),
    );
  }

  async function addDeclination() {
    if (!definitions.variant.length) {
      setNeedsFeature(true);
      return;
    }
    if (await save()) {
      setEdit({});
    }
  }

  const section = (id: Section) => ({
    id,
    desktop,
    open: open.includes(id),
    onToggle: () =>
      setOpen((list) =>
        list.includes(id)
          ? list.filter((entry) => entry !== id)
          : [...list, id],
      ),
  });

  // « attributes.x » → « x ».
  const under = (prefix: string) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [key.slice(prefix.length), value]),
    );
  // Dans la fiche, « attributes.x » (produit) et « defaultVariant.attributes.x »
  // se retrouvent sous le même préfixe : on les distingue par la définition.
  const attributeErrors = under('attributes.');

  const text = (
    name: 'name' | 'slug',
    label: string,
    max: number,
    hint?: string,
  ) => (
    <Field name={name} label={label} errors={errors} hint={hint}>
      {(props) => (
        <Input
          {...props}
          value={form[name]}
          maxLength={max}
          autoCapitalize={name === 'slug' ? 'none' : undefined}
          onChange={(event) => change({ [name]: event.target.value })}
        />
      )}
    </Field>
  );

  return (
    <div data-wide className={readOnly ? 'space-y-3' : 'space-y-3 pb-28'}>
      <BackLink fallback="/produits" />
      <header className="space-y-2">
        <h1 className="text-title font-semibold">{product.name}</h1>
        <p>
          <StatusBadge status={product.status} />
        </p>
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            {product.status === 'DRAFT' && (
              <Button loading={busy} onClick={() => void setStatus('ACTIVE')}>
                Publier
              </Button>
            )}
            {product.status === 'ACTIVE' && (
              <Button
                variant="secondary"
                loading={busy}
                onClick={() => void setStatus('ARCHIVED')}
              >
                Archiver
              </Button>
            )}
            {product.status === 'ARCHIVED' && (
              <Button loading={busy} onClick={() => void setStatus('DRAFT')}>
                Remettre en brouillon
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void duplicate()}
            >
              Dupliquer
            </Button>
            {product.status === 'DRAFT' && (
              <Button variant="destructive" onClick={() => setRemoving(true)}>
                Supprimer
              </Button>
            )}
          </div>
        )}
        {readOnly && <p>Consultation seule.</p>}
      </header>

      {conflict && (
        <div className="space-y-2">
          <Alert>
            Ce produit a été modifié par quelqu’un d’autre. Rechargez la page.
          </Alert>
          <Button fullWidth onClick={() => void load()}>
            Recharger
          </Button>
        </div>
      )}
      {notice && <Alert>{notice}</Alert>}

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <FicheSection {...section('informations')} title="Informations">
            <fieldset disabled={readOnly} className="min-w-0 space-y-1">
              {text('name', 'Nom', 120)}
              {text(
                'slug',
                'Slug',
                80,
                'Adresse de la page. Inchangée si vous renommez.',
              )}
              <BrandSelect
                name={brandName ?? product.brand?.name ?? ''}
                errors={errors}
                disabled={readOnly}
                onChange={(brand) => {
                  setBrandName(brand?.name ?? '');
                  change({ brandId: brand?.id ?? '' });
                }}
              />
              <Field
                name="shortDescription"
                label="Description courte"
                errors={errors}
                hint={`${form.shortDescription.length} / 300 caractères`}
              >
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    maxLength={300}
                    value={form.shortDescription}
                    className={`${CONTROL} py-2`}
                    onChange={(event) =>
                      change({ shortDescription: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field
                name="description"
                label="Description longue"
                errors={errors}
                hint="Une ligne vide pour un nouveau paragraphe, un tiret en début de ligne pour une liste."
              >
                {(props) => (
                  <textarea
                    {...props}
                    rows={8}
                    maxLength={5000}
                    value={form.description}
                    className={`${CONTROL} py-2`}
                    onChange={(event) =>
                      change({ description: event.target.value })
                    }
                  />
                )}
              </Field>
            </fieldset>
          </FicheSection>

          <FicheSection {...section('categories')} title="Catégories">
            <fieldset disabled={readOnly} className="min-w-0 space-y-3">
              {errors.categoryIds && <Alert>{errors.categoryIds}</Alert>}
              {tree ? (
                <>
                  <CategoryPicker
                    mode="family"
                    categories={tree}
                    value={[form.familyId]}
                    onChange={([id]) => void chooseFamily(id)}
                  />
                  <CategoryPicker
                    mode="techniques"
                    categories={tree}
                    value={form.techniqueIds}
                    onChange={(techniqueIds) => change({ techniqueIds })}
                  />
                </>
              ) : (
                <p role="status">Chargement…</p>
              )}
            </fieldset>
          </FicheSection>

          <FicheSection {...section('photos')} title="Photos">
            {readOnly ? (
              <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {product.images.map((image) => (
                  <li key={image.id}>
                    <img
                      src={mediaUrl(image.urls['400'])}
                      alt={image.alt}
                      width={image.width}
                      height={image.height}
                      loading="lazy"
                      className="aspect-square h-auto w-full rounded-ui object-cover"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <ProductImagesManager
                key={version}
                productId={product.id}
                initial={product.images}
                onChange={setImages}
              />
            )}
          </FicheSection>
        </div>

        <div className="min-w-0 space-y-3">
          <FicheSection
            {...section('caracteristiques')}
            title="Caractéristiques"
          >
            <fieldset disabled={readOnly} className="min-w-0 space-y-2">
              <AttributeFields
                idPrefix="attr-product"
                definitions={definitions.product}
                values={form.attributes}
                errors={attributeErrors}
                onChange={(attributes) => change({ attributes })}
              />
              {/* Sans déclinaison, les caractéristiques de la variante unique
                  se saisissent ici aussi. */}
              {single && (
                <AttributeFields
                  idPrefix="attr-variant"
                  definitions={definitions.variant}
                  values={single.attributes}
                  errors={attributeErrors}
                  onChange={(attributes) =>
                    change({ single: { ...single, attributes } })
                  }
                />
              )}
              {!definitions.product.length &&
                !(single && definitions.variant.length) && (
                  <p>Aucune caractéristique à saisir ici.</p>
                )}
            </fieldset>
          </FicheSection>

          <FicheSection {...section('prix')} title="Prix et stock">
            {success && <Alert tone="success">{success}</Alert>}
            {single && variant ? (
              <div className="space-y-2">
                {/* Possible après la suppression des autres variantes. */}
                {!variant.isActive && (
                  <div className="space-y-2 rounded-ui border border-brand-orange-dark p-3">
                    <p>Ce produit est désactivé à la vente.</p>
                    {!readOnly && (
                      <Button
                        id="single-active"
                        fullWidth
                        onClick={() =>
                          void run(() =>
                            productsApi.updateVariant(
                              productId,
                              variant.id,
                              product.updatedAt,
                              { isActive: true },
                            ),
                          )
                        }
                      >
                        Réactiver
                      </Button>
                    )}
                  </div>
                )}
                <fieldset disabled={readOnly} className="min-w-0 space-y-2">
                  <PriceFields
                    idPrefix="field"
                    value={single}
                    onChange={(value) => change({ single: value })}
                    errors={errors}
                    admin={admin}
                    stock={variant.stock}
                  />
                </fieldset>
                {stockActions(variant)}
              </div>
            ) : (
              <VariantList
                variants={product.variants}
                readOnly={readOnly}
                draft={draft}
                stockActions={stockActions}
                onMove={(from, to) => {
                  const ids = product.variants.map((entry) => entry.id);
                  ids.splice(to, 0, ...ids.splice(from, 1));
                  void run(() =>
                    productsApi.reorderVariants(
                      productId,
                      product.updatedAt,
                      ids,
                    ),
                  );
                }}
                onToggle={(entry, isActive) =>
                  void run(() =>
                    productsApi.updateVariant(
                      productId,
                      entry.id,
                      product.updatedAt,
                      { isActive },
                    ),
                  )
                }
                onEdit={(entry) => setEdit({ variant: entry })}
                onCopy={(entry) => setEdit({ source: entry })}
                onRemove={setRemovedVariant}
              />
            )}
            {!readOnly && (
              <div className="mt-3 space-y-2">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => void addDeclination()}
                >
                  {single ? 'Ajouter des déclinaisons' : 'Ajouter une variante'}
                </Button>
                {needsFeature && !definitions.variant.length && (
                  <div role="alert" className="space-y-2">
                    <p>
                      Cette famille n’a pas de caractéristique de déclinaison
                      (couleur, taille…). Ajoutez-en une dans Catégories →
                      Caractéristiques.
                    </p>
                    <Link
                      href={`/categories/${form.familyId}/caracteristiques`}
                      className={buttonVariants({
                        variant: 'secondary',
                        fullWidth: true,
                      })}
                    >
                      Ouvrir les caractéristiques
                    </Link>
                  </div>
                )}
              </div>
            )}
          </FicheSection>
        </div>
      </div>

      {!readOnly && (
        <SaveBar
          dirty={dirty}
          saving={saving}
          error={barError}
          onSave={() => void save()}
        />
      )}

      <AdjustSheet
        target={adjust}
        onClose={() => setAdjust(null)}
        onDone={(message) => {
          setAdjust(null);
          setSuccess(message);
          // Le stock ne change pas la version de la fiche : on relit les
          // valeurs, en gardant les saisies non enregistrées.
          productsApi.get(productId).then(apply, (cause: unknown) => {
            setNotice(cause instanceof ApiError ? cause.message : null);
          });
        }}
      />

      <Sheet
        open={missing !== null}
        onClose={() => setMissing(null)}
        title="Avant de publier"
      >
        <ul className="space-y-2">
          {missing?.map((entry) => (
            <li key={entry.code}>
              <Button
                variant="secondary"
                fullWidth
                className="justify-start text-left"
                onClick={() => {
                  const where = missingTarget(entry.code, Boolean(single));
                  setMissing(null);
                  // Après la fermeture du panneau, qui rend le focus.
                  setTimeout(() => goTo(where.section, where.field), 0);
                }}
              >
                {entry.message}
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={family !== null}
        onClose={() => setFamily(null)}
        title="Changer de famille"
      >
        {family && (
          <div className="space-y-3">
            {family.blocked ? (
              <Alert>{family.blocked}</Alert>
            ) : family.lost.length ? (
              <>
                <p>Ces valeurs seront effacées :</p>
                <ul className="list-disc pl-5">
                  {family.lost.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>Aucune valeur ne sera effacée.</p>
            )}
            {!family.blocked && (
              <Button fullWidth onClick={() => void confirmFamily()}>
                Changer de famille
              </Button>
            )}
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setFamily(null)}
            >
              Annuler
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet
        open={edit !== null}
        onClose={() => setEdit(null)}
        title={edit?.variant ? 'Modifier la variante' : 'Nouvelle variante'}
      >
        {edit && (
          <VariantPanel
            product={product}
            edit={edit}
            admin={admin}
            onSaved={(next) => {
              apply(next);
              setEdit(null);
            }}
            onStale={() => void load()}
          />
        )}
      </Sheet>

      <Sheet
        open={removedVariant !== null}
        onClose={() => setRemovedVariant(null)}
        title="Supprimer la variante"
      >
        {removedVariant && (
          <ConfirmDelete
            question={`Supprimer définitivement la variante ${removedVariant.label || removedVariant.sku} ?`}
            remove={() =>
              remove(async () => {
                apply(
                  await productsApi.removeVariant(
                    productId,
                    removedVariant.id,
                    product.updatedAt,
                  ),
                );
              })
            }
            onCancel={() => setRemovedVariant(null)}
            onDone={() => setRemovedVariant(null)}
          />
        )}
      </Sheet>

      <Sheet
        open={removing}
        onClose={() => setRemoving(false)}
        title="Supprimer le brouillon"
      >
        {removing && (
          <ConfirmDelete
            question={`Supprimer définitivement « ${product.name} » et ses photos ?`}
            remove={() =>
              remove(async () => {
                await productsApi.remove(productId, product.updatedAt);
                router.push('/produits');
              })
            }
            onCancel={() => setRemoving(false)}
            onDone={() => setRemoving(false)}
          />
        )}
      </Sheet>
    </div>
  );
}
