import {
  type ResponseBody,
  RESTler,
  type RESTlerEndpoint,
  type RESTlerEvents,
  type RESTlerOptions,
  RESTlerRateLimitError,
  RESTlerRequestError,
  type RESTlerRequestOptions,
  type RESTlerResponse,
  RESTlerResponseValidationError,
  type RESTlerRetryHeader,
  RESTlerTimeoutError,
} from '@restler';
import type { EventOptionKeys } from '@utils';
import { type BaseGuardian, Guardian, type GuardianError } from '@guardian';
import { constantTimeEqual } from '@crypt';
import { decodeBase64, encodeBase64 } from '@encoding';
import {
  type AddIssueLabelsRequestSchema,
  AddIssueLabelsRequestSchemaObject,
  type Comment,
  type CommentPage,
  type CommentRefSchema,
  CommentRefSchemaObject,
  type CommentResourceSchema,
  CommentResourceSchemaObject,
  type ConnectionInfo,
  type CreateIssueCommentRequestSchema,
  CreateIssueCommentRequestSchemaObject,
  type CreateIssueRequestSchema,
  CreateIssueRequestSchemaObject,
  type CreateLabelRequestSchema,
  CreateLabelRequestSchemaObject,
  type CreateMergeRequestCommentRequestSchema,
  CreateMergeRequestCommentRequestSchemaObject,
  type CreateMergeRequestRequestSchema,
  CreateMergeRequestRequestSchemaObject,
  type CreateWebhookRequestSchema,
  CreateWebhookRequestSchemaObject,
  ErrorSchemaObject,
  type Issue,
  type IssuePage,
  type IssueRefSchema,
  IssueRefSchemaObject,
  type IssueResourceSchema,
  IssueResourceSchemaObject,
  IssuesPayloadSchemaObject,
  type IssueWebhookEvent,
  type Label,
  type LabelPage,
  type LabelResourceSchema,
  LabelResourceSchemaObject,
  type ListIssueCommentsRequestSchema,
  ListIssueCommentsRequestSchemaObject,
  type ListIssuesRequestSchema,
  ListIssuesRequestSchemaObject,
  type ListMergeRequestsRequestSchema,
  ListMergeRequestsRequestSchemaObject,
  type ListRepositoriesRequestSchema,
  ListRepositoriesRequestSchemaObject,
  type MergeMergeRequestRequestSchema,
  MergeMergeRequestRequestSchemaObject,
  type MergeRequest,
  type MergeRequestPage,
  type MergeRequestRefSchema,
  MergeRequestRefSchemaObject,
  type MergeRequestResourceSchema,
  MergeRequestResourceSchemaObject,
  type MergeResult,
  MilestoneSchemaObject,
  type PageRequestSchema,
  type RemoveIssueLabelRequestSchema,
  RemoveIssueLabelRequestSchemaObject,
  type RepoPageRequestSchema,
  RepoPageRequestSchemaObject,
  type RepoRequestSchema,
  RepoRequestSchemaObject,
  type Repository,
  type RepositoryPage,
  type RepositoryResourceSchema,
  RepositoryResourceSchemaObject,
  type UpdateIssueCommentRequestSchema,
  UpdateIssueCommentRequestSchemaObject,
  type UpdateIssueRequestSchema,
  UpdateIssueRequestSchemaObject,
  UserSchemaObject,
  type Webhook,
  type WebhookPage,
  type WebhookRefSchema,
  WebhookRefSchemaObject,
  type WebhookResourceSchema,
  WebhookResourceSchemaObject,
} from './schema/mod.ts';
import { GitLabError, type GitLabErrorCode } from './errors/mod.ts';

/**
 * GitLab authentication: a personal, project or group access token, or an
 * OAuth token. GitLab accepts all of them as Bearer tokens.
 */
export type GitLabAuth = {
  type: 'BEARER';
  token: string;
  /** Authorization scheme. Defaults to `Bearer`. */
  prefix?: string;
};

/** Options for a {@link GitLab} client. */
export type GitLabOptions = Omit<RESTlerOptions, 'auth'> & {
  /** See {@link GitLabAuth}. */
  auth: GitLabAuth;
};

/** Options for {@link GitLab.testConnection}. */
export type TestConnectionOptions = {
  /** Also check that the token can read this repository (`group/project`). */
  repo?: string;
};

/**
 * Webhook headers: a Fetch `Headers`, or a plain object such as Node's
 * `req.headers`. Names match case-insensitively.
 */
export type WebhookHeadersLike =
  | Headers
  | Record<string, string | string[] | undefined>;

/** A webhook delivery, as received. */
export type WebhookDelivery = {
  /**
   * The RAW request body (`await request.text()` or its bytes). Parsing and
   * re-serializing it changes the bytes and breaks the signature.
   */
  rawBody: string | Uint8Array;
  headers: WebhookHeadersLike;
};

/** Arguments to {@link GitLab.verifyWebhook}. */
export type VerifyWebhookOptions = WebhookDelivery & {
  /**
   * The webhook's signing token (`whsec_...`) or its plain secret token. The
   * prefix decides which of the two is checked.
   */
  secret: string;
  /** Signing token only: accepted age in seconds. Defaults to 300. */
  toleranceSeconds?: number;
  /** Signing token only: the current time, for tests. */
  nowMs?: number;
};

/** Query keys that carry a page position in GitLab's `Link` header. */
const CURSOR_KEYS = ['page', 'cursor', 'id_after'];

/** Colour of a label created without one: GitLab requires a value. */
const DEFAULT_LABEL_COLOR = '#ededed';

