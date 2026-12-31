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
import { GiteaError, type GiteaErrorCode } from './errors/mod.ts';

/**
 * Gitea and Forgejo authentication: an access token (Settings, Applications)
 * or an OAuth2 token.
 */
export type GiteaAuth = {
  type: 'BEARER';
  token: string;
  /** Authorization scheme. Defaults to `token`, the one both projects document. */
  prefix?: string;
};

/** Options for a {@link Gitea} client. */
export type GiteaOptions = Omit<RESTlerOptions, 'auth'> & {
  /** See {@link GiteaAuth}. */
  auth: GiteaAuth;
  /**
   * Address of the server, e.g. `https://codeberg.org`. `/api/v1` is added
   * when it is missing.
   */
  baseURL: string;
  /**
   * Whether a label name that doesn't exist yet is created when it is put on
   * an issue, as GitHub and GitLab do. Defaults to `true`; with `false` it
   * fails with `LABEL_NOT_FOUND` before anything is changed.
   */
  createMissingLabels?: boolean;
};

/** Options for {@link Gitea.testConnection}. */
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

/** Arguments to {@link Gitea.verifyWebhook}. */
export type VerifyWebhookOptions = WebhookDelivery & {
  /** The secret the webhook was registered with. */
  secret: string;
};

/** Query keys that make up a page position. */
const CURSOR_KEYS = ['page', 'limit'];

/** Headers that carry the HMAC-SHA256 of a delivery, in order of preference. */
const SIGNATURE_HEADERS = [
  'x-gitea-signature',
  'x-forgejo-signature',
  'x-hub-signature-256',
  'x-gogs-signature',
];

/** Headers that carry the event name. */
const EVENT_HEADERS = ['x-gitea-event', 'x-forgejo-event', 'x-gogs-event'];

/** Page size for the label lookups; servers cap it at 50 by default. */
const LABEL_LOOKUP_PAGE = 50;

/** Colour of a label created without one: Gitea requires a value. */
const DEFAULT_LABEL_COLOR = '#ededed';

/**
 * Client for the REST API of Gitea and Forgejo servers, Codeberg included
 * (https://docs.gitea.com/api, https://forgejo.org/docs/latest/user/api-usage).
 *
 * Covers issues with their comments and labels, pull requests, repositories,
 * repository webhooks, and verifying and parsing webhook deliveries.
 *
 * @example
 * ```typescript
 * import { Gitea } from '@tundraconnect/gitea';
 *
 * const client = new Gitea({
 *   baseURL: 'https://codeberg.org',
 *   auth: { type: 'BEARER', token: 'your-access-token' },
 * });
 * const issue = await client.getIssue({ repo: 'acme/website', issueNumber: 42 });
 * console.log(issue.state, issue.labels);
 * ```
 */
export class Gitea extends RESTler<GiteaOptions> {
  /** Vendor identifier for this API client. */
  public readonly vendor: string = 'Gitea';

  /**
   * Creates a Gitea client.
   *
   * @param options - See {@link GiteaOptions}. `auth` and `baseURL` are
   * required.
   * @throws {GiteaError} `CONFIG_INVALID_TOKEN` or
   * `CONFIG_INVALID_BASE_URL`.
   */
  constructor(options: EventOptionKeys<GiteaOptions, RESTlerEvents>) {
    if (!options?.baseURL) throw new GiteaError('CONFIG_INVALID_BASE_URL');
    super(options, {
      timeout: 30,
      contentType: 'JSON',
      createMissingLabels: true,
    });
    // An absent key never reaches `_processOption`, so check here too.
    if (!this._hasOption('auth')) {
      throw new GiteaError('CONFIG_INVALID_TOKEN');
    }
    this._responseHandler = (response) => this.__toError(response);
  }

  // -------------------------------------------------------------------------
  // Connection
  // -------------------------------------------------------------------------

