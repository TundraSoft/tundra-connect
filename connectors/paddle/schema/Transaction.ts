import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  DurationRequestSchemaObject,
  type DurationSchema,
  DurationSchemaObject,
  type TimePeriodSchema,
  TimePeriodSchemaObject,
} from './Common.ts';
import { type AddressSchema, AddressSchemaObject } from './Address.ts';
import { type CustomerSchema, CustomerSchemaObject } from './Customer.ts';
import { type DiscountSchema, DiscountSchemaObject } from './Discount.ts';
import { type PriceSchema, PriceSchemaObject } from './Price.ts';

/**
 * Transaction lifecycle. `paid` means the payment was captured and
 * `completed` means Paddle has also finished processing it (invoice,
 * subscription created). Only these two mean money arrived. `billed` is an
 * issued invoice, NOT a payment.
 */
export const TRANSACTION_STATUSES = [
  'draft',
  'ready',
  'billed',
  'paid',
  'completed',
  'canceled',
  'past_due',
] as const;

/** Type definition for {@link TransactionStatusSchemaObject}. */
export type TransactionStatusSchema = typeof TRANSACTION_STATUSES[number];

/**
 * Schema for a transaction status.
 *
 * @example
 * ```typescript
 * import { TransactionStatusSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, status] = TransactionStatusSchemaObject.safeParse('completed');
 * ```
 */
export const TransactionStatusSchemaObject: BaseGuardian<
  TransactionStatusSchema
> = Guardian.enum(TRANSACTION_STATUSES).describe({
  title: 'Transaction status',
  description:
    'Lifecycle state of a transaction. Only `paid` and `completed` mean money arrived.',
});

/**
 * How Paddle collects payment: `automatic` charges a saved or entered
 * payment method; `manual` issues an invoice the customer pays.
 */
export const COLLECTION_MODES = ['automatic', 'manual'] as const;

/** Type definition for a `collection_mode`. */
export type CollectionModeSchema = typeof COLLECTION_MODES[number];

/** Optional related entities a transaction request can `include`. */
export const TRANSACTION_INCLUDES = [
  'address',
  'adjustments',
  'adjustments_totals',
  'available_payment_methods',
  'business',
  'customer',
  'discount',
] as const;

/** Type definition for one {@link TRANSACTION_INCLUDES} value. */
export type TransactionIncludeSchema = typeof TRANSACTION_INCLUDES[number];

/** Type definition for {@link BillingDetailsSchemaObject}. */
export type BillingDetailsSchema = {
  /** Whether the customer can pay a manual invoice through checkout. */
  enable_checkout?: boolean;
  purchase_order_number?: string | null;
  additional_information?: string | null;
  /** How long the customer has to pay an invoice. */
  payment_terms: DurationSchema;
};

/**
 * Schema for `billing_details`, used when `collection_mode` is `manual`.
 *
 * @example
 * ```typescript
 * import { BillingDetailsSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * BillingDetailsSchemaObject.parse({
 *   enable_checkout: true,
 *   payment_terms: { interval: 'day', frequency: 30 },
 * });
 * ```
 */
export const BillingDetailsSchemaObject: BaseGuardian<BillingDetailsSchema> =
  Guardian.object({
    enable_checkout: Guardian.boolean().strict().optional(),
    purchase_order_number: Guardian.string().nullable().optional(),
    additional_information: Guardian.string().nullable().optional(),
    payment_terms: DurationSchemaObject,
  }).passthrough().describe({
    title: 'Billing details',
    description: 'Invoice settings for manually collected transactions.',
  });

/**
 * Schema for `billing_details` in a REQUEST — unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { BillingDetailsRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * BillingDetailsRequestSchemaObject.parse({
 *   payment_terms: { interval: 'day', frequency: 14 },
 * });
 * ```
 */
export const BillingDetailsRequestSchemaObject: BaseGuardian<
  BillingDetailsSchema
> = Guardian.object({
  enable_checkout: Guardian.boolean().strict().optional(),
  purchase_order_number: Guardian.string().maxLength(100).nullable()
    .optional(),
  additional_information: Guardian.string().maxLength(1500).nullable()
    .optional(),
  payment_terms: DurationRequestSchemaObject,
}).strict().describe({
  title: 'Billing details request',
  description: 'Invoice settings sent on a create or update call.',
});

