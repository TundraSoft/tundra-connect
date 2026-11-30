import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  type DurationSchema,
  DurationSchemaObject,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
  type TimePeriodSchema,
  TimePeriodSchemaObject,
} from './Common.ts';
import { type PriceSchema, PriceSchemaObject } from './Price.ts';
import { type ProductSchema, ProductSchemaObject } from './Product.ts';
import {
  BillingDetailsRequestSchemaObject,
  type BillingDetailsSchema,
  BillingDetailsSchemaObject,
  COLLECTION_MODES,
  type CollectionModeSchema,
} from './Transaction.ts';

/**
 * Subscription lifecycle. `active` and `trialing` grant access;
 * `past_due` means a renewal failed and Paddle is retrying (dunning);
 * `paused` and `canceled` do not bill.
 */
export const SUBSCRIPTION_STATUSES = [
  'active',
  'canceled',
  'past_due',
  'paused',
  'trialing',
] as const;

/** Type definition for {@link SubscriptionStatusSchemaObject}. */
export type SubscriptionStatusSchema = typeof SUBSCRIPTION_STATUSES[number];

/**
 * Schema for a subscription status.
 *
 * @example
 * ```typescript
 * import { SubscriptionStatusSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, status] = SubscriptionStatusSchemaObject.safeParse('active');
 * ```
 */
export const SubscriptionStatusSchemaObject: BaseGuardian<
  SubscriptionStatusSchema
> = Guardian.enum(SUBSCRIPTION_STATUSES).describe({
  title: 'Subscription status',
  description: 'Lifecycle state of a subscription.',
});

/** Actions a scheduled change can carry. */
export const SCHEDULED_CHANGE_ACTIONS = ['cancel', 'pause', 'resume'] as const;

/** Type definition for {@link ScheduledChangeSchemaObject}. */
export type ScheduledChangeSchema = {
  action: typeof SCHEDULED_CHANGE_ACTIONS[number];
  /** RFC 3339 time the change takes effect. */
  effective_at: string;
  /** For a scheduled pause: when it resumes; `null` for open-ended. */
  resume_at?: string | null;
};

/**
 * Schema for a subscription's pending `scheduled_change`.
 *
 * @example
 * ```typescript
 * import { ScheduledChangeSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * ScheduledChangeSchemaObject.parse({
 *   action: 'cancel',
 *   effective_at: '2026-02-01T00:00:00Z',
 *   resume_at: null,
 * });
 * ```
 */
export const ScheduledChangeSchemaObject: BaseGuardian<ScheduledChangeSchema> =
  Guardian.object({
    action: Guardian.enum(SCHEDULED_CHANGE_ACTIONS),
    effective_at: Guardian.string(),
    resume_at: Guardian.string().nullable().optional(),
  }).passthrough().describe({
    title: 'Scheduled change',
    description: 'A cancel, pause or resume waiting to take effect.',
  });

/** Type definition for {@link SubscriptionItemSchemaObject}. */
export type SubscriptionItemSchema = {
  /** `active`, `inactive` or `trialing`. */
  status: string;
  quantity: number;
  /** Whether the item bills every cycle, or was a one-time charge. */
  recurring: boolean;
  created_at?: string;
  updated_at?: string;
  previously_billed_at?: string | null;
  next_billed_at?: string | null;
  trial_dates?: TimePeriodSchema | null;
  price: PriceSchema;
  product?: ProductSchema;
};

/**
 * Schema for one item on a subscription.
 *
 * @example
 * ```typescript
 * import { SubscriptionItemSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const price: unknown;
 * SubscriptionItemSchemaObject.safeParse({
 *   status: 'active',
 *   quantity: 1,
 *   recurring: true,
 *   price,
 * });
 * ```
 */
export const SubscriptionItemSchemaObject: BaseGuardian<
  SubscriptionItemSchema
> = Guardian.object({
  status: Guardian.string(),
  quantity: Guardian.number().strict(),
  recurring: Guardian.boolean().strict(),
  created_at: Guardian.string().optional(),
  updated_at: Guardian.string().optional(),
  previously_billed_at: Guardian.string().nullable().optional(),
  next_billed_at: Guardian.string().nullable().optional(),
  trial_dates: TimePeriodSchemaObject.nullable().optional(),
  price: PriceSchemaObject,
  product: ProductSchemaObject.optional(),
}).passthrough().describe({
  title: 'Subscription item',
  description: 'A price and quantity a subscription bills for.',
});

