import {
  type ResponseBody,
  RESTler,
  type RESTlerEndpoint,
  type RESTlerEvents,
  type RESTlerOptions,
  RESTlerRateLimitError,
  RESTlerRequestError,
  type RESTlerRequestOptions,
  type RESTlerResponse,
  RESTlerResponseValidationError,
  RESTlerTimeoutError,
} from '@restler';
import type { EventOptionKeys } from '@utils';
import { constantTimeEqual, signHMAC } from '@crypt';
import { type BaseGuardian, Guardian, type GuardianError } from '@guardian';
import { AffonsoError } from './errors/mod.ts';
import {
  type AffiliateExpand,
  type AffiliateSchema,
  AffiliateSchemaObject,
  type AffiliateStatusSchema,
  type BonusSchema,
  BonusSchemaObject,
  type ClickSchema,
  ClickSchemaObject,
  type CommissionExpand,
  type CommissionSchema,
  CommissionSchemaObject,
  type CommissionStatusSchema,
  type ConversionSchema,
  ConversionSchemaObject,
  type CouponSchema,
  CouponSchemaObject,
  type CreateAffiliateRequestSchema,
  CreateAffiliateRequestSchemaObject,
  type CreateBonusRequestSchema,
  CreateBonusRequestSchemaObject,
  type CreateCommissionRequestSchema,
  CreateCommissionRequestSchemaObject,
  type CreateConversionRequestSchema,
  CreateConversionRequestSchemaObject,
  type CreateCouponRequestSchema,
  CreateCouponRequestSchemaObject,
  type CreateReferralRequestSchema,
  CreateReferralRequestSchemaObject,
  ErrorResponseSchemaObject,
  type PaginationSchema,
  PaginationSchemaObject,
  type PayoutSchema,
  PayoutSchemaObject,
  type PayoutStatusSchema,
  type PortalTokenSchema,
  PortalTokenSchemaObject,
  type ProgramSchema,
  ProgramSchemaObject,
  type RecordSignupRequestSchema,
  RecordSignupRequestSchemaObject,
  type ReferralSchema,
  ReferralSchemaObject,
  type ReferralStatusSchema,
  type RefundConversionRequestSchema,
  RefundConversionRequestSchemaObject,
  type SalesStatusSchema,
  type TrackClickRequestSchema,
  TrackClickRequestSchemaObject,
  type UpdateAffiliateRequestSchema,
  UpdateAffiliateRequestSchemaObject,
  type UpdateCommissionRequestSchema,
  UpdateCommissionRequestSchemaObject,
  type UpdatePayoutRequestSchema,
  UpdatePayoutRequestSchemaObject,
  type UpdateReferralRequestSchema,
  UpdateReferralRequestSchemaObject,
  type WebhookEventSchema,
  WebhookEventSchemaObject,
} from './schema/mod.ts';

/** Affonso's REST API base URL. */
export const AFFONSO_API_BASE_URL = 'https://api.affonso.io/v1';

/** Page size the auto-paging iterators request when the caller gives none. */
export const DEFAULT_PAGE_SIZE = 100;

/**
 * Hard ceiling on how many pages an auto-paging iterator will fetch.
 * Termination normally comes from the vendor saying there is no next page;
 * this guards against an endpoint that keeps saying there is one. Raise it
 * per call with `maxPages`.
 */
export const DEFAULT_MAX_PAGES = 1000;

/** Affonso's replay window for webhook timestamps, in seconds (5 minutes). */
export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;

/**
 * Affonso authenticates with a Bearer API key (`sk_live_...`, from
 * Dashboard → Affiliate program → Connect → API), so `BEARER` is the only
 * shape admitted here. RESTler's base `_authInjector` emits the header;
 * `prefix` defaults to `Bearer`.
 *
 * Each key carries permissions (`read:affiliates`, `write:referrals`,
 * `create:clicks`, ...); a call the key isn't scoped for is a `403`
 * (`FORBIDDEN`, vendor code `INSUFFICIENT_PERMISSIONS`). The key also
 * selects the program — there is no program id option.
 */
export type AffonsoAuth = {
  type: 'BEARER';
  /** Affonso API key. */
  token: string;
  /** Authorization header scheme. @default 'Bearer' */
  prefix?: string;
};

/** Options for configuring an {@link Affonso} client. */
export type AffonsoOptions = Omit<RESTlerOptions, 'auth'> & {
  /** See {@link AffonsoAuth}. */
  auth: AffonsoAuth;
};

/**
 * Pagination for a page-numbered list, normalized — Affonso spells it
 * camelCase on some endpoints and snake_case on others; this type is the
 * same everywhere.
 */
