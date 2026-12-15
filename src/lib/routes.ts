import type { PageKey } from '@/lib/types';

export const authPaths = {
  login: '/login',
  changePassword: '/change-password',
  selectClinic: '/select-clinic',
} as const;

export const pagePath = (page: PageKey) => `/${page}`;
export const patientPath = (id: string) => `/patients/${encodeURIComponent(id)}`;