/** Type definition for {@link TransactionTotalsSchemaObject}. */
export type TransactionTotalsSchema = {
  /** Before discount and tax. All amounts are smallest-unit strings. */
  subtotal: string;
  discount?: string;
  tax: string;
  /** What the customer pays: subtotal − discount + tax. */
  total: string;
  credit?: string;
  credit_to_balance?: string;
  /** Still owed after credit. */
  balance?: string;
  grand_total?: string;
  /** Paddle's fee; `null` until the transaction is paid. */
  fee?: string | null;
  /** What you receive; `null` until the transaction is paid. */
  earnings?: string | null;
  currency_code: string;
};

/**
 * Schema for `details.totals` on a transaction.
 *
 * @example
 * ```typescript
 * import { TransactionTotalsSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * TransactionTotalsSchemaObject.parse({
 *   subtotal: '1000',
 *   tax: '190',
 *   total: '1190',
 *   currency_code: 'EUR',
 * });
 * ```
 */
export const TransactionTotalsSchemaObject: BaseGuardian<
  TransactionTotalsSchema
> = Guardian.object({
  subtotal: Guardian.string(),
  discount: Guardian.string().optional(),
  tax: Guardian.string(),
  total: Guardian.string(),
  credit: Guardian.string().optional(),
  credit_to_balance: Guardian.string().optional(),
  balance: Guardian.string().optional(),
  grand_total: Guardian.string().optional(),
  fee: Guardian.string().nullable().optional(),
  earnings: Guardian.string().nullable().optional(),
  currency_code: Guardian.string(),
}).passthrough().describe({
  title: 'Transaction totals',
  description: 'Totals for a transaction, in the smallest currency unit.',
});

/** Type definition for {@link TransactionItemSchemaObject}. */
export type TransactionItemSchema = {
  /** The full price this item was charged at. */
  price: PriceSchema;
  quantity: number;
  /** Set when the item is prorated; Paddle's own shape, kept open. */
  proration?: Record<string, unknown> | null;
};

/**
 * Schema for one item on a transaction.
 *
 * @example
 * ```typescript
 * import { TransactionItemSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const price: unknown;
 * TransactionItemSchemaObject.safeParse({ price, quantity: 1 });
 * ```
 */
export const TransactionItemSchemaObject: BaseGuardian<TransactionItemSchema> =
  Guardian.object({
    price: PriceSchemaObject,
    quantity: Guardian.number().strict(),
    proration: Guardian.object({}).passthrough().nullable().optional(),
  }).passthrough().describe({
    title: 'Transaction item',
    description: 'A price and quantity on a transaction.',
  });

/** Type definition for {@link TransactionPaymentSchemaObject}. */
export type TransactionPaymentSchema = {
  payment_attempt_id: string;
  /** Id of the saved payment method, prefixed `paymtd_`, when one was saved. */
  payment_method_id?: string | null;
  stored_payment_method_id?: string;
  /** Amount attempted, smallest-unit string. */
  amount: string;
  /**
   * `captured` means the money was taken. Others include `authorized`,
   * `error`, `action_required`, `canceled`; kept a string so new states
   * do not break reads.
   */
  status: string;
  /** Why the attempt failed, e.g. `declined`; `null` on success. */
  error_code?: string | null;
  method_details?: Record<string, unknown> | null;
  created_at: string;
  captured_at?: string | null;
};

