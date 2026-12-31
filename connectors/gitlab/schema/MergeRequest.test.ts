import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateMergeRequestRequestSchemaObject,
  MergeMergeRequestRequestSchemaObject,
  MergeRequestResourceSchemaObject,
} from './MergeRequest.ts';

describe('GitLab.schema.MergeRequest', () => {
  it('accepts the vendor object', () => {
    asserts.assertEquals(
      MergeRequestResourceSchemaObject.safeParse({
        id: 1,
        iid: 8,
        title: 'x',
        state: 'merged',
        web_url: 'u',
        source_branch: 's',
        target_branch: 't',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
      null,
    );
    asserts.assertExists(MergeRequestResourceSchemaObject.safeParse({})[0]);
    asserts.assertExists(
      MergeRequestResourceSchemaObject.safeParse({
        id: '1',
        iid: 8,
        title: 'x',
        state: 'merged',
        web_url: 'u',
        source_branch: 's',
        target_branch: 't',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
    );
  });

  it('requires both branches', () => {
    asserts.assertEquals(
      CreateMergeRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        title: 'x',
        sourceBranch: 's',
        targetBranch: 't',
      })[0],
      null,
    );
    asserts.assertExists(
      CreateMergeRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        title: 'x',
        sourceBranch: 's',
      })[0],
    );
  });

  it('checks the merge method', () => {
    asserts.assertEquals(
      MergeMergeRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        mergeRequestNumber: 8,
        method: 'squash',
      })[0],
      null,
    );
    asserts.assertExists(
      MergeMergeRequestRequestSchemaObject.safeParse({
        repo: 'a/b',
        mergeRequestNumber: 8,
        method: 'octopus',
      })[0],
    );
  });
});
