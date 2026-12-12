import type { LegalBlock, LegalData, LegalInline } from '../../lib/api/types';
import { Breadcrumb } from '../catalogue/Breadcrumb';

function Inline({ parts }: { parts: LegalInline[] }) {
  return parts.map((part, index) =>
    part.bold ? <strong key={index}>{part.text}</strong> : part.text,
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case 'h3':
      return (
        <h2 className="pt-2 font-display text-heading font-semibold text-brand-navy">
          {block.text}
        </h2>
      );
    case 'p':
      return (
        <p className="wrap-anywhere">
          <Inline parts={block.inline} />
        </p>
      );
    case 'ul':
    case 'ol': {
      const List = block.type;
      return (
        <List
          className={`${block.type === 'ul' ? 'list-disc' : 'list-decimal'} space-y-1 pl-5`}
        >
          {block.items.map((item, index) => (
            <li key={index} className="wrap-anywhere">
              <Inline parts={item} />
            </li>
          ))}
        </List>
      );
    }
    case 'table':
      // Une carte par ligne : rien ne déborde à 320 px.
      return (
        <ul className="space-y-3">
          {block.rows.map((row, index) => (
            <li
              key={index}
              className="space-y-1 rounded-ui border border-line p-3"
            >
              <p className="font-semibold wrap-anywhere">{row[0]}</p>
              <dl className="space-y-1 text-sm">
                {block.head.slice(1).map((label, column) => (
                  <div key={label}>
                    <dt className="font-semibold text-stock-order">{label}</dt>
                    <dd className="wrap-anywhere">{row[column + 1]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      );
  }
}

/** Une page légale : titre, puis les blocs de texte brut renvoyés par l'API. */
export function LegalPage({ page }: { page: LegalData }) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <Breadcrumb
        items={[{ label: 'Accueil', href: '/' }, { label: page.title }]}
      />
      <h1 className="font-display text-title font-semibold text-brand-navy">
        {page.title}
      </h1>
      {page.blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}
