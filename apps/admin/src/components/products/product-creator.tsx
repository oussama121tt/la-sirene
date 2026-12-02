'use client';

// Création d'un produit : la fiche complète dès le départ. Tout part en UN
// appel (produit, catégories, caractéristiques, variantes, stock initial) ;
// les photos choisies, gardées dans le navigateur, partent juste après.
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import {
  attributesApi,
  type Attribute,
  type AttributeDefinition,
} from '../../lib/attributes';
import { categoriesApi } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { MAX_PRODUCT_IMAGES, productImagesApi } from '../../lib/images';
import { sendPending, usePendingFiles } from '../../lib/pending-files';
import {
  filled,
  newVariant,
  variantForm,
  type Section,
  type VariantForm,
} from '../../lib/product-form';
import { productsApi } from '../../lib/products';
import { useLeaveGuard } from '../../lib/use-leave-guard';
import { useIsDesktop } from '../../lib/use-media';
import { Alert } from '../alert';
import { AttributeFields, type AttributeValues } from '../attribute-fields';
import { BackLink } from '../back-link';
import { useAdmin } from '../auth-gate';
import { CategoryPicker, type PickerCategory } from '../category-picker';
import { CONTROL, Field, type Errors } from '../field';
import { PendingPhotos } from '../pending-images';
import { BrandSelect } from './brand-select';
import { PriceFields } from './price-fields';
import { ProductEditor } from './product-editor';
import { FicheSection } from './section';

interface InfoForm {
  name: string;
  slug: string;
  brandId: string;
  shortDescription: string;
  description: string;
  familyId: string;
  techniqueIds: string[];
  attributes: AttributeValues;
}

const EMPTY: InfoForm = {
  name: '',
  slug: '',
  brandId: '',
  shortDescription: '',
  description: '',
  familyId: '',
  techniqueIds: [],
  attributes: {},
};

interface Definitions {
  product: AttributeDefinition[];
  variant: AttributeDefinition[];
}

interface Missing {
  code: string;
  message: string;
}

const INFORMATION = [
  'name',
  'slug',
  'brandId',
  'shortDescription',
  'description',
];

/** Section et champ d'une clé d'erreur de l'API. */
function target(
  key: string,
  multi: boolean,
): { section: Section; field: string } {
  if (INFORMATION.includes(key)) {
    return { section: 'informations', field: `field-${key}` };
  }
  if (key === 'categoryIds') {
    return { section: 'categories', field: 'section-categories' };
  }
  if (key.startsWith('attributes.')) {
    return {
      section: 'caracteristiques',
      field: `attr-product-${key.slice('attributes.'.length)}`,
    };
  }
  const variant = /^variants\.(\d+)\.(.+)$/.exec(key);
  if (variant) {
    const [, index, rest] = variant;
    if (rest.startsWith('attributes.')) {
      const name = rest.slice('attributes.'.length);
      return multi
        ? { section: 'prix', field: `variant-${index}-attr-${name}` }
        : { section: 'caracteristiques', field: `attr-variant-${name}` };
    }
    return {
      section: 'prix',
      field: multi ? `variant-${index}-${rest}` : `field-${rest}`,
    };
  }
  return { section: 'prix', field: 'section-prix' };
}

const asDefinitions = (attributes: Attribute[]): Definitions => ({
  product: attributes.filter((entry) => entry.level === 'PRODUCT'),
  variant: attributes.filter((entry) => entry.level === 'VARIANT'),
});

/** Garde les valeurs qui ont encore un sens dans la nouvelle famille. */
const keepKnown = (values: AttributeValues, defs: AttributeDefinition[]) =>
  Object.fromEntries(
    Object.entries(values).filter(([key]) =>
      defs.some((definition) => definition.key === key),
    ),
  );

