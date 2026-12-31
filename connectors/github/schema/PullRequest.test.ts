import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreatePullRequestRequestSchemaObject,
  MergePullRequestRequestSchemaObject,
  PullRequestResourceSchemaObject,
} from './PullRequest.ts';

describe('GitHub.schema.PullRequest', () => {
  it('accepts the vendor object', () => {
    asserts.assertEquals(
      PullRequestResourceSchemaObject.safeParse({
        id: 1,
        number: 8,
        title: 'x',
        state: 'open',
        html_url: 'u',
        head: { ref: 's', sha: 'a' },
        base: { ref: 't', sha: 'b' },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
      null,
    );
    asserts.assertExists(PullRequestResourceSchemaObject.safeParse({})[0]);
    asserts.assertExists(
      PullRequestResourceSchemaObject.safeParse({
        id: '1',
        number: 8,
        title: 'x',
        state: 'open',
        html_url: 'u',
        head: { ref: 's', sha: 'a' },
        base: { ref: 't', sha: 'b' },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
    );
  });

  it('requires both branches', () => {
    asserts.assertEquals(
      CreatePullRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        title: 'x',
        sourceBranch: 's',
        targetBranch: 't',
      })[0],
      null,
    );
    asserts.assertExists(
      CreatePullRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        title: 'x',
        sourceBranch: 's',
      })[0],
    );
  });

  it('checks the merge method', () => {
    asserts.assertEquals(
      MergePullRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        pullRequestNumber: 8,
        method: 'squash',
      })[0],
      null,
    );
    asserts.assertExists(
      MergePullRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        pullRequestNumber: 8,
        method: 'octopus',
      })[0],
    );
  });
});
