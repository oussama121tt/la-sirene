import { api } from '../api';
import type { Coupon } from './discount';
import type { CouponFormValues } from '../../components/promos/CouponForm';

const ROOT = '/api/admin/coupons';

function toBody(values: CouponFormValues) {
  return {
    code: values.code,
    type: values.kind,
    value: values.value,
    minSubtotal: values.minSubtotal || null,
    startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : null,
    endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
    usageLimit: values.usageLimit ? Number(values.usageLimit) : null,
  };
}

export const couponsApi = {
  list: (search?: string) =>
    api<Coupon[]>(`${ROOT}${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  create: (values: CouponFormValues) =>
    api<Coupon>(ROOT, { method: 'POST', body: toBody(values) }),
  update: (id: string, values: CouponFormValues) =>
    api<Coupon>(`${ROOT}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: toBody(values),
    }),
  setActive: (id: string, active: boolean) =>
    api<Coupon>(`${ROOT}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { active },
    }),
};
