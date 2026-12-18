/**
 * Error with an HTTP status and a stable error code.
 * Route handlers throw this; the error handler turns it into an ErrorBody.
 */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP status code.
   * @param {string} code Stable machine-readable code, e.g. "NOT_FOUND".
   * @param {string} message Human-readable message.
   */
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * @typedef {{ error: { code: string, message: string } }} ErrorBody
 */

/**
 * Build the standard error response body.
 * @param {string} code
 * @param {string} message
 * @returns {ErrorBody}
 */
export function buildErrorBody(code, message) {
  return { error: { code, message } };
}

/**
 * Express handler for requests that match no route.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export function handleNotFound(req, res) {
  res.status(404).json(buildErrorBody('NOT_FOUND', `Route ${req.method} ${req.path} not found`));
}

/**
 * Express error handler. Maps known errors to the ErrorBody shape and
 * hides internal details (no stack traces) for everything else.
 * @param {Error & { type?: string, status?: number, code?: string }} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function handleError(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json(buildErrorBody(err.code, err.message));
    return;
  }
  // Errors raised by express.json() (body-parser) carry a `type` field.
  if (err.type === 'entity.parse.failed') {
    res.status(400).json(buildErrorBody('INVALID_JSON', 'Request body is not valid JSON'));
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json(buildErrorBody('PAYLOAD_TOO_LARGE', 'Request body is larger than 10kb'));
    return;
  }
  console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json(buildErrorBody('INTERNAL_ERROR', 'Internal server error'));
}
