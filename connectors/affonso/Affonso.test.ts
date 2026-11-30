import * as asserts from '@asserts';
import { describe, it } from '@test';
import { envArgs } from '@utils';
import { signHMAC } from '@crypt';
import { Affonso, AFFONSO_API_BASE_URL } from './Affonso.ts';
import { AffonsoError } from './errors/mod.ts';

const AUTH = { type: 'BEARER' as const, token: 'sk_live_test_key' };

const AFFILIATE = {
  id: 'aff_1',
  name: 'Jane Smith',
  email: 'jane@example.com',
  tracking_id: 'jane-smith',
  source: 'api',
  partnership_status: 'APPROVED',
  onboarding_completed: false,
  group_id: null,
  created_at: '2024-01-25T09:15:00Z',
};

const REFERRAL = {
  id: 'ref_1',
  affiliate_id: 'aff_1',
  email: 'customer@example.com',
  customer_id: 'cus_1',
  external_user_id: null,
  subscription_id: null,
  status: 'customer',
  name: 'John Doe',
  metadata: null,
  created_at: '2024-01-20T15:30:00Z',
  converted_at: '2024-01-20T15:30:00Z',
};

const COMMISSION = {
  id: 'com_1',
  referral_id: 'ref_1',
  affiliate_id: 'aff_1',
  sale_amount: 99,
  sale_amount_currency: 'USD',
  commission_amount: 9.9,
  commission_currency: 'USD',
  status: 'ready_for_payment',
  sales_status: 'complete',
  hold_period_days: null,
  payment_intent_id: null,
  invoice_id: null,
  created_at: '2024-01-20T15:30:00Z',
  updated_at: '2024-01-20T15:30:00Z',
};

const PAYOUT = {
  id: 'pay_1',
  affiliateId: 'aff_1',
  invoiceNumber: 1001,
  amount: 150,
  status: 'pending',
  paymentMethod: 'paypal',
  paymentReference: null,
  processedAt: null,
  managedPayout: true,
  affiliate: { name: 'Jane Smith', email: 'jane@example.com' },
  createdAt: '2024-01-25T10:00:00Z',
  updatedAt: '2024-01-25T10:00:00Z',
};

const COUPON = {
  id: 'cpn_1',
  code: 'SAVE25',
  affiliate_id: 'aff_1',
  discount_type: 'percentage',
  discount_value: 25,
  duration: 'forever',
  duration_in_months: null,
  currency: null,
  product_ids: [],
  provider: 'stripe',
  provider_coupon_id: 'promo_1',
  provider_promo_code_id: 'pc_1',
  provider_records: [{
    provider: 'stripe',
    provider_coupon_id: 'promo_1',
    provider_promo_code_id: 'pc_1',
    created_at: '2024-01-15T10:30:00Z',
  }],
  created_at: '2024-01-15T10:30:00Z',
  updated_at: null,
};

const CONVERSION = {
  id: 'com_9',
  referral_id: 'ref_1',
  affiliate_id: 'aff_1',
  sale_amount: 99,
  sale_amount_currency: 'USD',
  commission_amount: 29.7,
  commission_currency: 'USD',
  status: 'ready_for_payment',
  sales_status: 'complete',
  hold_period_days: null,
  payment_intent_id: null,
  invoice_id: null,
  earning_id: 'earn_1',
  earning_type: 'direct_commission',
  external_event_id: 'in_1',
  calculation_mode: 'auto',
  matched_incentive_id: 'inc_1',
  commission_created: true,
  activity_outcome: 'commission_created',
  created_at: '2026-06-22T12:00:00.000Z',
  updated_at: '2026-06-22T12:00:00.000Z',
};

const PROGRAM = {
  id: 'prog_1',
  name: 'Acme SaaS',
  slug: 'acme-saas',
  tagline: null,
  description: null,
  website_url: 'https://acme.com',
  access_mode: 'public',
  status: 'active',
  affiliate_links_enabled: true,
  logo_url: null,
  customer_information_visibility: 'hidden',
  default_referral_parameter: 'ref',
  created_at: '2024-01-10T08:00:00.000Z',
  updated_at: '2024-06-15T14:30:00.000Z',
  plan: { tier: 'growth', postbacks: true, groups_limit: 5 },
};

const ok = (data: unknown) => ({ success: true, data });
const page = (
  data: unknown[],
  pagination: Record<string, unknown> = {
    page: 1,
    limit: 50,
    total: data.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  },
) => ({ success: true, data, pagination });