/**
 * Schema for one payment attempt on a transaction.
 *
 * @example
 * ```typescript
 * import { TransactionPaymentSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * TransactionPaymentSchemaObject.parse({
 *   payment_attempt_id: 'f1b2',
 *   amount: '1190',
 *   status: 'captured',
 *   created_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const TransactionPaymentSchemaObject: BaseGuardian<
  TransactionPaymentSchema
> = Guardian.object({
  payment_attempt_id: Guardian.string(),
  payment_method_id: Guardian.string().nullable().optional(),
  stored_payment_method_id: Guardian.string().optional(),
  amount: Guardian.string(),
  status: Guardian.string(),
  error_code: Guardian.string().nullable().optional(),
  method_details: Guardian.object({}).passthrough().nullable().optional(),
  created_at: Guardian.string(),
  captured_at: Guardian.string().nullable().optional(),
}).passthrough().describe({
  title: 'Transaction payment',
  description: 'One attempt to collect payment for a transaction.',
});

/** Type definition for {@link TransactionSchemaObject}. */
export type TransactionSchema = {
  /** Paddle id, prefixed `txn_`. */
  id: string;
  status: TransactionStatusSchema;
  customer_id?: string | null;
  address_id?: string | null;
  business_id?: string | null;
  custom_data?: CustomDataSchema | null;
  currency_code: string;
  /**
   * What created it: `web` (checkout), `api`, `subscription_recurring`,
   * `subscription_update`, `subscription_charge`,
   * `subscription_payment_method_change`.
   */
  origin: string;
  subscription_id?: string | null;
  invoice_id?: string | null;
  invoice_number?: string | null;
  collection_mode: CollectionModeSchema;
  discount_id?: string | null;
  billing_details?: BillingDetailsSchema | null;
  billing_period?: TimePeriodSchema | null;
  items: TransactionItemSchema[];
  details: {
    totals: TransactionTotalsSchema;
    /** Per-item breakdown; Paddle's own shape, kept open. */
    line_items?: Record<string, unknown>[];
    [key: string]: unknown;
  };
  payments: TransactionPaymentSchema[];
  /**
   * `url` is the checkout link for this transaction; `null` until the
   * transaction is `ready` and a default payment link is set on your
   * account.
   */
  checkout?: { url: string | null } | null;
  created_at: string;
  updated_at: string;
  billed_at?: string | null;
  /** With `include: ['customer']`. */
  customer?: CustomerSchema;
  /** With `include: ['address']`. */
  address?: AddressSchema;
  /** With `include: ['discount']`. */
  discount?: DiscountSchema | null;
};

/**
 * Schema for a Paddle transaction — the record of a checkout, invoice or
 * renewal. Unknown fields (and unmodelled `include`s such as `business`
 * or `adjustments`) pass through.
 *
 * @example
 * ```typescript
 * import { TransactionSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const body: unknown;
 * const [error, transaction] = TransactionSchemaObject.safeParse(body);
 * if (transaction?.status === 'completed') console.log('paid');
 * ```
 */
export const TransactionSchemaObject: BaseGuardian<TransactionSchema> = Guardian
  .object({
    id: Guardian.string().notEmpty(),
    status: Guardian.enum(TRANSACTION_STATUSES),
    customer_id: Guardian.string().nullable().optional(),
    address_id: Guardian.string().nullable().optional(),
    business_id: Guardian.string().nullable().optional(),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    currency_code: Guardian.string(),
    origin: Guardian.string(),
    subscription_id: Guardian.string().nullable().optional(),
    invoice_id: Guardian.string().nullable().optional(),
    invoice_number: Guardian.string().nullable().optional(),
    collection_mode: Guardian.enum(COLLECTION_MODES),
    discount_id: Guardian.string().nullable().optional(),
    billing_details: BillingDetailsSchemaObject.nullable().optional(),
    billing_period: TimePeriodSchemaObject.nullable().optional(),
    items: Guardian.array(TransactionItemSchemaObject),
    details: Guardian.object({
      totals: TransactionTotalsSchemaObject,
      line_items: Guardian.array(Guardian.object({}).passthrough())
        .optional(),
    }).passthrough(),
    payments: Guardian.array(TransactionPaymentSchemaObject),
    checkout: Guardian.object({
      url: Guardian.string().nullable(),
    }).passthrough().nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    billed_at: Guardian.string().nullable().optional(),
    customer: CustomerSchemaObject.optional(),
    address: AddressSchemaObject.optional(),
    discount: DiscountSchemaObject.nullable().optional(),
  }).passthrough().describe({
    title: 'Transaction',
    description: 'A checkout, invoice or renewal, and its payments.',
  });

/**
 * Type definition for one item in {@link CreateTransactionRequestSchema}:
 * either a catalog price by id, or a non-catalog `price` object built for
 * this transaction only (Paddle's own shape; passed through as given).
 */
export type TransactionItemRequestSchema =
  | { price_id: string; quantity: number }
  | { price: Record<string, unknown>; quantity: number };

/**
 * Schema for one item in a create or update transaction request.
 *
 * @example
 * ```typescript
 * import { TransactionItemRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * TransactionItemRequestSchemaObject.parse({ price_id: 'pri_01', quantity: 1 });
 * ```
 */