/** GitLab's spelling of the states this connect uses. */
const STATE_FILTER = { open: 'opened', closed: 'closed', all: 'all' } as const;

/** GitLab changes a state by naming the transition. */
const STATE_EVENT = { open: 'reopen', closed: 'close' } as const;

/** Prefix of a webhook signing token. */
const SIGNING_TOKEN_PREFIX = 'whsec_';

/**
 * GitLab client for the REST API (https://docs.gitlab.com/api/rest/), on
 * gitlab.com and self-managed servers.
 *
 * Covers issues with their comments and labels, merge requests, projects,
 * project webhooks, and verifying and parsing webhook deliveries. `repo` is a
 * project path such as `group/subgroup/project`, or a numeric project id.
 *
 * For a self-managed server pass `baseURL: 'https://gitlab.example.com'`;
 * `/api/v4` is added when it is missing.
 *
 * @example
 * ```typescript
 * import { GitLab } from '@tundraconnect/gitlab';
 *
 * const client = new GitLab({
 *   auth: { type: 'BEARER', token: 'glpat-xxxxxxxx' },
 * });
 * const issue = await client.getIssue({
 *   repo: 'acme/website',
 *   issueNumber: 42,
 * });
 * console.log(issue.state, issue.labels);
 * ```
 */
export class GitLab extends RESTler<GitLabOptions> {
  /** Vendor identifier for this API client. */
  public readonly vendor: string = 'GitLab';

  /**
   * GitLab's `RateLimit-Reset` is a Unix time, not the delta RESTler assumes
   * for that name.
   */
  protected override _retryHeaders: RESTlerRetryHeader[] = [
    { name: 'retry-after', as: 'AUTO' },
    { name: 'ratelimit-reset', as: 'EPOCH_SECONDS' },
  ];

  /**
   * Creates a GitLab client.
   *
   * @param options - See {@link GitLabOptions}. `auth` is required.
   * @throws {GitLabError} `CONFIG_INVALID_TOKEN` or
   * `CONFIG_INVALID_BASE_URL`.
   */
  constructor(options: EventOptionKeys<GitLabOptions, RESTlerEvents>) {
    super(options, {
      baseURL: 'https://gitlab.com/api/v4',
      timeout: 30,
      contentType: 'JSON',
    });
    // Absent keys never reach `_processOption`, so check here too.
    if (!this._hasOption('auth')) {
      throw new GitLabError('CONFIG_INVALID_TOKEN');
    }
    this._responseHandler = (response) => this.__toError(response);
  }

  // -------------------------------------------------------------------------
  // Connection
  // -------------------------------------------------------------------------

  /**
   * Check the token against GitLab and, with `repo`, that it can read that
   * repository. Resolves when it works and throws when it doesn't, so the
   * error says why. It does not prove the token may write.
   *
   * @throws {GitLabError} `AUTH_FAILED` for a bad token, `NOT_FOUND` when the
   * token cannot see `repo`, or any request error.
   *
   * @example
   * ```typescript
   * const { login } = await client.testConnection({ repo: 'acme/website' });
   * console.log(login);
   * ```
   */
  public async testConnection(
    options: TestConnectionOptions = {},
  ): Promise<ConnectionInfo> {
    const repository = options.repo === undefined
      ? null
      : await this.getRepository({ repo: options.repo });
    const user = await this.__requestAndValidate(
      { path: '/user', method: 'GET' },
      UserSchemaObject,
    );
    return { login: user.username, repository };
  }

  // -------------------------------------------------------------------------
  // Issues
  // -------------------------------------------------------------------------

