/**
 * The error model of `@tundraconnect/github`. Every failure the client throws —
 * invalid configuration, a rejected request, a vendor error, a malformed
 * response — is a `GitHubError`. Its readonly `code` is a key of
 * `GitHubErrorCodes`, so you can branch on the failure without matching message
 * text, and `getContextValue()` returns diagnostic context such as the HTTP
 * `status` or a `retryAfterSeconds` hint. Credentials never appear in an
 * error's message or context.
 *
 * @example
 * ```ts
 * import { GitHubError } from '@tundraconnect/github/errors';
 *
 * declare function callTheClient(): Promise<unknown>;
 *
 * try {
 *   await callTheClient();
 * } catch (err) {
 *   if (err instanceof GitHubError && err.code === 'RATE_LIMITED') {
 *     console.log('retry after', err.getContextValue('retryAfterSeconds'), 's');
 *   } else {
 *     throw err;
 *   }
 * }
 * ```
 *
 * @module
 */

export { GitHubError, type GitHubErrorMetadata } from './Base.ts';
export {
  GITHUB_TRANSIENT_CODES,
  type GitHubErrorCode,
  GitHubErrorCodes,
} from './GitHubErrorCodes.ts';
