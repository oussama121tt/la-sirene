'use client';

import { ExportCards } from './export-cards';
import { ImportSteps } from './import-steps';

export function ImportExport() {
  // Toute l'équipe (ADMIN et EMPLOYE) importe et exporte ; seuls les prix
  // d'achat sont réservés à ADMIN (l'API le vérifie).
  const canImport = true;
  return (
    <div data-wide className="space-y-4">
      <h1 className="text-title font-semibold">Import / Export</h1>
      <section aria-labelledby="export-title" className="space-y-2">
        <h2 id="export-title" className="text-heading font-semibold">
          Exporter
        </h2>
        <ExportCards />
      </section>
      {canImport && (
        <section aria-labelledby="import-title" className="space-y-2">
          <h2 id="import-title" className="text-heading font-semibold">
            Importer
          </h2>
          <ImportSteps />
        </section>
      )}
    </div>
  );
}
