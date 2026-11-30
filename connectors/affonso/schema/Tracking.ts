import { type BaseGuardian, Guardian } from '@guardian';
import {
  CURRENCY_PATTERN,
  type MetadataSchema,
  MetadataSchemaObject,
} from './Common.ts';
import {
  COMMISSION_REPORTED_STATUSES,
  type CommissionReportedStatusSchema,
  type SalesStatusSchema,
  SalesStatusSchemaObject,
} from './Commission.ts';

/**
 * Type definition for {@link TrackClickRequestSchemaObject}. Unlike most
 * of the API, the click endpoint is **camelCase**.
 */
export type TrackClickRequestSchema = {
  /** The affiliate's tracking id; they must have an approved partnership. */
  trackingId: string;
  sub1?: string;
  sub2?: string;
  sub3?: string;
  sub4?: string;
  sub5?: string;
  /** The page the click came from, at most 2000 characters. */
  referrer?: string;
  /** Visitor IP (v4 or v6), at most 45 characters. */
  ip?: string;
  /** At most 1000 characters. */
  userAgent?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  /** Google Ads click id. */
  gclid?: string;
  /** Meta Ads click id. */
  fbclid?: string;
  /** Microsoft Ads click id. */
  msclkid?: string;
  /** TikTok Ads click id. */
  ttclid?: string;
};

/**
 * Schema for `POST /clicks`. Every free-text field is capped at 255
 * characters unless noted. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { TrackClickRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = TrackClickRequestSchemaObject.safeParse({
 *   trackingId: 'partner123',
 *   referrer: 'https://partner-blog.com/review',
 *   utmSource: 'partner-blog',
 * });
 * ```
 */
export const TrackClickRequestSchemaObject: BaseGuardian<
  TrackClickRequestSchema
> = Guardian.object({
  trackingId: Guardian.string().minLength(1),
  sub1: Guardian.string().maxLength(255).optional(),
  sub2: Guardian.string().maxLength(255).optional(),
  sub3: Guardian.string().maxLength(255).optional(),
  sub4: Guardian.string().maxLength(255).optional(),
  sub5: Guardian.string().maxLength(255).optional(),
  referrer: Guardian.string().maxLength(2000).optional(),
  ip: Guardian.string().maxLength(45).optional(),
  userAgent: Guardian.string().maxLength(1000).optional(),
  utmSource: Guardian.string().maxLength(255).optional(),
  utmMedium: Guardian.string().maxLength(255).optional(),
  utmCampaign: Guardian.string().maxLength(255).optional(),
  utmTerm: Guardian.string().maxLength(255).optional(),
  utmContent: Guardian.string().maxLength(255).optional(),
  gclid: Guardian.string().maxLength(255).optional(),
  fbclid: Guardian.string().maxLength(255).optional(),
  msclkid: Guardian.string().maxLength(255).optional(),
  ttclid: Guardian.string().maxLength(255).optional(),
}).strict().describe({
  title: 'Track click request',
  description: 'Body of POST /clicks.',
});

/** Type definition for {@link ClickSchemaObject}. */
export type ClickSchema = {
  /**
   * The click's id. Keep it: it is the `click_id` for `recordSignup` and
   * a valid `referral_id` for `createConversion`.
   */
  id: string;
  trackingId: string;
  createdAt: string;
};

/**
 * Schema for a tracked click.
 *
 * @example
 * ```typescript
 * import { ClickSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, click] = ClickSchemaObject.safeParse({
 *   id: 'clk_xyz789',
 *   trackingId: 'partner123',
 *   createdAt: '2024-01-25T12:00:00Z',
 * });
 * ```
 */
export const ClickSchemaObject: BaseGuardian<ClickSchema> = Guardian.object({
  id: Guardian.string(),
  trackingId: Guardian.string(),
  createdAt: Guardian.string(),
}).passthrough().describe({
  title: 'Click',
  description: 'A tracked affiliate-link click.',
});

/**
 * Type definition for {@link RecordSignupRequestSchemaObject}. At least
 * one of `email` / `external_user_id` is required — `recordSignup` checks
 * this locally.
 */
export type RecordSignupRequestSchema = {
  /** The id `trackClick` returned. */
  click_id: string;
  /** Ignored when the program has email tracking disabled. */
  email?: string;
  /** Your own user id for the lead. */
  external_user_id?: string;
  /** At most 255 characters; ignored when name tracking is disabled. */
  name?: string;
};

