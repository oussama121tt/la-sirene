'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { OtpStep } from '../../../components/compte/OtpStep';
import { PhoneLoginForm } from '../../../components/compte/PhoneLoginForm';
import { login, startOtp } from '../../../lib/compte/account-api';

export function ConnexionClient() {
  const router = useRouter();
  const [phone, setPhone] = useState<string | null>(null);

  if (phone) {
    return (
      <OtpStep
        phone8={phone}
        onVerify={async (code) => {
          const result = await login(phone, code);
          if (result.ok) {
            router.replace('/compte');
            return { ok: true };
          }
          return { ok: false, message: result.message };
        }}
        onResend={async () => {
          await startOtp(phone);
        }}
        onChangePhone={() => setPhone(null)}
      />
    );
  }

  return (
    <PhoneLoginForm
      onSubmit={async (phone8) => {
        const result = await startOtp(phone8);
        if (result.ok) {
          setPhone(phone8);
          return { ok: true };
        }
        return { ok: false, message: result.message };
      }}
    />
  );
}
