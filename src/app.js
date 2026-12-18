import express from 'express';

import { handleError, handleNotFound } from './errors.js';
import { createTodosRouter } from './todos-router.js';

/**
 * @typedef {object} AppOptions
 * @property {import('./store.js').TodoStore} store Open todo store.
 */

/**
 * Create the Express app without starting a listener. The caller opens
 * the store, so tests can pass a store on a temp file (or a failing one).
 * @param {AppOptions} options
 * @returns {import('express').Express}
 */
export function createApp(options) {
  const store = options?.store;
  if (typeof store?.list !== 'function' || typeof store?.mutate !== 'function') {
    throw new TypeError('createApp: options.store must be a TodoStore (see openStore)');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.use('/todos', createTodosRouter(store));

  app.use(handleNotFound);
  app.use(handleError);
  return app;
}