/**
 * Schema for `POST /signups`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { RecordSignupRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = RecordSignupRequestSchemaObject.safeParse({
 *   click_id: 'clk_xyz789',
 *   email: 'jane@example.com',
 *   external_user_id: 'user_42',
 * });
 * ```
 */
export const RecordSignupRequestSchemaObject: BaseGuardian<
  RecordSignupRequestSchema
> = Guardian.object({
  click_id: Guardian.string().minLength(1),
  email: Guardian.string().email().optional(),
  external_user_id: Guardian.string().minLength(1).optional(),
  name: Guardian.string().maxLength(255).optional(),
}).strict().describe({
  title: 'Record signup request',
  description: 'Body of POST /signups.',
});

/** Subscription intervals a conversion can carry. */
export const CONVERSION_INTERVALS = ['monthly', 'yearly'] as const;

/** One of {@link CONVERSION_INTERVALS}. */
export type ConversionIntervalSchema = typeof CONVERSION_INTERVALS[number];

/**
 * Type definition for {@link CreateConversionRequestSchemaObject}.
 *
 * Identify the referral with at least one of `referral_id` (or its alias
 * `affonso_id`), `customer_id` or `external_user_id`; `createConversion`
 * checks this locally. With several, Affonso tries `external_user_id`,
 * then `referral_id`, then `customer_id`. `email` and `name` never find
 * the referral — they only fill its empty fields.
 */
export type CreateConversionRequestSchema = {
  /** Affonso referral id, or a click id from `trackClick`. */
  referral_id?: string;
  /** Your payment provider's customer id, e.g. a Stripe `cus_...`. */
  customer_id?: string;
  /** Your own user id. */
  external_user_id?: string;
  /** Compatibility alias for `referral_id`. */
  affonso_id?: string;
  email?: string;
  /** 1–255 characters. */
  name?: string;
  /** The sale total. Positive. */
  sale_amount: number;
  /** Affonso defaults to `USD`. */
  sale_amount_currency?: string;
  /** Helps match product-specific incentives. */
  product_ids?: string[];
  /** Helps match price-specific incentives. */
  price_ids?: string[];
  /** Send only for subscription conversions. */
  interval?: ConversionIntervalSchema;
  is_subscription?: boolean;
  /**
   * REQUIRED idempotency key — an order, invoice or checkout-session id.
   * Reuse the exact value on a retry: Affonso then returns the existing
   * conversion (HTTP 200) instead of creating a second one.
   */
  external_event_id: string;
  /** Overrides the status the matched incentive would set. */
  status?: CommissionReportedStatusSchema;
  /** Affonso defaults to `complete`. */
  sales_status?: SalesStatusSchema;
  /** ISO 8601. */
  created_at?: string;
  /** Stored on the earning when a commission is created. */
  metadata?: MetadataSchema;
};

/**
 * Schema for `POST /conversions`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { CreateConversionRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateConversionRequestSchemaObject.safeParse({
 *   customer_id: 'cus_123',
 *   sale_amount: 99,
 *   sale_amount_currency: 'USD',
 *   external_event_id: 'in_2026_000145',
 * });
 * ```
 */
export const CreateConversionRequestSchemaObject: BaseGuardian<
  CreateConversionRequestSchema
