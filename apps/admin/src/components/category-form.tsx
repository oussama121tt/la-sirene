'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';
import {
  categoriesApi,
  type Category,
  type CategoryInput,
  type CategoryType,
} from '../lib/categories';
import { errorMessage } from '../lib/error-message';
import { confirmHide, hiddenByCategory } from '../lib/confirm-hide';
import { categoryImageApi } from '../lib/images';
import { sendPending, usePendingFiles } from '../lib/pending-files';
import { slugify } from '../lib/slugify';
import { Alert } from './alert';
import {
  AttributeDraftFields,
  draftInput,
  emptyDraft,
  type AttributeDraft,
} from './attribute-draft';
import { CategoryPhoto } from './category-photo';
import { PendingImage } from './pending-images';
import type { Universe } from '../lib/universes';
import { CONTROL, Field, type Errors } from './field';

export function CategoryForm({
  category,
  tree,
  universes,
  defaultType,
  onSaved,
  onPhotoChange,
}: {
  category: Category | null;
  tree: Category[];
  universes: Universe[];
  defaultType: CategoryType;
  onSaved: () => void;
  onPhotoChange: () => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  // null : le slug suit le nom (création) ou reste celui d'origine.
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [type, setType] = useState(category?.type ?? defaultType);
  const [parentId, setParentId] = useState(category?.parentId ?? '');
  // Pêche par défaut ; seules les familles de premier niveau choisissent.
  const [universeId, setUniverseId] = useState(
    category?.universeId ?? universes.find((entry) => entry.isDefault)?.id ?? '',
  );
  const [intro, setIntro] = useState(category?.intro ?? '');
  const [isActive, setActive] = useState(category?.isActive ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // À la création : image et caractéristiques sont saisies d'emblée.
  const image = usePendingFiles(1);
  const [drafts, setDrafts] = useState<AttributeDraft[]>([]);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const slug = typedSlug ?? category?.slug ?? slugify(name);
  const hasChildren = Boolean(category?.children.length);
  const parents = tree.filter(
    (entry) => entry.type === type && entry.id !== category?.id,
  );

  /** Envoie l'image ; sinon la catégorie reste créée, avec un nouvel essai. */
  async function sendImage(id: string) {
    const [file] = image.files;
    if (!file || file.status === 'done') {
      onSaved();
      return;
    }
    setPending(true);
    const sent = await sendPending(
      [file],
      (blob) => categoryImageApi.set(id, blob),
      image.update,
    );
    setPending(false);
    if (sent) {
      onSaved();
    } else {
      onPhotoChange();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (createdId) {
      await sendImage(createdId);
      return;
    }
    if (
      category?.isActive &&
      !isActive &&
      !confirmHide(hiddenByCategory(category), 'catégorie')
    ) {
      return;
    }
    setPending(true);
    setErrors({});
    setError(null);
    const input: CategoryInput = {
      name,
      type,
      parentId: parentId || null,
      universeId:
        type === 'FAMILY' && !parentId && universeId ? universeId : undefined,
      intro: intro.trim() || null,
      isActive,
      // Envoyé seulement s'il a été saisi : sinon l'API le génère ou le garde.
      slug: typedSlug && typedSlug !== category?.slug ? typedSlug : undefined,
    };
    try {
      if (category) {
        await categoriesApi.update(category.id, input);
        onSaved();
        return;
      }
      if (type === 'FAMILY' && drafts.length) {
        input.attributes = drafts.map(draftInput);
      }
      const created = await categoriesApi.create(input);
      setCreatedId(created.id);
      await sendImage(created.id);
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      if (!api?.errors) {
        setError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
      } else if (
        Object.keys(api.errors).some((key) => key.startsWith('attributes'))
      ) {
        setError('Corrigez les caractéristiques signalées.');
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
        <PendingImage
          legend="Photo"
          noun={{ the: 'la photo', a: 'une photo' }}
          emptyText="Aucune photo."
          file={image.files[0] ?? null}
          onPick={image.replace}
          onRemove={() => image.replace(null)}
          advice="Conseil : une photo carrée, le sujet au centre."
        />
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
        {type === 'FAMILY' && !parentId && (
          <Field
            name="universeId"
            label="Univers"
            errors={errors}
            hint="Chaque famille appartient à un seul univers ; ses sous-familles le suivent."
          >
            {(props) => (
              <select
                {...props}
                className={CONTROL}
                value={universeId}
                onChange={(event) => setUniverseId(event.target.value)}
              >
                {universes.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                    {entry.isActive ? '' : ' (inactif)'}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {type === 'TECHNIQUE' && (
          <p className="text-sm text-stock-order">
            Les techniques appartiennent à l’univers Pêche.
          </p>
        )}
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
        {!category && type === 'FAMILY' && !createdId && (
          <section
            aria-labelledby="new-attributes"
            className="space-y-3 rounded-ui border border-line p-3"
          >
            <h3 id="new-attributes" className="font-semibold text-brand-navy">
              Caractéristiques
            </h3>
            <p className="text-sm text-stock-order">
              Facultatif : ce que l’on saisit pour chaque produit de cette
              famille (longueur, couleur…). Vous pourrez en ajouter ensuite.
            </p>
            {drafts.map((draft, index) => (
              <div
                key={index}
                role="group"
                aria-label={`Caractéristique ${index + 1}`}
                className="space-y-2 rounded-ui border border-line bg-surface p-3"
              >
                <AttributeDraftFields
                  idPrefix={`new-attribute-${index}`}
                  draft={draft}
                  errors={Object.fromEntries(
                    Object.entries(errors)
                      .filter(([key]) => key.startsWith(`attributes.${index}.`))
                      .map(([key, value]) => [
                        key.slice(`attributes.${index}.`.length),
                        value,
                      ]),
                  )}
                  onChange={(next) =>
                    setDrafts((list) =>
                      list.map((entry, at) => (at === index ? next : entry)),
                    )
                  }
                />
                <Button
                  variant="destructive"
                  fullWidth
                  aria-label={`Retirer la caractéristique ${index + 1}`}
                  onClick={() =>
                    setDrafts((list) => list.filter((_, at) => at !== index))
                  }
                >
                  Retirer
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setDrafts((list) => [...list, emptyDraft()])}
            >
              Ajouter une caractéristique
            </Button>
          </section>
        )}
        {createdId && (
          <Alert>
            La catégorie est créée, mais la photo n’a pas pu être envoyée.
            Réessayez, ou fermez et ajoutez-la plus tard.
          </Alert>
        )}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {createdId ? 'Réessayer l’envoi de la photo' : 'Enregistrer'}
        </Button>
        {createdId && (
          <Button variant="secondary" fullWidth onClick={onSaved}>
            Fermer sans photo
          </Button>
        )}
      </form>
    </div>
  );
}
