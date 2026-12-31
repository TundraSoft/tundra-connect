import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  ListRepositoriesRequestSchemaObject,
  RepositoryResourceSchemaObject,
} from './Repository.ts';

describe('GitLab.schema.Repository', () => {
  it('accepts a repository', () => {
    asserts.assertEquals(
      RepositoryResourceSchemaObject.safeParse({
        id: 1,
        path_with_namespace: 'a/b',
        web_url: 'u',
        visibility: 'private',
      })[0],
      null,
    );
    asserts.assertExists(
      RepositoryResourceSchemaObject.safeParse({ id: 1 })[0],
    );
    asserts.assertExists(
      RepositoryResourceSchemaObject.safeParse({
        id: '1',
        path_with_namespace: 'a/b',
        web_url: 'u',
        visibility: 'private',
      })[0],
    );
  });

  it('checks the paging arguments', () => {
    asserts.assertEquals(
      ListRepositoriesRequestSchemaObject.safeParse({})[0],
      null,
    );
    asserts.assertEquals(
      ListRepositoriesRequestSchemaObject.safeParse({ perPage: 10 })[0],
      null,
    );
    asserts.assertExists(
      ListRepositoriesRequestSchemaObject.safeParse({ perPage: 1000 })[0],
    );
  });
});