> = Guardian.object({
  referral_id: Guardian.string().minLength(1).optional(),
  customer_id: Guardian.string().minLength(1).optional(),
  external_user_id: Guardian.string().minLength(1).optional(),
  affonso_id: Guardian.string().minLength(1).optional(),
  email: Guardian.string().email().optional(),
  name: Guardian.string().minLength(1).maxLength(255).optional(),
  sale_amount: Guardian.number().strict().positive(),
  sale_amount_currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`sale_amount_currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  product_ids: Guardian.array(Guardian.string()).optional(),
  price_ids: Guardian.array(Guardian.string()).optional(),
  interval: Guardian.enum(CONVERSION_INTERVALS).optional(),
  is_subscription: Guardian.boolean().strict().optional(),
  external_event_id: Guardian.string().minLength(1),
  status: Guardian.enum(COMMISSION_REPORTED_STATUSES).optional(),
  sales_status: SalesStatusSchemaObject.optional(),
  created_at: Guardian.string().optional(),
  metadata: MetadataSchemaObject.optional(),
}).strict().describe({
  title: 'Create conversion request',
  description: 'Body of POST /conversions.',
});

/**
 * Type definition for {@link ConversionSchemaObject} — a server-side
 * conversion, from `createConversion` or `refundConversion`.
 */
export type ConversionSchema = {
  /** The transaction id — what `refundConversion` takes. */
  id: string;
  referral_id: string;
  affiliate_id: string | null;
  /** After a refund: the REMAINING sale amount. */
  sale_amount: number;
  sale_amount_currency: string;
  /** `0` when no affiliate earning was created. */
  commission_amount: number;
  /**
   * `null` without an earning; for non-monetary incentives `CREDITS`,
   * `FREE_MONTHS` or `POINTS`.
   */
  commission_currency: string | null;
  status: CommissionReportedStatusSchema;
  sales_status: SalesStatusSchema;
  hold_period_days?: number | null;
  payment_intent_id?: string | null;
  invoice_id?: string | null;
  earning_id?: string | null;
  /** Typically `direct_commission` when an earning exists. */
  earning_type?: string | null;
  external_event_id: string | null;
  /** Always `auto`. */
  calculation_mode: string;
  matched_incentive_id: string | null;
  /** `createConversion` only. */
  commission_created?: boolean;
  /**
   * `createConversion` only: `commission_created`, or `sale_recorded` when
   * the sale was accepted without an earning.
   */
  activity_outcome?: string;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for a conversion.
 *
 * @example
 * ```typescript
 * import { ConversionSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, conversion] = ConversionSchemaObject.safeParse({
 *   id: 'com_abc123',
 *   referral_id: 'ref_456def',
 *   affiliate_id: 'aff_789ghi',
 *   sale_amount: 99,
 *   sale_amount_currency: 'USD',
 *   commission_amount: 29.7,
 *   commission_currency: 'USD',
 *   status: 'ready_for_payment',
 *   sales_status: 'complete',
 *   external_event_id: 'in_2026_000145',
 *   calculation_mode: 'auto',
 *   matched_incentive_id: 'inc_monthly_001',
 *   commission_created: true,
 *   activity_outcome: 'commission_created',
 *   created_at: '2026-06-22T12:00:00.000Z',
 *   updated_at: '2026-06-22T12:00:00.000Z',
 * });
 * ```
 */
export const ConversionSchemaObject: BaseGuardian<ConversionSchema> = Guardian
  .object({
    id: Guardian.string(),
    referral_id: Guardian.string(),
    affiliate_id: Guardian.string().nullable(),
    sale_amount: Guardian.number().strict(),
    sale_amount_currency: Guardian.string(),
    commission_amount: Guardian.number().strict(),
    commission_currency: Guardian.string().nullable(),
    status: Guardian.enum(COMMISSION_REPORTED_STATUSES),
    sales_status: SalesStatusSchemaObject,
    hold_period_days: Guardian.number().strict().integer().nullable()
      .optional(),
    payment_intent_id: Guardian.string().nullable().optional(),
    invoice_id: Guardian.string().nullable().optional(),
    earning_id: Guardian.string().nullable().optional(),
    earning_type: Guardian.string().nullable().optional(),
    external_event_id: Guardian.string().nullable(),
    calculation_mode: Guardian.string(),
    matched_incentive_id: Guardian.string().nullable(),
    commission_created: Guardian.boolean().strict().optional(),
    activity_outcome: Guardian.string().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  }).passthrough().describe({
    title: 'Conversion',
    description: 'A server-side conversion with its calculated commission.',
  });

/**
 * Type definition for {@link RefundConversionRequestSchemaObject}. Omit
 * `amount` for a full refund of the remaining balance.
 */
export type RefundConversionRequestSchema = {
  /** Positive; at most the remaining sale amount. */
  amount?: number;
  currency?: string;
  /** e.g. `customer_cancellation`, `chargeback`. */
  reason?: string;
  /** Idempotency key for the refund; reuse it on a retry. */
  external_event_id?: string;
  /** ISO 8601, when the refund happened upstream. */
  refunded_at?: string;
};

/**
 * Schema for `POST /conversions/{id}/refund`. Unknown fields are rejected
 * locally.
 *
 * @example
 * ```typescript
 * import { RefundConversionRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = RefundConversionRequestSchemaObject.safeParse({
 *   amount: 49.5,
 *   currency: 'USD',
 *   reason: 'customer_cancellation',
 *   external_event_id: 'refund_evt_123',
 * });
 * ```
 */
export const RefundConversionRequestSchemaObject: BaseGuardian<
  RefundConversionRequestSchema
> = Guardian.object({
  amount: Guardian.number().strict().positive().optional(),
  currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  reason: Guardian.string().optional(),
  external_event_id: Guardian.string().minLength(1).optional(),
  refunded_at: Guardian.string().optional(),
}).strict().describe({
  title: 'Refund conversion request',
  description: 'Body of POST /conversions/{id}/refund.',
});
