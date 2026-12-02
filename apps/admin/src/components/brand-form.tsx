'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';
import { brandsApi, type Brand, type BrandInput } from '../lib/brands';
import { confirmHide } from '../lib/confirm-hide';
import { errorMessage } from '../lib/error-message';
import { sendPending, usePendingFiles } from '../lib/pending-files';
import { slugify } from '../lib/slugify';
import { Alert } from './alert';
import { Field, type Errors } from './field';
import { ImageField } from './image-field';
import { PendingImage } from './pending-images';

export function BrandForm({
  brand,
  onSaved,
  onLogoChange,
}: {
  brand: Brand | null;
  onSaved: () => void;
  onLogoChange: () => void;
}) {
  const [name, setName] = useState(brand?.name ?? '');
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [isActive, setActive] = useState(brand?.isActive ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Le logo choisi avant l'enregistrement, envoyé juste après.
  const logo = usePendingFiles(1);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const slug = typedSlug ?? brand?.slug ?? slugify(name);

  /** Envoie le logo ; sinon la marque reste créée, avec un nouvel essai. */
  async function sendLogo(id: string) {
    const [file] = logo.files;
    if (!file || file.status === 'done') {
      onSaved();
      return;
    }
    setPending(true);
    const sent = await sendPending(
      [file],
      (blob) => brandsApi.setLogo(id, blob),
      logo.update,
    );
    setPending(false);
    if (sent) {
      onSaved();
    } else {
      onLogoChange();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (createdId) {
      await sendLogo(createdId);
      return;
    }
    if (
      brand?.isActive &&
      !isActive &&
      !confirmHide(brand.publishedProductCount, 'marque')
    ) {
      return;
    }
    setPending(true);
    setErrors({});
    setError(null);
    const input: BrandInput = {
      name,
      isActive,
      slug: typedSlug && typedSlug !== brand?.slug ? typedSlug : undefined,
    };
    try {
      if (brand) {
        await brandsApi.update(brand.id, input);
        onSaved();
        return;
      }
      const created = await brandsApi.create(input);
      setCreatedId(created.id);
      await sendLogo(created.id);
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
      {brand ? (
        <ImageField
          legend="Logo"
          alt="Logo actuel de la marque"
          noun={{ the: 'le logo', a: 'un logo', keep: 'Garder le logo' }}
          emptyText="Aucun logo."
          contain
          initial={brand.logoUrl}
          upload={async (file, onProgress) =>
            (await brandsApi.setLogo(brand.id, file, onProgress)).logoUrl
          }
          remove={() => brandsApi.removeLogo(brand.id)}
          onChange={onLogoChange}
          advice="Conseil : un logo carré, sur fond clair ou transparent."
        />
      ) : (
        <PendingImage
          legend="Logo"
          noun={{ the: 'le logo', a: 'un logo' }}
          emptyText="Aucun logo."
          contain
          file={logo.files[0] ?? null}
          onPick={logo.replace}
          onRemove={() => logo.replace(null)}
          advice="Conseil : un logo carré, sur fond clair ou transparent."
        />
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
          hint={
            brand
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
        <div className="flex items-center gap-2 pb-2">
          <Switch
            checked={isActive}
            onCheckedChange={setActive}
            aria-label="Marque active"
          />
          <span>{isActive ? 'Active' : 'Inactive (masquée en boutique)'}</span>
        </div>
        {createdId && (
          <Alert>
            La marque est créée, mais le logo n’a pas pu être envoyé. Réessayez,
            ou fermez et ajoutez-le plus tard.
          </Alert>
        )}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {createdId ? 'Réessayer l’envoi du logo' : 'Enregistrer'}
        </Button>
        {createdId && (
          <Button variant="secondary" fullWidth onClick={onSaved}>
            Fermer sans logo
          </Button>
        )}
      </form>
    </div>
  );
}
