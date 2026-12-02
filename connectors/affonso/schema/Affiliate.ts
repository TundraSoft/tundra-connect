import { type BaseGuardian, Guardian } from '@guardian';
import { type MetadataSchema, MetadataSchemaObject } from './Common.ts';

/**
 * Partnership status as a request takes it (lowercase) — on create, update
 * and the `partnership_status` list filter.
 */
export const AFFILIATE_STATUSES = ['pending', 'approved', 'rejected'] as const;

/** Type definition for {@link AffiliateStatusSchemaObject}. */
export type AffiliateStatusSchema = typeof AFFILIATE_STATUSES[number];

/**
 * Schema for a partnership status on a request.
 *
 * @example
 * ```typescript
 * import { AffiliateStatusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, status] = AffiliateStatusSchemaObject.safeParse('approved');
 * ```
 */
export const AffiliateStatusSchemaObject: BaseGuardian<AffiliateStatusSchema> =
  Guardian.enum(AFFILIATE_STATUSES).describe({
    title: 'Affiliate status',
    description:
      'Partnership status on a request: pending, approved, rejected.',
  });

/**
 * Partnership status as a response reports it (UPPERCASE). `null` — not
 * one of these — means the affiliate has no partnership yet (onboarding
 * not completed).
 */
export const PARTNERSHIP_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const;

/** One of {@link PARTNERSHIP_STATUSES}. */
export type PartnershipStatusSchema = typeof PARTNERSHIP_STATUSES[number];

/** Payout methods Affonso accepts. `none` removes the method on update. */
export const PAYOUT_METHODS = [
  'paypal',
  'wise',
  'payoneer',
  'paxum',
  'webmoney',
  'skrill',
  'wire_transfer',
  'bitcoin',
  'ethereum',
  'alipay',
  'wechat',
  'manual',
  'none',
] as const;

/** One of {@link PAYOUT_METHODS}. */
export type PayoutMethodSchema = typeof PAYOUT_METHODS[number];

/** The `expand` values affiliate reads accept. */
export const AFFILIATE_EXPANDS = [
  'promoCodes',
  'commissionOverrides',
  'invoiceDetails',
  'payoutMethod',
] as const;

/** One of {@link AFFILIATE_EXPANDS}. */
export type AffiliateExpand = typeof AFFILIATE_EXPANDS[number];

/**
 * Type definition for {@link PayoutDetailsSchemaObject} — the credentials
 * for an affiliate's payout method. Which fields are required depends on
 * the method: `email` for paypal/wise/payoneer/paxum/skrill, `account_id`
 * for webmoney/alipay/wechat, `address` for bitcoin/ethereum, the bank
 * fields for `wire_transfer`, and nothing for `manual`.
 */
export type PayoutDetailsSchema = {
  email?: string;
  account_id?: string;
  address?: string;
  bank_name?: string;
  account_number?: string;
  swift_code?: string;
  iban?: string;
  routing_number?: string;
  account_name?: string;
};

/**
 * Schema for payout credentials on a create or update request.
 *
 * @example
 * ```typescript
 * import { PayoutDetailsSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, details] = PayoutDetailsSchemaObject.safeParse({
 *   email: 'jane@example.com',
 * });
 * ```
 */
export const PayoutDetailsSchemaObject: BaseGuardian<PayoutDetailsSchema> =
  Guardian.object({
    email: Guardian.string().email().optional(),
    account_id: Guardian.string().optional(),
    address: Guardian.string().optional(),
    bank_name: Guardian.string().optional(),
    account_number: Guardian.string().optional(),
    swift_code: Guardian.string().optional(),
    iban: Guardian.string().optional(),
    routing_number: Guardian.string().optional(),
    account_name: Guardian.string().optional(),
  }).strict().describe({
    title: 'Payout details',
    description:
      'Payout credentials; the required fields depend on the method.',
  });

