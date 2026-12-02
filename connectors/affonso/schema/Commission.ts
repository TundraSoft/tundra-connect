import { type BaseGuardian, Guardian } from '@guardian';
import { CURRENCY_PATTERN } from './Common.ts';
import { type AffiliateSchema, AffiliateSchemaObject } from './Affiliate.ts';
import { type ReferralSchema, ReferralSchemaObject } from './Referral.ts';

/**
 * Commission statuses you may SET on a commission (create and update):
 *
 * - `pending`: on hold; becomes `ready_for_payment` when the hold ends.
 * - `pending_manual_approval`: on hold until someone approves it.
 * - `ready_for_payment`: approved, goes out with the next payout.
 * - `paid`: already paid out.
 * - `declined`: rejected; never paid.
 */
export const COMMISSION_STATUSES = [
  'pending',
  'pending_manual_approval',
  'ready_for_payment',
  'paid',
  'declined',
] as const;

/** Type definition for {@link CommissionStatusSchemaObject}. */
export type CommissionStatusSchema = typeof COMMISSION_STATUSES[number];

/**
 * Schema for a commission status on a request.
 *
 * @example
 * ```typescript
 * import { CommissionStatusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, status] = CommissionStatusSchemaObject.safeParse('ready_for_payment');
 * ```
 */
export const CommissionStatusSchemaObject: BaseGuardian<
  CommissionStatusSchema
> = Guardian.enum(COMMISSION_STATUSES).describe({
  title: 'Commission status',
  description:
    'pending, pending_manual_approval, ready_for_payment, paid or declined.',
});

/**
 * Every commission status Affonso can REPORT: the settable
 * {@link COMMISSION_STATUSES} plus the system-managed `processing_payout`
 * (assigned to an active payout), `refunded` (declined by a refund) and
 * `dispute`. The conversion endpoint documents all eight.
 */
export const COMMISSION_REPORTED_STATUSES = [
  ...COMMISSION_STATUSES,
  'processing_payout',
  'refunded',
  'dispute',
] as const;

/** One of {@link COMMISSION_REPORTED_STATUSES}. */
export type CommissionReportedStatusSchema =
  typeof COMMISSION_REPORTED_STATUSES[number];

/** Status of the customer's purchase behind a commission. */
export const SALES_STATUSES = [
  'open',
  'complete',
  'trialing',
  'failed',
  'refunded',
  'partial_refunded',
] as const;

/** Type definition for {@link SalesStatusSchemaObject}. */
export type SalesStatusSchema = typeof SALES_STATUSES[number];

/**
 * Schema for a sales (purchase) status.
 *
 * @example
 * ```typescript
 * import { SalesStatusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, status] = SalesStatusSchemaObject.safeParse('complete');
 * ```
 */
export const SalesStatusSchemaObject: BaseGuardian<SalesStatusSchema> = Guardian
  .enum(SALES_STATUSES).describe({
    title: 'Sales status',
    description:
      'open, complete, trialing, failed, refunded or partial_refunded.',
  });

/** The `expand` values commission reads accept. */
export const COMMISSION_EXPANDS = [
  'affiliate',
  'affiliate_program',
  'referral',
] as const;

/** One of {@link COMMISSION_EXPANDS}. */
export type CommissionExpand = typeof COMMISSION_EXPANDS[number];

/**
 * Type definition for {@link CommissionSchemaObject} — a commission
 * transaction: one sale and what the affiliate earns from it.
 */
export type CommissionSchema = {
  id: string;
  referral_id: string;
  affiliate_id: string;
  /** The SALE amount, converted to your team currency when it differed. */
  sale_amount: number;
  sale_amount_currency: string;
  /** What the affiliate earns. */
  commission_amount: number;
  /** `null` when the transaction exists without an affiliate earning. */
  commission_currency: string | null;
  status: CommissionReportedStatusSchema;
  sales_status: SalesStatusSchema;
  hold_period_days: number | null;
  payment_intent_id: string | null;
  /** The payout invoice it was paid in, once linked. */
  invoice_id: string | null;
  created_at: string;
  updated_at: string;
  /** With `expand=affiliate`. */
  affiliate?: AffiliateSchema;
  /** With `expand=referral`. */
  referral?: ReferralSchema;
  /** With `expand=affiliate_program`; left open (undocumented shape). */
  affiliate_program?: Record<string, unknown> | null;
};

