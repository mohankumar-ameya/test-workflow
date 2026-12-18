import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { ApiError, handleError, handleNotFound } from '../src/errors.js';
import { makeTempDataFile, startTestApp } from './helpers.js';

describe('createApp error handling', () => {
  /** @type {import('express').Express} */
  let app;
  /** @type {() => Promise<void>} */
  let cleanup;

  beforeAll(async () => {
    const temp = await makeTempDataFile();
    cleanup = temp.cleanup;
    app = await startTestApp(temp.dataFile);
  });

  afterAll(async () => {
    await cleanup();
  });

  it('returns 400 INVALID_JSON for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Content-Type', 'application/json')
      .send('{"title": "oops"');

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
    });
  });

  it('returns 413 PAYLOAD_TOO_LARGE for a body over 10kb', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ title: 'x'.repeat(11 * 1024) }));

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('returns 404 NOT_FOUND as JSON for an unknown route', async () => {
    const res = await request(app).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('/does-not-exist');
  });

  it('does not send the X-Powered-By header', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rejects a missing store option', () => {
    expect(() => createApp({})).toThrow(TypeError);
  });
});

describe('handleError', () => {
  /** Build a minimal app whose only route throws the given error. */
  function buildThrowingApp(err) {
    const app = express();
    app.get('/boom', () => {
      throw err;
    });
    app.use(handleNotFound);
    app.use(handleError);
    return app;
  }

  it('maps ApiError to its status and code', async () => {
    const res = await request(buildThrowingApp(new ApiError(404, 'NOT_FOUND', 'Todo abc not found'))).get('/boom');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Todo abc not found' } });
  });

  it('returns 500 INTERNAL_ERROR without leaking details', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(buildThrowingApp(new Error('EACCES: secret path /etc/x'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
    expect(JSON.stringify(res.body)).not.toContain('EACCES');
    expect(consoleSpy).toHaveBeenCalledOnce();
    consoleSpy.mockRestore();
  });
});
