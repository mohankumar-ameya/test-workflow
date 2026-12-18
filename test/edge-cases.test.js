import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { makeTempDataFile, startTestApp } from './helpers.js';

const SERVER_PATH = fileURLToPath(new URL('../src/server.js', import.meta.url));

// Edge cases 1-5 and 10 are covered in the create/list and get/update tests.
describe('edge cases 6-9', () => {
  let dataFile = '';
  /** @type {() => Promise<void>} */
  let cleanup;

  beforeEach(async () => {
    ({ dataFile, cleanup } = await makeTempDataFile());
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await cleanup();
  });

  it('EC6: concurrent writes lose no updates', async () => {
    const app = await startTestApp(dataFile);
    const { body: target } = await request(app).post('/todos').send({ title: 'target' });

    const responses = await Promise.all([
      ...Array.from({ length: 20 }, (_, i) => request(app).post('/todos').send({ title: `todo ${i}` })),
      request(app).patch(`/todos/${target.id}`).send({ done: true }),
      request(app).patch(`/todos/${target.id}`).send({ title: 'renamed' }),
    ]);
    expect(responses.every((res) => res.status === 201 || res.status === 200)).toBe(true);

    const onDisk = JSON.parse(await readFile(dataFile, 'utf8'));
    expect(onDisk).toHaveLength(21);
    expect(onDisk.find((t) => t.id === target.id)).toMatchObject({ title: 'renamed', done: true });
  });

  it('EC7: writes go through a temp file that is renamed away (no .tmp left, file valid)', async () => {
    const app = await startTestApp(dataFile);
    await request(app).post('/todos').send({ title: 'a' });

    await expect(readFile(`${dataFile}.tmp`, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    expect(JSON.parse(await readFile(dataFile, 'utf8'))).toHaveLength(1);
  });

  it('EC7: a stale .tmp file from a crash does not affect startup or data', async () => {
    const app = await startTestApp(dataFile);
    const { body: todo } = await request(app).post('/todos').send({ title: 'saved' });
    await writeFile(`${dataFile}.tmp`, '[{"half', 'utf8');

    const restarted = await startTestApp(dataFile);
    expect((await request(restarted).get('/todos')).body).toEqual([todo]);
  });

  it('EC8: corrupt data file at startup -> server exits non-zero, file untouched', async () => {
    await mkdir(path.dirname(dataFile), { recursive: true });
    await writeFile(dataFile, '{not json', 'utf8');

    // The store load fails before listen(), so the port is never bound.
    const result = spawnSync(process.execPath, [SERVER_PATH], {
      env: { ...process.env, DATA_FILE: dataFile, PORT: '3999' },
      encoding: 'utf8',
      timeout: 10_000,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is invalid');
    expect(await readFile(dataFile, 'utf8')).toBe('{not json');
  });

  describe('EC9: write failure at runtime', () => {
    it('returns 500 INTERNAL_ERROR and keeps memory equal to the file', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const app = await startTestApp(dataFile);
      const { body: kept } = await request(app).post('/todos').send({ title: 'kept' });

      // A folder at the temp path makes the real write fail.
      await mkdir(`${dataFile}.tmp`);
      const responses = [
        await request(app).post('/todos').send({ title: 'lost' }),
        await request(app).patch(`/todos/${kept.id}`).send({ done: true }),
        await request(app).delete(`/todos/${kept.id}`),
      ];
      for (const res of responses) {
        expect(res.status).toBe(500);
        expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
      }

      expect((await request(app).get('/todos')).body).toEqual([kept]);
      expect(JSON.parse(await readFile(dataFile, 'utf8'))).toEqual([kept]);

      // After the disk recovers, writes work again.
      await rm(`${dataFile}.tmp`, { recursive: true });
      expect((await request(app).post('/todos').send({ title: 'after' })).status).toBe(201);
    });

    it('returns 500 when the store rejects, without leaking the error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const failingStore = {
        list: () => [],
        mutate: () => Promise.reject(new Error('EACCES: permission denied, open /secret/path')),
      };
      const app = createApp({ store: failingStore });

      const res = await request(app).post('/todos').send({ title: 'x' });
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('secret');
    });
  });
});
