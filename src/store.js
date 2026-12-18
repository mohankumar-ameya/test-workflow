import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * @typedef {object} Todo
 * @property {string} id
 * @property {string} title
 * @property {boolean} done
 * @property {string} createdAt ISO-8601 UTC timestamp.
 */

/**
 * The data file exists but does not hold a valid todo array.
 * Startup must stop on this error and never overwrite the file.
 */
export class DataFileError extends Error {
  /**
   * @param {string} dataFile
   * @param {string} reason
   */
  constructor(dataFile, reason) {
    super(`Data file ${dataFile} is invalid: ${reason}`);
    this.name = 'DataFileError';
    this.dataFile = dataFile;
  }
}

/**
 * Check that a parsed value is a todo object.
 * @param {unknown} value
 * @returns {string | null} Reason it is invalid, or null if valid.
 */
function findTodoProblem(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'is not an object';
  const item = /** @type {Record<string, unknown>} */ (value);
  if (typeof item.id !== 'string' || item.id === '') return 'has no string "id"';
  if (typeof item.title !== 'string') return 'has no string "title"';
  if (typeof item.done !== 'boolean') return 'has no boolean "done"';
  if (typeof item.createdAt !== 'string') return 'has no string "createdAt"';
  return null;
}

/**
 * Read todos from the data file. If the file is missing, create it
 * (and its folder) with an empty array.
 * @param {string} dataFile
 * @returns {Promise<Todo[]>}
 * @throws {DataFileError} If the file is not a valid JSON array of todos.
 */
export async function loadTodos(dataFile) {
  let raw;
  try {
    raw = await readFile(dataFile, 'utf8');
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') throw err;
    await mkdir(path.dirname(dataFile), { recursive: true });
    await writeTodosAtomic(dataFile, []);
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new DataFileError(dataFile, `not valid JSON (${err instanceof Error ? err.message : String(err)})`);
  }
  if (!Array.isArray(parsed)) throw new DataFileError(dataFile, 'top-level value is not an array');

  parsed.forEach((item, index) => {
    const problem = findTodoProblem(item);
    if (problem !== null) throw new DataFileError(dataFile, `item ${index} ${problem}`);
  });
  return /** @type {Todo[]} */ (parsed);
}

/**
 * Write todos so the data file is never half-written: write a temp file,
 * then rename it over the real file.
 * @param {string} dataFile
 * @param {Todo[]} todos
 * @returns {Promise<void>}
 */
export async function writeTodosAtomic(dataFile, todos) {
  const tmpFile = `${dataFile}.tmp`;
  await writeFile(tmpFile, `${JSON.stringify(todos, null, 2)}\n`, 'utf8');
  await rename(tmpFile, dataFile);
}

/**
 * @param {Todo} todo
 * @returns {Todo}
 */
function copyTodo(todo) {
  return { ...todo };
}

/**
 * @typedef {object} TodoStore
 * @property {() => Todo[]} list Copy of all todos in file order.
 * @property {<T>(change: (draft: Todo[]) => T) => Promise<T>} mutate
 *   Queue a change. `change` edits a draft copy and returns a result.
 *   The draft is written to disk, and only after the write succeeds does
 *   it become the in-memory state. Changes run one at a time.
 */

/**
 * Open the store: load the data file and set up the write queue.
 * @param {string} dataFile
 * @returns {Promise<TodoStore>}
 * @throws {DataFileError} If the data file is corrupt.
 */
export async function openStore(dataFile) {
  let todos = await loadTodos(dataFile);
  /** @type {Promise<unknown>} */
  let queueTail = Promise.resolve();

  return {
    list() {
      return todos.map(copyTodo);
    },

    mutate(change) {
      const run = queueTail.then(async () => {
        const draft = todos.map(copyTodo);
        const result = change(draft);
        await writeTodosAtomic(dataFile, draft);
        todos = draft;
        return result;
      });
      // The caller gets `run` and sees its error. The queue only needs to
      // know the change finished, so a failed change must not block later ones.
      queueTail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}
