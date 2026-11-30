import { type BaseGuardian, Guardian } from '@guardian';
import { type MetadataSchema, MetadataSchemaObject } from './Common.ts';
import { type AffiliateSchema, AffiliateSchemaObject } from './Affiliate.ts';

/**
 * Referral statuses, lowercase as the REST API reports and takes them.
 * `lead` is a signup that has not paid; any other value means converted.
 * (Webhooks report the same states UPPERCASE, plus `CLICK`.)
 */
export const REFERRAL_STATUSES = [
  'lead',
  'trialing',
  'customer',
  'active',
  'canceled',
  'rejected',
] as const;

/** Type definition for {@link ReferralStatusSchemaObject}. */
export type ReferralStatusSchema = typeof REFERRAL_STATUSES[number];

/**
 * Schema for a referral status.
 *
 * @example
 * ```typescript
 * import { ReferralStatusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, status] = ReferralStatusSchemaObject.safeParse('customer');
 * ```
 */
export const ReferralStatusSchemaObject: BaseGuardian<ReferralStatusSchema> =
  Guardian.enum(REFERRAL_STATUSES).describe({
    title: 'Referral status',
    description: 'lead, trialing, customer, active, canceled or rejected.',
  });

/** Type definition for {@link ReferralStatsSchemaObject}. */
export type ReferralStatsSchema = {
  total_revenue: number;
  total_commission: number;
  total_orders: number;
  last_order_at: string | null;
};

/**
 * Schema for a referral's aggregated transaction stats
 * (`getReferral(id, { includeStats: true })`).
 *
 * @example
 * ```typescript
 * import { ReferralStatsSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, stats] = ReferralStatsSchemaObject.safeParse({
 *   total_revenue: 297,
 *   total_commission: 29.7,
 *   total_orders: 3,
 *   last_order_at: '2024-01-25T10:00:00Z',
 * });
 * ```
 */
export const ReferralStatsSchemaObject: BaseGuardian<ReferralStatsSchema> =
  Guardian.object({
    total_revenue: Guardian.number().strict(),
    total_commission: Guardian.number().strict(),
    total_orders: Guardian.number().strict().integer(),
    last_order_at: Guardian.string().nullable(),
  }).passthrough().describe({
    title: 'Referral stats',
    description: "Aggregates over a referral's transactions (include=stats).",
  });

/**
 * Type definition for {@link ReferralSchemaObject} — a referred customer.
 *
 * Several fields are optional because Affonso returns slimmer copies in
 * some places: the referral a commission embeds with `expand=referral` has
 * no `name`/`metadata`, an update response has no `external_user_id`, and
 * an idempotent `recordSignup` replay omits `customer_id` and
 * `subscription_id`.
 */
export type ReferralSchema = {
  id: string;
  affiliate_id: string;
  email: string | null;
  customer_id?: string | null;
  external_user_id?: string | null;
  subscription_id?: string | null;
  status: ReferralStatusSchema;
  name?: string | null;
  metadata?: MetadataSchema | null;
  created_at: string;
  /** Set when the status leaves `lead`. */
  converted_at: string | null;
  /** With `expand=affiliate`. */
  affiliate?: AffiliateSchema;
  /** With `include=stats` (`getReferral` only). */
  stats?: ReferralStatsSchema;
};

/**
 * Schema for a referral.
 *
 * @example
 * ```typescript
 * import { ReferralSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, referral] = ReferralSchemaObject.safeParse({
 *   id: 'ref_abc123',
 *   affiliate_id: 'aff_456def',
 *   email: 'customer@example.com',
 *   customer_id: 'cust_123',
 *   status: 'customer',
 *   created_at: '2024-01-20T15:30:00Z',
 *   converted_at: '2024-01-20T15:30:00Z',
 * });
 * ```
 */
export const ReferralSchemaObject: BaseGuardian<ReferralSchema> = Guardian
  .object({
    id: Guardian.string(),
    affiliate_id: Guardian.string(),
    email: Guardian.string().nullable(),
    customer_id: Guardian.string().nullable().optional(),
    external_user_id: Guardian.string().nullable().optional(),
    subscription_id: Guardian.string().nullable().optional(),
    status: ReferralStatusSchemaObject,
    name: Guardian.string().nullable().optional(),
    metadata: Guardian.object({}).passthrough().nullable().optional(),
    created_at: Guardian.string(),
    converted_at: Guardian.string().nullable(),
    affiliate: AffiliateSchemaObject.optional(),
    stats: ReferralStatsSchemaObject.optional(),
  }).passthrough().describe({
    title: 'Referral',
    description: 'A customer referred by an affiliate.',
  });

/** Type definition for {@link CreateReferralRequestSchemaObject}. */
export type CreateReferralRequestSchema = {
  /** The referring affiliate; must belong to your team. */
  affiliate_id: string;
  /** Must be unique in the program — a repeat is a `409` (`CONFLICT`). */
  email: string;
  /** Your billing/payment-provider customer id. */
  customer_id?: string;
  subscription_id?: string;
  /**
   * Convert an existing click (status `CLICK`, from `trackClick`) into this
   * referral instead of creating a new row.
   */
  click_id?: string;
  /** Defaults to `lead`; any other value also sets `converted_at`. */
  status?: ReferralStatusSchema;
  /** ISO 8601, to backdate the referral. */
  created_at?: string;
  name?: string;
  metadata?: MetadataSchema;
};

/**
 * Schema for `POST /referrals`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { CreateReferralRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateReferralRequestSchemaObject.safeParse({
 *   affiliate_id: 'aff_123abc',
 *   email: 'newcustomer@example.com',
 *   status: 'customer',
 * });
 * ```
 */
export const CreateReferralRequestSchemaObject: BaseGuardian<
  CreateReferralRequestSchema
> = Guardian.object({
  affiliate_id: Guardian.string().minLength(1),
  email: Guardian.string().email(),
  customer_id: Guardian.string().optional(),
  subscription_id: Guardian.string().optional(),
  click_id: Guardian.string().minLength(1).optional(),
  status: ReferralStatusSchemaObject.optional(),
  created_at: Guardian.string().optional(),
  name: Guardian.string().optional(),
  metadata: MetadataSchemaObject.optional(),
}).strict().describe({
  title: 'Create referral request',
  description: 'Body of POST /referrals.',
});

/**
 * Type definition for {@link UpdateReferralRequestSchemaObject}. Every
 * field is optional; `null` clears `customer_id` / `subscription_id`.
 */
export type UpdateReferralRequestSchema = {
  email?: string;
  customer_id?: string | null;
  subscription_id?: string | null;
  /**
   * Leaving `lead` sets `converted_at` and may fire `referral.converted`.
   */
  status?: ReferralStatusSchema;
  name?: string;
  /** Replaces the stored metadata whole. */
  metadata?: MetadataSchema;
};

/**
 * Schema for `PUT /referrals/{id}`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { UpdateReferralRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = UpdateReferralRequestSchemaObject.safeParse({
 *   status: 'customer',
 *   customer_id: 'cus_123',
 * });
 * ```
 */
export const UpdateReferralRequestSchemaObject: BaseGuardian<
  UpdateReferralRequestSchema
> = Guardian.object({
  email: Guardian.string().email().optional(),
  customer_id: Guardian.string().nullable().optional(),
  subscription_id: Guardian.string().nullable().optional(),
  status: ReferralStatusSchemaObject.optional(),
  name: Guardian.string().optional(),
  metadata: MetadataSchemaObject.optional(),
}).strict().describe({
  title: 'Update referral request',
  description: 'Body of PUT /referrals/{id}.',
});
