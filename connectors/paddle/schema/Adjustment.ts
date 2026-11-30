import { type BaseGuardian, Guardian } from '@guardian';

/**
 * What an adjustment does. You can create `refund` and `credit`; Paddle
 * creates the chargeback and reversal actions itself.
 */
export const ADJUSTMENT_ACTIONS = [
  'credit',
  'refund',
  'chargeback',
  'chargeback_reverse',
  'chargeback_warning',
  'chargeback_warning_reverse',
  'credit_reverse',
] as const;

/** Type definition for an adjustment's `action`. */
export type AdjustmentActionSchema = typeof ADJUSTMENT_ACTIONS[number];

/**
 * Adjustment states. A refund starts `pending_approval` while Paddle
 * reviews it; only `approved` means the money is going back.
 */
export const ADJUSTMENT_STATUSES = [
  'pending_approval',
  'approved',
  'rejected',
  'reversed',
] as const;

/** Type definition for {@link AdjustmentStatusSchemaObject}. */
export type AdjustmentStatusSchema = typeof ADJUSTMENT_STATUSES[number];

/**
 * Schema for an adjustment status.
 *
 * @example
 * ```typescript
 * import { AdjustmentStatusSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, status] = AdjustmentStatusSchemaObject.safeParse('approved');
 * ```
 */
export const AdjustmentStatusSchemaObject: BaseGuardian<
  AdjustmentStatusSchema
> = Guardian.enum(ADJUSTMENT_STATUSES).describe({
  title: 'Adjustment status',
  description: 'Review state of a refund or credit.',
});

/** Type definition for {@link AdjustmentItemSchemaObject}. */
export type AdjustmentItemSchema = {
  /** Paddle id, prefixed `adjitm_`. */
  id?: string;
  /** The transaction line item adjusted, prefixed `txnitm_`. */
  item_id: string;
  /** `full`, `partial`, `tax` or `proration`. */
  type: string;
  /** Smallest-unit string; `null` for a `full` item. */
  amount?: string | null;
  proration?: Record<string, unknown> | null;
  totals?: { subtotal: string; tax: string; total: string };
};

/**
 * Schema for one item on an adjustment.
 *
 * @example
 * ```typescript
 * import { AdjustmentItemSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * AdjustmentItemSchemaObject.parse({
 *   item_id: 'txnitm_01',
 *   type: 'partial',
 *   amount: '500',
 * });
 * ```
 */
export const AdjustmentItemSchemaObject: BaseGuardian<AdjustmentItemSchema> =
  Guardian.object({
    id: Guardian.string().optional(),
    item_id: Guardian.string(),
    type: Guardian.string(),
    amount: Guardian.string().nullable().optional(),
    proration: Guardian.object({}).passthrough().nullable().optional(),
    totals: Guardian.object({
      subtotal: Guardian.string(),
      tax: Guardian.string(),
      total: Guardian.string(),
    }).passthrough().optional(),
  }).passthrough().describe({
    title: 'Adjustment item',
    description: 'One transaction line item refunded or credited.',
  });

/** Type definition for {@link AdjustmentSchemaObject}. */
export type AdjustmentSchema = {
  /** Paddle id, prefixed `adj_`. */
  id: string;
  action: AdjustmentActionSchema;
  /** `full` or `partial`. */
  type?: string;
  transaction_id: string;
  subscription_id?: string | null;
  customer_id: string;
  reason: string;
  /** For a `credit`: whether it went to the customer's balance. */
  credit_applied_to_balance?: boolean | null;
  currency_code: string;
  status: AdjustmentStatusSchema;
  items: AdjustmentItemSchema[];
  totals: {
    subtotal: string;
    tax: string;
    total: string;
    fee?: string;
    earnings?: string;
    currency_code: string;
  };
  payout_totals?: Record<string, unknown> | null;
  created_at: string;
  updated_at?: string | null;
};