  /**
   * Check the token against Gitea and, with `repo`, that it can read that
   * repository. Resolves when it works and throws when it doesn't, so the
   * error says why. It does not prove the token may write.
   *
   * @throws {GiteaError} `AUTH_FAILED` for a bad token, `NOT_FOUND` when the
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
    return { login: await this.__login(), repository };
  }

  /** The token's login, or `null` when its scopes don't include it. */
  private async __login(): Promise<string | null> {
    try {
      const user = await this.__requestAndValidate(
        { path: '/user', method: 'GET' },
        UserSchemaObject,
      );
      return user.login;
    } catch (err) {
      // A valid token without `read:user` is told which scope it lacks. Any
      // other 403 (a disabled account, say) is a real failure.
      if (
        err instanceof GiteaError && err.code === 'FORBIDDEN' &&
        /required scope/i.test(String(err.getContextValue('vendorMessage')))
      ) return null;
      throw err;
    }
  }

  // -------------------------------------------------------------------------
  // Issues
  // -------------------------------------------------------------------------

  /**
   * Create an issue.
   *
   * Gitea silently ignores `labels`, `assignees` and `milestone` when the
   * token may not write to the repository's issues. The returned issue shows
   * what was applied.
   *
   * @throws {GiteaError} `REQUEST_VALIDATION_ERROR` for bad arguments,
   * `LABEL_NOT_FOUND` with `createMissingLabels: false`, or any request error.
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
    const { repo, labels, ...payload } = this.__parse(
      CreateIssueRequestSchemaObject,
      options,
    );
    // Resolved first, so a bad label fails before the issue exists.
    const ids = labels && await this.__labelIds(repo, labels);
    const issue = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/issues`,
      method: 'POST',
      payload: this.__defined({ ...payload, labels: ids }),
    }, IssueResourceSchemaObject);
    return this.__toIssue(issue, repo);
  }

  /**
   * Read one issue. A pull request's number also works: check
   * `isPullRequest`.
   *
   * @throws {GiteaError} `NOT_FOUND`, or any other request error.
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
   * Gitea takes labels on a separate endpoint, so changing them together
   * with other fields is two requests. If the second fails, the first has
   * already been applied; repeating the call is safe.
   *
   * @throws {GiteaError} `REQUEST_VALIDATION_ERROR` when nothing would
   * change, or any request error.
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
    const { repo, issueNumber, labels, milestone, ...changes } = this.__parse(
      UpdateIssueRequestSchemaObject,
      options,
    );
    const path = this.__issuePath(repo, issueNumber);
    const ids = labels && await this.__labelIds(repo, labels);
    const payload = this.__defined({
      ...changes,
      milestone: milestone === null ? 0 : milestone, // 0 removes it
    });
    let issue: IssueResourceSchema | undefined;
    if (Object.keys(payload).length > 0) {
      issue = await this.__requestAndValidate(
        { path, method: 'PATCH', payload },
        IssueResourceSchemaObject,
      );
    }
    if (ids) {
      const applied = await this.__requestAndValidate(
        { path: `${path}/labels`, method: 'PUT', payload: { labels: ids } },
        Guardian.array(IssueLabelSchemaObject),
      );
      if (issue) issue = { ...issue, labels: applied };
    }
    return issue
      ? this.__toIssue(issue, repo)
      : await this.getIssue({ repo, issueNumber });
  }

  /**
   * List one page of a repository's issues, newest first.
   *
   * Gitea ignores a label filter whose name doesn't exist and would return
   * every issue, so the labels are checked again here. A page can therefore
   * hold fewer than `perPage` issues while `nextCursor` still points to more.
   * Servers cap `perPage`, at 50 unless configured otherwise.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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
        type: 'issues',
        state,
        labels: labels?.join(',') || undefined,
        since,
      },
    );
    const issues = items.map((issue) => this.__toIssue(issue, repo))
      .filter((issue) => !issue.isPullRequest)
      .filter((issue) => (labels ?? []).every((l) => issue.labels.includes(l)));
    return { issues, ...nextCursor };
  }

  /**
   * Every issue that matches, fetched page by page as you iterate.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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
   * Comment on an issue. A pull request's number works too.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * Add labels to an issue, keeping the ones it has. A name that
   * doesn't exist is created, unless `createMissingLabels` is `false`.
   *
   * @returns Every label now on the issue.
   * @throws {GiteaError} on bad arguments or any request error.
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
      payload: { labels: await this.__labelIds(repo, labels) },
    }, Guardian.array(IssueLabelSchemaObject));
    return this.__labelNames(result);
  }

  /**
   * Remove one label from an issue.
   *
   * @returns The labels left on the issue.
   * @throws {GiteaError} `LABEL_NOT_FOUND` when the issue doesn't carry the
   * label, or any request error.
   */
  public async removeIssueLabel(
    options: RemoveIssueLabelRequestSchema,
  ): Promise<string[]> {
    const { repo, issueNumber, label } = this.__parse(
      RemoveIssueLabelRequestSchemaObject,
      options,
    );
    // Gitea removes by id, and older servers accept nothing else.
    const path = `${this.__issuePath(repo, issueNumber)}/labels`;
    const current = await this.__requestAndValidate(
      { path, method: 'GET' },
      Guardian.array(IssueLabelSchemaObject),
    );
    const found = current.find(({ name }) => name === label);
    if (!found) throw new GiteaError('LABEL_NOT_FOUND', { labels: label });
    await this._makeRequest({
      path: `${path}/${found.id}`,
      method: 'DELETE',
    });
    return this.__labelNames(current.filter((entry) => entry !== found));
  }