type Recorded = {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

class MockAffonso extends Affonso {
  public request?: Recorded;
  public requests: Recorded[] = [];

  #record(input: RequestInfo | URL, init?: RequestInit): void {
    this.request = {
      url: String(input),
      method: init?.method,
      headers: init?.headers as Record<string, string> | undefined,
      body: init?.body as string | undefined,
    };
    this.requests.push(this.request);
  }

  setResponse(
    body: unknown,
    status = 200,
    headers: Record<string, string> = {},
  ): void {
    this._fetch = (input, init) => {
      this.#record(input, init);
      return Promise.resolve(
        new Response(typeof body === 'string' ? body : JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json', ...headers },
        }),
      );
    };
  }

  /** Serves `bodies` in order, one per request. */
  setResponses(bodies: unknown[]): void {
    const queue = [...bodies];
    this._fetch = (input, init) => {
      this.#record(input, init);
      return Promise.resolve(
        new Response(JSON.stringify(queue.shift()), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    };
  }

  get sentBody(): Record<string, unknown> {
    return JSON.parse(this.request!.body!);
  }

  get sentQuery(): URLSearchParams {
    return new URL(this.request!.url).searchParams;
  }
}

function client(body: unknown = ok(AFFILIATE), status = 200): MockAffonso {
  const c = new MockAffonso({ auth: AUTH });
  c.setResponse(body, status);
  return c;
}

async function rejects(
  fn: () => Promise<unknown>,
  code: string,
): Promise<AffonsoError> {
  const err = await asserts.assertRejects(fn, AffonsoError);
  asserts.assertEquals(err.code, code);
  return err;
}

describe('Affonso — configuration', () => {
  it('constructs with a Bearer API key', () => {
    asserts.assertEquals(client().vendor, 'Affonso');
  });

  it('targets the documented base URL and sends `Authorization: Bearer <key>`', async () => {
    const c = client();
    await c.getAffiliate('aff_1');
    asserts.assertEquals(
      c.request!.url,
      `${AFFONSO_API_BASE_URL}/affiliates/aff_1`,
    );
    const h = c.request!.headers ?? {};
    asserts.assertEquals(
      h['Authorization'] ?? h['authorization'],
      'Bearer sk_live_test_key',
    );
  });

  it('honours an explicit prefix', async () => {
    const c = new MockAffonso({ auth: { ...AUTH, prefix: 'Token' } });
    c.setResponse(ok(AFFILIATE));
    await c.getAffiliate('aff_1');
    const h = c.request!.headers ?? {};
    asserts.assertEquals(
      h['Authorization'] ?? h['authorization'],
      'Token sk_live_test_key',
    );
  });

  it('accepts a baseURL override', async () => {
    const c = new MockAffonso({ auth: AUTH, baseURL: 'https://proxy.test/v1' });
    c.setResponse(ok(PROGRAM));
    await c.getProgram();
    asserts.assertEquals(c.request!.url, 'https://proxy.test/v1/program');
  });

  it('rejects a missing, blank or non-Bearer API key', () => {
    for (
      const options of [
        {},
        { auth: { type: 'BEARER', token: '  ' } },
        { auth: { type: 'BASIC', username: 'u', password: 'p' } },
      ]
    ) {
      const err = asserts.assertThrows(
        () => new MockAffonso(options as unknown as { auth: typeof AUTH }),
        AffonsoError,
      );
      asserts.assertEquals(err.code, 'CONFIG_INVALID_API_KEY');
    }
  });
});

describe('Affonso — affiliates', () => {
  it('lists with filters mapped to the wire names, and normalizes pagination', async () => {
    const c = client(page([AFFILIATE], {
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    }));
    const result = await c.listAffiliates({
      page: 2,
      limit: 1,
      partnershipStatus: 'approved',
      search: 'jane',
      groupId: 'grp_1',
      sort: 'createdAt:desc',
      createdGte: '2024-01-01T00:00:00Z',
      expand: ['promoCodes', 'payoutMethod'],
    });
    const q = c.sentQuery;
    asserts.assertEquals(q.get('page'), '2');
    asserts.assertEquals(q.get('limit'), '1');
    asserts.assertEquals(q.get('partnership_status'), 'approved');
    asserts.assertEquals(q.get('search'), 'jane');
    asserts.assertEquals(q.get('group_id'), 'grp_1');
    asserts.assertEquals(q.get('sort'), 'createdAt:desc');
    asserts.assertEquals(q.get('createdGte'), '2024-01-01T00:00:00Z');
    asserts.assertEquals(q.get('expand'), 'promoCodes,payoutMethod');
    asserts.assertEquals(result.data[0]!.id, 'aff_1');
    asserts.assertEquals(result.pagination, {
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('rejects an out-of-range limit before sending', async () => {
    const c = client();
    await rejects(
      () => c.listAffiliates({ limit: 201 }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () => c.listAffiliates({ page: 0 }),
      'REQUEST_VALIDATION_ERROR',
    );
    asserts.assertEquals(c.request, undefined);
  });

  it('auto-pages until hasNextPage is false', async () => {
    const c = new MockAffonso({ auth: AUTH });
    c.setResponses([
      page([AFFILIATE], {
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      }),
      page([{ ...AFFILIATE, id: 'aff_2' }], {
        page: 2,
        limit: 1,
        total: 2,
        totalPages: 2,
        hasNextPage: false,
        hasPrevPage: true,
      }),
    ]);
    const all = await Array.fromAsync(c.listAllAffiliates({ limit: 1 }));
    asserts.assertEquals(all.map((a) => a.id), ['aff_1', 'aff_2']);
    asserts.assertEquals(c.requests.length, 2);
    asserts.assertEquals(
      new URL(c.requests[1]!.url).searchParams.get('page'),
      '2',
    );
  });

  it('stops auto-paging at maxPages', async () => {
    const c = new MockAffonso({ auth: AUTH });
    const endless = page([AFFILIATE], {
      page: 1,
      limit: 1,
      total: 99,
      totalPages: 99,
      hasNextPage: true,
      hasPrevPage: false,
    });
    c.setResponses([endless, endless, endless]);
    const all = await Array.fromAsync(
      c.listAllAffiliates({ limit: 1, maxPages: 2 }),
    );
    asserts.assertEquals(all.length, 2);
  });

  it('gets one affiliate with expansions', async () => {
    const c = client(ok({
      ...AFFILIATE,
      payoutMethod: { type: 'paypal', details: { email: 'jane@example.com' } },
      promoCodes: [{ code: 'JANE25', coupon_id: 'c_1' }],
    }));
    const a = await c.getAffiliate('aff_1', { expand: ['payoutMethod'] });
    asserts.assertEquals(c.sentQuery.get('expand'), 'payoutMethod');
    asserts.assertEquals(a.payoutMethod?.type, 'paypal');
    asserts.assertEquals(a.promoCodes?.[0]?.code, 'JANE25');
  });

  it('URL-encodes path ids and refuses a blank one', async () => {
    const c = client();
    await c.getAffiliate('a/b c');
    asserts.assertStringIncludes(c.request!.url, '/affiliates/a%2Fb%20c');
    c.request = undefined;
    await rejects(() => c.getAffiliate(' '), 'REQUEST_VALIDATION_ERROR');
    asserts.assertEquals(c.request, undefined);
  });

  it('creates an affiliate', async () => {
    const c = client(
      ok({ ...AFFILIATE, external_user_id: 'u_1', metadata: { plan: 'pro' } }),
      201,
    );
    const a = await c.createAffiliate({
      name: 'Jane Smith',
      email: 'jane@example.com',
      status: 'pending',
      payout_method: 'paypal',
      payout_details: { email: 'jane@example.com' },
      external_user_id: 'u_1',
      metadata: { plan: 'pro' },
    });
    asserts.assertEquals(c.request!.method, 'POST');
    asserts.assertEquals(c.sentBody.status, 'pending');
    asserts.assertEquals(c.sentBody.payout_details, {
      email: 'jane@example.com',
    });
    asserts.assertEquals(a.metadata, { plan: 'pro' });
  });

  it('rejects a bad create locally — bad email, bad tracking id, unknown field', async () => {
    const c = client();
    for (
      const bad of [
        { name: 'J', email: 'nope' },
        { name: 'J', email: 'j@x.com', tracking_id: 'Has Spaces' },
        { name: 'J', email: 'j@x.com', unknown_field: 1 },
        { name: '', email: 'j@x.com' },
      ]
    ) {
      await rejects(
        () => c.createAffiliate(bad as never),
        'REQUEST_VALIDATION_ERROR',
      );
    }
    asserts.assertEquals(c.request, undefined);
  });

  it('updates with PUT and allows null to clear', async () => {
    const c = client();
    await c.updateAffiliate('aff_1', {
      group_id: null,
      metadata: null,
      status: 'approved',
    });
    asserts.assertEquals(c.request!.method, 'PUT');
    asserts.assertEquals(c.sentBody, {
      group_id: null,
      metadata: null,
      status: 'approved',
    });
  });

  it('deletes, accepting the `{ success, message }` body', async () => {
    const c = client({
      success: true,
      message: 'Affiliate deleted successfully',
    });
    await c.deleteAffiliate('aff_1');
    asserts.assertEquals(c.request!.method, 'DELETE');
  });

  it('mints a portal token', async () => {
    const c = client(ok({
      token: 'eyJ',
      portalUrl: 'https://acme.affonso.io/auth/token?token=eyJ',
      expiresAt: '2026-04-19T12:05:00.000Z',
    }));
    const t = await c.createPortalToken('aff_1');
    asserts.assertEquals(c.request!.method, 'POST');
    asserts.assert(c.request!.url.endsWith('/affiliates/aff_1/portal-token'));
    asserts.assertEquals(t.token, 'eyJ');
  });
});

describe('Affonso — referrals', () => {
  it('lists with cursor filters and returns hasMore', async () => {
    const c = client({ success: true, data: [REFERRAL], has_more: true });
    const result = await c.listReferrals({
      limit: 5,
      startingAfter: 'ref_0',
      affiliateId: 'aff_1',
      externalUserId: 'u_1',
      order: 'asc',
      status: 'customer',
      createdLte: '2024-12-31T23:59:59Z',
      expandAffiliate: true,
    });
    const q = c.sentQuery;
    asserts.assertEquals(q.get('limit'), '5');
    asserts.assertEquals(q.get('starting_after'), 'ref_0');
    asserts.assertEquals(q.get('affiliate_id'), 'aff_1');
    asserts.assertEquals(q.get('external_user_id'), 'u_1');
    asserts.assertEquals(q.get('order'), 'asc');
    asserts.assertEquals(q.get('status'), 'customer');
    asserts.assertEquals(q.get('created_lte'), '2024-12-31T23:59:59Z');
    asserts.assertEquals(q.get('expand'), 'affiliate');
    asserts.assertEquals(result.hasMore, true);
    asserts.assertEquals(result.data[0]!.id, 'ref_1');
  });

  it('rejects a limit over 100 (the referral maximum)', async () => {
    const c = client();
    await rejects(
      () => c.listReferrals({ limit: 101 }),
      'REQUEST_VALIDATION_ERROR',
    );
  });

  it('auto-pages by passing the last id as starting_after', async () => {
    const c = new MockAffonso({ auth: AUTH });
    c.setResponses([
      {
        success: true,
        data: [REFERRAL, { ...REFERRAL, id: 'ref_2' }],
        has_more: true,
      },
      { success: true, data: [{ ...REFERRAL, id: 'ref_3' }], has_more: false },
    ]);
    const all = await Array.fromAsync(c.listAllReferrals({ limit: 2 }));
    asserts.assertEquals(all.map((r) => r.id), ['ref_1', 'ref_2', 'ref_3']);
    asserts.assertEquals(
      new URL(c.requests[0]!.url).searchParams.get('starting_after'),
      null,
    );
    asserts.assertEquals(
      new URL(c.requests[1]!.url).searchParams.get('starting_after'),
      'ref_2',
    );
  });

  it('gets one with the affiliate and stats', async () => {
    const c = client(ok({
      ...REFERRAL,
      affiliate: AFFILIATE,
      stats: {
        total_revenue: 297,
        total_commission: 29.7,
        total_orders: 3,
        last_order_at: '2024-01-25T10:00:00Z',
      },
    }));
    const r = await c.getReferral('ref_1', {
      expandAffiliate: true,
      includeStats: true,
    });
    asserts.assertEquals(c.sentQuery.get('expand'), 'affiliate');
    asserts.assertEquals(c.sentQuery.get('include'), 'stats');
    asserts.assertEquals(r.stats?.total_orders, 3);
    asserts.assertEquals(r.affiliate?.id, 'aff_1');
  });

  it('creates, updates and deletes', async () => {
    const c = client(ok(REFERRAL), 201);
    await c.createReferral({
      affiliate_id: 'aff_1',
      email: 'customer@example.com',
      status: 'customer',
    });
    asserts.assertEquals(c.sentBody.affiliate_id, 'aff_1');

    c.setResponse(ok({ ...REFERRAL, external_user_id: undefined }));
    await c.updateReferral('ref_1', { customer_id: null, status: 'active' });
    asserts.assertEquals(c.request!.method, 'PUT');
    asserts.assertEquals(c.sentBody, { customer_id: null, status: 'active' });

    c.setResponse(ok({ id: 'ref_1', deleted: true }));
    await c.deleteReferral('ref_1');
    asserts.assertEquals(c.request!.method, 'DELETE');
  });

  it('rejects an unknown referral status locally', async () => {
    const c = client();
    await rejects(
      () =>
        c.createReferral({
          affiliate_id: 'a',
          email: 'x@y.com',
          status: 'click' as never,
        }),
      'REQUEST_VALIDATION_ERROR',
    );
  });
});

describe('Affonso — commissions', () => {
  it('lists, normalizing snake_case pagination', async () => {
    const c = client(page([COMMISSION], {
      page: 1,
      limit: 10,
      total: 50,
      total_pages: 5,
      has_next_page: true,
      has_prev_page: false,
    }));
    const result = await c.listCommissions({
      status: 'ready_for_payment',
      salesStatus: 'complete',
      referralId: 'ref_1',
      expand: ['affiliate', 'referral'],
    });
    asserts.assertEquals(c.sentQuery.get('sales_status'), 'complete');
    asserts.assertEquals(c.sentQuery.get('referral_id'), 'ref_1');
    asserts.assertEquals(c.sentQuery.get('expand'), 'affiliate,referral');
    asserts.assertEquals(result.pagination.totalPages, 5);
    asserts.assertEquals(result.pagination.hasNextPage, true);
  });

  it('derives pagination flags when the vendor sends only page/limit/total', async () => {
    const c = client(page([COMMISSION], { page: 2, limit: 10, total: 25 }));
    const { pagination } = await c.listCommissions();
    asserts.assertEquals(pagination, {
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('accepts every reported status, including the system-managed ones', async () => {
    const c = client(ok({ ...COMMISSION, status: 'processing_payout' }));
    asserts.assertEquals(
      (await c.getCommission('com_1')).status,
      'processing_payout',
    );
  });

  it('creates a manual commission and a bonus', async () => {
    const c = client(ok(COMMISSION), 201);
    await c.createCommission({
      referral_id: 'ref_1',
      sale_amount: 99,
      commission_amount: 0,
      hold_period_days: 30,
    });
    asserts.assertEquals(c.sentBody.commission_amount, 0);

    c.setResponse(
      ok({
        id: 'earn_1',
        affiliate_id: 'aff_1',
        amount: 50,
        currency: 'USD',
        earning_type: 'bonus',
        status: 'ready_for_payment',
        incentive_type: 'commission',
        hold_period_days: null,
        note: 'Q3',
        created_at: '2024-01-20T15:30:00Z',
        updated_at: '2024-01-20T15:30:00Z',
      }),
      201,
    );
    const bonus = await c.createBonus({
      affiliate_id: 'aff_1',
      amount: 50,
      note: 'Q3',
    });
    asserts.assert(c.request!.url.endsWith('/commissions/bonus'));
    asserts.assertEquals(bonus.earning_type, 'bonus');
  });

  it('rejects a negative commission, a non-positive sale and a zero bonus', async () => {
    const c = client();
    await rejects(
      () =>
        c.createCommission({
          referral_id: 'r',
          sale_amount: 10,
          commission_amount: -1,
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () =>
        c.createCommission({
          referral_id: 'r',
          sale_amount: 0,
          commission_amount: 1,
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () => c.createBonus({ affiliate_id: 'a', amount: 0 }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () =>
        c.createBonus(
          { affiliate_id: 'a', amount: 5, sale_amount: 1 } as never,
        ),
      'REQUEST_VALIDATION_ERROR',
    );
  });

  it('updates and deletes', async () => {
    const c = client(ok(COMMISSION));
    await c.updateCommission('com_1', { status: 'declined' });
    asserts.assertEquals(c.request!.method, 'PUT');
    c.setResponse({
      success: true,
      message: 'Commission deleted successfully',
    });
    await c.deleteCommission('com_1');
    asserts.assertEquals(c.request!.method, 'DELETE');
  });
});

describe('Affonso — payouts', () => {
  it('lists with camelCase filters', async () => {
    const c = client(page([PAYOUT]));
    await c.listPayouts({
      status: 'pending',
      affiliateId: 'aff_1',
      sort: 'amount:asc',
      dateFrom: '2024-01-01',
      dateTo: '2024-12-31',
    });
    const q = c.sentQuery;
    asserts.assertEquals(q.get('affiliateId'), 'aff_1');
    asserts.assertEquals(q.get('dateFrom'), '2024-01-01');
    asserts.assertEquals(q.get('dateTo'), '2024-12-31');
    asserts.assertEquals(q.get('sort'), 'amount:asc');
  });

  it('gets one with its transactions', async () => {
    const c = client(ok({
      ...PAYOUT,
      transactions: [{
        id: 'txn_1',
        amount: 50,
        commission: {
          id: 'com_1',
          amount: 100,
          commissionAmount: 50,
          createdAt: '2024-01-20T10:00:00Z',
        },
        createdAt: '2024-01-25T10:00:00Z',
      }],
    }));
    const payout = await c.getPayout('pay_1');
    asserts.assertEquals(
      payout.transactions?.[0]?.commission?.commissionAmount,
      50,
    );
  });

  it('updates the status', async () => {
    const c = client(
      ok({
        ...PAYOUT,
        status: 'completed',
        processedAt: '2024-01-25T14:30:00Z',
      }),
    );
    const p = await c.updatePayout('pay_1', {
      status: 'completed',
      paymentReference: 'PP-1',
    });
    asserts.assertEquals(c.sentBody, {
      status: 'completed',
      paymentReference: 'PP-1',
    });
    asserts.assertEquals(p.status, 'completed');
  });

  it('requires a status on update', async () => {
    const c = client();
    await rejects(
      () => c.updatePayout('pay_1', { paymentReference: 'x' } as never),
      'REQUEST_VALIDATION_ERROR',
    );
  });
});

describe('Affonso — coupons', () => {
  it('lists and gets', async () => {
    const c = client(page([COUPON]));
    const { data } = await c.listCoupons({
      affiliateId: 'aff_1',
      sort: 'code:asc',
      expandAffiliate: true,
    });
    asserts.assertEquals(c.sentQuery.get('expand'), 'affiliate');
    asserts.assertEquals(data[0]!.code, 'SAVE25');
    c.setResponse(ok(COUPON));
    asserts.assertEquals((await c.getCoupon('cpn_1')).id, 'cpn_1');
  });

  it('creates a coupon', async () => {
    const c = client(ok(COUPON), 201);
    await c.createCoupon({
      affiliate_id: 'aff_1',
      code: 'save25',
      discount_type: 'percentage',
      discount_value: 25,
      duration: 'repeating',
      duration_in_months: 3,
    });
    asserts.assertEquals(c.sentBody.duration_in_months, 3);
  });

  it('enforces the cross-field rules locally', async () => {
    const c = client();
    const base = { affiliate_id: 'aff_1', code: 'X' } as const;
    await rejects(
      () =>
        c.createCoupon({
          ...base,
          discount_type: 'percentage',
          discount_value: 10,
          duration: 'repeating',
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () =>
        c.createCoupon({
          ...base,
          discount_type: 'fixed',
          discount_value: 10,
          duration: 'once',
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () =>
        c.createCoupon({
          ...base,
          discount_type: 'percentage',
          discount_value: 101,
          duration: 'once',
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () =>
        c.createCoupon({
          ...base,
          code: 'NO SPACES',
          discount_type: 'percentage',
          discount_value: 1,
          duration: 'once',
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    asserts.assertEquals(c.request, undefined);
  });

  it('deletes', async () => {
    const c = client(ok({ id: 'cpn_1', deleted: true }));
    await c.deleteCoupon('cpn_1');
    asserts.assertEquals(c.request!.method, 'DELETE');
  });
});

describe('Affonso — server-side tracking', () => {
  it('tracks a click with camelCase fields', async () => {
    const c = client(
      ok({
        id: 'clk_1',
        trackingId: 'jane-smith',
        createdAt: '2024-01-25T12:00:00Z',
      }),
      201,
    );
    const click = await c.trackClick({
      trackingId: 'jane-smith',
      utmSource: 'newsletter',
      gclid: 'g',
    });
    asserts.assert(c.request!.url.endsWith('/clicks'));
    asserts.assertEquals(c.sentBody, {
      trackingId: 'jane-smith',
      utmSource: 'newsletter',
      gclid: 'g',
    });
    asserts.assertEquals(click.id, 'clk_1');
  });

  it('records a signup — and accepts the slim idempotent-replay body', async () => {
    const c = client(ok({
      id: 'clk_1',
      affiliate_id: 'aff_1',
      email: 'jane@example.com',
      status: 'lead',
      name: 'Jane',
      created_at: '2026-01-25T11:55:00Z',
      converted_at: null,
    }));
    const lead = await c.recordSignup({
      click_id: 'clk_1',
      email: 'jane@example.com',
    });
    asserts.assertEquals(lead.status, 'lead');
  });

  it('requires email or external_user_id on a signup', async () => {
    const c = client();
    await rejects(
      () => c.recordSignup({ click_id: 'clk_1' }),
      'REQUEST_VALIDATION_ERROR',
    );
    asserts.assertEquals(c.request, undefined);
  });

  it('creates a conversion', async () => {
    const c = client(ok(CONVERSION), 201);
    const conv = await c.createConversion({
      customer_id: 'cus_1',
      sale_amount: 99,
      external_event_id: 'in_1',
      is_subscription: true,
      interval: 'monthly',
      price_ids: ['price_1'],
    });
    asserts.assertEquals(c.sentBody.external_event_id, 'in_1');
    asserts.assertEquals(conv.commission_created, true);
  });

  it('requires a referral identifier and an external_event_id', async () => {
    const c = client();
    await rejects(
      () =>
        c.createConversion({
          email: 'x@y.com',
          sale_amount: 1,
          external_event_id: 'e',
        }),
      'REQUEST_VALIDATION_ERROR',
    );
    await rejects(
      () => c.createConversion({ customer_id: 'c', sale_amount: 1 } as never),
      'REQUEST_VALIDATION_ERROR',
    );
    asserts.assertEquals(c.request, undefined);
  });

  it('accepts a conversion that created no earning', async () => {
    const c = client(ok({
      ...CONVERSION,
      commission_amount: 0,
      commission_currency: null,
      earning_id: null,
      earning_type: null,
      status: 'pending',
      commission_created: false,
      activity_outcome: 'sale_recorded',
    }));
    const conv = await c.createConversion({
      referral_id: 'clk_1',
      sale_amount: 5,
      external_event_id: 'e',
    });
    asserts.assertEquals(conv.commission_currency, null);
  });

  it('refunds a conversion — full refund sends an empty body', async () => {
    const c = client(
      ok({
        ...CONVERSION,
        sales_status: 'refunded',
        status: 'refunded',
        matched_incentive_id: null,
      }),
    );
    const conv = await c.refundConversion('com_9');
    asserts.assert(c.request!.url.endsWith('/conversions/com_9/refund'));
    asserts.assertEquals(c.sentBody, {});
    asserts.assertEquals(conv.sales_status, 'refunded');
  });
});

describe('Affonso — program', () => {
  it('reads the program', async () => {
    const c = client(ok(PROGRAM));
    const program = await c.getProgram();
    asserts.assertEquals(program.plan.tier, 'growth');
  });
});

describe('Affonso — error mapping', () => {
  const cases: [number, string, string][] = [
    [400, 'INVALID_REQUEST', 'VALIDATION_ERROR'],
    [401, 'AUTH_FAILED', 'INVALID_API_KEY'],
    [403, 'FORBIDDEN', 'INSUFFICIENT_PERMISSIONS'],
    [404, 'NOT_FOUND', 'NOT_FOUND'],
    [409, 'CONFLICT', 'DUPLICATE_ERROR'],
    [422, 'INVALID_REQUEST', 'VALIDATION_ERROR'],
    [429, 'RATE_LIMITED', 'RATE_LIMIT_EXCEEDED'],
    [500, 'SERVICE_UNAVAILABLE', 'INTERNAL_ERROR'],
    [502, 'SERVICE_UNAVAILABLE', 'PROVIDER_ERROR'],
  ];

  for (const [status, expected, vendorCode] of cases) {
    it(`maps HTTP ${status} to ${expected}`, async () => {
      const c = client(
        { success: false, error: { code: vendorCode, message: 'nope' } },
        status,
      );
      const err = await rejects(() => c.getAffiliate('aff_1'), expected);
      asserts.assertEquals(err.getContextValue('vendorCode'), vendorCode);
      asserts.assertEquals(err.getContextValue('status'), status);
    });
  }

  it('keeps per-field validation issues', async () => {
    const c = client({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'At least one of email or external_user_id is required',
        issues: {
          email: ['At least one of email or external_user_id is required'],
        },
      },
    }, 400);
    const err = await rejects(
      () => c.recordSignup({ click_id: 'c', email: 'a@b.co' }),
      'INVALID_REQUEST',
    );
    asserts.assert(err.getContextValue('issues'));
  });

  it('treats a 2xx body that says success: false as a failure', async () => {
    const c = client(
      { success: false, error: { code: 'WEIRD', message: 'x' } },
      200,
    );
    const err = await rejects(() => c.getAffiliate('aff_1'), 'UNKNOWN_ERROR');
    asserts.assertEquals(err.getContextValue('vendorCode'), 'WEIRD');
  });

  it('falls back to UNKNOWN_ERROR for an unmapped 4xx', async () => {
    await rejects(
      () =>
        client({ success: false, error: { code: 'X', message: 'y' } }, 418)
          .getAffiliate('a'),
      'UNKNOWN_ERROR',
    );
  });

  it('survives a failure body that is not the documented envelope', async () => {
    const c = client('<html>502 Bad Gateway</html>', 502);
    const err = await rejects(
      () => c.getAffiliate('aff_1'),
      'SERVICE_UNAVAILABLE',
    );
    asserts.assertEquals(err.getContextValue('vendorCode'), undefined);
  });

  it('raises RESPONSE_ERROR when a success body fails validation', async () => {
    await rejects(
      () => client(ok({ id: 'aff_1' })).getAffiliate('aff_1'),
      'RESPONSE_ERROR',
    );
    await rejects(
      () => client(AFFILIATE).getAffiliate('aff_1'),
      'RESPONSE_ERROR',
    );
  });

  it('uses the body retryAfter when a 429 carries no header hint', async () => {
    const c = client({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
        retryAfter: 30,
      },
    }, 429);
    const err = await rejects(() => c.getAffiliate('aff_1'), 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 30);
  });

  it('prefers the Retry-After header over the body', async () => {
    const c = new MockAffonso({ auth: AUTH });
    c.setResponse(
      {
        success: false,
        error: { code: 'RATE_LIMIT_EXCEEDED', message: 'x', retryAfter: 30 },
      },
      429,
      { 'retry-after': '12' },
    );
    const err = await rejects(() => c.getAffiliate('aff_1'), 'RATE_LIMITED');
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 12);
  });

  it('maps a bodiless 429 to RATE_LIMITED by status', async () => {
    const c = new MockAffonso({ auth: AUTH });
    c['_fetch'] = () => Promise.resolve(new Response(null, { status: 429 }));
    await rejects(() => c.getAffiliate('aff_1'), 'RATE_LIMITED');
  });

  it('never leaks the API key into a mapped vendor error', async () => {
    const c = client({
      success: false,
      error: { code: 'INVALID_API_KEY', message: 'bad' },
    }, 401);
    const err = await rejects(() => c.getAffiliate('aff_1'), 'AUTH_FAILED');
    asserts.assert(!JSON.stringify(err.toJSON()).includes(AUTH.token));
  });
});

describe('Affonso — transport failures', () => {
  it('throws a transient TIMEOUT when no answer arrives in time', async () => {
    const c = new MockAffonso({ auth: AUTH, timeout: 1 });
    c['_fetch'] = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(init.signal!.reason));
      });
    const err = await rejects(() => c.getProgram(), 'TIMEOUT');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('timeoutSeconds'), 1);
  });

  it('throws a transient NETWORK_ERROR when fetch itself fails', async () => {
    const c = client();
    c['_fetch'] = () => Promise.reject(new TypeError('error sending request'));
    const err = await rejects(() => c.getProgram(), 'NETWORK_ERROR');
    asserts.assertEquals(err.transient, true);
    asserts.assert(!JSON.stringify(err.toJSON()).includes(AUTH.token));
  });

  it('flags a 5xx as transient and a refusal as not', async () => {
    const outage = await rejects(
      () => client('<html>503</html>', 503).getProgram(),
      'SERVICE_UNAVAILABLE',
    );
    asserts.assertEquals(outage.transient, true);
    const refusal = await rejects(
      () =>
        client({
          success: false,
          error: { code: 'INVALID_API_KEY', message: 'x' },
        }, 401).getProgram(),
      'AUTH_FAILED',
    );
    asserts.assertEquals(refusal.transient, false);
  });
});

describe('Affonso — maxRetryWait (RESTler retries once)', () => {
  class RetryingMock extends MockAffonso {
    public slept: number[] = [];
    protected override _sleep(ms: number): Promise<void> {
      this.slept.push(ms);
      return Promise.resolve();
    }
  }
  const throttled = {
    success: false,
    error: { code: 'RATE_LIMIT_EXCEEDED', message: 'slow down' },
  };

  it('waits the hinted time and succeeds on the second attempt', async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 60 });
    let calls = 0;
    c['_fetch'] = () => {
      calls++;
      return Promise.resolve(
        calls === 1
          ? new Response(JSON.stringify(throttled), {
            status: 429,
            headers: { 'content-type': 'application/json', 'retry-after': '2' },
          })
          : new Response(JSON.stringify(ok(PROGRAM)), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      );
    };
    const program = await c.getProgram();
    asserts.assertEquals(program.id, 'prog_1');
    asserts.assertEquals(calls, 2);
    asserts.assertEquals(c.slept, [2000]);
  });

  it("surfaces an exhausted retry as this connect's RATE_LIMITED, with retried: true", async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 60 });
    c.setResponse(throttled, 429, { 'retry-after': '1' });
    const err = await rejects(() => c.getProgram(), 'RATE_LIMITED');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('retried'), true);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 1);
    asserts.assertEquals(c.slept, [1000]);
  });

  it('refuses to wait longer than the cap and throws immediately, retried: false', async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 5 });
    c.setResponse(throttled, 429, { 'retry-after': '120' });
    const err = await rejects(() => c.getProgram(), 'RATE_LIMITED');
    asserts.assertEquals(err.transient, true);
    asserts.assertEquals(err.getContextValue('retried'), false);
    asserts.assertEquals(err.getContextValue('retryAfterSeconds'), 120);
    asserts.assertEquals(c.slept, []);
  });

  it('rewraps the exhausted retry on a delete too (no direct-call path leaks)', async () => {
    const c = new RetryingMock({ auth: AUTH, maxRetryWait: 60 });
    c.setResponse(throttled, 429, { 'retry-after': '1' });
    await rejects(() => c.deleteCoupon('cpn_1'), 'RATE_LIMITED');
  });
});

describe('Affonso — verifyWebhook', () => {
  const SECRET =
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const NOW_MS = 1_704_067_200_000;
  const TS = String(NOW_MS / 1000);
  const EVENT = {
    id: 'evt_1',
    type: 'referral.converted',
    createdAt: '2024-01-01T00:00:00.000Z',
    data: { referralId: 'ref_1', affiliateId: 'aff_1', status: 'CUSTOMER' },
  };
  const RAW = JSON.stringify(EVENT);
  const sign = (ts: string, body: string, secret = SECRET) =>
    signHMAC(`${ts}.${body}`, secret);

  it('accepts a correctly signed delivery and returns the event', async () => {
    const event = await client().verifyWebhook({
      payload: RAW,
      headers: {
        'X-Affonso-Timestamp': TS,
        'X-Affonso-Signature': await sign(TS, RAW),
      },
      secret: SECRET,
      nowMs: NOW_MS,
    });
    asserts.assertEquals(event.type, 'referral.converted');
    asserts.assertEquals(event.data.referralId, 'ref_1');
  });

  it('reads a Headers instance, and tolerates an uppercase hex signature', async () => {
    const headers = new Headers({
      'x-affonso-timestamp': TS,
      'x-affonso-signature': (await sign(TS, RAW)).toUpperCase(),
    });
    const event = await client().verifyWebhook({
      payload: RAW,
      headers,
      secret: SECRET,
      nowMs: NOW_MS,
    });
    asserts.assertEquals(event.id, 'evt_1');
  });

  it('uses the secret as a UTF-8 string, not hex-decoded bytes', async () => {
    // The documented pitfall: an HMAC keyed by the decoded bytes must FAIL.
    const keyBytes = new Uint8Array(
      SECRET.match(/../g)!.map((h) => parseInt(h, 16)),
    );
    const key = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = new Uint8Array(
      await crypto.subtle.sign(
        'HMAC',
        key,
        new TextEncoder().encode(`${TS}.${RAW}`),
      ),
    );
    const wrong = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join(
      '',
    );
    await rejects(
      () =>
        client().verifyWebhook({
          payload: RAW,
          headers: { 'x-affonso-timestamp': TS, 'x-affonso-signature': wrong },
          secret: SECRET,
          nowMs: NOW_MS,
        }),
      'WEBHOOK_SIGNATURE_INVALID',
    );
  });

  it('rejects a tampered body', async () => {
    await rejects(
      async () =>
        client().verifyWebhook({
          payload: RAW.replace('ref_1', 'ref_2'),
          headers: {
            'x-affonso-timestamp': TS,
            'x-affonso-signature': await sign(TS, RAW),
          },
          secret: SECRET,
          nowMs: NOW_MS,
        }),
      'WEBHOOK_SIGNATURE_INVALID',
    );
  });

  it('rejects missing headers', async () => {
    const err = await rejects(
      () =>
        client().verifyWebhook({
          payload: RAW,
          headers: { 'x-affonso-timestamp': TS },
          secret: SECRET,
          nowMs: NOW_MS,
        }),
      'WEBHOOK_INVALID_HEADERS',
    );
    asserts.assertStringIncludes(err.message, 'X-Affonso-Signature');
  });

  it('rejects a stale or future timestamp, and a non-numeric one', async () => {
    for (
      const ts of [
        String(NOW_MS / 1000 - 301),
        String(NOW_MS / 1000 + 301),
        '1704067200.5',
        'soon',
      ]
    ) {
      await rejects(
        async () =>
          client().verifyWebhook({
            payload: RAW,
            headers: {
              'x-affonso-timestamp': ts,
              'x-affonso-signature': await sign(ts, RAW),
            },
            secret: SECRET,
            nowMs: NOW_MS,
          }),
        'WEBHOOK_TIMESTAMP_INVALID',
      );
    }
  });

  it('honours a custom tolerance', async () => {
    const ts = String(NOW_MS / 1000 - 400);
    const event = await client().verifyWebhook({
      payload: RAW,
      headers: {
        'x-affonso-timestamp': ts,
        'x-affonso-signature': await sign(ts, RAW),
      },
      secret: SECRET,
      nowMs: NOW_MS,
      toleranceSeconds: 600,
    });
    asserts.assertEquals(event.id, 'evt_1');
  });

  it('rejects an empty secret', async () => {
    await rejects(
      () =>
        client().verifyWebhook({
          payload: RAW,
          headers: { 'x-affonso-timestamp': TS, 'x-affonso-signature': 'ab' },
          secret: '',
          nowMs: NOW_MS,
        }),
      'WEBHOOK_INVALID_SECRET',
    );
  });

  it('rejects a correctly signed body that is not an Affonso event', async () => {
    for (const body of ['not json', '{"hello":"world"}']) {
      await rejects(
        async () =>
          client().verifyWebhook({
            payload: body,
            headers: {
              'x-affonso-timestamp': TS,
              'x-affonso-signature': await sign(TS, body),
            },
            secret: SECRET,
            nowMs: NOW_MS,
          }),
        'RESPONSE_ERROR',
      );
    }
  });

  it('builds the signed content as `<timestamp>.<body>`', () => {
    asserts.assertEquals(Affonso.webhookSignedContent('1', '{}'), '1.{}');
  });
});

const env = envArgs();
const credentials = { apiKey: env.get('CONNECTOR_AFFONSO_API_KEY') };
const liveTestsEnabled = Object.values(credentials).every((v) => !!v);

describe({
  name: 'Affonso — live',
  ignore: !liveTestsEnabled,
  bun: false,
  node: false,
  fn: () => {
    // Read-only by design. Affonso has no sandbox (`sk_dev_` keys are
    // documented as "coming soon"), so every write would land in a real
    // program: creating an affiliate or referral can email people and fire
    // the account's webhooks, and deletes are irreversible. Nothing here
    // mutates.
    const c = () =>
      new Affonso({ auth: { type: 'BEARER', token: credentials.apiKey! } });

    it('reads the program', async () => {
      const program = await c().getProgram();
      asserts.assert(program.id);
    });

    it('lists one page of each resource and reads back the first item', async () => {
      const client = c();
      const affiliates = await client.listAffiliates({ limit: 1 });
      asserts.assert(Array.isArray(affiliates.data));
      if (affiliates.data[0]) {
        const a = await client.getAffiliate(affiliates.data[0].id);
        asserts.assertEquals(a.id, affiliates.data[0].id);
      }
      const referrals = await client.listReferrals({ limit: 1 });
      asserts.assert(Array.isArray(referrals.data));
      if (referrals.data[0]) {
        const r = await client.getReferral(referrals.data[0].id, {
          includeStats: true,
        });
        asserts.assertEquals(r.id, referrals.data[0].id);
      }
      asserts.assert(
        Array.isArray((await client.listCommissions({ limit: 1 })).data),
      );
      asserts.assert(
        Array.isArray((await client.listPayouts({ limit: 1 })).data),
      );
      asserts.assert(
        Array.isArray((await client.listCoupons({ limit: 1 })).data),
      );
    });

    it('maps a missing affiliate to NOT_FOUND', async () => {
      const err = await asserts.assertRejects(
        () => c().getAffiliate('tundra-connect-does-not-exist'),
        AffonsoError,
      );
      asserts.assertEquals(err.code, 'NOT_FOUND');
    });
  },
});
