import { RESTlerError } from '@restler';
import {
  STRIPE_TRANSIENT_CODES,
  type StripeErrorCode,
  StripeErrorCodes,
} from './StripeErrorCodes.ts';

/** Metadata supplied with a {@link StripeError}. */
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

export type StripeErrorMetadata = {
  vendor: string;
  originalCode?: StripeErrorCode;
} & Record<string, unknown>;

/**
 * Base error for Stripe configuration, request-validation, and vendor
 * response failures.
 *
 * @example
 * ```ts
 * import { StripeError } from '@tundraconnect/stripe/errors';
 *
 * throw new StripeError('CARD_DECLINED', { vendorMessage: 'Your card was declined.' });
 * ```
 */
export class StripeError<
  M extends StripeErrorMetadata = StripeErrorMetadata,
> extends RESTlerError<M> {
  /** The specific error code this instance was thrown with (see {@link StripeErrorCodes}). */
  public readonly code: StripeErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link STRIPE_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /**
   * The vendor's own error code: Stripe's `error.code`, e.g. `card_declined`. `undefined` when the error didn't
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

  /** Formats every message as `[Stripe] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[Stripe] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with Stripe vendor metadata.
   *
   * @param code Stripe error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: StripeErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'Stripe' } as M;

    if (!StripeErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of StripeErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = String(match[1]);
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }
    super(StripeErrorCodes[code], context, cause);
    this.code = code;
    this.transient = STRIPE_TRANSIENT_CODES.has(code);
  }
}