/**
 * Schema for a commission.
 *
 * @example
 * ```typescript
 * import { CommissionSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, commission] = CommissionSchemaObject.safeParse({
 *   id: 'com_abc123',
 *   referral_id: 'ref_456def',
 *   affiliate_id: 'aff_789ghi',
 *   sale_amount: 99,
 *   sale_amount_currency: 'USD',
 *   commission_amount: 9.9,
 *   commission_currency: 'USD',
 *   status: 'ready_for_payment',
 *   sales_status: 'complete',
 *   hold_period_days: null,
 *   payment_intent_id: null,
 *   invoice_id: null,
 *   created_at: '2024-01-20T15:30:00Z',
 *   updated_at: '2024-01-20T15:30:00Z',
 * });
 * ```
 */
export const CommissionSchemaObject: BaseGuardian<CommissionSchema> = Guardian
  .object({
    id: Guardian.string(),
    referral_id: Guardian.string(),
    affiliate_id: Guardian.string(),
    sale_amount: Guardian.number().strict(),
    sale_amount_currency: Guardian.string(),
    commission_amount: Guardian.number().strict(),
    commission_currency: Guardian.string().nullable(),
    status: Guardian.enum(COMMISSION_REPORTED_STATUSES),
    sales_status: SalesStatusSchemaObject,
    hold_period_days: Guardian.number().strict().integer().nullable(),
    payment_intent_id: Guardian.string().nullable(),
    invoice_id: Guardian.string().nullable(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    affiliate: AffiliateSchemaObject.optional(),
    referral: ReferralSchemaObject.optional(),
    affiliate_program: Guardian.object({}).passthrough().nullable().optional(),
  }).passthrough().describe({
    title: 'Commission',
    description:
      'A commission transaction: one sale and its affiliate earning.',
  });

/** Type definition for {@link CreateCommissionRequestSchemaObject}. */
export type CreateCommissionRequestSchema = {
  referral_id: string;
  /** The SALE total (not the commission). Positive. */
  sale_amount: number;
  /** What the affiliate earns. Zero or more. */
  commission_amount: number;
  /** Affonso defaults to `USD`; converted to your team currency. */
  sale_amount_currency?: string;
  /** Affonso defaults to `USD`. */
  commission_currency?: string;
  is_subscription?: boolean;
  /** Affonso defaults to `pending`. */
  status?: CommissionStatusSchema;
  /** Affonso defaults to `complete`. */
  sales_status?: SalesStatusSchema;
  /** Unique across all commissions — Affonso dedupes on it. */
  payment_intent_id?: string;
  /** Defaults to the program's hold period. */
  hold_period_days?: number;
};

/**
 * Schema for `POST /commissions` — a manual sale commission. Unknown fields
 * are rejected locally.
 *
 * @example
 * ```typescript
 * import { CreateCommissionRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateCommissionRequestSchemaObject.safeParse({
 *   referral_id: 'ref_456def',
 *   sale_amount: 99,
 *   commission_amount: 9.9,
 * });
 * ```
 */
export const CreateCommissionRequestSchemaObject: BaseGuardian<
  CreateCommissionRequestSchema
> = Guardian.object({
  referral_id: Guardian.string().minLength(1),
  sale_amount: Guardian.number().strict().positive(),
  commission_amount: Guardian.number().strict().min(0),
  sale_amount_currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`sale_amount_currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  commission_currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`commission_currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  is_subscription: Guardian.boolean().strict().optional(),
  status: CommissionStatusSchemaObject.optional(),
  sales_status: SalesStatusSchemaObject.optional(),
  payment_intent_id: Guardian.string().minLength(1).optional(),
  hold_period_days: Guardian.number().strict().integer().min(0).optional(),
}).strict().describe({
  title: 'Create commission request',
  description: 'Body of POST /commissions.',
});

/**
 * Type definition for {@link UpdateCommissionRequestSchemaObject}. Every
 * field is optional; a status change may fire `transaction.approved`,
 * `transaction.rejected` or `transaction.paid`.
 */
export type UpdateCommissionRequestSchema = {
  status?: CommissionStatusSchema;
  sales_status?: SalesStatusSchema;
  hold_period_days?: number;
  sale_amount?: number;
  sale_amount_currency?: string;
  commission_amount?: number;
  commission_currency?: string;
};

/**
 * Schema for `PUT /commissions/{id}`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { UpdateCommissionRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = UpdateCommissionRequestSchemaObject.safeParse({
 *   status: 'ready_for_payment',
 * });
 * ```
 */
export const UpdateCommissionRequestSchemaObject: BaseGuardian<
  UpdateCommissionRequestSchema
> = Guardian.object({
  status: CommissionStatusSchemaObject.optional(),
  sales_status: SalesStatusSchemaObject.optional(),
  hold_period_days: Guardian.number().strict().integer().min(0).optional(),
  sale_amount: Guardian.number().strict().positive().optional(),
  sale_amount_currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`sale_amount_currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
  commission_amount: Guardian.number().strict().min(0).optional(),
  commission_currency: Guardian.string().pattern(
    CURRENCY_PATTERN,
    '`commission_currency` must be an uppercase 3-letter code, e.g. USD',
  ).optional(),
}).strict().describe({
  title: 'Update commission request',
  description: 'Body of PUT /commissions/{id}.',
});

/** Type definition for {@link CreateBonusRequestSchemaObject}. */
export type CreateBonusRequestSchema = {
  /** The affiliate to credit; must belong to your team. */
  affiliate_id: string;
  /**
   * In your team currency, between `0.0001` and `999999.9999`, at most 4
   * decimal places.
   */
  amount: number;
  /** Stored as the earning's description, at most 2000 characters. */
  note?: string;
};

/**
 * Schema for `POST /commissions/bonus`. Affonso rejects extra properties
 * on this endpoint, and so does this schema.
 *
 * @example
 * ```typescript
 * import { CreateBonusRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateBonusRequestSchemaObject.safeParse({
 *   affiliate_id: 'aff_789ghi',
 *   amount: 50,
 *   note: 'Q3 partner bonus',
 * });
 * ```
 */
export const CreateBonusRequestSchemaObject: BaseGuardian<
  CreateBonusRequestSchema
> = Guardian.object({
  affiliate_id: Guardian.string().minLength(1),
  amount: Guardian.number().strict().min(0.0001).max(999999.9999),
  note: Guardian.string().maxLength(2000).optional(),
}).strict().describe({
  title: 'Create bonus request',
  description: 'Body of POST /commissions/bonus.',
});

/** Type definition for {@link BonusSchemaObject}. */
export type BonusSchema = {
  id: string;
  affiliate_id: string;
  amount: number;
  /** Your team currency. */
  currency: string;
  /** Always `bonus`. */
  earning_type: string;
  /** Always `ready_for_payment` on create. */
  status: string;
  /** Always `commission`. */
  incentive_type: string;
  hold_period_days: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for the bonus earning `POST /commissions/bonus` returns.
 *
 * @example
 * ```typescript
 * import { BonusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, bonus] = BonusSchemaObject.safeParse({
 *   id: 'cm3earningabc123',
 *   affiliate_id: 'aff_789ghi',
 *   amount: 50,
 *   currency: 'USD',
 *   earning_type: 'bonus',
 *   status: 'ready_for_payment',
 *   incentive_type: 'commission',
 *   hold_period_days: null,
 *   note: 'Q3 partner bonus',
 *   created_at: '2024-01-20T15:30:00Z',
 *   updated_at: '2024-01-20T15:30:00Z',
 * });
 * ```
 */
export const BonusSchemaObject: BaseGuardian<BonusSchema> = Guardian.object({
  id: Guardian.string(),
  affiliate_id: Guardian.string(),
  amount: Guardian.number().strict(),
  currency: Guardian.string(),
  earning_type: Guardian.string(),
  status: Guardian.string(),
  incentive_type: Guardian.string(),
  hold_period_days: Guardian.number().strict().integer().nullable(),
  note: Guardian.string().nullable(),
  created_at: Guardian.string(),
  updated_at: Guardian.string(),
}).passthrough().describe({
  title: 'Bonus earning',
  description: 'A payout-eligible bonus with no sale or referral behind it.',
});
