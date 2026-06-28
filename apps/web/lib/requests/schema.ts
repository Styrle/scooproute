import { z } from 'zod';

export const CreateRequestSchema = z.object({
  location: z.object({
    lng: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
  }),
  quantity: z.number().int().min(1).max(20),
  flavours: z.array(z.string().min(1)).max(10).optional(),
});

export type CreateRequestInput = z.infer<typeof CreateRequestSchema>;