  /**
   * List one page of the labels a repository defines. Labels of its
   * organization, which its issues can also carry, are not included.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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
   * Gitea accepts a second label with the same name, so check
   * {@link listLabels} first if that matters.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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

  /**
   * Label ids for names: Gitea's API takes ids. Looks in the repository, then
   * in its organization, and creates what is in neither.
   *
   * @throws {GiteaError} `LABEL_NOT_FOUND` with `createMissingLabels: false`.
   */
  private async __labelIds(repo: string, names: string[]): Promise<number[]> {
    const wanted = new Set(names);
    const ids = new Map<string, number>();
    const search = async (path: string) => {
      let cursor: string | undefined;
      do {
        const page = await this.__requestPage(
          path,
          { cursor, perPage: LABEL_LOOKUP_PAGE },
          Guardian.array(LabelResourceSchemaObject),
        );
        for (const { id, name } of page.items) {
          if (wanted.has(name) && !ids.has(name)) ids.set(name, id);
        }
        cursor = page.nextCursor.nextCursor;
      } while (cursor !== undefined && ids.size < wanted.size);
    };

    if (wanted.size > 0) await search(`${this.__repoPath(repo)}/labels`);
    if (ids.size < wanted.size) {
      const owner = encodeURIComponent(repo.split('/')[0]!);
      try {
        await search(`/orgs/${owner}/labels`);
      } catch (err) {
        // The owner is a user, not an organization: there are no more labels.
        if (!(err instanceof GiteaError) || err.code !== 'NOT_FOUND') throw err;
      }
    }

    const missing = [...wanted].filter((name) => !ids.has(name));
    if (missing.length > 0 && !this._getOption('createMissingLabels')) {
      throw new GiteaError('LABEL_NOT_FOUND', { labels: missing.join(', ') });
    }
    for (const name of missing) {
      const label = await this.__requestAndValidate({
        path: `${this.__repoPath(repo)}/labels`,
        method: 'POST',
        payload: { name, color: DEFAULT_LABEL_COLOR },
      }, LabelResourceSchemaObject);
      ids.set(name, label.id);
    }
    return [...wanted].map((name) => ids.get(name)!);
  }

  // -------------------------------------------------------------------------
  // Repositories
  // -------------------------------------------------------------------------

