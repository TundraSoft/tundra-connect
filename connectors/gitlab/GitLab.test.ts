import * as asserts from '@asserts';
import { describe, it } from '@test';
import { signHMAC } from '@crypt';
import { envArgs } from '@utils';
import { GitLab, type GitLabOptions } from './GitLab.ts';
import { GitLabError } from './errors/mod.ts';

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
  options: Partial<GitLabOptions> = {},
): { client: GitLab; sent: Sent[] } {
  const sent: Sent[] = [];
  const queue = [...replies];
  const client = new GitLab({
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

/** The `GitLabError` that `run` rejects with. */
async function failure(run: () => Promise<unknown>): Promise<GitLabError> {
  const err = await asserts.assertRejects(run, GitLabError);
  asserts.assertEquals(JSON.stringify(err).includes(TOKEN), false);
  asserts.assertEquals(err.message.includes(TOKEN), false);
  return err;
}

const REPO = 'acme/web/site';
const ISSUE = {
  id: 1001,
  iid: 7,
  title: 'Broken login',
  description: 'It 500s',
  state: 'opened',
  web_url: 'https://gitlab.com/acme/web/site/-/work_items/7',
  references: { short: '#7', full: 'acme/web/site#7' },
  labels: ['bug'],
  author: { id: 5, username: 'ada' },
  assignees: [{ id: 6, username: 'grace' }],
  confidential: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  closed_at: null,
  weight: 3,
};
const NOTE = {
  id: 55,
  body: 'Looking into it',
  author: { id: 5, username: 'ada' },
  system: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
const PROJECT = {
  id: 99,
  path_with_namespace: REPO,
  web_url: 'https://gitlab.com/acme/web/site',
  description: null,
  visibility: 'internal',
  archived: false,
  issues_access_level: 'disabled',
  default_branch: 'main',
};
const MERGE = {
  id: 2002,
  iid: 8,
  title: 'Fix login',
  description: null,
  state: 'merged',
  draft: false,
  web_url: 'https://gitlab.com/acme/web/site/-/merge_requests/8',
  references: { full: 'acme/web/site!8' },
  author: { id: 5, username: 'ada' },
  labels: [],
  source_branch: 'fix',
  target_branch: 'main',
  sha: 'abc',
  merge_commit_sha: 'fff',
  squash_commit_sha: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  merged_at: '2026-01-02T00:00:00Z',
};
const HOOK = {
  id: 12,
  url: 'https://x.test/hook',
  alert_status: 'executable',
  push_events: false,
  issues_events: true,
  note_events: true,
};
const PROJECT_PATH = '/api/v4/projects/acme%2Fweb%2Fsite';
const steps = (sent: Sent[]) =>
  sent.map(({ method, url }) =>
    `${method} ${url.pathname.replace(PROJECT_PATH, '')}`
  );

describe('GitLab: requests', () => {
  it('sends the project path as one encoded segment', async () => {
    const { client, sent } = stub([{ body: ISSUE }, { body: ISSUE }]);
    await client.getIssue({ repo: REPO, issueNumber: 7 });
    asserts.assertEquals(
      sent[0]!.url.href,
      'https://gitlab.com/api/v4/projects/acme%2Fweb%2Fsite/issues/7',
    );
    asserts.assertEquals(sent[0]!.headers['authorization'], `Bearer ${TOKEN}`);
    await client.getIssue({ repo: '278964', issueNumber: 7 });
    asserts.assertEquals(
      sent[1]!.url.pathname,
      '/api/v4/projects/278964/issues/7',
    );
  });

  it('adds /api/v4 to a self-managed address once', async () => {
    for (
      const [baseURL, prefix] of [
        ['https://gitlab.example.com', ''],
        ['https://gitlab.example.com/api/v4/', ''],
        ['https://example.com/gitlab/', '/gitlab'],
      ] as const
    ) {
      const { client, sent } = stub([{ body: ISSUE }], { baseURL });
      await client.getIssue({ repo: '1', issueNumber: 7 });
      asserts.assertEquals(
        sent[0]!.url.pathname,
        `${prefix}/api/v4/projects/1/issues/7`,
      );
    }
  });

  it('refuses a malformed baseURL', () => {
    const err = asserts.assertThrows(
      () =>
        new GitLab({
          auth: { type: 'BEARER', token: TOKEN },
          baseURL: 'gitlab.example.com',
        }),
      GitLabError,
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_BASE_URL');
  });
});

describe('GitLab: testConnection', () => {
  it('returns the username and the project', async () => {
    const { client } = stub([
      { body: PROJECT },
      { body: { id: 5, username: 'ada' } },
    ]);
    const info = await client.testConnection({ repo: REPO });
    asserts.assertEquals([info.login, info.repository?.repo], ['ada', REPO]);
  });

  it('rejects a bad token', async () => {
    const { client } = stub([
      { status: 401, body: { message: '401 Unauthorized' } },
    ]);
    const err = await failure(() => client.testConnection());
    asserts.assertEquals(err.code, 'AUTH_FAILED');
  });
});

describe('GitLab: issues', () => {
  it('creates an issue', async () => {
    const { client, sent } = stub([
      { body: [{ id: 6, username: 'grace' }] },
      { body: [{ id: 31, iid: 3 }] },
      { status: 201, body: ISSUE },
    ]);
    const issue = await client.createIssue({
      repo: REPO,
      title: 'Broken login',
      body: 'It 500s',
      labels: ['bug', 'p1'],
      assignees: ['grace'],
      milestone: 3,
      confidential: true,
    });
    asserts.assertEquals(steps(sent), [
      'GET /api/v4/users',
      'GET /milestones',
      'POST /issues',
    ]);
    asserts.assertEquals(sent[0]!.url.searchParams.get('username'), 'grace');
    asserts.assertEquals(sent[1]!.url.searchParams.get('iids[]'), '3');
    asserts.assertEquals(sent[2]!.body, {
      title: 'Broken login',
      description: 'It 500s',
      labels: 'bug,p1',
      assignee_ids: [6],
      milestone_id: 31,
      confidential: true,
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
      url: 'https://gitlab.com/acme/web/site/-/work_items/7',
      author: 'ada',
      assignees: ['grace'],
      isPullRequest: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      closedAt: null,
    });
    asserts.assertEquals((raw as Record<string, unknown>).weight, 3);
  });

  it('resolves a numeric id to the project path', async () => {
    const { client } = stub([{ body: ISSUE }]);
    const issue = await client.getIssue({ repo: '99', issueNumber: 7 });
    asserts.assertEquals(issue.repo, REPO);
  });

  it('closes, reopens and clears', async () => {
    const { client, sent } = stub([
      { body: { ...ISSUE, state: 'closed' } },
      { body: ISSUE },
    ]);
    const ref = { repo: REPO, issueNumber: 7 };
    const closed = await client.updateIssue({
      ...ref,
      state: 'closed',
      labels: [],
      assignees: [],
      milestone: null,
    });
    asserts.assertEquals(sent[0]!.method, 'PUT');
    asserts.assertEquals(sent[0]!.body, {
      state_event: 'close',
      labels: '',
      assignee_ids: [],
      milestone_id: 0,
    });
    asserts.assertEquals(closed.state, 'closed');
    await client.updateIssue({ ...ref, state: 'open' });
    asserts.assertEquals(sent[1]!.body, { state_event: 'reopen' });
  });

  it('changes nothing for an unknown assignee or milestone', async () => {
    const ref = { repo: REPO, issueNumber: 7 };
    for (
      const { code, value, ...change } of [
        { assignees: ['nobody'], code: 'USER_NOT_FOUND', value: 'nobody' },
        { milestone: 404, code: 'MILESTONE_NOT_FOUND', value: '404' },
      ]
    ) {
      const { client, sent } = stub([{ body: [] }, { body: [] }]);
      const run = [
        () => client.updateIssue({ ...ref, ...change, title: 'x' }),
        () => client.createIssue({ repo: REPO, ...change, title: 'x' }),
      ];
      for (const attempt of run) {
        const err = await failure(attempt);
        asserts.assertEquals(err.code, code);
        asserts.assertStringIncludes(err.message, value);
      }
      asserts.assertEquals(sent.map(({ method }) => method), ['GET', 'GET']);
    }
  });

  it('takes a milestone id as it is, but not with a number', async () => {
    const { client, sent } = stub([{ status: 201, body: ISSUE }]);
    const issue = { repo: REPO, title: 'x', milestoneId: 31 };
    await client.createIssue(issue);
    asserts.assertEquals(sent[0]!.body, { title: 'x', milestone_id: 31 });
    const err = await failure(() =>
      client.createIssue({ ...issue, milestone: 3 })
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    asserts.assertStringIncludes(err.message, 'not both');
  });

  it('refuses a label name with a comma', async () => {
    const { client, sent } = stub([]);
    const ref = { repo: REPO, issueNumber: 7 };
    for (
      const run of [
        () => client.createIssue({ repo: REPO, title: 'x', labels: ['a,b'] }),
        () => client.updateIssue({ ...ref, labels: ['a,b'] }),
        () => client.addIssueLabels({ ...ref, labels: ['a,b'] }),
        () => client.removeIssueLabel({ ...ref, label: 'a,b' }),
        () => client.createLabel({ repo: REPO, name: 'a,b' }),
      ]
    ) {
      const err = await failure(run);
      asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
      asserts.assertStringIncludes(err.message, 'comma');
    }
    asserts.assertEquals(sent.length, 0);
  });

  it('lists open issues by default and follows the cursor', async () => {
    const { client, sent } = stub([
      {
        body: [ISSUE],
        headers: {
          link:
            '<https://gitlab.com/api/v4/projects/1/issues?page=2&per_page=1&state=opened>; rel="next", <https://gitlab.com/x?page=9>; rel="last"',
        },
      },
      { body: [{ ...ISSUE, iid: 9 }] },
    ]);
    const seen: number[] = [];
    const options = {
      repo: REPO,
      perPage: 1,
      labels: ['bug'],
      since: '2026-01-01T00:00:00Z',
    };
    for await (const issue of client.listAllIssues(options)) {
      seen.push(issue.issueNumber);
    }
    asserts.assertEquals(seen, [7, 9]);
    const query = {
      state: 'opened',
      labels: 'bug',
      updated_after: '2026-01-01T00:00:00Z',
      per_page: '1',
    };
    asserts.assertEquals(
      sent.map(({ url }) => Object.fromEntries(url.searchParams)),
      [query, { ...query, page: '2' }],
    );
  });
});

describe('GitLab: comments and labels', () => {
  const ref = { repo: REPO, issueNumber: 7 };

  it('creates, lists, updates and deletes comments', async () => {
    const { client, sent } = stub([
      { status: 201, body: NOTE },
      { body: [NOTE, { ...NOTE, id: 56, system: true }] },
      { body: NOTE },
      { status: 204 },
    ]);
    const comment = await client.createIssueComment({ ...ref, body: 'Hi' });
    asserts.assertEquals([comment.commentId, comment.url], [55, null]);
    const { comments } = await client.listIssueComments(ref);
    asserts.assertEquals(comments.map((c) => c.commentId), [55]);
    asserts.assertEquals(sent[1]!.url.searchParams.get('sort'), 'asc');
    await client.updateIssueComment({ ...ref, commentId: 55, body: 'Hi!' });
    await client.deleteIssueComment({ ...ref, commentId: 55 });
    asserts.assertEquals(steps(sent), [
      'POST /issues/7/notes',
      'GET /issues/7/notes',
      'PUT /issues/7/notes/55',
      'DELETE /issues/7/notes/55',
    ]);
  });

  it('adds and removes issue labels', async () => {
    const { client, sent } = stub([
      { body: { ...ISSUE, labels: ['bug', 'p1'] } },
      { body: ISSUE },
    ]);
    asserts.assertEquals(
      await client.addIssueLabels({ ...ref, labels: ['p1', 'p2'] }),
      ['bug', 'p1'],
    );
    asserts.assertEquals(
      await client.removeIssueLabel({ ...ref, label: 'p1' }),
      ['bug'],
    );
    asserts.assertEquals(sent.map(({ body }) => body), [
      { add_labels: 'p1,p2' },
      { remove_labels: 'p1' },
    ]);
  });

  it('creates and lists labels', async () => {
    const label = { id: 1, name: 'bug', color: '#D73A4A', description: null };
    const { client, sent } = stub([
      { status: 201, body: label },
      { body: [label] },
    ]);
    asserts.assertEquals(
      await client.createLabel({ repo: REPO, name: 'bug', color: 'd73a4a' }),
      { name: 'bug', color: '#d73a4a', description: null },
    );
    asserts.assertEquals(sent[0]!.body, { name: 'bug', color: '#d73a4a' });
    asserts.assertEquals(
      (await client.listLabels({ repo: REPO })).labels.length,
      1,
    );
  });
});

describe('GitLab: projects, merge requests and webhooks', () => {
  it('reads and lists projects', async () => {
    const { visibility: _v, issues_access_level: _i, ...anonymous } = PROJECT;
    const { client, sent } = stub([{ body: PROJECT }, { body: [anonymous] }]);
    const { raw: _raw, ...repository } = await client.getRepository({
      repo: REPO,
    });
    asserts.assertEquals(repository, {
      externalId: '99',
      repo: REPO,
      url: 'https://gitlab.com/acme/web/site',
      description: null,
      private: true,
      archived: false,
      issuesEnabled: false,
      defaultBranch: 'main',
    });
    const page = await client.listRepositories();
    asserts.assertEquals(page.repositories[0]!.private, false);
    asserts.assertEquals(page.repositories[0]!.issuesEnabled, null);
    asserts.assertEquals(sent[1]!.url.searchParams.get('membership'), 'true');
  });

  it('lists, reads, opens and comments on merge requests', async () => {
    const { client, sent } = stub([
      { body: [MERGE, { ...MERGE, state: 'locked' }] },
      { body: { ...MERGE, state: 'closed' } },
      { status: 201, body: { ...MERGE, state: 'opened', draft: true } },
      { status: 201, body: NOTE },
    ]);
    const ref = { repo: REPO, mergeRequestNumber: 8 };
    const page = await client.listMergeRequests({ repo: REPO, state: 'all' });
    asserts.assertEquals(page.mergeRequests.map((m) => m.state), [
      'merged',
      'open',
    ]);
    asserts.assertEquals(page.mergeRequests[0]!.repo, REPO);
    asserts.assertEquals((await client.getMergeRequest(ref)).state, 'closed');
    await client.createMergeRequest({
      repo: REPO,
      title: 'Fix login',
      body: 'Closes #7',
      sourceBranch: 'fix',
      targetBranch: 'main',
      draft: true,
    });
    asserts.assertEquals(sent[2]!.body, {
      title: 'Draft: Fix login',
      description: 'Closes #7',
      source_branch: 'fix',
      target_branch: 'main',
    });
    await client.createMergeRequestComment({ ...ref, body: 'LGTM' });
    asserts.assertEquals(steps(sent)[3], 'POST /merge_requests/8/notes');
  });

  it('merges, plainly or squashed', async () => {
    const { client, sent } = stub([
      { body: MERGE },
      { body: { ...MERGE, merge_commit_sha: null, squash_commit_sha: 'eee' } },
      { body: MERGE },
    ]);
    const ref = { repo: REPO, mergeRequestNumber: 8, commitMessage: 'M' };
    asserts.assertEquals(await client.mergeMergeRequest(ref), {
      merged: true,
      sha: 'fff',
    });
    asserts.assertEquals(
      await client.mergeMergeRequest({ ...ref, method: 'squash', sha: 'abc' }),
      { merged: true, sha: 'eee' },
    );
    await client.mergeMergeRequest({ ...ref, commitTitle: 'T' });
    asserts.assertEquals(sent.map(({ body }) => body), [
      { squash: false, merge_commit_message: 'M' },
      { squash: true, sha: 'abc', squash_commit_message: 'M' },
      { squash: false, merge_commit_message: 'T\n\nM' },
    ]);
  });

  it('reports a refused merge as NOT_MERGEABLE', async () => {
    for (
      const [status, code] of [
        [405, 'NOT_MERGEABLE'],
        [422, 'NOT_MERGEABLE'],
        [409, 'CONFLICT'],
      ] as const
    ) {
      const { client } = stub([
        { status, body: { message: 'Branch cannot be merged' } },
      ]);
      const err = await failure(() =>
        client.mergeMergeRequest({ repo: REPO, mergeRequestNumber: 8 })
      );
      asserts.assertEquals([err.code, err.status], [code, status]);
      asserts.assertStringIncludes(err.message, 'Branch cannot be merged');
    }
  });

  it('registers a webhook with either kind of secret', async () => {
    const { client, sent } = stub([
      { status: 201, body: HOOK },
      { status: 201, body: HOOK },
    ]);
    const hook = { repo: REPO, url: 'https://x.test/hook' };
    asserts.assertEquals(
      await client.createWebhook({ ...hook, secret: 'plain' }),
      {
        webhookId: 12,
        url: 'https://x.test/hook',
        active: true,
        events: ['issues', 'note'],
      },
    );
    asserts.assertEquals(sent[0]!.body, {
      url: 'https://x.test/hook',
      token: 'plain',
      enable_ssl_verification: true,
      push_events: false,
      issues_events: true,
    });
    await client.createWebhook({
      ...hook,
      secret: 'whsec_c2VjcmV0',
      events: ['push', 'confidential_issues'],
    });
    asserts.assertEquals(sent[1]!.body, {
      url: 'https://x.test/hook',
      signing_token: 'whsec_c2VjcmV0',
      enable_ssl_verification: true,
      push_events: true,
      confidential_issues_events: true,
    });
  });

  it('lists and deletes webhooks, and shows a paused one', async () => {
    const { client, sent } = stub([
      { body: [{ ...HOOK, alert_status: 'temporarily_disabled' }] },
      { status: 204 },
    ]);
    const { webhooks } = await client.listWebhooks({ repo: REPO });
    asserts.assertEquals(webhooks[0]!.active, false);
    await client.deleteWebhook({ repo: REPO, webhookId: 12 });
    asserts.assertEquals(steps(sent)[1], 'DELETE /hooks/12');
  });
});

describe('GitLab: webhook deliveries', () => {
  const { client } = stub([]);
  const payload = {
    object_kind: 'issue',
    event_type: 'issue',
    project: { id: 1, path_with_namespace: REPO },
    object_attributes: {
      id: 1001,
      iid: 7,
      title: 'Broken login',
      url: 'https://gitlab.com/acme/web/site/-/issues/7',
      state: 'closed',
      action: 'close',
    },
    labels: [{ id: 1, title: 'bug' }],
  };
  const rawBody = JSON.stringify(payload);

  it('compares a plain secret token', async () => {
    const check = (token: string | undefined, secret = 'plain-token') =>
      client.verifyWebhook({
        rawBody,
        secret,
        headers: { 'X-Gitlab-Token': token },
      });
    asserts.assertEquals(await check('plain-token'), true);
    for (const token of ['plain-tokem', 'plain', '', undefined]) {
      asserts.assertEquals(await check(token), false);
    }
  });

  // The published example of the Standard Webhooks scheme GitLab signs with.
  const signed = {
    rawBody: '{"test": 2432232314}',
    secret: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',
    nowMs: 1614265330_000,
    headers: {
      'webhook-id': 'msg_p5jXN8AQM9LWM0D4loKWxJek',
      'webhook-timestamp': '1614265330',
      'webhook-signature': 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=',
    } as Record<string, string | undefined>,
  };

  it('verifies a signing token', async () => {
    asserts.assertEquals(await client.verifyWebhook(signed), true);
    asserts.assertEquals(
      await client.verifyWebhook({
        ...signed,
        rawBody: new TextEncoder().encode(signed.rawBody),
        headers: new Headers({
          ...signed.headers as Record<string, string>,
          // While a token is being rotated there is one signature for each.
          'webhook-signature': `v1,AAAA ${signed.headers['webhook-signature']}`,
        }),
      }),
      true,
    );
  });

  it('refuses a changed, stale or unsigned delivery', async () => {
    const headers = signed.headers;
    for (
      const change of [
        { rawBody: '{"test": 1}' },
        { secret: 'whsec_c2VjcmV0' },
        { nowMs: signed.nowMs + 301_000 },
        { nowMs: signed.nowMs - 301_000 },
        { headers: { ...headers, 'webhook-id': 'msg_other' } },
        { headers: { ...headers, 'webhook-id': undefined } },
        { headers: { ...headers, 'webhook-timestamp': 'soon' } },
        { headers: { ...headers, 'webhook-signature': undefined } },
        // The secret itself must not pass as a plain token.
        { headers: { 'x-gitlab-token': signed.secret } },
      ]
    ) {
      asserts.assertEquals(
        await client.verifyWebhook({ ...signed, ...change }),
        false,
      );
    }
    asserts.assertEquals(
      await client.verifyWebhook({
        ...signed,
        nowMs: signed.nowMs + 301_000,
        toleranceSeconds: 600,
      }),
      true,
    );
  });

  it('throws for an unusable secret, without quoting it', async () => {
    for (const secret of ['', ' ', 'whsec_', 'whsec_not*base64']) {
      const err = await failure(() =>
        client.verifyWebhook({ rawBody, secret, headers: {} })
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_WEBHOOK_SECRET');
      asserts.assertEquals(err.message.includes('not*base64'), false);
      asserts.assertEquals(err.cause, undefined);
    }
  });

  it('reads an issue change', () => {
    for (const event of ['Issue Hook', 'Confidential Issue Hook']) {
      asserts.assertEquals(
        client.parseWebhook({
          rawBody,
          headers: { 'X-Gitlab-Event': event, 'webhook-id': 'uuid-1' },
        }),
        {
          repo: REPO,
          issueNumber: 7,
          state: 'closed',
          labels: ['bug'],
          action: 'close',
          externalId: '1001',
          title: 'Broken login',
          url: 'https://gitlab.com/acme/web/site/-/issues/7',
          deliveryId: 'uuid-1',
        },
      );
    }
  });

  it('reads a test delivery, which has no action', () => {
    const { action: _action, ...attributes } = payload.object_attributes;
    const event = client.parseWebhook({
      rawBody: JSON.stringify({ ...payload, object_attributes: attributes }),
      headers: { 'x-gitlab-event': 'Issue Hook', 'idempotency-key': 'key-1' },
    });
    asserts.assertEquals([event?.action, event?.deliveryId], [
      'update',
      'key-1',
    ]);
  });

  it('answers null for other events and work items', () => {
    for (
      const name of ['Push Hook', 'Note Hook', 'Merge Request Hook', undefined]
    ) {
      asserts.assertEquals(
        client.parseWebhook({ rawBody, headers: { 'x-gitlab-event': name } }),
        null,
      );
    }
    asserts.assertEquals(
      client.parseWebhook({
        rawBody: JSON.stringify({ ...payload, object_kind: 'work_item' }),
        headers: { 'x-gitlab-event': 'Issue Hook' },
      }),
      null,
    );
  });

  it('throws for an issue delivery it cannot read', () => {
    for (const body of ['not json', '{}', 'null']) {
      const err = asserts.assertThrows(
        () =>
          client.parseWebhook({
            rawBody: body,
            headers: { 'x-gitlab-event': 'Issue Hook' },
          }),
        GitLabError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_MALFORMED_BODY');
    }
  });
});

describe('GitLab: error details', () => {
  const ref = { repo: REPO, issueNumber: 7 };

  it('reads every shape of error body', async () => {
    for (
      const [body, expected] of [
        [
          { message: { title: ["can't be blank"], base: ['a', 'b'] } },
          "title can't be blank; base a, b",
        ],
        [{ message: ['one', 'two'] }, 'one, two'],
        [
          { error: 'insufficient_scope', error_description: 'needs api' },
          'needs api',
        ],
        [{ error: 'title is missing' }, 'title is missing'],
        [{}, 'no message'],
        ['Retry later', 'Retry later'],
      ] as const
    ) {
      const { client } = stub([{ status: 400, body }]);
      const err = await failure(() => client.getIssue(ref));
      asserts.assertEquals(err.getContextValue('vendorMessage'), expected);
    }
  });

  it('reads RateLimit-Reset as a Unix time', async () => {
    const reset = Math.floor(Date.now() / 1000) + 45;
    const { client } = stub([{
      status: 429,
      body: 'Retry later',
      headers: { 'ratelimit-reset': String(reset) },
    }]);
    const err = await failure(() => client.getIssue(ref));
    asserts.assertAlmostEquals(
      err.getContextValue('retryAfterSeconds') as number,
      45,
      3,
    );
  });
});

describe('GitLab: failures', () => {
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

describe('GitLab: arguments', () => {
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
        () => new GitLab({ auth: auth as never }),
        GitLabError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
    }
    const err = asserts.assertThrows(
      () => new GitLab({} as never),
      GitLabError,
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_TOKEN');
  });
});

/** Runs one issue through its whole life on a real repository. */
async function issueLifecycle(client: GitLab, repo: string): Promise<void> {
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
  token: env.get('CONNECTOR_GITLAB_TOKEN'),
  repo: env.get('CONNECTOR_GITLAB_TEST_REPO'),
};
const liveTestsEnabled = Object.values(credentials).every((v) => !!v);
const liveClient = () =>
  new GitLab({ auth: { type: 'BEARER', token: credentials.token! } });

describe({
  name: 'GitLab — live',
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

// Deleting an issue needs the project owner, so this leaves a closed one behind
// in the test project.
describe({
  name: 'GitLab — live, writes',
  ignore: !liveTestsEnabled || !env.get('LIVE_TEST_ALLOW_VISIBLE_EFFECTS'),
  bun: false,
  node: false,
  fn: () => {
    it('creates, labels, comments on and closes an issue', async () => {
      await issueLifecycle(liveClient(), credentials.repo!);
    });
  },
});
