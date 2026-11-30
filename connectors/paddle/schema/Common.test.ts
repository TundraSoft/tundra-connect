import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CustomDataSchemaObject,
  DocumentUrlSchemaObject,
  DurationRequestSchemaObject,
  DurationSchemaObject,
  EntityStatusSchemaObject,
  ErrorResponseSchemaObject,
  ImportMetaSchemaObject,
  IntervalSchemaObject,
  MoneyRequestSchemaObject,
  MoneySchemaObject,
  PaginationSchemaObject,
  TimePeriodSchemaObject,
} from './Common.ts';

describe('Paddle.schema.Common', () => {
  it('reads money as a smallest-unit string', () => {
    asserts.assertEquals(
      MoneySchemaObject.parse({ amount: '1999', currency_code: 'USD' }),
      { amount: '1999', currency_code: 'USD' },
    );
    asserts.assertEquals(
      MoneySchemaObject.safeParse({ amount: '19.99', currency_code: 'USD' })[0]
        ?.name !== undefined,
      true,
    );
  });

  it('rejects a decimal, a negative or a lowercase currency in a request', () => {
    for (
      const money of [
        { amount: '19.99', currency_code: 'USD' },
        { amount: '-1', currency_code: 'USD' },
        { amount: '100', currency_code: 'usd' },
        { amount: '100', currency_code: 'USD', extra: 1 },
      ]
    ) {
      asserts.assert(
        MoneyRequestSchemaObject.safeParse(money)[0],
        JSON.stringify(money),
      );
    }
  });

  it('accepts the four intervals and a positive integer frequency', () => {
    for (const interval of ['day', 'week', 'month', 'year']) {
      asserts.assertEquals(IntervalSchemaObject.parse(interval), interval);
    }
    asserts.assert(IntervalSchemaObject.safeParse('quarter')[0]);
    asserts.assertEquals(
      DurationSchemaObject.parse({ interval: 'month', frequency: 3 }).frequency,
      3,
    );
    for (const frequency of [0, 1.5, '1']) {
      asserts.assert(
        DurationRequestSchemaObject.safeParse({
          interval: 'month',
          frequency,
        })[0],
        String(frequency),
      );
    }
  });

  it('keeps any JSON object as custom data, nested nulls included', () => {
    const data = { a: null, b: { c: [1, 'x'] } };
    asserts.assertEquals(CustomDataSchemaObject.parse(data), data);
    asserts.assert(CustomDataSchemaObject.safeParse('x')[0]);
  });

  it('parses the small shared shapes', () => {
    asserts.assertEquals(
      EntityStatusSchemaObject.parse('archived'),
      'archived',
    );
    asserts.assert(EntityStatusSchemaObject.safeParse('deleted')[0]);
    asserts.assertEquals(
      TimePeriodSchemaObject.parse({ starts_at: 'a', ends_at: 'b' }).ends_at,
      'b',
    );
    asserts.assertEquals(
      ImportMetaSchemaObject.parse({ imported_from: 'paddle_classic' })
        .imported_from,
      'paddle_classic',
    );
    asserts.assert(DocumentUrlSchemaObject.safeParse({ url: '' })[0]);
  });

  it('requires strict types in pagination', () => {
    const pagination = {
      per_page: 50,
      next: 'https://api.paddle.com/x?after=a',
      has_more: true,
      estimated_total: 51,
    };
    asserts.assertEquals(PaginationSchemaObject.parse(pagination), pagination);
    asserts.assert(
      PaginationSchemaObject.safeParse({ ...pagination, has_more: 'true' })[0],
    );
  });

  it('reads the error envelope, with or without field errors', () => {
    const body = ErrorResponseSchemaObject.parse({
      error: {
        type: 'request_error',
        code: 'invalid_field',
        detail: 'Invalid request.',
        errors: [{ field: 'name', message: 'is required' }],
      },
      meta: { request_id: 'req_1' },
    });
    asserts.assertEquals(body.error.errors?.[0]?.field, 'name');
    asserts.assert(ErrorResponseSchemaObject.safeParse({ code: 'x' })[0]);
  });
});
