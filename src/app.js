import express from 'express';

import { handleError, handleNotFound } from './errors.js';

/**
 * @typedef {object} AppOptions
 * @property {string} dataFile Path to the JSON file that stores todos.
 */

/**
 * Create the Express app without starting a listener, so tests can call it
 * through supertest with their own temp data file.
 * @param {AppOptions} options
 * @returns {import('express').Express}
 */
export function createApp(options) {
  if (typeof options?.dataFile !== 'string' || options.dataFile.length === 0) {
    throw new TypeError('createApp: options.dataFile must be a non-empty string');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  // Todo routes are added in T3–T5.

  app.use(handleNotFound);
  app.use(handleError);
  return app;
}
