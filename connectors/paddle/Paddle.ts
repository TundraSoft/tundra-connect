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
import { PaddleError } from './errors/mod.ts';
import {
  type AddressSchema,
  AddressSchemaObject,
  type AdjustmentSchema,
  AdjustmentSchemaObject,
  type AdjustmentStatusSchema,
  type CancelSubscriptionRequestSchema,
  CancelSubscriptionRequestSchemaObject,
  type CatalogTypeSchema,
  type ChargeSubscriptionRequestSchema,
  ChargeSubscriptionRequestSchemaObject,
  type CollectionModeSchema,
  type CreateAddressRequestSchema,
  CreateAddressRequestSchemaObject,
  type CreateAdjustmentRequestSchema,
  CreateAdjustmentRequestSchemaObject,
  type CreateCustomerRequestSchema,
  CreateCustomerRequestSchemaObject,
  type CreateDiscountRequestSchema,
  CreateDiscountRequestSchemaObject,
  type CreatePriceRequestSchema,
  CreatePriceRequestSchemaObject,
  type CreateProductRequestSchema,
  CreateProductRequestSchemaObject,
  type CreateTransactionRequestSchema,
  CreateTransactionRequestSchemaObject,
  type CustomDataSchema,
  type CustomerPortalSessionSchema,
  CustomerPortalSessionSchemaObject,
  type CustomerSchema,
  CustomerSchemaObject,
  type DiscountModeSchema,
  type DiscountSchema,
  DiscountSchemaObject,
  type DocumentUrlSchema,
  DocumentUrlSchemaObject,
  type EntityStatusSchema,
  ErrorResponseSchemaObject,
  type EventSchema,
  EventSchemaObject,
  type PaginationSchema,
  PaginationSchemaObject,
  type PauseSubscriptionRequestSchema,
  PauseSubscriptionRequestSchemaObject,
  type PaymentFailureBehaviourSchema,
  type PriceSchema,
  PriceSchemaObject,
  type ProductSchema,
  ProductSchemaObject,
  type ProrationBillingModeSchema,
  type ResumeSubscriptionRequestSchema,
  ResumeSubscriptionRequestSchemaObject,
  type SubscriptionItemRequestSchema,
  type SubscriptionSchema,
  SubscriptionSchemaObject,
  type SubscriptionStatusSchema,
  type TransactionIncludeSchema,
  type TransactionSchema,
  TransactionSchemaObject,
  type TransactionStatusSchema,
  type UpdateAddressRequestSchema,
  UpdateAddressRequestSchemaObject,
  type UpdateCustomerRequestSchema,
  UpdateCustomerRequestSchemaObject,
  type UpdateDiscountRequestSchema,
  UpdateDiscountRequestSchemaObject,
  type UpdatePriceRequestSchema,
  UpdatePriceRequestSchemaObject,
  type UpdateProductRequestSchema,
  UpdateProductRequestSchemaObject,
  type UpdateSubscriptionRequestSchema,
  UpdateSubscriptionRequestSchemaObject,
  type UpdateTransactionRequestSchema,
  UpdateTransactionRequestSchemaObject,
} from './schema/mod.ts';

/** Paddle's sandbox host — test cards, no real money. */
export const SANDBOX_API = 'https://sandbox-api.paddle.com';
/** Paddle's live host — real money. */
export const LIVE_API = 'https://api.paddle.com';

/** Which Paddle environment a client talks to. */
export type PaddleEnvironment = 'sandbox' | 'live';

/** The `Paddle-Version` header this connect's schemas are written against. */
export const PADDLE_API_VERSION = '1';

/**
 * Hard ceiling on how many pages an auto-paging iterator will fetch.
 *
 * Termination normally comes from `has_more: false`. This guards the case
 * that cannot terminate on its own against a rate-limited API that blocks
 * an IP for 60 seconds after a 429. Raise it per call with `maxPages`.
 */
export const DEFAULT_MAX_PAGES = 1000;

/**
 * Default allowed clock drift for {@link Paddle.verifyWebhook}, in
 * seconds. Paddle's own SDKs use 5 seconds. Raise it if your server clock
 * is not NTP-synced.
 */
export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 5;

/**
 * Paddle authenticates with a Bearer API key, so `BEARER` is the only
 * shape admitted here. RESTler's base `_authInjector` emits the header,
 * which is why this connect has no `_authInjector` override. `prefix`
 * defaults to `Bearer`.
 *
 * Keys are environment-specific. Keys created since May 2025 say which
 * one in their prefix (`pdl_sdbx_apikey_…`, `pdl_live_apikey_…`), and the
 * client refuses a key whose prefix contradicts `environment`.
 */
export type PaddleAuth = {
  type: 'BEARER';
  /** Paddle API key, from Developer tools → Authentication. */
  token: string;
  /** Authorization scheme. Defaults to `Bearer`. */
  prefix?: string;
};

/** Options for configuring a {@link Paddle} client. */
export type PaddleOptions = Omit<RESTlerOptions, 'auth'> & {
  /** See {@link PaddleAuth}. */
  auth: PaddleAuth;
  /**
   * Which environment to talk to. **Defaults to `'sandbox'`**: this client
   * moves real money, so the safe environment is the one you get by
   * omission and production is an explicit choice. An explicit `baseURL`
   * overrides the host, but the key-prefix check still uses this value.
   */
  environment?: PaddleEnvironment;
};

/** One page of a Paddle list. */
export type PaddlePage<T> = {
  /** The items on this page. */
  data: T[];
  /** Cursor details; `has_more` says whether to fetch again. */
  pagination: PaginationSchema;
  /** Paddle's request id — quote it to Paddle support. */
  requestId: string;
};

/**
 * Paging and ordering shared by every list call. Paddle pages by cursor:
 * pass the id of the last item you have as `after`, or use the matching
 * `listAll*` iterator, which does it for you.
 */
export type ListOptions = {
  /** Return items after this Paddle id. */
  after?: string;
  /**
   * Page size. Paddle's maximum is 200 for most lists, 30 for
   * transactions and 50 for adjustments; a larger value is rejected
   * locally.
   */
  perPage?: number;
  /** `id[ASC]` or `id[DESC]` (Paddle's default); some lists sort by more fields. */
  orderBy?: string;
};

/** Options for a `listAll*` iterator: the list's filters plus a page cap. */
export type ListAllOptions<T extends ListOptions> = Omit<T, 'after'> & {
  /** Stop after this many pages. Defaults to {@link DEFAULT_MAX_PAGES}. */
  maxPages?: number;
};

/** A date filter: each bound is an RFC 3339 time. */
export type DateRangeFilter = {
  /** Strictly before. */
  lt?: string;
  /** At or before. */
  lte?: string;
  /** Strictly after. */
  gt?: string;
  /** At or after. */
  gte?: string;
};

/** Filters for {@link Paddle.listProducts}. */
export type ListProductsOptions = ListOptions & {
  id?: string[];
  status?: EntityStatusSchema[];
  taxCategory?: string[];
  type?: CatalogTypeSchema;
};

/** Options for {@link Paddle.findProductsByCustomData}. */
export type FindProductsByCustomDataOptions =
  & Omit<ListProductsOptions, 'after' | 'status'>
  & {
    /** Also search archived products. Default `false`: active only. */
    includeArchived?: boolean;
    /** Stop after this many pages. Default 1000. */
    maxPages?: number;
  };

/** Filters for {@link Paddle.listPrices}. */
export type ListPricesOptions = ListOptions & {
  id?: string[];
  productId?: string[];
  status?: EntityStatusSchema[];
  /** `true` for recurring prices only, `false` for one-time only. */
  recurring?: boolean;
  type?: CatalogTypeSchema;
};

/** Filters for {@link Paddle.listDiscounts}. */
export type ListDiscountsOptions = ListOptions & {
  id?: string[];
  code?: string[];
  status?: EntityStatusSchema[];
  mode?: DiscountModeSchema;
};

/** Filters for {@link Paddle.listCustomers}. */
export type ListCustomersOptions = ListOptions & {
  id?: string[];
  email?: string[];
  status?: EntityStatusSchema[];
  /** Free-text search over id, name and email. */
  search?: string;
};

/** Filters for {@link Paddle.listAddresses}. */
export type ListAddressesOptions = ListOptions & {
  id?: string[];
  status?: EntityStatusSchema[];
  /** Free-text search over the address fields. */
  search?: string;
};

/** Filters for {@link Paddle.listTransactions}. */
export type ListTransactionsOptions = ListOptions & {
  id?: string[];
  customerId?: string[];
  subscriptionId?: string[];
  status?: TransactionStatusSchema[];
  invoiceNumber?: string[];
  origin?: string[];
  collectionMode?: CollectionModeSchema;
  createdAt?: DateRangeFilter;
  updatedAt?: DateRangeFilter;
  billedAt?: DateRangeFilter;
  /** Related entities to embed, e.g. `customer`. */
  include?: TransactionIncludeSchema[];
};