/** Type definition for {@link SubscriptionSchemaObject}. */
export type SubscriptionSchema = {
  /** Paddle id, prefixed `sub_`. */
  id: string;
  status: SubscriptionStatusSchema;
  customer_id: string;
  address_id: string;
  business_id?: string | null;
  currency_code: string;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  first_billed_at?: string | null;
  /** `null` when the subscription will not bill again. */
  next_billed_at?: string | null;
  paused_at?: string | null;
  canceled_at?: string | null;
  /** The discount applied, `{ id, starts_at, ends_at, type }`; kept open. */
  discount?: Record<string, unknown> | null;
  collection_mode: CollectionModeSchema;
  billing_details?: BillingDetailsSchema | null;
  /** `null` for paused and canceled subscriptions. */
  current_billing_period?: TimePeriodSchema | null;
  billing_cycle: DurationSchema;
  /** A pending cancel, pause or resume; `null` when none is scheduled. */
  scheduled_change?: ScheduledChangeSchema | null;
  /**
   * Authenticated links for the customer. Treat them like a password:
   * anyone holding one can act on the subscription.
   */
  management_urls?: {
    update_payment_method?: string | null;
    cancel?: string;
  } | null;
  items: SubscriptionItemSchema[];
  custom_data?: CustomDataSchema | null;
  import_meta?: ImportMetaSchema | null;
};

/**
 * Schema for a Paddle subscription. Unknown fields (and `include`s such as
 * `next_transaction`) pass through.
 *
 * @example
 * ```typescript
 * import { SubscriptionSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const body: unknown;
 * const [error, subscription] = SubscriptionSchemaObject.safeParse(body);
 * ```
 */
