'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../lib/api';
import {
  categoriesApi,
  type Category,
  type CategoryInput,
  type CategoryType,
} from '../lib/categories';
import { errorMessage } from '../lib/error-message';
import { slugify } from '../lib/slugify';
import { Alert } from './alert';
import { CategoryPhoto } from './category-photo';

const CONTROL =
  'min-h-11 w-full rounded-ui border border-ink/60 bg-white px-3 text-base aria-invalid:border-brand-orange-dark disabled:opacity-60';

type Errors = Record<string, string>;

function Field({
  name,
  label,
  errors,
  hint,
  children,
}: {
  name: string;
  label: string;
  errors: Errors;
  hint?: string;
  children: (props: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string;
  }) => ReactNode;
}) {
  const id = `category-${name}`;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(errors[name]),
        'aria-describedby': `${id}-info`,
      })}
      <p id={`${id}-info`} className="text-sm">
        {errors[name] ? (
          <span className="text-brand-orange-dark">{errors[name]}</span>
        ) : (
          <span className="text-stock-order">{hint}</span>
        )}
      </p>
    </div>
  );
}

export function CategoryForm({
  category,
  tree,
  defaultType,
  onSaved,
  onPhotoChange,
}: {
  category: Category | null;
  tree: Category[];
  defaultType: CategoryType;
  onSaved: () => void;
  onPhotoChange: () => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  // null : le slug suit le nom (création) ou reste celui d'origine.
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [type, setType] = useState(category?.type ?? defaultType);
  const [parentId, setParentId] = useState(category?.parentId ?? '');
  const [intro, setIntro] = useState(category?.intro ?? '');
  const [isActive, setActive] = useState(category?.isActive ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const slug = typedSlug ?? category?.slug ?? slugify(name);
  const hasChildren = Boolean(category?.children.length);
  const parents = tree.filter(
    (entry) => entry.type === type && entry.id !== category?.id,
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    const input: CategoryInput = {
      name,
      type,
      parentId: parentId || null,
      intro: intro.trim() || null,
      isActive,
      // Envoyé seulement s'il a été saisi : sinon l'API le génère ou le garde.
      slug: typedSlug && typedSlug !== category?.slug ? typedSlug : undefined,
    };
    try {
      await (category
        ? categoriesApi.update(category.id, input)
        : categoriesApi.create(input));
      onSaved();
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      if (!api?.errors) {
        setError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
      }
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {category ? (
        <CategoryPhoto
          categoryId={category.id}
          initial={category.imageUrl}
          onChange={onPhotoChange}
        />
      ) : (
        <p className="text-sm text-stock-order">
          Vous pourrez ajouter une photo après l’enregistrement.
        </p>
      )}
      {/* noValidate : les messages viennent de l'API, sous chaque champ. */}
      <form method="post" noValidate onSubmit={submit} className="space-y-2">
        {error && <Alert>{error}</Alert>}
        <Field name="name" label="Nom" errors={errors}>
          {(props) => (
            <Input
              {...props}
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field
          name="slug"
          label="Slug"
          errors={errors}
          hint={
            category
              ? 'Adresse de la page. Inchangée si vous renommez.'
              : 'Adresse de la page. Remplie d’après le nom.'
          }
        >
          {(props) => (
            <Input
              {...props}
              value={slug}
              maxLength={80}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setTypedSlug(event.target.value)}
            />
          )}
        </Field>
        <Field
          name="type"
          label="Type"
          errors={errors}
          hint={hasChildren ? 'Fixé : des sous-catégories en dépendent.' : ''}
        >
          {(props) => (
            <select
              {...props}
              className={CONTROL}
              value={type}
              disabled={hasChildren}
              onChange={(event) => {
                setType(event.target.value as CategoryType);
                setParentId('');
              }}
            >
              <option value="TECHNIQUE">Technique</option>
              <option value="FAMILY">Famille</option>
            </select>
          )}
        </Field>
        <Field
          name="parentId"
          label="Parent (facultatif)"
          errors={errors}
          hint={hasChildren ? 'Elle a déjà des sous-catégories.' : ''}
        >
          {(props) => (
            <select
              {...props}
              className={CONTROL}
              value={parentId}
              disabled={hasChildren}
              onChange={(event) => setParentId(event.target.value)}
            >
              <option value="">Aucun</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          name="intro"
          label="Introduction"
          errors={errors}
          hint={`${intro.length} / 1000`}
        >
          {(props) => (
            <textarea
              {...props}
              className={`${CONTROL} min-h-28 py-2`}
              value={intro}
              maxLength={1000}
              onChange={(event) => setIntro(event.target.value)}
            />
          )}
        </Field>
        <div className="flex items-center gap-2 pb-2">
          <Switch
            checked={isActive}
            onCheckedChange={setActive}
            aria-label="Catégorie active"
          />
          <span>{isActive ? 'Active' : 'Inactive (masquée en boutique)'}</span>
        </div>
        <Button type="submit" size="lg" fullWidth loading={pending}>
          Enregistrer
        </Button>
      </form>
    </div>
  );
}
