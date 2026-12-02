import { RESTlerError } from '@restler';
import {
  PAYPAL_TRANSIENT_CODES,
  type PayPalErrorCode,
  PayPalErrorCodes,
} from './PayPalErrorCodes.ts';

/** Metadata supplied with a {@link PayPalError}. */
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

export type PayPalErrorMetadata = {
  vendor: string;
  originalCode?: PayPalErrorCode;
} & Record<string, unknown>;

/**
 * Base error for PayPal configuration, authentication, and response
 * failures.
 *
 * @example
 * ```ts
 * import { PayPalError } from '@tundraconnect/paypal/errors';
 *
 * throw new PayPalError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class PayPalError<
  M extends PayPalErrorMetadata = PayPalErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link PayPalErrorCodes}).
   */
  public readonly code: PayPalErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `RATE_LIMITED` or `SERVICE_UNAVAILABLE` (see
   * {@link PAYPAL_TRANSIENT_CODES}) — and `false` for a definite refusal or
   * a misconfiguration.
   */
  public readonly transient: boolean;

  /**
   * The vendor's own error code: PayPal's most specific code: the first `details[].issue` (e.g. `INSTRUMENT_DECLINED`), else the error `name` (e.g. `UNPROCESSABLE_ENTITY`). `undefined` when the error didn't
   * come from a vendor response (a timeout, local validation) or the
   * response carried no code. Prefer {@link code} for branching; this is
   * for logging and vendor-specific handling.
   */
  get vendorCode(): string | undefined {
    return readContextString(this.getContextValue('issue' as keyof M)) ??
      readContextString(this.getContextValue('vendorName' as keyof M));
  }

  /**
   * The HTTP status of the response behind this error, or `undefined` when
   * there was no response (a timeout, a network failure, local validation).
   */
  get status(): number | undefined {
    const value = this.getContextValue('status' as keyof M);
    return typeof value === 'number' ? value : undefined;
  }

  /** Formats every message as `[PayPal] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[PayPal] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with PayPal vendor metadata.
   *
   * @param code PayPal error code.
   * @param meta Additional diagnostic metadata. Never pass `clientSecret`
   * here — this connect must never place a credential value into an
   * error's context.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: PayPalErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'PayPal' } as M;

    if (!PayPalErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of PayPalErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(PayPalErrorCodes[code], context, cause);
    this.code = code;
    this.transient = PAYPAL_TRANSIENT_CODES.has(code);
  }
}
