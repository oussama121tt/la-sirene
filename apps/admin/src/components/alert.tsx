import { cn } from '@la-sirene/ui/cn';

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success';
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-ui border bg-white p-3 text-base',
        tone === 'error'
          ? 'border-brand-orange-dark text-brand-orange-dark'
          : 'border-stock-available text-stock-available',
      )}
    >
      {children}
    </p>
  );
}
