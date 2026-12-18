import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('uses defaults when env is empty', () => {
    expect(loadConfig({})).toEqual({ port: 3000, dataFile: path.resolve('./data/todos.json') });
  });

  it('reads PORT and DATA_FILE', () => {
    expect(loadConfig({ PORT: '8080', DATA_FILE: './tmp/x.json' })).toEqual({
      port: 8080,
      dataFile: path.resolve('./tmp/x.json'),
    });
  });

  it.each(['abc', '0', '70000', '-1', '3.5'])('rejects invalid PORT %s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/Invalid PORT/);
  });
});
