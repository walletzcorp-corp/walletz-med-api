// Sobe um PostgreSQL local (binários reais via npm) para quem não usa Docker.
// Uso: npm run db:local   (deixe o terminal aberto; Ctrl+C encerra)
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';

const port = Number(process.env.POSTGRES_PORT ?? 5436);
const dataDir = './.pgdata';
const databases = ['walletzmed_dev', 'walletzmed_test'];

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
});

const firstRun = !existsSync(`${dataDir}/PG_VERSION`);
if (firstRun) {
  await pg.initialise();
}
await pg.start();
for (const name of databases) {
  try {
    await pg.createDatabase(name);
  } catch {
    // banco já existe
  }
}
console.log(`PostgreSQL local pronto em localhost:${port} (bancos: ${databases.join(', ')})`);

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
