import { parseDescription } from '../lib/description';

/**
 * Un texte saisi par l'administrateur : paragraphes (ligne vide) et listes (« - »),
 * rendus en éléments React. Jamais de HTML interprété.
 */
export function PlainText({ text }: { text: string | null | undefined }) {
  const blocks = parseDescription(text);
  if (blocks.length === 0) return null;
  return (
    <div className="max-w-prose space-y-3">
      {blocks.map((block, index) =>
        block.type === 'list' ? (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {block.items.map((item, position) => (
              <li key={position} className="wrap-anywhere">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p key={index} className="wrap-anywhere">
            {block.text}
          </p>
        ),
      )}
    </div>
  );
}
