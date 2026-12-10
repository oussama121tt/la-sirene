'use client';

import { ForgotPasswordForm } from '../../components/compte/ForgotPasswordForm';
import { forgotPassword } from '../../lib/compte/account-api';

export function ForgotPasswordClient() {
  return (
    <ForgotPasswordForm
      onSubmit={async (email) => {
        await forgotPassword(email);
      }}
    />
  );
}
