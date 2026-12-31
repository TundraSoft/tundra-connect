import * as asserts from '@asserts';
import { describe, it } from '@test';
import { signHMAC } from '@crypt';
import { envArgs } from '@utils';
import { GitHub, type GitHubOptions } from './GitHub.ts';
import { GitHubError } from './errors/mod.ts';

const TOKEN = 'secret-token-that-must-not-leak';

type Sent = {
  method: string;
  url: URL;
  headers: Record<string, string>;
  body: unknown;
};
type Reply = {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
};

/** A client answered from `replies` in order, and the requests it sent. */
function stub(
  replies: Reply[],
  options: Partial<GitHubOptions> = {},
): { client: GitHub; sent: Sent[] } {
  const sent: Sent[] = [];
  const queue = [...replies];
  const client = new GitHub({
    auth: { type: 'BEARER', token: TOKEN },
    fetch: (input, init) => {
      sent.push({
        method: init?.method ?? 'GET',
        url: new URL(String(input)),
        headers: Object.fromEntries(
          new Headers(init?.headers as HeadersInit).entries(),
        ),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      const reply = queue.shift();
      if (!reply) throw new Error(`unexpected request: ${String(input)}`);
      const { status = 200, body, headers } = reply;
      return Promise.resolve(
        new Response(
          body === undefined
            ? null
            : typeof body === 'string'
            ? body
            : JSON.stringify(body),
          {
            status,
            headers: {
              'content-type': typeof body === 'string'
                ? 'text/plain'
                : 'application/json',
              ...headers,
            },
          },
        ),
      );
    },
    ...options,
  });
  return { client, sent };
}

/** The `GitHubError` that `run` rejects with. */
async function failure(run: () => Promise<unknown>): Promise<GitHubError> {
  const err = await asserts.assertRejects(run, GitHubError);
  asserts.assertEquals(JSON.stringify(err).includes(TOKEN), false);
  asserts.assertEquals(err.message.includes(TOKEN), false);
  return err;
}

const REPO = 'octocat/hello-world';
const ISSUE = {
  id: 1001,
  number: 7,
  title: 'Broken login',
  body: null,
  state: 'open',
  html_url: 'https://github.com/octocat/hello-world/issues/7',
  repository_url: 'https://api.github.com/repos/octocat/hello-world',
  labels: [{ id: 1, name: 'bug', color: 'd73a4a' }, 'legacy'],
  user: { id: 5, login: 'octocat' },
  assignees: [{ id: 6, login: 'hubot' }],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  closed_at: null,
  comments: 3,
};
const COMMENT = {
  id: 55,
  body: 'Looking into it',
  html_url: 'https://github.com/octocat/hello-world/issues/7#issuecomment-55',
  user: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
const REPOSITORY = {
  id: 99,
  full_name: REPO,
  html_url: 'https://github.com/octocat/hello-world',
  description: '',
  private: true,
  has_issues: true,
  default_branch: 'main',
};
const PULL = {
  id: 2002,
  number: 8,
  title: 'Fix login',
  state: 'closed',
  html_url: 'https://github.com/octocat/hello-world/pull/8',
  user: { id: 5, login: 'octocat' },
  labels: [],
  head: { ref: 'fix', sha: 'abc' },
  base: { ref: 'main', sha: 'def' },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  merged_at: '2026-01-02T00:00:00Z',
};
const HOOK = {
  id: 12,
  active: true,
  events: ['issues'],
  config: { url: 'https://x.test/hook', secret: '********' },
};
const next = (query: string) => ({
  link:
    `<https://api.github.com/repositories/1/issues?page=1>; rel="prev", <https://api.github.com/repositories/1/issues?${query}>; rel="next"`,
});

describe('GitHub: requests', () => {
  it('sends the headers GitHub requires', async () => {
    const { client, sent } = stub([{ body: ISSUE }]);
    await client.getIssue({ repo: REPO, issueNumber: 7 });
    asserts.assertEquals(
      sent[0]!.url.href,
      'https://api.github.com/repos/octocat/hello-world/issues/7',
    );
    asserts.assertObjectMatch(sent[0]!.headers, {
      'authorization': `Bearer ${TOKEN}`,
      'accept': 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'tundraconnect-github',
    });
  });

  it('lets the caller override headers, version and server', async () => {
    const { client, sent } = stub([{ body: ISSUE }], {
      baseURL: 'https://ghe.example.com/api/v3',
      apiVersion: '2026-03-10',
      headers: { 'user-agent': 'my-app' },
    });
    asserts.assertEquals(client.apiVersion, '2026-03-10');
    await client.getIssue({ repo: REPO, issueNumber: 7 });
    asserts.assertEquals(
      sent[0]!.url.href,
      'https://ghe.example.com/api/v3/repos/octocat/hello-world/issues/7',
    );
    asserts.assertEquals(sent[0]!.headers['user-agent'], 'my-app');
    asserts.assertEquals(
      sent[0]!.headers['x-github-api-version'],
      '2026-03-10',
    );
  });

  it('refuses a malformed apiVersion', () => {
    const err = asserts.assertThrows(
      () =>
        new GitHub({
          auth: { type: 'BEARER', token: TOKEN },
          apiVersion: 'latest',
        }),
      GitHubError,
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_API_VERSION');
  });
});

describe('GitHub: testConnection', () => {
  it('returns the login', async () => {
    const { client, sent } = stub([{ body: { id: 5, login: 'octocat' } }]);
    asserts.assertEquals(await client.testConnection(), {
      login: 'octocat',
      repository: null,
    });
    asserts.assertEquals(sent[0]!.url.pathname, '/user');
  });

  it('checks a repository too', async () => {
    const { client } = stub([
      { body: REPOSITORY },
      { body: { id: 5, login: 'octocat' } },
    ]);
    const info = await client.testConnection({ repo: REPO });
    asserts.assertEquals(info.repository?.repo, REPO);
  });

  it('accepts an App installation token, which has no user', async () => {
    const { client, sent } = stub([
      { status: 403, body: { message: 'Resource not accessible' } },
      { body: { total_count: 1, repositories: [REPOSITORY] } },
    ]);
    asserts.assertEquals((await client.testConnection()).login, null);
    asserts.assertEquals(sent[1]!.url.pathname, '/installation/repositories');
  });

  it('reports the first refusal when the token is no installation token', async () => {
    const { client } = stub([
      { status: 403, body: { message: 'account suspended' } },
      { status: 403, body: { message: 'must use an installation token' } },
    ]);
    const err = await failure(() => client.testConnection());
    asserts.assertEquals(err.code, 'FORBIDDEN');
    asserts.assertStringIncludes(err.message, 'account suspended');
  });

  it('rejects a bad token', async () => {
    const { client } = stub([
      { status: 401, body: { message: 'Bad credentials' } },
    ]);
    const err = await failure(() => client.testConnection());
    asserts.assertEquals(err.code, 'AUTH_FAILED');
  });
});

describe('GitHub: issues', () => {
  it('creates an issue', async () => {
    const { client, sent } = stub([{ status: 201, body: ISSUE }]);
    const issue = await client.createIssue({
      repo: REPO,
      title: 'Broken login',
      body: 'It 500s',
      labels: ['bug'],
      assignees: ['hubot'],
    });
    asserts.assertEquals(sent[0]!.method, 'POST');
    asserts.assertEquals(
      sent[0]!.url.pathname,
      '/repos/octocat/hello-world/issues',
    );
    asserts.assertEquals(sent[0]!.body, {
      title: 'Broken login',
      body: 'It 500s',
      labels: ['bug'],
      assignees: ['hubot'],
    });
    const { raw, ...rest } = issue;
    asserts.assertEquals(rest, {
      externalId: '1001',
      repo: REPO,
      issueNumber: 7,
      title: 'Broken login',
      body: null,
      state: 'open',
      labels: ['bug', 'legacy'],
      url: 'https://github.com/octocat/hello-world/issues/7',
      author: 'octocat',
      assignees: ['hubot'],
      isPullRequest: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      closedAt: null,
    });
    // Fields the schema doesn't model are still there.
    asserts.assertEquals((raw as Record<string, unknown>).comments, 3);
  });

  it('reports where a transferred issue is now', async () => {
    const { client } = stub([{
      body: {
        ...ISSUE,
        repository_url: 'https://api.github.com/repos/octocat/moved',
      },
    }]);
    const issue = await client.getIssue({ repo: REPO, issueNumber: 7 });
    asserts.assertEquals(issue.repo, 'octocat/moved');
  });

  it('updates only the fields given', async () => {
    const { client, sent } = stub([{ body: { ...ISSUE, state: 'closed' } }]);
    const issue = await client.updateIssue({
      repo: REPO,
      issueNumber: 7,
      state: 'closed',
      stateReason: 'not_planned',
      labels: [],
      milestone: null,
    });
    asserts.assertEquals(sent[0]!.method, 'PATCH');
    asserts.assertEquals(sent[0]!.body, {
      state: 'closed',
      state_reason: 'not_planned',
      labels: [],
      milestone: null,
    });
    asserts.assertEquals(issue.state, 'closed');
  });

  it('lists a page without its pull requests, and follows the cursor', async () => {
    const { client, sent } = stub([
      {
        body: [ISSUE, { ...ISSUE, number: 8, pull_request: { url: 'x' } }],
        headers: next('per_page=2&state=all&after=Y3Vyc29y%3D&page=2'),
      },
      { body: [] },
    ]);
    const page = await client.listIssues({
      repo: REPO,
      state: 'all',
      labels: ['bug', 'p1'],
      since: '2026-01-01T00:00:00Z',
      perPage: 2,
    });
    asserts.assertEquals(Object.fromEntries(sent[0]!.url.searchParams), {
      state: 'all',
      labels: 'bug,p1',
      since: '2026-01-01T00:00:00Z',
      per_page: '2',
    });
    asserts.assertEquals(page.issues.map((i) => i.issueNumber), [7]);
    const last = await client.listIssues({
      repo: REPO,
      cursor: page.nextCursor,
    });
    asserts.assertEquals(Object.fromEntries(sent[1]!.url.searchParams), {
      after: 'Y3Vyc29y=',
      page: '2',
    });
    asserts.assertEquals(last, { issues: [] });
  });

  it('iterates every page, past one that holds only pull requests', async () => {
    const { client } = stub([
      { body: [{ ...ISSUE, pull_request: {} }], headers: next('page=2') },
      { body: [ISSUE], headers: next('page=3') },
      { body: [{ ...ISSUE, number: 9 }] },
    ]);
    const seen: number[] = [];
    for await (const issue of client.listAllIssues({ repo: REPO })) {
      seen.push(issue.issueNumber);
    }
    asserts.assertEquals(seen, [7, 9]);
  });
});

describe('GitHub: comments and labels', () => {
  it('creates, lists, updates and deletes comments', async () => {
    const { client, sent } = stub([
      { status: 201, body: COMMENT },
      { body: [COMMENT] },
      { body: COMMENT },
      { status: 204 },
    ]);
    const ref = { repo: REPO, issueNumber: 7 };
    const comment = await client.createIssueComment({ ...ref, body: 'Hi' });
    asserts.assertEquals([comment.commentId, comment.author], [55, null]);
    await client.listIssueComments(ref);
    await client.updateIssueComment({ ...ref, commentId: 55, body: 'Hi!' });
    await client.deleteIssueComment({ ...ref, commentId: 55 });
    asserts.assertEquals(
      sent.map(({ method, url }) =>
        `${method} ${url.pathname.replace('/repos/octocat/hello-world', '')}`
      ),
      [
        'POST /issues/7/comments',
        'GET /issues/7/comments',
        'PATCH /issues/comments/55',
        'DELETE /issues/comments/55',
      ],
    );
  });

  it('adds and removes issue labels', async () => {
    const { client, sent } = stub([
      { body: [{ name: 'bug' }, { name: 'a/b c' }] },
      { body: [{ name: 'bug' }] },
    ]);
    const ref = { repo: REPO, issueNumber: 7 };
    asserts.assertEquals(
      await client.addIssueLabels({ ...ref, labels: ['a/b c'] }),
      ['bug', 'a/b c'],
    );
    asserts.assertEquals(
      await client.removeIssueLabel({ ...ref, label: 'a/b c' }),
      ['bug'],
    );
    asserts.assertStringIncludes(sent[1]!.url.pathname, '/labels/a%2Fb%20c');
  });

  it('creates and lists labels', async () => {
    const label = { id: 1, name: 'bug', color: 'D73A4A', description: null };
    const { client, sent } = stub([
      { status: 201, body: label },
      { status: 201, body: label },
      { body: [label] },
    ]);
    const created = await client.createLabel({
      repo: REPO,
      name: 'bug',
      color: '#D73A4A',
    });
    asserts.assertEquals(created, {
      name: 'bug',
      color: '#d73a4a',
      description: null,
    });
    asserts.assertEquals(sent[0]!.body, { name: 'bug', color: 'd73a4a' });
    await client.createLabel({ repo: REPO, name: 'bug' });
    asserts.assertEquals(sent[1]!.body, { name: 'bug', color: 'ededed' });
    asserts.assertEquals(
      (await client.listLabels({ repo: REPO })).labels.length,
      1,
    );
  });
});

describe('GitHub: repositories, pull requests and webhooks', () => {
  it('reads and lists repositories', async () => {
    const { client, sent } = stub([
      { body: REPOSITORY },
      { body: [REPOSITORY] },
      { body: { repositories: [REPOSITORY] }, headers: next('page=2') },
    ]);
    const { raw: _raw, ...repository } = await client.getRepository({
      repo: REPO,
    });
    asserts.assertEquals(repository, {
      externalId: '99',
      repo: REPO,
      url: 'https://github.com/octocat/hello-world',
      description: null,
      private: true,
      archived: false,
      issuesEnabled: true,
      defaultBranch: 'main',
    });
    await client.listRepositories();
    const page = await client.listRepositories({ source: 'installation' });
    asserts.assertEquals(page.repositories.length, 1);
    asserts.assertEquals(page.nextCursor, 'page=2');
    asserts.assertEquals(sent.slice(1).map(({ url }) => url.pathname), [
      '/user/repos',
      '/installation/repositories',
    ]);
  });

  it('lists, reads, opens and merges pull requests', async () => {
    const { client, sent } = stub([
      { body: [PULL] },
      { body: { ...PULL, merged_at: null } },
      { status: 201, body: { ...PULL, state: 'open', merged_at: null } },
      { body: { merged: true, sha: 'fff', message: 'ok' } },
    ]);
    const ref = { repo: REPO, pullRequestNumber: 8 };
    const page = await client.listPullRequests({ repo: REPO, state: 'closed' });
    asserts.assertEquals(page.pullRequests[0]!.state, 'merged');
    asserts.assertEquals((await client.getPullRequest(ref)).state, 'closed');
    const opened = await client.createPullRequest({
      repo: REPO,
      title: 'Fix login',
      sourceBranch: 'fix',
      targetBranch: 'main',
      draft: true,
    });
    asserts.assertEquals([opened.state, opened.sourceBranch], ['open', 'fix']);
    asserts.assertEquals(sent[2]!.body, {
      title: 'Fix login',
      draft: true,
      head: 'fix',
      base: 'main',
    });
    asserts.assertEquals(
      await client.mergePullRequest({ ...ref, method: 'squash', sha: 'abc' }),
      { merged: true, sha: 'fff' },
    );
    asserts.assertEquals(sent[3]!.body, { merge_method: 'squash', sha: 'abc' });
  });

  it('registers, lists and deletes webhooks without returning the secret', async () => {
    const { client, sent } = stub([
      { status: 201, body: HOOK },
      { body: [HOOK] },
      { status: 204 },
    ]);
    const hook = await client.createWebhook({
      repo: REPO,
      url: 'https://x.test/hook',
      secret: 's3cret',
    });
    asserts.assertEquals(hook, {
      webhookId: 12,
      url: 'https://x.test/hook',
      active: true,
      events: ['issues'],
    });
    asserts.assertObjectMatch(sent[0]!.body as Record<string, unknown>, {
      events: ['issues'],
      config: { secret: 's3cret', content_type: 'json', insecure_ssl: '0' },
    });
    await client.listWebhooks({ repo: REPO });
    await client.deleteWebhook({ repo: REPO, webhookId: 12 });
    asserts.assertStringIncludes(sent[2]!.url.pathname, '/hooks/12');
  });
});

describe('GitHub: webhook deliveries', () => {
  const { client } = stub([]);
  const secret = 'hook-secret';
  const rawBody = JSON.stringify({
    action: 'closed',
    issue: { ...ISSUE, state: 'closed' },
    repository: { full_name: REPO },
  });
  const headers = (extra: Record<string, string> = {}) => ({
    'X-GitHub-Event': 'issues',
    'X-GitHub-Delivery': 'uuid-1',
    ...extra,
  });

  it("verifies GitHub's published test vector", async () => {
    const vector = {
      rawBody: 'Hello, World!',
      secret: "It's a Secret to Everybody",
      headers: {
        'X-Hub-Signature-256':
          'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
      },
    };
    asserts.assertEquals(await client.verifyWebhook(vector), true);
    asserts.assertEquals(
      await client.verifyWebhook({
        ...vector,
        rawBody: new TextEncoder().encode(vector.rawBody),
        headers: new Headers(vector.headers),
      }),
      true,
    );
    asserts.assertEquals(
      await client.verifyWebhook({ ...vector, rawBody: 'Hello, World?' }),
      false,
    );
    asserts.assertEquals(
      await client.verifyWebhook({ ...vector, secret: 'other' }),
      false,
    );
  });

  it('answers false for a missing or malformed signature', async () => {
    const hex = await signHMAC(rawBody, secret);
    for (
      const value of [undefined, '', hex, `sha1=${hex}`, 'sha256=', 'sha256=zz']
    ) {
      asserts.assertEquals(
        await client.verifyWebhook({
          rawBody,
          secret,
          headers: { 'x-hub-signature-256': value },
        }),
        false,
      );
    }
  });

  it('throws for a blank secret instead of answering', async () => {
    const err = await failure(() =>
      client.verifyWebhook({ rawBody, secret: '', headers: {} })
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_WEBHOOK_SECRET');
  });

  it('reads an issue change', () => {
    const expected = {
      repo: REPO,
      issueNumber: 7,
      state: 'closed' as const,
      labels: ['bug', 'legacy'],
      action: 'closed',
      externalId: '1001',
      title: 'Broken login',
      url: 'https://github.com/octocat/hello-world/issues/7',
      deliveryId: 'uuid-1',
    };
    asserts.assertEquals(
      client.parseWebhook({ rawBody, headers: headers() }),
      expected,
    );
    asserts.assertEquals(
      client.parseWebhook({
        rawBody: new TextEncoder().encode(rawBody),
        headers: new Headers(headers()),
      }),
      expected,
    );
  });

  it('reads a form-encoded delivery', () => {
    const event = client.parseWebhook({
      rawBody: new URLSearchParams({ payload: rawBody }).toString(),
      headers: headers({ 'content-type': 'application/x-www-form-urlencoded' }),
    });
    asserts.assertEquals(event?.issueNumber, 7);
  });

  it('answers null for other events', () => {
    for (const name of ['ping', 'push', 'issue_comment', 'pull_request']) {
      asserts.assertEquals(
        client.parseWebhook({ rawBody, headers: { 'x-github-event': name } }),
        null,
      );
    }
    asserts.assertEquals(client.parseWebhook({ rawBody, headers: {} }), null);
  });

  it('throws for an issues delivery it cannot read', () => {
    for (const body of ['not json', '{}', 'null']) {
      const err = asserts.assertThrows(
        () => client.parseWebhook({ rawBody: body, headers: headers() }),
        GitHubError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_MALFORMED_BODY');
    }
  });
});

describe('GitHub: rate limits', () => {
  const ref = { repo: REPO, issueNumber: 7 };

  it('reads a 403 with nothing remaining as the hourly limit', async () => {
    const reset = Math.floor(Date.now() / 1000) + 600;
    const { client } = stub([{
      status: 403,
      body: { message: 'API rate limit exceeded' },
      headers: {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(reset),
      },
    }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertAlmostEquals(
      err.getContextValue('retryAfterSeconds') as number,
      600,
      5,
    );
  });

  it('waits a minute for a secondary limit without a hint', async () => {
    const { client } = stub([{
      status: 403,
      body: { message: 'You have exceeded a secondary rate limit.' },
      headers: {
        'x-ratelimit-remaining': '4000',
        'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3000),
      },
    }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 60);
  });

  it('spells out field errors on a 422', async () => {
    const { client } = stub([{
      status: 422,
      body: {
        message: 'Validation Failed',
        errors: [
          { resource: 'Issue', field: 'title', code: 'missing_field' },
          'plain',
        ],
      },
    }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertStringIncludes(
      err.message,
      'Validation Failed: title missing_field; plain',
    );
  });
});

describe('GitHub: failures', () => {
  const ref = { repo: REPO, issueNumber: 7 };

  it('maps each error status to a code', async () => {
    for (
      const [status, code] of [
        [400, 'INVALID_REQUEST'],
        [401, 'AUTH_FAILED'],
        [403, 'FORBIDDEN'],
        [404, 'NOT_FOUND'],
        [405, 'NOT_MERGEABLE'],
        [409, 'CONFLICT'],
        [410, 'GONE'],
        [418, 'UNKNOWN_ERROR'],
        [422, 'INVALID_REQUEST'],
        [503, 'SERVICE_UNAVAILABLE'],
      ] as const
    ) {
      const { client } = stub([{
        status,
        body: { message: 'vendor says no' },
      }]);
      const err = await failure(() => client.getIssue(ref));
      asserts.assertEquals(err.code, code);
      asserts.assertEquals(err.status, status);
      asserts.assertEquals(
        err.getContextValue('vendorMessage'),
        'vendor says no',
      );
      asserts.assertEquals(err.transient, status === 503);
    }
  });

  it('survives an error body that is not JSON', async () => {
    const { client } = stub([{
      status: 502,
      body: '<html>bad gateway</html>',
    }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'SERVICE_UNAVAILABLE');
  });

  it('reports a 429 with its wait', async () => {
    const { client } = stub([
      { status: 429, body: 'Retry later', headers: { 'retry-after': '30' } },
    ]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 30);
  });

  it('retries once with maxRetryWait, then gives up', async () => {
    const reply = { status: 429, body: {}, headers: { 'retry-after': '1' } };
    const { client, sent } = stub([reply, reply], { maxRetryWait: 60 });
    client['_sleep'] = () => Promise.resolve();
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retried'), true);
    asserts.assertEquals(sent.length, 2);
  });

  it('does not wait longer than maxRetryWait', async () => {
    const { client, sent } = stub([
      { status: 429, body: {}, headers: { 'retry-after': '120' } },
    ], { maxRetryWait: 5 });
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retried'), false);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 120);
    asserts.assertEquals(sent.length, 1);
  });

  it('reports a connection failure as NETWORK_ERROR', async () => {
    const { client } = stub([], {
      fetch: () => Promise.reject(new TypeError('connection reset')),
    });
    const err = await failure(() =>
      client.deleteIssueComment({ ...ref, commentId: 1 })
    );
    asserts.assertEquals(err.code, 'NETWORK_ERROR');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.status, undefined);
  });

  it('reports a missed deadline as TIMEOUT', async () => {
    const { client } = stub([], {
      timeout: 1,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal as AbortSignal;
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    });
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'TIMEOUT');
    asserts.assertEquals(err.getContextValue('timeoutSeconds'), 1);
  });

  it('refuses a success body of the wrong shape', async () => {
    const { client } = stub([{ body: { id: 'x' } }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertEquals(err.code, 'RESPONSE_ERROR');
  });
});

describe('GitHub: arguments', () => {
  it('refuses bad arguments without sending anything', async () => {
    const { client, sent } = stub([]);
    const bad: [string, () => Promise<unknown>][] = [
      ['repo', () => client.getIssue({ repo: 'no-slash', issueNumber: 1 })],
      ['repo', () => client.getIssue({ repo: '../secrets', issueNumber: 1 })],
      ['repo', () => client.getIssue({ repo: 'a/..', issueNumber: 1 })],
      ['repo', () => client.getIssue({ repo: 'a/b?x=1', issueNumber: 1 })],
      ['issueNumber', () => client.getIssue({ repo: REPO, issueNumber: 0 })],
      ['issueNumber', () => client.getIssue({ repo: REPO, issueNumber: 1.5 })],
      [
        'issueNumber',
        () => client.getIssue({ repo: REPO, issueNumber: '1/../2' as never }),
      ],
      ['title', () => client.createIssue({ repo: REPO, title: '  ' })],
      [
        'state',
        () =>
          client.updateIssue({
            repo: REPO,
            issueNumber: 1,
            state: 'opened' as never,
          }),
      ],
      [
        'at least one',
        () => client.updateIssue({ repo: REPO, issueNumber: 1 }),
      ],
      [
        'at least one',
        () => client.addIssueLabels({ repo: REPO, issueNumber: 1, labels: [] }),
      ],
      ['perPage', () => client.listIssues({ repo: REPO, perPage: 101 })],
      ['cursor', () => client.listIssues({ repo: REPO, cursor: 'state=all' })],
      [
        'color',
        () => client.createLabel({ repo: REPO, name: 'x', color: 'red' }),
      ],
      [
        'secret',
        () =>
          client.createWebhook({
            repo: REPO,
            url: 'https://x.test',
            secret: '',
          }),
      ],
      [
        'url',
        () =>
          client.createWebhook({
            repo: REPO,
            url: 'ftp://x.test',
            secret: 's',
          }),
      ],
    ];
    for (const [field, run] of bad) {
      const err = await failure(run);
      asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR', field);
      asserts.assertStringIncludes(err.message, field);
    }
    asserts.assertEquals(sent.length, 0);
  });

  it('refuses a missing or blank token', () => {
    for (
      const auth of [undefined, { type: 'BEARER', token: ' ' }, {
        type: 'BASIC',
        username: 'a',
        password: 'b',
      }]
    ) {
      const err = asserts.assertThrows(
        () => new GitHub({ auth: auth as never }),
        GitHubError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
    }
    const err = asserts.assertThrows(
      () => new GitHub({} as never),
      GitHubError,
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
  });
});

/** Runs one issue through its whole life on a real repository. */
async function issueLifecycle(client: GitHub, repo: string): Promise<void> {
  const label = 'tundra-connect-live-test';
  const created = await client.createIssue({
    repo,
    title: 'tundra-connect live test',
    body: 'Created by an automated test. Safe to ignore.',
    labels: [label],
  });
  const ref = { repo, issueNumber: created.issueNumber };
  try {
    asserts.assertEquals(created.labels, [label]);
    const comment = await client.createIssueComment({ ...ref, body: 'one' });
    await client.updateIssueComment({
      ...ref,
      commentId: comment.commentId,
      body: 'two',
    });
    const { comments } = await client.listIssueComments(ref);
    asserts.assertEquals(comments.map(({ body }) => body), ['two']);
    await client.deleteIssueComment({ ...ref, commentId: comment.commentId });
    asserts.assertEquals(await client.removeIssueLabel({ ...ref, label }), []);
    asserts.assertEquals(
      await client.addIssueLabels({ ...ref, labels: [label] }),
      [label],
    );
  } finally {
    await client.updateIssue({ ...ref, state: 'closed', labels: [] });
  }
  const closed = await client.getIssue(ref);
  asserts.assertEquals([closed.state, closed.labels], ['closed', []]);
}

const env = envArgs();
const credentials = {
  token: env.get('CONNECTOR_GITHUB_TOKEN'),
  repo: env.get('CONNECTOR_GITHUB_TEST_REPO'),
};
const liveTestsEnabled = Object.values(credentials).every((v) => !!v);
const liveClient = () =>
  new GitHub({ auth: { type: 'BEARER', token: credentials.token! } });

describe({
  name: 'GitHub — live',
  ignore: !liveTestsEnabled,
  bun: false,
  node: false,
  fn: () => {
    it('connects and lists issues', async () => {
      const client = liveClient();
      const repo = credentials.repo!;
      const info = await client.testConnection({ repo });
      asserts.assertEquals(info.repository?.repo, repo);
      const page = await client.listIssues({ repo, state: 'all', perPage: 5 });
      asserts.assertEquals(Array.isArray(page.issues), true);
    });
  },
});

// GitHub's REST API cannot delete an issue, so this leaves a closed one behind
// in the test repository.
describe({
  name: 'GitHub — live, writes',
  ignore: !liveTestsEnabled || !env.get('LIVE_TEST_ALLOW_VISIBLE_EFFECTS'),
  bun: false,
  node: false,
  fn: () => {
    it('creates, labels, comments on and closes an issue', async () => {
      await issueLifecycle(liveClient(), credentials.repo!);
    });
  },
});
