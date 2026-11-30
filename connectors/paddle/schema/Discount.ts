import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
} from './Common.ts';

/**
 * Discount types: `percentage` takes `amount` as a percentage (`"10"` is
 * 10%); `flat` and `flat_per_seat` take it in the smallest currency unit
 * and need `currency_code`.
 */
export const DISCOUNT_TYPES = ['flat', 'flat_per_seat', 'percentage'] as const;

/** Type definition for {@link DiscountTypeSchemaObject}. */
export type DiscountTypeSchema = typeof DISCOUNT_TYPES[number];

/**
 * Schema for a discount type.
 *
 * @example
 * ```typescript
 * import { DiscountTypeSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, type] = DiscountTypeSchemaObject.safeParse('percentage');
 * ```
 */
export const DiscountTypeSchemaObject: BaseGuardian<DiscountTypeSchema> =
  Guardian.enum(DISCOUNT_TYPES).describe({
    title: 'Discount type',
    description: 'How a discount amount is applied.',
  });

/** Discount modes: `custom` discounts are made for one transaction. */
export const DISCOUNT_MODES = ['standard', 'custom'] as const;

/** Type definition for a discount's `mode`. */
export type DiscountModeSchema = typeof DISCOUNT_MODES[number];

/** Type definition for {@link DiscountSchemaObject}. */
export type DiscountSchema = {
  /** Paddle id, prefixed `dsc_`. */
  id: string;
  status: EntityStatusSchema;
  /** Internal description; customers never see it. */
  description: string;
  /** Whether customers can redeem `code` at checkout. */
  enabled_for_checkout: boolean;
  /** Code customers enter at checkout; `null` for a code-less discount. */
  code?: string | null;
  type: DiscountTypeSchema;
  mode?: DiscountModeSchema;
  /** Percentage, or an amount in the smallest currency unit, as a string. */
  amount: string;
  /** Set for `flat` and `flat_per_seat`; `null` for `percentage`. */
  currency_code?: string | null;
  /** Whether the discount applies to renewals as well as the first charge. */
  recur: boolean;
  /** Renewals it applies to when `recur`; `null` means forever. */
  maximum_recurring_intervals?: number | null;
  /** Total redemptions allowed; `null` means unlimited. */
  usage_limit?: number | null;
  /** Price or product ids the discount is limited to; `null` for any. */
  restrict_to?: string[] | null;
  /** RFC 3339 expiry; `null` never expires. */
  expires_at?: string | null;
  times_used?: number;
  discount_group_id?: string | null;
  custom_data?: CustomDataSchema | null;
  import_meta?: ImportMetaSchema | null;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for a Paddle discount. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { DiscountSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, discount] = DiscountSchemaObject.safeParse({
 *   id: 'dsc_01',
 *   status: 'active',
 *   description: 'Launch',
 *   enabled_for_checkout: true,
 *   code: 'LAUNCH20',
 *   type: 'percentage',
 *   amount: '20',
 *   recur: false,
 *   created_at: '2026-01-01T00:00:00Z',
 *   updated_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const DiscountSchemaObject: BaseGuardian<DiscountSchema> = Guardian
  .object({
    id: Guardian.string().notEmpty(),
    status: Guardian.enum(ENTITY_STATUSES),
    description: Guardian.string(),
    enabled_for_checkout: Guardian.boolean().strict(),
    code: Guardian.string().nullable().optional(),
    type: Guardian.enum(DISCOUNT_TYPES),
    mode: Guardian.enum(DISCOUNT_MODES).optional(),
    amount: Guardian.string(),
    currency_code: Guardian.string().nullable().optional(),
    recur: Guardian.boolean().strict(),
    maximum_recurring_intervals: Guardian.number().strict().nullable()
      .optional(),
    usage_limit: Guardian.number().strict().nullable().optional(),
    restrict_to: Guardian.array(Guardian.string()).nullable().optional(),
    expires_at: Guardian.string().nullable().optional(),
    times_used: Guardian.number().strict().optional(),
    discount_group_id: Guardian.string().nullable().optional(),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    import_meta: ImportMetaSchemaObject.nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  }).passthrough().describe({
    title: 'Discount',
    description: 'A discount, optionally redeemable by code at checkout.',
  });

/** Type definition for {@link CreateDiscountRequestSchemaObject}. */
export type CreateDiscountRequestSchema = {
  /** Percentage (`"20"`), or an amount in the smallest currency unit. */
  amount: string;
  description: string;
  type: DiscountTypeSchema;
  /** Default `true`. */
  enabled_for_checkout?: boolean;
  /** 1–32 letters or digits. Paddle generates one when omitted. */
  code?: string | null;
  /** Required for `flat` and `flat_per_seat`. */
  currency_code?: string | null;
  mode?: DiscountModeSchema;
  recur?: boolean;
  maximum_recurring_intervals?: number | null;
  usage_limit?: number | null;
  restrict_to?: string[] | null;
  expires_at?: string | null;
  discount_group_id?: string | null;
  custom_data?: CustomDataSchema | null;
};

const DISCOUNT_FIELDS = {
  enabled_for_checkout: Guardian.boolean().strict().optional(),
  code: Guardian.string().pattern(
    /^[A-Za-z0-9]{1,32}$/,
    '`code` must be 1-32 letters or digits',
  ).nullable().optional(),
  currency_code: Guardian.string().pattern(
    /^[A-Z]{3}$/,
    '`currency_code` must be a three-letter ISO 4217 code',
  ).nullable().optional(),
  mode: Guardian.enum(DISCOUNT_MODES).optional(),
  recur: Guardian.boolean().strict().optional(),
  maximum_recurring_intervals: Guardian.number().strict().integer().min(1)
    .nullable().optional(),
  usage_limit: Guardian.number().strict().integer().min(1).nullable()
    .optional(),
  restrict_to: Guardian.array(Guardian.string().notEmpty()).nullable()
    .optional(),
  expires_at: Guardian.string().nullable().optional(),
  discount_group_id: Guardian.string().nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
};

const AMOUNT = Guardian.string().pattern(
  /^\d+(\.\d+)?$/,
  '`amount` must be a non-negative number, as a string',
);

const needsCurrency = (
  value: { type?: string; currency_code?: string | null },
): boolean =>
  value.type === undefined || value.type === 'percentage' ||
  !!value.currency_code;

/**
 * Schema for `POST /discounts`. `flat` and `flat_per_seat` discounts must
 * carry a `currency_code`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreateDiscountRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateDiscountRequestSchemaObject.parse({
 *   amount: '20',
 *   description: 'Launch week',
 *   type: 'percentage',
 *   code: 'LAUNCH20',
 * });
 * ```
 */
export const CreateDiscountRequestSchemaObject: BaseGuardian<
  CreateDiscountRequestSchema
> = Guardian.object({
  amount: AMOUNT,
  description: Guardian.string().notEmpty('`description` is required')
    .maxLength(500),
  type: Guardian.enum(DISCOUNT_TYPES),
  ...DISCOUNT_FIELDS,
}).strict().refine(
  needsCurrency,
  '`currency_code` is required for flat and flat_per_seat discounts',
).describe({
  title: 'Create discount request',
  description: 'Body of `POST /discounts`.',
});

/** Type definition for {@link UpdateDiscountRequestSchemaObject}. */
export type UpdateDiscountRequestSchema =
  & Partial<CreateDiscountRequestSchema>
  & {
    /** `archived` stops redemptions; `active` restores them. */
    status?: EntityStatusSchema;
  };

/**
 * Schema for `PATCH /discounts/{discount_id}`. Send only the fields to
 * change. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdateDiscountRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateDiscountRequestSchemaObject.parse({ status: 'archived' });
 * ```
 */
export const UpdateDiscountRequestSchemaObject: BaseGuardian<
  UpdateDiscountRequestSchema
> = Guardian.object({
  amount: AMOUNT.optional(),
  description: Guardian.string().notEmpty().maxLength(500).optional(),
  type: Guardian.enum(DISCOUNT_TYPES).optional(),
  ...DISCOUNT_FIELDS,
  status: Guardian.enum(ENTITY_STATUSES).optional(),
}).strict().describe({
  title: 'Update discount request',
  description: 'Body of `PATCH /discounts/{discount_id}`.',
});
