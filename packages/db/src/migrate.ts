import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { env } from './env';

async function main() {
  const migrationClient = postgres(env.DATABASE_URL, { max: 1 });
  const db = drizzle(migrationClient);
  await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  await migrationClient.end();
  console.log('✅ Migrations applied');
}

main().catch((err) => {
  console.error('❌ Migration failed');
  console.error(err);
  process.exit(1);
});