export function ProductCreator() {
  const { role } = useAdmin();
  const admin = role === 'ADMIN';
  const allowed = role === 'ADMIN' || role === 'CATALOG';
  const desktop = useIsDesktop();

  const [form, setForm] = useState<InfoForm>(EMPTY);
  const [brandName, setBrandName] = useState('');
  const [variants, setVariants] = useState<VariantForm[]>([
    variantForm(null, []),
  ]);
  const [multi, setMulti] = useState(false);
  const [categories, setCategories] = useState<PickerCategory[] | null>(null);
  const [defs, setDefs] = useState<Definitions | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [barError, setBarError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState<null | 'draft' | 'publish'>(null);
  const [open, setOpen] = useState<Section[]>(['informations']);
  const [focus, setFocus] = useState<string | null>(null);
  const [needsFeature, setNeedsFeature] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [finished, setFinished] = useState<{
    id: string;
    missing: Missing[] | null;
  } | null>(null);
  const photos = usePendingFiles(MAX_PRODUCT_IMAGES);
  const busy = useRef(false);

  const dirty =
    !created &&
    (JSON.stringify(form) !== JSON.stringify(EMPTY) ||
      photos.files.length > 0 ||
      variants.length > 1 ||
      JSON.stringify(variants[0]) !== JSON.stringify(variantForm(null, [])));
  const leave = useLeaveGuard(dirty);
  void leave;

  useEffect(() => {
    categoriesApi.list().then(setCategories, (cause: unknown) => {
      setNotice(errorMessage(cause));
    });
  }, []);

  // Les caractéristiques apparaissent dès que la famille est choisie.
  useEffect(() => {
    if (!form.familyId) {
      setDefs(null);
      return;
    }
    let alive = true;
    attributesApi.list(form.familyId).then(
      (list) => {
        if (!alive) {
          return;
        }
        const next = asDefinitions(list.attributes);
        setDefs(next);
        setForm((current) => ({
          ...current,
          attributes: keepKnown(current.attributes, next.product),
        }));
        setVariants((current) =>
          current.map((entry) => ({
            ...entry,
            attributes: keepKnown(entry.attributes, next.variant),
          })),
        );
        if (!next.variant.length) {
          setMulti(false);
          setVariants((current) => current.slice(0, 1));
        }
      },
      (cause: unknown) => alive && setNotice(errorMessage(cause)),
    );
    return () => {
      alive = false;
    };
  }, [form.familyId]);

  // Défiler jusqu'au champ désigné, une fois sa section ouverte.
  useEffect(() => {
    if (focus) {
      const element = document.getElementById(focus);
      element?.scrollIntoView({ block: 'center' });
      element?.focus({ preventScroll: true });
      setFocus(null);
    }
  }, [focus]);

  const goTo = useCallback((section: Section, field: string) => {
    setOpen((list) => (list.includes(section) ? list : [...list, section]));
    setFocus(field);
  }, []);

  const change = (values: Partial<InfoForm>) =>
    setForm((current) => ({ ...current, ...values }));
  const setVariant = (index: number, value: VariantForm) =>
    setVariants((list) =>
      list.map((entry, at) => (at === index ? value : entry)),
    );

  function fail(cause: unknown) {
    const api = cause instanceof ApiError ? cause : null;
    const fields = api?.errors;
    if (fields && Object.keys(fields).length) {
      setErrors(fields);
      const first = Object.keys(fields).find((key) => key !== 'variants');
      const key = first ?? 'variants';
      const place = target(key, multi);
      goTo(place.section, place.field);
      setBarError(
        key === 'variants' ? fields.variants : 'Corrigez les champs signalés.',
      );
      return;
    }
    setBarError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
  }

  /** Envoie les photos dans l'ordre choisi. Vrai si toutes sont parties. */
  async function sendPhotos(id: string, only?: string) {
    const files = photos.files.filter(
      (entry) => entry.status !== 'done' && (!only || entry.id === only),
    );
    return sendPending(
      files,
      (blob) => productImagesApi.add(id, [blob]),
      photos.update,
    );
  }

  async function submit(publish: boolean) {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setSaving(publish ? 'publish' : 'draft');
    setErrors({});
    setBarError(null);
    try {
      const body = {
        name: form.name,
        slug: form.slug.trim() || undefined,
        brandId: form.brandId || undefined,
        shortDescription: form.shortDescription || undefined,
        description: form.description || undefined,
        categoryIds: [form.familyId, ...form.techniqueIds].filter(Boolean),
        attributes: filled(form.attributes),
        variants: (multi ? variants : variants.slice(0, 1)).map((entry) =>
          newVariant(entry, admin),
        ),
      };
      const product = await productsApi.create(body);
      setCreated(product.id);
      // L'adresse devient celle de la fiche, sans recharger la page.
      window.history.replaceState(null, '', `/produits/${product.id}`);

      const allSent = await sendPhotos(product.id);
      if (!allSent) {
        setBarError(null);
        return;
      }
      await finish(product.id, publish);
    } catch (cause) {
      fail(cause);
    } finally {
      busy.current = false;
      setSaving(null);
    }
  }

  /** Publie si demandé, puis continue sur la fiche existante. */
  async function finish(id: string, publish: boolean) {
    let missing: Missing[] | null = null;
    if (publish) {
      try {
        const fresh = await productsApi.get(id);
        await productsApi.setStatus(id, fresh.updatedAt, 'ACTIVE');
      } catch (cause) {
        missing =
          cause instanceof ApiError && cause.details ? cause.details : null;
      }
    }
    setFinished({ id, missing });
  }

  if (!allowed) {
    return (
      <div className="space-y-3">
        <BackLink fallback="/produits" />
        <Alert>Vous n’avez pas accès à la création de produits.</Alert>
      </div>
    );
  }

  // Après la création : la fiche continue comme celle d'un produit existant.
  if (finished) {
    return (
      <ProductEditor
        productId={finished.id}
        initialMissing={finished.missing}
      />
    );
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
  const under = (prefix: string): Errors =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [key.slice(prefix.length), value]),
    );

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

  const sending = photos.files.some((entry) => entry.status === 'sending');
  const afterCreation = created !== null;

  return (
    <div data-wide className="space-y-3 pb-32">
      <BackLink fallback="/produits" />
      <header className="space-y-1">
        <h1 className="text-title font-semibold">Nouveau produit</h1>
        <p className="text-stock-order">
          Remplissez la fiche complète : tout est enregistré d’un coup.
        </p>
      </header>
      {notice && <Alert>{notice}</Alert>}
      {afterCreation && (
        <div className="space-y-2">
          <Alert>
            Le produit est créé, mais certaines photos n’ont pas pu être
            envoyées. Réessayez-les, ou continuez : vous pourrez les ajouter sur
            la fiche.
          </Alert>
          <Button
            fullWidth
            disabled={sending}
            onClick={() => setFinished({ id: created, missing: null })}
          >
            Ouvrir la fiche du produit
          </Button>
        </div>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <FicheSection {...section('informations')} title="Informations">
            <fieldset disabled={afterCreation} className="min-w-0 space-y-1">
              {text('name', 'Nom', 120)}
              {text(
                'slug',
                'Slug',
                80,
                'Adresse de la page. Vide : tirée du nom.',
              )}
              <BrandSelect
                name={brandName}
                errors={errors}
                disabled={afterCreation}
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
            <fieldset disabled={afterCreation} className="min-w-0 space-y-3">
              {errors.categoryIds && <Alert>{errors.categoryIds}</Alert>}
              {categories ? (
                <>
                  <CategoryPicker
                    mode="family"
                    categories={categories}
                    value={form.familyId ? [form.familyId] : []}
                    onChange={([id]) => change({ familyId: id ?? '' })}
                  />
                  <CategoryPicker
                    mode="techniques"
                    categories={categories}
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
            <PendingPhotos
              files={photos.files}
              max={MAX_PRODUCT_IMAGES}
              onAdd={photos.add}
              onRemove={photos.remove}
              onMove={photos.move}
              onRetry={
                afterCreation
                  ? (entry) => void sendPhotos(created, entry.id)
                  : undefined
              }
            />
          </FicheSection>
        </div>

        <div className="min-w-0 space-y-3">
          <FicheSection
            {...section('caracteristiques')}
            title="Caractéristiques"
          >
            <fieldset disabled={afterCreation} className="min-w-0 space-y-2">
              {!form.familyId && (
                <p>
                  Choisissez d’abord une famille : ses caractéristiques
                  s’affichent ici.
                </p>
              )}
              {defs && (
                <>
                  <AttributeFields
                    idPrefix="attr-product"
                    definitions={defs.product}
                    values={form.attributes}
                    errors={under('attributes.')}
                    onChange={(attributes) => change({ attributes })}
                  />
                  {/* Sans déclinaison, la variante unique se décrit ici aussi. */}
                  {!multi && (
                    <AttributeFields
                      idPrefix="attr-variant"
                      definitions={defs.variant}
                      values={variants[0].attributes}
                      errors={under('variants.0.attributes.')}
                      onChange={(attributes) =>
                        setVariant(0, { ...variants[0], attributes })
                      }
                    />
                  )}
                  {!defs.product.length && !(defs.variant.length && !multi) && (
                    <p>Aucune caractéristique à saisir ici.</p>
                  )}
                </>
              )}
            </fieldset>
          </FicheSection>

          <FicheSection {...section('prix')} title="Prix et stock">
            <fieldset disabled={afterCreation} className="min-w-0 space-y-3">
              {errors.variants && <Alert>{errors.variants}</Alert>}
              {!multi ? (
                <PriceFields
                  idPrefix="field"
                  value={variants[0]}
                  onChange={(value) => setVariant(0, value)}
                  errors={under('variants.0.')}
                  admin={admin}
                  stock={null}
                />
              ) : (
                <ul aria-label="Déclinaisons" className="space-y-3">
                  {variants.map((entry, index) => (
                    <li
                      key={index}
                      aria-label={`Variante ${index + 1}`}
                      className="min-w-0 space-y-2 rounded-ui border border-line p-3"
                    >
                      <h3 className="font-semibold text-brand-navy">
                        Variante {index + 1}
                      </h3>
                      <AttributeFields
                        idPrefix={`variant-${index}-attr`}
                        definitions={defs?.variant ?? []}
                        values={entry.attributes}
                        errors={under(`variants.${index}.attributes.`)}
                        onChange={(attributes) =>
                          setVariant(index, { ...entry, attributes })
                        }
                      />
                      <PriceFields
                        idPrefix={`variant-${index}`}
                        value={entry}
                        onChange={(value) => setVariant(index, value)}
                        errors={under(`variants.${index}.`)}
                        admin={admin}
                        stock={null}
                      />
                      {variants.length > 1 && (
                        <Button
                          variant="destructive"
                          fullWidth
                          aria-label={`Retirer la variante ${index + 1}`}
                          onClick={() =>
                            setVariants((list) =>
                              list.filter((_, at) => at !== index),
                            )
                          }
                        >
                          Retirer
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-2">
                {multi ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      const last = variants.at(-1)!;
                      // Même prix et seuil ; références et choix à saisir.
                      setVariants((list) => [
                        ...list,
                        { ...last, sku: '', ean: '', attributes: {} },
                      ]);
                    }}
                  >
                    Ajouter une variante
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      if (defs?.variant.length) {
                        setMulti(true);
                        setNeedsFeature(false);
                      } else {
                        setNeedsFeature(true);
                      }
                    }}
                  >
                    Ajouter des déclinaisons
                  </Button>
                )}
                {needsFeature && !defs?.variant.length && (
                  <div role="alert" className="space-y-2">
                    <p>
                      {form.familyId
                        ? 'Cette famille n’a pas de caractéristique de déclinaison (couleur, taille…). Ajoutez-en une dans Catégories → Caractéristiques.'
                        : 'Choisissez d’abord une famille.'}
                    </p>
                    {form.familyId && (
                      <Link
                        href={`/categories/${form.familyId}/caracteristiques`}
                        className={buttonVariants({
                          variant: 'secondary',
                          fullWidth: true,
                        })}
                      >
                        Ouvrir les caractéristiques
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </fieldset>
          </FicheSection>
        </div>
      </div>

      {!afterCreation && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-safe pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-6xl space-y-2">
            {barError && (
              <p role="alert" className="text-sm text-brand-orange-dark">
                {barError}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="lg"
                loading={saving === 'draft'}
                disabled={saving !== null}
                onClick={() => void submit(false)}
              >
                Enregistrer le brouillon
              </Button>
              <Button
                size="lg"
                loading={saving === 'publish'}
                disabled={saving !== null}
                onClick={() => void submit(true)}
              >
                Enregistrer et publier
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
