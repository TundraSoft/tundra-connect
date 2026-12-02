/**
 * The error model of `@tundraconnect/paddle`. Every failure the client
 * throws — invalid configuration, a rejected request, a vendor error, a
 * malformed response — is a `PaddleError`. Its readonly `code` is a key
 * of `PaddleErrorCodes`, so you can branch on the failure without
 * matching message text, and `getContextValue()` returns diagnostic context
 * such as the HTTP `status` or a `retryAfterSeconds` hint. Credentials never
 * appear in an error's message or context.
 *
 * @example
 * ```ts
 * import { PaddleError } from '@tundraconnect/paddle/errors';
 *
 * declare function callTheClient(): Promise<unknown>;
 *
 * try {
 *   await callTheClient();
 * } catch (err) {
 *   if (err instanceof PaddleError && err.code === 'RATE_LIMITED') {
 *     console.log('retry after', err.getContextValue('retryAfterSeconds'), 's');
 *   } else {
 *     throw err;
 *   }
 * }
 * ```
 *
 * @module
 */

export { PaddleError, type PaddleErrorMetadata } from './Base.ts';
export {
  PADDLE_TRANSIENT_CODES,
  type PaddleErrorCode,
  PaddleErrorCodes,
} from './PaddleErrorCodes.ts';