/** Type definition for {@link AffiliatePromoCodeSchemaObject}. */
export type AffiliatePromoCodeSchema = {
  code: string;
  promo_code_id?: string | null;
  coupon_id?: string | null;
  discount_type?: string | null;
  discount_value?: number | null;
  duration?: string | null;
  created_at?: string | null;
};

/**
 * Schema for one entry of an affiliate's `promoCodes` (`expand=promoCodes`).
 *
 * @example
 * ```typescript
 * import { AffiliatePromoCodeSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, promo] = AffiliatePromoCodeSchemaObject.safeParse({
 *   code: 'JOHN25',
 *   coupon_id: 'coupon_123',
 *   discount_type: 'percentage',
 *   discount_value: 25,
 * });
 * ```
 */
export const AffiliatePromoCodeSchemaObject: BaseGuardian<
  AffiliatePromoCodeSchema
> = Guardian.object({
  code: Guardian.string(),
  promo_code_id: Guardian.string().nullable().optional(),
  coupon_id: Guardian.string().nullable().optional(),
  discount_type: Guardian.string().nullable().optional(),
  discount_value: Guardian.number().strict().nullable().optional(),
  duration: Guardian.string().nullable().optional(),
  created_at: Guardian.string().nullable().optional(),
}).passthrough().describe({
  title: 'Affiliate promo code',
  description: 'A promo code linked to the affiliate (expand=promoCodes).',
});

/**
 * Type definition for {@link InvoiceDetailsSchemaObject} — an affiliate's
 * billing details, as read with `expand=invoiceDetails`.
 */
export type InvoiceDetailsSchema = {
  company_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  postal_code?: string | null;
  state?: string | null;
  /** ISO 3166-1 alpha-2 country. */
  country?: string | null;
  vat_id?: string | null;
  tax_id?: string | null;
  /** Read-only; set by Affonso's VAT check. */
  vat_validated?: boolean | null;
  /** Read-only. */
  vat_validated_at?: string | null;
};

/**
 * Schema for an affiliate's `invoiceDetails` (`expand=invoiceDetails`).
 *
 * @example
 * ```typescript
 * import { InvoiceDetailsSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, invoice] = InvoiceDetailsSchemaObject.safeParse({
 *   first_name: 'John',
 *   last_name: 'Doe',
 *   country: 'US',
 * });
 * ```
 */
export const InvoiceDetailsSchemaObject: BaseGuardian<InvoiceDetailsSchema> =
  Guardian.object({
    company_name: Guardian.string().nullable().optional(),
    first_name: Guardian.string().nullable().optional(),
    last_name: Guardian.string().nullable().optional(),
    address_line_1: Guardian.string().nullable().optional(),
    address_line_2: Guardian.string().nullable().optional(),
    city: Guardian.string().nullable().optional(),
    postal_code: Guardian.string().nullable().optional(),
    state: Guardian.string().nullable().optional(),
    country: Guardian.string().nullable().optional(),
    vat_id: Guardian.string().nullable().optional(),
    tax_id: Guardian.string().nullable().optional(),
    vat_validated: Guardian.boolean().strict().nullable().optional(),
    vat_validated_at: Guardian.string().nullable().optional(),
  }).passthrough().describe({
    title: 'Invoice details',
    description: "An affiliate's billing details (expand=invoiceDetails).",
  });

/** Type definition for {@link AffiliatePayoutMethodSchemaObject}. */
export type AffiliatePayoutMethodSchema = {
  /** One of {@link PAYOUT_METHODS}, as stored. */
  type: string;
  /** The stored credentials — see {@link PayoutDetailsSchema}. */
  details?: Record<string, unknown> | null;
};

/**
 * Schema for an affiliate's `payoutMethod` (`expand=payoutMethod`).
 *
 * @example
 * ```typescript
 * import { AffiliatePayoutMethodSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, method] = AffiliatePayoutMethodSchemaObject.safeParse({
 *   type: 'paypal',
 *   details: { email: 'john@example.com' },
 * });
 * ```
 */