export type AffonsoPageInfo = {
  /** Current page, from 1. */
  page: number;
  limit: number;
  /** Total results matching the filters. */
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

/** One page of a page-numbered list. */
export type AffonsoPage<T> = {
  data: T[];
  pagination: AffonsoPageInfo;
};

/** One page of the cursor-paginated referral list. */
export type AffonsoCursorPage<T> = {
  data: T[];
  /** Whether a later page exists (pass the last item's `id` as `startingAfter`). */
  hasMore: boolean;
};

/** Page-number options shared by the page-numbered lists. */
export type PageOptions = {
  /** From 1. @default 1 */
  page?: number;
  /** Results per page, at most 200. Affonso defaults to 50. */
  limit?: number;
};

/** Sort direction for `sort` options. */
export type SortDirection = 'asc' | 'desc';

/** Filters for {@link Affonso.listAffiliates}. */
export type ListAffiliatesOptions = PageOptions & {
  partnershipStatus?: AffiliateStatusSchema;
  /** Case-insensitive match on name, email or tracking id; at most 100 characters. */
  search?: string;
  groupId?: string;
  /** e.g. `createdAt:desc`. */
  sort?: `${
    | 'createdAt'
    | 'updatedAt'
    | 'name'
    | 'partnershipStatus'}:${SortDirection}`;
  /** ISO 8601 date-time. */
  createdGte?: string;
  /** ISO 8601 date-time. */
  createdLte?: string;
  expand?: AffiliateExpand[];
};

/** Options for {@link Affonso.getAffiliate}. */
export type GetAffiliateOptions = { expand?: AffiliateExpand[] };

/** Filters for {@link Affonso.listReferrals}. */
export type ListReferralsOptions = {
  /** 1–100. Affonso defaults to 10. */
  limit?: number;
  /** Cursor: the `id` of the last referral of the previous page. */
  startingAfter?: string;
  /** Cursor: the `id` of the first referral of the current page. */
  endingBefore?: string;
  affiliateId?: string;
  externalUserId?: string;
  /** Affonso defaults to `desc` (newest first). */
  order?: SortDirection;
  status?: ReferralStatusSchema;
  /** ISO 8601 date-time. */
  createdGte?: string;
  /** ISO 8601 date-time. */
  createdLte?: string;
  /** Embed each referral's affiliate. */
  expandAffiliate?: boolean;
};

/** Options for {@link Affonso.getReferral}. */
export type GetReferralOptions = {
  /** Embed the affiliate. */
  expandAffiliate?: boolean;
  /** Add aggregated transaction stats. */
  includeStats?: boolean;
};

/** Filters for {@link Affonso.listCommissions}. */
export type ListCommissionsOptions = PageOptions & {
  affiliateId?: string;
  referralId?: string;
  status?: CommissionStatusSchema;
  salesStatus?: SalesStatusSchema;
  /** ISO 8601 date-time. */
  createdGte?: string;
  /** ISO 8601 date-time. */
  createdLte?: string;
  expand?: CommissionExpand[];
};

/** Options for {@link Affonso.getCommission}. */
export type GetCommissionOptions = { expand?: CommissionExpand[] };

/** Filters for {@link Affonso.listPayouts}. */
export type ListPayoutsOptions = PageOptions & {
  status?: PayoutStatusSchema;
  affiliateId?: string;
  /** e.g. `createdAt:desc`. */
  sort?: `${
    | 'createdAt'
    | 'updatedAt'
    | 'amount'
    | 'processedAt'}:${SortDirection}`;
  /** ISO 8601 date, e.g. `2024-01-01`. */
  dateFrom?: string;
  /** ISO 8601 date, e.g. `2024-12-31`. */
  dateTo?: string;
};

/** Filters for {@link Affonso.listCoupons}. */
export type ListCouponsOptions = PageOptions & {
  affiliateId?: string;
  /** Case-insensitive match on the code; at most 100 characters. */
  search?: string;
  /** e.g. `created_at:desc`. */
  sort?: `${'created_at' | 'code'}:${SortDirection}`;
  /** Embed each coupon's affiliate. */
  expandAffiliate?: boolean;
};

/** Extra option for the auto-paging iterators. */
export type AutoPageOptions = {
  /** @default DEFAULT_MAX_PAGES */
  maxPages?: number;
};

/**
 * Anything a runtime hands you as request headers — a `Headers` instance or
 * a plain object. Lookup is case-insensitive either way.
 */
export type WebhookHeadersLike =
  | Headers
  | Record<string, string | string[] | undefined>;

/** Arguments to {@link Affonso.verifyWebhook}. */
export type VerifyWebhookOptions = {
  /** The RAW request body, exactly as received — `await req.text()`, never re-serialized JSON. */
  payload: string;
  headers: WebhookHeadersLike;
  /**
   * The endpoint's signing secret from Settings → Webhooks: a 64-character
   * hex string, used AS-IS as the HMAC key (not hex-decoded).
   */
  secret: string;
  /** Replay window in seconds. @default DEFAULT_WEBHOOK_TOLERANCE_SECONDS */
  toleranceSeconds?: number;
  /** Clock override, for tests. */
  nowMs?: number;
};

/** The error codes {@link Affonso.__toError} can produce. */
type VendorErrorName =
  | 'INVALID_REQUEST'
  | 'AUTH_FAILED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'UNKNOWN_ERROR';

/** `{ success: true, data }` around `guard`. */
function dataEnvelope<B>(
  guard: BaseGuardian<B>,
): BaseGuardian<{ success: true; data: B }> {
  return Guardian.object({
    success: Guardian.literal(true),
    data: guard,
  }).passthrough() as unknown as BaseGuardian<{ success: true; data: B }>;
}

/** `{ success: true, data: [...], pagination }` around `item`. */
function pageEnvelope<B>(
  item: BaseGuardian<B>,
): BaseGuardian<{ success: true; data: B[]; pagination: PaginationSchema }> {
  return Guardian.object({
    success: Guardian.literal(true),
    data: Guardian.array(item),
    pagination: PaginationSchemaObject,
  }).passthrough() as unknown as BaseGuardian<
    { success: true; data: B[]; pagination: PaginationSchema }
  >;
}

/** `{ success: true }`, for deletes — whatever else they carry. */
const SUCCESS_ENVELOPE: BaseGuardian<{ success: true }> = Guardian.object({
  success: Guardian.literal(true),
}).passthrough() as unknown as BaseGuardian<{ success: true }>;

/**
 * Affonso client — a typed wrapper over Affonso's REST API for running an
 * affiliate program from your backend: manage affiliates (and sign them
 * into the hosted portal), referrals, commissions and bonuses, payouts and
 * coupons; track clicks, signups and conversions server-side (including
 * refunds); read the program; and verify webhook signatures.
 *
 * Field names follow Affonso's wire format, which is mostly snake_case —
 * except payouts and clicks, which are camelCase. Amounts are decimal
 * numbers in major units (`99.00` is ninety-nine dollars).
 *
 * @see https://docs.affonso.io/api/introduction
 *
 * @example
 * ```typescript
 * import { Affonso } from '@tundraconnect/affonso';
 *
 * const client = new Affonso({
 *   auth: { type: 'BEARER', token: 'sk_live_your_api_key' },
 * });
 *
 * const affiliate = await client.createAffiliate({
 *   name: 'Jane Smith',
 *   email: 'jane@example.com',
 * });
 * console.log(affiliate.tracking_id);
 * ```
 */
export class Affonso extends RESTler<AffonsoOptions> {
  /** Vendor identifier for this API client. */
  public readonly vendor: string = 'Affonso';

  /**
   * Creates an Affonso client.
   *
   * @param options - Configuration options for the client.
   * @param options.auth - `{ type: 'BEARER', token, prefix? }` — your
   * Affonso API key.
   * @throws {AffonsoError} `CONFIG_INVALID_API_KEY` when `auth` is missing,
   * isn't `BEARER`, or its `token` is blank.
   */
  constructor(options: EventOptionKeys<AffonsoOptions, RESTlerEvents>) {
    super(options as AffonsoOptions, {
      baseURL: AFFONSO_API_BASE_URL,
      timeout: 30,
      contentType: 'JSON',
    });
    if (!this._hasOption('auth')) {
      throw new AffonsoError('CONFIG_INVALID_API_KEY');
    }
    this._responseHandler = (response) => this.__toError(response);
  }

  // ── Affiliates ──────────────────────────────────────────────────────────

  /**
   * List affiliates — `GET /affiliates`.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR` for a bad page/limit;
   * `AUTH_FAILED`, `FORBIDDEN`, `INVALID_REQUEST`, `RATE_LIMITED`,
   * `SERVICE_UNAVAILABLE` or `UNKNOWN_ERROR` from the vendor;
   * `RESPONSE_ERROR` when the page fails validation.
   * @throws {AffonsoError} `TIMEOUT` or `NETWORK_ERROR` (both transient)
   * when no response arrives in time or the request fails before one.
   *
   * @example
   * ```typescript
   * const { data, pagination } = await client.listAffiliates({
   *   partnershipStatus: 'pending',
   *   limit: 20,
   * });
   * ```
   */
  public async listAffiliates(
    options: ListAffiliatesOptions = {},
  ): Promise<AffonsoPage<AffiliateSchema>> {
    const query = Affonso.__pageQuery(options, 200);
    Affonso.__set(query, 'partnership_status', options.partnershipStatus);
    Affonso.__set(query, 'search', options.search);
    Affonso.__set(query, 'group_id', options.groupId);
    Affonso.__set(query, 'sort', options.sort);
    Affonso.__set(query, 'createdGte', options.createdGte);
    Affonso.__set(query, 'createdLte', options.createdLte);
    Affonso.__set(query, 'expand', options.expand?.join(','));
    return await this.__requestPage(
      { path: '/affiliates', method: 'GET', query },
      AffiliateSchemaObject,
    );
  }

  /**
   * Walk EVERY affiliate matching `options`, one request per page — the
   * auto-paging counterpart to {@link listAffiliates}.
   *
   * @throws {AffonsoError} The same codes as {@link listAffiliates}, from
   * whichever page fails.
   *
   * @example
   * ```typescript
   * for await (const affiliate of client.listAllAffiliates()) {
   *   console.log(affiliate.email);
   * }
   * ```
   */
  public async *listAllAffiliates(
    options: Omit<ListAffiliatesOptions, 'page'> & AutoPageOptions = {},
  ): AsyncGenerator<AffiliateSchema, void, unknown> {
    const { maxPages, ...filters } = options;
    yield* this.__paginate(
      (page, limit) => this.listAffiliates({ ...filters, page, limit }),
      filters.limit,
      maxPages,
    );
  }

  /**
   * Fetch one affiliate — `GET /affiliates/{id}`.
   *
   * @throws {AffonsoError} `NOT_FOUND` for an unknown id, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const affiliate = await client.getAffiliate('aff_1', {
   *   expand: ['payoutMethod', 'invoiceDetails'],
   * });
   * ```
   */
  public async getAffiliate(
    affiliateId: string,
    options: GetAffiliateOptions = {},
  ): Promise<AffiliateSchema> {
    Affonso.__requireId(affiliateId, 'affiliateId');
    const query: Record<string, string> = {};
    Affonso.__set(query, 'expand', options.expand?.join(','));
    return await this.__requestData(
      {
        path: `/affiliates/${encodeURIComponent(affiliateId)}`,
        method: 'GET',
        query,
      },
      AffiliateSchemaObject,
    );
  }

  /**
   * Create an affiliate — `POST /affiliates`. Affonso approves it unless
   * `status` says otherwise, and generates `tracking_id` from the name
   * when none is given.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR` when `request` fails
   * local validation; `CONFLICT` when `tracking_id` is taken; plus the
   * usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const affiliate = await client.createAffiliate({
   *   name: 'Jane Smith',
   *   email: 'jane@example.com',
   *   payout_method: 'paypal',
   *   payout_details: { email: 'jane@example.com' },
   *   external_user_id: 'user_123',
   * });
   * ```
   */
  public async createAffiliate(
    request: CreateAffiliateRequestSchema,
  ): Promise<AffiliateSchema> {
    const payload = Affonso.__validate(
      CreateAffiliateRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      Affonso.__json('POST', '/affiliates', payload),
      AffiliateSchemaObject,
    );
  }

  /**
   * Update an affiliate — `PUT /affiliates/{id}`. Send only what changes.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `CONFLICT` (email in use by another affiliate), plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.updateAffiliate('aff_1', { status: 'approved' });
   * ```
   */
  public async updateAffiliate(
    affiliateId: string,
    update: UpdateAffiliateRequestSchema,
  ): Promise<AffiliateSchema> {
    Affonso.__requireId(affiliateId, 'affiliateId');
    const payload = Affonso.__validate(
      UpdateAffiliateRequestSchemaObject,
      update,
    );
    return await this.__requestData(
      Affonso.__json(
        'PUT',
        `/affiliates/${encodeURIComponent(affiliateId)}`,
        payload,
      ),
      AffiliateSchemaObject,
    );
  }

  /**
   * Delete an affiliate — `DELETE /affiliates/{id}`. **Irreversible**: their
   * referrals, commissions and partnerships go with them.
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.deleteAffiliate('aff_1');
   * ```
   */
  public async deleteAffiliate(affiliateId: string): Promise<void> {
    Affonso.__requireId(affiliateId, 'affiliateId');
    await this.__requestAndValidate(
      {
        path: `/affiliates/${encodeURIComponent(affiliateId)}`,
        method: 'DELETE',
      },
      SUCCESS_ENVELOPE,
    );
  }

  /**
   * Mint a single-use, 5-minute link that signs an affiliate into the
   * hosted portal — `POST /affiliates/{id}/portal-token`. Redirect them to
   * `portalUrl`. Mint a new one per redirect; the affiliate must be active.
   *
   * @throws {AffonsoError} `NOT_FOUND`, `INVALID_REQUEST` (affiliate not
   * active), plus the usual codes.
   *
   * @example
   * ```typescript
   * const { portalUrl } = await client.createPortalToken('aff_1');
   * ```
   */
  public async createPortalToken(
    affiliateId: string,
  ): Promise<PortalTokenSchema> {
    Affonso.__requireId(affiliateId, 'affiliateId');
    return await this.__requestData(
      {
        path: `/affiliates/${encodeURIComponent(affiliateId)}/portal-token`,
        method: 'POST',
      },
      PortalTokenSchemaObject,
    );
  }

  // ── Referrals ───────────────────────────────────────────────────────────

  /**
   * List referrals, newest first — `GET /referrals`. Cursor-paginated:
   * pass the last referral's `id` as `startingAfter` for the next page.
   * Clicks (status `CLICK`) are not listed.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR` for a bad limit, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { data, hasMore } = await client.listReferrals({
   *   affiliateId: 'aff_1',
   *   status: 'customer',
   * });
   * ```
   */
  public async listReferrals(
    options: ListReferralsOptions = {},
  ): Promise<AffonsoCursorPage<ReferralSchema>> {
    const query: Record<string, string> = {};
    if (options.limit !== undefined) {
      Affonso.__requireRange(options.limit, 'limit', 1, 100);
      query.limit = String(options.limit);
    }
    Affonso.__set(query, 'starting_after', options.startingAfter);
    Affonso.__set(query, 'ending_before', options.endingBefore);
    Affonso.__set(query, 'affiliate_id', options.affiliateId);
    Affonso.__set(query, 'external_user_id', options.externalUserId);
    Affonso.__set(query, 'order', options.order);
    Affonso.__set(query, 'status', options.status);
    Affonso.__set(query, 'created_gte', options.createdGte);
    Affonso.__set(query, 'created_lte', options.createdLte);
    if (options.expandAffiliate) query.expand = 'affiliate';
    const body = await this.__requestAndValidate(
      { path: '/referrals', method: 'GET', query },
      REFERRAL_PAGE,
    );
    return { data: body.data, hasMore: body.has_more };
  }

  /**
   * Walk EVERY referral matching `options`, following the cursor — the
   * auto-paging counterpart to {@link listReferrals}.
   *
   * @throws {AffonsoError} The same codes as {@link listReferrals}.
   *
   * @example
   * ```typescript
   * const all = await Array.fromAsync(
   *   client.listAllReferrals({ affiliateId: 'aff_1' }),
   * );
   * ```
   */
  public async *listAllReferrals(
    options:
      & Omit<ListReferralsOptions, 'startingAfter' | 'endingBefore'>
      & AutoPageOptions = {},
  ): AsyncGenerator<ReferralSchema, void, unknown> {
    const { maxPages = DEFAULT_MAX_PAGES, ...filters } = options;
    const limit = filters.limit ?? DEFAULT_PAGE_SIZE;
    let cursor: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const { data, hasMore } = await this.listReferrals({
        ...filters,
        limit,
        startingAfter: cursor,
      });
      yield* data;
      if (!hasMore || data.length === 0) return;
      cursor = data[data.length - 1]!.id;
    }
  }

  /**
   * Fetch one referral — `GET /referrals/{id}`.
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * const referral = await client.getReferral('ref_1', { includeStats: true });
   * console.log(referral.stats?.total_revenue);
   * ```
   */
  public async getReferral(
    referralId: string,
    options: GetReferralOptions = {},
  ): Promise<ReferralSchema> {
    Affonso.__requireId(referralId, 'referralId');
    const query: Record<string, string> = {};
    if (options.expandAffiliate) query.expand = 'affiliate';
    if (options.includeStats) query.include = 'stats';
    return await this.__requestData(
      {
        path: `/referrals/${encodeURIComponent(referralId)}`,
        method: 'GET',
        query,
      },
      ReferralSchemaObject,
    );
  }

  /**
   * Create a referral, or convert a tracked click into one —
   * `POST /referrals`.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`; `CONFLICT` when the
   * email is already a referral in the program; `NOT_FOUND` for an unknown
   * affiliate or click; plus the usual codes.
   *
   * @example
   * ```typescript
   * const referral = await client.createReferral({
   *   affiliate_id: 'aff_1',
   *   email: 'customer@example.com',
   *   customer_id: 'cus_123',
   * });
   * ```
   */
  public async createReferral(
    request: CreateReferralRequestSchema,
  ): Promise<ReferralSchema> {
    const payload = Affonso.__validate(
      CreateReferralRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      Affonso.__json('POST', '/referrals', payload),
      ReferralSchemaObject,
    );
  }

  /**
   * Update a referral — `PUT /referrals/{id}`.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual codes.
   *
   * @example
   * ```typescript
   * await client.updateReferral('ref_1', { status: 'customer' });
   * ```
   */
  public async updateReferral(
    referralId: string,
    update: UpdateReferralRequestSchema,
  ): Promise<ReferralSchema> {
    Affonso.__requireId(referralId, 'referralId');
    const payload = Affonso.__validate(
      UpdateReferralRequestSchemaObject,
      update,
    );
    return await this.__requestData(
      Affonso.__json(
        'PUT',
        `/referrals/${encodeURIComponent(referralId)}`,
        payload,
      ),
      ReferralSchemaObject,
    );
  }

  /**
   * Delete a referral and ALL its commission transactions —
   * `DELETE /referrals/{id}`. **Irreversible.**
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.deleteReferral('ref_1');
   * ```
   */
  public async deleteReferral(referralId: string): Promise<void> {
    Affonso.__requireId(referralId, 'referralId');
    await this.__requestAndValidate(
      {
        path: `/referrals/${encodeURIComponent(referralId)}`,
        method: 'DELETE',
      },
      SUCCESS_ENVELOPE,
    );
  }

  // ── Commissions ─────────────────────────────────────────────────────────

  /**
   * List commissions — `GET /commissions`.
   *
   * @throws {AffonsoError} The usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { data } = await client.listCommissions({
   *   status: 'ready_for_payment',
   *   expand: ['affiliate'],
   * });
   * ```
   */
  public async listCommissions(
    options: ListCommissionsOptions = {},
  ): Promise<AffonsoPage<CommissionSchema>> {
    const query = Affonso.__pageQuery(options, 200);
    Affonso.__set(query, 'affiliate_id', options.affiliateId);
    Affonso.__set(query, 'referral_id', options.referralId);
    Affonso.__set(query, 'status', options.status);
    Affonso.__set(query, 'sales_status', options.salesStatus);
    Affonso.__set(query, 'created_gte', options.createdGte);
    Affonso.__set(query, 'created_lte', options.createdLte);
    Affonso.__set(query, 'expand', options.expand?.join(','));
    return await this.__requestPage(
      { path: '/commissions', method: 'GET', query },
      CommissionSchemaObject,
    );
  }

  /**
   * Walk EVERY commission matching `options` — the auto-paging counterpart
   * to {@link listCommissions}.
   *
   * @throws {AffonsoError} The same codes as {@link listCommissions}.
   *
   * @example
   * ```typescript
   * for await (const c of client.listAllCommissions({ status: 'pending' })) {
   *   console.log(c.id, c.commission_amount);
   * }
   * ```
   */
  public async *listAllCommissions(
    options: Omit<ListCommissionsOptions, 'page'> & AutoPageOptions = {},
  ): AsyncGenerator<CommissionSchema, void, unknown> {
    const { maxPages, ...filters } = options;
    yield* this.__paginate(
      (page, limit) => this.listCommissions({ ...filters, page, limit }),
      filters.limit,
      maxPages,
    );
  }

  /**
   * Fetch one commission — `GET /commissions/{id}`.
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * const commission = await client.getCommission('com_1', {
   *   expand: ['referral'],
   * });
   * ```
   */
  public async getCommission(
    commissionId: string,
    options: GetCommissionOptions = {},
  ): Promise<CommissionSchema> {
    Affonso.__requireId(commissionId, 'commissionId');
    const query: Record<string, string> = {};
    Affonso.__set(query, 'expand', options.expand?.join(','));
    return await this.__requestData(
      {
        path: `/commissions/${encodeURIComponent(commissionId)}`,
        method: 'GET',
        query,
      },
      CommissionSchemaObject,
    );
  }

  /**
   * Record a sale commission by hand — `POST /commissions`. You supply the
   * commission amount; to have Affonso find the referral, match the
   * incentive and calculate it, use {@link createConversion} instead.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`; `CONFLICT` for a
   * reused `payment_intent_id`; `NOT_FOUND` for an unknown referral; plus
   * the usual codes.
   *
   * @example
   * ```typescript
   * await client.createCommission({
   *   referral_id: 'ref_1',
   *   sale_amount: 99,
   *   commission_amount: 9.9,
   *   payment_intent_id: 'pi_123',
   * });
   * ```
   */
  public async createCommission(
    request: CreateCommissionRequestSchema,
  ): Promise<CommissionSchema> {
    const payload = Affonso.__validate(
      CreateCommissionRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      Affonso.__json('POST', '/commissions', payload),
      CommissionSchemaObject,
    );
  }

  /**
   * Credit an affiliate a bonus with no sale or referral behind it —
   * `POST /commissions/bonus`. It is `ready_for_payment` at once.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual codes.
   *
   * @example
   * ```typescript
   * await client.createBonus({
   *   affiliate_id: 'aff_1',
   *   amount: 50,
   *   note: 'Q3 partner bonus',
   * });
   * ```
   */
  public async createBonus(
    request: CreateBonusRequestSchema,
  ): Promise<BonusSchema> {
    const payload = Affonso.__validate(CreateBonusRequestSchemaObject, request);
    return await this.__requestData(
      Affonso.__json('POST', '/commissions/bonus', payload),
      BonusSchemaObject,
    );
  }

  /**
   * Update a commission — `PUT /commissions/{id}`: approve or decline it,
   * change its hold period or amounts.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual codes.
   *
   * @example
   * ```typescript
   * await client.updateCommission('com_1', { status: 'ready_for_payment' });
   * ```
   */
  public async updateCommission(
    commissionId: string,
    update: UpdateCommissionRequestSchema,
  ): Promise<CommissionSchema> {
    Affonso.__requireId(commissionId, 'commissionId');
    const payload = Affonso.__validate(
      UpdateCommissionRequestSchemaObject,
      update,
    );
    return await this.__requestData(
      Affonso.__json(
        'PUT',
        `/commissions/${encodeURIComponent(commissionId)}`,
        payload,
      ),
      CommissionSchemaObject,
    );
  }

  /**
   * Delete a commission — `DELETE /commissions/{id}`. **Irreversible.** A
   * `paid` commission cannot be deleted.
   *
   * @throws {AffonsoError} `NOT_FOUND`, `INVALID_REQUEST` (already paid),
   * plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.deleteCommission('com_1');
   * ```
   */
  public async deleteCommission(commissionId: string): Promise<void> {
    Affonso.__requireId(commissionId, 'commissionId');
    await this.__requestAndValidate(
      {
        path: `/commissions/${encodeURIComponent(commissionId)}`,
        method: 'DELETE',
      },
      SUCCESS_ENVELOPE,
    );
  }

  // ── Payouts ─────────────────────────────────────────────────────────────

  /**
   * List payouts — `GET /payouts`.
   *
   * @throws {AffonsoError} The usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { data } = await client.listPayouts({ status: 'pending' });
   * ```
   */
  public async listPayouts(
    options: ListPayoutsOptions = {},
  ): Promise<AffonsoPage<PayoutSchema>> {
    const query = Affonso.__pageQuery(options, 200);
    Affonso.__set(query, 'status', options.status);
    Affonso.__set(query, 'affiliateId', options.affiliateId);
    Affonso.__set(query, 'sort', options.sort);
    Affonso.__set(query, 'dateFrom', options.dateFrom);
    Affonso.__set(query, 'dateTo', options.dateTo);
    return await this.__requestPage(
      { path: '/payouts', method: 'GET', query },
      PayoutSchemaObject,
    );
  }

  /**
   * Walk EVERY payout matching `options` — the auto-paging counterpart to
   * {@link listPayouts}.
   *
   * @throws {AffonsoError} The same codes as {@link listPayouts}.
   *
   * @example
   * ```typescript
   * const pending = await Array.fromAsync(
   *   client.listAllPayouts({ status: 'pending' }),
   * );
   * ```
   */
  public async *listAllPayouts(
    options: Omit<ListPayoutsOptions, 'page'> & AutoPageOptions = {},
  ): AsyncGenerator<PayoutSchema, void, unknown> {
    const { maxPages, ...filters } = options;
    yield* this.__paginate(
      (page, limit) => this.listPayouts({ ...filters, page, limit }),
      filters.limit,
      maxPages,
    );
  }

  /**
   * Fetch one payout with its transactions — `GET /payouts/{id}`.
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * const payout = await client.getPayout('pay_1');
   * console.log(payout.transactions?.length);
   * ```
   */
  public async getPayout(payoutId: string): Promise<PayoutSchema> {
    Affonso.__requireId(payoutId, 'payoutId');
    return await this.__requestData(
      { path: `/payouts/${encodeURIComponent(payoutId)}`, method: 'GET' },
      PayoutSchemaObject,
    );
  }

  /**
   * Move a payout through its lifecycle — `PUT /payouts/{id}`. Marking it
   * `completed` also marks every included commission `paid`. Affonso
   * rejects an invalid transition (see {@link PAYOUT_STATUSES}).
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST` (invalid transition), plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.updatePayout('pay_1', {
   *   status: 'completed',
   *   paymentMethod: 'paypal',
   *   paymentReference: 'PAYPAL-TXN-123456',
   * });
   * ```
   */
  public async updatePayout(
    payoutId: string,
    update: UpdatePayoutRequestSchema,
  ): Promise<PayoutSchema> {
    Affonso.__requireId(payoutId, 'payoutId');
    const payload = Affonso.__validate(UpdatePayoutRequestSchemaObject, update);
    return await this.__requestData(
      Affonso.__json(
        'PUT',
        `/payouts/${encodeURIComponent(payoutId)}`,
        payload,
      ),
      PayoutSchemaObject,
    );
  }

  // ── Coupons ─────────────────────────────────────────────────────────────

  /**
   * List affiliate coupons — `GET /coupons`.
   *
   * @throws {AffonsoError} The usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { data } = await client.listCoupons({ affiliateId: 'aff_1' });
   * ```
   */
  public async listCoupons(
    options: ListCouponsOptions = {},
  ): Promise<AffonsoPage<CouponSchema>> {
    const query = Affonso.__pageQuery(options, 200);
    Affonso.__set(query, 'affiliate_id', options.affiliateId);
    Affonso.__set(query, 'search', options.search);
    Affonso.__set(query, 'sort', options.sort);
    if (options.expandAffiliate) query.expand = 'affiliate';
    return await this.__requestPage(
      { path: '/coupons', method: 'GET', query },
      CouponSchemaObject,
    );
  }

  /**
   * Walk EVERY coupon matching `options` — the auto-paging counterpart to
   * {@link listCoupons}.
   *
   * @throws {AffonsoError} The same codes as {@link listCoupons}.
   *
   * @example
   * ```typescript
   * for await (const coupon of client.listAllCoupons()) console.log(coupon.code);
   * ```
   */
  public async *listAllCoupons(
    options: Omit<ListCouponsOptions, 'page'> & AutoPageOptions = {},
  ): AsyncGenerator<CouponSchema, void, unknown> {
    const { maxPages, ...filters } = options;
    yield* this.__paginate(
      (page, limit) => this.listCoupons({ ...filters, page, limit }),
      filters.limit,
      maxPages,
    );
  }

  /**
   * Fetch one coupon — `GET /coupons/{id}`.
   *
   * @throws {AffonsoError} `NOT_FOUND`, plus the usual codes.
   *
   * @example
   * ```typescript
   * const coupon = await client.getCoupon('cpn_1', { expandAffiliate: true });
   * ```
   */
  public async getCoupon(
    couponId: string,
    options: { expandAffiliate?: boolean } = {},
  ): Promise<CouponSchema> {
    Affonso.__requireId(couponId, 'couponId');
    const query: Record<string, string> = {};
    if (options.expandAffiliate) query.expand = 'affiliate';
    return await this.__requestData(
      {
        path: `/coupons/${encodeURIComponent(couponId)}`,
        method: 'GET',
        query,
      },
      CouponSchemaObject,
    );
  }

  /**
   * Create a coupon for an affiliate — `POST /coupons`. Affonso creates it
   * at your payment provider too, and links it to the affiliate.
   *
   * Checked locally before sending: `duration_in_months` is required with
   * `duration: 'repeating'`, `currency` with `discount_type: 'fixed'`, and
   * a percentage must be at most 100.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`; `CONFLICT` when the
   * code exists or the affiliate already has a coupon; `INVALID_REQUEST`
   * when the program has no payment provider; `SERVICE_UNAVAILABLE` when
   * the provider fails (HTTP 502); plus the usual codes.
   *
   * @example
   * ```typescript
   * const coupon = await client.createCoupon({
   *   affiliate_id: 'aff_1',
   *   code: 'JANE25',
   *   discount_type: 'percentage',
   *   discount_value: 25,
   *   duration: 'repeating',
   *   duration_in_months: 3,
   * });
   * ```
   */
  public async createCoupon(
    request: CreateCouponRequestSchema,
  ): Promise<CouponSchema> {
    const payload = Affonso.__validate(
      CreateCouponRequestSchemaObject,
      request,
    );
    if (payload.duration === 'repeating' && !payload.duration_in_months) {
      Affonso.__reject(
        "`duration_in_months` is required when `duration` is 'repeating'",
      );
    }
    if (payload.discount_type === 'fixed' && !payload.currency) {
      Affonso.__reject(
        "`currency` is required when `discount_type` is 'fixed'",
      );
    }
    if (
      payload.discount_type === 'percentage' && payload.discount_value > 100
    ) {
      Affonso.__reject('a percentage `discount_value` must be at most 100');
    }
    return await this.__requestData(
      Affonso.__json('POST', '/coupons', payload),
      CouponSchemaObject,
    );
  }

  /**
   * Delete a coupon here and at the payment provider —
   * `DELETE /coupons/{id}`. **Irreversible**; the code becomes reusable.
   *
   * @throws {AffonsoError} `NOT_FOUND`; `SERVICE_UNAVAILABLE` when the
   * provider fails (the coupon then stays in Affonso); plus the usual codes.
   *
   * @example
   * ```typescript
   * await client.deleteCoupon('cpn_1');
   * ```
   */
  public async deleteCoupon(couponId: string): Promise<void> {
    Affonso.__requireId(couponId, 'couponId');
    await this.__requestAndValidate(
      { path: `/coupons/${encodeURIComponent(couponId)}`, method: 'DELETE' },
      SUCCESS_ENVELOPE,
    );
  }

  // ── Server-side tracking ────────────────────────────────────────────────

  /**
   * Record an affiliate-link click from your backend — `POST /clicks`.
   * Keep the returned `id`: it is the `click_id` for {@link recordSignup}
   * and a valid `referral_id` for {@link createConversion}.
   *
   * This endpoint has its own burst rate limit.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`; `NOT_FOUND` /
   * `INVALID_REQUEST` for an unknown or unapproved tracking id; plus the
   * usual codes.
   *
   * @example
   * ```typescript
   * const click = await client.trackClick({
   *   trackingId: 'jane-smith',
   *   referrer: req.headers.get('referer') ?? undefined,
   *   utmSource: 'newsletter',
   * });
   * ```
   */
  public async trackClick(
    request: TrackClickRequestSchema,
  ): Promise<ClickSchema> {
    const payload = Affonso.__validate(TrackClickRequestSchemaObject, request);
    return await this.__requestData(
      Affonso.__json('POST', '/clicks', payload),
      ClickSchemaObject,
    );
  }

  /**
   * Turn a tracked click into a lead — `POST /signups`, the server-side
   * `Affonso.signup()`. Idempotent per `click_id`.
   *
   * A fraud check in BLOCK mode still succeeds, with `status: 'rejected'`
   * — check it.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR` (including neither
   * `email` nor `external_user_id`); `NOT_FOUND` for an unknown click
   * (vendor code `CLICK_NOT_FOUND`); plus the usual codes.
   *
   * @example
   * ```typescript
   * const lead = await client.recordSignup({
   *   click_id: click.id,
   *   email: 'jane@example.com',
   *   external_user_id: 'user_42',
   * });
   * if (lead.status === 'rejected') console.warn('blocked by a fraud rule');
   * ```
   */
  public async recordSignup(
    request: RecordSignupRequestSchema,
  ): Promise<ReferralSchema> {
    const payload = Affonso.__validate(
      RecordSignupRequestSchemaObject,
      request,
    );
    if (!payload.email && !payload.external_user_id) {
      Affonso.__reject('one of `email` or `external_user_id` is required');
    }
    return await this.__requestData(
      Affonso.__json('POST', '/signups', payload),
      ReferralSchemaObject,
    );
  }

  /**
   * Record a sale and let Affonso credit the referral, match the
   * incentive and calculate the commission — `POST /conversions`.
   *
   * `external_event_id` makes this safe to retry: send the same value and
   * Affonso returns the existing conversion instead of a duplicate. A sale
   * that earns nothing still succeeds, with `commission_created: false`.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR` (including no
   * referral identifier); `NOT_FOUND` when no referral matches; plus the
   * usual codes.
   *
   * @example
   * ```typescript
   * const conversion = await client.createConversion({
   *   customer_id: 'cus_123',
   *   sale_amount: 99,
   *   sale_amount_currency: 'USD',
   *   external_event_id: invoice.id,
   *   is_subscription: true,
   *   interval: 'monthly',
   * });
   * ```
   */
  public async createConversion(
    request: CreateConversionRequestSchema,
  ): Promise<ConversionSchema> {
    const payload = Affonso.__validate(
      CreateConversionRequestSchemaObject,
      request,
    );
    if (
      !payload.referral_id && !payload.affonso_id && !payload.customer_id &&
      !payload.external_user_id
    ) {
      Affonso.__reject(
        'one of `referral_id`, `customer_id` or `external_user_id` is required',
      );
    }
    return await this.__requestData(
      Affonso.__json('POST', '/conversions', payload),
      ConversionSchemaObject,
    );
  }

  /**
   * Refund a conversion in full or in part —
   * `POST /conversions/{id}/refund`. Without `amount` the whole remaining
   * sale is refunded and the commission becomes `refunded`; a partial
   * refund reduces the commission proportionally.
   *
   * @throws {AffonsoError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST` (amount over the remaining balance), plus the usual
   * codes.
   *
   * @example
   * ```typescript
   * await client.refundConversion('com_1', {
   *   amount: 49.5,
   *   reason: 'customer_cancellation',
   *   external_event_id: refund.id,
   * });
   * ```
   */
  public async refundConversion(
    conversionId: string,
    request: RefundConversionRequestSchema = {},
  ): Promise<ConversionSchema> {
    Affonso.__requireId(conversionId, 'conversionId');
    const payload = Affonso.__validate(
      RefundConversionRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      Affonso.__json(
        'POST',
        `/conversions/${encodeURIComponent(conversionId)}/refund`,
        payload,
      ),
      ConversionSchemaObject,
    );
  }

  // ── Program ─────────────────────────────────────────────────────────────

  /**
   * Read the affiliate program the API key belongs to, with the plan's
   * feature limits — `GET /program`.
   *
   * @throws {AffonsoError} The usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const program = await client.getProgram();
   * console.log(program.name, program.plan.tier);
   * ```
   */
  public async getProgram(): Promise<ProgramSchema> {
    return await this.__requestData(
      { path: '/program', method: 'GET' },
      ProgramSchemaObject,
    );
  }

  // ── Webhooks ────────────────────────────────────────────────────────────

  /**
   * The exact string Affonso signs: `<timestamp>.<rawBody>`.
   *
   * @example
   * ```typescript
   * Affonso.webhookSignedContent('1704067200', '{"a":1}');
   * // '1704067200.{"a":1}'
   * ```
   */
  public static webhookSignedContent(
    timestamp: string,
    payload: string,
  ): string {
    return `${timestamp}.${payload}`;
  }

  /**
   * Verifies an Affonso webhook and returns the PARSED event.
   *
   * Affonso sends `X-Affonso-Timestamp` (Unix seconds) and
   * `X-Affonso-Signature`: the lowercase hex HMAC-SHA256 of
   * `<timestamp>.<rawBody>`, keyed by the endpoint's signing secret used
   * as a plain UTF-8 string (not hex-decoded). Deliveries older — or
   * newer — than the tolerance are rejected, so a captured request cannot
   * be replayed. The comparison is constant-time.
   *
   * Deliveries are retried (up to 11 attempts over 48 hours): dedupe on
   * the event `id`.
   *
   * @throws {AffonsoError} `WEBHOOK_INVALID_HEADERS`,
   * `WEBHOOK_TIMESTAMP_INVALID`, `WEBHOOK_SIGNATURE_INVALID`,
   * `WEBHOOK_INVALID_SECRET`, or `RESPONSE_ERROR` when the verified body
   * is not an Affonso event.
   *
   * @example
   * ```typescript
   * const raw = await req.text(); // text(), never json()
   * const event = await client.verifyWebhook({
   *   payload: raw,
   *   headers: req.headers,
   *   secret: AFFONSO_WEBHOOK_SECRET,
   * });
   * if (event.type === 'referral.converted') {
   *   // event.data.referralId, event.data.affiliateId, ...
   * }
   * ```
   */
  public async verifyWebhook(
    options: VerifyWebhookOptions,
  ): Promise<WebhookEventSchema> {
    const {
      payload,
      headers,
      secret,
      toleranceSeconds = DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
      nowMs = Date.now(),
    } = options;
    if (typeof secret !== 'string' || secret === '') {
      throw new AffonsoError('WEBHOOK_INVALID_SECRET');
    }
    const timestamp = Affonso.__webhookHeader(headers, 'x-affonso-timestamp');
    const signature = Affonso.__webhookHeader(headers, 'x-affonso-signature');
    const missing = [
      ['X-Affonso-Timestamp', timestamp],
      ['X-Affonso-Signature', signature],
    ].filter(([, v]) => !v).map(([n]) => n);
    if (missing.length > 0) {
      throw new AffonsoError('WEBHOOK_INVALID_HEADERS', {
        reason: `missing ${missing.join(', ')}`,
      });
    }
    if (!/^\d+$/.test(timestamp!)) {
      throw new AffonsoError('WEBHOOK_TIMESTAMP_INVALID', {
        reason: `'${timestamp}' is not a Unix timestamp in seconds`,
      });
    }
    // Both directions: a forged far-future timestamp would otherwise be
    // replayable forever.
    const driftSec = Math.abs(nowMs / 1000 - Number(timestamp));
    if (driftSec > toleranceSeconds) {
      throw new AffonsoError('WEBHOOK_TIMESTAMP_INVALID', {
        reason: `${
          Math.round(driftSec)
        }s drift exceeds the ${toleranceSeconds}s tolerance`,
      });
    }
    const expected = await signHMAC(
      Affonso.webhookSignedContent(timestamp!, payload),
      secret,
    );
    if (!constantTimeEqual(signature!.trim().toLowerCase(), expected)) {
      throw new AffonsoError('WEBHOOK_SIGNATURE_INVALID');
    }
    let body: unknown;
    try {
      body = JSON.parse(payload);
    } catch (cause) {
      throw new AffonsoError(
        'RESPONSE_ERROR',
        { reason: 'the webhook body is not JSON' },
        cause instanceof Error ? cause : undefined,
      );
    }
    const [error, event] = WebhookEventSchemaObject.safeParse(body);
    if (error || !event) {
      throw new AffonsoError('RESPONSE_ERROR', {
        responseError: (error as GuardianError | null)?.toJSON?.(),
      }, error ?? undefined);
    }
    return event;
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /** Case-insensitive single-header lookup across both {@link WebhookHeadersLike} shapes. */
  private static __webhookHeader(
    headers: WebhookHeadersLike,
    name: string,
  ): string | null {
    if (typeof Headers !== 'undefined' && headers instanceof Headers) {
      return headers.get(name);
    }
    const lower = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== lower) continue;
      return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
    }
    return null;
  }

  /**
   * Yields every item of a page-numbered list until the vendor reports no
   * next page, a page comes back empty, or `maxPages` pages were read.
   */
  private async *__paginate<T>(
    fetchPage: (page: number, limit: number) => Promise<AffonsoPage<T>>,
    limit: number | undefined,
    maxPages: number = DEFAULT_MAX_PAGES,
  ): AsyncGenerator<T, void, unknown> {
    const size = limit ?? DEFAULT_PAGE_SIZE;
    for (let page = 1; page <= maxPages; page++) {
      const { data, pagination } = await fetchPage(page, size);
      yield* data;
      if (!pagination.hasNextPage || data.length === 0) return;
    }
  }

  /** The shared `page` / `limit` query of a page-numbered list. */
  private static __pageQuery(
    options: PageOptions,
    maxLimit: number,
  ): Record<string, string> {
    const query: Record<string, string> = {};
    if (options.page !== undefined) {
      Affonso.__requireRange(options.page, 'page', 1, Number.MAX_SAFE_INTEGER);
      query.page = String(options.page);
    }
    if (options.limit !== undefined) {
      Affonso.__requireRange(options.limit, 'limit', 1, maxLimit);
      query.limit = String(options.limit);
    }
    return query;
  }

  /** Sets `query[key]` only when `value` is a non-empty string. */
  private static __set(
    query: Record<string, string>,
    key: string,
    value: string | undefined,
  ): void {
    if (value !== undefined && value !== '') query[key] = value;
  }

  /** A JSON-body endpoint. */
  private static __json(
    method: 'POST' | 'PUT',
    path: string,
    payload: unknown,
  ): RESTlerEndpoint {
    return {
      path,
      method,
      contentType: 'JSON',
      payload: payload as Record<string, unknown>,
    };
  }

  /** Rejects a blank path id before it becomes a request to the collection endpoint. */
  private static __requireId(value: string, name: string): void {
    if (typeof value !== 'string' || value.trim() === '') {
      Affonso.__reject(`\`${name}\` must be a non-empty string`);
    }
  }

  /** Rejects a non-integer or out-of-range paging value. */
  private static __requireRange(
    value: number,
    name: string,
    min: number,
    max: number,
  ): void {
    if (!Number.isInteger(value) || value < min || value > max) {
      Affonso.__reject(`\`${name}\` must be an integer from ${min} to ${max}`);
    }
  }

  /** Throws `REQUEST_VALIDATION_ERROR` with `reason`. */
  private static __reject(reason: string): never {
    throw new AffonsoError('REQUEST_VALIDATION_ERROR', { reason });
  }

  /** Parses `input` against `guard`, re-throwing a Guardian failure as this connect's error. */
  private static __validate<B>(guard: BaseGuardian<B>, input: unknown): B {
    try {
      return guard.parse(input);
    } catch (cause) {
      throw new AffonsoError(
        'REQUEST_VALIDATION_ERROR',
        {
          reason: cause instanceof Error ? cause.message : 'validation failed',
          responseError: (cause as GuardianError | undefined)?.toJSON?.(),
        },
        cause instanceof Error ? cause : undefined,
      );
    }
  }

  /**
   * Validates the options this connect owns beyond `RESTlerOptions`. Runs
   * only for keys present on the constructor argument.
   */
  protected override _processOption<K extends keyof AffonsoOptions>(
    key: K,
    value: AffonsoOptions[K],
  ): AffonsoOptions[K] {
    if (key === 'auth') {
      const auth = value as unknown as AffonsoAuth;
      if (
        !auth || auth.type !== 'BEARER' || typeof auth.token !== 'string' ||
        auth.token.trim() === ''
      ) {
        throw new AffonsoError('CONFIG_INVALID_API_KEY');
      }
      // RESTler's own default scheme is the literal `BEARER`; Affonso
      // documents `Bearer`.
      value = { ...auth, prefix: auth.prefix ?? 'Bearer' } as AffonsoOptions[K];
    }
    // deno-lint-ignore no-explicit-any
    return super._processOption(key as any, value);
  }

  /** Requests a `{ success, data }` endpoint and returns the validated `data`. */
  private async __requestData<B>(
    endpoint: RESTlerEndpoint,
    guard: BaseGuardian<B>,
  ): Promise<B> {
    const body = await this.__requestAndValidate(endpoint, dataEnvelope(guard));
    return body.data;
  }

  /** Requests a page-numbered list and normalizes its pagination. */
  private async __requestPage<B>(
    endpoint: RESTlerEndpoint,
    item: BaseGuardian<B>,
  ): Promise<AffonsoPage<B>> {
    const body = await this.__requestAndValidate(endpoint, pageEnvelope(item));
    const p = body.pagination;
    const totalPages = p.totalPages ?? p.total_pages ??
      (p.limit > 0 ? Math.ceil(p.total / p.limit) : 0);
    return {
      data: body.data,
      pagination: {
        page: p.page,
        limit: p.limit,
        total: p.total,
        totalPages,
        hasNextPage: p.hasNextPage ?? p.has_next_page ?? p.page < totalPages,
        hasPrevPage: p.hasPrevPage ?? p.has_prev_page ?? p.page > 1,
      },
    };
  }

  /**
   * Makes a request and validates its response body against `guard`,
   * unwrapping RESTler's generic {@link RESTlerResponseValidationError}
   * into an {@link AffonsoError}.
   */
  private async __requestAndValidate<B>(
    endpoint: RESTlerEndpoint,
    guard: BaseGuardian<B>,
  ): Promise<B> {
    try {
      const resp = await this._makeRequest(endpoint, {
        responseSchema: (data) => guard.parse(data),
      });
      return resp.body as B;
    } catch (err) {
      if (err instanceof RESTlerResponseValidationError) {
        throw new AffonsoError('RESPONSE_ERROR', {
          responseError: (err.cause as GuardianError | undefined)?.toJSON(),
        }, err);
      }
      throw err;
    }
  }

  /**
   * Every request funnels through here, so a transport failure surfaces as
   * this connect's own error on every path: a timeout as `TIMEOUT`, a
   * failure before any response as `NETWORK_ERROR`, and an exhausted
   * RESTler rate-limit retry (`maxRetryWait`) as `RATE_LIMITED` — all
   * `transient`. An {@link AffonsoError} from the response handler passes
   * through unchanged.
   */
  protected override async _makeRequest<H = ResponseBody, B = H>(
    endpoint: RESTlerEndpoint,
    options: RESTlerRequestOptions<H, B> = {},
  ): Promise<RESTlerResponse<B>> {
    try {
      return await super._makeRequest<H, B>(endpoint, options);
    } catch (err) {
      throw this.__transportError(err, endpoint.timeout);
    }
  }

  /** `err` rewrapped as this connect's transient code, or returned unchanged. */
  private __transportError(err: unknown, timeout: number | undefined): unknown {
    if (err instanceof RESTlerRateLimitError) {
      // RESTler retried once (maxRetryWait) and was throttled again, or the
      // vendor's hint exceeded the cap.
      return new AffonsoError('RATE_LIMITED', {
        status: 429,
        retryAfterSeconds: err.getContextValue('retryAfter'),
        retried: err.getContextValue('retried'),
      }, err);
    }
    if (err instanceof RESTlerTimeoutError) {
      return new AffonsoError('TIMEOUT', {
        timeoutSeconds: timeout ?? this._getOption('timeout'),
      }, err);
    }
    // RESTlerResponseValidationError (and the two above) extend
    // RESTlerRequestError: only a bare one is a failure before any response.
    if (
      err instanceof RESTlerRequestError &&
      !(err instanceof RESTlerResponseValidationError)
    ) {
      return new AffonsoError('NETWORK_ERROR', {}, err);
    }
    return err;
  }

  /**
   * Vendor-wide response handler. Affonso answers a failure with an HTTP
   * status and `{ success: false, error: { code, message } }`; the vendor's
   * `code` is kept as `vendorCode` (and any per-field `issues`) while the
   * classification follows the HTTP status. A 2xx whose body says
   * `success: false` is treated as a failure too.
   */
  private __toError(response: RESTlerResponse<unknown>): unknown {
    const status = response.status;
    const [, parsed] = ErrorResponseSchemaObject.safeParse(response.body);
    if (status === null || (status < 400 && !parsed)) return response.body;

    const detail = parsed
      ? `${parsed.error.message} (${parsed.error.code})`
      : 'no detail';

    let code: VendorErrorName;
    if (status === 401) code = 'AUTH_FAILED';
    else if (status === 403) code = 'FORBIDDEN';
    else if (status === 404) code = 'NOT_FOUND';
    else if (status === 409) code = 'CONFLICT';
    else if (status === 429) code = 'RATE_LIMITED';
    else if (status === 400 || status === 422) code = 'INVALID_REQUEST';
    else if (status >= 500) code = 'SERVICE_UNAVAILABLE';
    else code = 'UNKNOWN_ERROR';

    throw new AffonsoError(code, {
      retryAfterSeconds: this._parseRetryAfter(response.headers) ??
        parsed?.error.retryAfter,
      status,
      detail,
      vendorCode: parsed?.error.code,
      issues: parsed?.error.issues,
      body: response.body,
    });
  }
}

/** `GET /referrals`: `{ success, data, has_more }`. */
const REFERRAL_PAGE: BaseGuardian<
  { success: true; data: ReferralSchema[]; has_more: boolean }
> = Guardian.object({
  success: Guardian.literal(true),
  data: Guardian.array(ReferralSchemaObject),
  has_more: Guardian.boolean().strict(),
}).passthrough() as unknown as BaseGuardian<
  { success: true; data: ReferralSchema[]; has_more: boolean }
>;
