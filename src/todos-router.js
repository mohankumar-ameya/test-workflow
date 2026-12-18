import { randomUUID } from 'node:crypto';

import express from 'express';

import { ApiError } from './errors.js';
import { validateCreate, validatePatch } from './validate.js';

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
 * @param {string} id
 * @returns {ApiError}
 */
function buildNotFoundError(id) {
  return new ApiError(404, 'NOT_FOUND', `Todo ${id} not found`);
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

  // Any id that matches no todo (including a non-UUID) is a 404.
  router.get('/:id', (req, res) => {
    const todo = store.list().find((item) => item.id === req.params.id);
    if (todo === undefined) throw buildNotFoundError(req.params.id);
    res.status(200).json(todo);
  });

  router.patch(
    '/:id',
    wrapAsync(async (req, res) => {
      const patch = validatePatch(req.body);
      const { id } = req.params;
      // Look up inside the queued change so a concurrent DELETE cannot slip in between.
      const updated = await store.mutate((draft) => {
        const todo = draft.find((item) => item.id === id);
        if (todo === undefined) throw buildNotFoundError(id);
        Object.assign(todo, patch);
        return { ...todo };
      });
      res.status(200).json(updated);
    }),
  );

  router.delete(
    '/:id',
    wrapAsync(async (req, res) => {
      const { id } = req.params;
      await store.mutate((draft) => {
        const index = draft.findIndex((item) => item.id === id);
        if (index === -1) throw buildNotFoundError(id);
        draft.splice(index, 1);
      });
      res.status(204).end();
    }),
  );

  return router;
}