export const AffiliatePayoutMethodSchemaObject: BaseGuardian<
  AffiliatePayoutMethodSchema
> = Guardian.object({
  type: Guardian.string(),
  details: Guardian.object({}).passthrough().nullable().optional(),
}).passthrough().describe({
  title: 'Affiliate payout method',
  description: "An affiliate's payout method (expand=payoutMethod).",
});

/**
 * Type definition for {@link AffiliateSchemaObject} — an affiliate as the
 * affiliate endpoints return it, and as embedded by `expand=affiliate` on
 * referrals, commissions and coupons.
 */
export type AffiliateSchema = {
  /** Affonso's id for the affiliate. */
  id: string;
  name: string;
  email: string;
  /** The affiliate's referral code — the `?ref=` value in their links. */
  tracking_id: string;
  /** How the affiliate was created, e.g. `api`, `dashboard`. */
  source: string;
  /**
   * `null` when no partnership exists yet (onboarding not completed).
   * Absent on the copy a coupon embeds with `expand=affiliate`.
   */
  partnership_status?: PartnershipStatusSchema | null;
  onboarding_completed: boolean;
  group_id: string | null;
  /** Returned by create and update; not by list or get. */
  external_user_id?: string | null;
  /** Returned by create and update; not by list or get. */
  metadata?: MetadataSchema | null;
  created_at: string;
  /** With `expand=promoCodes`. */
  promoCodes?: AffiliatePromoCodeSchema[];
  /**
   * With `expand=commissionOverrides`: the affiliate's commission
   * overrides, left open because their shape follows the incentive type.
   */
  commissionOverrides?: Record<string, unknown>[];
  /** With `expand=invoiceDetails`. */
  invoiceDetails?: InvoiceDetailsSchema | null;
  /** With `expand=payoutMethod`. */
  payoutMethod?: AffiliatePayoutMethodSchema | null;
};

/**
 * Schema for an affiliate.
 *
 * Unknown fields pass through: an additive vendor change should never fail
 * an affiliate read.
 *
 * @example
 * ```typescript
 * import { AffiliateSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, affiliate] = AffiliateSchemaObject.safeParse({
 *   id: 'cmj8pptm10002p3010z8mk9ak',
 *   name: 'John Doe',
 *   email: 'john@example.com',
 *   tracking_id: 'john-doe',
 *   source: 'api',
 *   partnership_status: 'APPROVED',
 *   onboarding_completed: true,
 *   group_id: null,
 *   created_at: '2024-01-15T10:30:00Z',
 * });
 * ```
 */
export const AffiliateSchemaObject: BaseGuardian<AffiliateSchema> = Guardian
  .object({
    id: Guardian.string(),
    name: Guardian.string(),
    email: Guardian.string(),
    tracking_id: Guardian.string(),
    source: Guardian.string(),
    partnership_status: Guardian.enum(PARTNERSHIP_STATUSES).nullable()
      .optional(),
    onboarding_completed: Guardian.boolean().strict(),
    group_id: Guardian.string().nullable(),
    external_user_id: Guardian.string().nullable().optional(),
    metadata: Guardian.object({}).passthrough().nullable().optional(),
    created_at: Guardian.string(),
    promoCodes: Guardian.array(AffiliatePromoCodeSchemaObject).optional(),
    commissionOverrides: Guardian.array(Guardian.object({}).passthrough())
      .optional(),
    invoiceDetails: InvoiceDetailsSchemaObject.nullable().optional(),
    payoutMethod: AffiliatePayoutMethodSchemaObject.nullable().optional(),
  }).passthrough().describe({
    title: 'Affiliate',
    description: 'An affiliate in your program.',
  });

