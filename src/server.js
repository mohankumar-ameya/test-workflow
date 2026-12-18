import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { openStore } from './store.js';

/**
 * Entry point: read config, open the store, build the app, start listening.
 * Exits non-zero with a clear message if startup fails, including a
 * corrupt data file (which is left untouched).
 * @returns {Promise<void>}
 */
async function startServer() {
  const config = loadConfig(process.env);
  const store = await openStore(config.dataFile);

  const app = createApp({ store });
  const server = app.listen(config.port, () => {
    console.log(`Todo API listening on port ${config.port} (data file: ${config.dataFile})`);
  });
  server.on('error', (err) => {
    console.error(`[startup] Cannot listen on port ${config.port}: ${err.message}`);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error(`[startup] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
