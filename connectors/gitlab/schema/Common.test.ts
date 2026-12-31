import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  LabelNamesSchemaObject,
  NumberSchemaObject,
  RepoSchemaObject,
  UserSchemaObject,
} from './Common.ts';

describe('GitLab.schema.Common', () => {
  it('accepts repositories and refuses anything that could change the path', () => {
    asserts.assertEquals(RepoSchemaObject.safeParse('acme/website')[0], null);
    asserts.assertEquals(RepoSchemaObject.safeParse('a.b/c_d-e')[0], null);
    asserts.assertEquals(RepoSchemaObject.safeParse('acme/web/site')[0], null);
    asserts.assertEquals(RepoSchemaObject.safeParse('278964')[0], null);
    asserts.assertExists(RepoSchemaObject.safeParse('acme')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('acme/')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('/x')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('../x')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('x/..')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('a/b?c')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('a/b#c')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('a/%2e%2e')[0]);
    asserts.assertExists(RepoSchemaObject.safeParse('')[0]);
  });

  it('accepts positive whole numbers only', () => {
    asserts.assertEquals(NumberSchemaObject.safeParse(1)[0], null);
    asserts.assertExists(NumberSchemaObject.safeParse(0)[0]);
    asserts.assertExists(NumberSchemaObject.safeParse(-1)[0]);
    asserts.assertExists(NumberSchemaObject.safeParse(1.5)[0]);
    asserts.assertExists(NumberSchemaObject.safeParse('1')[0]);
    asserts.assertExists(NumberSchemaObject.safeParse(null)[0]);
  });

  it('keeps unknown user fields', () => {
    asserts.assertEquals(
      UserSchemaObject.safeParse({ id: 1, username: 'ada', extra: true })[0],
      null,
    );
    asserts.assertExists(UserSchemaObject.safeParse({ id: '1' })[0]);
    asserts.assertExists(UserSchemaObject.safeParse({})[0]);
  });

  it('refuses empty label names', () => {
    asserts.assertEquals(LabelNamesSchemaObject.safeParse(['bug'])[0], null);
    asserts.assertEquals(LabelNamesSchemaObject.safeParse([])[0], null);
    asserts.assertExists(LabelNamesSchemaObject.safeParse([''])[0]);
    asserts.assertExists(LabelNamesSchemaObject.safeParse('bug')[0]);
    asserts.assertExists(LabelNamesSchemaObject.safeParse(['a,b'])[0]);
  });
});
