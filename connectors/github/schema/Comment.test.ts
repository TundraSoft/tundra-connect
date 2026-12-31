import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CommentRefSchemaObject,
  CommentResourceSchemaObject,
  CreateIssueCommentRequestSchemaObject,
} from './Comment.ts';

describe('GitHub.schema.Comment', () => {
  it('accepts a comment', () => {
    asserts.assertEquals(
      CommentResourceSchemaObject.safeParse({
        id: 1,
        body: 'x',
        html_url: 'u',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
      null,
    );
    asserts.assertExists(
      CommentResourceSchemaObject.safeParse({
        id: '1',
        body: 'x',
        html_url: 'u',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
    );
    asserts.assertExists(CommentResourceSchemaObject.safeParse({})[0]);
  });

  it('requires text', () => {
    asserts.assertEquals(
      CreateIssueCommentRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        body: 'x',
      })[0],
      null,
    );
    asserts.assertExists(
      CreateIssueCommentRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        body: '',
      })[0],
    );
  });

  it('identifies a comment', () => {
    asserts.assertEquals(
      CommentRefSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        commentId: 1,
      })[0],
      null,
    );
    asserts.assertExists(
      CommentRefSchemaObject.safeParse({ repo: 'a/b', commentId: 1 })[0],
    );
    asserts.assertExists(
      CommentRefSchemaObject.safeParse({ repo: 'a/b', issueNumber: 1 })[0],
    );
  });
});
