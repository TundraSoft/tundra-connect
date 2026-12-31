import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  ListRepositoriesRequestSchemaObject,
  RepositoryResourceSchemaObject,
} from './Repository.ts';

describe('GitHub.schema.Repository', () => {
  it('accepts a repository', () => {
    asserts.assertEquals(
      RepositoryResourceSchemaObject.safeParse({
        id: 1,
        full_name: 'a/b',
        html_url: 'u',
        private: true,
      })[0],
      null,
    );
    asserts.assertExists(
      RepositoryResourceSchemaObject.safeParse({ id: 1 })[0],
    );
    asserts.assertExists(
      RepositoryResourceSchemaObject.safeParse({
        id: '1',
        full_name: 'a/b',
        html_url: 'u',
        private: true,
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
