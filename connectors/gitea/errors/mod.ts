/**
 * The error model of `@tundraconnect/gitea`. Every failure the client throws —
 * invalid configuration, a rejected request, a vendor error, a malformed
 * response — is a `GiteaError`. Its readonly `code` is a key of
 * `GiteaErrorCodes`, so you can branch on the failure without matching message
 * text, and `getContextValue()` returns diagnostic context such as the HTTP
 * `status` or a `retryAfterSeconds` hint. Credentials never appear in an
 * error's message or context.
 *
 * @example
 * ```ts
 * import { GiteaError } from '@tundraconnect/gitea/errors';
 *
 * declare function callTheClient(): Promise<unknown>;
 *
 * try {
 *   await callTheClient();
 * } catch (err) {
 *   if (err instanceof GiteaError && err.code === 'RATE_LIMITED') {
 *     console.log('retry after', err.getContextValue('retryAfterSeconds'), 's');
 *   } else {
 *     throw err;
 *   }
 * }
 * ```
 *
 * @module
 */

export { GiteaError, type GiteaErrorMetadata } from './Base.ts';
export {
  GITEA_TRANSIENT_CODES,
  type GiteaErrorCode,
  GiteaErrorCodes,
} from './GiteaErrorCodes.ts';
