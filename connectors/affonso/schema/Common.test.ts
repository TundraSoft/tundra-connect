import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  ErrorResponseSchemaObject,
  MetadataSchemaObject,
  PaginationSchemaObject,
} from './Common.ts';

describe('Affonso.schema.Common', () => {
  it('accepts any JSON metadata, and rejects a non-object', () => {
    const [error, value] = MetadataSchemaObject.safeParse({
      plan: 'pro',
      seats: 3,
      tags: ['a'],
      nested: { x: null },
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(value?.seats, 3);
    asserts.assert(MetadataSchemaObject.safeParse('pro')[0]);
  });

  it('accepts both spellings of pagination', () => {
    asserts.assertEquals(
      PaginationSchemaObject.safeParse({
        page: 1,
        limit: 50,
        total: 100,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      })[0],
      null,
    );
    asserts.assertEquals(
      PaginationSchemaObject.safeParse({
        page: 1,
        limit: 10,
        total: 50,
        total_pages: 5,
        has_next_page: true,
        has_prev_page: false,
      })[0],
      null,
    );
  });

  it('rejects pagination without page/limit/total, or with a coerced value', () => {
    asserts.assert(PaginationSchemaObject.safeParse({ page: 1 })[0]);
    asserts.assert(
      PaginationSchemaObject.safeParse({ page: '1', limit: 10, total: 1 })[0],
    );
  });

  it('reads the error envelope, with the optional retryAfter and issues', () => {
    const [error, body] = ErrorResponseSchemaObject.safeParse({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
        retryAfter: 30,
      },
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(body?.error.retryAfter, 30);
  });

  it('does not mistake a success body for an error', () => {
    asserts.assert(
      ErrorResponseSchemaObject.safeParse({ success: true, data: {} })[0],
    );
    asserts.assert(ErrorResponseSchemaObject.safeParse('<html>')[0]);
  });
});