  /**
   * Create an issue.
   *
   * GitLab silently ignores labels, assignees and the milestone when the
   * token's role may not set them. The returned issue shows what was applied.
   *
   * @throws {GitLabError} `REQUEST_VALIDATION_ERROR` for bad arguments,
   * `USER_NOT_FOUND` or `MILESTONE_NOT_FOUND` before the issue is created, or
   * any request error.
   *
   * @example
   * ```typescript
   * const { externalId, issueNumber, url } = await client.createIssue({
   *   repo: 'acme/website',
   *   title: 'Login page returns 500',
   *   body: 'Seen since the last deploy.',
   *   labels: ['bug'],
   * });
   * ```
   */
  public async createIssue(options: CreateIssueRequestSchema): Promise<Issue> {
    const { repo, title, body, labels, ...rest } = this.__parse(
      CreateIssueRequestSchemaObject,
      options,
    );
    const ids = await this.__assignmentIds(repo, rest);
    const issue = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/issues`,
      method: 'POST',
      payload: this.__defined({
        title,
        description: body,
        labels: labels?.join(','),
        ...ids,
        confidential: rest.confidential,
      }),
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue, repo);
  }

  /**
   * Read one issue. `issueNumber` is the number shown in its URL (GitLab's
   * `iid`).
   *
   * @throws {GitLabError} `NOT_FOUND`, or any other request error.
   */
  public async getIssue(options: IssueRefSchema): Promise<Issue> {
    const { repo, issueNumber } = this.__parse(IssueRefSchemaObject, options);
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'GET',
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue, repo);
  }

  /**
   * Change an issue. Fields left out stay as they are; `labels` and
   * `assignees` replace the whole list. To add or remove single labels use
   * {@link addIssueLabels} and {@link removeIssueLabel}.
   *
   * @throws {GitLabError} `REQUEST_VALIDATION_ERROR` when nothing would
   * change, `USER_NOT_FOUND` or `MILESTONE_NOT_FOUND` before anything changes,
   * or any request error.
   *
   * @example
   * ```typescript
   * await client.updateIssue({
   *   repo: 'acme/website',
   *   issueNumber: 42,
   *   state: 'closed',
   *   labels: ['bug', 'fixed'],
   * });
   * ```
   */
  public async updateIssue(options: UpdateIssueRequestSchema): Promise<Issue> {
    const { repo, issueNumber, state, title, body, labels, ...rest } = this
      .__parse(UpdateIssueRequestSchemaObject, options);
    const ids = await this.__assignmentIds(repo, rest);
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'PUT',
      payload: this.__defined({
        state_event: state && STATE_EVENT[state],
        title,
        description: body,
        labels: labels?.join(','), // '' removes them all
        ...ids,
        confidential: rest.confidential,
      }),
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue, repo);
  }

  /**
   * List one page of a repository's issues, newest first.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listIssues(
    options: ListIssuesRequestSchema,
  ): Promise<IssuePage> {
    const { repo, state, labels, since, ...page } = this.__parse(
      ListIssuesRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__repoPath(repo)}/issues`,
      page,
      Guardian.array(IssueResourceSchemaObject),
      {
        state: STATE_FILTER[state ?? 'open'],
        labels: labels?.join(',') || undefined,
        updated_after: since,
      },
    );
    const issues = items
      .map((issue) => this.__toIssue(issue, repo));
    return { issues, ...nextCursor };
  }

  /**
   * Every issue that matches, fetched page by page as you iterate.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   *
   * @example
   * ```typescript
   * for await (const issue of client.listAllIssues({ repo: 'acme/website' })) {
   *   console.log(issue.issueNumber, issue.title);
   * }
   * ```
   */
  public async *listAllIssues(
    options: ListIssuesRequestSchema,
  ): AsyncGenerator<Issue> {
    let cursor = options.cursor;
    do {
      const page = await this.listIssues({ ...options, cursor });
      yield* page.issues;
      cursor = page.nextCursor;
    } while (cursor !== undefined);
  }

  // -------------------------------------------------------------------------
  // Issue comments
  // -------------------------------------------------------------------------

  /**
   * Comment on an issue. For a merge request use
   * {@link createMergeRequestComment}.
   *
   * GitLab runs quick actions such as `/close` found in the text.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async createIssueComment(
    options: CreateIssueCommentRequestSchema,
  ): Promise<Comment> {
    const { repo, issueNumber, body } = this.__parse(
      CreateIssueCommentRequestSchemaObject,
      options,
    );
    const comment = await this.__requestAndValidate({
      path: `${this.__issuePath(repo, issueNumber)}/notes`,
      method: 'POST',
      payload: { body },
    }, CommentResourceSchemaObject);
    return this.__toComment(comment);
  }

  /**
   * List one page of an issue's comments, oldest first, without the lines
   * GitLab writes itself ("closed", "added label").
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listIssueComments(
    options: ListIssueCommentsRequestSchema,
  ): Promise<CommentPage> {
    const { repo, issueNumber, ...page } = this.__parse(
      ListIssueCommentsRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__issuePath(repo, issueNumber)}/notes`,
      page,
      Guardian.array(CommentResourceSchemaObject),
      { sort: 'asc', activity_filter: 'only_comments' },
    );
    return {
      comments: items.filter((comment) => !comment.system)
        .map((comment) => this.__toComment(comment)),
      ...nextCursor,
    };
  }

  /**
   * Replace a comment's text.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async updateIssueComment(
    options: UpdateIssueCommentRequestSchema,
  ): Promise<Comment> {
    const { repo, issueNumber, commentId, body } = this.__parse(
      UpdateIssueCommentRequestSchemaObject,
      options,
    );
    const comment = await this.__requestAndValidate({
      path: `${this.__issuePath(repo, issueNumber)}/notes/${commentId}`,
      method: 'PUT',
      payload: { body },
    }, CommentResourceSchemaObject);
    return this.__toComment(comment);
  }

  /**
   * Delete a comment.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async deleteIssueComment(options: CommentRefSchema): Promise<void> {
    const { repo, issueNumber, commentId } = this.__parse(
      CommentRefSchemaObject,
      options,
    );
    await this._makeRequest({
      path: `${this.__issuePath(repo, issueNumber)}/notes/${commentId}`,
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Labels
  // -------------------------------------------------------------------------

  /**
   * Add labels to an issue, keeping the ones it has. A name the repository
   * lacks is created.
   *
   * @returns Every label now on the issue.
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async addIssueLabels(
    options: AddIssueLabelsRequestSchema,
  ): Promise<string[]> {
    const { repo, issueNumber, labels } = this.__parse(
      AddIssueLabelsRequestSchemaObject,
      options,
    );
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'PUT',
      payload: { add_labels: labels.join(',') },
    }, IssueResourceSchemaObject);
    return issue.labels;
  }

  /**
   * Remove one label from an issue. Nothing happens when the issue doesn't
   * carry it.
   *
   * @returns The labels left on the issue.
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async removeIssueLabel(
    options: RemoveIssueLabelRequestSchema,
  ): Promise<string[]> {
    const { repo, issueNumber, label } = this.__parse(
      RemoveIssueLabelRequestSchemaObject,
      options,
    );
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'PUT',
      payload: { remove_labels: label },
    }, IssueResourceSchemaObject);
    return issue.labels;
  }

  /**
   * List one page of the labels a project can use, those of its groups
   * included.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listLabels(options: RepoPageRequestSchema): Promise<LabelPage> {
    const { repo, ...page } = this.__parse(
      RepoPageRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__repoPath(repo)}/labels`,
      page,
      Guardian.array(LabelResourceSchemaObject),
    );
    return {
      labels: items.map((label) => this.__toLabel(label)),
      ...nextCursor,
    };
  }

  /**
   * Create a label in a repository.
   *
   * @throws {GitLabError} `CONFLICT` when the name is taken, or any other
   * request error.
   */
  public async createLabel(options: CreateLabelRequestSchema): Promise<Label> {
    const { repo, name, color = DEFAULT_LABEL_COLOR, description } = this
      .__parse(CreateLabelRequestSchemaObject, options);
    const label = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/labels`,
      method: 'POST',
      payload: this.__defined({
        name,
        color: `#${color.replace('#', '').toLowerCase()}`,
        description,
      }),
    }, LabelResourceSchemaObject);
    return this.__toLabel(label);
  }

  // -------------------------------------------------------------------------
  // Repositories
  // -------------------------------------------------------------------------

  /**
   * Read one repository.
   *
   * @throws {GitLabError} `NOT_FOUND` when it doesn't exist or the token
   * cannot see it, or any other request error.
   */
  public async getRepository(options: RepoRequestSchema): Promise<Repository> {
    const { repo } = this.__parse(RepoRequestSchemaObject, options);
    const repository = await this.__requestAndValidate({
      path: this.__repoPath(repo),
      method: 'GET',
    }, RepositoryResourceSchemaObject);
    return this.__toRepository(repository);
  }

  /**
   * List one page of the projects the token's user is a member of.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listRepositories(
    options: ListRepositoriesRequestSchema = {},
  ): Promise<RepositoryPage> {
    const page = this.__parse(ListRepositoriesRequestSchemaObject, options);
    const { items, nextCursor } = await this.__requestPage(
      '/projects',
      page,
      Guardian.array(RepositoryResourceSchemaObject),
      { membership: 'true' },
    );
    return {
      repositories: items.map((item) => this.__toRepository(item)),
      ...nextCursor,
    };
  }

  // -------------------------------------------------------------------------
  // Merge requests
  // -------------------------------------------------------------------------

  /**
   * List one page of a repository's merge requests, newest first.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listMergeRequests(
    options: ListMergeRequestsRequestSchema,
  ): Promise<MergeRequestPage> {
    const { repo, state, ...page } = this.__parse(
      ListMergeRequestsRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__repoPath(repo)}/merge_requests`,
      page,
      Guardian.array(MergeRequestResourceSchemaObject),
      { state: STATE_FILTER[state ?? 'open'] },
    );
    return {
      mergeRequests: items.map((item) => this.__toMergeRequest(item, repo)),
      ...nextCursor,
    };
  }

  /**
   * Read one merge request.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async getMergeRequest(
    options: MergeRequestRefSchema,
  ): Promise<MergeRequest> {
    const { repo, mergeRequestNumber } = this.__parse(
      MergeRequestRefSchemaObject,
      options,
    );
    const merge = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/merge_requests/${mergeRequestNumber}`,
      method: 'GET',
    }, MergeRequestResourceSchemaObject);
    return this.__toMergeRequest(merge, repo);
  }

  /**
   * Open a merge request.
   *
   * @throws {GitLabError} `CONFLICT` when one is already open for the branch, or
   * any other request error.
   */
  public async createMergeRequest(
    options: CreateMergeRequestRequestSchema,
  ): Promise<MergeRequest> {
    const { repo, title, body, sourceBranch, targetBranch, draft } = this
      .__parse(
        CreateMergeRequestRequestSchemaObject,
        options,
      );
    const merge = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/merge_requests`,
      method: 'POST',
      payload: this.__defined({
        title: draft ? `Draft: ${title}` : title,
        description: body,
        source_branch: sourceBranch,
        target_branch: targetBranch,
      }),
    }, MergeRequestResourceSchemaObject);
    return this.__toMergeRequest(merge, repo);
  }

  /**
   * Comment on a merge request.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async createMergeRequestComment(
    options: CreateMergeRequestCommentRequestSchema,
  ): Promise<Comment> {
    const { repo, mergeRequestNumber, body } = this.__parse(
      CreateMergeRequestCommentRequestSchemaObject,
      options,
    );
    const comment = await this.__requestAndValidate({
      path: `${
        this.__repoPath(repo)
      }/merge_requests/${mergeRequestNumber}/notes`,
      method: 'POST',
      payload: { body },
    }, CommentResourceSchemaObject);
    return this.__toComment(comment);
  }

  /**
   * Merge a merge request. Pass `sha` to refuse if someone pushed since you
   * looked; some GitLab instances require it.
   *
   * @throws {GitLabError} `NOT_MERGEABLE` when GitLab refuses the merge
   * (conflicts, a failing pipeline), `CONFLICT` when `sha` is out of date, or any
   * other request error.
   */
  public async mergeMergeRequest(
    options: MergeMergeRequestRequestSchema,
  ): Promise<MergeResult> {
    const { repo, mergeRequestNumber, method, sha, ...commit } = this
      .__parse(MergeMergeRequestRequestSchemaObject, options);
    const squash = method === 'squash';
    // GitLab takes the title and the message as one text.
    const message = [commit.commitTitle, commit.commitMessage]
      .filter(Boolean).join('\n\n') || undefined;
    try {
      const merge = await this.__requestAndValidate({
        path: `${
          this.__repoPath(repo)
        }/merge_requests/${mergeRequestNumber}/merge`,
        method: 'PUT',
        payload: this.__defined({
          squash,
          sha,
          [squash ? 'squash_commit_message' : 'merge_commit_message']: message,
        }),
      }, MergeRequestResourceSchemaObject);
      return {
        merged: merge.state === 'merged',
        sha: merge.merge_commit_sha ?? merge.squash_commit_sha ?? null,
      };
    } catch (err) {
      // On this endpoint a 422 means "Branch cannot be merged".
      if (err instanceof GitLabError && err.status === 422) {
        throw new GitLabError('NOT_MERGEABLE', {
          status: 422,
          vendorMessage: err.getContextValue('vendorMessage'),
        }, err);
      }
      throw err;
    }
  }

  // -------------------------------------------------------------------------
  // Webhook registration
  // -------------------------------------------------------------------------

  /**
   * Register a webhook on a project. With a `whsec_` signing token as
   * `secret` the deliveries are signed; see
   * {@link CreateWebhookRequestSchema.secret}.
   *
   * @throws {GitLabError} `INVALID_REQUEST` when GitLab refuses the URL or the
   * secret, or any other request error.
   *
   * @example
   * ```typescript
   * await client.createWebhook({
   *   repo: 'acme/website',
   *   url: 'https://example.com/hooks/gitlab',
   *   secret: 'a-long-random-value',
   * });
   * ```
   */
  public async createWebhook(
    options: CreateWebhookRequestSchema,
  ): Promise<Webhook> {
    const { repo, url, secret, events = ['issues'] } = this.__parse(
      CreateWebhookRequestSchemaObject,
      options,
    );
    const hook = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/hooks`,
      method: 'POST',
      payload: {
        url,
        [secret.startsWith(SIGNING_TOKEN_PREFIX) ? 'signing_token' : 'token']:
          secret,
        enable_ssl_verification: true,
        push_events: false, // on unless turned off
        ...Object.fromEntries(events.map((name) => [`${name}_events`, true])),
      },
    }, WebhookResourceSchemaObject);
    return this.__toWebhook(hook);
  }

  /**
   * List one page of a repository's webhooks.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async listWebhooks(
    options: RepoPageRequestSchema,
  ): Promise<WebhookPage> {
    const { repo, ...page } = this.__parse(
      RepoPageRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__repoPath(repo)}/hooks`,
      page,
      Guardian.array(WebhookResourceSchemaObject),
    );
    return {
      webhooks: items.map((hook) => this.__toWebhook(hook)),
      ...nextCursor,
    };
  }

  /**
   * Remove a webhook from a repository.
   *
   * @throws {GitLabError} on bad arguments or any request error.
   */
  public async deleteWebhook(options: WebhookRefSchema): Promise<void> {
    const { repo, webhookId } = this.__parse(WebhookRefSchemaObject, options);
    await this._makeRequest({
      path: `${this.__repoPath(repo)}/hooks/${webhookId}`,
      method: 'DELETE',
    });
  }

  // -------------------------------------------------------------------------
  // Webhook deliveries
  // -------------------------------------------------------------------------

  /**
   * Check that a webhook delivery came from GitLab. `secret` decides how:
   *
   * - A signing token (`whsec_...`, GitLab 19.0 and later): the HMAC-SHA256 in
   *   `webhook-signature`, over the delivery id, its time and the raw body. A
   *   delivery older than `toleranceSeconds` is refused.
   * - Any other value: compared with the `X-Gitlab-Token` header. This proves
   *   the sender knows the secret, but not that the body is unchanged, so
   *   prefer a signing token.
   *
   * Both compare in constant time.
   *
   * @returns `false` when the header is missing, malformed, stale or wrong.
   * @throws {GitLabError} `CONFIG_INVALID_WEBHOOK_SECRET` when `secret` is
   * blank or not a valid signing token, because an unset secret must not look
   * like a bad signature.
   *
   * @example
   * ```typescript
   * const rawBody = await request.text(); // text(), never json()
   * const { headers } = request;
   * if (!await client.verifyWebhook({ rawBody, headers, secret })) {
   *   return new Response('bad signature', { status: 401 });
   * }
   * const event = client.parseWebhook({ rawBody, headers });
   * ```
   */
  public async verifyWebhook(options: VerifyWebhookOptions): Promise<boolean> {
    const { headers, secret } = options;
    if (typeof secret !== 'string' || secret.trim() === '') {
      throw new GitLabError('CONFIG_INVALID_WEBHOOK_SECRET');
    }
    if (secret.startsWith(SIGNING_TOKEN_PREFIX)) {
      return await GitLab.__verifySignature(options);
    }
    const token = GitLab.__header(headers, 'x-gitlab-token');
    return !!token && constantTimeEqual(token, secret);
  }

  /** {@link verifyWebhook} for a signing token: the Standard Webhooks scheme. */
  private static async __verifySignature(
    { rawBody, headers, secret, toleranceSeconds = 300, nowMs = Date.now() }:
      VerifyWebhookOptions,
  ): Promise<boolean> {
    let keyBytes: Uint8Array;
    try {
      keyBytes = decodeBase64(secret.slice(SIGNING_TOKEN_PREFIX.length));
      if (keyBytes.length === 0) throw new Error('empty key');
    } catch {
      // The decoder's message can quote the secret, so it is not attached.
      throw new GitLabError('CONFIG_INVALID_WEBHOOK_SECRET');
    }
    const id = GitLab.__header(headers, 'webhook-id');
    const timestamp = GitLab.__header(headers, 'webhook-timestamp');
    const signatures = GitLab.__header(headers, 'webhook-signature');
    if (!id || !signatures || !timestamp || !/^\d+$/.test(timestamp)) {
      return false;
    }
    // Both directions: a time in the future would stay replayable until then.
    if (Math.abs(nowMs / 1000 - Number(timestamp)) > toleranceSeconds) {
      return false;
    }
    const encoder = new TextEncoder();
    const prefix = encoder.encode(`${id}.${timestamp}.`);
    const body = typeof rawBody === 'string'
      ? encoder.encode(rawBody)
      : rawBody;
    const signed = new Uint8Array(prefix.length + body.length);
    signed.set(prefix);
    signed.set(body, prefix.length);
    // Raw Web Crypto: the key is DECODED bytes and the output base64, while
    // `@crypt`'s `signHMAC` takes a text key and returns hex.
    const key = await crypto.subtle.importKey(
      'raw',
      keyBytes as unknown as BufferSource,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = await crypto.subtle.sign('HMAC', key, signed);
    const expected = `v1,${encodeBase64(new Uint8Array(mac))}`;
    let matched = false;
    for (const candidate of signatures.split(' ')) {
      if (constantTimeEqual(candidate, expected)) matched = true;
    }
    return matched;
  }

  /**
   * Read an issue change from a webhook delivery. Call
   * {@link verifyWebhook} first: this does not check the signature.
   *
   * @returns The issue after the change, or `null` for any other event (a
   * push, a comment, a merge request, a task or other work item).
   * @throws {GitLabError} `WEBHOOK_MALFORMED_BODY` when an issue delivery
   * cannot be read, so a change is never dropped silently.
   */
  public parseWebhook(delivery: WebhookDelivery): IssueWebhookEvent | null {
    const { rawBody, headers } = delivery;
    const event = GitLab.__header(headers, 'x-gitlab-event') ?? '';
    // 'Issue Hook', or 'Confidential Issue Hook'.
    if (!/^(confidential )?issue hook$/i.test(event)) return null;
    let body: unknown;
    try {
      body = JSON.parse(
        typeof rawBody === 'string'
          ? rawBody
          : new TextDecoder().decode(rawBody),
      );
    } catch (cause) {
      throw new GitLabError(
        'WEBHOOK_MALFORMED_BODY',
        { reason: 'the body is not JSON' },
        cause instanceof Error ? cause : undefined,
      );
    }
    // Tasks and other work items can arrive under the same event name.
    const kind = (body as { object_kind?: unknown } | null)?.object_kind;
    if (kind === 'work_item') return null;
    const [error, payload] = IssuesPayloadSchemaObject.safeParse(body);
    if (error || !payload) {
      throw new GitLabError('WEBHOOK_MALFORMED_BODY', {
        reason: GitLab.__describeInvalid(error),
      }, error ?? undefined);
    }
    const { project, object_attributes: issue, labels } = payload;
    return {
      repo: project.path_with_namespace,
      issueNumber: issue.iid,
      state: issue.state === 'opened' ? 'open' : 'closed',
      labels: (labels ?? []).map((label) => label.title),
      action: issue.action ?? 'update',
      externalId: String(issue.id),
      title: issue.title,
      url: issue.url,
      deliveryId: GitLab.__header(headers, 'webhook-id') ??
        GitLab.__header(headers, 'idempotency-key'),
    };
  }

  // -------------------------------------------------------------------------
  // GitLab objects -> shared shapes
  // -------------------------------------------------------------------------

  /** Project path out of `group/project#1` or `group/project!1`. */
  private __projectPath(
    references: { full?: string } | null | undefined,
    fallback: string,
  ): string {
    return references?.full?.replace(/[#!]\d+$/, '') || fallback;
  }

  private __toIssue(raw: IssueResourceSchema, repo: string): Issue {
    return {
      externalId: String(raw.id),
      repo: this.__projectPath(raw.references, repo),
      issueNumber: raw.iid,
      title: raw.title,
      body: raw.description ?? null,
      state: raw.state === 'opened' ? 'open' : 'closed',
      labels: raw.labels,
      url: raw.web_url,
      author: raw.author?.username ?? null,
      assignees: (raw.assignees ?? []).map((user) => user.username),
      isPullRequest: false,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      closedAt: raw.closed_at ?? null,
      raw,
    };
  }

  private __toComment(raw: CommentResourceSchema): Comment {
    return {
      commentId: raw.id,
      body: raw.body ?? '',
      author: raw.author?.username ?? null,
      url: null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      raw,
    };
  }

  private __toLabel(raw: LabelResourceSchema): Label {
    return {
      name: raw.name,
      color: `#${raw.color.replace('#', '').toLowerCase()}`,
      description: raw.description || null,
    };
  }

  private __toRepository(raw: RepositoryResourceSchema): Repository {
    return {
      externalId: String(raw.id),
      repo: raw.path_with_namespace,
      url: raw.web_url,
      description: raw.description || null,
      // An anonymous read leaves it out, and only sees public projects.
      private: (raw.visibility ?? 'public') !== 'public',
      archived: raw.archived ?? false,
      issuesEnabled: raw.issues_access_level === undefined
        ? null
        : raw.issues_access_level !== 'disabled',
      defaultBranch: raw.default_branch || null,
      raw,
    };
  }

  private __toMergeRequest(
    raw: MergeRequestResourceSchema,
    repo: string,
  ): MergeRequest {
    return {
      externalId: String(raw.id),
      repo: this.__projectPath(raw.references, repo),
      mergeRequestNumber: raw.iid,
      title: raw.title,
      body: raw.description ?? null,
      state: raw.state === 'opened' || raw.state === 'locked'
        ? 'open'
        : raw.state,
      draft: raw.draft ?? false,
      url: raw.web_url,
      author: raw.author?.username ?? null,
      labels: raw.labels ?? [],
      sourceBranch: raw.source_branch,
      targetBranch: raw.target_branch,
      headSha: raw.sha ?? null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      closedAt: raw.closed_at ?? null,
      mergedAt: raw.merged_at ?? null,
      raw,
    };
  }

  private __toWebhook(raw: WebhookResourceSchema): Webhook {
    return {
      webhookId: raw.id,
      url: raw.url,
      active: (raw.alert_status ?? 'executable') === 'executable',
      events: Object.entries(raw as Record<string, unknown>)
        .filter(([key, value]) => key.endsWith('_events') && value === true)
        .map(([key]) => key.slice(0, -'_events'.length)),
    };
  }

  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------

  /**
   * The ids GitLab wants for usernames and a milestone number. Fields that
   * were not passed stay `undefined`.
   *
   * @throws {GitLabError} `USER_NOT_FOUND` or `MILESTONE_NOT_FOUND`.
   */
  private async __assignmentIds(
    repo: string,
    { assignees, milestone, milestoneId }: Pick<
      UpdateIssueRequestSchema,
      'assignees' | 'milestone' | 'milestoneId'
    >,
  ): Promise<{ assignee_ids?: number[]; milestone_id?: number }> {
    let assigneeIds: number[] | undefined;
    if (assignees) {
      assigneeIds = [];
      for (const username of new Set(assignees)) {
        const [user] = await this.__requestAndValidate(
          { path: '/users', method: 'GET', query: { username } },
          Guardian.array(UserSchemaObject),
        );
        if (!user) throw new GitLabError('USER_NOT_FOUND', { username });
        assigneeIds.push(user.id);
      }
    }
    if (milestone === null) milestoneId = 0; // 0 removes it
    else if (milestone !== undefined) {
      const [found] = await this.__requestAndValidate({
        path: `${this.__repoPath(repo)}/milestones`,
        method: 'GET',
        query: { 'iids[]': String(milestone) },
      }, Guardian.array(MilestoneSchemaObject));
      if (!found) throw new GitLabError('MILESTONE_NOT_FOUND', { milestone });
      milestoneId = found.id;
    }
    return { assignee_ids: assigneeIds, milestone_id: milestoneId };
  }

  private __repoPath(repo: string): string {
    return `/projects/${encodeURIComponent(repo)}`;
  }

  private __issuePath(repo: string, issueNumber: number): string {
    return `${this.__repoPath(repo)}/issues/${issueNumber}`;
  }

  /** `value` without its `undefined` entries (`null` is kept: it clears). */
  private __defined(value: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(value).filter(([, entry]) => entry !== undefined),
    );
  }

  /**
   * Validates a method's arguments.
   *
   * @throws {GitLabError} `REQUEST_VALIDATION_ERROR`, naming the field.
   */
  private __parse<T>(guard: BaseGuardian<T>, value: unknown): T {
    const [error, parsed] = guard.safeParse(value);
    if (error || !parsed) {
      throw new GitLabError('REQUEST_VALIDATION_ERROR', {
        reason: GitLab.__describeInvalid(error),
      }, error ?? undefined);
    }
    return parsed;
  }

  /** Guardian's summary plus each failing path, which it only lists apart. */
  private static __describeInvalid(error: unknown): string {
    if (!(error instanceof Error)) return 'validation failed';
    const causes = (error as GuardianError).listCauses?.() ?? {};
    const fields = Object.entries(causes).map(([path, why]) =>
      `${path}: ${why}`
    );
    return fields.length > 0
      ? `${error.message}: ${fields.join('; ')}`
      : error.message;
  }

  /** One header from either {@link WebhookHeadersLike} shape, or `null`. */
  private static __header(
    headers: WebhookHeadersLike,
    name: string,
  ): string | null {
    if (typeof Headers !== 'undefined' && headers instanceof Headers) {
      return headers.get(name);
    }
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== name) continue;
      return (Array.isArray(value) ? value[0] : value) ?? null;
    }
    return null;
  }

  /**
   * Fetches one page of a list. The cursor is the page position taken from
   * the `next` link; only known paging keys are ever read from it, so it
   * cannot smuggle in a filter.
   */
  private async __requestPage<B>(
    path: string,
    { cursor, perPage }: PageRequestSchema,
    guard: BaseGuardian<B>,
    filters: Record<string, string | undefined> = {},
  ): Promise<{ items: B; nextCursor: { nextCursor?: string } }> {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) query[key] = value;
    }
    if (perPage !== undefined) query.per_page = String(perPage);
    if (cursor !== undefined) {
      const position = GitLab.__position(new URLSearchParams(cursor));
      if (Object.keys(position).length === 0) {
        throw new GitLabError('REQUEST_VALIDATION_ERROR', {
          reason: 'cursor: must be the nextCursor of an earlier page',
        });
      }
      Object.assign(query, position);
    }
    const response = await this.__send({ path, method: 'GET', query }, guard);
    const next = response.headers?.['link']
      ?.match(/<([^>]*)>\s*;[^,]*\brel="?next"?/)?.[1];
    if (!next) return { items: response.body as B, nextCursor: {} };
    const position = GitLab.__position(new URL(next, 'https://x').searchParams);
    return {
      items: response.body as B,
      nextCursor: Object.keys(position).length > 0
        ? { nextCursor: new URLSearchParams(position).toString() }
        : {},
    };
  }

  /** The paging keys of a query, and nothing else. */
  private static __position(params: URLSearchParams): Record<string, string> {
    const position: Record<string, string> = {};
    for (const key of CURSOR_KEYS) {
      const value = params.get(key);
      if (value) position[key] = value;
    }
    return position;
  }

  /** {@link __send}, returning just the validated body. */
  private async __requestAndValidate<B>(
    endpoint: RESTlerEndpoint,
    guard: BaseGuardian<B>,
  ): Promise<B> {
    return (await this.__send(endpoint, guard)).body as B;
  }

  /**
   * Makes a request and validates its body.
   *
   * @throws {GitLabError} `RESPONSE_ERROR` when the body fails validation.
   */
  private async __send<B>(
    endpoint: RESTlerEndpoint,
    guard: BaseGuardian<B>,
  ): Promise<RESTlerResponse<B>> {
    try {
      return await this._makeRequest(endpoint, {
        responseSchema: (data) => guard.parse(data),
      });
    } catch (err) {
      if (err instanceof RESTlerResponseValidationError) {
        throw new GitLabError('RESPONSE_ERROR', {
          responseError: (err.cause as GuardianError | undefined)?.toJSON?.(),
        }, err);
      }
      throw err;
    }
  }

  /**
   * Every request passes through here, so a transport failure always surfaces
   * as this connect's own `transient` error.
   */
  protected override async _makeRequest<H = ResponseBody, B = H>(
    endpoint: RESTlerEndpoint,
    options: RESTlerRequestOptions<H, B> = {},
  ): Promise<RESTlerResponse<B>> {
    try {
      return await super._makeRequest<H, B>(endpoint, options);
    } catch (err) {
      throw this.__transportError(err, endpoint.timeout);
    }
  }

  /** `err` rewrapped as a transient code, or returned unchanged. */
  private __transportError(err: unknown, timeout: number | undefined): unknown {
    if (err instanceof RESTlerRateLimitError) {
      return new GitLabError('RATE_LIMITED', {
        status: 429,
        retryAfterSeconds: err.getContextValue('retryAfter'),
        retried: err.getContextValue('retried'),
      }, err);
    }
    if (err instanceof RESTlerTimeoutError) {
      return new GitLabError('TIMEOUT', {
        timeoutSeconds: timeout ?? this._getOption('timeout'),
      }, err);
    }
    // The other RESTler request errors extend this one; only a bare one means
    // there was no response at all.
    if (
      err instanceof RESTlerRequestError &&
      !(err instanceof RESTlerResponseValidationError)
    ) {
      return new GitLabError('NETWORK_ERROR', {}, err);
    }
    return err;
  }

  /**
   * Lets a success through and turns an error status into a
   * {@link GitLabError}. The token is never part of it.
   */
  private __toError(response: RESTlerResponse<unknown>): unknown {
    const { status, headers } = response;
    if (status === null || status < 400) return response.body;

    const vendorMessage = GitLab.__vendorMessage(response.body);
    if (status === 429) {
      throw new GitLabError('RATE_LIMITED', {
        status,
        vendorMessage,
        retryAfterSeconds: this._parseRetryAfter(headers),
      });
    }

    throw new GitLabError(GitLab.__codeFor(status), {
      status,
      vendorMessage,
      requestId: headers?.['x-request-id'],
    });
  }

  /** The text of GitLab's error body, whichever of its shapes it has. */
  private static __vendorMessage(body: unknown): string {
    if (typeof body === 'string' && body.trim() !== '') {
      return body.trim().slice(0, 200); // a plain-text 429, or an HTML page
    }
    const [, error] = ErrorSchemaObject.safeParse(body);
    const text = (value: unknown): string => {
      if (typeof value === 'string') return value;
      if (Array.isArray(value)) return value.map(text).join(', ');
      if (value === null || typeof value !== 'object') return '';
      return Object.entries(value)
        .map(([field, why]) => `${field} ${text(why)}`).join('; ');
    };
    return text(error?.message) || error?.error_description ||
      text(error?.error) || 'no message';
  }

  /** This connect's code for an error status. */
  private static __codeFor(status: number): GitLabErrorCode {
    if (status >= 500) return 'SERVICE_UNAVAILABLE';
    switch (status) {
      case 400:
      case 422:
        return 'INVALID_REQUEST';
      case 401:
        return 'AUTH_FAILED';
      case 403:
        return 'FORBIDDEN';
      case 404:
        return 'NOT_FOUND';
      case 405:
        return 'NOT_MERGEABLE';
      case 409:
        return 'CONFLICT';
      case 410:
        return 'GONE';
      default:
        return 'UNKNOWN_ERROR';
    }
  }

  /**
   * Validates this connect's own options.
   *
   * @throws {GitLabError} `CONFIG_INVALID_TOKEN` or
   * `CONFIG_INVALID_BASE_URL`. Neither repeats the value it was given.
   */
  protected override _processOption<K extends keyof GitLabOptions>(
    key: K,
    value: GitLabOptions[K],
  ): GitLabOptions[K] {
    if (key === 'auth') {
      const auth = value as unknown as GitLabAuth;
      if (
        !auth || auth.type !== 'BEARER' || typeof auth.token !== 'string' ||
        auth.token.trim() === ''
      ) {
        throw new GitLabError('CONFIG_INVALID_TOKEN');
      }
      value = {
        type: 'BEARER',
        token: auth.token.trim(),
        prefix: auth.prefix ?? 'Bearer',
      } as GitLabOptions[K];
    }
    if (key === 'baseURL') {
      if (!this._validateBaseURL(value)) {
        throw new GitLabError('CONFIG_INVALID_BASE_URL');
      }
      const url = new URL(value as string);
      const path = url.pathname.replace(/\/+$/, '');
      url.pathname = path.endsWith('/api/v4') ? path : `${path}/api/v4`;
      value = url.toString() as GitLabOptions[K];
    }
    // deno-lint-ignore no-explicit-any
    return super._processOption(key as any, value);
  }
}