export const SubscriptionSchemaObject: BaseGuardian<SubscriptionSchema> =
  Guardian.object({
    id: Guardian.string().notEmpty(),
    status: Guardian.enum(SUBSCRIPTION_STATUSES),
    customer_id: Guardian.string(),
    address_id: Guardian.string(),
    business_id: Guardian.string().nullable().optional(),
    currency_code: Guardian.string(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    started_at: Guardian.string().nullable().optional(),
    first_billed_at: Guardian.string().nullable().optional(),
    next_billed_at: Guardian.string().nullable().optional(),
    paused_at: Guardian.string().nullable().optional(),
    canceled_at: Guardian.string().nullable().optional(),
    discount: Guardian.object({}).passthrough().nullable().optional(),
    collection_mode: Guardian.enum(COLLECTION_MODES),
    billing_details: BillingDetailsSchemaObject.nullable().optional(),
    current_billing_period: TimePeriodSchemaObject.nullable().optional(),
    billing_cycle: DurationSchemaObject,
    scheduled_change: ScheduledChangeSchemaObject.nullable().optional(),
    management_urls: Guardian.object({
      update_payment_method: Guardian.string().nullable().optional(),
      cancel: Guardian.string().optional(),
    }).passthrough().nullable().optional(),
    items: Guardian.array(SubscriptionItemSchemaObject),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    import_meta: ImportMetaSchemaObject.nullable().optional(),
  }).passthrough().describe({
    title: 'Subscription',
    description: 'A recurring billing agreement with a customer.',
  });

/**
 * How Paddle bills a change to items or the billing date:
 * `prorated_immediately` / `full_immediately` charge now,
 * `prorated_next_billing_period` / `full_next_billing_period` add it to the
 * next renewal, `do_not_bill` charges nothing.
 */
export const PRORATION_BILLING_MODES = [
  'prorated_immediately',
  'prorated_next_billing_period',
  'full_immediately',
  'full_next_billing_period',
  'do_not_bill',
] as const;

/** Type definition for a `proration_billing_mode`. */
export type ProrationBillingModeSchema = typeof PRORATION_BILLING_MODES[number];

/**
 * What happens when an immediate charge fails: `prevent_change` (the
 * default) keeps the subscription as it was; `apply_change` changes it
 * anyway and leaves it `past_due`.
 */
export const PAYMENT_FAILURE_BEHAVIOURS = [
  'prevent_change',
  'apply_change',
] as const;

/** Type definition for an `on_payment_failure` value. */
export type PaymentFailureBehaviourSchema =
  typeof PAYMENT_FAILURE_BEHAVIOURS[number];

/** Type definition for one item in a subscription update or charge. */
export type SubscriptionItemRequestSchema = {
  price_id: string;
  quantity: number;
};

const ITEM_REQUEST = Guardian.object({
  price_id: Guardian.string().notEmpty(),
  quantity: Guardian.number().strict().integer().min(1),
}).strict();

/** Type definition for {@link UpdateSubscriptionRequestSchemaObject}. */
export type UpdateSubscriptionRequestSchema = {
  customer_id?: string;
  address_id?: string;
  business_id?: string | null;
  currency_code?: string;
  /** RFC 3339; moving it needs a `proration_billing_mode`. */
  next_billed_at?: string;
  /** Apply a discount (`effective_from`: `immediately` or `next_billing_period`), or `null` to remove it. */
  discount?: {
    id: string;
    effective_from: 'immediately' | 'next_billing_period';
  } | null;
  collection_mode?: CollectionModeSchema;
  billing_details?: BillingDetailsSchema | null;
  /** `null` removes a pending scheduled change. Nothing else is accepted. */
  scheduled_change?: null;
  /**
   * The COMPLETE new item list: an item you leave out is removed. Needs a
   * `proration_billing_mode`.
   */
  items?: SubscriptionItemRequestSchema[];
  custom_data?: CustomDataSchema | null;
  proration_billing_mode?: ProrationBillingModeSchema;
  on_payment_failure?: PaymentFailureBehaviourSchema;
};

/**
 * Schema for `PATCH /subscriptions/{subscription_id}`. Changing `items` or
 * `next_billed_at` without a `proration_billing_mode` is rejected locally,
 * as Paddle would. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdateSubscriptionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateSubscriptionRequestSchemaObject.parse({
 *   items: [{ price_id: 'pri_annual', quantity: 1 }],
 *   proration_billing_mode: 'prorated_immediately',
 * });
 * ```
 */
export const UpdateSubscriptionRequestSchemaObject: BaseGuardian<
  UpdateSubscriptionRequestSchema
> = Guardian.object({
  customer_id: Guardian.string().notEmpty().optional(),
  address_id: Guardian.string().notEmpty().optional(),
  business_id: Guardian.string().nullable().optional(),
  currency_code: Guardian.string().pattern(
    /^[A-Z]{3}$/,
    '`currency_code` must be a three-letter ISO 4217 code',
  ).optional(),
  next_billed_at: Guardian.string().notEmpty().optional(),
  discount: Guardian.object({
    id: Guardian.string().notEmpty(),
    effective_from: Guardian.enum(
      ['immediately', 'next_billing_period'] as const,
    ),
  }).strict().nullable().optional(),
  collection_mode: Guardian.enum(COLLECTION_MODES).optional(),
  billing_details: BillingDetailsRequestSchemaObject.nullable().optional(),
  scheduled_change: Guardian.literal(null).optional(),
  items: Guardian.array(ITEM_REQUEST).minLength(1).optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  proration_billing_mode: Guardian.enum(PRORATION_BILLING_MODES).optional(),
  on_payment_failure: Guardian.enum(PAYMENT_FAILURE_BEHAVIOURS).optional(),
}).strict().refine(
  (value) =>
    (value.items === undefined && value.next_billed_at === undefined) ||
    value.proration_billing_mode !== undefined,
  '`proration_billing_mode` is required when changing `items` or `next_billed_at`',
).describe({
  title: 'Update subscription request',
  description: 'Body of `PATCH /subscriptions/{subscription_id}`.',
});

/** When a cancel or pause takes effect. */
export const EFFECTIVE_FROM = ['next_billing_period', 'immediately'] as const;

/** Type definition for an `effective_from` value. */
export type EffectiveFromSchema = typeof EFFECTIVE_FROM[number];

/** Type definition for {@link CancelSubscriptionRequestSchemaObject}. */
export type CancelSubscriptionRequestSchema = {
  /**
   * Default `next_billing_period`: the customer keeps access until the
   * period they paid for ends. A paused subscription can only be canceled
   * `immediately`.
   */
  effective_from?: EffectiveFromSchema;
};

/**
 * Schema for `POST /subscriptions/{subscription_id}/cancel`.
 *
 * @example
 * ```typescript
 * import { CancelSubscriptionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CancelSubscriptionRequestSchemaObject.parse({ effective_from: 'immediately' });
 * ```
 */
export const CancelSubscriptionRequestSchemaObject: BaseGuardian<
  CancelSubscriptionRequestSchema
> = Guardian.object({
  effective_from: Guardian.enum(EFFECTIVE_FROM).optional(),
}).strict().describe({
  title: 'Cancel subscription request',
  description: 'Body of `POST /subscriptions/{subscription_id}/cancel`.',
});

/**
 * What a resumed subscription bills: `start_new_billing_period` (the
 * default) bills now and starts a new period;
 * `continue_existing_billing_period` keeps the old dates.
 */
export const ON_RESUME_BEHAVIOURS = [
  'continue_existing_billing_period',
  'start_new_billing_period',
] as const;

/** Type definition for an `on_resume` value. */
export type OnResumeSchema = typeof ON_RESUME_BEHAVIOURS[number];

/** Type definition for {@link PauseSubscriptionRequestSchemaObject}. */
export type PauseSubscriptionRequestSchema = {
  /** Default `next_billing_period`. */
  effective_from?: EffectiveFromSchema;
  /** RFC 3339 time to resume automatically; omit or `null` to pause until resumed. */
  resume_at?: string | null;
  on_resume?: OnResumeSchema;
};

/**
 * Schema for `POST /subscriptions/{subscription_id}/pause`.
 *
 * @example
 * ```typescript
 * import { PauseSubscriptionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * PauseSubscriptionRequestSchemaObject.parse({
 *   effective_from: 'next_billing_period',
 *   resume_at: '2026-06-01T00:00:00Z',
 * });
 * ```
 */
export const PauseSubscriptionRequestSchemaObject: BaseGuardian<
  PauseSubscriptionRequestSchema
> = Guardian.object({
  effective_from: Guardian.enum(EFFECTIVE_FROM).optional(),
  resume_at: Guardian.string().notEmpty().nullable().optional(),
  on_resume: Guardian.enum(ON_RESUME_BEHAVIOURS).optional(),
}).strict().describe({
  title: 'Pause subscription request',
  description: 'Body of `POST /subscriptions/{subscription_id}/pause`.',
});

/** Type definition for {@link ResumeSubscriptionRequestSchemaObject}. */
export type ResumeSubscriptionRequestSchema = {
  /**
   * `immediately` (the default), or an RFC 3339 time to resume at. A time
   * is valid only for a paused subscription or one with a scheduled pause.
   */
  effective_from?: string;
  on_resume?: OnResumeSchema;
};

/**
 * Schema for `POST /subscriptions/{subscription_id}/resume`.
 *
 * @example
 * ```typescript
 * import { ResumeSubscriptionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * ResumeSubscriptionRequestSchemaObject.parse({ effective_from: 'immediately' });
 * ```
 */
export const ResumeSubscriptionRequestSchemaObject: BaseGuardian<
  ResumeSubscriptionRequestSchema
> = Guardian.object({
  effective_from: Guardian.string().notEmpty().optional(),
  on_resume: Guardian.enum(ON_RESUME_BEHAVIOURS).optional(),
}).strict().describe({
  title: 'Resume subscription request',
  description: 'Body of `POST /subscriptions/{subscription_id}/resume`.',
});

/** Type definition for {@link ChargeSubscriptionRequestSchemaObject}. */
export type ChargeSubscriptionRequestSchema = {
  /** `immediately` bills now; `next_billing_period` adds it to the next renewal. */
  effective_from: EffectiveFromSchema;
  /** One-time prices to charge. */
  items: SubscriptionItemRequestSchema[];
  on_payment_failure?: PaymentFailureBehaviourSchema;
};

/**
 * Schema for `POST /subscriptions/{subscription_id}/charge`, a one-time
 * charge on a subscription. Paddle caps immediate charges at 20 an hour
 * and 100 a day per subscription. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { ChargeSubscriptionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * ChargeSubscriptionRequestSchemaObject.parse({
 *   effective_from: 'immediately',
 *   items: [{ price_id: 'pri_addon', quantity: 1 }],
 * });
 * ```
 */
export const ChargeSubscriptionRequestSchemaObject: BaseGuardian<
  ChargeSubscriptionRequestSchema
> = Guardian.object({
  effective_from: Guardian.enum(EFFECTIVE_FROM),
  items: Guardian.array(ITEM_REQUEST).minLength(1),
  on_payment_failure: Guardian.enum(PAYMENT_FAILURE_BEHAVIOURS).optional(),
}).strict().describe({
  title: 'Charge subscription request',
  description: 'Body of `POST /subscriptions/{subscription_id}/charge`.',
});
