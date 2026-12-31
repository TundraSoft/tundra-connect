import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateLabelRequestSchemaObject,
  LabelResourceSchemaObject,
} from './Label.ts';

describe('GitLab.schema.Label', () => {
  it('accepts a label', () => {
    asserts.assertEquals(
      LabelResourceSchemaObject.safeParse({
        id: 1,
        name: 'bug',
        color: 'ededed',
        description: null,
      })[0],
      null,
    );
    asserts.assertExists(
      LabelResourceSchemaObject.safeParse({ id: 1, name: 'bug' })[0],
    );
  });

  it('checks the colour', () => {
    asserts.assertEquals(
      CreateLabelRequestSchemaObject.safeParse({
        repo: 'a/b',
        name: 'x',
        color: '#D73A4A',
      })[0],
      null,
    );
    asserts.assertEquals(
      CreateLabelRequestSchemaObject.safeParse({ repo: 'a/b', name: 'x' })[0],
      null,
    );
    asserts.assertExists(
      CreateLabelRequestSchemaObject.safeParse({
        repo: 'a/b',
        name: 'x',
        color: 'red',
      })[0],
    );
    asserts.assertExists(
      CreateLabelRequestSchemaObject.safeParse({ repo: 'a/b', name: '' })[0],
    );
  });
});
