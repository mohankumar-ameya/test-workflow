import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DataFileError, loadTodos, openStore } from '../src/store.js';

/** @returns {import('../src/store.js').Todo} */
function makeTodo(title) {
  return { id: randomUUID(), title, done: false, createdAt: new Date().toISOString() };
}

describe('store', () => {
  let tempDir = '';
  let dataFile = '';

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'todo-store-'));
    dataFile = path.join(tempDir, 'nested', 'todos.json');
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('loadTodos', () => {
    it('creates the folder and an empty array when the file is missing', async () => {
      expect(await loadTodos(dataFile)).toEqual([]);
      expect(JSON.parse(await readFile(dataFile, 'utf8'))).toEqual([]);
    });

    it.each([
      ['invalid JSON', '{not json'],
      ['a non-array', '{"id":"1"}'],
      ['an invalid item', '[{"id":"1","title":"x","done":"no","createdAt":"2026-01-01T00:00:00.000Z"}]'],
      ['an empty file', ''],
    ])('throws DataFileError and keeps the file for %s', async (_label, content) => {
      await mkdir(path.dirname(dataFile), { recursive: true });
      await writeFile(dataFile, content, 'utf8');

      await expect(loadTodos(dataFile)).rejects.toBeInstanceOf(DataFileError);
      expect(await readFile(dataFile, 'utf8')).toBe(content);
    });
  });

  describe('openStore', () => {
    it('persists a write that a new store can reload', async () => {
      const store = await openStore(dataFile);
      const todo = makeTodo('Buy milk');
      await store.mutate((draft) => {
        draft.push(todo);
      });

      const reopened = await openStore(dataFile);
      expect(reopened.list()).toEqual([todo]);
    });

    it('loses no items with 20 parallel writes', async () => {
      const store = await openStore(dataFile);
      const todos = Array.from({ length: 20 }, (_, i) => makeTodo(`todo ${i}`));

      await Promise.all(
        todos.map((todo) =>
          store.mutate((draft) => {
            draft.push(todo);
          }),
        ),
      );

      expect(store.list()).toHaveLength(20);
      const onDisk = await loadTodos(dataFile);
      expect(onDisk.map((t) => t.id).sort()).toEqual(todos.map((t) => t.id).sort());
    });

    it('returns the change result', async () => {
      const store = await openStore(dataFile);
      const result = await store.mutate((draft) => {
        draft.push(makeTodo('a'));
        return draft.length;
      });
      expect(result).toBe(1);
    });

    it('keeps memory equal to the file when a write fails, and keeps the queue working', async () => {
      const store = await openStore(dataFile);
      const first = makeTodo('first');
      await store.mutate((draft) => {
        draft.push(first);
      });

      // A folder at the temp path makes the next write fail for real.
      await mkdir(`${dataFile}.tmp`);
      await expect(
        store.mutate((draft) => {
          draft.push(makeTodo('lost'));
        }),
      ).rejects.toThrow();
      expect(store.list()).toEqual([first]);
      expect(await loadTodos(dataFile)).toEqual([first]);

      await rm(`${dataFile}.tmp`, { recursive: true });
      const second = makeTodo('second');
      await store.mutate((draft) => {
        draft.push(second);
      });
      expect(store.list()).toEqual([first, second]);
    });

    it('does not let callers change stored todos through list()', async () => {
      const store = await openStore(dataFile);
      await store.mutate((draft) => {
        draft.push(makeTodo('a'));
      });
      store.list()[0].title = 'changed';
      expect(store.list()[0].title).toBe('a');
    });
  });
});
