'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { categoriesApi, type Category } from '../../lib/categories';
import { errorMessage } from '../../lib/error-message';
import { productsApi } from '../../lib/products';
import { Alert } from '../alert';
import { CONTROL, Field, type Errors } from '../field';
import { categoryOptions } from './product-filters';

/** Nom et famille suffisent : le reste se complète sur la fiche. */
export function NewProductForm({
  onCreated,
}: {
  onCreated: (id: string) => void;
}) {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [name, setName] = useState('');
  const [familyId, setFamily] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    categoriesApi.list().then(setCategories, (cause: unknown) => {
      setError(errorMessage(cause));
    });
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setError(null);
    try {
      const product = await productsApi.create({
        name,
        categoryIds: familyId ? [familyId] : [],
        variants: [{}],
      });
      onCreated(product.id);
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
    <form method="post" noValidate onSubmit={submit} className="space-y-2">
      {error && <Alert>{error}</Alert>}
      <Field name="name" label="Nom" errors={errors}>
        {(props) => (
          <Input
            {...props}
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <Field name="categoryIds" label="Famille" errors={errors}>
        {(props) => (
          <select
            {...props}
            className={CONTROL}
            value={familyId}
            disabled={!categories}
            onChange={(event) => setFamily(event.target.value)}
          >
            <option value="">Choisissez une famille</option>
            {categoryOptions(categories ?? [], 'FAMILY').map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Créer le brouillon
      </Button>
    </form>
  );
}
