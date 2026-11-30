import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Every webhook event type Affonso documents. `referral.updated`,
 * `transaction.updated` and `payout.updated` are "universal" events fired
 * on any change. A refund is not its own event: a full refund arrives as
 * `transaction.rejected`, a partial one as `transaction.updated`.
 */
export const WEBHOOK_EVENT_TYPES = [
  'affiliate.created',
  'affiliate.confirmed',
  'affiliate.updated',
  'affiliate.deleted',
  'referral.updated',
  'referral.lead',
  'referral.converted',
  'referral.deleted',
  'transaction.created',
  'transaction.updated',
  'transaction.approved',
  'transaction.paid',
  'transaction.rejected',
  'transaction.deleted',
  'payout.created',
  'payout.updated',
  'payout.paid',
  'payout.failed',
  'payout.deleted',
  'coupon.created',
  'coupon.deleted',
] as const;

/** One of {@link WEBHOOK_EVENT_TYPES}. */
export type WebhookEventType = typeof WEBHOOK_EVENT_TYPES[number];

/**
 * Type definition for {@link WebhookEventSchemaObject} — the envelope of
 * every Affonso webhook delivery.
 *
 * `type` is typed as the documented events but accepted as any string, so
 * a new event type Affonso adds never fails verification. `data` is left
 * open: its shape depends on the event family and is **camelCase** for
 * affiliate, referral, transaction and payout events (`affiliateId`,
 * `saleAmount`, ...) but **snake_case** for coupon events
 * (`affiliate_id`, `program_id`) — and webhook statuses are UPPERCASE
 * (`CUSTOMER`, `READY_FOR_PAYMENT`) where the REST API's are lowercase.
 */
export type WebhookEventSchema = {
  /** Unique event id — dedupe on it; deliveries are retried. */
  id: string;
  type: WebhookEventType | (string & Record<never, never>);
  /** ISO 8601. */
  createdAt: string;
  data: Record<string, unknown>;
};

/**
 * Schema for a webhook delivery's JSON body.
 *
 * @example
 * ```typescript
 * import { WebhookEventSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, event] = WebhookEventSchemaObject.safeParse({
 *   id: 'evt_abc123',
 *   type: 'referral.converted',
 *   createdAt: '2024-01-15T10:30:00.000Z',
 *   data: { referralId: 'ref_1', affiliateId: 'aff_1', status: 'CUSTOMER' },
 * });
 * ```
 */
export const WebhookEventSchemaObject: BaseGuardian<WebhookEventSchema> =
  Guardian.object({
    id: Guardian.string(),
    type: Guardian.string(),
    createdAt: Guardian.string(),
    data: Guardian.object({}).passthrough(),
  }).passthrough().describe({
    title: 'Webhook event',
    description: 'The { id, type, createdAt, data } envelope of a delivery.',
  });
