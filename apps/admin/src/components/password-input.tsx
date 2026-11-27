'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { useState, type ComponentProps } from 'react';

type Props = Omit<ComponentProps<'input'>, 'type' | 'id'> & {
  id: string;
  label: string;
};

export function PasswordInput({ id, label, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...props}
        />
        <Button
          variant="secondary"
          aria-controls={id}
          aria-label={`${visible ? 'Masquer' : 'Afficher'} : ${label}`}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? 'Masquer' : 'Afficher'}
        </Button>
      </div>
    </div>
  );
}
