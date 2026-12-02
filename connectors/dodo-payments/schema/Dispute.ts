import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Dispute statuses Dodo documents. `dispute_status` is typed as a plain
 * string, so a status Dodo adds later doesn't fail a payment fetch; compare
 * against these.
 */
export const DISPUTE_STATUSES = [
  'dispute_opened',
  'dispute_expired',
  'dispute_accepted',
  'dispute_cancelled',
  'dispute_challenged',
  'dispute_won',
  'dispute_lost',
] as const;

/** Dispute stages Dodo documents, typed as a plain string for the same reason. */
export const DISPUTE_STAGES = [
  'pre_dispute',
  'dispute',
  'pre_arbitration',
] as const;

/**
 * Dispute statuses that still need action: the dispute hasn't been
 * resolved yet.
 */
export const OPEN_DISPUTE_STATUSES: readonly string[] = [
  'dispute_opened',
  'dispute_challenged',
];

/**
 * One dispute on a payment, as listed in a payment's `disputes`.
 *
 * Hand-written (rather than inferred) so JSR sees an explicit type.
 */
export type DisputeSchema = {
  dispute_id: string;
  payment_id: string;
  business_id: string;
  /** Disputed amount. Dodo sends it as a string, for precision. */
  amount: string;
  /** ISO 4217 currency code. */
  currency: string;
  /** One of {@link DISPUTE_STATUSES}. */
  dispute_status: string;
  /** One of {@link DISPUTE_STAGES}. */
  dispute_stage: string;
  created_at: string;
  is_resolved_by_rdr?: boolean | null;
  remarks?: string | null;
};

/**
 * Schema for {@link DisputeSchema}. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { DisputeSchemaObject } from '@tundraconnect/dodo-payments/schemas';
 *
 * const [error, dispute] = DisputeSchemaObject.safeParse({
 *   dispute_id: 'dsp_1',
 *   payment_id: 'pay_1',
 *   business_id: 'biz_1',
 *   amount: '1999',
 *   currency: 'USD',
 *   dispute_status: 'dispute_opened',
 *   dispute_stage: 'dispute',
 *   created_at: '2026-01-01T00:00:00Z',
 * });
 * console.log(error === null, dispute?.dispute_status);
 * ```
 */
export const DisputeSchemaObject: BaseGuardian<DisputeSchema> = Guardian
  .object({
    dispute_id: Guardian.string(),
    payment_id: Guardian.string(),
    business_id: Guardian.string(),
    amount: Guardian.string(),
    currency: Guardian.string(),
    dispute_status: Guardian.string(),
    dispute_stage: Guardian.string(),
    created_at: Guardian.string(),
    is_resolved_by_rdr: Guardian.boolean().strict().nullable().optional(),
    remarks: Guardian.string().nullable().optional(),
  })
  .passthrough()
  .describe({
    title: 'Dispute',
    description: "One entry of a payment's `disputes` array.",
  }) as BaseGuardian<DisputeSchema>;
