/**
 * GitHub error-code to message-template map.
 *
 * GitHub's error body carries no machine-readable code for most failures, so
 * these codes are this connect's own, chosen from the HTTP status (and, for a
 * 403, from the rate-limit headers).
 */
export const GitHubErrorCodes = {
  UNKNOWN_ERROR: 'An unknown error occurred while communicating with GitHub.',

  // Configuration, caught before any request.
  CONFIG_INVALID_TOKEN:
    'GitHub `auth` must be `{ type: "BEARER", token }` with a non-empty token.',
  CONFIG_INVALID_API_VERSION:
    'GitHub `apiVersion` must be a date such as 2022-11-28.',
  CONFIG_INVALID_WEBHOOK_SECRET:
    'The webhook `secret` must be a non-empty string. Is its environment variable set?',

  // Arguments refused locally; nothing was sent.
  REQUEST_VALIDATION_ERROR: 'Invalid arguments: ${reason}',

  // Refusals from GitHub.
  INVALID_REQUEST:
    'GitHub rejected the request as invalid (HTTP ${status}): ${vendorMessage}',
  AUTH_FAILED: 'GitHub rejected the token (HTTP ${status}): ${vendorMessage}',
  FORBIDDEN:
    'The GitHub token may not do this (HTTP ${status}): ${vendorMessage}',
  NOT_FOUND:
    'Not found on GitHub, or the token cannot see it (HTTP ${status}): ${vendorMessage}',
  GONE:
    'The issue was deleted, or issues are turned off for the repository (HTTP ${status}): ${vendorMessage}',
  CONFLICT:
    'The request conflicts with the current state on GitHub (HTTP ${status}): ${vendorMessage}',
  NOT_MERGEABLE:
    'GitHub cannot merge this pull request (HTTP ${status}): ${vendorMessage}',

  // Try again later.
  RATE_LIMITED: 'GitHub rate limit exceeded (HTTP ${status}).',
  SERVICE_UNAVAILABLE: 'GitHub is currently unavailable (HTTP ${status}).',
  TIMEOUT: 'GitHub did not answer within the ${timeoutSeconds}s timeout.',
  NETWORK_ERROR:
    'The request to GitHub failed before a response (DNS, TLS or connection failure).',

  // Bodies that are not what they should be.
  RESPONSE_ERROR: 'The GitHub response did not match the expected schema.',
  WEBHOOK_MALFORMED_BODY:
    'The webhook body is not a readable GitHub issues payload: ${reason}',
} as const;

/** Valid GitHub error code. */
export type GitHubErrorCode = keyof typeof GitHubErrorCodes;

/**
 * The codes that mean "no answer yet, try again later", as opposed to a
 * refusal or a misconfiguration that a retry will not fix.
 * {@link GitHubError.transient} is `true` for exactly these.
 */
export const GITHUB_TRANSIENT_CODES: ReadonlySet<GitHubErrorCode> = new Set<
  GitHubErrorCode
>([
  'TIMEOUT',
  'NETWORK_ERROR',
  'SERVICE_UNAVAILABLE',
  'RATE_LIMITED',
]);
