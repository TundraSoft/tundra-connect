import { type BaseGuardian, Guardian } from '@guardian';

/** Type definition for {@link EventSchemaObject}. */
export type EventSchema = {
  /** Paddle id, prefixed `evt_`. */
  event_id: string;
  /** What happened, e.g. `transaction.completed` or `subscription.canceled`. */
  event_type: string;
  /** RFC 3339 time the event happened. */
  occurred_at: string;
  /**
   * The entity the event is about, as it was when the event happened —
   * a transaction, subscription, customer and so on, by `event_type`.
   */
  data: Record<string, unknown>;
  /**
   * Id of the notification that delivered this event, prefixed `ntf_`.
   * Present on a webhook body; absent from `GET /events`.
   */
  notification_id?: string;
};

/**
 * Schema for a Paddle event — an item of `GET /events`, and the body of a
 * webhook notification. `data` is kept as an open object: parse it with
 * the entity schema matching `event_type` (for example
 * `TransactionSchemaObject` for `transaction.*`). Unknown fields pass
 * through.
 *
 * @example
 * ```typescript
 * import {
 *   EventSchemaObject,
 *   TransactionSchemaObject,
 * } from '@tundraconnect/paddle/schemas';
 *
 * declare const body: unknown;
 * const event = EventSchemaObject.parse(body);
 * if (event.event_type === 'transaction.completed') {
 *   const transaction = TransactionSchemaObject.parse(event.data);
 *   console.log(transaction.id);
 * }
 * ```
 */
export const EventSchemaObject: BaseGuardian<EventSchema> = Guardian.object({
  event_id: Guardian.string().notEmpty(),
  event_type: Guardian.string().notEmpty(),
  occurred_at: Guardian.string(),
  data: Guardian.object({}).passthrough(),
  notification_id: Guardian.string().optional(),
}).passthrough().describe({
  title: 'Event',
  description: 'Something that happened in your Paddle account.',
});