  /**
   * Read one repository.
   *
   * @throws {GiteaError} `NOT_FOUND` when it doesn't exist or the token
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
   * List one page of the repositories the token's user can reach.
   *
   * @throws {GiteaError} on bad arguments or any request error.
   */
  public async listRepositories(
    options: ListRepositoriesRequestSchema = {},
  ): Promise<RepositoryPage> {
    const page = this.__parse(ListRepositoriesRequestSchemaObject, options);
    const { items, nextCursor } = await this.__requestPage(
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} `CONFLICT` when one already exists for the branch, or
   * any other request error.
   */
  public async createPullRequest(
    options: CreatePullRequestRequestSchema,
  ): Promise<PullRequest> {
    const { repo, title, body, sourceBranch, targetBranch, draft } = this
      .__parse(
        CreatePullRequestRequestSchemaObject,
        options,
      );
    const pull = await this.__requestAndValidate({
      path: `${this.__repoPath(repo)}/pulls`,
      method: 'POST',
      payload: this.__defined({
        title: draft ? `WIP: ${title}` : title,
        body,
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
   * @throws {GiteaError} `NOT_MERGEABLE` when Gitea refuses the merge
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
    // `Do` and `Merge...Field` are the names every Gitea and Forgejo version
    // reads; Gitea's newer snake_case ones are unknown to Forgejo.
    await this._makeRequest({
      path: `${this.__repoPath(repo)}/pulls/${pullRequestNumber}/merge`,
      method: 'POST',
      payload: this.__defined({
        Do: method ?? 'merge',
        MergeTitleField: rest.commitTitle,
        MergeMessageField: rest.commitMessage,
        head_commit_id: rest.sha,
      }),
    });
    return { merged: true, sha: null };
  }

  // -------------------------------------------------------------------------
  // Webhook registration
  // -------------------------------------------------------------------------

  /**
   * Register a webhook on a repository. Deliveries are sent as JSON and
   * signed with `secret`.
   *
   * @throws {GiteaError} `INVALID_REQUEST` when the server refuses the URL, or
   * any other request error.
   *
   * @example
   * ```typescript
   * await client.createWebhook({
   *   repo: 'acme/website',
   *   url: 'https://example.com/hooks/gitea',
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
        type: 'gitea', // Forgejo accepts this name too
        active: true,
        events,
        config: { url, secret, content_type: 'json' },
      },
    }, WebhookResourceSchemaObject);
    return this.__toWebhook(hook);
  }

  /**
   * List one page of a repository's webhooks.
   *
   * @throws {GiteaError} on bad arguments or any request error.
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
   * @throws {GiteaError} on bad arguments or any request error.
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
   * Check that a webhook delivery came from your server: HMAC-SHA256 of the
   * raw body against `X-Gitea-Signature` (or `X-Forgejo-Signature`), compared
   * in constant time.
   *
   * Gitea signs no timestamp, so an old delivery stays valid. Ignore repeats
   * by remembering `deliveryId` from {@link parseWebhook}.
   *
   * @returns `false` for a missing, malformed or wrong signature.
   * @throws {GiteaError} `CONFIG_INVALID_WEBHOOK_SECRET` when `secret` is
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
      throw new GiteaError('CONFIG_INVALID_WEBHOOK_SECRET');
    }
    const signature = Gitea.__firstHeader(headers, SIGNATURE_HEADERS)
      ?.replace(/^sha256=/, '');
    if (!signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
    return constantTimeEqual(signature, await signHMAC(rawBody, secret));
  }

  /**
   * Read an issue change from a webhook delivery. Call
   * {@link verifyWebhook} first: this does not check the signature.
   *
   * @returns The issue after the change, or `null` for any other event (a
   * push, a ping, a comment, a pull request).
   * @throws {GiteaError} `WEBHOOK_MALFORMED_BODY` when an `issues` delivery
   * cannot be read, so a change is never dropped silently.
   */
  public parseWebhook(delivery: WebhookDelivery): IssueWebhookEvent | null {
    const { rawBody, headers } = delivery;
    if (Gitea.__firstHeader(headers, EVENT_HEADERS) !== 'issues') return null;
    let body: unknown;
    try {
      let text = typeof rawBody === 'string'
        ? rawBody
        : new TextDecoder().decode(rawBody);
      // A webhook set to the form content type wraps the JSON in a
      // `payload` form field.
      const type = Gitea.__header(headers, 'content-type') ?? '';
      if (type.toLowerCase().includes('application/x-www-form-urlencoded')) {
        text = new URLSearchParams(text).get('payload') ?? '';
      }
      body = JSON.parse(text);
    } catch (cause) {
      throw new GiteaError(
        'WEBHOOK_MALFORMED_BODY',
        { reason: 'the body is not JSON' },
        cause instanceof Error ? cause : undefined,
      );
    }
    const [error, payload] = IssuesPayloadSchemaObject.safeParse(body);
    if (error || !payload) {
      throw new GiteaError('WEBHOOK_MALFORMED_BODY', {
        reason: Gitea.__describeInvalid(error),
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
      deliveryId: Gitea.__firstHeader(headers, [
        'x-gitea-delivery',
        'x-forgejo-delivery',
        'x-gogs-delivery',
      ]),
    };
  }

  // -------------------------------------------------------------------------
  // Gitea objects -> shared shapes
  // -------------------------------------------------------------------------

  private __labelNames(labels?: IssueLabelSchema[] | null): string[] {
    return (labels ?? []).map((label) => label.name);
  }

  private __toIssue(raw: IssueResourceSchema, repo: string): Issue {
    return {
      externalId: String(raw.id),
      repo: raw.repository?.full_name ?? repo,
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
      state: raw.merged || raw.merged_at ? 'merged' : raw.state,
      draft: raw.draft ?? false,
      url: raw.html_url,
      author: raw.user?.login ?? null,
      labels: this.__labelNames(raw.labels),
      sourceBranch: raw.head.label || raw.head.ref,
      targetBranch: raw.base.label || raw.base.ref,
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
   * @throws {GiteaError} `REQUEST_VALIDATION_ERROR`, naming the field.
   */
  private __parse<T>(guard: BaseGuardian<T>, value: unknown): T {
    const [error, parsed] = guard.safeParse(value);
    if (error || !parsed) {
      throw new GiteaError('REQUEST_VALIDATION_ERROR', {
        reason: Gitea.__describeInvalid(error),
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

  /** The first of `names` that is present and not blank. */
  private static __firstHeader(
    headers: WebhookHeadersLike,
    names: string[],
  ): string | null {
    for (const name of names) {
      const value = Gitea.__header(headers, name);
      if (value) return value;
    }
    return null;
  }

  /**
   * Fetches one page of a list.
   *
   * Some endpoints name the next page in a `Link` header. Labels, comments
   * and webhooks only send `x-total-count`, so there it is worked out from
   * the count. The cursor carries the page size too: a server may cap the one
   * asked for, and the next page has to be counted in the size really used.
   */
  private async __requestPage<B>(
    path: string,
    { cursor, perPage }: PageRequestSchema,
    guard: BaseGuardian<B[]>,
    filters: Record<string, string | undefined> = {},
  ): Promise<{ items: B[]; nextCursor: { nextCursor?: string } }> {
    // Without `page`, some endpoints ignore `limit` and return everything.
    const query: Record<string, string> = { page: '1' };
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) query[key] = value;
    }
    if (perPage !== undefined) query.limit = String(perPage);
    if (cursor !== undefined) {
      const position = Gitea.__position(new URLSearchParams(cursor));
      if (!/^[1-9]\d*$/.test(position.page ?? '')) {
        throw new GiteaError('REQUEST_VALIDATION_ERROR', {
          reason: 'cursor: must be the nextCursor of an earlier page',
        });
      }
      Object.assign(query, position);
    }
    const response = await this.__send({ path, method: 'GET', query }, guard);
    const items = response.body as B[];
    const next = this.__nextPosition(response.headers, query, items.length);
    return {
      items,
      nextCursor: next
        ? { nextCursor: new URLSearchParams(next).toString() }
        : {},
    };
  }

  /** Position of the page after this one, or `undefined` on the last. */
  private __nextPosition(
    headers: Record<string, string> | undefined,
    query: Record<string, string>,
    count: number,
  ): Record<string, string> | undefined {
    const link = headers?.['link'];
    if (link) {
      const next = link.match(/<([^>]*)>\s*;[^,]*\brel="?next"?/)?.[1];
      return next
        ? Gitea.__position(new URL(next, 'https://x').searchParams)
        : undefined;
    }
    const total = Number(headers?.['x-total-count'] ?? 0);
    const page = Number(query.page);
    // More than one page exists, so a first page is full: its length is the
    // size the server used.
    const size = page === 1 ? count : Number(query.limit ?? count);
    if (count === 0 || (page - 1) * size + count >= total) return undefined;
    return { page: String(page + 1), limit: String(size) };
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
   * @throws {GiteaError} `RESPONSE_ERROR` when the body fails validation.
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
        throw new GiteaError('RESPONSE_ERROR', {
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
      return new GiteaError('RATE_LIMITED', {
        status: 429,
        retryAfterSeconds: err.getContextValue('retryAfter'),
        retried: err.getContextValue('retried'),
      }, err);
    }
    if (err instanceof RESTlerTimeoutError) {
      return new GiteaError('TIMEOUT', {
        timeoutSeconds: timeout ?? this._getOption('timeout'),
      }, err);
    }
    // The other RESTler request errors extend this one; only a bare one means
    // there was no response at all.
    if (
      err instanceof RESTlerRequestError &&
      !(err instanceof RESTlerResponseValidationError)
    ) {
      return new GiteaError('NETWORK_ERROR', {}, err);
    }
    return err;
  }

  /**
   * Lets a success through and turns an error status into a
   * {@link GiteaError}. The token is never part of it.
   */
  private __toError(response: RESTlerResponse<unknown>): unknown {
    const { status, headers } = response;
    if (status === null || status < 400) return response.body;

    const [, body] = ErrorSchemaObject.safeParse(response.body);
    const vendorMessage = body
      ? Gitea.__vendorMessage(body.message, body.errors)
      : 'no message';

    if (status === 429) {
      throw new GiteaError('RATE_LIMITED', {
        status,
        vendorMessage,
        retryAfterSeconds: this._parseRetryAfter(headers),
      });
    }

    throw new GiteaError(Gitea.__codeFor(status), {
      status,
      vendorMessage,
      errors: body?.errors ?? undefined,
    });
  }

  /** Gitea's message with the details it adds on some answers. */
  private static __vendorMessage(
    message: string,
    errors?: unknown[] | null,
  ): string {
    const details = (errors ?? []).filter((entry) =>
      typeof entry === 'string' && entry !== ''
    );
    return details.length > 0 ? `${message}: ${details.join('; ')}` : message;
  }

  /** This connect's code for an error status. */
  private static __codeFor(status: number): GiteaErrorCode {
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
      case 423: // locked, or an archived repository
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
   * @throws {GiteaError} `CONFIG_INVALID_TOKEN` or `CONFIG_INVALID_BASE_URL`.
   */
  protected override _processOption<K extends keyof GiteaOptions>(
    key: K,
    value: GiteaOptions[K],
  ): GiteaOptions[K] {
    if (key === 'auth') {
      const auth = value as unknown as GiteaAuth;
      if (
        !auth || auth.type !== 'BEARER' || typeof auth.token !== 'string' ||
        auth.token.trim() === ''
      ) {
        throw new GiteaError('CONFIG_INVALID_TOKEN');
      }
      value = {
        type: 'BEARER',
        token: auth.token.trim(),
        prefix: auth.prefix ?? 'token',
      } as GiteaOptions[K];
    }
    if (key === 'baseURL') {
      if (!this._validateBaseURL(value)) {
        throw new GiteaError('CONFIG_INVALID_BASE_URL');
      }
      const url = new URL(value as string);
      const path = url.pathname.replace(/\/+$/, '');
      url.pathname = path.endsWith('/api/v1') ? path : `${path}/api/v1`;
      value = url.toString() as GiteaOptions[K];
    }
    // deno-lint-ignore no-explicit-any
    return super._processOption(key as any, value);
  }
}
