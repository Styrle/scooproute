import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (Neon Postgres connection string)'),
});

export const env = schema.parse(process.env);
export type Env = z.infer<typeof schema>;
