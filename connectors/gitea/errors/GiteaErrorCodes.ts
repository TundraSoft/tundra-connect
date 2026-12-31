/**
 * Gitea error-code to message-template map.
 *
 * Gitea's error body carries no machine-readable code for most failures, so
 * these codes are this connect's own, chosen from the HTTP status.
 */
export const GiteaErrorCodes = {
  UNKNOWN_ERROR: 'An unknown error occurred while communicating with Gitea.',

  // Configuration, caught before any request.
  CONFIG_INVALID_TOKEN:
    'Gitea `auth` must be `{ type: "BEARER", token }` with a non-empty token.',
  CONFIG_INVALID_BASE_URL:
    'Gitea needs `baseURL`, the address of your server, e.g. https://codeberg.org.',
  CONFIG_INVALID_WEBHOOK_SECRET:
    'The webhook `secret` must be a non-empty string. Is its environment variable set?',

  // Arguments refused locally; nothing was sent.
  REQUEST_VALIDATION_ERROR: 'Invalid arguments: ${reason}',

  // Refusals from Gitea.
  INVALID_REQUEST:
    'Gitea rejected the request as invalid (HTTP ${status}): ${vendorMessage}',
  AUTH_FAILED: 'Gitea rejected the token (HTTP ${status}): ${vendorMessage}',
  FORBIDDEN:
    'The Gitea token may not do this (HTTP ${status}): ${vendorMessage}',
  NOT_FOUND:
    'Not found on Gitea, or the token cannot see it (HTTP ${status}): ${vendorMessage}',
  GONE:
    'The issue was deleted, or issues are turned off for the repository (HTTP ${status}): ${vendorMessage}',
  CONFLICT:
    'The request conflicts with the current state on Gitea (HTTP ${status}): ${vendorMessage}',
  NOT_MERGEABLE:
    'Gitea cannot merge this pull request (HTTP ${status}): ${vendorMessage}',

  LABEL_NOT_FOUND: 'No such label: ${labels}',

  // Try again later.
  RATE_LIMITED: 'Gitea rate limit exceeded (HTTP ${status}).',
  SERVICE_UNAVAILABLE: 'Gitea is currently unavailable (HTTP ${status}).',
  TIMEOUT: 'Gitea did not answer within the ${timeoutSeconds}s timeout.',
  NETWORK_ERROR:
    'The request to Gitea failed before a response (DNS, TLS or connection failure).',

  // Bodies that are not what they should be.
  RESPONSE_ERROR: 'The Gitea response did not match the expected schema.',
  WEBHOOK_MALFORMED_BODY:
    'The webhook body is not a readable Gitea issues payload: ${reason}',
} as const;

/** Valid Gitea error code. */
export type GiteaErrorCode = keyof typeof GiteaErrorCodes;

/**
 * The codes that mean "no answer yet, try again later", as opposed to a
 * refusal or a misconfiguration that a retry will not fix.
 * {@link GiteaError.transient} is `true` for exactly these.
 */
export const GITEA_TRANSIENT_CODES: ReadonlySet<GiteaErrorCode> = new Set<
  GiteaErrorCode
>([
  'TIMEOUT',
  'NETWORK_ERROR',
  'SERVICE_UNAVAILABLE',
  'RATE_LIMITED',
]);