/** Filters for {@link Paddle.listSubscriptions}. */
export type ListSubscriptionsOptions = ListOptions & {
  id?: string[];
  customerId?: string[];
  addressId?: string[];
  priceId?: string[];
  status?: SubscriptionStatusSchema[];
  collectionMode?: CollectionModeSchema;
  /** `cancel`, `pause` or `resume`. */
  scheduledChangeAction?: string[];
};

/** Filters for {@link Paddle.listAdjustments}. */
export type ListAdjustmentsOptions = ListOptions & {
  id?: string[];
  transactionId?: string[];
  subscriptionId?: string[];
  customerId?: string[];
  status?: AdjustmentStatusSchema[];
  /** `refund`, `credit`, `chargeback`, ... */
  action?: string;
};

/** Filters for {@link Paddle.listRefunds}: the adjustment filters, less `action`. */
export type ListRefundsOptions = Omit<ListAdjustmentsOptions, 'action'>;

/** Arguments to {@link Paddle.createRefund}: an adjustment request, less `action`. */
export type CreateRefundRequest = Omit<CreateAdjustmentRequestSchema, 'action'>;

/** Arguments to {@link Paddle.changePlan}. */
export type ChangePlanRequest = {
  /** The COMPLETE new item list; an item left out is removed. */
  items: SubscriptionItemRequestSchema[];
  /** How Paddle bills the change. Required. */
  proration_billing_mode: ProrationBillingModeSchema;
  /** What happens if an immediate charge fails. Paddle's default is `prevent_change`. */
  on_payment_failure?: PaymentFailureBehaviourSchema;
};

/** Filters for {@link Paddle.listEvents}. Paddle keeps events for 90 days. */
export type ListEventsOptions = ListOptions & {
  /** e.g. `['transaction.completed', 'subscription.canceled']`. */
  eventType?: string[];
};

/** Options for reading a transaction. */
export type GetTransactionOptions = {
  /** Related entities to embed, e.g. `customer`. */
  include?: TransactionIncludeSchema[];
};

/** Options for an invoice or credit-note PDF link. */
export type DocumentOptions = {
  /** `attachment` (Paddle's default) downloads; `inline` opens in the browser. */
  disposition?: 'attachment' | 'inline';
};

/** Options for {@link Paddle.createCustomerPortalSession}. */
export type CustomerPortalSessionOptions = {
  /** Up to 25 subscriptions to get deep links for. */
  subscriptionIds?: string[];
};

/** Headers as a `Headers` object or a plain record (Node, Express). */
export type WebhookHeadersLike =
  | Headers
  | Record<string, string | string[] | undefined>;

/** Arguments to {@link Paddle.verifyWebhook}. */
export type VerifyWebhookOptions = {
  /** The RAW request body exactly as received — never re-serialized. */
  payload: string;
  /** The request headers; `Paddle-Signature` is read from them. */
  headers?: WebhookHeadersLike;
  /** The `Paddle-Signature` value, when you already have it instead of `headers`. */
  signature?: string;
  /** The notification destination's secret key, `pdl_ntfset_…`. */
  secret: string;
  /** Allowed drift in seconds. Defaults to {@link DEFAULT_WEBHOOK_TOLERANCE_SECONDS}. */
  toleranceSeconds?: number;
  /** "Now" in milliseconds, for tests. Defaults to `Date.now()`. */
  nowMs?: number;
};

type VendorErrorName =
  | 'AUTH_FAILED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INVALID_REQUEST'
  | 'SERVICE_UNAVAILABLE'
  | 'UNKNOWN_ERROR';

type QueryValue = string | number | boolean | readonly string[] | undefined;

/** The largest page each list accepts. */
const MAX_PER_PAGE = { default: 200, transactions: 30, adjustments: 50 };

/**
 * Paddle Billing client — the surface a SaaS checkout and its catalogue
 * need: products, prices and discounts; customers and their addresses;
 * transactions (checkouts and invoices) with their invoice PDFs;
 * subscriptions — update, cancel, pause, resume, activate, one-time
 * charges; refunds and credits; customer portal links; the event log; and
 * webhook signature verification.
 *
 * Paddle is a **merchant of record**: it charges the customer, files the
 * tax and pays you out.
 *
 * Amounts are STRINGS in the currency's smallest unit — `"1999"` is
 * $19.99. Every request sends `Paddle-Version: 1`.
 *
 * @example
 * ```typescript
 * import { Paddle } from '@tundraconnect/paddle';
 *
 * // Defaults to the sandbox — pass environment: 'live' for real money.
 * const paddle = new Paddle({
 *   auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_...' },
 * });
 *
 * const transaction = await paddle.createTransaction({
 *   items: [{ price_id: 'pri_01', quantity: 1 }],
 * });
 * console.log(transaction.checkout?.url); // send the buyer here
 * ```
 */
export class Paddle extends RESTler<PaddleOptions> {
  /** Vendor identifier for this API client. */
  public readonly vendor: string = 'Paddle';

  /** Which environment this client is pointed at. */
  get environment(): PaddleEnvironment {
    return this._getOption('environment') ?? 'sandbox';
  }

  /**
   * Creates a Paddle client.
   *
   * @param options - Configuration options for the client.
   * @param options.auth - `{ type: 'BEARER', token, prefix? }` — an API
   * key for the matching environment.
   * @param options.environment - `'sandbox'` (default) or `'live'`.
   * @throws {PaddleError} `CONFIG_INVALID_API_KEY` when `auth` is missing,
   * isn't `BEARER`, or its `token` is blank; `CONFIG_INVALID_ENVIRONMENT`
   * when `environment` is neither `'sandbox'` nor `'live'`;
   * `CONFIG_ENVIRONMENT_MISMATCH` when the key's prefix names the other
   * environment.
   */
  constructor(options: EventOptionKeys<PaddleOptions, RESTlerEvents>) {
    const environment = (options as PaddleOptions).environment ?? 'sandbox';
    super(options as PaddleOptions, {
      // Resolved before super() so the default host tracks `environment`;
      // an explicit baseURL still wins, since these are defaults only.
      baseURL: environment === 'live' ? LIVE_API : SANDBOX_API,
      timeout: 30,
      contentType: 'JSON',
    });
    if (!this._hasOption('auth')) {
      throw new PaddleError('CONFIG_INVALID_API_KEY');
    }
    const token = this._getOption('auth').token;
    const keyEnvironment = token.startsWith('pdl_live_')
      ? 'live'
      : token.startsWith('pdl_sdbx_')
      ? 'sandbox'
      : undefined;
    if (keyEnvironment && keyEnvironment !== this.environment) {
      throw new PaddleError('CONFIG_ENVIRONMENT_MISMATCH', {
        keyEnvironment,
        environment: this.environment,
      });
    }
    this._responseHandler = (response) => this.__toError(response);
  }

  // ── Products ────────────────────────────────────────────────────────────

  /**
   * Create a product — `POST /products`. Price it with
   * {@link createPrice}.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` when `request` fails
   * local validation; `INVALID_REQUEST`, `AUTH_FAILED`, `FORBIDDEN`,
   * `RATE_LIMITED`, `SERVICE_UNAVAILABLE` from Paddle; `RESPONSE_ERROR`
   * when the body fails validation; `TIMEOUT` or `NETWORK_ERROR` when no
   * response arrives.
   *
   * @example
   * ```typescript
   * const product = await paddle.createProduct({
   *   name: 'Pro plan',
   *   tax_category: 'saas',
   * });
   * ```
   */
  public async createProduct(
    request: CreateProductRequestSchema,
  ): Promise<ProductSchema> {
    const payload = Paddle.__validate(
      CreateProductRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      { path: '/products', method: 'POST', payload },
      ProductSchemaObject,
    );
  }

  /**
   * Fetch one product — `GET /products/{product_id}`.
   *
   * @throws {PaddleError} `NOT_FOUND` when no such product exists, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const product = await paddle.getProduct('pro_01');
   * ```
   */
  public async getProduct(productId: string): Promise<ProductSchema> {
    Paddle.__requireId(productId, 'productId');
    return await this.__requestData(
      { path: `/products/${encodeURIComponent(productId)}`, method: 'GET' },
      ProductSchemaObject,
    );
  }

  /**
   * One page of products — `GET /products`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listProducts({ status: ['active'] });
   * ```
   */
  public async listProducts(
    options: ListProductsOptions = {},
  ): Promise<PaddlePage<ProductSchema>> {
    return await this.__list('/products', ProductSchemaObject, options, {
      id: options.id,
      status: options.status,
      tax_category: options.taxCategory,
      type: options.type,
    });
  }

