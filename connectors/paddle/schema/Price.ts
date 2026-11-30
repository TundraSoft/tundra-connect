import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  DurationRequestSchemaObject,
  type DurationSchema,
  DurationSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
  INTERVALS,
  type IntervalSchema,
  MoneyRequestSchemaObject,
  type MoneySchema,
  MoneySchemaObject,
} from './Common.ts';
import { CATALOG_TYPES, type CatalogTypeSchema } from './Product.ts';

/**
 * How tax is applied to a price: `account_setting` follows your account
 * default, `internal` means the price includes tax, `external` means tax
 * is added on top, and `location` decides by the customer's country.
 */
export const TAX_MODES = [
  'account_setting',
  'external',
  'internal',
  'location',
] as const;

/** Type definition for a price's `tax_mode`. */
export type TaxModeSchema = typeof TAX_MODES[number];

/** Type definition for {@link TrialPeriodSchemaObject}. */
export type TrialPeriodSchema = {
  interval: IntervalSchema;
  frequency: number;
  /** Whether the customer must give a payment method to start the trial. */
  requires_payment_method?: boolean;
};

/**
 * Schema for a price's `trial_period`.
 *
 * @example
 * ```typescript
 * import { TrialPeriodSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * TrialPeriodSchemaObject.parse({ interval: 'day', frequency: 14 });
 * ```
 */
export const TrialPeriodSchemaObject: BaseGuardian<TrialPeriodSchema> = Guardian
  .object({
    interval: Guardian.enum(INTERVALS),
    frequency: Guardian.number().strict().integer().min(1),
    requires_payment_method: Guardian.boolean().strict().optional(),
  }).passthrough().describe({
    title: 'Trial period',
    description: 'Length of the free trial before the first charge.',
  });

/** Type definition for {@link UnitPriceOverrideSchemaObject}. */
export type UnitPriceOverrideSchema = {
  /** ISO 3166-1 alpha-2 country codes this override applies to. */
  country_codes: string[];
  unit_price: MoneySchema;
};

/**
 * Schema for one country-specific price override.
 *
 * @example
 * ```typescript
 * import { UnitPriceOverrideSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UnitPriceOverrideSchemaObject.parse({
 *   country_codes: ['IN'],
 *   unit_price: { amount: '49900', currency_code: 'INR' },
 * });
 * ```
 */
export const UnitPriceOverrideSchemaObject: BaseGuardian<
  UnitPriceOverrideSchema
> = Guardian.object({
  country_codes: Guardian.array(Guardian.string()),
  unit_price: MoneySchemaObject,
}).passthrough().describe({
  title: 'Unit price override',
  description: 'A different unit price for customers in the listed countries.',
});

/** Type definition for {@link PriceQuantitySchemaObject}. */
export type PriceQuantitySchema = {
  minimum: number;
  maximum: number;
};

/**
 * Schema for a price's `quantity` limits.
 *
 * @example
 * ```typescript
 * import { PriceQuantitySchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * PriceQuantitySchemaObject.parse({ minimum: 1, maximum: 100 });
 * ```
 */
export const PriceQuantitySchemaObject: BaseGuardian<PriceQuantitySchema> =
  Guardian.object({
    minimum: Guardian.number().strict().integer().min(1),
    maximum: Guardian.number().strict().integer().min(1),
  }).passthrough().describe({
    title: 'Price quantity',
    description: 'How many units of this price one checkout may contain.',
  });

/** Type definition for {@link PriceSchemaObject}. */
export type PriceSchema = {
  /** Paddle id, prefixed `pri_`. */
  id: string;
  /** Id of the product this price belongs to, prefixed `pro_`. */
  product_id: string;
  /** Internal description; customers never see it. */
  description: string;
  type?: CatalogTypeSchema;
  /** Name shown to customers at checkout and on invoices. */
  name?: string | null;
  /** `null` for a one-time price. */
  billing_cycle: DurationSchema | null;
  /** `null` when the price has no trial. */
  trial_period?: TrialPeriodSchema | null;
  /** One of {@link TAX_MODES}; a string so new modes do not break reads. */
  tax_mode: string;
  unit_price: MoneySchema;
  unit_price_overrides?: UnitPriceOverrideSchema[];
  quantity?: PriceQuantitySchema;
  status: EntityStatusSchema;
  custom_data?: CustomDataSchema | null;
  import_meta?: ImportMetaSchema | null;
  created_at?: string;
  updated_at?: string;
};

/**
 * Schema for a Paddle price. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { PriceSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, price] = PriceSchemaObject.safeParse({
 *   id: 'pri_01',
 *   product_id: 'pro_01',
 *   description: 'Monthly',
 *   billing_cycle: { interval: 'month', frequency: 1 },
 *   tax_mode: 'account_setting',
 *   unit_price: { amount: '1000', currency_code: 'USD' },
 *   status: 'active',
 * });
 * ```
 */
