import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateProductRequestSchemaObject,
  ProductSchemaObject,
  TaxCategorySchemaObject,
  UpdateProductRequestSchemaObject,
} from './Product.ts';

const PRODUCT = {
  id: 'pro_01',
  name: 'Pro',
  tax_category: 'saas',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('Paddle.schema.Product', () => {
  it('reads a product and keeps unknown fields', () => {
    const product = ProductSchemaObject.parse({ ...PRODUCT, extra: 1 });
    asserts.assertEquals(product.id, 'pro_01');
    asserts.assertEquals((product as Record<string, unknown>).extra, 1);
  });

  it('reads a tax category it does not know', () => {
    asserts.assertEquals(
      ProductSchemaObject.parse({ ...PRODUCT, tax_category: 'new-thing' })
        .tax_category,
      'new-thing',
    );
  });

  it('rejects a product without an id or with a bad status', () => {
    asserts.assert(ProductSchemaObject.safeParse({ ...PRODUCT, id: '' })[0]);
    asserts.assert(
      ProductSchemaObject.safeParse({ ...PRODUCT, status: 'deleted' })[0],
    );
  });

  it('validates a create request strictly', () => {
    asserts.assertEquals(TaxCategorySchemaObject.parse('saas'), 'saas');
    asserts.assertEquals(
      CreateProductRequestSchemaObject.parse({
        name: 'Pro',
        tax_category: 'saas',
      })
        .name,
      'Pro',
    );
    for (
      const request of [
        { name: '', tax_category: 'saas' },
        { name: 'Pro', tax_category: 'unknown' },
        { name: 'Pro', tax_category: 'saas', taxCategory: 'saas' },
        { tax_category: 'saas' },
      ]
    ) {
      asserts.assert(
        CreateProductRequestSchemaObject.safeParse(request)[0],
        JSON.stringify(request),
      );
    }
  });

  it('accepts a partial update', () => {
    asserts.assertEquals(
      UpdateProductRequestSchemaObject.parse({ status: 'archived' }),
      { status: 'archived' },
    );
    asserts.assert(UpdateProductRequestSchemaObject.safeParse({ id: 'x' })[0]);
  });
});