  /**
   * Every product matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listProducts}, plus
   * `PAGINATION_STALLED` when Paddle's cursor stops advancing.
   *
   * @example
   * ```typescript
   * for await (const product of paddle.listAllProducts()) {
   *   console.log(product.name);
   * }
   * ```
   */
  public async *listAllProducts(
    options: ListAllOptions<ListProductsOptions> = {},
  ): AsyncGenerator<ProductSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listProducts({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Find the products whose `custom_data` holds every entry of `match`.
   *
   * Paddle cannot filter by `custom_data`, so this walks the product list
   * and compares locally, one request per page. Values compare strictly
   * (`{ seats: 5 }` does not match `{ seats: '5' }`), and only top-level
   * keys are compared, so match on primitive values.
   *
   * The Dodo Payments connect calls this `findProductsByMetadata`; Paddle
   * calls the field `custom_data`.
   *
   * @returns Every match. An empty array means none.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for an empty `match`,
   * which would match every product; otherwise as {@link listAllProducts}.
   *
   * @example
   * ```typescript
   * const [existing] = await paddle.findProductsByCustomData(
   *   { plan_code: 'pro_monthly' },
   *   { includeArchived: true },
   * );
   * if (!existing) {
   *   // create it
   * }
   * ```
   */
  public async findProductsByCustomData(
    match: CustomDataSchema,
    options: FindProductsByCustomDataOptions = {},
  ): Promise<ProductSchema[]> {
    const entries = Object.entries(match ?? {});
    if (entries.length === 0) {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: '`match` must have at least one custom_data entry',
      });
    }
    const { includeArchived = false, ...filters } = options;
    const status: EntityStatusSchema[] = includeArchived
      ? ['active', 'archived']
      : ['active'];
    const found: ProductSchema[] = [];
    for await (const product of this.listAllProducts({ ...filters, status })) {
      const data = product.custom_data ?? {};
      if (entries.every(([key, value]) => data[key] === value)) {
        found.push(product);
      }
    }
    return found;
  }

