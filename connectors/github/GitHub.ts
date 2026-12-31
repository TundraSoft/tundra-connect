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
  RESTlerTimeoutError,
} from '@restler';
import type { EventOptionKeys } from '@utils';
import { type BaseGuardian, Guardian, type GuardianError } from '@guardian';
import { constantTimeEqual, signHMAC } from '@crypt';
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
  type CreatePullRequestRequestSchema,
  CreatePullRequestRequestSchemaObject,
  type CreateWebhookRequestSchema,
  CreateWebhookRequestSchemaObject,
  ErrorSchemaObject,
  InstallationRepositoriesSchemaObject,
  type Issue,
  type IssueLabelSchema,
  IssueLabelSchemaObject,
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
  type ListPullRequestsRequestSchema,
  ListPullRequestsRequestSchemaObject,
  type ListRepositoriesRequestSchema,
  ListRepositoriesRequestSchemaObject,
  type MergePullRequestRequestSchema,
  MergePullRequestRequestSchemaObject,
  type MergeResult,
  MergeResultResourceSchemaObject,
  type PageRequestSchema,
  type PullRequest,
  type PullRequestPage,
  type PullRequestRefSchema,
  PullRequestRefSchemaObject,
  type PullRequestResourceSchema,
  PullRequestResourceSchemaObject,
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
import { GitHubError, type GitHubErrorCode } from './errors/mod.ts';

/**
 * GitHub authentication: any token GitHub accepts as a Bearer token. That is
 * a fine-grained or classic personal access token, an OAuth token, or a
 * GitHub App user or installation token.
 */
export type GitHubAuth = {
  type: 'BEARER';
  token: string;
  /** Authorization scheme. Defaults to `Bearer`. */
  prefix?: string;
};

/** Options for a {@link GitHub} client. */
export type GitHubOptions = Omit<RESTlerOptions, 'auth'> & {
  /** See {@link GitHubAuth}. */
  auth: GitHubAuth;
  /**
   * Value of the `X-GitHub-Api-Version` header. Defaults to `2022-11-28`,
   * which github.com and GitHub Enterprise Server both accept.
   */
  apiVersion?: string;
};

