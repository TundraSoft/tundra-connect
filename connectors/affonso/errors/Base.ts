import { RESTlerError } from '@restler';
import {
  AFFONSO_TRANSIENT_CODES,
  type AffonsoErrorCode,
  AffonsoErrorCodes,
} from './AffonsoErrorCodes.ts';

/** Metadata supplied with a {@link AffonsoError}. */
export type AffonsoErrorMetadata = {
  vendor: string;
  originalCode?: AffonsoErrorCode;
} & Record<string, unknown>;

/**
 * Base error for Affonso configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { AffonsoError } from '@tundraconnect/affonso/errors';
 *
 * throw new AffonsoError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class AffonsoError<
  M extends AffonsoErrorMetadata = AffonsoErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link AffonsoErrorCodes}).
   */
  public readonly code: AffonsoErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link AFFONSO_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /** Formats every message as `[affonso] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[affonso] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with Affonso vendor metadata.
   *
   * @param code Affonso error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: AffonsoErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'Affonso' } as M;

    if (!AffonsoErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of AffonsoErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(AffonsoErrorCodes[code], context, cause);
    this.code = code;
    this.transient = AFFONSO_TRANSIENT_CODES.has(code);
  }
}