/**
 * Schema for a Paddle adjustment — a refund, credit or chargeback against
 * a billed or completed transaction. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { AdjustmentSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const body: unknown;
 * const [error, adjustment] = AdjustmentSchemaObject.safeParse(body);
 * ```
 */
export const AdjustmentSchemaObject: BaseGuardian<AdjustmentSchema> = Guardian
  .object({
    id: Guardian.string().notEmpty(),
    action: Guardian.enum(ADJUSTMENT_ACTIONS),
    type: Guardian.string().optional(),
    transaction_id: Guardian.string(),
    subscription_id: Guardian.string().nullable().optional(),
    customer_id: Guardian.string(),
    reason: Guardian.string(),
    credit_applied_to_balance: Guardian.boolean().strict().nullable()
      .optional(),
    currency_code: Guardian.string(),
    status: Guardian.enum(ADJUSTMENT_STATUSES),
    items: Guardian.array(AdjustmentItemSchemaObject),
    totals: Guardian.object({
      subtotal: Guardian.string(),
      tax: Guardian.string(),
      total: Guardian.string(),
      fee: Guardian.string().optional(),
      earnings: Guardian.string().optional(),
      currency_code: Guardian.string(),
    }).passthrough(),
    payout_totals: Guardian.object({}).passthrough().nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string().nullable().optional(),
  }).passthrough().describe({
    title: 'Adjustment',
    description: 'A refund, credit or chargeback against a transaction.',
  });

/** Type definition for one item in {@link CreateAdjustmentRequestSchema}. */
export type AdjustmentItemRequestSchema = {
  /** Transaction line item id, prefixed `txnitm_`. */
  item_id: string;
  type: 'full' | 'partial' | 'tax' | 'proration';
  /** Smallest-unit string; required for `partial`. */
  amount?: string | null;
};

/** Type definition for {@link CreateAdjustmentRequestSchemaObject}. */
export type CreateAdjustmentRequestSchema = {
  /** `refund` returns money; `credit` reduces what a manual invoice owes. */
  action: 'refund' | 'credit';
  transaction_id: string;
  /** Why; shown to Paddle's review team and on the credit note. */
  reason: string;
  /**
   * `full` refunds the whole transaction and takes no `items`. `partial`
   * (Paddle's default) needs `items`.
   */
  type?: 'full' | 'partial';
  items?: AdjustmentItemRequestSchema[];
};

/**
 * Schema for `POST /adjustments`. A `partial` adjustment (the default)
 * must list `items`, a `full` one must not, and a `partial` item must
 * carry an `amount`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreateAdjustmentRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateAdjustmentRequestSchemaObject.parse({
 *   action: 'refund',
 *   transaction_id: 'txn_01',
 *   reason: 'Customer asked for a refund',
 *   type: 'full',
 * });
 * ```
 */
export const CreateAdjustmentRequestSchemaObject: BaseGuardian<
  CreateAdjustmentRequestSchema
> = Guardian.object({
  action: Guardian.enum(['refund', 'credit'] as const),
  transaction_id: Guardian.string().notEmpty('`transaction_id` is required'),
  reason: Guardian.string().notEmpty('`reason` is required'),
  type: Guardian.enum(['full', 'partial'] as const).optional(),
  items: Guardian.array(
    Guardian.object({
      item_id: Guardian.string().notEmpty(),
      type: Guardian.enum(['full', 'partial', 'tax', 'proration'] as const),
      amount: Guardian.string().pattern(
        /^\d+$/,
        '`amount` must be a whole number of the smallest currency unit, as a string',
      ).nullable().optional(),
    }).strict().refine(
      (item) => item.type !== 'partial' || !!item.amount,
      'a partial item needs an `amount`',
    ),
  ).optional(),
}).strict().refine(
  (value) =>
    value.type === 'full'
      ? value.items === undefined || value.items.length === 0
      : (value.items?.length ?? 0) > 0,
  'a partial adjustment needs `items`; a full one takes none',
).describe({
  title: 'Create adjustment request',
  description: 'Body of `POST /adjustments`.',
});
