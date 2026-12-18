import { ApiError } from './errors.js';

const TITLE_MAX_LENGTH = 200;
const CREATE_FIELDS = ['title', 'done'];
const PATCH_FIELDS = ['title', 'done'];

/**
 * @typedef {object} CreateInput
 * @property {string} title Trimmed title, 1-200 characters.
 * @property {boolean} done
 */

/**
 * @typedef {object} PatchInput
 * @property {string} [title] Trimmed title, 1-200 characters.
 * @property {boolean} [done]
 */

/**
 * @param {string} message Names the field that failed.
 * @returns {ApiError}
 */
function buildValidationError(message) {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

/**
 * Check that the body is a plain object with no fields outside `allowed`.
 * @param {unknown} body
 * @param {string[]} allowed
 * @returns {Record<string, unknown>}
 */
function requireObjectWithFields(body, allowed) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw buildValidationError('Request body must be a JSON object');
  }
  const unknownFields = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknownFields.length > 0) {
    throw buildValidationError(`Unknown field(s): ${unknownFields.join(', ')}. Allowed: ${allowed.join(', ')}`);
  }
  return /** @type {Record<string, unknown>} */ (body);
}

/**
 * @param {unknown} value
 * @returns {string} Trimmed title.
 */
function parseTitle(value) {
  if (typeof value !== 'string') throw buildValidationError('"title" must be a string');
  const title = value.trim();
  if (title.length === 0) throw buildValidationError('"title" must not be empty');
  if (title.length > TITLE_MAX_LENGTH) {
    throw buildValidationError(`"title" must be at most ${TITLE_MAX_LENGTH} characters`);
  }
  return title;
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function parseDone(value) {
  if (typeof value !== 'boolean') throw buildValidationError('"done" must be a boolean');
  return value;
}

/**
 * Validate a POST /todos body. No type coercion.
 * @param {unknown} body
 * @returns {CreateInput}
 * @throws {ApiError} 400 VALIDATION_ERROR naming the bad field.
 */
export function validateCreate(body) {
  const fields = requireObjectWithFields(body, CREATE_FIELDS);
  if (!('title' in fields)) throw buildValidationError('"title" is required');
  const title = parseTitle(fields.title);

  const done = 'done' in fields ? parseDone(fields.done) : false;
  return { title, done };
}

/**
 * Validate a PATCH /todos/:id body. At least one field is required.
 * @param {unknown} body
 * @returns {PatchInput}
 * @throws {ApiError} 400 VALIDATION_ERROR naming the bad field.
 */
export function validatePatch(body) {
  const fields = requireObjectWithFields(body, PATCH_FIELDS);
  if (Object.keys(fields).length === 0) {
    throw buildValidationError(`Request body must contain at least one of: ${PATCH_FIELDS.join(', ')}`);
  }

  /** @type {PatchInput} */
  const patch = {};
  if ('title' in fields) patch.title = parseTitle(fields.title);
  if ('done' in fields) patch.done = parseDone(fields.done);
  return patch;
}
