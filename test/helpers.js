import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createApp } from '../src/app.js';
import { openStore } from '../src/store.js';

/**
 * Make a temp folder with a data file path inside it. Never touches data/.
 * @returns {Promise<{ dataFile: string, cleanup: () => Promise<void> }>}
 */
export async function makeTempDataFile() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'todo-api-'));
  return {
    dataFile: path.join(dir, 'todos.json'),
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}

/**
 * Open a store on `dataFile` and build an app on it (like a server start).
 * @param {string} dataFile
 */
export async function startTestApp(dataFile) {
  const store = await openStore(dataFile);
  return createApp({ store });
}
