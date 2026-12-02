import { RESTlerError } from '@restler';
import {
  RAZORPAY_TRANSIENT_CODES,
  type RazorpayErrorCode,
  RazorpayErrorCodes,
} from './RazorpayErrorCodes.ts';

/** Metadata supplied with a {@link RazorpayError}. */
/**
 * A context value as a string, or `undefined`: skips non-strings, empty
 * strings, and the `<key unavailable>` placeholder the constructor fills in
 * for a message template's missing value.
 */
const readContextString = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' &&
    !/^<\w+ unavailable>$/.test(value)
    ? value
    : undefined;

export type RazorpayErrorMetadata = {
  vendor: string;
  originalCode?: RazorpayErrorCode;
} & Record<string, unknown>;

/**
 * Base error for Razorpay configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { RazorpayError } from '@tundraconnect/razorpay/errors';
 *
 * throw new RazorpayError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class RazorpayError<
  M extends RazorpayErrorMetadata = RazorpayErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link RazorpayErrorCodes}).
   */
  public readonly code: RazorpayErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `RATE_LIMITED`, `SERVER_ERROR` or `SERVICE_UNAVAILABLE` (see
   * {@link RAZORPAY_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /**
   * The vendor's own error code: Razorpay's `error.code`, e.g. `BAD_REQUEST_ERROR`. `undefined` when the error didn't
   * come from a vendor response (a timeout, local validation) or the
   * response carried no code. Prefer {@link code} for branching; this is
   * for logging and vendor-specific handling.
   */
  get vendorCode(): string | undefined {
    return readContextString(this.getContextValue('vendorCode' as keyof M));
  }

  /**
   * The HTTP status of the response behind this error, or `undefined` when
   * there was no response (a timeout, a network failure, local validation).
   */
  get status(): number | undefined {
    const value = this.getContextValue('status' as keyof M);
    return typeof value === 'number' ? value : undefined;
  }

  /** Formats every message as `[razorpay] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[razorpay] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with Razorpay vendor metadata.
   *
   * @param code Razorpay error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: RazorpayErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'Razorpay' } as M;

    if (!RazorpayErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of RazorpayErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(RazorpayErrorCodes[code], context, cause);
    this.code = code;
    this.transient = RAZORPAY_TRANSIENT_CODES.has(code);
  }
}