export const PriceSchemaObject: BaseGuardian<PriceSchema> = Guardian.object({
  id: Guardian.string().notEmpty(),
  product_id: Guardian.string(),
  description: Guardian.string(),
  type: Guardian.enum(CATALOG_TYPES).optional(),
  name: Guardian.string().nullable().optional(),
  billing_cycle: DurationSchemaObject.nullable(),
  trial_period: TrialPeriodSchemaObject.nullable().optional(),
  tax_mode: Guardian.string(),
  unit_price: MoneySchemaObject,
  unit_price_overrides: Guardian.array(UnitPriceOverrideSchemaObject)
    .optional(),
  quantity: PriceQuantitySchemaObject.optional(),
  status: Guardian.enum(ENTITY_STATUSES),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  import_meta: ImportMetaSchemaObject.nullable().optional(),
  created_at: Guardian.string().optional(),
  updated_at: Guardian.string().optional(),
}).passthrough().describe({
  title: 'Price',
  description: 'How much a product costs, and how often it bills.',
});

/** Type definition for {@link CreatePriceRequestSchemaObject}. */
export type CreatePriceRequestSchema = {
  /** Internal description; required by Paddle. */
  description: string;
  product_id: string;
  unit_price: MoneySchema;
  type?: CatalogTypeSchema;
  name?: string | null;
  /** Omit (or `null`) for a one-time price. */
  billing_cycle?: DurationSchema | null;
  trial_period?: TrialPeriodSchema | null;
  tax_mode?: TaxModeSchema;
  unit_price_overrides?: UnitPriceOverrideSchema[];
  quantity?: PriceQuantitySchema;
  custom_data?: CustomDataSchema | null;
};

const TRIAL_REQUEST = Guardian.object({
  interval: Guardian.enum(INTERVALS),
  frequency: Guardian.number().strict().integer().min(1),
  requires_payment_method: Guardian.boolean().strict().optional(),
}).strict();

const OVERRIDE_REQUEST = Guardian.object({
  country_codes: Guardian.array(
    Guardian.string().pattern(
      /^[A-Z]{2}$/,
      'country codes must be ISO 3166-1 alpha-2',
    ),
  ).minLength(1),
  unit_price: MoneyRequestSchemaObject,
}).strict();

const QUANTITY_REQUEST = Guardian.object({
  minimum: Guardian.number().strict().integer().min(1),
  maximum: Guardian.number().strict().integer().min(1),
}).strict();

/**
 * Schema for `POST /prices`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreatePriceRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreatePriceRequestSchemaObject.parse({
 *   description: 'Pro monthly',
 *   product_id: 'pro_01',
 *   unit_price: { amount: '1500', currency_code: 'USD' },
 *   billing_cycle: { interval: 'month', frequency: 1 },
 * });
 * ```
 */
export const CreatePriceRequestSchemaObject: BaseGuardian<
  CreatePriceRequestSchema
> = Guardian.object({
  description: Guardian.string().notEmpty('`description` is required')
    .maxLength(500),
  product_id: Guardian.string().notEmpty('`product_id` is required'),
  unit_price: MoneyRequestSchemaObject,
  type: Guardian.enum(CATALOG_TYPES).optional(),
  name: Guardian.string().maxLength(150).nullable().optional(),
  billing_cycle: DurationRequestSchemaObject.nullable().optional(),
  trial_period: TRIAL_REQUEST.nullable().optional(),
  tax_mode: Guardian.enum(TAX_MODES).optional(),
  unit_price_overrides: Guardian.array(OVERRIDE_REQUEST).optional(),
  quantity: QUANTITY_REQUEST.optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
}).strict().describe({
  title: 'Create price request',
  description: 'Body of `POST /prices`.',
});

/** Type definition for {@link UpdatePriceRequestSchemaObject}. */
export type UpdatePriceRequestSchema =
  & Partial<
    Omit<CreatePriceRequestSchema, 'product_id'>
  >
  & {
    /** `archived` hides the price; `active` restores it. */
    status?: EntityStatusSchema;
  };

/**
 * Schema for `PATCH /prices/{price_id}`. Send only the fields to change.
 * A price's product cannot be changed. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdatePriceRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdatePriceRequestSchemaObject.parse({
 *   unit_price: { amount: '1800', currency_code: 'USD' },
 * });
 * ```
 */
export const UpdatePriceRequestSchemaObject: BaseGuardian<
  UpdatePriceRequestSchema
> = Guardian.object({
  description: Guardian.string().notEmpty().maxLength(500).optional(),
  unit_price: MoneyRequestSchemaObject.optional(),
  type: Guardian.enum(CATALOG_TYPES).optional(),
  name: Guardian.string().maxLength(150).nullable().optional(),
  billing_cycle: DurationRequestSchemaObject.nullable().optional(),
  trial_period: TRIAL_REQUEST.nullable().optional(),
  tax_mode: Guardian.enum(TAX_MODES).optional(),
  unit_price_overrides: Guardian.array(OVERRIDE_REQUEST).optional(),
  quantity: QUANTITY_REQUEST.optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  status: Guardian.enum(ENTITY_STATUSES).optional(),
}).strict().describe({
  title: 'Update price request',
  description: 'Body of `PATCH /prices/{price_id}`.',
});
