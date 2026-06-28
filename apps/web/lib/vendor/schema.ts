import { z } from 'zod';

export const PresenceSchema = z.object({
  online: z.boolean(),
});

export type PresenceInput = z.infer<typeof PresenceSchema>;

const emptyToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

/** t31 — editable vendor profile fields (presence + location are managed elsewhere). */
export const ProfileSchema = z.object({
  truckName: z.string().trim().min(1, 'Truck name is required').max(120),
  businessId: z.preprocess(emptyToNull, z.string().trim().max(120).nullable()).optional(),
  photoUrl: z
    .preprocess(emptyToNull, z.string().trim().url('Enter a valid URL').max(2048).nullable())
    .optional(),
  contactPhone: z.preprocess(emptyToNull, z.string().trim().max(40).nullable()).optional(),
});

export type ProfileInput = z.infer<typeof ProfileSchema>;

/** t32 — menu management. Prices are minor units (pence). */
export const MenuCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  priceCents: z.number().int().min(0).max(100_000),
});

export const MenuUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120).optional(),
  priceCents: z.number().int().min(0).max(100_000).optional(),
  inStock: z.boolean().optional(),
});

export const MenuDeleteSchema = z.object({
  id: z.string().uuid(),
});
