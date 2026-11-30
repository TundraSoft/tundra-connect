import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateCustomerRequestSchemaObject,
  CustomerSchemaObject,
  UpdateCustomerRequestSchemaObject,
} from './Customer.ts';

describe('Paddle.schema.Customer', () => {
  it('reads a customer with a null name', () => {
    const customer = CustomerSchemaObject.parse({
      id: 'ctm_01',
      name: null,
      email: 'ada@example.com',
      status: 'active',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
    asserts.assertEquals(customer.name, null);
  });

  it('validates the email on create and update', () => {
    asserts.assertEquals(
      CreateCustomerRequestSchemaObject.parse({ email: 'ada@example.com' })
        .email,
      'ada@example.com',
    );
    asserts.assert(
      CreateCustomerRequestSchemaObject.safeParse({ email: 'nope' })[0],
    );
    asserts.assert(
      CreateCustomerRequestSchemaObject.safeParse({ name: 'Ada' })[0],
    );
    asserts.assert(
      UpdateCustomerRequestSchemaObject.safeParse({ email: 'nope' })[0],
    );
    asserts.assertEquals(
      UpdateCustomerRequestSchemaObject.parse({ status: 'archived' }).status,
      'archived',
    );
  });
});
