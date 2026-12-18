import { readFile } from 'node:fs/promises';

import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeTempDataFile, startTestApp } from './helpers.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('POST /todos and GET /todos', () => {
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

  /** @returns {Promise<unknown>} */
  async function readDataFile() {
    return JSON.parse(await readFile(dataFile, 'utf8'));
  }

  describe('AC1: create', () => {
    it('returns 201 and a new todo', async () => {
      const res = await request(app).post('/todos').send({ title: 'Buy milk' });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.stringMatching(UUID_V4),
        title: 'Buy milk',
        done: false,
        createdAt: expect.stringMatching(ISO_UTC),
      });
      expect(await readDataFile()).toEqual([res.body]);
    });

    it('accepts done: true', async () => {
      const res = await request(app).post('/todos').send({ title: 'x', done: true });
      expect(res.status).toBe(201);
      expect(res.body.done).toBe(true);
    });

    it('trims the title', async () => {
      const res = await request(app).post('/todos').send({ title: '  Buy milk  ' });
      expect(res.body.title).toBe('Buy milk');
    });

    it('gives each todo a different id', async () => {
      const a = await request(app).post('/todos').send({ title: 'a' });
      const b = await request(app).post('/todos').send({ title: 'b' });
      expect(a.body.id).not.toBe(b.body.id);
    });
  });

  describe('AC2: list', () => {
    it('returns [] when there are no todos', async () => {
      const res = await request(app).get('/todos');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('returns all todos, oldest createdAt first', async () => {
      const titles = ['first', 'second', 'third'];
      for (const title of titles) {
        await request(app).post('/todos').send({ title });
      }

      const res = await request(app).get('/todos');
      expect(res.status).toBe(200);
      expect(res.body.map((t) => t.title)).toEqual(titles);
      const times = res.body.map((t) => Date.parse(t.createdAt));
      expect([...times].sort((a, b) => a - b)).toEqual(times);
    });
  });

  describe('AC6 + edge cases 1-4: invalid POST input returns 400 and writes nothing', () => {
    it.each([
      ['missing title (EC1)', {}, 'title'],
      ['empty title (EC1)', { title: '' }, 'title'],
      ['whitespace title (EC1)', { title: '   ' }, 'title'],
      ['title over 200 chars (EC2)', { title: 'x'.repeat(201) }, 'title'],
      ['numeric title (EC3)', { title: 123 }, 'title'],
      ['null title (EC3)', { title: null }, 'title'],
      ['string done (EC3)', { title: 'x', done: 'yes' }, 'done'],
      ['unknown field (EC4)', { title: 'x', foo: 1 }, 'foo'],
      ['read-only id (EC4)', { title: 'x', id: 'abc' }, 'id'],
      ['read-only createdAt (EC4)', { title: 'x', createdAt: '2020-01-01T00:00:00.000Z' }, 'createdAt'],
      ['array body', [{ title: 'x' }], 'object'],
    ])('%s', async (_label, body, fieldInMessage) => {
      const res = await request(app).post('/todos').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain(fieldInMessage);
      expect(await readDataFile()).toEqual([]);
    });

    it('accepts a title of exactly 200 chars after trim (EC2)', async () => {
      const title = 'x'.repeat(200);
      const res = await request(app).post('/todos').send({ title: `  ${title}  ` });
      expect(res.status).toBe(201);
      expect(res.body.title).toBe(title);
    });

    it('returns 400 INVALID_JSON for malformed JSON and writes nothing', async () => {
      const res = await request(app).post('/todos').set('Content-Type', 'application/json').send('{"title":');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
      expect(await readDataFile()).toEqual([]);
    });
  });

  describe('AC7: restart', () => {
    it('returns todos created before a restart', async () => {
      const created = await request(app).post('/todos').send({ title: 'survives restart' });

      const restartedApp = await startTestApp(dataFile);
      const res = await request(restartedApp).get('/todos');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([created.body]);
    });
  });
});
