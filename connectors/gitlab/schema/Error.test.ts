import * as asserts from '@asserts';
import { describe, it } from '@test';
import { ErrorSchemaObject } from './Error.ts';

describe('GitLab.schema.Error', () => {
  it('accepts the vendor error body', () => {
    asserts.assertEquals(
      ErrorSchemaObject.safeParse({ message: 'x' })[0],
      null,
    );
    asserts.assertEquals(
      ErrorSchemaObject.safeParse({ message: { title: ['x'] } })[0],
      null,
    );
    asserts.assertEquals(
      ErrorSchemaObject.safeParse({ error: 'x', error_description: 'y' })[0],
      null,
    );
    asserts.assertEquals(ErrorSchemaObject.safeParse({})[0], null);
    asserts.assertExists(ErrorSchemaObject.safeParse('text')[0]);
    asserts.assertExists(ErrorSchemaObject.safeParse(null)[0]);
  });
});
