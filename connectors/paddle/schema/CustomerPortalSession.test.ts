import * as asserts from '@asserts';
import { describe, it } from '@test';
import { CustomerPortalSessionSchemaObject } from './CustomerPortalSession.ts';

describe('Paddle.schema.CustomerPortalSession', () => {
  it('reads the general and per-subscription links', () => {
    const session = CustomerPortalSessionSchemaObject.parse({
      id: 'cpls_01',
      customer_id: 'ctm_01',
      urls: {
        general: { overview: 'https://customer-portal.paddle.com/a' },
        subscriptions: [{
          id: 'sub_01',
          cancel_subscription: 'https://customer-portal.paddle.com/c',
          update_subscription_payment_method:
            'https://customer-portal.paddle.com/u',
        }],
      },
      created_at: '2026-01-01T00:00:00Z',
    });
    asserts.assertEquals(session.urls.subscriptions.length, 1);
  });

  it('rejects a session without an overview link', () => {
    asserts.assert(
      CustomerPortalSessionSchemaObject.safeParse({
        id: 'cpls_01',
        customer_id: 'ctm_01',
        urls: { general: {}, subscriptions: [] },
        created_at: '2026-01-01T00:00:00Z',
      })[0],
    );
  });
});
