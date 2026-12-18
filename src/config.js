import path from 'node:path';

const DEFAULT_PORT = 3000;
const DEFAULT_DATA_FILE = './data/todos.json';

/**
 * @typedef {object} Config
 * @property {number} port
 * @property {string} dataFile Absolute path to the data file.
 */

/**
 * Read and validate configuration from environment variables.
 * Throws with a clear message on invalid values.
 * @param {Record<string, string | undefined>} env
 * @returns {Config}
 */
export function loadConfig(env) {
  const rawPort = env.PORT;
  let port = DEFAULT_PORT;
  if (rawPort !== undefined && rawPort !== '') {
    if (!/^\d+$/.test(rawPort)) {
      throw new Error(`Invalid PORT "${rawPort}": must be an integer 1-65535`);
    }
    port = Number(rawPort);
    if (port < 1 || port > 65535) {
      throw new Error(`Invalid PORT "${rawPort}": must be an integer 1-65535`);
    }
  }

  const rawDataFile = env.DATA_FILE;
  const dataFile = rawDataFile !== undefined && rawDataFile.trim() !== '' ? rawDataFile : DEFAULT_DATA_FILE;

  return { port, dataFile: path.resolve(dataFile) };
}
