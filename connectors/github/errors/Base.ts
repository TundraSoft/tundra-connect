import { RESTlerError } from '@restler';
import {
  GITHUB_TRANSIENT_CODES,
  type GitHubErrorCode,
  GitHubErrorCodes,
} from './GitHubErrorCodes.ts';

/** Metadata supplied with a {@link GitHubError}. */
export type GitHubErrorMetadata = {
  vendor: string;
  originalCode?: GitHubErrorCode;
} & Record<string, unknown>;

/**
 * Base error for GitHub configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { GitHubError } from '@tundraconnect/github/errors';
 *
 * throw new GitHubError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class GitHubError<
  M extends GitHubErrorMetadata = GitHubErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link GitHubErrorCodes}).
   */
  public readonly code: GitHubErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link GITHUB_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /** HTTP status of GitHub's answer; `undefined` when there was none. */
  get status(): number | undefined {
    const status = this.getContextValue('status' as keyof M);
    return typeof status === 'number' ? status : undefined;
  }

  /** Formats every message as `[github] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[github] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with GitHub vendor metadata.
   *
   * @param code GitHub error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: GitHubErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'GitHub' } as M;

    if (!GitHubErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of GitHubErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(GitHubErrorCodes[code], context, cause);
    this.code = code;
    this.transient = GITHUB_TRANSIENT_CODES.has(code);
  }
}
