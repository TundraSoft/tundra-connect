import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Payout statuses. Affonso validates transitions on update:
 * `pending` → `processing` | `cancelled`;
 * `processing` → `completed` | `failed` | `cancelled`;
 * `failed` → `pending` | `cancelled`; `cancelled` → `pending`;
 * `completed` is final.
 */
export const PAYOUT_STATUSES = [
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled',
] as const;

/** Type definition for {@link PayoutStatusSchemaObject}. */
export type PayoutStatusSchema = typeof PAYOUT_STATUSES[number];

/**
 * Schema for a payout status.
 *
 * @example
 * ```typescript
 * import { PayoutStatusSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, status] = PayoutStatusSchemaObject.safeParse('completed');
 * ```
 */
export const PayoutStatusSchemaObject: BaseGuardian<PayoutStatusSchema> =
  Guardian.enum(PAYOUT_STATUSES).describe({
    title: 'Payout status',
    description: 'pending, processing, completed, failed or cancelled.',
  });

/** Type definition for {@link PayoutTransactionSchemaObject}. */
export type PayoutTransactionSchema = {
  id: string;
  amount: number;
  commission?: {
    id: string;
    amount: number;
    commissionAmount: number;
    createdAt: string;
  } | null;
  createdAt: string;
};

/**
 * Schema for one transaction inside a payout (`getPayout` only).
 *
 * @example
 * ```typescript
 * import { PayoutTransactionSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, transaction] = PayoutTransactionSchemaObject.safeParse({
 *   id: 'txn_123',
 *   amount: 50,
 *   commission: {
 *     id: 'com_456',
 *     amount: 100,
 *     commissionAmount: 50,
 *     createdAt: '2024-01-20T10:00:00Z',
 *   },
 *   createdAt: '2024-01-25T10:00:00Z',
 * });
 * ```
 */
export const PayoutTransactionSchemaObject: BaseGuardian<
  PayoutTransactionSchema
> = Guardian.object({
  id: Guardian.string(),
  amount: Guardian.number().strict(),
  commission: Guardian.object({
    id: Guardian.string(),
    amount: Guardian.number().strict(),
    commissionAmount: Guardian.number().strict(),
    createdAt: Guardian.string(),
  }).passthrough().nullable().optional(),
  createdAt: Guardian.string(),
}).passthrough().describe({
  title: 'Payout transaction',
  description: 'A commission included in a payout.',
});

/**
 * Type definition for {@link PayoutSchemaObject}. Unlike most of the API,
 * payouts are **camelCase**.
 */
export type PayoutSchema = {
  id: string;
  affiliateId: string;
  invoiceNumber: number;
  /** Total payout amount. */
  amount: number;
  status: PayoutStatusSchema;
  paymentMethod: string | null;
  /** External reference, e.g. a PayPal transaction id. */
  paymentReference: string | null;
  processedAt: string | null;
  managedPayout: boolean;
  affiliate: { name: string | null; email: string | null } | null;
  /** `getPayout` only. */
  transactions?: PayoutTransactionSchema[];
  createdAt: string;
  updatedAt: string;
};

/**
 * Schema for a payout.
 *
 * @example
 * ```typescript
 * import { PayoutSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, payout] = PayoutSchemaObject.safeParse({
 *   id: 'pay_abc123',
 *   affiliateId: 'aff_456def',
 *   invoiceNumber: 1001,
 *   amount: 150,
 *   status: 'pending',
 *   paymentMethod: 'paypal',
 *   paymentReference: null,
 *   processedAt: null,
 *   managedPayout: true,
 *   affiliate: { name: 'John Doe', email: 'john@example.com' },
 *   createdAt: '2024-01-25T10:00:00Z',
 *   updatedAt: '2024-01-25T10:00:00Z',
 * });
 * ```
 */
export const PayoutSchemaObject: BaseGuardian<PayoutSchema> = Guardian.object({
  id: Guardian.string(),
  affiliateId: Guardian.string(),
  invoiceNumber: Guardian.number().strict().integer(),
  amount: Guardian.number().strict(),
  status: PayoutStatusSchemaObject,
  paymentMethod: Guardian.string().nullable(),
  paymentReference: Guardian.string().nullable(),
  processedAt: Guardian.string().nullable(),
  managedPayout: Guardian.boolean().strict(),
  affiliate: Guardian.object({
    name: Guardian.string().nullable(),
    email: Guardian.string().nullable(),
  }).passthrough().nullable(),
  transactions: Guardian.array(PayoutTransactionSchemaObject).optional(),
  createdAt: Guardian.string(),
  updatedAt: Guardian.string(),
}).passthrough().describe({
  title: 'Payout',
  description: 'A payout to one affiliate.',
});

/** Type definition for {@link UpdatePayoutRequestSchemaObject}. */
export type UpdatePayoutRequestSchema = {
  /**
   * Required. Setting `completed` stamps `processedAt` and marks every
   * included commission `paid`; may fire `payout.paid` / `payout.failed`.
   */
  status: PayoutStatusSchema;
  /** At most 50 characters. */
  paymentMethod?: string;
  /** At most 255 characters. */
  paymentReference?: string;
};

/**
 * Schema for `PUT /payouts/{id}`. Unknown fields are rejected locally.
 *
 * @example
 * ```typescript
 * import { UpdatePayoutRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, request] = UpdatePayoutRequestSchemaObject.safeParse({
 *   status: 'completed',
 *   paymentMethod: 'paypal',
 *   paymentReference: 'PAYPAL-TXN-123456',
 * });
 * ```
 */
export const UpdatePayoutRequestSchemaObject: BaseGuardian<
  UpdatePayoutRequestSchema
> = Guardian.object({
  status: PayoutStatusSchemaObject,
  paymentMethod: Guardian.string().maxLength(50).optional(),
  paymentReference: Guardian.string().maxLength(255).optional(),
}).strict().describe({
  title: 'Update payout request',
  description: 'Body of PUT /payouts/{id}.',
});
