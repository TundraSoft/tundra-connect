/**
 * The error model of `@tundraconnect/affonso`. Every failure the client
 * throws — invalid configuration, a request rejected locally, a vendor
 * error, a malformed response, a forged webhook — is an `AffonsoError`. Its
 * readonly `code` is a key of `AffonsoErrorCodes`, so you can branch on the
 * failure without matching message text; `transient` says whether retrying
 * later can help; and `getContextValue()` returns diagnostic context such as
 * the HTTP `status`, Affonso's own `vendorCode` or a `retryAfterSeconds`
 * hint. Credentials never appear in an error's message or context.
 *
 * @example
 * ```ts
 * import { AffonsoError } from '@tundraconnect/affonso/errors';
 *
 * declare function callTheClient(): Promise<unknown>;
 *
 * try {
 *   await callTheClient();
 * } catch (err) {
 *   if (err instanceof AffonsoError && err.code === 'RATE_LIMITED') {
 *     console.log('retry after', err.getContextValue('retryAfterSeconds'), 's');
 *   } else {
 *     throw err;
 *   }
 * }
 * ```
 *
 * @module
 */

export { AffonsoError, type AffonsoErrorMetadata } from './Base.ts';
export {
  AFFONSO_TRANSIENT_CODES,
  type AffonsoErrorCode,
  AffonsoErrorCodes,
} from './AffonsoErrorCodes.ts';
