import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateSubscriptionRequestSchemaObject,
  CreateSubscriptionResponseSchemaObject,
} from './CreateSubscription.ts';

/** Guardian's message plus each failing path: Guardian 1.4 names an unknown key only at its own path. */
const failure = (
  error: { message: string; listCauses(): Record<string, string> },
): string =>
  [
    error.message,
    ...Object.entries(error.listCauses()).map(([path, why]) =>
      `${path}: ${why}`
    ),
  ].join('; ');

const base = {
  product_id: 'prd_monthly',
  quantity: 1,
  customer: { email: 'a@example.com', name: 'Ada' },
  billing: { country: 'US' },
};

describe('DodoPayments.schema.CreateSubscriptionRequest', () => {
  it('rejects an unknown field instead of silently dropping it', () => {
    const [error] = CreateSubscriptionRequestSchemaObject.safeParse({
      ...base,
      discountCodes: ['SAVE20'],
    });
    asserts.assertStringIncludes(failure(error!), 'discountCodes');
  });

  it('rejects a number or boolean sent as a string', () => {
    for (
      const body of [
        { ...base, quantity: '1' },
        { ...base, trial_period_days: '14' },
        { ...base, payment_link: 'true' },
      ]
    ) {
      asserts.assertExists(
        CreateSubscriptionRequestSchemaObject.safeParse(body)[0],
        JSON.stringify(body),
      );
    }
  });

  it('accepts a minimal request', () => {
    asserts.assertEquals(
      CreateSubscriptionRequestSchemaObject.safeParse(base)[0],
      null,
    );
  });

  it('accepts a trial and hosted checkout', () => {
    const [error, body] = CreateSubscriptionRequestSchemaObject.safeParse({
      ...base,
      trial_period_days: 14,
      payment_link: true,
      return_url: 'https://example.com/welcome',
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(body?.trial_period_days, 14);
  });

  it('rejects discount_code together with discount_codes', () => {
    asserts.assertExists(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        discount_code: 'A',
        discount_codes: ['B'],
      })[0],
    );
    asserts.assertEquals(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        discount_code: null,
        discount_codes: ['B'],
      })[0],
      null,
    );
  });

  it('rejects a zero quantity — a subscription must cover at least one unit', () => {
    asserts.assertExists(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        quantity: 0,
      })[0],
    );
  });

  it('rejects a fractional quantity', () => {
    asserts.assertExists(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        quantity: 1.5,
      })[0],
    );
  });

  it('rejects a blank product id', () => {
    asserts.assertExists(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        product_id: '',
      })[0],
    );
  });

  it('rejects a customer that is neither an id nor an email', () => {
    asserts.assertExists(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        customer: { name: 'Ada' },
      })[0],
    );
  });

  it('accepts add-ons with quantities, zero included, or null', () => {
    const [error, body] = CreateSubscriptionRequestSchemaObject.safeParse({
      ...base,
      addons: [
        { addon_id: 'adn_seat', quantity: 3 },
        { addon_id: 'adn_storage', quantity: 0 },
      ],
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(body?.addons?.length, 2);
    asserts.assertEquals(
      CreateSubscriptionRequestSchemaObject.safeParse({
        ...base,
        addons: null,
      })[
        0
      ],
      null,
    );
  });

  it('rejects a blank add-on id, a bad quantity or an unknown field', () => {
    for (
      const line of [
        { addon_id: '', quantity: 1 },
        { addon_id: 'adn_1', quantity: -1 },
        { addon_id: 'adn_1', quantity: 2.5 },
        { addon_id: 'adn_1', quantity: '2' },
        { addon_id: 'adn_1', quantity: 1, price: 500 },
        { quantity: 1 },
      ]
    ) {
      asserts.assertExists(
        CreateSubscriptionRequestSchemaObject.safeParse({
          ...base,
          addons: [line],
        })[0],
        JSON.stringify(line),
      );
    }
  });
});

describe('DodoPayments.schema.CreateSubscriptionResponse', () => {
  const created = {
    subscription_id: 'sub_1',
    payment_id: 'pay_1',
    customer: { customer_id: 'cus_1', email: 'a@example.com', name: 'Ada' },
    recurring_pre_tax_amount: 1000,
    payment_method_required: true,
    metadata: {},
  };

  it('accepts a created subscription awaiting payment', () => {
    const [error, body] = CreateSubscriptionResponseSchemaObject.safeParse({
      ...created,
      payment_link: 'https://checkout.dodopayments.com/sub_1',
    });
    asserts.assertEquals(error, null);
    // Created is NOT active — the customer still has to pay.
    asserts.assertEquals(body?.payment_method_required, true);
    asserts.assertExists(body?.payment_link);
  });

  it('accepts a subscription that needs no further payment step', () => {
    const [error, body] = CreateSubscriptionResponseSchemaObject.safeParse({
      ...created,
      payment_method_required: false,
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(body?.payment_method_required, false);
  });

  it('reads the add-ons attached', () => {
    const [error, body] = CreateSubscriptionResponseSchemaObject.safeParse({
      ...created,
      addons: [{ addon_id: 'adn_seat', quantity: 3 }],
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(body?.addons, [{ addon_id: 'adn_seat', quantity: 3 }]);
  });

  it('rejects a response missing the first payment id', () => {
    const { payment_id: _p, ...noPayment } = created;
    asserts.assertExists(
      CreateSubscriptionResponseSchemaObject.safeParse(noPayment)[0],
    );
  });
});
