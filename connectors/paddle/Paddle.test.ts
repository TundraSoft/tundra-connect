import * as asserts from '@asserts';
import { describe, it } from '@test';
import { envArgs } from '@utils';
import { signHMAC } from '@crypt';
import {
  DEFAULT_MAX_PAGES,
  LIVE_API,
  Paddle,
  PADDLE_API_VERSION,
  SANDBOX_API,
} from './Paddle.ts';
import { PaddleError } from './errors/mod.ts';

const AUTH = { type: 'BEARER' as const, token: 'paddle-key' };

const META = { request_id: 'req_1' };

const PRICE = {
  id: 'pri_01',
  product_id: 'pro_01',
  description: 'Monthly',
  name: 'Pro',
  billing_cycle: { interval: 'month', frequency: 1 },
  trial_period: null,
  tax_mode: 'account_setting',
  unit_price: { amount: '1500', currency_code: 'USD' },
  unit_price_overrides: [],
  quantity: { minimum: 1, maximum: 100 },
  status: 'active',
  custom_data: null,
  import_meta: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const PRODUCT = {
  id: 'pro_01',
  name: 'Pro plan',
  tax_category: 'saas',
  type: 'standard',
  description: null,
  image_url: null,
  custom_data: null,
  status: 'active',
  import_meta: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const CUSTOMER = {
  id: 'ctm_01',
  name: 'Ada',
  email: 'ada@example.com',
  marketing_consent: false,
  status: 'active',
  custom_data: null,
  locale: 'en',
  import_meta: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const ADDRESS = {
  id: 'add_01',
  customer_id: 'ctm_01',
  description: null,
  first_line: null,
  second_line: null,
  city: null,
  postal_code: '10021',
  region: null,
  country_code: 'US',
  custom_data: null,
  status: 'active',
  import_meta: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const DISCOUNT = {
  id: 'dsc_01',
  status: 'active',
  description: 'Launch',
  enabled_for_checkout: true,
  code: 'LAUNCH20',
  type: 'percentage',
  mode: 'standard',
  amount: '20',
  currency_code: null,
  recur: false,
  maximum_recurring_intervals: null,
  usage_limit: null,
  restrict_to: null,
  expires_at: null,
  times_used: 0,
  discount_group_id: null,
  custom_data: null,
  import_meta: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const transaction = (status = 'completed') => ({
  id: 'txn_01',
  status,
  customer_id: 'ctm_01',
  address_id: 'add_01',
  business_id: null,
  custom_data: { order_id: 'ord_42' },
  currency_code: 'USD',
  origin: 'api',
  subscription_id: null,
  invoice_id: 'inv_01',
  invoice_number: '123-10001',
  collection_mode: 'automatic',
  discount_id: null,
  billing_details: null,
  billing_period: null,
  items: [{ price: PRICE, quantity: 1, proration: null }],
  details: {
    totals: {
      subtotal: '1500',
      discount: '0',
      tax: '0',
      total: '1500',
      credit: '0',
      balance: '0',
      grand_total: '1500',
      fee: null,
      earnings: null,
      currency_code: 'USD',
    },
    line_items: [{ id: 'txnitm_01', price_id: 'pri_01', quantity: 1 }],
  },
  payments: [],
  checkout: { url: 'https://example.com/pay?_ptxn=txn_01' },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  billed_at: null,
});

const SUBSCRIPTION = {
  id: 'sub_01',
  status: 'active',
  customer_id: 'ctm_01',
  address_id: 'add_01',
  business_id: null,
  currency_code: 'USD',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  started_at: '2026-01-01T00:00:00Z',
  first_billed_at: '2026-01-01T00:00:00Z',
  next_billed_at: '2026-02-01T00:00:00Z',
  paused_at: null,
  canceled_at: null,
  discount: null,
  collection_mode: 'automatic',
  billing_details: null,
  current_billing_period: {
    starts_at: '2026-01-01T00:00:00Z',
    ends_at: '2026-02-01T00:00:00Z',
  },
  billing_cycle: { interval: 'month', frequency: 1 },
  scheduled_change: null,
  management_urls: {
    update_payment_method: 'https://example.com/update',
    cancel: 'https://example.com/cancel',
  },
  items: [{
    status: 'active',
    quantity: 1,
    recurring: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    previously_billed_at: '2026-01-01T00:00:00Z',
    next_billed_at: '2026-02-01T00:00:00Z',
    trial_dates: null,
    price: PRICE,
    product: PRODUCT,
  }],
  custom_data: null,
  import_meta: null,
};

const ADJUSTMENT = {
  id: 'adj_01',
  action: 'refund',
  type: 'full',
  transaction_id: 'txn_01',
  subscription_id: null,
  customer_id: 'ctm_01',
  reason: 'Customer request',
  credit_applied_to_balance: null,
  currency_code: 'USD',
  status: 'pending_approval',
  items: [{
    id: 'adjitm_01',
    item_id: 'txnitm_01',
    type: 'full',
    amount: '1500',
    proration: null,
    totals: { subtotal: '1500', tax: '0', total: '1500' },
  }],
  totals: {
    subtotal: '1500',
    tax: '0',
    total: '1500',
    fee: '0',
    earnings: '0',
    currency_code: 'USD',
  },
  payout_totals: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const PORTAL = {
  id: 'cpls_01',
  customer_id: 'ctm_01',
  urls: {
    general: { overview: 'https://customer-portal.paddle.com/cpl_01' },
    subscriptions: [{
      id: 'sub_01',
      cancel_subscription: 'https://customer-portal.paddle.com/cancel',
      update_subscription_payment_method:
        'https://customer-portal.paddle.com/update',
    }],
  },
  created_at: '2026-01-01T00:00:00Z',
};

const EVENT = {
  event_id: 'evt_01',
  event_type: 'transaction.completed',
  occurred_at: '2026-01-01T00:00:00Z',
  data: { id: 'txn_01' },
};

const one = (data: unknown) => ({ data, meta: META });

const page = (
  data: unknown[],
  hasMore = false,
  next = 'https://sandbox-api.paddle.com/x?after=none',
) => ({
  data,
  meta: {
    request_id: 'req_1',
    pagination: {
      per_page: 50,
      next,
      has_more: hasMore,
      estimated_total: data.length,
    },
  },
});

type Recorded = {
  url: string;
  method?: string;
  headers: Record<string, string>;
  body?: string;
};

class MockPaddle extends Paddle {
  public requests: Recorded[] = [];
  private queue: {
    body: unknown;
    status: number;
    headers?: Record<string, string>;
  }[] = [];

  get request(): Recorded {
    return this.requests[this.requests.length - 1]!;
  }

  get json(): Record<string, unknown> {
    return JSON.parse(this.request.body ?? 'null');
  }

  get query(): URLSearchParams {
    return new URL(this.request.url).searchParams;
  }

  /** Serves `body` with `status` to every request until changed. */
  setResponse(
    body: unknown,
    status = 200,
    headers: Record<string, string> = {},
  ): void {
    this.queue = [];
    this._fetch = (input, init) => {
      this.__record(input, init);
      const next = this.queue.shift() ?? { body, status, headers };
      return Promise.resolve(
        new Response(
          typeof next.body === 'string' ? next.body : JSON.stringify(next.body),
          {
            status: next.status,
            headers: { 'content-type': 'application/json', ...next.headers },
          },
        ),
      );
    };
  }

  /** Serves `bodies` in order, then `fallback`. */
  setSequence(bodies: unknown[], fallback: unknown = page([])): void {
    this.setResponse(fallback);
    this.queue = bodies.map((body) => ({ body, status: 200 }));
  }

  private __record(input: unknown, init?: RequestInit): void {
    const raw = init?.headers;
    const headers: Record<string, string> = {};
    if (raw instanceof Headers) {
      raw.forEach((v, k) => (headers[k.toLowerCase()] = v));
    } else if (raw) {
      for (const [k, v] of Object.entries(raw as Record<string, string>)) {
        headers[k.toLowerCase()] = v;
      }
    }
    this.requests.push({
      url: String(input),
      method: init?.method,
      headers,
      body: init?.body as string | undefined,
    });
  }
}

function client(body: unknown = one(PRODUCT), status = 200): MockPaddle {
  const c = new MockPaddle({ auth: AUTH });
  c.setResponse(body, status);
  return c;
}

const fail = (
  status: number,
  code: string,
  detail: string,
  errors?: unknown[],
) => ({
  error: {
    type: status >= 500 ? 'api_error' : 'request_error',
    code,
    detail,
    documentation_url: `https://developer.paddle.com/errors/shared/${code}`,
    ...(errors ? { errors } : {}),
  },
  meta: { request_id: 'req_err' },
});

describe('Paddle — configuration', () => {
  it('defaults to the SANDBOX — the safe environment for a money API', async () => {
    const c = client();
    asserts.assertEquals(c.vendor, 'Paddle');
    asserts.assertEquals(c.environment, 'sandbox');
    await c.getProduct('pro_01');
    asserts.assert(c.request.url.startsWith(SANDBOX_API), c.request.url);
  });

  it('points at the live host only when explicitly asked', async () => {
    const c = new MockPaddle({ auth: AUTH, environment: 'live' });
    c.setResponse(one(PRODUCT));
    await c.getProduct('pro_01');
    asserts.assertEquals(c.environment, 'live');
    asserts.assert(c.request.url.startsWith(LIVE_API), c.request.url);
  });

  it('lets an explicit baseURL win over the environment default', async () => {
    const c = new MockPaddle({
      auth: AUTH,
      baseURL: 'https://paddle-proxy.example.com',
    });
    c.setResponse(one(PRODUCT));
    await c.getProduct('pro_01');
    asserts.assert(
      c.request.url.startsWith('https://paddle-proxy.example.com/products'),
    );
  });

  it('rejects an environment that is neither sandbox nor live', () => {
    const err = asserts.assertThrows(
      () =>
        new MockPaddle({
          auth: AUTH,
          environment: 'test' as unknown as 'sandbox',
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'CONFIG_INVALID_ENVIRONMENT');
  });

  it('rejects a missing, non-Bearer or blank API key', () => {
    for (
      const options of [
        {},
        { auth: { type: 'BASIC', username: 'a', password: 'b' } },
        { auth: { type: 'BEARER', token: '  ' } },
      ]
    ) {
      const err = asserts.assertThrows(
        () => new MockPaddle(options as unknown as { auth: typeof AUTH }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_API_KEY');
    }
  });

  it('refuses a live key on a sandbox client, and a sandbox key on a live one', () => {
    const live = asserts.assertThrows(
      () =>
        new MockPaddle({
          auth: { type: 'BEARER', token: 'pdl_live_apikey_abc' },
        }),
      PaddleError,
    );
    asserts.assertEquals(live.code, 'CONFIG_ENVIRONMENT_MISMATCH');
    asserts.assertEquals(live.getContextValue('keyEnvironment'), 'live');
    asserts.assertEquals(live.message.includes('pdl_live_apikey_abc'), false);

    const sandbox = asserts.assertThrows(
      () =>
        new MockPaddle({
          auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_abc' },
          environment: 'live',
        }),
      PaddleError,
    );
    asserts.assertEquals(sandbox.code, 'CONFIG_ENVIRONMENT_MISMATCH');
  });

  it('accepts matching prefixed keys and legacy unprefixed keys', () => {
    new MockPaddle({ auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_x' } });
    new MockPaddle({
      auth: { type: 'BEARER', token: 'pdl_live_apikey_x' },
      environment: 'live',
    });
    new MockPaddle({
      auth: { type: 'BEARER', token: 'a'.repeat(50) },
      environment: 'live',
    });
  });

  it('sends the key as `Bearer <key>` and pins Paddle-Version', async () => {
    const c = client();
    await c.getProduct('pro_01');
    asserts.assertEquals(
      c.request.headers['authorization'],
      'Bearer paddle-key',
    );
    asserts.assertEquals(
      c.request.headers['paddle-version'],
      PADDLE_API_VERSION,
    );
  });

  it('keeps a caller-chosen auth prefix', async () => {
    const c = new MockPaddle({ auth: { ...AUTH, prefix: 'bearer' } });
    c.setResponse(one(PRODUCT));
    await c.getProduct('pro_01');
    asserts.assertEquals(
      c.request.headers['authorization'],
      'bearer paddle-key',
    );
  });
});

describe('Paddle — products and prices', () => {
  it('POSTs a new product and unwraps `data`', async () => {
    const c = client();
    const product = await c.createProduct({
      name: 'Pro plan',
      tax_category: 'saas',
    });
    asserts.assertEquals(product.id, 'pro_01');
    asserts.assertEquals(c.request.method, 'POST');
    asserts.assertEquals(new URL(c.request.url).pathname, '/products');
    asserts.assertEquals(c.json, { name: 'Pro plan', tax_category: 'saas' });
  });

  it('rejects an unknown request field locally, before any request', async () => {
    const c = client();
    const err = await asserts.assertRejects(
      () =>
        c.createProduct({
          name: 'Pro',
          tax_category: 'saas',
          taxCategory: 'saas',
        } as never),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    asserts.assertEquals(c.requests.length, 0);
  });

  it('percent-encodes path ids and rejects a blank one', async () => {
    const c = client();
    await c.getProduct('pro/../x');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/products/pro%2F..%2Fx',
    );
    const err = await asserts.assertRejects(
      () => c.getProduct(' '),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('PATCHes a product update', async () => {
    const c = client(one({ ...PRODUCT, status: 'archived' }));
    const product = await c.updateProduct('pro_01', { status: 'archived' });
    asserts.assertEquals(product.status, 'archived');
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(c.json, { status: 'archived' });
  });

  it('lists products with comma-joined filters and paging', async () => {
    const c = client(page([PRODUCT]));
    const result = await c.listProducts({
      status: ['active', 'archived'],
      taxCategory: ['saas'],
      perPage: 10,
      after: 'pro_00',
      orderBy: 'id[ASC]',
    });
    asserts.assertEquals(result.data.length, 1);
    asserts.assertEquals(result.requestId, 'req_1');
    asserts.assertEquals(result.pagination.has_more, false);
    asserts.assertEquals(c.query.get('status'), 'active,archived');
    asserts.assertEquals(c.query.get('tax_category'), 'saas');
    asserts.assertEquals(c.query.get('per_page'), '10');
    asserts.assertEquals(c.query.get('after'), 'pro_00');
    asserts.assertEquals(c.query.get('order_by'), 'id[ASC]');
    asserts.assertEquals(c.query.has('id'), false);
  });

  it('rejects a perPage above the list maximum', async () => {
    const c = client(page([]));
    for (const perPage of [0, 201, 1.5]) {
      const err = await asserts.assertRejects(
        () => c.listProducts({ perPage }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    }
    asserts.assertEquals(c.requests.length, 0);
  });

  it('creates, reads, lists and updates prices', async () => {
    const c = client(one(PRICE));
    await c.createPrice({
      product_id: 'pro_01',
      description: 'Monthly',
      unit_price: { amount: '1500', currency_code: 'USD' },
      billing_cycle: { interval: 'month', frequency: 1 },
    });
    asserts.assertEquals(new URL(c.request.url).pathname, '/prices');
    asserts.assertEquals(
      (c.json.unit_price as { amount: string }).amount,
      '1500',
    );
    asserts.assertEquals(
      (await c.getPrice('pri_01')).unit_price.amount,
      '1500',
    );
    await c.updatePrice('pri_01', { name: 'Pro (monthly)' });
    asserts.assertEquals(c.request.method, 'PATCH');

    c.setResponse(page([PRICE]));
    await c.listPrices({ productId: ['pro_01'], recurring: true });
    asserts.assertEquals(c.query.get('product_id'), 'pro_01');
    asserts.assertEquals(c.query.get('recurring'), 'true');
  });

  it('rejects a price amount sent as a number', async () => {
    const c = client(one(PRICE));
    const err = await asserts.assertRejects(
      () =>
        c.createPrice({
          product_id: 'pro_01',
          description: 'Monthly',
          unit_price: { amount: '15.00', currency_code: 'USD' },
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });
});

describe('Paddle — discounts, customers and addresses', () => {
  it('creates a discount and refuses a flat one without a currency', async () => {
    const c = client(one(DISCOUNT));
    const discount = await c.createDiscount({
      type: 'percentage',
      amount: '20',
      description: 'Launch',
      code: 'LAUNCH20',
    });
    asserts.assertEquals(discount.code, 'LAUNCH20');
    const err = await asserts.assertRejects(
      () => c.createDiscount({ type: 'flat', amount: '500', description: 'x' }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('looks a discount up by code', async () => {
    const c = client(page([DISCOUNT]));
    const result = await c.listDiscounts({ code: ['LAUNCH20'] });
    asserts.assertEquals(result.data[0]?.id, 'dsc_01');
    asserts.assertEquals(c.query.get('code'), 'LAUNCH20');
    c.setResponse(one(DISCOUNT));
    await c.getDiscount('dsc_01');
    await c.updateDiscount('dsc_01', { usage_limit: 5 });
    asserts.assertEquals(c.json, { usage_limit: 5 });
  });

  it('creates, finds and updates customers', async () => {
    const c = client(one(CUSTOMER));
    await c.createCustomer({ email: 'ada@example.com', name: 'Ada' });
    asserts.assertEquals(c.json, { email: 'ada@example.com', name: 'Ada' });
    await c.getCustomer('ctm_01');
    await c.updateCustomer('ctm_01', { name: 'Ada King' });
    asserts.assertEquals(new URL(c.request.url).pathname, '/customers/ctm_01');
    c.setResponse(page([CUSTOMER]));
    await c.listCustomers({ email: ['ada@example.com'], search: 'ada' });
    asserts.assertEquals(c.query.get('email'), 'ada@example.com');
    asserts.assertEquals(c.query.get('search'), 'ada');
  });

  it('rejects a malformed customer email locally', async () => {
    const c = client(one(CUSTOMER));
    const err = await asserts.assertRejects(
      () => c.createCustomer({ email: 'not-an-email' }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('nests addresses under their customer', async () => {
    const c = client(one(ADDRESS));
    await c.createAddress('ctm_01', {
      country_code: 'US',
      postal_code: '10021',
    });
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/customers/ctm_01/addresses',
    );
    await c.getAddress('ctm_01', 'add_01');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/customers/ctm_01/addresses/add_01',
    );
    await c.updateAddress('ctm_01', 'add_01', { city: 'New York' });
    asserts.assertEquals(c.request.method, 'PATCH');
    c.setResponse(page([ADDRESS]));
    const list = await c.listAddresses('ctm_01', { status: ['active'] });
    asserts.assertEquals(list.data[0]?.country_code, 'US');
  });

  it('rejects a lowercase country code', async () => {
    const c = client(one(ADDRESS));
    const err = await asserts.assertRejects(
      () => c.createAddress('ctm_01', { country_code: 'us' }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('creates a customer portal session', async () => {
    const c = client(one(PORTAL));
    const session = await c.createCustomerPortalSession('ctm_01', {
      subscriptionIds: ['sub_01'],
    });
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/customers/ctm_01/portal-sessions',
    );
    asserts.assertEquals(c.json, { subscription_ids: ['sub_01'] });
    asserts.assertEquals(session.urls.subscriptions[0]?.id, 'sub_01');

    await c.createCustomerPortalSession('ctm_01');
    asserts.assertEquals(c.json, {});
  });

  it('refuses more than 25, or duplicate, portal subscription ids', async () => {
    const c = client(one(PORTAL));
    for (
      const ids of [
        Array.from({ length: 26 }, (_, i) => `sub_${i}`),
        ['sub_1', 'sub_1'],
      ]
    ) {
      const err = await asserts.assertRejects(
        () => c.createCustomerPortalSession('ctm_01', { subscriptionIds: ids }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    }
  });
});

describe('Paddle — transactions', () => {
  it('creates a checkout transaction with includes', async () => {
    const c = client(one(transaction('ready')));
    const txn = await c.createTransaction(
      { items: [{ price_id: 'pri_01', quantity: 1 }], customer_id: 'ctm_01' },
      { include: ['customer', 'address'] },
    );
    asserts.assertEquals(
      txn.checkout?.url,
      'https://example.com/pay?_ptxn=txn_01',
    );
    asserts.assertEquals(c.request.method, 'POST');
    asserts.assertEquals(c.query.get('include'), 'customer,address');
    asserts.assertEquals(c.json.items, [{ price_id: 'pri_01', quantity: 1 }]);
  });

  it('requires billing_details for a manual transaction', async () => {
    const c = client(one(transaction('billed')));
    const err = await asserts.assertRejects(
      () =>
        c.createTransaction({
          items: [{ price_id: 'pri_01', quantity: 1 }],
          collection_mode: 'manual',
          status: 'billed',
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('rejects an empty item list', async () => {
    const c = client(one(transaction()));
    const err = await asserts.assertRejects(
      () => c.createTransaction({ items: [] }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('isPaid is true only for paid and completed', async () => {
    const statuses = {
      draft: false,
      ready: false,
      billed: false,
      past_due: false,
      canceled: false,
      paid: true,
      completed: true,
    };
    for (const [status, paid] of Object.entries(statuses)) {
      const c = client(one(transaction(status)));
      asserts.assertEquals(await c.isPaid('txn_01'), paid, status);
    }
  });

  it('lists transactions with date ranges and a 30-per-page cap', async () => {
    const c = client(page([transaction()]));
    await c.listTransactions({
      customerId: ['ctm_01'],
      status: ['completed', 'paid'],
      createdAt: { gte: '2026-01-01T00:00:00Z', lt: '2026-02-01T00:00:00Z' },
      perPage: 30,
    });
    asserts.assertEquals(c.query.get('customer_id'), 'ctm_01');
    asserts.assertEquals(c.query.get('status'), 'completed,paid');
    asserts.assertEquals(
      c.query.get('created_at[GTE]'),
      '2026-01-01T00:00:00Z',
    );
    asserts.assertEquals(c.query.get('created_at[LT]'), '2026-02-01T00:00:00Z');
    asserts.assertEquals(c.query.has('created_at[GT]'), false);
    const err = await asserts.assertRejects(
      () => c.listTransactions({ perPage: 31 }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('cancels a transaction via PATCH', async () => {
    const c = client(one(transaction('canceled')));
    const txn = await c.updateTransaction('txn_01', { status: 'canceled' });
    asserts.assertEquals(txn.status, 'canceled');
    asserts.assertEquals(c.json, { status: 'canceled' });
  });

  it('fetches an invoice link with a disposition', async () => {
    const c = client(one({ url: 'https://invoice.example.com/x.pdf' }));
    const doc = await c.getTransactionInvoice('txn_01', {
      disposition: 'inline',
    });
    asserts.assertEquals(doc.url, 'https://invoice.example.com/x.pdf');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/transactions/txn_01/invoice',
    );
    asserts.assertEquals(c.query.get('disposition'), 'inline');
  });

  it('keeps unmodelled transaction fields', async () => {
    const c = client(one({ ...transaction(), receipt_data: 'x' }));
    const txn = await c.getTransaction('txn_01');
    asserts.assertEquals(
      (txn as unknown as Record<string, unknown>).receipt_data,
      'x',
    );
  });
});

describe('Paddle — subscriptions', () => {
  it('gets, lists and updates a subscription', async () => {
    const c = client(one(SUBSCRIPTION));
    const sub = await c.getSubscription('sub_01');
    asserts.assertEquals(sub.items[0]?.price.id, 'pri_01');
    await c.updateSubscription('sub_01', {
      items: [{ price_id: 'pri_annual', quantity: 1 }],
      proration_billing_mode: 'prorated_immediately',
    });
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(c.json.proration_billing_mode, 'prorated_immediately');

    c.setResponse(page([SUBSCRIPTION]));
    await c.listSubscriptions({
      customerId: ['ctm_01'],
      status: ['active', 'trialing'],
      scheduledChangeAction: ['cancel'],
    });
    asserts.assertEquals(c.query.get('status'), 'active,trialing');
    asserts.assertEquals(c.query.get('scheduled_change_action'), 'cancel');
  });

  it('refuses an item change without a proration_billing_mode', async () => {
    const c = client(one(SUBSCRIPTION));
    const err = await asserts.assertRejects(
      () =>
        c.updateSubscription('sub_01', {
          items: [{ price_id: 'pri_annual', quantity: 1 }],
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    asserts.assertEquals(c.requests.length, 0);
  });

  it('removes a scheduled change with scheduled_change: null', async () => {
    const c = client(one(SUBSCRIPTION));
    await c.removeScheduledChange('sub_01');
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(c.json, { scheduled_change: null });
  });

  it('POSTs cancel, pause, resume, activate and charge to their own paths', async () => {
    const scheduled = {
      ...SUBSCRIPTION,
      scheduled_change: {
        action: 'cancel',
        effective_at: '2026-02-01T00:00:00Z',
        resume_at: null,
      },
    };
    const c = client(one(scheduled));
    const canceled = await c.cancelSubscription('sub_01');
    asserts.assertEquals(canceled.scheduled_change?.action, 'cancel');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/cancel',
    );
    asserts.assertEquals(c.json, {});

    await c.cancelSubscription('sub_01', { effective_from: 'immediately' });
    asserts.assertEquals(c.json, { effective_from: 'immediately' });

    await c.pauseSubscription('sub_01', { resume_at: '2026-06-01T00:00:00Z' });
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/pause',
    );
    await c.resumeSubscription('sub_01', { effective_from: 'immediately' });
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/resume',
    );
    await c.activateSubscription('sub_01');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/activate',
    );
    await c.chargeSubscription('sub_01', {
      effective_from: 'immediately',
      items: [{ price_id: 'pri_addon', quantity: 2 }],
    });
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/charge',
    );
    asserts.assertEquals(c.json.items, [{
      price_id: 'pri_addon',
      quantity: 2,
    }]);
    for (const r of c.requests) asserts.assertEquals(r.method, 'POST');
  });

  it('rejects a bad cancel effective_from and an empty charge', async () => {
    const c = client(one(SUBSCRIPTION));
    const bad = await asserts.assertRejects(
      () =>
        c.cancelSubscription('sub_01', {
          effective_from: 'tomorrow' as 'immediately',
        }),
      PaddleError,
    );
    asserts.assertEquals(bad.code, 'REQUEST_VALIDATION_ERROR');
    const empty = await asserts.assertRejects(
      () =>
        c.chargeSubscription('sub_01', {
          effective_from: 'immediately',
          items: [],
        }),
      PaddleError,
    );
    asserts.assertEquals(empty.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('fetches the update-payment-method transaction', async () => {
    const c = client(one(transaction('ready')));
    const txn = await c.getUpdatePaymentMethodTransaction('sub_01');
    asserts.assertEquals(txn.id, 'txn_01');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/subscriptions/sub_01/update-payment-method-transaction',
    );
  });
});

describe('Paddle — adjustments and events', () => {
  it('creates a full refund', async () => {
    const c = client(one(ADJUSTMENT));
    const adj = await c.createAdjustment({
      action: 'refund',
      transaction_id: 'txn_01',
      reason: 'Customer request',
      type: 'full',
    });
    asserts.assertEquals(adj.status, 'pending_approval');
    asserts.assertEquals(new URL(c.request.url).pathname, '/adjustments');
  });

  it('needs items for a partial refund, and an amount on each partial item', async () => {
    const c = client(one(ADJUSTMENT));
    for (
      const request of [
        { action: 'refund', transaction_id: 'txn_01', reason: 'r' },
        {
          action: 'refund',
          transaction_id: 'txn_01',
          reason: 'r',
          items: [{ item_id: 'txnitm_01', type: 'partial' }],
        },
        {
          action: 'refund',
          transaction_id: 'txn_01',
          reason: 'r',
          type: 'full',
          items: [{ item_id: 'txnitm_01', type: 'full' }],
        },
      ]
    ) {
      const err = await asserts.assertRejects(
        () => c.createAdjustment(request as never),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    }
    await c.createAdjustment({
      action: 'refund',
      transaction_id: 'txn_01',
      reason: 'r',
      items: [{ item_id: 'txnitm_01', type: 'partial', amount: '500' }],
    });
    asserts.assertEquals(c.requests.length, 1);
  });

  it('lists adjustments with a 50-per-page cap and fetches a credit note', async () => {
    const c = client(page([ADJUSTMENT]));
    await c.listAdjustments({ transactionId: ['txn_01'], perPage: 50 });
    asserts.assertEquals(c.query.get('transaction_id'), 'txn_01');
    const err = await asserts.assertRejects(
      () => c.listAdjustments({ perPage: 51 }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');

    c.setResponse(one({ url: 'https://example.com/cn.pdf' }));
    await c.getAdjustmentCreditNote('adj_01');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/adjustments/adj_01/credit-note',
    );
  });

  it('lists events by type', async () => {
    const c = client(page([EVENT]));
    const events = await c.listEvents({
      eventType: ['transaction.completed', 'subscription.canceled'],
    });
    asserts.assertEquals(events.data[0]?.event_type, 'transaction.completed');
    asserts.assertEquals(
      c.query.get('event_type'),
      'transaction.completed,subscription.canceled',
    );
  });
});

describe('Paddle — Dodo-parity methods', () => {
  it('archives and unarchives a product', async () => {
    const c = client(one({ ...PRODUCT, status: 'archived' }));
    const archived = await c.archiveProduct('pro_01');
    asserts.assertEquals(archived.status, 'archived');
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(c.json, { status: 'archived' });
    c.setResponse(one(PRODUCT));
    await c.unarchiveProduct('pro_01');
    asserts.assertEquals(c.json, { status: 'active' });
  });

  it('archives and unarchives a discount', async () => {
    const c = client(one({ ...DISCOUNT, status: 'archived' }));
    const archived = await c.archiveDiscount('dsc_01');
    asserts.assertEquals(archived.status, 'archived');
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(
      new URL(c.request.url).pathname,
      '/discounts/dsc_01',
    );
    asserts.assertEquals(c.json, { status: 'archived' });
    c.setResponse(one(DISCOUNT));
    await c.unarchiveDiscount('dsc_01');
    asserts.assertEquals(c.json, { status: 'active' });
  });

  it('finds products by custom_data', async () => {
    const pro = { ...PRODUCT, custom_data: { plan_code: 'pro', seats: 5 } };
    const other = { ...PRODUCT, id: 'pro_02', custom_data: null };
    const c = client(page([pro, other]));
    const found = await c.findProductsByCustomData({ plan_code: 'pro' });
    asserts.assertEquals(found.map((p) => p.id), ['pro_01']);
    asserts.assertEquals(c.query.get('status'), 'active');

    await c.findProductsByCustomData({ plan_code: 'pro' }, {
      includeArchived: true,
    });
    asserts.assertEquals(c.query.get('status'), 'active,archived');

    // Values compare strictly.
    asserts.assertEquals(await c.findProductsByCustomData({ seats: '5' }), []);

    const empty = await asserts.assertRejects(
      () => c.findProductsByCustomData({}),
      PaddleError,
    );
    asserts.assertEquals(empty.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('finds a discount by code, or throws NOT_FOUND', async () => {
    const c = client(page([DISCOUNT]));
    const discount = await c.getDiscountByCode(' LAUNCH20 ');
    asserts.assertEquals(discount.id, 'dsc_01');
    asserts.assertEquals(c.query.get('code'), 'LAUNCH20');
    c.setResponse(page([]));
    const err = await asserts.assertRejects(
      () => c.getDiscountByCode('NOPE'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'NOT_FOUND');
    asserts.assertEquals(err.getContextValue('requestId'), 'req_1');
    const blank = await asserts.assertRejects(
      () => c.getDiscountByCode(''),
      PaddleError,
    );
    asserts.assertEquals(blank.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('undoes a scheduled cancellation, and leaves a scheduled pause alone', async () => {
    const withChange = (action: string) => ({
      ...SUBSCRIPTION,
      scheduled_change: {
        action,
        effective_at: '2026-02-01T00:00:00Z',
        resume_at: null,
      },
    });
    const c = new MockPaddle({ auth: AUTH });
    c.setSequence([one(withChange('cancel')), one(SUBSCRIPTION)]);
    const restored = await c.undoScheduledCancellation('sub_01');
    asserts.assertEquals(restored.scheduled_change, null);
    asserts.assertEquals(c.requests.map((r) => r.method), ['GET', 'PATCH']);
    asserts.assertEquals(c.json, { scheduled_change: null });

    const p = new MockPaddle({ auth: AUTH });
    p.setResponse(one(withChange('pause')));
    const paused = await p.undoScheduledCancellation('sub_01');
    asserts.assertEquals(paused.scheduled_change?.action, 'pause');
    asserts.assertEquals(p.requests.map((r) => r.method), ['GET']);
  });

  it('changes plan with a required proration mode', async () => {
    const c = client(one(SUBSCRIPTION));
    await c.changePlan('sub_01', {
      items: [{ price_id: 'pri_annual', quantity: 1 }],
      proration_billing_mode: 'full_immediately',
      on_payment_failure: 'apply_change',
    });
    asserts.assertEquals(c.request.method, 'PATCH');
    asserts.assertEquals(c.json, {
      items: [{ price_id: 'pri_annual', quantity: 1 }],
      proration_billing_mode: 'full_immediately',
      on_payment_failure: 'apply_change',
    });
    const err = await asserts.assertRejects(
      () =>
        c.changePlan('sub_01', {
          items: [{ price_id: 'pri_annual', quantity: 1 }],
        } as never),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
    const empty = await asserts.assertRejects(
      () =>
        c.changePlan('sub_01', {
          items: [],
          proration_billing_mode: 'do_not_bill',
        }),
      PaddleError,
    );
    asserts.assertEquals(empty.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('creates a refund as a refund adjustment', async () => {
    const c = client(one(ADJUSTMENT));
    await c.createRefund({
      transaction_id: 'txn_01',
      reason: 'Customer request',
      type: 'full',
    });
    asserts.assertEquals(new URL(c.request.url).pathname, '/adjustments');
    asserts.assertEquals(c.json.action, 'refund');
  });

  it('reads one refund through the id filter', async () => {
    const c = client(page([ADJUSTMENT]));
    const refund = await c.getRefund('adj_01');
    asserts.assertEquals(refund.id, 'adj_01');
    asserts.assertEquals(c.query.get('id'), 'adj_01');

    c.setResponse(page([{ ...ADJUSTMENT, action: 'credit' }]));
    const credit = await asserts.assertRejects(
      () => c.getRefund('adj_01'),
      PaddleError,
    );
    asserts.assertEquals(credit.code, 'NOT_FOUND');
    asserts.assertEquals((await c.getAdjustment('adj_01')).action, 'credit');

    c.setResponse(page([]));
    const missing = await asserts.assertRejects(
      () => c.getAdjustment('adj_99'),
      PaddleError,
    );
    asserts.assertEquals(missing.code, 'NOT_FOUND');
  });

  it('lists refunds only', async () => {
    const c = client(page([ADJUSTMENT]));
    await c.listRefunds({ customerId: ['ctm_01'] });
    asserts.assertEquals(c.query.get('action'), 'refund');
    asserts.assertEquals(c.query.get('customer_id'), 'ctm_01');
    const all = await Array.fromAsync(c.listAllRefunds());
    asserts.assertEquals(all.length, 1);
    asserts.assertEquals(c.query.get('action'), 'refund');
  });

  it('verifies a webhook from an instance too', async () => {
    const c = client();
    const err = await asserts.assertRejects(
      () =>
        c.verifyWebhook({
          payload: '{}',
          signature: `ts=${Math.floor(Date.now() / 1000)};h1=${
            'ab'.repeat(32)
          }`,
          secret: 'pdl_ntfset_x',
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'WEBHOOK_SIGNATURE_INVALID');
    asserts.assertEquals(c.requests.length, 0);
  });
});

describe('Paddle — auto-paging', () => {
  const next = (after: string) =>
    `https://sandbox-api.paddle.com/customers?after=${after}&per_page=1`;

  it('follows the `after` cursor from pagination.next until has_more is false', async () => {
    const c = new MockPaddle({ auth: AUTH });
    c.setSequence([
      page([{ ...CUSTOMER, id: 'ctm_1' }], true, next('ctm_1')),
      page([{ ...CUSTOMER, id: 'ctm_2' }], true, next('ctm_2')),
      page([{ ...CUSTOMER, id: 'ctm_3' }], false, next('ctm_3')),
    ]);
    const ids = (await Array.fromAsync(
      c.listAllCustomers({ status: ['active'], perPage: 1 }),
    )).map((x) => x.id);
    asserts.assertEquals(ids, ['ctm_1', 'ctm_2', 'ctm_3']);
    asserts.assertEquals(c.requests.length, 3);
    const afters = c.requests.map((r) =>
      new URL(r.url).searchParams.get('after')
    );
    asserts.assertEquals(afters, [null, 'ctm_1', 'ctm_2']);
    // Filters are re-sent from the options on every page.
    for (const r of c.requests) {
      asserts.assertEquals(new URL(r.url).searchParams.get('status'), 'active');
      asserts.assert(r.url.startsWith(SANDBOX_API));
    }
  });

  it('never follows a `next` that points at another host', async () => {
    const c = new MockPaddle({ auth: AUTH });
    c.setSequence([
      page([CUSTOMER], true, 'https://evil.example.com/customers?after=ctm_01'),
      page([], false),
    ]);
    await Array.fromAsync(c.listAllCustomers());
    asserts.assert(c.requests[1]!.url.startsWith(SANDBOX_API));
  });

  it('throws PAGINATION_STALLED when the cursor does not advance', async () => {
    const c = new MockPaddle({ auth: AUTH });
    c.setSequence([
      page([CUSTOMER], true, next('ctm_01')),
      page([CUSTOMER], true, next('ctm_01')),
    ]);
    const err = await asserts.assertRejects(
      () => Array.fromAsync(c.listAllCustomers()),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'PAGINATION_STALLED');
  });

  it('throws PAGINATION_STALLED when has_more comes with no cursor', async () => {
    const c = new MockPaddle({ auth: AUTH });
    c.setSequence([page([CUSTOMER], true, 'not a url')]);
    const err = await asserts.assertRejects(
      () => Array.fromAsync(c.listAllCustomers()),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'PAGINATION_STALLED');
  });

  it('stops at maxPages', async () => {
    const c = new MockPaddle({ auth: AUTH });
    let n = 0;
    c.setResponse(page([]));
    c['_fetch'] = (input) => {
      c.requests.push({ url: String(input), headers: {} });
      n++;
      return Promise.resolve(
        new Response(
          JSON.stringify(
            page([{ ...EVENT, event_id: `evt_${n}` }], true, next(`evt_${n}`)),
          ),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    };
    const events = await Array.fromAsync(c.listAllEvents({ maxPages: 3 }));
    asserts.assertEquals(events.length, 3);
    asserts.assertEquals(DEFAULT_MAX_PAGES, 1000);
  });

  it('pages every listAll iterator', async () => {
    const c = new MockPaddle({ auth: AUTH });
    const cases: [() => AsyncGenerator<unknown>, unknown][] = [
      [() => c.listAllProducts(), PRODUCT],
      [() => c.listAllPrices(), PRICE],
      [() => c.listAllDiscounts(), DISCOUNT],
      [() => c.listAllTransactions(), transaction()],
      [() => c.listAllSubscriptions(), SUBSCRIPTION],
      [() => c.listAllAdjustments(), ADJUSTMENT],
    ];
    for (const [iterate, item] of cases) {
      c.setResponse(page([item]));
      asserts.assertEquals((await Array.fromAsync(iterate())).length, 1);
    }
  });
});

describe('Paddle — error mapping', () => {
  const rejects = async (body: unknown, status: number) => {
    const c = client(body, status);
    return await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
  };

  it('maps a 400 with field errors to INVALID_REQUEST, keeping Paddle’s detail', async () => {
    const err = await rejects(
      fail(400, 'invalid_field', 'Invalid request.', [
        { field: 'name', message: 'is required' },
      ]),
      400,
    );
    asserts.assertEquals(err.code, 'INVALID_REQUEST');
    asserts.assertEquals(err.transient, false);
    asserts.assertEquals(err.getContextValue('vendorCode'), 'invalid_field');
    asserts.assertEquals(err.getContextValue('vendorType'), 'request_error');
    asserts.assertEquals(err.getContextValue('requestId'), 'req_err');
    asserts.assertEquals(err.getContextValue('fieldErrors'), [
      { field: 'name', message: 'is required' },
    ]);
    asserts.assertStringIncludes(
      err.message,
      'Invalid request. (invalid_field)',
    );
  });

  it('maps each status to its code', async () => {
    const cases: [number, string, string][] = [
      [401, 'authentication_malformed', 'AUTH_FAILED'],
      [403, 'forbidden', 'FORBIDDEN'],
      [404, 'not_found', 'NOT_FOUND'],
      [409, 'customer_already_exists', 'CONFLICT'],
      [422, 'invalid_field', 'INVALID_REQUEST'],
      [429, 'too_many_requests', 'RATE_LIMITED'],
      [500, 'internal_error', 'SERVICE_UNAVAILABLE'],
      [418, 'teapot', 'UNKNOWN_ERROR'],
    ];
    for (const [status, vendorCode, code] of cases) {
      const err = await rejects(fail(status, vendorCode, 'nope'), status);
      asserts.assertEquals(err.code, code, String(status));
      asserts.assertEquals(err.getContextValue('vendorCode'), vendorCode);
    }
  });

  it('survives a non-JSON error body', async () => {
    const err = await rejects('<html>502 Bad Gateway</html>', 502);
    asserts.assertEquals(err.code, 'SERVICE_UNAVAILABLE');
    asserts.assertEquals(err.transient, true);
    asserts.assertStringIncludes(err.message, 'no detail');
  });

  it('reports Retry-After on a 429', async () => {
    const c = client(fail(429, 'too_many_requests', 'slow down'), 429);
    c.setResponse(fail(429, 'too_many_requests', 'slow down'), 429, {
      'retry-after': '60',
    });
    const err = await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 60);
  });

  it('maps a success body that fails validation to RESPONSE_ERROR', async () => {
    for (const body of [{ data: { id: 'pro_01' } }, PRODUCT, page([])]) {
      const err = await rejects(body, 200);
      asserts.assertEquals(err.code, 'RESPONSE_ERROR');
    }
  });

  it('maps a list body without pagination to RESPONSE_ERROR', async () => {
    const c = client({ data: [PRODUCT], meta: META });
    const err = await asserts.assertRejects(
      () => c.listProducts(),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'RESPONSE_ERROR');
  });

  it('never puts the API key into an error', async () => {
    const err = await rejects(fail(401, 'invalid_token', 'bad key'), 401);
    asserts.assertEquals(
      JSON.stringify(err.toJSON()).includes(AUTH.token),
      false,
    );
  });
});

describe('Paddle — transport failures', () => {
  it('throws a transient TIMEOUT when no answer arrives within the timeout', async () => {
    const c = new MockPaddle({ auth: AUTH, timeout: 1 });
    c['_fetch'] = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(init.signal!.reason));
      });
    const err = await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'TIMEOUT');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('timeoutSeconds'), 1);
  });

  it('throws a transient NETWORK_ERROR when fetch itself fails', async () => {
    const c = client();
    c['_fetch'] = () => Promise.reject(new TypeError('error sending request'));
    const err = await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'NETWORK_ERROR');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(
      JSON.stringify(err.toJSON()).includes(AUTH.token),
      false,
    );
  });
});

describe('Paddle — maxRetryWait (RESTler retries once)', () => {
  class RetryingMock extends MockPaddle {
    public slept: number[] = [];
    protected override _sleep(ms: number): Promise<void> {
      this.slept.push(ms);
      return Promise.resolve();
    }
  }

  it('waits the hinted time and succeeds on the second attempt', async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 60 });
    c.setResponse(one(PRODUCT));
    let calls = 0;
    const ok = c['_fetch'];
    c['_fetch'] = (input, init) => {
      calls++;
      return calls === 1
        ? Promise.resolve(
          new Response(JSON.stringify(fail(429, 'too_many_requests', 'x')), {
            status: 429,
            headers: { 'content-type': 'application/json', 'retry-after': '2' },
          }),
        )
        : ok(input, init);
    };
    const product = await c.getProduct('pro_01');
    asserts.assertEquals(product.id, 'pro_01');
    asserts.assertEquals(calls, 2);
    asserts.assertEquals(c.slept, [2000]);
  });

  it("surfaces an exhausted retry as this connect's RATE_LIMITED, with retried: true", async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 60 });
    c.setResponse(fail(429, 'too_many_requests', 'still'), 429, {
      'retry-after': '1',
    });
    const err = await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('retried'), true);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 1);
    asserts.assertEquals(c.slept, [1000]);
  });

  it('refuses to wait longer than the cap and throws immediately, retried: false', async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 5 });
    c.setResponse(fail(429, 'too_many_requests', 'long'), 429, {
      'retry-after': '60',
    });
    const err = await asserts.assertRejects(
      () => c.getProduct('pro_01'),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retried'), false);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 60);
    asserts.assertEquals(c.slept, []);
  });
});

describe('Paddle — verifyWebhook', () => {
  const SECRET = 'pdl_ntfset_01abc_secretvalue';
  const NOW = 1_767_225_600_000; // 2026-01-01T00:00:00Z
  const TS = String(NOW / 1000);
  const BODY = JSON.stringify({ ...EVENT, notification_id: 'ntf_01' });

  const sign = (body: string, ts = TS, secret = SECRET) =>
    signHMAC(`${ts}:${body}`, secret);

  it('accepts a correctly signed event and returns it parsed', async () => {
    const h1 = await sign(BODY);
    const event = await Paddle.verifyWebhook({
      payload: BODY,
      headers: new Headers({ 'Paddle-Signature': `ts=${TS};h1=${h1}` }),
      secret: SECRET,
      nowMs: NOW,
    });
    asserts.assertEquals(event.event_type, 'transaction.completed');
    asserts.assertEquals(event.notification_id, 'ntf_01');
  });

  it('reads plain-record headers case-insensitively, or a bare signature', async () => {
    const h1 = await sign(BODY);
    await Paddle.verifyWebhook({
      payload: BODY,
      headers: { 'paddle-signature': [`ts=${TS};h1=${h1}`] },
      secret: SECRET,
      nowMs: NOW,
    });
    await Paddle.verifyWebhook({
      payload: BODY,
      signature: `ts=${TS};h1=${h1}`,
      secret: SECRET,
      nowMs: NOW,
    });
  });

  it('accepts any h1 during secret rotation', async () => {
    const old = await sign(BODY, TS, 'pdl_ntfset_old');
    const current = await sign(BODY);
    await Paddle.verifyWebhook({
      payload: BODY,
      signature: `ts=${TS};h1=${old};h1=${current}`,
      secret: SECRET,
      nowMs: NOW,
    });
  });

  it('rejects a tampered body, a wrong secret and a foreign scheme', async () => {
    const h1 = await sign(BODY);
    const attempts = [
      { payload: BODY.replace('txn', 'TXN'), signature: `ts=${TS};h1=${h1}` },
      {
        payload: BODY,
        signature: `ts=${TS};h1=${await sign(BODY, TS, 'pdl_ntfset_other')}`,
      },
      { payload: BODY, signature: `ts=${TS};h0=${h1};h1=deadbeef` },
    ];
    for (const attempt of attempts) {
      const err = await asserts.assertRejects(
        () => Paddle.verifyWebhook({ ...attempt, secret: SECRET, nowMs: NOW }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_SIGNATURE_INVALID');
    }
  });

  it('rejects a timestamp outside the tolerance, in either direction', async () => {
    for (const offset of [-6, 6]) {
      const ts = String(NOW / 1000 + offset);
      const err = await asserts.assertRejects(
        async () =>
          Paddle.verifyWebhook({
            payload: BODY,
            signature: `ts=${ts};h1=${await sign(BODY, ts)}`,
            secret: SECRET,
            nowMs: NOW,
          }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_TIMESTAMP_INVALID');
    }
    const ts = String(NOW / 1000 - 60);
    await Paddle.verifyWebhook({
      payload: BODY,
      signature: `ts=${ts};h1=${await sign(BODY, ts)}`,
      secret: SECRET,
      nowMs: NOW,
      toleranceSeconds: 120,
    });
  });

  it('rejects a missing or malformed header', async () => {
    const cases = [
      { headers: new Headers() },
      { signature: 'garbage' },
      { signature: `ts=${TS}` },
      { signature: 'h1=abc' },
    ];
    for (const extra of cases) {
      const err = await asserts.assertRejects(
        () =>
          Paddle.verifyWebhook({
            payload: BODY,
            secret: SECRET,
            nowMs: NOW,
            ...extra,
          }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'WEBHOOK_INVALID_HEADERS');
    }
    const err = await asserts.assertRejects(
      () =>
        Paddle.verifyWebhook({
          payload: BODY,
          signature: 'ts=soon;h1=abc',
          secret: SECRET,
          nowMs: NOW,
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'WEBHOOK_TIMESTAMP_INVALID');
  });

  it('rejects a blank secret before checking anything', async () => {
    const err = await asserts.assertRejects(
      () =>
        Paddle.verifyWebhook({
          payload: BODY,
          signature: `ts=${TS};h1=x`,
          secret: ' ',
        }),
      PaddleError,
    );
    asserts.assertEquals(err.code, 'REQUEST_VALIDATION_ERROR');
  });

  it('rejects a verified body that is not a Paddle event', async () => {
    for (const body of ['not json', '{"hello":"world"}']) {
      const err = await asserts.assertRejects(
        async () =>
          Paddle.verifyWebhook({
            payload: body,
            signature: `ts=${TS};h1=${await sign(body)}`,
            secret: SECRET,
            nowMs: NOW,
          }),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'RESPONSE_ERROR');
    }
  });

  it('builds the signed content as <ts>:<body>', () => {
    asserts.assertEquals(
      Paddle.webhookSignedContent('1700000000', '{"a":1}'),
      '1700000000:{"a":1}',
    );
  });
});

const env = envArgs();
const credentials = { apiKey: env.get('CONNECTOR_PADDLE_API_KEY') };
const liveTestsEnabled = Object.values(credentials).every((v) => !!v);

describe({
  name: 'Paddle — live',
  ignore: !liveTestsEnabled,
  bun: false,
  node: false,
  fn: () => {
    // Every call goes to the SANDBOX (the client default; a live key is
    // refused by the prefix check). Paddle never deletes catalog entities,
    // so the product and price made here are archived in `finally` and
    // stay in the sandbox dashboard — harmless there. Transactions,
    // subscriptions and refunds are NOT live-tested: they need a real
    // checkout with a test card, which this suite cannot drive.
    const paddle = () =>
      new Paddle({ auth: { type: 'BEARER', token: credentials.apiKey! } });

    it('round-trips a product and a price, then archives both', async () => {
      const c = paddle();
      asserts.assertEquals(c.environment, 'sandbox');
      const tag = Date.now().toString(36);
      const product = await c.createProduct({
        name: `tundra-connect live ${tag}`,
        tax_category: 'standard',
        custom_data: { suite: 'tundra-connect-live' },
      });
      let priceId: string | undefined;
      try {
        asserts.assertEquals((await c.getProduct(product.id)).id, product.id);
        const price = await c.createPrice({
          product_id: product.id,
          description: `live ${tag}`,
          unit_price: { amount: '1000', currency_code: 'USD' },
          billing_cycle: { interval: 'month', frequency: 1 },
        });
        priceId = price.id;
        asserts.assertEquals(price.unit_price.amount, '1000');
        const prices = await c.listPrices({ productId: [product.id] });
        asserts.assertEquals(prices.data.map((p) => p.id), [price.id]);
      } finally {
        if (priceId) await c.updatePrice(priceId, { status: 'archived' });
        await c.updateProduct(product.id, { status: 'archived' });
      }
      asserts.assertEquals((await c.getProduct(product.id)).status, 'archived');
    });

    it('reads every list endpoint with a one-item page', async () => {
      const c = paddle();
      for (
        const list of [
          () => c.listCustomers({ perPage: 1 }),
          () => c.listDiscounts({ perPage: 1 }),
          () => c.listTransactions({ perPage: 1 }),
          () => c.listSubscriptions({ perPage: 1 }),
          () => c.listAdjustments({ perPage: 1 }),
          () => c.listEvents({ perPage: 1 }),
        ]
      ) {
        const result = await list();
        asserts.assert(Array.isArray(result.data));
        asserts.assert(result.requestId.length > 0);
      }
    });

    it('answers an unknown id with NOT_FOUND', async () => {
      const err = await asserts.assertRejects(
        () => paddle().getProduct('pro_01h0000000000000000000000'),
        PaddleError,
      );
      asserts.assertEquals(err.code, 'NOT_FOUND');
      asserts.assert(err.getContextValue('requestId'));
    });
  },
});