export const TransactionItemRequestSchemaObject: BaseGuardian<
  TransactionItemRequestSchema
> = Guardian.oneOf(
  [
    Guardian.object({
      price_id: Guardian.string().notEmpty(),
      quantity: Guardian.number().strict().integer().min(1),
    }).strict(),
    Guardian.object({
      price: Guardian.object({}).passthrough(),
      quantity: Guardian.number().strict().integer().min(1),
    }).strict(),
  ],
  'each item must be { price_id, quantity } or { price, quantity } with an integer quantity of at least 1',
);

/** Type definition for {@link CreateTransactionRequestSchemaObject}. */
export type CreateTransactionRequestSchema = {
  items: TransactionItemRequestSchema[];
  /**
   * Leave unset for a checkout transaction (it starts `draft` or
   * `ready`). `billed` issues it at once, for `manual` collection.
   */
  status?: 'billed';
  customer_id?: string | null;
  address_id?: string | null;
  business_id?: string | null;
  custom_data?: CustomDataSchema | null;
  currency_code?: string;
  collection_mode?: CollectionModeSchema;
  discount_id?: string | null;
  billing_details?: BillingDetailsSchema | null;
  billing_period?: TimePeriodSchema | null;
  /** Your own checkout page to use instead of the account default. */
  checkout?: { url?: string | null } | null;
};

const TRANSACTION_FIELDS = {
  customer_id: Guardian.string().nullable().optional(),
  address_id: Guardian.string().nullable().optional(),
  business_id: Guardian.string().nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  currency_code: Guardian.string().pattern(
    /^[A-Z]{3}$/,
    '`currency_code` must be a three-letter ISO 4217 code',
  ).optional(),
  collection_mode: Guardian.enum(COLLECTION_MODES).optional(),
  discount_id: Guardian.string().nullable().optional(),
  billing_details: BillingDetailsRequestSchemaObject.nullable().optional(),
  billing_period: Guardian.object({
    starts_at: Guardian.string().notEmpty(),
    ends_at: Guardian.string().notEmpty(),
  }).strict().nullable().optional(),
  checkout: Guardian.object({
    url: Guardian.string().nullable().optional(),
  }).strict().nullable().optional(),
};

/**
 * Schema for `POST /transactions`. A `manual` transaction needs
 * `billing_details`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreateTransactionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateTransactionRequestSchemaObject.parse({
 *   items: [{ price_id: 'pri_01', quantity: 1 }],
 *   customer_id: 'ctm_01',
 * });
 * ```
 */
export const CreateTransactionRequestSchemaObject: BaseGuardian<
  CreateTransactionRequestSchema
> = Guardian.object({
  items: Guardian.array(TransactionItemRequestSchemaObject).minLength(1),
  status: Guardian.literal('billed').optional(),
  ...TRANSACTION_FIELDS,
}).strict().refine(
  (value) => value.collection_mode !== 'manual' || !!value.billing_details,
  '`billing_details` is required when `collection_mode` is manual',
).describe({
  title: 'Create transaction request',
  description: 'Body of `POST /transactions`.',
});

/** Type definition for {@link UpdateTransactionRequestSchemaObject}. */
export type UpdateTransactionRequestSchema =
  & Partial<Omit<CreateTransactionRequestSchema, 'status'>>
  & {
    /** `billed` issues a draft or ready transaction; `canceled` voids it. */
    status?: 'billed' | 'canceled';
  };

/**
 * Schema for `PATCH /transactions/{transaction_id}`. Only `draft` and
 * `ready` transactions can change, apart from canceling a `billed` one.
 * Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdateTransactionRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateTransactionRequestSchemaObject.parse({ status: 'canceled' });
 * ```
 */
export const UpdateTransactionRequestSchemaObject: BaseGuardian<
  UpdateTransactionRequestSchema
> = Guardian.object({
  items: Guardian.array(TransactionItemRequestSchemaObject).minLength(1)
    .optional(),
  status: Guardian.enum(['billed', 'canceled'] as const).optional(),
  ...TRANSACTION_FIELDS,
}).strict().describe({
  title: 'Update transaction request',
  description: 'Body of `PATCH /transactions/{transaction_id}`.',
});
