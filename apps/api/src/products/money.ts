// Montants en dinars : 3 décimales, en chaînes dans le JSON, jamais de
// nombres à virgule flottante (Prisma.Decimal pour tout calcul).
import { ValidateBy } from 'class-validator';
import { Prisma } from '../generated/prisma/client.js';

export const MONEY_PATTERN = /^\d{1,6}(\.\d{1,3})?$/;
export const MAX_PRICE = new Prisma.Decimal('100000');
export const MONEY_ERROR =
  'Saisissez un montant positif de 100 000 DT au maximum, 3 décimales (ex. « 125.500 »).';

export function isMoney(value: unknown): boolean {
  if (typeof value !== 'string' || !MONEY_PATTERN.test(value)) {
    return false;
  }
  const amount = new Prisma.Decimal(value);
  return amount.gt(0) && amount.lte(MAX_PRICE);
}

export const IsMoney = () =>
  ValidateBy({
    name: 'money',
    validator: { validate: isMoney, defaultMessage: () => MONEY_ERROR },
  });

export function formatMoney(value: Prisma.Decimal | null): string | null {
  return value === null ? null : value.toFixed(3);
}
