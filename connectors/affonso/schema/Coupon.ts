import { type BaseGuardian, Guardian } from '@guardian';
import { CURRENCY_PATTERN } from './Common.ts';
import { type AffiliateSchema, AffiliateSchemaObject } from './Affiliate.ts';

/** How a coupon discounts: a percentage (0–100) or a fixed amount. */
export const COUPON_DISCOUNT_TYPES = ['percentage', 'fixed'] as const;

/** One of {@link COUPON_DISCOUNT_TYPES}. */
export type CouponDiscountTypeSchema = typeof COUPON_DISCOUNT_TYPES[number];

/**
 * How long a coupon's discount applies: every future invoice (`forever`),
 * the first one (`once`), or `duration_in_months` months (`repeating`).
 */
export const COUPON_DURATIONS = ['forever', 'once', 'repeating'] as const;

/** One of {@link COUPON_DURATIONS}. */
export type CouponDurationSchema = typeof COUPON_DURATIONS[number];

/** Type definition for {@link CouponProviderRecordSchemaObject}. */
export type CouponProviderRecordSchema = {
  /** e.g. `stripe`, `dodo`, `creem`. */
  provider: string;
  provider_coupon_id?: string | null;
  provider_promo_code_id?: string | null;
  created_at?: string | null;
};

/**
 * Schema for one payment-provider record of a coupon.
 *
 * @example
 * ```typescript
 * import { CouponProviderRecordSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, record] = CouponProviderRecordSchemaObject.safeParse({
 *   provider: 'stripe',
 *   provider_coupon_id: 'promo_abc123',
 *   provider_promo_code_id: 'pc_abc123',
 *   created_at: '2024-01-15T10:30:00Z',
 * });
 * ```
 */
export const CouponProviderRecordSchemaObject: BaseGuardian<
  CouponProviderRecordSchema
> = Guardian.object({
  provider: Guardian.string(),
  provider_coupon_id: Guardian.string().nullable().optional(),
  provider_promo_code_id: Guardian.string().nullable().optional(),
  created_at: Guardian.string().nullable().optional(),
}).passthrough().describe({
  title: 'Coupon provider record',
  description: 'Where the coupon lives at one payment provider.',
});

/**
 * Type definition for {@link CouponSchemaObject} — an affiliate's promo
 * coupon, mirrored at your payment provider.
 */
export type CouponSchema = {
  id: string;
  /** Always uppercase. */
  code: string;
  affiliate_id: string;
  discount_type: CouponDiscountTypeSchema;
  discount_value: number;
  duration: CouponDurationSchema;
  duration_in_months: number | null;
  currency: string | null;
  /** Empty means every product. */
  product_ids: string[];
  provider: string | null;
  provider_coupon_id: string | null;
  provider_promo_code_id: string | null;
  provider_records: CouponProviderRecordSchema[];
  created_at: string;
  updated_at: string | null;
  /** With `expand=affiliate`. */
  affiliate?: AffiliateSchema;
};

/**
 * Schema for a coupon.
 *
 * @example
 * ```typescript
 * import { CouponSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, coupon] = CouponSchemaObject.safeParse({
 *   id: 'cpn_abc123',
 *   code: 'SAVE25',
 *   affiliate_id: 'aff_123',
 *   discount_type: 'percentage',
 *   discount_value: 25,
 *   duration: 'forever',
 *   duration_in_months: null,
 *   currency: null,
 *   product_ids: [],
 *   provider: 'stripe',
 *   provider_coupon_id: 'promo_abc123',
 *   provider_promo_code_id: 'pc_abc123',
 *   provider_records: [],
 *   created_at: '2024-01-15T10:30:00Z',
 *   updated_at: null,
 * });
 * ```
 */
export const CouponSchemaObject: BaseGuardian<CouponSchema> = Guardian.object({
  id: Guardian.string(),
  code: Guardian.string(),
  affiliate_id: Guardian.string(),
  discount_type: Guardian.enum(COUPON_DISCOUNT_TYPES),
  discount_value: Guardian.number().strict(),
  duration: Guardian.enum(COUPON_DURATIONS),
  duration_in_months: Guardian.number().strict().integer().nullable(),
  currency: Guardian.string().nullable(),
  product_ids: Guardian.array(Guardian.string()),
  provider: Guardian.string().nullable(),
  provider_coupon_id: Guardian.string().nullable(),
  provider_promo_code_id: Guardian.string().nullable(),
  provider_records: Guardian.array(CouponProviderRecordSchemaObject),
  created_at: Guardian.string(),
  updated_at: Guardian.string().nullable(),
  affiliate: AffiliateSchemaObject.optional(),
}).passthrough().describe({
  title: 'Coupon',
  description: "An affiliate's promotional coupon.",
});

/**
 * Type definition for {@link CreateCouponRequestSchemaObject}.
 *
 * Provider rules Affonso enforces: Dodo supports only `percentage`; Creem
 * needs at least one `product_ids` entry. `createCoupon` also checks the
 * cross-field rules locally — `duration_in_months` with `repeating`,
 * `currency` with `fixed`, and a percentage between 0 and 100.
 */
export type CreateCouponRequestSchema = {
  affiliate_id: string;
  /** 1–50 letters, digits and hyphens; Affonso uppercases it. */
  code: string;
  discount_type: CouponDiscountTypeSchema;
  /** 0–100 for `percentage`; an amount in `currency` for `fixed`. */
  discount_value: number;
  duration: CouponDurationSchema;
  /** Required when `duration` is `repeating`. */
  duration_in_months?: number;
  /** Required when `discount_type` is `fixed`. */
  currency?: string;
  /** Restrict to these products; omit for all. */
  product_ids?: string[];
};

/**
 * Schema for `POST /coupons`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { CreateCouponRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateCouponRequestSchemaObject.safeParse({
 *   affiliate_id: 'aff_123',
 *   code: 'SAVE25',
 *   discount_type: 'percentage',
 *   discount_value: 25,
 *   duration: 'forever',
 * });
 * ```
 */
export const CreateCouponRequestSchemaObject: BaseGuardian<
  CreateCouponRequestSchema
> = Guardian.object({
  affiliate_id: Guardian.string().minLength(1),
  code: Guardian.string().pattern(
    /^[A-Za-z0-9-]{1,50}$/,
    '`code` must be 1-50 letters, digits or hyphens',
  ),
  discount_type: Guardian.enum(COUPON_DISCOUNT_TYPES),
  discount_value: Guardian.number().strict().positive(),
  duration: Guardian.enum(COUPON_DURATIONS),
  duration_in_months: Guardian.number().strict().integer().min(1).optional(),
  currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  product_ids: Guardian.array(Guardian.string()).optional(),
}).strict().describe({
  title: 'Create coupon request',
  description: 'Body of POST /coupons.',
});
