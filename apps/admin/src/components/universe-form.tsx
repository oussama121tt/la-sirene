'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { slugify } from '../lib/slugify';
import { universesApi, type Universe, type UniverseInput } from '../lib/universes';
import { Alert } from './alert';
import { AutoTextarea } from './auto-textarea';
import { CONTROL, Field, type Errors } from './field';
import { ImageField } from './image-field';

export function UniverseForm({
  universe,
  onSaved,
  onImageChange,
}: {
  universe: Universe | null;
  onSaved: () => void;
  onImageChange: () => void;
}) {
  const [name, setName] = useState(universe?.name ?? '');
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [intro, setIntro] = useState(universe?.intro ?? '');
  const [isActive, setActive] = useState(universe?.isActive ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const slug = typedSlug ?? universe?.slug ?? slugify(name);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    const input: UniverseInput = {
      name,
      intro: intro.trim() || null,
      isActive,
      slug: typedSlug && typedSlug !== universe?.slug ? typedSlug : undefined,
    };
    try {
      if (universe) await universesApi.update(universe.id, input);
      else await universesApi.create(input);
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
      {universe ? (
        <ImageField
          legend="Photo"
          alt="Photo actuelle de l’univers"
          noun={{ the: 'la photo', a: 'une photo', keep: 'Garder la photo' }}
          emptyText="Aucune photo."
          initial={universe.imageUrl}
          upload={async (file, onProgress) =>
            (await universesApi.setImage(universe.id, file, onProgress))
              .imageUrl
          }
          remove={() => universesApi.removeImage(universe.id)}
          onChange={onImageChange}
          advice="Conseil : une photo large, qui montre l’ambiance de l’univers."
        />
      ) : (
        <p className="text-sm text-stock-order">
          Vous pourrez ajouter la photo juste après avoir créé l’univers.
        </p>
      )}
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
          hint="Adresse de la page. Remplie d’après le nom."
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
        <Field name="intro" label="Introduction (facultative)" errors={errors}>
          {(props) => (
            <AutoTextarea
              {...props}
              className={CONTROL}
              value={intro}
              maxLength={1000}
              onValueChange={setIntro}
            />
          )}
        </Field>
        <div className="flex items-center gap-2 pb-2">
          <Switch
            checked={isActive}
            onCheckedChange={setActive}
            disabled={universe?.isDefault}
            aria-label="Univers actif"
          />
          <span>
            {universe?.isDefault
              ? 'Toujours actif (les techniques y sont rattachées)'
              : isActive
                ? 'Actif'
                : 'Inactif (masqué en boutique, avec ses familles)'}
          </span>
        </div>
        <Button type="submit" size="lg" fullWidth loading={pending}>
          Enregistrer
        </Button>
      </form>
    </div>
  );
}
