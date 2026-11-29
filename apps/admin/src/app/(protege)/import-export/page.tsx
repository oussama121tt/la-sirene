import type { Metadata } from 'next';
import { ImportExport } from '../../../components/excel/import-export';

export const metadata: Metadata = { title: 'Import / Export' };

export default function ImportExportPage() {
  return <ImportExport />;
}
