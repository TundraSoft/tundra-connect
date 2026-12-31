import * as asserts from '@asserts';
import { describe, it } from '@test';
import { ErrorSchemaObject } from './Error.ts';

describe('GitHub.schema.Error', () => {
  it('accepts the vendor error body', () => {
    asserts.assertEquals(
      ErrorSchemaObject.safeParse({ message: 'x' })[0],
      null,
    );
    asserts.assertEquals(
      ErrorSchemaObject.safeParse({ message: 'x', errors: ['a'] })[0],
      null,
    );
    asserts.assertExists(ErrorSchemaObject.safeParse('text')[0]);
    asserts.assertExists(ErrorSchemaObject.safeParse(null)[0]);
  });
});
