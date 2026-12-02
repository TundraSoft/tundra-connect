import { RESTlerError } from '@restler';
import {
  PADDLE_TRANSIENT_CODES,
  type PaddleErrorCode,
  PaddleErrorCodes,
} from './PaddleErrorCodes.ts';

/** Metadata supplied with a {@link PaddleError}. */
export type PaddleErrorMetadata = {
  vendor: string;
  originalCode?: PaddleErrorCode;
} & Record<string, unknown>;

/**
 * Base error for Paddle configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { PaddleError } from '@tundraconnect/paddle/errors';
 *
 * throw new PaddleError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class PaddleError<
  M extends PaddleErrorMetadata = PaddleErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link PaddleErrorCodes}).
   */
  public readonly code: PaddleErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link PADDLE_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /** Formats every message as `[paddle] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[paddle] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with Paddle vendor metadata.
   *
   * @param code Paddle error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: PaddleErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'Paddle' } as M;

    if (!PaddleErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of PaddleErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(PaddleErrorCodes[code], context, cause);
    this.code = code;
    this.transient = PADDLE_TRANSIENT_CODES.has(code);
  }
}
