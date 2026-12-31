import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateIssueRequestSchemaObject,
  IssueResourceSchemaObject,
  ListIssuesRequestSchemaObject,
  UpdateIssueRequestSchemaObject,
} from './Issue.ts';

describe('GitHub.schema.Issue', () => {
  it('accepts an issue with fields it does not know', () => {
    asserts.assertEquals(
      IssueResourceSchemaObject.safeParse({
        id: 1,
        number: 7,
        title: 'x',
        state: 'open',
        labels: [{ id: 1, name: 'bug' }],
        html_url: 'u',
        repository_url: 'https://api.github.com/repos/a/b',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        extra: 1,
      })[0],
      null,
    );
    asserts.assertExists(
      IssueResourceSchemaObject.safeParse({
        id: 1,
        number: 7,
        title: 'x',
        state: 'opened',
        labels: [{ id: 1, name: 'bug' }],
        html_url: 'u',
        repository_url: 'https://api.github.com/repos/a/b',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
    );
    asserts.assertExists(
      IssueResourceSchemaObject.safeParse({
        id: '1',
        number: 7,
        title: 'x',
        state: 'open',
        labels: [{ id: 1, name: 'bug' }],
        html_url: 'u',
        repository_url: 'https://api.github.com/repos/a/b',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      })[0],
    );
    asserts.assertExists(IssueResourceSchemaObject.safeParse({})[0]);
  });

  it('requires a repository and title to create', () => {
    asserts.assertEquals(
      CreateIssueRequestSchemaObject.safeParse({
        repo: 'a/b',
        title: 'x',
        labels: ['bug'],
      })[0],
      null,
    );
    asserts.assertExists(
      CreateIssueRequestSchemaObject.safeParse({ repo: 'a/b' })[0],
    );
    asserts.assertExists(
      CreateIssueRequestSchemaObject.safeParse({ repo: 'a/b', title: '' })[0],
    );
    asserts.assertExists(
      CreateIssueRequestSchemaObject.safeParse({ title: 'x' })[0],
    );
  });

  it('requires a change to update', () => {
    asserts.assertEquals(
      UpdateIssueRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        state: 'closed',
      })[0],
      null,
    );
    asserts.assertEquals(
      UpdateIssueRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        labels: [],
      })[0],
      null,
    );
    asserts.assertExists(
      UpdateIssueRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
      })[0],
    );
    asserts.assertExists(
      UpdateIssueRequestSchemaObject.safeParse({
        repo: 'a/b',
        issueNumber: 1,
        state: 'done',
      })[0],
    );
  });

  it('checks the list filters', () => {
    asserts.assertEquals(
      ListIssuesRequestSchemaObject.safeParse({
        repo: 'a/b',
        state: 'all',
        perPage: 100,
      })[0],
      null,
    );
    asserts.assertExists(
      ListIssuesRequestSchemaObject.safeParse({
        repo: 'a/b',
        state: 'merged',
      })[0],
    );
    asserts.assertExists(
      ListIssuesRequestSchemaObject.safeParse({ repo: 'a/b', perPage: 0 })[0],
    );
  });
});
