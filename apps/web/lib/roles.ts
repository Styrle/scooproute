export type Role = 'customer' | 'vendor' | 'admin';

/** Path prefixes that make up the customer surface (guarded for role=customer). */
export const CUSTOMER_PREFIXES = ['/map'] as const;

/** All vendor routes live under this segment (guarded for role=vendor). */
export const VENDOR_PREFIX = '/vendor';

export function homeForRole(role: Role | undefined): string {
  return role === 'vendor' ? '/vendor/dashboard' : '/map';
}
