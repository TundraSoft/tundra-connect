/**
 * GitLab error-code to message-template map.
 *
 * GitLab's error body carries no machine-readable code for most failures, so
 * these codes are this connect's own, chosen from the HTTP status.
 */
export const GitLabErrorCodes = {
  UNKNOWN_ERROR: 'An unknown error occurred while communicating with GitLab.',

  // Configuration, caught before any request.
  CONFIG_INVALID_TOKEN:
    'GitLab `auth` must be `{ type: "BEARER", token }` with a non-empty token.',
  CONFIG_INVALID_BASE_URL:
    'GitLab `baseURL` must be an http(s) address, e.g. https://gitlab.example.com.',
  CONFIG_INVALID_WEBHOOK_SECRET:
    'The webhook `secret` must be a non-empty string, with base64 after `whsec_` for a signing token. Is its environment variable set?',

  // Arguments refused locally; nothing was sent.
  REQUEST_VALIDATION_ERROR: 'Invalid arguments: ${reason}',

  // Names that lead to nothing; the issue was not changed.
  USER_NOT_FOUND: 'No GitLab user is called ${username}.',
  MILESTONE_NOT_FOUND: 'The project has no milestone number ${milestone}.',

  // Refusals from GitLab.
  INVALID_REQUEST:
    'GitLab rejected the request as invalid (HTTP ${status}): ${vendorMessage}',
  AUTH_FAILED: 'GitLab rejected the token (HTTP ${status}): ${vendorMessage}',
  FORBIDDEN:
    'The GitLab token may not do this (HTTP ${status}): ${vendorMessage}',
  NOT_FOUND:
    'Not found on GitLab, or the token cannot see it (HTTP ${status}): ${vendorMessage}',
  GONE:
    'The issue was deleted, or issues are turned off for the repository (HTTP ${status}): ${vendorMessage}',
  CONFLICT:
    'The request conflicts with the current state on GitLab (HTTP ${status}): ${vendorMessage}',
  NOT_MERGEABLE:
    'GitLab cannot merge this merge request (HTTP ${status}): ${vendorMessage}',

  // Try again later.
  RATE_LIMITED: 'GitLab rate limit exceeded (HTTP ${status}).',
  SERVICE_UNAVAILABLE: 'GitLab is currently unavailable (HTTP ${status}).',
  TIMEOUT: 'GitLab did not answer within the ${timeoutSeconds}s timeout.',
  NETWORK_ERROR:
    'The request to GitLab failed before a response (DNS, TLS or connection failure).',

  // Bodies that are not what they should be.
  RESPONSE_ERROR: 'The GitLab response did not match the expected schema.',
  WEBHOOK_MALFORMED_BODY:
    'The webhook body is not a readable GitLab issue payload: ${reason}',
} as const;

/** Valid GitLab error code. */
export type GitLabErrorCode = keyof typeof GitLabErrorCodes;

/**
 * The codes that mean "no answer yet, try again later", as opposed to a
 * refusal or a misconfiguration that a retry will not fix.
 * {@link GitLabError.transient} is `true` for exactly these.
 */
export const GITLAB_TRANSIENT_CODES: ReadonlySet<GitLabErrorCode> = new Set<
  GitLabErrorCode
>([
  'TIMEOUT',
  'NETWORK_ERROR',
  'SERVICE_UNAVAILABLE',
  'RATE_LIMITED',
]);
