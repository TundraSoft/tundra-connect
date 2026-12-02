/**
 * Affonso error-code to message-template map.
 *
 * Affonso answers a failure with an HTTP status and a
 * `{ success: false, error: { code, message } }` envelope. The vendor's own
 * `error.code` (`VALIDATION_ERROR`, `INVALID_API_KEY`, `DUPLICATE_ERROR`,
 * `RATE_LIMIT_EXCEEDED`, ...) is preserved in the error's `vendorCode`
 * context value; the names below are this connect's stable classification,
 * driven by the HTTP status, which is what callers should branch on.
 */
export const AffonsoErrorCodes = {
  UNKNOWN_ERROR: 'An unknown error occurred while communicating with Affonso.',
  CONFIG_INVALID_API_KEY:
    "An Affonso API key is required — pass `auth: { type: 'BEARER', token: 'sk_live_...' }`.",
  REQUEST_VALIDATION_ERROR: 'The request is invalid: ${reason}',
  RESPONSE_ERROR: 'Affonso API response did not match the expected schema.',
  INVALID_REQUEST:
    'Affonso rejected the request as invalid (HTTP ${status}): ${detail}',
  AUTH_FAILED: 'Affonso rejected the API key (HTTP ${status}): ${detail}',
  FORBIDDEN:
    'The API key lacks the permission this operation needs (HTTP ${status}): ${detail}',
  NOT_FOUND:
    'The requested resource does not exist (HTTP ${status}): ${detail}',
  CONFLICT:
    'The request conflicts with an existing resource (HTTP ${status}): ${detail}',
  RATE_LIMITED: 'Affonso rate limit exceeded (HTTP ${status}): ${detail}',
  SERVICE_UNAVAILABLE:
    'Affonso is currently unavailable (HTTP ${status}): ${detail}',
  WEBHOOK_INVALID_HEADERS:
    'The webhook request is missing a required Affonso header: ${reason}',
  WEBHOOK_TIMESTAMP_INVALID:
    'The webhook timestamp is invalid or outside the allowed tolerance: ${reason}',
  WEBHOOK_SIGNATURE_INVALID:
    'The webhook signature does not match — treat this request as forged.',
  WEBHOOK_INVALID_SECRET:
    'The webhook signing secret must be a non-empty string (the 64-character hex value from the dashboard, used as-is).',
  TIMEOUT: 'Affonso did not answer within the ${timeoutSeconds}s timeout.',
  NETWORK_ERROR:
    'The request to Affonso failed before a response (DNS, TLS or connection failure).',
} as const;

/** Valid Affonso error code. */
export type AffonsoErrorCode = keyof typeof AffonsoErrorCodes;

/**
 * The codes that mean "no answer yet — try again later", as opposed to a
 * definite refusal or a misconfiguration retrying will not fix: the
 * timeout passed, the network failed, Affonso returned a 5xx, or it
 * rate-limited the call. {@link AffonsoError.transient} is `true` for
 * exactly these.
 */
export const AFFONSO_TRANSIENT_CODES: ReadonlySet<AffonsoErrorCode> = new Set<
  AffonsoErrorCode
>([
  'TIMEOUT',
  'NETWORK_ERROR',
  'SERVICE_UNAVAILABLE',
  'RATE_LIMITED',
]);
