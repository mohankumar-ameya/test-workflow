import { readFile } from 'node:fs/promises';

import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeTempDataFile, startTestApp } from './helpers.js';

describe('AC5: DELETE /todos/:id', () => {
  let dataFile = '';
  /** @type {() => Promise<void>} */
  let cleanup;
  /** @type {import('express').Express} */
  let app;

  beforeEach(async () => {
    ({ dataFile, cleanup } = await makeTempDataFile());
    app = await startTestApp(dataFile);
  });

  afterEach(async () => {
    await cleanup();
  });

  it('returns 204 with no body, then 404 on a second delete', async () => {
    const { body: todo } = await request(app).post('/todos').send({ title: 'Buy milk' });

    const first = await request(app).delete(`/todos/${todo.id}`);
    expect(first.status).toBe(204);
    expect(first.text).toBe('');

    const second = await request(app).delete(`/todos/${todo.id}`);
    expect(second.status).toBe(404);
    expect(second.body.error.code).toBe('NOT_FOUND');
  });

  it('removes only that todo, from memory and from the file', async () => {
    const { body: keep } = await request(app).post('/todos').send({ title: 'keep' });
    const { body: remove } = await request(app).post('/todos').send({ title: 'remove' });

    await request(app).delete(`/todos/${remove.id}`);

    expect((await request(app).get('/todos')).body).toEqual([keep]);
    expect((await request(app).get(`/todos/${remove.id}`)).status).toBe(404);
    expect(JSON.parse(await readFile(dataFile, 'utf8'))).toEqual([keep]);
  });

  it('returns 404 for a non-UUID id', async () => {
    const res = await request(app).delete('/todos/not-a-uuid');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
