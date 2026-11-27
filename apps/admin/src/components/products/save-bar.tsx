import { Button } from '@la-sirene/ui/button';

/** Barre fixe en bas : état de la fiche et enregistrement. */
export function SaveBar({
  dirty,
  saving,
  error,
  onSave,
}: {
  dirty: boolean;
  saving: boolean;
  error?: string | null;
  onSave: () => void;
}) {
  const state = saving
    ? 'Enregistrement…'
    : dirty
      ? 'Modifications non enregistrées'
      : 'Enregistré';
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-safe pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-6xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p role="status" className="font-semibold">
            {state}
          </p>
          {error && (
            <p role="alert" className="text-sm text-brand-orange-dark">
              {error}
            </p>
          )}
        </div>
        <Button
          size="lg"
          className="shrink-0"
          loading={saving}
          disabled={!dirty}
          onClick={onSave}
        >
          Enregistrer
        </Button>
      </div>
    </div>
  );
}
