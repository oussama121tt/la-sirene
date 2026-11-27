import type { Metadata } from 'next';
import { AttributesManager } from '../../../../../components/attributes-manager';

export const metadata: Metadata = { title: 'Caractéristiques' };

export default async function AttributesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AttributesManager categoryId={id} />;
}
