import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  AddressSchemaObject,
  CreateAddressRequestSchemaObject,
  UpdateAddressRequestSchemaObject,
} from './Address.ts';

describe('Paddle.schema.Address', () => {
  it('reads an address with only a country', () => {
    const address = AddressSchemaObject.parse({
      id: 'add_01',
      country_code: 'DE',
      status: 'active',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
    asserts.assertEquals(address.country_code, 'DE');
  });

  it('needs an uppercase two-letter country on create', () => {
    asserts.assertEquals(
      CreateAddressRequestSchemaObject.parse({
        country_code: 'US',
        postal_code: '10021',
      })
        .postal_code,
      '10021',
    );
    for (const country_code of ['us', 'USA', '']) {
      asserts.assert(
        CreateAddressRequestSchemaObject.safeParse({ country_code })[0],
        country_code,
      );
    }
    asserts.assert(
      CreateAddressRequestSchemaObject.safeParse({ city: 'Berlin' })[0],
    );
  });

  it('accepts a partial update', () => {
    asserts.assertEquals(
      UpdateAddressRequestSchemaObject.parse({ city: 'Berlin' }).city,
      'Berlin',
    );
    asserts.assert(UpdateAddressRequestSchemaObject.safeParse({ zip: '1' })[0]);
  });
});
