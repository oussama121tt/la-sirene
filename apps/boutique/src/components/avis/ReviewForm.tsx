'use client';

import { Button } from '@la-sirene/ui/button';
import { useId, useState, type FormEvent } from 'react';
import { useHumanCheck, type HumanFields } from '../human-check';
import { StarRatingInput } from './StarRatingInput';

export interface ReviewFormValues {
  rating: number;
  title: string;
  body: string;
}

export interface ReviewFormProps {
  initialValues?: Partial<ReviewFormValues>;
  onSubmit: (
    values: ReviewFormValues,
    human?: HumanFields,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  submitLabel: string;
  className?: string;
}

/** Note, titre facultatif, texte : création ou modification d'un avis. */
export function ReviewForm({
  initialValues,
  onSubmit,
  submitLabel,
  className,
}: ReviewFormProps) {
  const human = useHumanCheck();
  const [rating, setRating] = useState<number | null>(
    initialValues?.rating ?? null,
  );
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [body, setBody] = useState(initialValues?.body ?? '');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const titleId = useId();
  const bodyId = useId();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedBody = body.trim();
    const bodyProblem =
      trimmedBody.length < 10
        ? 'Dix caractères au moins.'
        : trimmedBody.length > 1000
          ? 'Mille caractères au maximum.'
          : null;
    setRatingError(rating === null ? 'Choisissez une note.' : null);
    setBodyError(bodyProblem);
    if (rating === null || bodyProblem) {
      return;
    }

    setSending(true);
    setServerError(null);
    const result = await onSubmit({
      rating,
      title: title.trim(),
      body: trimmedBody,
    }, human.read());
    setSending(false);
    if (!result.ok) {
      setServerError(result.message);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={className ? `relative ${className}` : 'relative'}
    >
      {human.field}
      <div className="space-y-4 rounded-ui border border-line bg-white p-4">
        <StarRatingInput value={rating} onChange={setRating} error={ratingError ?? undefined} />

        <label htmlFor={titleId} className="block space-y-1">
          <span className="text-sm font-semibold text-ink">
            Titre (facultatif)
          </span>
          <input
            id={titleId}
            value={title}
            maxLength={80}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-11 w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink"
          />
        </label>

        <label htmlFor={bodyId} className="block space-y-1">
          <span className="text-sm font-semibold text-ink">Votre avis</span>
          <textarea
            id={bodyId}
            value={body}
            rows={4}
            maxLength={1000}
            aria-invalid={bodyError ? true : undefined}
            onChange={(event) => setBody(event.target.value)}
            className="w-full rounded-ui border border-ink/60 bg-white px-3 py-2 text-base text-ink aria-invalid:border-brand-orange-dark"
          />
          {bodyError && (
            <span className="block text-sm font-medium text-brand-orange-dark">
              {bodyError}
            </span>
          )}
        </label>

        <p className="text-sm text-stock-order">
          Votre avis sera publié après vérification.
        </p>

        {serverError && (
          <p role="alert" className="text-sm font-medium text-brand-orange-dark">
            {serverError}
          </p>
        )}

        <Button type="submit" disabled={sending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
