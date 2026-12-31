import { RESTlerError } from '@restler';
import {
  GITEA_TRANSIENT_CODES,
  type GiteaErrorCode,
  GiteaErrorCodes,
} from './GiteaErrorCodes.ts';

/** Metadata supplied with a {@link GiteaError}. */
export type GiteaErrorMetadata = {
  vendor: string;
  originalCode?: GiteaErrorCode;
} & Record<string, unknown>;

/**
 * Base error for Gitea configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { GiteaError } from '@tundraconnect/gitea/errors';
 *
 * throw new GiteaError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class GiteaError<
  M extends GiteaErrorMetadata = GiteaErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link GiteaErrorCodes}).
   */
  public readonly code: GiteaErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link GITEA_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /** HTTP status of Gitea's answer; `undefined` when there was none. */
  get status(): number | undefined {
    const status = this.getContextValue('status' as keyof M);
    return typeof status === 'number' ? status : undefined;
  }

  /** Formats every message as `[gitea] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[gitea] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with Gitea vendor metadata.
   *
   * @param code Gitea error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: GiteaErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'Gitea' } as M;

    if (!GiteaErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of GiteaErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(GiteaErrorCodes[code], context, cause);
    this.code = code;
    this.transient = GITEA_TRANSIENT_CODES.has(code);
  }
}
