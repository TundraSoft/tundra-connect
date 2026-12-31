import * as asserts from '@asserts';
import { describe, it } from '@test';
import { signHMAC } from '@crypt';
import { envArgs } from '@utils';
import { Gitea, type GiteaOptions } from './Gitea.ts';
import { GiteaError } from './errors/mod.ts';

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
  options: Partial<GiteaOptions> = {},
): { client: Gitea; sent: Sent[] } {
  const sent: Sent[] = [];
  const queue = [...replies];
  const client = new Gitea({
    baseURL: 'https://git.example.com',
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

/** The `GiteaError` that `run` rejects with. */
async function failure(run: () => Promise<unknown>): Promise<GiteaError> {
  const err = await asserts.assertRejects(run, GiteaError);
  asserts.assertEquals(JSON.stringify(err).includes(TOKEN), false);
  asserts.assertEquals(err.message.includes(TOKEN), false);
  return err;
}

const REPO = 'acme/website';
const ISSUE = {
  id: 1001,
  number: 7,
  title: 'Broken login',
  body: 'It 500s',
  state: 'open',
  html_url: 'https://git.example.com/acme/website/issues/7',
  repository: { id: 1, full_name: REPO },
  labels: [{ id: 1, name: 'bug', color: 'd73a4a' }],
  user: { id: 5, login: 'ada' },
  assignees: null,
  pull_request: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  closed_at: null,
  comments: 3,
};
const COMMENT = {
  id: 55,
  body: 'Looking into it',
  html_url: 'https://git.example.com/acme/website/issues/7#issuecomment-55',
  user: { id: 5, login: 'ada' },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
const REPOSITORY = {
  id: 99,
  full_name: REPO,
  html_url: 'https://git.example.com/acme/website',
  description: '',
  private: false,
  archived: true,
  has_issues: false,
  default_branch: 'main',
};
const PULL = {
  id: 2002,
  number: 8,
  title: 'Fix login',
  state: 'closed',
  html_url: 'https://git.example.com/acme/website/pulls/8',
  user: { id: 5, login: 'ada' },
  labels: [],
  head: { label: 'fix', ref: 'refs/pull/8/head', sha: 'abc' },
  base: { label: 'main', ref: 'main', sha: 'def' },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  merged: true,
  merged_at: '2026-01-02T00:00:00Z',
};
const HOOK = {
  id: 12,
  active: true,
  events: ['issues'],
  config: { url: 'https://x.test/hook', content_type: 'json' },
};
const label = (id: number, name: string) => ({
  id,
  name,
  color: 'EDEDED',
  description: '',
});
const steps = (sent: Sent[]) =>
  sent.map(({ method, url }) =>
    `${method} ${url.pathname.replace('/api/v1', '')}`
  );

describe('Gitea: requests', () => {
  it('adds /api/v1 once and sends the token', async () => {
    for (
      const [baseURL, prefix] of [
        ['https://codeberg.org', ''],
        ['https://codeberg.org/', ''],
        ['https://codeberg.org/api/v1', ''],
        ['https://codeberg.org/api/v1/', ''],
        ['https://example.com/git', '/git'],
      ] as const
    ) {
      const { client, sent } = stub([{ body: ISSUE }], { baseURL });
      await client.getIssue({ repo: REPO, issueNumber: 7 });
      asserts.assertEquals(
        sent[0]!.url.pathname,
        `${prefix}/api/v1/repos/acme/website/issues/7`,
      );
      asserts.assertEquals(sent[0]!.headers['authorization'], `token ${TOKEN}`);
    }
  });

  it('accepts another scheme', async () => {
    const { client, sent } = stub([{ body: ISSUE }], {
      auth: { type: 'BEARER', token: TOKEN, prefix: 'Bearer' },
    });
    await client.getIssue({ repo: REPO, issueNumber: 7 });
    asserts.assertEquals(sent[0]!.headers['authorization'], `Bearer ${TOKEN}`);
  });

  it('refuses a missing or malformed baseURL', () => {
    for (const baseURL of [undefined, '', 'codeberg.org', 'ftp://x.test']) {
      const err = asserts.assertThrows(
        () =>
          new Gitea({
            auth: { type: 'BEARER', token: TOKEN },
            baseURL: baseURL as string,
          }),
        GiteaError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_BASE_URL');
    }
  });
});

describe('Gitea: testConnection', () => {
  it('returns the login and the repository', async () => {
    const { client } = stub([
      { body: REPOSITORY },
      { body: { id: 5, login: 'ada' } },
    ]);
    const info = await client.testConnection({ repo: REPO });
    asserts.assertEquals([info.login, info.repository?.repo], ['ada', REPO]);
  });

  it('accepts a token without the user scope', async () => {
    const { client } = stub([{
      status: 403,
      body: {
        message:
          'token does not have at least one of required scope(s): [read:user]',
      },
    }]);
    asserts.assertEquals(await client.testConnection(), {
      login: null,
      repository: null,
    });
  });

  it('rejects a bad token and a disabled account', async () => {
    for (
      const [status, code] of [[401, 'AUTH_FAILED'], [
        403,
        'FORBIDDEN',
      ]] as const
    ) {
      const { client } = stub([{ status, body: { message: 'refused' } }]);
      const err = await failure(() => client.testConnection());
      asserts.assertEquals(err.code, code);
    }
  });
});

describe('Gitea: issues', () => {
  it('creates an issue, turning label names into ids', async () => {
    const { client, sent } = stub([
      { body: [label(1, 'bug'), label(2, 'other')] },
      { body: [label(3, 'org-wide')] },
      { status: 201, body: ISSUE },
    ]);
    const issue = await client.createIssue({
      repo: REPO,
      title: 'Broken login',
      labels: ['org-wide', 'bug', 'bug'],
    });
    asserts.assertEquals(steps(sent), [
      'GET /repos/acme/website/labels',
      'GET /orgs/acme/labels',
      'POST /repos/acme/website/issues',
    ]);
    asserts.assertEquals(sent[2]!.body, {
      title: 'Broken login',
      labels: [3, 1],
    });
    const { raw, ...rest } = issue;
    asserts.assertEquals(rest, {
      externalId: '1001',
      repo: REPO,
      issueNumber: 7,
      title: 'Broken login',
      body: 'It 500s',
      state: 'open',
      labels: ['bug'],
      url: 'https://git.example.com/acme/website/issues/7',
      author: 'ada',
      assignees: [],
      isPullRequest: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      closedAt: null,
    });
    asserts.assertEquals((raw as Record<string, unknown>).comments, 3);
  });

  it('creates a label that does not exist, under a user owner too', async () => {
    const { client, sent } = stub([
      { body: [] },
      { status: 404, body: { message: 'not an organization' } },
      { status: 201, body: label(9, 'new') },
      { status: 201, body: ISSUE },
    ]);
    await client.createIssue({ repo: REPO, title: 'x', labels: ['new'] });
    asserts.assertEquals(sent[2]!.body, { name: 'new', color: '#ededed' });
    asserts.assertEquals(sent[3]!.body, { title: 'x', labels: [9] });
  });

  it('changes nothing for an unknown label with createMissingLabels off', async () => {
    const { client, sent } = stub([{ body: [] }, { body: [] }], {
      createMissingLabels: false,
    });
    const err = await failure(() =>
      client.createIssue({ repo: REPO, title: 'x', labels: ['typo'] })
    );
    asserts.assertEquals(err.code, 'LABEL_NOT_FOUND');
    asserts.assertStringIncludes(err.message, 'typo');
    asserts.assertEquals(sent.every(({ method }) => method === 'GET'), true);
  });

  it('looks for a label past the first page', async () => {
    const { client, sent } = stub([
      {
        body: [label(1, 'a'), label(2, 'b')],
        headers: { 'x-total-count': '3' },
      },
      { body: [label(3, 'c')], headers: { 'x-total-count': '3' } },
      { status: 201, body: ISSUE },
    ]);
    await client.createIssue({ repo: REPO, title: 'x', labels: ['c'] });
    // The server returned 2 of the 50 asked for, so page 2 is counted in twos.
    asserts.assertEquals(Object.fromEntries(sent[1]!.url.searchParams), {
      page: '2',
      limit: '2',
    });
    asserts.assertEquals(sent[2]!.body, { title: 'x', labels: [3] });
  });

  it('updates fields and labels in two requests', async () => {
    const { client, sent } = stub([
      { body: [label(1, 'bug'), label(2, 'fixed')] },
      { body: { ...ISSUE, state: 'closed' } },
      { body: [label(2, 'fixed')] },
    ]);
    const issue = await client.updateIssue({
      repo: REPO,
      issueNumber: 7,
      state: 'closed',
      labels: ['fixed'],
      milestone: null,
    });
    asserts.assertEquals(steps(sent).slice(1), [
      'PATCH /repos/acme/website/issues/7',
      'PUT /repos/acme/website/issues/7/labels',
    ]);
    asserts.assertEquals(sent[1]!.body, { state: 'closed', milestone: 0 });
    asserts.assertEquals(sent[2]!.body, { labels: [2] });
    asserts.assertEquals([issue.state, issue.labels], ['closed', ['fixed']]);
  });

  it('clears labels alone, then reads the issue back', async () => {
    const { client, sent } = stub([
      { body: [] },
      { body: { ...ISSUE, labels: [] } },
    ]);
    const issue = await client.updateIssue({
      repo: REPO,
      issueNumber: 7,
      labels: [],
    });
    asserts.assertEquals(steps(sent), [
      'PUT /repos/acme/website/issues/7/labels',
      'GET /repos/acme/website/issues/7',
    ]);
    asserts.assertEquals(issue.labels, []);
  });

  it('lists a page and follows the Link header', async () => {
    const { client, sent } = stub([
      {
        body: [ISSUE, { ...ISSUE, number: 8, labels: [] }],
        headers: {
          link:
            '<https://git.example.com/api/v1/repos/acme/website/issues?limit=2&page=2&state=all>; rel="next",<https://git.example.com/x?page=9>; rel="last"',
        },
      },
      { body: [] },
    ]);
    const page = await client.listIssues({
      repo: REPO,
      state: 'all',
      labels: ['bug'],
      perPage: 2,
    });
    asserts.assertEquals(Object.fromEntries(sent[0]!.url.searchParams), {
      page: '1',
      type: 'issues',
      state: 'all',
      labels: 'bug',
      limit: '2',
    });
    // An unlabelled issue means the server ignored the filter: left out.
    asserts.assertEquals(page.issues.map((i) => i.issueNumber), [7]);
    asserts.assertEquals(page.nextCursor, 'page=2&limit=2');
    const last = await client.listIssues({
      repo: REPO,
      cursor: page.nextCursor,
    });
    asserts.assertEquals(last, { issues: [] });
    asserts.assertEquals(sent[1]!.url.searchParams.get('page'), '2');
  });

  it('iterates every page', async () => {
    const headers = { 'x-total-count': '3' };
    const { client } = stub([
      { body: [ISSUE, { ...ISSUE, number: 8 }], headers },
      { body: [{ ...ISSUE, number: 9 }], headers },
    ]);
    const seen: number[] = [];
    for await (const issue of client.listAllIssues({ repo: REPO })) {
      seen.push(issue.issueNumber);
    }
    asserts.assertEquals(seen, [7, 8, 9]);
  });
});

describe('Gitea: comments and labels', () => {
  const ref = { repo: REPO, issueNumber: 7 };

  it('creates, lists, updates and deletes comments', async () => {
    const { client, sent } = stub([
      { status: 201, body: COMMENT },
      { body: [COMMENT] },
      { body: COMMENT },
      { status: 204 },
    ]);
    const comment = await client.createIssueComment({ ...ref, body: 'Hi' });
    asserts.assertEquals([comment.commentId, comment.author], [55, 'ada']);
    await client.listIssueComments(ref);
    await client.updateIssueComment({ ...ref, commentId: 55, body: 'Hi!' });
    await client.deleteIssueComment({ ...ref, commentId: 55 });
    asserts.assertEquals(steps(sent), [
      'POST /repos/acme/website/issues/7/comments',
      'GET /repos/acme/website/issues/7/comments',
      'PATCH /repos/acme/website/issues/comments/55',
      'DELETE /repos/acme/website/issues/comments/55',
    ]);
  });

  it('adds and removes issue labels by id', async () => {
    const both = [label(1, 'bug'), label(2, 'p1')];
    const { client, sent } = stub([
      { body: both },
      { body: both },
      { body: both },
      { status: 204 },
    ]);
    asserts.assertEquals(
      await client.addIssueLabels({ ...ref, labels: ['p1'] }),
      ['bug', 'p1'],
    );
    asserts.assertEquals(sent[1]!.body, { labels: [2] });
    asserts.assertEquals(
      await client.removeIssueLabel({ ...ref, label: 'p1' }),
      ['bug'],
    );
    asserts.assertEquals(
      steps(sent)[3],
      'DELETE /repos/acme/website/issues/7/labels/2',
    );
  });

  it('reports a label the issue does not carry', async () => {
    const { client } = stub([{ body: [] }]);
    const err = await failure(() =>
      client.removeIssueLabel({ ...ref, label: 'p1' })
    );
    asserts.assertEquals(err.code, 'LABEL_NOT_FOUND');
  });

  it('creates and lists labels', async () => {
    const { client, sent } = stub([
      { status: 201, body: label(1, 'bug') },
      { body: [label(1, 'bug')] },
    ]);
    asserts.assertEquals(
      await client.createLabel({ repo: REPO, name: 'bug', color: 'D73A4A' }),
      { name: 'bug', color: '#ededed', description: null },
    );
    asserts.assertEquals(sent[0]!.body, { name: 'bug', color: '#d73a4a' });
    asserts.assertEquals(
      (await client.listLabels({ repo: REPO })).labels.length,
      1,
    );
    // Without a page number Forgejo returns every label at once.
    asserts.assertEquals(sent[1]!.url.searchParams.get('page'), '1');
  });
});

describe('Gitea: repositories, pull requests and webhooks', () => {
  it('reads and lists repositories', async () => {
    const { client } = stub([{ body: REPOSITORY }, { body: [REPOSITORY] }]);
    const { raw: _raw, ...repository } = await client.getRepository({
      repo: REPO,
    });
    asserts.assertEquals(repository, {
      externalId: '99',
      repo: REPO,
      url: 'https://git.example.com/acme/website',
      description: null,
      private: false,
      archived: true,
      issuesEnabled: false,
      defaultBranch: 'main',
    });
    asserts.assertEquals(
      (await client.listRepositories()).repositories.length,
      1,
    );
  });

  it('lists, reads, opens and merges pull requests', async () => {
    const { client, sent } = stub([
      { body: [PULL] },
      { body: { ...PULL, merged: false, merged_at: null } },
      {
        status: 201,
        body: { ...PULL, state: 'open', merged: false, merged_at: null },
      },
      { status: 200 },
    ]);
    const ref = { repo: REPO, pullRequestNumber: 8 };
    const page = await client.listPullRequests({ repo: REPO, state: 'closed' });
    asserts.assertEquals(page.pullRequests[0]!.state, 'merged');
    // `ref` points at refs/pull/8/head once the branch is deleted.
    asserts.assertEquals(page.pullRequests[0]!.sourceBranch, 'fix');
    asserts.assertEquals((await client.getPullRequest(ref)).state, 'closed');
    await client.createPullRequest({
      repo: REPO,
      title: 'Fix login',
      sourceBranch: 'fix',
      targetBranch: 'main',
      draft: true,
    });
    asserts.assertEquals(sent[2]!.body, {
      title: 'WIP: Fix login',
      head: 'fix',
      base: 'main',
    });
    asserts.assertEquals(
      await client.mergePullRequest({
        ...ref,
        method: 'squash',
        sha: 'abc',
        commitTitle: 'T',
      }),
      { merged: true, sha: null },
    );
    asserts.assertEquals(sent[3]!.body, {
      Do: 'squash',
      MergeTitleField: 'T',
      head_commit_id: 'abc',
    });
  });

  it('registers, lists and deletes webhooks', async () => {
    const { client, sent } = stub([
      { status: 201, body: HOOK },
      { body: [HOOK] },
      { status: 204 },
    ]);
    asserts.assertEquals(
      await client.createWebhook({
        repo: REPO,
        url: 'https://x.test/hook',
        secret: 's3cret',
      }),
      {
        webhookId: 12,
        url: 'https://x.test/hook',
        active: true,
        events: ['issues'],
      },
    );
    asserts.assertEquals(sent[0]!.body, {
      type: 'gitea',
      active: true,
      events: ['issues'],
      config: {
        url: 'https://x.test/hook',
        secret: 's3cret',
        content_type: 'json',
      },
    });
    await client.listWebhooks({ repo: REPO });
    await client.deleteWebhook({ repo: REPO, webhookId: 12 });
    asserts.assertEquals(
      steps(sent)[2],
      'DELETE /repos/acme/website/hooks/12',
    );
  });
});

describe('Gitea: webhook deliveries', () => {
  const { client } = stub([]);
  const secret = 'hook-secret';
  const rawBody = JSON.stringify({
    action: 'label_updated',
    number: 7,
    issue: ISSUE,
    repository: { id: 1, full_name: REPO },
  });

  it('verifies the signature of Gitea, Forgejo and Gogs headers', async () => {
    const hex = await signHMAC(rawBody, secret);
    for (
      const headers of [
        { 'X-Gitea-Signature': hex },
        { 'X-Forgejo-Signature': hex },
        { 'X-Gogs-Signature': hex },
        { 'X-Hub-Signature-256': `sha256=${hex}` },
        new Headers({ 'X-Gitea-Signature': hex }),
      ]
    ) {
      asserts.assertEquals(
        await client.verifyWebhook({ rawBody, headers, secret }),
        true,
      );
      asserts.assertEquals(
        await client.verifyWebhook({ rawBody: `${rawBody} `, headers, secret }),
        false,
      );
      asserts.assertEquals(
        await client.verifyWebhook({ rawBody, headers, secret: 'other' }),
        false,
      );
    }
  });

  it('answers false for a missing or malformed signature', async () => {
    for (const value of [undefined, '', 'zz', 'sha256=']) {
      asserts.assertEquals(
        await client.verifyWebhook({
          rawBody,
          secret,
          headers: { 'x-gitea-signature': value },
        }),
        false,
      );
    }
  });

  it('throws for a blank secret instead of answering', async () => {
    const err = await failure(() =>
      client.verifyWebhook({ rawBody, secret: ' ', headers: {} })
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_WEBHOOK_SECRET');
  });

  it('reads an issue change', () => {
    for (const vendor of ['Gitea', 'Forgejo', 'Gogs']) {
      asserts.assertEquals(
        client.parseWebhook({
          rawBody,
          headers: {
            [`X-${vendor}-Event`]: 'issues',
            [`X-${vendor}-Delivery`]: 'uuid-1',
          },
        }),
        {
          repo: REPO,
          issueNumber: 7,
          state: 'open',
          labels: ['bug'],
          action: 'label_updated',
          externalId: '1001',
          title: 'Broken login',
          url: 'https://git.example.com/acme/website/issues/7',
          deliveryId: 'uuid-1',
        },
      );
    }
  });

  it('reads a form-encoded delivery', () => {
    const event = client.parseWebhook({
      rawBody: new URLSearchParams({ payload: rawBody }).toString(),
      headers: {
        'x-gitea-event': 'issues',
        'content-type': 'application/x-www-form-urlencoded',
      },
    });
    asserts.assertEquals(event?.issueNumber, 7);
  });

  it('answers null for other events', () => {
    for (const name of ['push', 'issue_comment', 'pull_request', undefined]) {
      asserts.assertEquals(
        client.parseWebhook({ rawBody, headers: { 'x-gitea-event': name } }),
        null,
      );
    }
  });

  it('throws for an issues delivery it cannot read', () => {
    for (const body of ['not json', '{}', 'null']) {
      const err = asserts.assertThrows(
        () =>
          client.parseWebhook({
            rawBody: body,
            headers: { 'x-gitea-event': 'issues' },
          }),
        GiteaError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_MALFORMED_BODY');
    }
  });
});

describe('Gitea: failures', () => {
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

describe('Gitea: arguments', () => {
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
        () =>
          new Gitea({
            baseURL: 'https://git.example.com',
            auth: auth as never,
          }),
        GiteaError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
    }
    const err = asserts.assertThrows(() =>
      new Gitea({
        baseURL: 'https://git.example.com',
      } as never), GiteaError);
    asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
  });
});

/** Runs one issue through its whole life on a real repository. */
async function issueLifecycle(client: Gitea, repo: string): Promise<void> {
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
  baseURL: env.get('CONNECTOR_GITEA_BASE_URL'),
  token: env.get('CONNECTOR_GITEA_TOKEN'),
  repo: env.get('CONNECTOR_GITEA_TEST_REPO'),
};
const liveTestsEnabled = Object.values(credentials).every((v) => !!v);
const liveClient = () =>
  new Gitea({
    baseURL: credentials.baseURL!,
    auth: { type: 'BEARER', token: credentials.token! },
  });

describe({
  name: 'Gitea — live',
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

// Deleting an issue needs a repository admin, so this leaves a closed one behind
// in the test repository.
describe({
  name: 'Gitea — live, writes',
  ignore: !liveTestsEnabled || !env.get('LIVE_TEST_ALLOW_VISIBLE_EFFECTS'),
  bun: false,
  node: false,
  fn: () => {
    it('creates, labels, comments on and closes an issue', async () => {
      await issueLifecycle(liveClient(), credentials.repo!);
    });
  },
});
