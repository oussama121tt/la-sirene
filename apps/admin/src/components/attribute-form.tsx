'use client';

import { Button } from '@la-sirene/ui/button';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api';
import { attributesApi, type Attribute } from '../lib/attributes';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';
import {
  AttributeDraftFields,
  draftInput,
  draftOf,
  type AttributeDraft,
} from './attribute-draft';
import type { Errors } from './field';

export function AttributeForm({
  categoryId,
  attribute,
  onSaved,
}: {
  categoryId: string;
  attribute: Attribute | null;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<AttributeDraft>(() => draftOf(attribute));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    const input = draftInput(draft);
    try {
      await (attribute
        ? attributesApi.update(categoryId, attribute.id, input)
        : attributesApi.create(categoryId, input));
      onSaved();
    } catch (cause) {
      const api = cause instanceof ApiError ? cause : null;
      setErrors(api?.errors ?? {});
      // Les refus 409 (caractéristique utilisée) sont rédigés par l'API.
      if (!api?.errors) {
        setError(api?.kind === 'invalid' ? api.message : errorMessage(cause));
      }
      setPending(false);
    }
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-2">
      <AttributeDraftFields draft={draft} onChange={setDraft} errors={errors} />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Enregistrer
      </Button>
    </form>
  );
}