/** Type definition for {@link CreateAffiliateRequestSchemaObject}. */
export type CreateAffiliateRequestSchema = {
  /** Display name, 1–100 characters. */
  name: string;
  /** Creates or resolves the affiliate account for this email. */
  email: string;
  /**
   * Custom referral code: lowercase letters, digits and hyphens, at most
   * 100 characters, unique in your team. Generated from `name` when
   * omitted. A taken code is a `409` (`CONFLICT`, vendor code
   * `DUPLICATE_ERROR`).
   */
  tracking_id?: string;
  group_id?: string;
  /** Partnership status at create time. Affonso defaults to `approved`. */
  status?: AffiliateStatusSchema;
  /** Company name for invoices, at most 100 characters. */
  company_name?: string;
  /** ISO 3166-1 alpha-2 country code. */
  country_code?: string;
  payout_method?: PayoutMethodSchema;
  payout_details?: PayoutDetailsSchema;
  /** Your own user id for this person, at most 255 characters. */
  external_user_id?: string;
  metadata?: MetadataSchema;
};

/**
 * Schema for `POST /affiliates`. Unknown fields are rejected locally, so a
 * typo never silently drops a field.
 *
 * @example
 * ```typescript
 * import { CreateAffiliateRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = CreateAffiliateRequestSchemaObject.safeParse({
 *   name: 'Jane Smith',
 *   email: 'jane@example.com',
 *   tracking_id: 'janesmith-2024',
 * });
 * ```
 */
export const CreateAffiliateRequestSchemaObject: BaseGuardian<
  CreateAffiliateRequestSchema
> = Guardian.object({
  name: Guardian.string().minLength(1).maxLength(100),
  email: Guardian.string().email(),
  tracking_id: Guardian.string().pattern(
    /^[a-z0-9-]{1,100}$/,
    '`tracking_id` may contain only lowercase letters, digits and hyphens (at most 100)',
  ).optional(),
  group_id: Guardian.string().minLength(1).optional(),
  status: AffiliateStatusSchemaObject.optional(),
  company_name: Guardian.string().maxLength(100).optional(),
  country_code: Guardian.string().pattern(
    /^[A-Za-z]{2}$/,
    '`country_code` must be a 2-letter ISO country code',
  ).optional(),
  payout_method: Guardian.enum(PAYOUT_METHODS).optional(),
  payout_details: PayoutDetailsSchemaObject.optional(),
  external_user_id: Guardian.string().maxLength(255).optional(),
  metadata: MetadataSchemaObject.optional(),
}).strict().describe({
  title: 'Create affiliate request',
  description: 'Body of POST /affiliates.',
});

/**
 * Type definition for {@link InvoiceDetailsUpdateSchemaObject} — a partial
 * update of an affiliate's billing details. When the affiliate has no
 * invoice record yet, `first_name`, `last_name`, `address_line_1`, `city`
 * and `country` are all required (Affonso enforces this).
 */
export type InvoiceDetailsUpdateSchema = {
  company_name?: string | null;
  first_name?: string;
  last_name?: string;
  address_line_1?: string;
  address_line_2?: string | null;
  city?: string;
  postal_code?: string | null;
  state?: string | null;
  /** ISO 3166-1 alpha-2. */
  country?: string;
  vat_id?: string | null;
  tax_id?: string | null;
};

/**
 * Schema for `invoice_details` on an affiliate update. `vat_validated` and
 * `vat_validated_at` are read-only and rejected here.
 *
 * @example
 * ```typescript
 * import { InvoiceDetailsUpdateSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, invoice] = InvoiceDetailsUpdateSchemaObject.safeParse({
 *   first_name: 'John',
 *   last_name: 'Doe',
 *   address_line_1: '123 Main St',
 *   city: 'New York',
 *   country: 'US',
 * });
 * ```
 */
export const InvoiceDetailsUpdateSchemaObject: BaseGuardian<
  InvoiceDetailsUpdateSchema
