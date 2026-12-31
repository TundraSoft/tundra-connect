import { RESTlerError } from '@restler';
import {
  GITLAB_TRANSIENT_CODES,
  type GitLabErrorCode,
  GitLabErrorCodes,
} from './GitLabErrorCodes.ts';

/** Metadata supplied with a {@link GitLabError}. */
export type GitLabErrorMetadata = {
  vendor: string;
  originalCode?: GitLabErrorCode;
} & Record<string, unknown>;

/**
 * Base error for GitLab configuration, vendor, and response failures.
 *
 * @example
 * ```ts
 * import { GitLabError } from '@tundraconnect/gitlab/errors';
 *
 * throw new GitLabError('SERVICE_UNAVAILABLE', { status: 503 });
 * ```
 */
export class GitLabError<
  M extends GitLabErrorMetadata = GitLabErrorMetadata,
> extends RESTlerError<M> {
  /**
   * The specific error code this instance was thrown with (see
   * {@link GitLabErrorCodes}).
   */
  public readonly code: GitLabErrorCode;

  /**
   * `true` when retrying later can help — `TIMEOUT`, `NETWORK_ERROR`,
   * `SERVICE_UNAVAILABLE` or `RATE_LIMITED` (see
   * {@link GITLAB_TRANSIENT_CODES}) — and `false` for a definite refusal
   * or a misconfiguration.
   */
  public readonly transient: boolean;

  /** HTTP status of GitLab's answer; `undefined` when there was none. */
  get status(): number | undefined {
    const status = this.getContextValue('status' as keyof M);
    return typeof status === 'number' ? status : undefined;
  }

  /** Formats every message as `[gitlab] <timestamp>: <message>`. */
  protected override get _messageTemplate(): string {
    return '[gitlab] ${timeStamp}: ${message}';
  }

  /**
   * Creates an error with GitLab vendor metadata.
   *
   * @param code GitLab error code.
   * @param meta Additional diagnostic metadata.
   * @param cause Underlying error, when available.
   */
  constructor(
    code: GitLabErrorCode,
    meta?: Omit<M, 'vendor'>,
    cause?: Error,
  ) {
    const context = { ...meta, vendor: 'GitLab' } as M;

    if (!GitLabErrorCodes[code]) {
      context.originalCode = code;
      code = 'UNKNOWN_ERROR';
    }

    // Fill any message-template placeholder the throw site didn't supply, so
    // the rendered message never shows a literal '${...}' (the templating
    // engine renders missing/undefined keys literally).
    for (const match of GitLabErrorCodes[code].matchAll(/\$\{(\w+)\}/g)) {
      const key = match[1]!;
      if ((context as Record<string, unknown>)[key] === undefined) {
        (context as Record<string, unknown>)[key] = `<${key} unavailable>`;
      }
    }

    super(GitLabErrorCodes[code], context, cause);
    this.code = code;
    this.transient = GITLAB_TRANSIENT_CODES.has(code);
  }
}
