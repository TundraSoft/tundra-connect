import { RESTlerError } from '@restler';
import {
  DODO_PAYMENTS_TRANSIENT_CODES,
  type DodoPaymentsErrorCode,
  DodoPaymentsErrorCodes,
} from './DodoPaymentsErrorCodes.ts';

/** Metadata supplied with a {@link DodoPaymentsError}. */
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

export type DodoPaymentsErrorMetadata = {
  vendor: string;
  originalCode?: DodoPaymentsErrorCode;
} & Record<string, unknown>;

/**
 * Base error for DodoPayments configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { DodoPaymentsError } from '@tundraconnect/dodo-payments/errors';
 *
 * throw new DodoPaymentsError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class DodoPaymentsError<
  M extends DodoPaymentsErrorMetadata = DodoPaymentsErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link DodoPaymentsErrorCodes}).
   */
  public readonly code: DodoPaymentsErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link DODO_PAYMENTS_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /**
   * The vendor's own error code: Dodo Payments' `code` field. `undefined` when the error didn't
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

  /** Formats every message as `[dodo-payments] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[dodo-payments] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with DodoPayments vendor metadata.
   *
   * @param code DodoPayments error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: DodoPaymentsErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'DodoPayments' } as M;

    if (!DodoPaymentsErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of DodoPaymentsErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(DodoPaymentsErrorCodes[code], context, cause);
    this.code = code;
    this.transient = DODO_PAYMENTS_TRANSIENT_CODES.has(code);
  }
}
