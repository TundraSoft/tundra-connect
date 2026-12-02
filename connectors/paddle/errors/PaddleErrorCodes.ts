/**
 * Paddle error-code to message-template map.
 *
 * Paddle answers a failure with `{ error: { type, code, detail } }` and an
 * HTTP status. Its own `code` (`not_found`, `invalid_field`, ...) is kept
 * on the error as the `vendorCode` context value, with the per-field
 * `fieldErrors` and the `requestId` Paddle support asks for. The names
 * below are this connect's stable classification, driven by HTTP status,
 * and are what callers should branch on.
 */
export const PaddleErrorCodes = {
  UNKNOWN_ERROR: 'An unknown error occurred while communicating with Paddle.',
  CONFIG_INVALID_API_KEY:
    "A Paddle API key is required — pass `auth: { type: 'BEARER', token }`.",
  CONFIG_INVALID_ENVIRONMENT:
    "`environment` must be either 'sandbox' or 'live' (got ${environment}).",
  CONFIG_ENVIRONMENT_MISMATCH:
    'The API key is a ${keyEnvironment} key but the client is set to ${environment}. Paddle sandbox and live keys only work against their own environment.',
  REQUEST_VALIDATION_ERROR: 'The request is invalid: ${reason}',
  RESPONSE_ERROR: 'Paddle API response did not match the expected schema.',
  PAGINATION_STALLED:
    'Paddle returned the same page cursor twice (${cursor}); stopped to avoid an endless loop.',
  INVALID_REQUEST:
    'Paddle rejected the request as invalid (HTTP ${status}): ${detail}',
  AUTH_FAILED: 'Paddle rejected the API key (HTTP ${status}): ${detail}',
  FORBIDDEN:
    'The API key lacks permission for this operation (HTTP ${status}): ${detail}',
  NOT_FOUND:
    'The requested resource does not exist (HTTP ${status}): ${detail}',
  CONFLICT:
    "The request conflicts with the resource's current state (HTTP ${status}): ${detail}",
  RATE_LIMITED: 'Paddle rate limit exceeded (HTTP ${status}): ${detail}',
  SERVICE_UNAVAILABLE:
    'Paddle is currently unavailable (HTTP ${status}): ${detail}',
  WEBHOOK_INVALID_HEADERS:
    'The webhook request has no usable Paddle-Signature header: ${reason}',
  WEBHOOK_TIMESTAMP_INVALID:
    'The webhook timestamp is outside the allowed tolerance: ${reason}',
  WEBHOOK_SIGNATURE_INVALID:
    'The webhook signature does not match — treat this request as forged.',
  TIMEOUT: 'Paddle did not answer within the ${timeoutSeconds}s timeout.',
  NETWORK_ERROR:
    'The request to Paddle failed before a response (DNS, TLS or connection failure).',
} as const;

/** Valid Paddle error code. */
export type PaddleErrorCode = keyof typeof PaddleErrorCodes;

/**
 * The codes that mean "no answer yet — try again later", as opposed to a
 * definite refusal or a misconfiguration retrying will not fix: the
 * timeout passed, the network failed, Paddle returned a 5xx, or it
 * rate-limited the call. {@link PaddleError.transient} is `true` for
 * exactly these.
 */
export const PADDLE_TRANSIENT_CODES: ReadonlySet<PaddleErrorCode> = new Set<
  PaddleErrorCode
>([
  'TIMEOUT',
  'NETWORK_ERROR',
  'SERVICE_UNAVAILABLE',
  'RATE_LIMITED',
]);
