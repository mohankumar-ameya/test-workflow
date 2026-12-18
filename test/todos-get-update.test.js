import { readFile } from 'node:fs/promises';

import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeTempDataFile, startTestApp } from './helpers.js';

describe('GET /todos/:id and PATCH /todos/:id', () => {
  let dataFile = '';
  /** @type {() => Promise<void>} */
  let cleanup;
  /** @type {import('express').Express} */
  let app;
  /** @type {{ id: string, title: string, done: boolean, createdAt: string }} */
  let existing;

  beforeEach(async () => {
    ({ dataFile, cleanup } = await makeTempDataFile());
    app = await startTestApp(dataFile);
    existing = (await request(app).post('/todos').send({ title: 'Buy milk' })).body;
  });

  afterEach(async () => {
    await cleanup();
  });

  /** @returns {Promise<string>} */
  function readDataFileText() {
    return readFile(dataFile, 'utf8');
  }

  describe('AC3: get by id', () => {
    it('returns 200 and the todo', async () => {
      const res = await request(app).get(`/todos/${existing.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(existing);
    });

    it.each([
      ['unknown UUID', '00000000-0000-4000-8000-000000000000'],
      ['non-UUID id', 'not-a-uuid'],
    ])('returns 404 NOT_FOUND for %s', async (_label, id) => {
      const res = await request(app).get(`/todos/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain(id);
    });
  });

  describe('AC4: partial update', () => {
    it('updates done only and keeps other fields', async () => {
      const res = await request(app).patch(`/todos/${existing.id}`).send({ done: true });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ...existing, done: true });
    });

    it('updates title only (trimmed) and keeps other fields', async () => {
      const res = await request(app).patch(`/todos/${existing.id}`).send({ title: '  Buy oat milk ' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ...existing, title: 'Buy oat milk' });
    });

    it('updates both fields; id and createdAt never change', async () => {
      const res = await request(app).patch(`/todos/${existing.id}`).send({ title: 'New', done: true });
      expect(res.body).toEqual({ id: existing.id, title: 'New', done: true, createdAt: existing.createdAt });
    });

    it('persists the update to the file and GET returns it', async () => {
      await request(app).patch(`/todos/${existing.id}`).send({ done: true });

      const restartedApp = await startTestApp(dataFile);
      const res = await request(restartedApp).get(`/todos/${existing.id}`);
      expect(res.body.done).toBe(true);
    });

    it('returns 404 NOT_FOUND for an unknown id and writes nothing', async () => {
      const before = await readDataFileText();
      const res = await request(app).patch('/todos/00000000-0000-4000-8000-000000000000').send({ done: true });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(await readDataFileText()).toBe(before);
    });
  });

  describe('AC6 + edge cases 4-5: invalid PATCH input returns 400 and writes nothing', () => {
    it.each([
      ['empty body (EC5)', {}, 'at least one'],
      ['id field (EC4)', { id: 'abc' }, 'id'],
      ['createdAt field (EC4)', { createdAt: '2020-01-01T00:00:00.000Z' }, 'createdAt'],
      ['unknown field (EC4)', { done: true, foo: 1 }, 'foo'],
      ['empty title', { title: '' }, 'title'],
      ['whitespace title', { title: '   ' }, 'title'],
      ['title over 200 chars', { title: 'x'.repeat(201) }, 'title'],
      ['numeric title', { title: 123 }, 'title'],
      ['string done', { done: 'yes' }, 'done'],
      ['null done', { done: null }, 'done'],
      ['array body', [{ done: true }], 'object'],
    ])('%s', async (_label, body, fieldInMessage) => {
      const before = await readDataFileText();
      const res = await request(app).patch(`/todos/${existing.id}`).send(body);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain(fieldInMessage);
      expect(await readDataFileText()).toBe(before);
    });

    it('returns 400 INVALID_JSON for malformed JSON', async () => {
      const res = await request(app)
        .patch(`/todos/${existing.id}`)
        .set('Content-Type', 'application/json')
        .send('{"done":');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
    });
  });
});
