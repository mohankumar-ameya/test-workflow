import { createApp } from './app.js';
import { loadConfig } from './config.js';

/**
 * Entry point: read config, build the app, start listening.
 * Exits non-zero with a clear message if startup fails.
 */
function startServer() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (err) {
    console.error(`[startup] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  const app = createApp({ dataFile: config.dataFile });
  const server = app.listen(config.port, () => {
    console.log(`Todo API listening on port ${config.port} (data file: ${config.dataFile})`);
  });
  server.on('error', (err) => {
    console.error(`[startup] Cannot listen on port ${config.port}: ${err.message}`);
    process.exit(1);
  });
}

startServer();
