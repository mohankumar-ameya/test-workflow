import { randomUUID } from 'node:crypto';

import express from 'express';

import { validateCreate } from './validate.js';

/**
 * Wrap an async handler so a rejected promise reaches the error handler
 * (Express 4 does not do this by itself).
 * @param {(req: import('express').Request, res: import('express').Response) => Promise<void>} handler
 * @returns {import('express').RequestHandler}
 */
function wrapAsync(handler) {
  return (req, res, next) => {
    handler(req, res).catch(next);
  };
}

/**
 * Oldest first. Array#sort is stable, so equal timestamps keep file order.
 * @param {import('./store.js').Todo[]} todos
 * @returns {import('./store.js').Todo[]}
 */
function sortByCreatedAt(todos) {
  return todos.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/**
 * Routes for /todos.
 * @param {import('./store.js').TodoStore} store
 * @returns {import('express').Router}
 */
export function createTodosRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.status(200).json(sortByCreatedAt(store.list()));
  });

  router.post(
    '/',
    wrapAsync(async (req, res) => {
      const input = validateCreate(req.body);
      /** @type {import('./store.js').Todo} */
      const todo = {
        id: randomUUID(),
        title: input.title,
        done: input.done,
        createdAt: new Date().toISOString(),
      };
      await store.mutate((draft) => {
        draft.push(todo);
      });
      res.status(201).json(todo);
    }),
  );

  return router;
}