/** Options for {@link GitHub.testConnection}. */
export type TestConnectionOptions = {
  /** Also check that the token can read this repository (`owner/name`). */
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

/** Arguments to {@link GitHub.verifyWebhook}. */
export type VerifyWebhookOptions = WebhookDelivery & {
  /** The secret the webhook was registered with. */
  secret: string;
};

/** Query keys that carry a page position in GitHub's `Link` header. */
const CURSOR_KEYS = ['page', 'after'];

/** The colour GitHub itself gives a label created without one. */
const DEFAULT_LABEL_COLOR = '#ededed';

/** GitHub's documented minimum wait after a secondary limit with no hint. */
const SECONDARY_LIMIT_WAIT_SECONDS = 60;

/**
 * GitHub client for the REST API (https://docs.github.com/en/rest).
 *
 * Covers issues with their comments and labels, pull requests, repositories,
 * repository webhooks, and verifying and parsing webhook deliveries.
 *
 * For GitHub Enterprise Server pass `baseURL: 'https://HOST/api/v3'`, and for
 * GitHub Enterprise Cloud with data residency
 * `baseURL: 'https://api.SUBDOMAIN.ghe.com'`.
 *
 * @example
 * ```typescript
 * import { GitHub } from '@tundraconnect/github';
 *
 * const client = new GitHub({
 *   auth: { type: 'BEARER', token: 'github_pat_xxxxxxxx' },
 * });
 * const issue = await client.getIssue({
 *   repo: 'octocat/hello-world',
 *   issueNumber: 42,
 * });
 * console.log(issue.state, issue.labels);
 * ```
 */
export class GitHub extends RESTler<GitHubOptions> {
  /** Vendor identifier for this API client. */
  public readonly vendor: string = 'GitHub';

  /** The `X-GitHub-Api-Version` this client sends. */
  get apiVersion(): string {
    return this._getOption('apiVersion')!;
  }

  /**
   * Creates a GitHub client.
   *
   * @param options - See {@link GitHubOptions}. `auth` is required.
   * @throws {GitHubError} `CONFIG_INVALID_TOKEN` or
   * `CONFIG_INVALID_API_VERSION`.
   */
  constructor(options: EventOptionKeys<GitHubOptions, RESTlerEvents>) {
    super(options, {
      baseURL: 'https://api.github.com',
      timeout: 30,
      contentType: 'JSON',
      apiVersion: '2022-11-28',
    });
    // Absent keys never reach `_processOption`, so check here too.
    if (!this._hasOption('auth')) {
      throw new GitHubError('CONFIG_INVALID_TOKEN');
    }
    // GitHub refuses a request without a User-Agent, and Workers' fetch sends
    // none. A caller's own headers win, whatever their casing.
    const given = this._defaultHeaders;
    const names = new Set(Object.keys(given).map((n) => n.toLowerCase()));
    const defaults = Object.entries({
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'tundraconnect-github',
      'X-GitHub-Api-Version': this.apiVersion,
    }).filter(([name]) => !names.has(name.toLowerCase()));
    this._defaultHeaders = { ...Object.fromEntries(defaults), ...given };
    this._responseHandler = (response) => this.__toError(response);
  }

  // -------------------------------------------------------------------------
  // Connection
  // -------------------------------------------------------------------------

  /**
   * Check the token against GitHub and, with `repo`, that it can read that
   * repository. Resolves when it works and throws when it doesn't, so the
   * error says why. It does not prove the token may write.
   *
   * @throws {GitHubError} `AUTH_FAILED` for a bad token, `NOT_FOUND` when the
   * token cannot see `repo`, or any request error.
   *
   * @example
   * ```typescript
   * const { login } = await client.testConnection({ repo: 'octocat/hello-world' });
   * console.log(login);
   * ```
   */
  public async testConnection(
    options: TestConnectionOptions = {},
  ): Promise<ConnectionInfo> {
    const repository = options.repo === undefined
      ? null
      : await this.getRepository({ repo: options.repo });
    return { login: await this.__login(), repository };
  }

  /** The token's login, or `null` for a valid App installation token. */
  private async __login(): Promise<string | null> {
    try {
      const user = await this.__requestAndValidate(
        { path: '/user', method: 'GET' },
        UserSchemaObject,
      );
      return user.login;
    } catch (err) {
      if (!(err instanceof GitHubError) || err.code !== 'FORBIDDEN') throw err;
      // An installation token is not a user, so GitHub answers /user with
      // 403. This endpoint accepts only installation tokens: it confirms the
      // 403 was about the kind of token. If it fails too, the first error is
      // the useful one.
      try {
        await this.__requestAndValidate(
          {
            path: '/installation/repositories',
            method: 'GET',
            query: { per_page: '1' },
          },
          InstallationRepositoriesSchemaObject,
        );
      } catch (second) {
        if (second instanceof GitHubError && second.transient) throw second;
        throw err;
      }
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Issues
  // -------------------------------------------------------------------------

  /**
   * Create an issue.
   *
   * GitHub silently ignores `labels`, `assignees` and `milestone` when the
   * token has no push access. The returned issue shows what was applied.
   *
   * @throws {GitHubError} `REQUEST_VALIDATION_ERROR` for bad arguments,
   * `GONE` when issues are turned off for the repository, or any request
   * error.
   *
   * @example
   * ```typescript
   * const { externalId, issueNumber, url } = await client.createIssue({
   *   repo: 'octocat/hello-world',
   *   title: 'Login page returns 500',
   *   body: 'Seen since the last deploy.',
   *   labels: ['bug'],
   * });
   * ```
   */
  public async createIssue(options: CreateIssueRequestSchema): Promise<Issue> {
    const { repo, ...payload } = this.__parse(
      CreateIssueRequestSchemaObject,
      options,
    );
    const issue = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/issues`,
      method: 'POST',
      payload: this.__defined(payload),
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue);
  }

  /**
   * Read one issue. A pull request's number also works: check
   * `isPullRequest`. A transferred issue is followed to its new home, so
   * compare `repo` if that matters.
   *
   * @throws {GitHubError} `NOT_FOUND`, `GONE` for a deleted issue, or any
   * other request error.
   */
  public async getIssue(options: IssueRefSchema): Promise<Issue> {
    const { repo, issueNumber } = this.__parse(IssueRefSchemaObject, options);
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'GET',
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue);
  }

  /**
   * Change an issue. Fields left out stay as they are; `labels` and
   * `assignees` replace the whole list. To add or remove single labels use
   * {@link addIssueLabels} and {@link removeIssueLabel}.
   *
   * @throws {GitHubError} `REQUEST_VALIDATION_ERROR` when nothing would
   * change, or any request error.
   *
   * @example
   * ```typescript
   * await client.updateIssue({
   *   repo: 'octocat/hello-world',
   *   issueNumber: 42,
   *   state: 'closed',
   *   labels: ['bug', 'fixed'],
   * });
   * ```
   */
  public async updateIssue(options: UpdateIssueRequestSchema): Promise<Issue> {
    const { repo, issueNumber, stateReason, ...changes } = this.__parse(
      UpdateIssueRequestSchemaObject,
      options,
    );
    const issue = await this.__requestAndValidate({
      path: this.__issuePath(repo, issueNumber),
      method: 'PATCH',
      payload: this.__defined({ ...changes, state_reason: stateReason }),
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue);
  }

  /**
   * List one page of a repository's issues, newest first.
   *
   * GitHub mixes pull requests into this list and they are left out here, so
   * a page can hold fewer than `perPage` issues, even none, while
   * `nextCursor` still points to more.
   *
   * @throws {GitHubError} on bad arguments or any request error.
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
      { state, labels: labels?.join(',') || undefined, since },
    );
    const issues = items.filter((issue) => !issue.pull_request)
      .map((issue) => this.__toIssue(issue));
    return { issues, ...nextCursor };
  }

  /**
   * Every issue that matches, fetched page by page as you iterate.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   *
   * @example
   * ```typescript
   * for await (const issue of client.listAllIssues({ repo: 'octocat/hello-world' })) {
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
   * Comment on an issue. A pull request's number works too.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async createIssueComment(
    options: CreateIssueCommentRequestSchema,
  ): Promise<Comment> {
    const { repo, issueNumber, body } = this.__parse(
      CreateIssueCommentRequestSchemaObject,
      options,
    );
    const comment = await this.__requestAndValidate({
      path: `${this.__issuePath(repo, issueNumber)}/comments`,
      method: 'POST',
      payload: { body },
    }, CommentResourceSchemaObject);
    return this.__toComment(comment);
  }

  /**
   * List one page of an issue's comments, oldest first.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async listIssueComments(
    options: ListIssueCommentsRequestSchema,
  ): Promise<CommentPage> {
    const { repo, issueNumber, ...page } = this.__parse(
      ListIssueCommentsRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__issuePath(repo, issueNumber)}/comments`,
      page,
      Guardian.array(CommentResourceSchemaObject),
    );
    return {
      comments: items.map((comment) => this.__toComment(comment)),
      ...nextCursor,
    };
  }

  /**
   * Replace a comment's text.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async updateIssueComment(
    options: UpdateIssueCommentRequestSchema,
  ): Promise<Comment> {
    const { repo, commentId, body } = this.__parse(
      UpdateIssueCommentRequestSchemaObject,
      options,
    );
    const comment = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/issues/comments/${commentId}`,
      method: 'PATCH',
      payload: { body },
    }, CommentResourceSchemaObject);
    return this.__toComment(comment);
  }

  /**
   * Delete a comment.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async deleteIssueComment(options: CommentRefSchema): Promise<void> {
    const { repo, commentId } = this.__parse(CommentRefSchemaObject, options);
    await this._makeRequest({
      path: `${this.__repoPath(repo)}/issues/comments/${commentId}`,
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
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async addIssueLabels(
    options: AddIssueLabelsRequestSchema,
  ): Promise<string[]> {
    const { repo, issueNumber, labels } = this.__parse(
      AddIssueLabelsRequestSchemaObject,
      options,
    );
    const result = await this.__requestAndValidate({
      path: `${this.__issuePath(repo, issueNumber)}/labels`,
      method: 'POST',
      payload: { labels },
    }, Guardian.array(IssueLabelSchemaObject));
    return this.__labelNames(result);
  }

  /**
   * Remove one label from an issue.
   *
   * @returns The labels left on the issue.
   * @throws {GitHubError} `NOT_FOUND` when the issue doesn't carry the label,
   * or any other request error.
   */
  public async removeIssueLabel(
    options: RemoveIssueLabelRequestSchema,
  ): Promise<string[]> {
    const { repo, issueNumber, label } = this.__parse(
      RemoveIssueLabelRequestSchemaObject,
      options,
    );
    const result = await this.__requestAndValidate({
      path: `${this.__issuePath(repo, issueNumber)}/labels/${
        encodeURIComponent(label)
      }`,
      method: 'DELETE',
    }, Guardian.array(IssueLabelSchemaObject));
    return this.__labelNames(result);
  }

  /**
   * List one page of the labels a repository defines.
   *
   * @throws {GitHubError} on bad arguments or any request error.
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
   * @throws {GitHubError} `INVALID_REQUEST` when the name is taken, or any
   * other request error.
   */
  public async createLabel(options: CreateLabelRequestSchema): Promise<Label> {
    const { repo, name, color = DEFAULT_LABEL_COLOR, description } = this
      .__parse(CreateLabelRequestSchemaObject, options);
    const label = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/labels`,
      method: 'POST',
      payload: this.__defined({
        name,
        color: color.replace('#', '').toLowerCase(),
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
   * @throws {GitHubError} `NOT_FOUND` when it doesn't exist or the token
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
   * List one page of the repositories the token can reach. For a GitHub App
   * installation token pass `source: 'installation'`.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async listRepositories(
    options: ListRepositoriesRequestSchema = {},
  ): Promise<RepositoryPage> {
    const { source, ...page } = this.__parse(
      ListRepositoriesRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = source === 'installation'
      ? await this.__requestPage(
        '/installation/repositories',
        page,
        InstallationRepositoriesSchemaObject,
      ).then((result) => ({ ...result, items: result.items.repositories }))
      : await this.__requestPage(
        '/user/repos',
        page,
        Guardian.array(RepositoryResourceSchemaObject),
      );
    return {
      repositories: items.map((item) => this.__toRepository(item)),
      ...nextCursor,
    };
  }

  // -------------------------------------------------------------------------
  // Pull requests
  // -------------------------------------------------------------------------

  /**
   * List one page of a repository's pull requests, newest first.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async listPullRequests(
    options: ListPullRequestsRequestSchema,
  ): Promise<PullRequestPage> {
    const { repo, state, ...page } = this.__parse(
      ListPullRequestsRequestSchemaObject,
      options,
    );
    const { items, nextCursor } = await this.__requestPage(
      `${this.__repoPath(repo)}/pulls`,
      page,
      Guardian.array(PullRequestResourceSchemaObject),
      { state },
    );
    return {
      pullRequests: items.map((item) => this.__toPullRequest(item, repo)),
      ...nextCursor,
    };
  }

  /**
   * Read one pull request.
   *
   * @throws {GitHubError} on bad arguments or any request error.
   */
  public async getPullRequest(
    options: PullRequestRefSchema,
  ): Promise<PullRequest> {
    const { repo, pullRequestNumber } = this.__parse(
      PullRequestRefSchemaObject,
      options,
    );
    const pull = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/pulls/${pullRequestNumber}`,
      method: 'GET',
    }, PullRequestResourceSchemaObject);
    return this.__toPullRequest(pull, repo);
  }

  /**
   * Open a pull request.
   *
   * @throws {GitHubError} `INVALID_REQUEST` when one already exists for the
   * branch or there is nothing to merge, or any other request error.
   */
  public async createPullRequest(
    options: CreatePullRequestRequestSchema,
  ): Promise<PullRequest> {
    const { repo, sourceBranch, targetBranch, ...rest } = this.__parse(
      CreatePullRequestRequestSchemaObject,
      options,
    );
    const pull = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/pulls`,
      method: 'POST',
      payload: this.__defined({
        ...rest,
        head: sourceBranch,
        base: targetBranch,
      }),
    }, PullRequestResourceSchemaObject);
    return this.__toPullRequest(pull, repo);
  }

  /**
   * Merge a pull request. Pass `sha` to refuse if someone pushed since you
   * looked.
   *
   * @throws {GitHubError} `NOT_MERGEABLE` when GitHub refuses the merge
   * (conflicts, failing checks), `CONFLICT` when `sha` is out of date, or any
   * other request error.
   */
  public async mergePullRequest(
    options: MergePullRequestRequestSchema,
  ): Promise<MergeResult> {
    const { repo, pullRequestNumber, method, ...rest } = this.__parse(
      MergePullRequestRequestSchemaObject,
      options,
    );
    const result = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/pulls/${pullRequestNumber}/merge`,
      method: 'PUT',
      payload: this.__defined({
        merge_method: method ?? 'merge',
        sha: rest.sha,
        commit_title: rest.commitTitle,
        commit_message: rest.commitMessage,
      }),
    }, MergeResultResourceSchemaObject);
    return { merged: result.merged, sha: result.sha ?? null };
  }

  // -------------------------------------------------------------------------
  // Webhook registration
  // -------------------------------------------------------------------------

  /**
   * Register a webhook on a repository. Deliveries are sent as JSON and
   * signed with `secret`.
   *
   * @throws {GitHubError} `INVALID_REQUEST` when the same URL is already
   * registered, or any other request error.
   *
   * @example
   * ```typescript
   * await client.createWebhook({
   *   repo: 'octocat/hello-world',
   *   url: 'https://example.com/hooks/github',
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
        name: 'web',
        active: true,
        events,
        config: { url, secret, content_type: 'json', insecure_ssl: '0' },
      },
    }, WebhookResourceSchemaObject);
    return this.__toWebhook(hook);
  }

  /**
   * List one page of a repository's webhooks.
   *
   * @throws {GitHubError} on bad arguments or any request error.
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
   * @throws {GitHubError} on bad arguments or any request error.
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
   * Check that a webhook delivery came from GitHub: HMAC-SHA256 of the raw
   * body against `X-Hub-Signature-256`, compared in constant time.
   *
   * GitHub signs no timestamp, so an old delivery stays valid. Ignore repeats
   * by remembering `deliveryId` from {@link parseWebhook}.
   *
   * @returns `false` for a missing, malformed or wrong signature.
   * @throws {GitHubError} `CONFIG_INVALID_WEBHOOK_SECRET` when `secret` is
   * blank, because an unset secret must not look like a bad signature.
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
    const { rawBody, headers, secret } = options;
    if (typeof secret !== 'string' || secret.trim() === '') {
      throw new GitHubError('CONFIG_INVALID_WEBHOOK_SECRET');
    }
    const signature = GitHub.__header(headers, 'x-hub-signature-256');
    if (!signature || !/^sha256=[0-9a-f]{64}$/.test(signature)) return false;
    return constantTimeEqual(
      signature,
      `sha256=${await signHMAC(rawBody, secret)}`,
    );
  }

  /**
   * Read an issue change from a webhook delivery. Call
   * {@link verifyWebhook} first: this does not check the signature.
   *
   * @returns The issue after the change, or `null` for any other event (a
   * push, a ping, a comment, a pull request).
   * @throws {GitHubError} `WEBHOOK_MALFORMED_BODY` when an `issues` delivery
   * cannot be read, so a change is never dropped silently.
   */
  public parseWebhook(delivery: WebhookDelivery): IssueWebhookEvent | null {
    const { rawBody, headers } = delivery;
    if (GitHub.__header(headers, 'x-github-event') !== 'issues') return null;
    let body: unknown;
    try {
      let text = typeof rawBody === 'string'
        ? rawBody
        : new TextDecoder().decode(rawBody);
      // A webhook left on GitHub's default content type wraps the JSON in a
      // `payload` form field.
      const type = GitHub.__header(headers, 'content-type') ?? '';
      if (type.toLowerCase().includes('application/x-www-form-urlencoded')) {
        text = new URLSearchParams(text).get('payload') ?? '';
      }
      body = JSON.parse(text);
    } catch (cause) {
      throw new GitHubError(
        'WEBHOOK_MALFORMED_BODY',
        { reason: 'the body is not JSON' },
        cause instanceof Error ? cause : undefined,
      );
    }
    const [error, payload] = IssuesPayloadSchemaObject.safeParse(body);
    if (error || !payload) {
      throw new GitHubError('WEBHOOK_MALFORMED_BODY', {
        reason: GitHub.__describeInvalid(error),
      }, error ?? undefined);
    }
    const { action, issue, repository } = payload;
    return {
      repo: repository.full_name,
      issueNumber: issue.number,
      state: issue.state,
      labels: this.__labelNames(issue.labels),
      action,
      externalId: String(issue.id),
      title: issue.title,
      url: issue.html_url,
      deliveryId: GitHub.__header(headers, 'x-github-delivery'),
    };
  }

  // -------------------------------------------------------------------------
  // GitHub objects -> shared shapes
  // -------------------------------------------------------------------------

  private __labelNames(labels?: IssueLabelSchema[] | null): string[] {
    return (labels ?? [])
      .map((label) => typeof label === 'string' ? label : label.name ?? '')
      .filter((name) => name !== '');
  }

  private __toIssue(raw: IssueResourceSchema): Issue {
    return {
      externalId: String(raw.id),
      repo: raw.repository_url.split('/').slice(-2).join('/'),
      issueNumber: raw.number,
      title: raw.title,
      body: raw.body ?? null,
      state: raw.state,
      labels: this.__labelNames(raw.labels),
      url: raw.html_url,
      author: raw.user?.login ?? null,
      assignees: (raw.assignees ?? []).map((user) => user.login),
      isPullRequest: !!raw.pull_request,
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
      author: raw.user?.login ?? null,
      url: raw.html_url,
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
      repo: raw.full_name,
      url: raw.html_url,
      description: raw.description || null,
      private: raw.private,
      archived: raw.archived ?? false,
      issuesEnabled: raw.has_issues ?? null,
      defaultBranch: raw.default_branch || null,
      raw,
    };
  }

  private __toPullRequest(
    raw: PullRequestResourceSchema,
    repo: string,
  ): PullRequest {
    return {
      externalId: String(raw.id),
      repo,
      pullRequestNumber: raw.number,
      title: raw.title,
      body: raw.body ?? null,
      state: raw.merged_at ? 'merged' : raw.state,
      draft: raw.draft ?? false,
      url: raw.html_url,
      author: raw.user?.login ?? null,
      labels: this.__labelNames(raw.labels),
      sourceBranch: raw.head.ref,
      targetBranch: raw.base.ref,
      headSha: raw.head.sha,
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
      url: raw.config.url ?? '',
      active: raw.active,
      events: raw.events,
    };
  }

  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------

  private __repoPath(repo: string): string {
    return `/repos/${repo.split('/').map(encodeURIComponent).join('/')}`;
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
   * @throws {GitHubError} `REQUEST_VALIDATION_ERROR`, naming the field.
   */
  private __parse<T>(guard: BaseGuardian<T>, value: unknown): T {
    const [error, parsed] = guard.safeParse(value);
    if (error || !parsed) {
      throw new GitHubError('REQUEST_VALIDATION_ERROR', {
        reason: GitHub.__describeInvalid(error),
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
      const position = GitHub.__position(new URLSearchParams(cursor));
      if (Object.keys(position).length === 0) {
        throw new GitHubError('REQUEST_VALIDATION_ERROR', {
          reason: 'cursor: must be the nextCursor of an earlier page',
        });
      }
      Object.assign(query, position);
    }
    const response = await this.__send({ path, method: 'GET', query }, guard);
    const next = response.headers?.['link']
      ?.match(/<([^>]*)>\s*;[^,]*\brel="?next"?/)?.[1];
    if (!next) return { items: response.body as B, nextCursor: {} };
    const position = GitHub.__position(new URL(next, 'https://x').searchParams);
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
   * @throws {GitHubError} `RESPONSE_ERROR` when the body fails validation.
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
        throw new GitHubError('RESPONSE_ERROR', {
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
      return new GitHubError('RATE_LIMITED', {
        status: 429,
        retryAfterSeconds: err.getContextValue('retryAfter'),
        retried: err.getContextValue('retried'),
      }, err);
    }
    if (err instanceof RESTlerTimeoutError) {
      return new GitHubError('TIMEOUT', {
        timeoutSeconds: timeout ?? this._getOption('timeout'),
      }, err);
    }
    // The other RESTler request errors extend this one; only a bare one means
    // there was no response at all.
    if (
      err instanceof RESTlerRequestError &&
      !(err instanceof RESTlerResponseValidationError)
    ) {
      return new GitHubError('NETWORK_ERROR', {}, err);
    }
    return err;
  }

  /**
   * Lets a success through and turns an error status into a
   * {@link GitHubError}. The token is never part of it.
   */
  private __toError(response: RESTlerResponse<unknown>): unknown {
    const { status, headers } = response;
    if (status === null || status < 400) return response.body;

    const [, body] = ErrorSchemaObject.safeParse(response.body);
    const vendorMessage = body
      ? GitHub.__vendorMessage(body.message, body.errors)
      : 'no message';

    // GitHub answers both of its rate limits with 403 or 429.
    const exhausted = headers?.['x-ratelimit-remaining'] === '0';
    const secondary = headers?.['retry-after'] !== undefined ||
      /secondary rate limit|abuse detection/i.test(vendorMessage);
    if (status === 429 || (status === 403 && (exhausted || secondary))) {
      // `x-ratelimit-reset` is on every response. It only says how long to
      // wait when the hourly budget is what ran out.
      const hinted = headers?.['retry-after'] !== undefined || exhausted;
      throw new GitHubError('RATE_LIMITED', {
        status,
        vendorMessage,
        retryAfterSeconds: hinted
          ? this._parseRetryAfter(headers)
          : SECONDARY_LIMIT_WAIT_SECONDS,
      });
    }

    throw new GitHubError(GitHub.__codeFor(status), {
      status,
      vendorMessage,
      errors: body?.errors,
      documentationUrl: body?.documentation_url,
      requestId: headers?.['x-github-request-id'],
    });
  }

  /** GitHub's message with its field errors, e.g. `Validation Failed: ...`. */
  private static __vendorMessage(message: string, errors?: unknown[]): string {
    const details = (errors ?? []).map((entry) => {
      if (typeof entry === 'string') return entry;
      const { message, field, code } = (entry ?? {}) as Record<string, unknown>;
      return message ?? [field, code].filter(Boolean).join(' ');
    }).filter(Boolean);
    return details.length > 0 ? `${message}: ${details.join('; ')}` : message;
  }

  /** This connect's code for an error status. */
  private static __codeFor(status: number): GitHubErrorCode {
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
   * @throws {GitHubError} `CONFIG_INVALID_TOKEN` or
   * `CONFIG_INVALID_API_VERSION`. Neither repeats the value it was given.
   */
  protected override _processOption<K extends keyof GitHubOptions>(
    key: K,
    value: GitHubOptions[K],
  ): GitHubOptions[K] {
    if (key === 'auth') {
      const auth = value as unknown as GitHubAuth;
      if (
        !auth || auth.type !== 'BEARER' || typeof auth.token !== 'string' ||
        auth.token.trim() === ''
      ) {
        throw new GitHubError('CONFIG_INVALID_TOKEN');
      }
      value = {
        type: 'BEARER',
        token: auth.token.trim(),
        prefix: auth.prefix ?? 'Bearer',
      } as GitHubOptions[K];
    }
    if (
      key === 'apiVersion' &&
      (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    ) {
      throw new GitHubError('CONFIG_INVALID_API_VERSION');
    }
    // deno-lint-ignore no-explicit-any
    return super._processOption(key as any, value);
  }
}
