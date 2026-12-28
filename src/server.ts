import { createApp } from './app';

async function main() {
  const port = Number(process.env.PORT ?? 3000);
  const database = process.env.DATABASE_PATH ?? 'data/idle-market.sqlite';

  const app = await createApp(database);
  await app.listen({ port, host: '127.0.0.1' });
  console.log(`闲置集市已启动：http://127.0.0.1:${port}（数据库：${database}）`);

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, async () => {
      await app.close();
      process.exit(0);
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