> = Guardian.object({
  company_name: Guardian.string().maxLength(100).nullable().optional(),
  first_name: Guardian.string().minLength(1).optional(),
  last_name: Guardian.string().minLength(1).optional(),
  address_line_1: Guardian.string().minLength(1).optional(),
  address_line_2: Guardian.string().nullable().optional(),
  city: Guardian.string().minLength(1).optional(),
  postal_code: Guardian.string().nullable().optional(),
  state: Guardian.string().nullable().optional(),
  country: Guardian.string().pattern(
    /^[A-Za-z]{2}$/,
    '`country` must be a 2-letter ISO country code',
  ).optional(),
  vat_id: Guardian.string().nullable().optional(),
  tax_id: Guardian.string().nullable().optional(),
}).strict().describe({
  title: 'Invoice details update',
  description: 'Partial billing details on PUT /affiliates/{id}.',
});

/**
 * Type definition for {@link UpdateAffiliateRequestSchemaObject}. Every
 * field is optional; send only what changes. `null` clears a nullable
 * field.
 */
export type UpdateAffiliateRequestSchema = {
  name?: string;
  email?: string;
  /** `null` removes the affiliate from its group. */
  group_id?: string | null;
  company_name?: string | null;
  country_code?: string | null;
  /** Wins over the top-level `company_name` / `country_code` aliases. */
  invoice_details?: InvoiceDetailsUpdateSchema;
  /**
   * `none` removes the method. Sent without `payout_details`, only the
   * method type changes and the stored credentials stay.
   */
  payout_method?: PayoutMethodSchema;
  /** Replaces the stored credentials for the selected method. */
  payout_details?: PayoutDetailsSchema;
  status?: AffiliateStatusSchema;
  external_user_id?: string | null;
  metadata?: MetadataSchema | null;
};

/**
 * Schema for `PUT /affiliates/{id}`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { UpdateAffiliateRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = UpdateAffiliateRequestSchemaObject.safeParse({
 *   status: 'approved',
 *   metadata: { plan: 'enterprise' },
 * });
 * ```
 */
export const UpdateAffiliateRequestSchemaObject: BaseGuardian<
  UpdateAffiliateRequestSchema
> = Guardian.object({
  name: Guardian.string().minLength(1).maxLength(100).optional(),
  email: Guardian.string().email().optional(),
  group_id: Guardian.string().nullable().optional(),
  company_name: Guardian.string().maxLength(100).nullable().optional(),
  country_code: Guardian.string().pattern(
    /^[A-Za-z]{2}$/,
    '`country_code` must be a 2-letter ISO country code',
  ).nullable().optional(),
  invoice_details: InvoiceDetailsUpdateSchemaObject.optional(),
  payout_method: Guardian.enum(PAYOUT_METHODS).optional(),
  payout_details: PayoutDetailsSchemaObject.optional(),
  status: AffiliateStatusSchemaObject.optional(),
  external_user_id: Guardian.string().maxLength(255).nullable().optional(),
  metadata: MetadataSchemaObject.nullable().optional(),
}).strict().describe({
  title: 'Update affiliate request',
  description: 'Body of PUT /affiliates/{id}.',
});

/** Type definition for {@link PortalTokenSchemaObject}. */
export type PortalTokenSchema = {
  /** Single-use HS256 JWT, valid for 5 minutes. */
  token: string;
  /** Redirect the affiliate here; it signs them into the hosted portal. */
  portalUrl: string;
  /** ISO 8601 expiry. */
  expiresAt: string;
};

/**
 * Schema for the result of `POST /affiliates/{id}/portal-token`.
 *
 * @example
 * ```typescript
 * import { PortalTokenSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, portal] = PortalTokenSchemaObject.safeParse({
 *   token: 'eyJhbGciOi...',
 *   portalUrl: 'https://acme.affonso.io/auth/token?token=eyJhbGciOi...',
 *   expiresAt: '2026-04-19T12:05:00.000Z',
 * });
 * ```
 */
export const PortalTokenSchemaObject: BaseGuardian<PortalTokenSchema> = Guardian
  .object({
    token: Guardian.string(),
    portalUrl: Guardian.string(),
    expiresAt: Guardian.string(),
  }).passthrough().describe({
    title: 'Portal login token',
    description: 'A single-use portal sign-in link for one affiliate.',
  });