  /**
   * Update a product — `PATCH /products/{product_id}`. Pass
   * `status: 'archived'` to archive it; Paddle never deletes products.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updateProduct('pro_01', { status: 'archived' });
   * ```
   */
  public async updateProduct(
    productId: string,
    request: UpdateProductRequestSchema,
  ): Promise<ProductSchema> {
    Paddle.__requireId(productId, 'productId');
    const payload = Paddle.__validate(
      UpdateProductRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/products/${encodeURIComponent(productId)}`,
        method: 'PATCH',
        payload,
      },
      ProductSchemaObject,
    );
  }

  /**
   * Archive a product — `PATCH /products/{product_id}` with
   * `status: 'archived'`. Paddle never deletes products; an archived one
   * can't be added to new checkouts, and existing subscriptions keep it.
   *
   * @throws {PaddleError} as {@link updateProduct}.
   *
   * @example
   * ```typescript
   * await paddle.archiveProduct('pro_01');
   * ```
   */
  public async archiveProduct(productId: string): Promise<ProductSchema> {
    return await this.updateProduct(productId, { status: 'archived' });
  }

  /**
   * Restore an archived product — `PATCH /products/{product_id}` with
   * `status: 'active'`.
   *
   * @throws {PaddleError} as {@link updateProduct}.
   *
   * @example
   * ```typescript
   * await paddle.unarchiveProduct('pro_01');
   * ```
   */
  public async unarchiveProduct(productId: string): Promise<ProductSchema> {
    return await this.updateProduct(productId, { status: 'active' });
  }

  // ── Prices ──────────────────────────────────────────────────────────────

  /**
   * Create a price for a product — `POST /prices`. Omit `billing_cycle`
   * for a one-time price.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const price = await paddle.createPrice({
   *   product_id: 'pro_01',
   *   description: 'Monthly',
   *   unit_price: { amount: '1500', currency_code: 'USD' },
   *   billing_cycle: { interval: 'month', frequency: 1 },
   * });
   * ```
   */
  public async createPrice(
    request: CreatePriceRequestSchema,
  ): Promise<PriceSchema> {
    const payload = Paddle.__validate(CreatePriceRequestSchemaObject, request);
    return await this.__requestData(
      { path: '/prices', method: 'POST', payload },
      PriceSchemaObject,
    );
  }

  /**
   * Fetch one price — `GET /prices/{price_id}`.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const price = await paddle.getPrice('pri_01');
   * ```
   */
  public async getPrice(priceId: string): Promise<PriceSchema> {
    Paddle.__requireId(priceId, 'priceId');
    return await this.__requestData(
      { path: `/prices/${encodeURIComponent(priceId)}`, method: 'GET' },
      PriceSchemaObject,
    );
  }

  /**
   * One page of prices — `GET /prices`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listPrices({ productId: ['pro_01'] });
   * ```
   */
  public async listPrices(
    options: ListPricesOptions = {},
  ): Promise<PaddlePage<PriceSchema>> {
    return await this.__list('/prices', PriceSchemaObject, options, {
      id: options.id,
      product_id: options.productId,
      status: options.status,
      recurring: options.recurring,
      type: options.type,
    });
  }

  /**
   * Every price matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listPrices}, plus `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const price of paddle.listAllPrices({ status: ['active'] })) {
   *   console.log(price.id);
   * }
   * ```
   */
  public async *listAllPrices(
    options: ListAllOptions<ListPricesOptions> = {},
  ): AsyncGenerator<PriceSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listPrices({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Update a price — `PATCH /prices/{price_id}`. Existing subscriptions
   * keep the price they were created with until you update them.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updatePrice('pri_01', { status: 'archived' });
   * ```
   */
  public async updatePrice(
    priceId: string,
    request: UpdatePriceRequestSchema,
  ): Promise<PriceSchema> {
    Paddle.__requireId(priceId, 'priceId');
    const payload = Paddle.__validate(UpdatePriceRequestSchemaObject, request);
    return await this.__requestData(
      {
        path: `/prices/${encodeURIComponent(priceId)}`,
        method: 'PATCH',
        payload,
      },
      PriceSchemaObject,
    );
  }

  // ── Discounts ───────────────────────────────────────────────────────────

  /**
   * Create a discount — `POST /discounts`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` (including a flat
   * discount without `currency_code`), plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const discount = await paddle.createDiscount({
   *   type: 'percentage',
   *   amount: '20',
   *   description: 'Launch week',
   *   code: 'LAUNCH20',
   * });
   * ```
   */
  public async createDiscount(
    request: CreateDiscountRequestSchema,
  ): Promise<DiscountSchema> {
    const payload = Paddle.__validate(
      CreateDiscountRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      { path: '/discounts', method: 'POST', payload },
      DiscountSchemaObject,
    );
  }

  /**
   * Fetch one discount — `GET /discounts/{discount_id}`.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const discount = await paddle.getDiscount('dsc_01');
   * ```
   */
  public async getDiscount(discountId: string): Promise<DiscountSchema> {
    Paddle.__requireId(discountId, 'discountId');
    return await this.__requestData(
      { path: `/discounts/${encodeURIComponent(discountId)}`, method: 'GET' },
      DiscountSchemaObject,
    );
  }

  /**
   * One page of discounts — `GET /discounts`. Filter by `code` to look a
   * discount up by the code a customer typed.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listDiscounts({ code: ['LAUNCH20'] });
   * ```
   */
  public async listDiscounts(
    options: ListDiscountsOptions = {},
  ): Promise<PaddlePage<DiscountSchema>> {
    return await this.__list('/discounts', DiscountSchemaObject, options, {
      id: options.id,
      code: options.code,
      status: options.status,
      mode: options.mode,
    });
  }

  /**
   * Every discount matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listDiscounts}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const discount of paddle.listAllDiscounts()) {
   *   console.log(discount.code);
   * }
   * ```
   */
  public async *listAllDiscounts(
    options: ListAllOptions<ListDiscountsOptions> = {},
  ): AsyncGenerator<DiscountSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listDiscounts({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Look a discount up by the code a customer typed — `GET
   * /discounts?code=…`, reduced to the one match.
   *
   * @throws {PaddleError} `NOT_FOUND` when no discount has that code;
   * `REQUEST_VALIDATION_ERROR` for a blank code; plus the usual vendor,
   * validation and transport codes.
   *
   * @example
   * ```typescript
   * const discount = await paddle.getDiscountByCode('LAUNCH20');
   * ```
   */
  public async getDiscountByCode(code: string): Promise<DiscountSchema> {
    Paddle.__requireId(code, 'code');
    const page = await this.listDiscounts({ code: [code.trim()] });
    const discount = page.data[0];
    if (!discount) {
      throw new PaddleError('NOT_FOUND', {
        status: 404,
        detail: `no discount has the code '${code.trim()}'`,
        requestId: page.requestId,
      });
    }
    return discount;
  }

  /**
   * Update a discount — `PATCH /discounts/{discount_id}`. Pass
   * `status: 'archived'` to stop redemptions.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updateDiscount('dsc_01', { usage_limit: 100 });
   * ```
   */
  public async updateDiscount(
    discountId: string,
    request: UpdateDiscountRequestSchema,
  ): Promise<DiscountSchema> {
    Paddle.__requireId(discountId, 'discountId');
    const payload = Paddle.__validate(
      UpdateDiscountRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/discounts/${encodeURIComponent(discountId)}`,
        method: 'PATCH',
        payload,
      },
      DiscountSchemaObject,
    );
  }

  /**
   * Archive a discount — `PATCH /discounts/{discount_id}` with
   * `status: 'archived'`. The code stops working at checkout. Paddle never
   * deletes discounts, so unlike Dodo's `deleteDiscount` this can be
   * undone with {@link unarchiveDiscount}.
   *
   * @throws {PaddleError} as {@link updateDiscount}.
   *
   * @example
   * ```typescript
   * await paddle.archiveDiscount('dsc_01');
   * ```
   */
  public async archiveDiscount(discountId: string): Promise<DiscountSchema> {
    return await this.updateDiscount(discountId, { status: 'archived' });
  }

  /**
   * Restore an archived discount — `PATCH /discounts/{discount_id}` with
   * `status: 'active'`.
   *
   * @throws {PaddleError} as {@link updateDiscount}.
   *
   * @example
   * ```typescript
   * await paddle.unarchiveDiscount('dsc_01');
   * ```
   */
  public async unarchiveDiscount(discountId: string): Promise<DiscountSchema> {
    return await this.updateDiscount(discountId, { status: 'active' });
  }

  // ── Customers and addresses ─────────────────────────────────────────────

  /**
   * Create a customer — `POST /customers`. Emails are unique: a second
   * customer with the same email is a `CONFLICT`, and Paddle's message
   * names the existing customer's id.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `CONFLICT`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const customer = await paddle.createCustomer({
   *   email: 'ada@example.com',
   *   name: 'Ada Lovelace',
   * });
   * ```
   */
  public async createCustomer(
    request: CreateCustomerRequestSchema,
  ): Promise<CustomerSchema> {
    const payload = Paddle.__validate(
      CreateCustomerRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      { path: '/customers', method: 'POST', payload },
      CustomerSchemaObject,
    );
  }

  /**
   * Fetch one customer — `GET /customers/{customer_id}`.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const customer = await paddle.getCustomer('ctm_01');
   * ```
   */
  public async getCustomer(customerId: string): Promise<CustomerSchema> {
    Paddle.__requireId(customerId, 'customerId');
    return await this.__requestData(
      { path: `/customers/${encodeURIComponent(customerId)}`, method: 'GET' },
      CustomerSchemaObject,
    );
  }

  /**
   * One page of customers — `GET /customers`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listCustomers({ email: ['ada@example.com'] });
   * const customer = page.data[0];
   * ```
   */
  public async listCustomers(
    options: ListCustomersOptions = {},
  ): Promise<PaddlePage<CustomerSchema>> {
    return await this.__list('/customers', CustomerSchemaObject, options, {
      id: options.id,
      email: options.email,
      status: options.status,
      search: options.search,
    });
  }

  /**
   * Every customer matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listCustomers}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const customer of paddle.listAllCustomers()) {
   *   console.log(customer.email);
   * }
   * ```
   */
  public async *listAllCustomers(
    options: ListAllOptions<ListCustomersOptions> = {},
  ): AsyncGenerator<CustomerSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listCustomers({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Update a customer — `PATCH /customers/{customer_id}`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `CONFLICT`, plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updateCustomer('ctm_01', { name: 'Ada King' });
   * ```
   */
  public async updateCustomer(
    customerId: string,
    request: UpdateCustomerRequestSchema,
  ): Promise<CustomerSchema> {
    Paddle.__requireId(customerId, 'customerId');
    const payload = Paddle.__validate(
      UpdateCustomerRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/customers/${encodeURIComponent(customerId)}`,
        method: 'PATCH',
        payload,
      },
      CustomerSchemaObject,
    );
  }

  /**
   * Add an address to a customer —
   * `POST /customers/{customer_id}/addresses`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const address = await paddle.createAddress('ctm_01', {
   *   country_code: 'US',
   *   postal_code: '10021',
   * });
   * ```
   */
  public async createAddress(
    customerId: string,
    request: CreateAddressRequestSchema,
  ): Promise<AddressSchema> {
    Paddle.__requireId(customerId, 'customerId');
    const payload = Paddle.__validate(
      CreateAddressRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/customers/${encodeURIComponent(customerId)}/addresses`,
        method: 'POST',
        payload,
      },
      AddressSchemaObject,
    );
  }

  /**
   * Fetch one of a customer's addresses —
   * `GET /customers/{customer_id}/addresses/{address_id}`.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const address = await paddle.getAddress('ctm_01', 'add_01');
   * ```
   */
  public async getAddress(
    customerId: string,
    addressId: string,
  ): Promise<AddressSchema> {
    Paddle.__requireId(customerId, 'customerId');
    Paddle.__requireId(addressId, 'addressId');
    return await this.__requestData(
      {
        path: `/customers/${encodeURIComponent(customerId)}/addresses/${
          encodeURIComponent(addressId)
        }`,
        method: 'GET',
      },
      AddressSchemaObject,
    );
  }

  /**
   * One page of a customer's addresses —
   * `GET /customers/{customer_id}/addresses`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listAddresses('ctm_01');
   * ```
   */
  public async listAddresses(
    customerId: string,
    options: ListAddressesOptions = {},
  ): Promise<PaddlePage<AddressSchema>> {
    Paddle.__requireId(customerId, 'customerId');
    return await this.__list(
      `/customers/${encodeURIComponent(customerId)}/addresses`,
      AddressSchemaObject,
      options,
      { id: options.id, status: options.status, search: options.search },
    );
  }

  /**
   * Update one of a customer's addresses —
   * `PATCH /customers/{customer_id}/addresses/{address_id}`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updateAddress('ctm_01', 'add_01', { city: 'New York' });
   * ```
   */
  public async updateAddress(
    customerId: string,
    addressId: string,
    request: UpdateAddressRequestSchema,
  ): Promise<AddressSchema> {
    Paddle.__requireId(customerId, 'customerId');
    Paddle.__requireId(addressId, 'addressId');
    const payload = Paddle.__validate(
      UpdateAddressRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/customers/${encodeURIComponent(customerId)}/addresses/${
          encodeURIComponent(addressId)
        }`,
        method: 'PATCH',
        payload,
      },
      AddressSchemaObject,
    );
  }

  /**
   * Create authenticated customer-portal links —
   * `POST /customers/{customer_id}/portal-sessions`.
   *
   * Every returned URL signs the holder in as the customer. Send it only
   * to that customer, right away, and never log it.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` (more than 25
   * subscriptions), `NOT_FOUND`, plus the usual vendor, validation and
   * transport codes.
   *
   * @example
   * ```typescript
   * const session = await paddle.createCustomerPortalSession('ctm_01', {
   *   subscriptionIds: ['sub_01'],
   * });
   * console.log(session.urls.general.overview);
   * ```
   */
  public async createCustomerPortalSession(
    customerId: string,
    options: CustomerPortalSessionOptions = {},
  ): Promise<CustomerPortalSessionSchema> {
    Paddle.__requireId(customerId, 'customerId');
    const ids = options.subscriptionIds ?? [];
    if (ids.length > 25 || new Set(ids).size !== ids.length) {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: '`subscriptionIds` must hold at most 25 distinct ids',
      });
    }
    return await this.__requestData(
      {
        path: `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
        method: 'POST',
        payload: ids.length > 0 ? { subscription_ids: ids } : {},
      },
      CustomerPortalSessionSchemaObject,
    );
  }

  // ── Transactions ────────────────────────────────────────────────────────

  /**
   * Create a transaction — `POST /transactions`.
   *
   * Without a `status` it is a checkout: once `ready` (it has a customer
   * and address, or you collect them at checkout), `checkout.url` is the
   * link to send the buyer to. That needs a default payment link set in
   * your Paddle checkout settings. With `collection_mode: 'manual'` and
   * `status: 'billed'` it is an invoice.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const transaction = await paddle.createTransaction({
   *   items: [{ price_id: 'pri_01', quantity: 1 }],
   *   customer_id: 'ctm_01',
   *   custom_data: { order_id: 'ord_42' },
   * });
   * ```
   */
  public async createTransaction(
    request: CreateTransactionRequestSchema,
    options: GetTransactionOptions = {},
  ): Promise<TransactionSchema> {
    const payload = Paddle.__validate(
      CreateTransactionRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: '/transactions',
        method: 'POST',
        payload,
        query: Paddle.__query({ include: options.include }),
      },
      TransactionSchemaObject,
    );
  }

  /**
   * Fetch one transaction — `GET /transactions/{transaction_id}`.
   *
   * This is the authoritative check after a checkout. **Never trust the
   * browser redirect alone**: the buyer controls it. Read `status` here
   * (or use {@link isPaid}), or act on a verified webhook.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const transaction = await paddle.getTransaction('txn_01', {
   *   include: ['customer'],
   * });
   * ```
   */
  public async getTransaction(
    transactionId: string,
    options: GetTransactionOptions = {},
  ): Promise<TransactionSchema> {
    Paddle.__requireId(transactionId, 'transactionId');
    return await this.__requestData(
      {
        path: `/transactions/${encodeURIComponent(transactionId)}`,
        method: 'GET',
        query: Paddle.__query({ include: options.include }),
      },
      TransactionSchemaObject,
    );
  }

  /**
   * Whether a transaction's money arrived — `GET
   * /transactions/{transaction_id}`, reduced to a boolean.
   *
   * `true` only for `paid` and `completed`. `billed` is an issued invoice,
   * and `ready`, `draft` and `past_due` have collected nothing.
   *
   * @throws {PaddleError} as {@link getTransaction}.
   *
   * @example
   * ```typescript
   * if (await paddle.isPaid('txn_01')) {
   *   // fulfil the order
   * }
   * ```
   */
  public async isPaid(transactionId: string): Promise<boolean> {
    const transaction = await this.getTransaction(transactionId);
    return transaction.status === 'paid' || transaction.status === 'completed';
  }

  /**
   * One page of transactions — `GET /transactions`. Paddle caps this list
   * at 30 per page.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listTransactions({
   *   customerId: ['ctm_01'],
   *   status: ['completed'],
   * });
   * ```
   */
  public async listTransactions(
    options: ListTransactionsOptions = {},
  ): Promise<PaddlePage<TransactionSchema>> {
    return await this.__list(
      '/transactions',
      TransactionSchemaObject,
      options,
      {
        id: options.id,
        customer_id: options.customerId,
        subscription_id: options.subscriptionId,
        status: options.status,
        invoice_number: options.invoiceNumber,
        origin: options.origin,
        collection_mode: options.collectionMode,
        include: options.include,
        ...Paddle.__dateRange('created_at', options.createdAt),
        ...Paddle.__dateRange('updated_at', options.updatedAt),
        ...Paddle.__dateRange('billed_at', options.billedAt),
      },
      MAX_PER_PAGE.transactions,
    );
  }

  /**
   * Every transaction matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listTransactions}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const txn of paddle.listAllTransactions({ customerId: ['ctm_01'] })) {
   *   console.log(txn.id, txn.status);
   * }
   * ```
   */
  public async *listAllTransactions(
    options: ListAllOptions<ListTransactionsOptions> = {},
  ): AsyncGenerator<TransactionSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listTransactions({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Update a transaction — `PATCH /transactions/{transaction_id}`. Only
   * `draft` and `ready` transactions can change; `status: 'canceled'`
   * also voids a `billed` one.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.updateTransaction('txn_01', { status: 'canceled' });
   * ```
   */
  public async updateTransaction(
    transactionId: string,
    request: UpdateTransactionRequestSchema,
  ): Promise<TransactionSchema> {
    Paddle.__requireId(transactionId, 'transactionId');
    const payload = Paddle.__validate(
      UpdateTransactionRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/transactions/${encodeURIComponent(transactionId)}`,
        method: 'PATCH',
        payload,
      },
      TransactionSchemaObject,
    );
  }

  /**
   * A link to a transaction's invoice PDF —
   * `GET /transactions/{transaction_id}/invoice`. Only `billed` and
   * `completed` transactions with a non-zero total have one. The link
   * expires after an hour.
   *
   * @throws {PaddleError} `NOT_FOUND`, `INVALID_REQUEST` (no invoice yet),
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { url } = await paddle.getTransactionInvoice('txn_01');
   * ```
   */
  public async getTransactionInvoice(
    transactionId: string,
    options: DocumentOptions = {},
  ): Promise<DocumentUrlSchema> {
    Paddle.__requireId(transactionId, 'transactionId');
    return await this.__requestData(
      {
        path: `/transactions/${encodeURIComponent(transactionId)}/invoice`,
        method: 'GET',
        query: Paddle.__query({ disposition: options.disposition }),
      },
      DocumentUrlSchemaObject,
    );
  }

  // ── Subscriptions ───────────────────────────────────────────────────────

  /**
   * Fetch one subscription — `GET /subscriptions/{subscription_id}`.
   * Subscriptions are created by Paddle when a checkout for a recurring
   * price completes; there is no create call.
   *
   * @throws {PaddleError} `NOT_FOUND`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * const subscription = await paddle.getSubscription('sub_01');
   * ```
   */
  public async getSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionSchema> {
    Paddle.__requireId(subscriptionId, 'subscriptionId');
    return await this.__requestData(
      {
        path: `/subscriptions/${encodeURIComponent(subscriptionId)}`,
        method: 'GET',
      },
      SubscriptionSchemaObject,
    );
  }

  /**
   * One page of subscriptions — `GET /subscriptions`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listSubscriptions({
   *   customerId: ['ctm_01'],
   *   status: ['active', 'trialing'],
   * });
   * ```
   */
  public async listSubscriptions(
    options: ListSubscriptionsOptions = {},
  ): Promise<PaddlePage<SubscriptionSchema>> {
    return await this.__list(
      '/subscriptions',
      SubscriptionSchemaObject,
      options,
      {
        id: options.id,
        customer_id: options.customerId,
        address_id: options.addressId,
        price_id: options.priceId,
        status: options.status,
        collection_mode: options.collectionMode,
        scheduled_change_action: options.scheduledChangeAction,
      },
    );
  }

  /**
   * Every subscription matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listSubscriptions}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const sub of paddle.listAllSubscriptions({ status: ['past_due'] })) {
   *   console.log(sub.id);
   * }
   * ```
   */
  public async *listAllSubscriptions(
    options: ListAllOptions<ListSubscriptionsOptions> = {},
  ): AsyncGenerator<SubscriptionSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listSubscriptions({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Update a subscription — `PATCH /subscriptions/{subscription_id}`.
   *
   * To change plan, send the COMPLETE new `items` list (an item left out
   * is removed) with a `proration_billing_mode`. The connect rejects an
   * item or billing-date change without one before calling Paddle.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, plus the usual vendor, validation and transport
   * codes.
   *
   * @example
   * ```typescript
   * await paddle.updateSubscription('sub_01', {
   *   items: [{ price_id: 'pri_annual', quantity: 1 }],
   *   proration_billing_mode: 'prorated_immediately',
   * });
   * ```
   */
  public async updateSubscription(
    subscriptionId: string,
    request: UpdateSubscriptionRequestSchema,
  ): Promise<SubscriptionSchema> {
    Paddle.__requireId(subscriptionId, 'subscriptionId');
    const payload = Paddle.__validate(
      UpdateSubscriptionRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      {
        path: `/subscriptions/${encodeURIComponent(subscriptionId)}`,
        method: 'PATCH',
        payload,
      },
      SubscriptionSchemaObject,
    );
  }

  /**
   * Drop a pending cancel, pause or resume — `PATCH
   * /subscriptions/{subscription_id}` with `scheduled_change: null`.
   *
   * @throws {PaddleError} as {@link updateSubscription}.
   *
   * @example
   * ```typescript
   * // The customer changed their mind before the period ended.
   * await paddle.removeScheduledChange('sub_01');
   * ```
   */
  public async removeScheduledChange(
    subscriptionId: string,
  ): Promise<SubscriptionSchema> {
    return await this.updateSubscription(subscriptionId, {
      scheduled_change: null,
    });
  }

  /**
   * Take back a cancellation scheduled for the end of the period.
   *
   * Paddle holds one `scheduled_change` slot, shared by cancel, pause and
   * resume. This reads the subscription first and clears the slot only when
   * it holds a `cancel`, so a scheduled pause is never dropped by mistake.
   * With no scheduled cancellation it returns the subscription unchanged.
   *
   * @throws {PaddleError} as {@link getSubscription} and
   * {@link updateSubscription}.
   *
   * @example
   * ```typescript
   * await paddle.cancelSubscription('sub_01');
   * // ...the customer changes their mind before the period ends:
   * await paddle.undoScheduledCancellation('sub_01');
   * ```
   */
  public async undoScheduledCancellation(
    subscriptionId: string,
  ): Promise<SubscriptionSchema> {
    const subscription = await this.getSubscription(subscriptionId);
    if (subscription.scheduled_change?.action !== 'cancel') return subscription;
    return await this.removeScheduledChange(subscriptionId);
  }

  /**
   * Move a subscription to other prices — `PATCH
   * /subscriptions/{subscription_id}` with the new `items` and a required
   * `proration_billing_mode`.
   *
   * `items` is the COMPLETE new list; an item you leave out is removed.
   * Paddle applies the change at once and bills it by
   * `proration_billing_mode`.
   *
   * @throws {PaddleError} as {@link updateSubscription}.
   *
   * @example
   * ```typescript
   * await paddle.changePlan('sub_01', {
   *   items: [{ price_id: 'pri_annual', quantity: 1 }],
   *   proration_billing_mode: 'prorated_immediately',
   * });
   * ```
   */
  public async changePlan(
    subscriptionId: string,
    request: ChangePlanRequest,
  ): Promise<SubscriptionSchema> {
    const { items, proration_billing_mode, on_payment_failure } = request ??
      {} as ChangePlanRequest;
    if (proration_billing_mode === undefined) {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: '`proration_billing_mode` is required to change plan',
      });
    }
    return await this.updateSubscription(subscriptionId, {
      items,
      proration_billing_mode,
      ...(on_payment_failure ? { on_payment_failure } : {}),
    });
  }

  /**
   * Cancel a subscription — `POST /subscriptions/{subscription_id}/cancel`.
   *
   * By default it cancels at the end of the paid period (a
   * `scheduled_change` until then); `effective_from: 'immediately'` ends
   * it now. A canceled subscription cannot be reinstated.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, plus the usual vendor, validation and transport
   * codes.
   *
   * @example
   * ```typescript
   * await paddle.cancelSubscription('sub_01');
   * ```
   */
  public async cancelSubscription(
    subscriptionId: string,
    request: CancelSubscriptionRequestSchema = {},
  ): Promise<SubscriptionSchema> {
    return await this.__subscriptionAction(
      subscriptionId,
      'cancel',
      Paddle.__validate(CancelSubscriptionRequestSchemaObject, request),
    );
  }

  /**
   * Pause a subscription — `POST /subscriptions/{subscription_id}/pause`.
   * Omit `resume_at` to pause until {@link resumeSubscription}.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, plus the usual vendor, validation and transport
   * codes.
   *
   * @example
   * ```typescript
   * await paddle.pauseSubscription('sub_01', {
   *   resume_at: '2026-06-01T00:00:00Z',
   * });
   * ```
   */
  public async pauseSubscription(
    subscriptionId: string,
    request: PauseSubscriptionRequestSchema = {},
  ): Promise<SubscriptionSchema> {
    return await this.__subscriptionAction(
      subscriptionId,
      'pause',
      Paddle.__validate(PauseSubscriptionRequestSchemaObject, request),
    );
  }

  /**
   * Resume a paused subscription, now or at a set time — `POST
   * /subscriptions/{subscription_id}/resume`.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, plus the usual vendor, validation and transport
   * codes.
   *
   * @example
   * ```typescript
   * await paddle.resumeSubscription('sub_01');
   * ```
   */
  public async resumeSubscription(
    subscriptionId: string,
    request: ResumeSubscriptionRequestSchema = {},
  ): Promise<SubscriptionSchema> {
    return await this.__subscriptionAction(
      subscriptionId,
      'resume',
      Paddle.__validate(ResumeSubscriptionRequestSchemaObject, request),
    );
  }

  /**
   * End a trial early and bill now — `POST
   * /subscriptions/{subscription_id}/activate`. Only automatically
   * collected `trialing` subscriptions can be activated.
   *
   * @throws {PaddleError} `NOT_FOUND`, `INVALID_REQUEST`, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.activateSubscription('sub_01');
   * ```
   */
  public async activateSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionSchema> {
    return await this.__subscriptionAction(subscriptionId, 'activate', {});
  }

  /**
   * Charge one-time items to a subscription — `POST
   * /subscriptions/{subscription_id}/charge`. Paddle allows 20 immediate
   * charges an hour and 100 a day per subscription; past that it answers
   * 429 (`RATE_LIMITED`).
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, `RATE_LIMITED`, plus the usual vendor, validation
   * and transport codes.
   *
   * @example
   * ```typescript
   * await paddle.chargeSubscription('sub_01', {
   *   effective_from: 'immediately',
   *   items: [{ price_id: 'pri_extra_seats', quantity: 5 }],
   * });
   * ```
   */
  public async chargeSubscription(
    subscriptionId: string,
    request: ChargeSubscriptionRequestSchema,
  ): Promise<SubscriptionSchema> {
    return await this.__subscriptionAction(
      subscriptionId,
      'charge',
      Paddle.__validate(ChargeSubscriptionRequestSchemaObject, request),
    );
  }

  /**
   * A transaction for updating a subscription's payment method —
   * `GET /subscriptions/{subscription_id}/update-payment-method-transaction`.
   * Open it with Paddle.js checkout so the customer can enter new card
   * details.
   *
   * @throws {PaddleError} `NOT_FOUND`, `INVALID_REQUEST`, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const txn = await paddle.getUpdatePaymentMethodTransaction('sub_01');
   * console.log(txn.id); // pass to Paddle.Checkout.open({ transactionId })
   * ```
   */
  public async getUpdatePaymentMethodTransaction(
    subscriptionId: string,
  ): Promise<TransactionSchema> {
    Paddle.__requireId(subscriptionId, 'subscriptionId');
    return await this.__requestData(
      {
        path: `/subscriptions/${
          encodeURIComponent(subscriptionId)
        }/update-payment-method-transaction`,
        method: 'GET',
      },
      TransactionSchemaObject,
    );
  }

  // ── Adjustments ─────────────────────────────────────────────────────────

  /**
   * Refund or credit a transaction — `POST /adjustments`.
   *
   * A refund starts `pending_approval`: Paddle reviews it, and only
   * `approved` means money is going back. Watch for the
   * `adjustment.updated` webhook.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR`, `NOT_FOUND`,
   * `INVALID_REQUEST`, plus the usual vendor, validation and transport
   * codes.
   *
   * @example
   * ```typescript
   * const refund = await paddle.createAdjustment({
   *   action: 'refund',
   *   transaction_id: 'txn_01',
   *   reason: 'Customer request',
   *   type: 'full',
   * });
   * ```
   */
  public async createAdjustment(
    request: CreateAdjustmentRequestSchema,
  ): Promise<AdjustmentSchema> {
    const payload = Paddle.__validate(
      CreateAdjustmentRequestSchemaObject,
      request,
    );
    return await this.__requestData(
      { path: '/adjustments', method: 'POST', payload },
      AdjustmentSchemaObject,
    );
  }

  /**
   * One page of adjustments — `GET /adjustments`. Paddle caps this list at
   * 50 per page.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listAdjustments({ transactionId: ['txn_01'] });
   * ```
   */
  public async listAdjustments(
    options: ListAdjustmentsOptions = {},
  ): Promise<PaddlePage<AdjustmentSchema>> {
    return await this.__list(
      '/adjustments',
      AdjustmentSchemaObject,
      options,
      {
        id: options.id,
        transaction_id: options.transactionId,
        subscription_id: options.subscriptionId,
        customer_id: options.customerId,
        status: options.status,
        action: options.action,
      },
      MAX_PER_PAGE.adjustments,
    );
  }

  /**
   * Every adjustment matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listAdjustments}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const adj of paddle.listAllAdjustments({ action: 'refund' })) {
   *   console.log(adj.id, adj.status);
   * }
   * ```
   */
  public async *listAllAdjustments(
    options: ListAllOptions<ListAdjustmentsOptions> = {},
  ): AsyncGenerator<AdjustmentSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listAdjustments({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * Fetch one adjustment — `GET /adjustments?id=…`, reduced to the one
   * match (Paddle has no single-adjustment endpoint).
   *
   * @throws {PaddleError} `NOT_FOUND` when no adjustment has that id, plus
   * the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const adjustment = await paddle.getAdjustment('adj_01');
   * ```
   */
  public async getAdjustment(adjustmentId: string): Promise<AdjustmentSchema> {
    Paddle.__requireId(adjustmentId, 'adjustmentId');
    const page = await this.listAdjustments({ id: [adjustmentId] });
    const adjustment = page.data.find((a) => a.id === adjustmentId);
    if (!adjustment) {
      throw new PaddleError('NOT_FOUND', {
        status: 404,
        detail: `no adjustment has the id '${adjustmentId}'`,
        requestId: page.requestId,
      });
    }
    return adjustment;
  }

  /**
   * Refund a transaction in full or in part — {@link createAdjustment}
   * with `action: 'refund'`.
   *
   * The refund starts `pending_approval`. Only `approved` (on a later read
   * or the `adjustment.updated` webhook) means money is going back.
   *
   * @throws {PaddleError} as {@link createAdjustment}.
   *
   * @example
   * ```typescript
   * const refund = await paddle.createRefund({
   *   transaction_id: 'txn_01',
   *   reason: 'Customer request',
   *   type: 'full',
   * });
   * ```
   */
  public async createRefund(
    request: CreateRefundRequest,
  ): Promise<AdjustmentSchema> {
    return await this.createAdjustment({ ...request, action: 'refund' });
  }

  /**
   * Fetch one refund — {@link getAdjustment}, rejected as `NOT_FOUND` when
   * the adjustment is not a refund.
   *
   * @throws {PaddleError} as {@link getAdjustment}.
   *
   * @example
   * ```typescript
   * const refund = await paddle.getRefund('adj_01');
   * if (refund.status === 'approved') console.log('money is on its way back');
   * ```
   */
  public async getRefund(adjustmentId: string): Promise<AdjustmentSchema> {
    const adjustment = await this.getAdjustment(adjustmentId);
    if (adjustment.action !== 'refund') {
      throw new PaddleError('NOT_FOUND', {
        status: 404,
        detail:
          `adjustment '${adjustmentId}' is a ${adjustment.action}, not a refund`,
      });
    }
    return adjustment;
  }

  /**
   * One page of refunds — {@link listAdjustments} with `action: 'refund'`.
   *
   * @throws {PaddleError} as {@link listAdjustments}.
   *
   * @example
   * ```typescript
   * const page = await paddle.listRefunds({ customerId: ['ctm_01'] });
   * ```
   */
  public async listRefunds(
    options: ListRefundsOptions = {},
  ): Promise<PaddlePage<AdjustmentSchema>> {
    return await this.listAdjustments({ ...options, action: 'refund' });
  }

  /**
   * Every refund matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listAdjustments}, plus
   * `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const refund of paddle.listAllRefunds({ status: ['approved'] })) {
   *   console.log(refund.transaction_id, refund.totals.total);
   * }
   * ```
   */
  public async *listAllRefunds(
    options: ListAllOptions<ListRefundsOptions> = {},
  ): AsyncGenerator<AdjustmentSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listRefunds({ ...options, after }),
      options.maxPages,
    );
  }

  /**
   * A link to an adjustment's credit-note PDF —
   * `GET /adjustments/{adjustment_id}/credit-note`. The link expires after
   * an hour.
   *
   * @throws {PaddleError} `NOT_FOUND`, `INVALID_REQUEST`, plus the usual
   * vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const { url } = await paddle.getAdjustmentCreditNote('adj_01');
   * ```
   */
  public async getAdjustmentCreditNote(
    adjustmentId: string,
    options: DocumentOptions = {},
  ): Promise<DocumentUrlSchema> {
    Paddle.__requireId(adjustmentId, 'adjustmentId');
    return await this.__requestData(
      {
        path: `/adjustments/${encodeURIComponent(adjustmentId)}/credit-note`,
        method: 'GET',
        query: Paddle.__query({ disposition: options.disposition }),
      },
      DocumentUrlSchemaObject,
    );
  }

  // ── Events ──────────────────────────────────────────────────────────────

  /**
   * One page of the event log — `GET /events`. Paddle keeps 90 days of
   * events. Use it to catch up on webhooks you missed.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a bad `perPage`,
   * plus the usual vendor, validation and transport codes.
   *
   * @example
   * ```typescript
   * const page = await paddle.listEvents({
   *   eventType: ['transaction.completed'],
   * });
   * ```
   */
  public async listEvents(
    options: ListEventsOptions = {},
  ): Promise<PaddlePage<EventSchema>> {
    return await this.__list('/events', EventSchemaObject, options, {
      event_type: options.eventType,
    });
  }

  /**
   * Every event matching `options`, fetched page by page.
   *
   * @throws {PaddleError} as {@link listEvents}, plus `PAGINATION_STALLED`.
   *
   * @example
   * ```typescript
   * for await (const event of paddle.listAllEvents({ orderBy: 'id[ASC]' })) {
   *   console.log(event.event_type);
   * }
   * ```
   */
  public async *listAllEvents(
    options: ListAllOptions<ListEventsOptions> = {},
  ): AsyncGenerator<EventSchema, void, unknown> {
    yield* this.__paginate(
      (after) => this.listEvents({ ...options, after }),
      options.maxPages,
    );
  }

  // ── Webhooks ────────────────────────────────────────────────────────────

  /**
   * Instance form of {@link Paddle.verifyWebhook}, for code that already
   * holds a client. Both do the same thing; the static one needs no API
   * key.
   *
   * @throws {PaddleError} as {@link Paddle.verifyWebhook}.
   *
   * @example
   * ```typescript
   * declare const req: Request;
   * const event = await paddle.verifyWebhook({
   *   payload: await req.text(),
   *   headers: req.headers,
   *   secret: 'pdl_ntfset_...',
   * });
   * ```
   */
  public async verifyWebhook(
    options: VerifyWebhookOptions,
  ): Promise<EventSchema> {
    return await Paddle.verifyWebhook(options);
  }

  /**
   * The exact string Paddle signs: `<ts>:<rawBody>`.
   *
   * @example
   * ```typescript
   * Paddle.webhookSignedContent('1700000000', '{"a":1}');
   * // '1700000000:{"a":1}'
   * ```
   */
  public static webhookSignedContent(
    timestamp: string,
    payload: string,
  ): string {
    return `${timestamp}:${payload}`;
  }

  /**
   * Verifies a Paddle webhook's `Paddle-Signature` and returns the parsed
   * event.
   *
   * Paddle's scheme: the header is `ts=<unix>;h1=<hex>[;h1=<hex>…]` (two
   * `h1` while a secret rotates); the signed string is `<ts>:<rawBody>`;
   * the signature is HMAC-SHA256 keyed by the destination's secret
   * (`pdl_ntfset_…`) used as-is, in hex. Every `h1` is compared in constant
   * time, and any other scheme is ignored.
   *
   * It is static so a webhook handler needs no API key. Returning the
   * parsed event makes the verified payload the natural thing to act on.
   * Read the body with `text()`, never `json()`: re-serializing changes the
   * bytes and breaks the signature.
   *
   * @throws {PaddleError} `REQUEST_VALIDATION_ERROR` for a blank secret;
   * `WEBHOOK_INVALID_HEADERS`, `WEBHOOK_TIMESTAMP_INVALID` or
   * `WEBHOOK_SIGNATURE_INVALID`; `RESPONSE_ERROR` when the verified body is
   * not a Paddle event.
   *
   * @example
   * ```typescript
   * import { Paddle } from '@tundraconnect/paddle';
   *
   * async function handle(req: Request, secret: string): Promise<Response> {
   *   const event = await Paddle.verifyWebhook({
   *     payload: await req.text(),
   *     headers: req.headers,
   *     secret,
   *   });
   *   if (event.event_type === 'transaction.completed') {
   *     // fulfil the order in event.data
   *   }
   *   return new Response(null, { status: 200 });
   * }
   * ```
   */
  public static async verifyWebhook(
    options: VerifyWebhookOptions,
  ): Promise<EventSchema> {
    const {
      payload,
      headers,
      secret,
      toleranceSeconds = DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
      nowMs = Date.now(),
    } = options;
    if (typeof secret !== 'string' || secret.trim() === '') {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: '`secret` must be the notification destination secret key',
      });
    }
    const header = options.signature ??
      (headers ? Paddle.__webhookHeader(headers, 'paddle-signature') : null);
    if (!header) {
      throw new PaddleError('WEBHOOK_INVALID_HEADERS', {
        reason: 'missing Paddle-Signature',
      });
    }
    let timestamp: string | undefined;
    const signatures: string[] = [];
    for (const part of header.split(';')) {
      const i = part.indexOf('=');
      if (i === -1) continue;
      const key = part.slice(0, i).trim();
      const value = part.slice(i + 1).trim();
      if (key === 'ts') timestamp = value;
      else if (key === 'h1') signatures.push(value);
    }
    if (!timestamp || signatures.length === 0) {
      throw new PaddleError('WEBHOOK_INVALID_HEADERS', {
        reason: 'Paddle-Signature carries no ts= and h1= pair',
      });
    }
    const sentAtSec = Number(timestamp);
    if (!/^\d+$/.test(timestamp) || !Number.isFinite(sentAtSec)) {
      throw new PaddleError('WEBHOOK_TIMESTAMP_INVALID', {
        reason: `'${timestamp}' is not a Unix timestamp in seconds`,
      });
    }
    // Both directions: a forged far-future timestamp would otherwise be
    // replayable forever.
    const driftSec = Math.abs(nowMs / 1000 - sentAtSec);
    if (driftSec > toleranceSeconds) {
      throw new PaddleError('WEBHOOK_TIMESTAMP_INVALID', {
        reason: `${
          Math.round(driftSec)
        }s drift exceeds the ${toleranceSeconds}s tolerance`,
      });
    }
    const expected = await signHMAC(
      Paddle.webhookSignedContent(timestamp, payload),
      secret,
    );
    // Every candidate compared in constant time; no early break on success.
    let matched = false;
    for (const candidate of signatures) {
      if (constantTimeEqual(candidate.toLowerCase(), expected)) matched = true;
    }
    if (!matched) throw new PaddleError('WEBHOOK_SIGNATURE_INVALID', {});
    let body: unknown;
    try {
      body = JSON.parse(payload);
    } catch (cause) {
      throw new PaddleError(
        'RESPONSE_ERROR',
        { reason: 'the verified webhook body is not JSON' },
        cause instanceof Error ? cause : undefined,
      );
    }
    const [error, event] = EventSchemaObject.safeParse(body);
    if (error || !event) {
      throw new PaddleError('RESPONSE_ERROR', {
        responseError: (error as GuardianError | null)?.toJSON(),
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

  /** `POST /subscriptions/{id}/{action}`, validating the returned subscription. */
  private async __subscriptionAction(
    subscriptionId: string,
    action: 'cancel' | 'pause' | 'resume' | 'activate' | 'charge',
    payload: Record<string, unknown>,
  ): Promise<SubscriptionSchema> {
    Paddle.__requireId(subscriptionId, 'subscriptionId');
    return await this.__requestData(
      {
        path: `/subscriptions/${encodeURIComponent(subscriptionId)}/${action}`,
        method: 'POST',
        payload,
      },
      SubscriptionSchemaObject,
    );
  }

  /**
   * One page of `path`: validates `perPage`, sends the paging and filter
   * query, and checks the `{ data: [...], meta: { pagination } }` envelope.
   */
  private async __list<T>(
    path: string,
    item: BaseGuardian<T>,
    options: ListOptions,
    filters: Record<string, QueryValue>,
    maxPerPage: number = MAX_PER_PAGE.default,
  ): Promise<PaddlePage<T>> {
    const { perPage } = options;
    if (
      perPage !== undefined &&
      (!Number.isInteger(perPage) || perPage < 1 || perPage > maxPerPage)
    ) {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: `\`perPage\` must be an integer from 1 to ${maxPerPage}`,
      });
    }
    const envelope = Guardian.object({
      data: Guardian.array(item),
      meta: Guardian.object({
        request_id: Guardian.string(),
        pagination: PaginationSchemaObject,
      }).passthrough(),
    }).passthrough();
    const body = await this.__requestAndValidate(
      {
        path,
        method: 'GET',
        query: Paddle.__query({
          after: options.after,
          per_page: perPage,
          order_by: options.orderBy,
          ...filters,
        }),
      },
      envelope as unknown as BaseGuardian<{
        data: T[];
        meta: { request_id: string; pagination: PaginationSchema };
      }>,
    );
    return {
      data: body.data,
      pagination: body.meta.pagination,
      requestId: body.meta.request_id,
    };
  }

  /**
   * Yields every item of a cursor-paged list until `has_more` is false or
   * `maxPages` pages were read.
   *
   * The next cursor comes from `pagination.next`, which Paddle documents
   * as the URL to fetch next (the original filters plus `after`). Only its
   * `after` is taken; the filters are re-sent from `options`, so the
   * request never leaves the configured host.
   */
  private async *__paginate<T>(
    fetchPage: (after: string | undefined) => Promise<PaddlePage<T>>,
    maxPages: number = DEFAULT_MAX_PAGES,
  ): AsyncGenerator<T, void, unknown> {
    let after: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const result = await fetchPage(after);
      yield* result.data;
      if (!result.pagination.has_more) return;
      let next: string | null = null;
      try {
        next = new URL(result.pagination.next).searchParams.get('after');
      } catch {
        next = null;
      }
      if (!next || next === after) {
        throw new PaddleError('PAGINATION_STALLED', {
          cursor: next ?? 'none',
        });
      }
      after = next;
    }
  }

  /** Turns filter values into Paddle query parameters, comma-joining lists. */
  private static __query(
    params: Record<string, QueryValue>,
  ): Record<string, string> | undefined {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        if (value.length > 0) query[key] = value.join(',');
      } else {
        query[key] = String(value);
      }
    }
    return Object.keys(query).length > 0 ? query : undefined;
  }

  /** `created_at[GTE]=…`-style parameters for one date field. */
  private static __dateRange(
    field: string,
    range: DateRangeFilter | undefined,
  ): Record<string, string | undefined> {
    if (!range) return {};
    return {
      [`${field}[LT]`]: range.lt,
      [`${field}[LTE]`]: range.lte,
      [`${field}[GT]`]: range.gt,
      [`${field}[GTE]`]: range.gte,
    };
  }

  /** Rejects a blank path id before it becomes a request to the collection endpoint. */
  private static __requireId(value: string, name: string): void {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new PaddleError('REQUEST_VALIDATION_ERROR', {
        reason: `\`${name}\` must be a non-empty string`,
      });
    }
  }

  /** Parses `input` against `guard`, re-throwing a Guardian failure as this connect's error. */
  private static __validate<B>(
    guard: BaseGuardian<B>,
    input: unknown,
  ): B & Record<string, unknown> {
    try {
      return guard.parse(input) as B & Record<string, unknown>;
    } catch (cause) {
      throw new PaddleError(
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
   * Validates the options this connect owns beyond `RESTlerOptions`.
   * Runs only for keys present on the constructor argument.
   */
  protected override _processOption<K extends keyof PaddleOptions>(
    key: K,
    value: PaddleOptions[K],
  ): PaddleOptions[K] {
    switch (key) {
      case 'auth': {
        const auth = value as unknown as PaddleAuth;
        if (
          !auth || auth.type !== 'BEARER' || typeof auth.token !== 'string' ||
          auth.token.trim() === ''
        ) {
          throw new PaddleError('CONFIG_INVALID_API_KEY');
        }
        // Paddle documents `Bearer`; RESTler would otherwise send the
        // type name, `BEARER`, as the scheme.
        value = {
          ...auth,
          prefix: auth.prefix ?? 'Bearer',
        } as PaddleOptions[K];
        break;
      }
      case 'environment': {
        if (value !== 'sandbox' && value !== 'live') {
          throw new PaddleError('CONFIG_INVALID_ENVIRONMENT', {
            environment: String(value),
          });
        }
        break;
      }
    }
    // deno-lint-ignore no-explicit-any
    return super._processOption(key as any, value);
  }

  /** A request whose success body is `{ data, meta }`; returns `data`. */
  private async __requestData<B>(
    endpoint: RESTlerEndpoint,
    guard: BaseGuardian<B>,
  ): Promise<B> {
    const envelope = Guardian.object({
      data: guard,
      meta: Guardian.object({}).passthrough().optional(),
    }).passthrough();
    const body = await this.__requestAndValidate(
      endpoint,
      envelope as unknown as BaseGuardian<{ data: B }>,
    );
    return body.data;
  }

  /**
   * Makes a request and validates its response body against `guard`,
   * unwrapping RESTler's generic {@link RESTlerResponseValidationError}
   * into a {@link PaddleError}.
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
        throw new PaddleError('RESPONSE_ERROR', {
          responseError: (err.cause as GuardianError | undefined)?.toJSON(),
        }, err);
      }
      throw err;
    }
  }

  /**
   * Every request funnels through here. It adds `Paddle-Version`, and
   * rewraps a transport failure as this connect's own error: a timeout as
   * `TIMEOUT`, a failure before any response as `NETWORK_ERROR`, and an
   * exhausted RESTler rate-limit retry (`maxRetryWait`) as `RATE_LIMITED`
   * — all `transient`. A {@link PaddleError} from the response handler
   * passes through unchanged.
   */
  protected override async _makeRequest<H = ResponseBody, B = H>(
    endpoint: RESTlerEndpoint,
    options: RESTlerRequestOptions<H, B> = {},
  ): Promise<RESTlerResponse<B>> {
    const versioned: RESTlerEndpoint = {
      ...endpoint,
      headers: { 'Paddle-Version': PADDLE_API_VERSION, ...endpoint.headers },
    };
    try {
      return await super._makeRequest<H, B>(versioned, options);
    } catch (err) {
      throw this.__transportError(err, endpoint.timeout);
    }
  }

  /** `err` rewrapped as this connect's transient code, or returned unchanged. */
  private __transportError(err: unknown, timeout: number | undefined): unknown {
    if (err instanceof RESTlerRateLimitError) {
      // RESTler retried once (maxRetryWait) and was throttled again, or the
      // vendor's hint exceeded the cap.
      return new PaddleError('RATE_LIMITED', {
        status: 429,
        retryAfterSeconds: err.getContextValue('retryAfter'),
        retried: err.getContextValue('retried'),
      }, err);
    }
    if (err instanceof RESTlerTimeoutError) {
      return new PaddleError('TIMEOUT', {
        timeoutSeconds: timeout ?? this._getOption('timeout'),
      }, err);
    }
    // RESTlerResponseValidationError (and the two above) extend
    // RESTlerRequestError: only a bare one is a failure before any response.
    if (
      err instanceof RESTlerRequestError &&
      !(err instanceof RESTlerResponseValidationError)
    ) {
      return new PaddleError('NETWORK_ERROR', {}, err);
    }
    return err;
  }

  /**
   * Connect-wide response handler. Paddle's failure body is
   * `{ error: { type, code, detail, errors? }, meta: { request_id } }`. Its
   * `code` is kept as `vendorCode`, per-field problems as `fieldErrors`,
   * and the request id as `requestId`; the classification is by HTTP
   * status.
   */
  private __toError(response: RESTlerResponse<unknown>): unknown {
    const status = response.status;
    if (status === null || status < 400) return response.body;

    const [, parsed] = ErrorResponseSchemaObject.safeParse(response.body);
    const detail = parsed
      ? `${parsed.error.detail} (${parsed.error.code})`
      : 'no detail';

    let code: VendorErrorName;
    if (status === 401) code = 'AUTH_FAILED';
    else if (status === 403) code = 'FORBIDDEN';
    else if (status === 404 || status === 410) code = 'NOT_FOUND';
    else if (status === 409) code = 'CONFLICT';
    else if (status === 429) code = 'RATE_LIMITED';
    else if (status === 400 || status === 422) code = 'INVALID_REQUEST';
    else if (status >= 500) code = 'SERVICE_UNAVAILABLE';
    else code = 'UNKNOWN_ERROR';

    throw new PaddleError(code, {
      retryAfterSeconds: this._parseRetryAfter(response.headers),
      status,
      detail,
      vendorCode: parsed?.error.code,
      vendorType: parsed?.error.type,
      fieldErrors: parsed?.error.errors,
      requestId: parsed?.meta?.request_id,
      body: response.body,
    });
  }
}
