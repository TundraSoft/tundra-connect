import { type BaseGuardian, Guardian } from '@guardian';

/** Type definition for {@link CustomerPortalSessionSchemaObject}. */
export type CustomerPortalSessionSchema = {
  /** Paddle id, prefixed `cpls_`. */
  id: string;
  customer_id: string;
  urls: {
    general: {
      /** The portal's home page for this customer. */
      overview: string;
    };
    /**
     * Deep links for each subscription named in the request; empty when
     * none were.
     */
    subscriptions: {
      id: string;
      cancel_subscription: string;
      update_subscription_payment_method: string;
      view_subscription?: string;
    }[];
  };
  created_at: string;
};

/**
 * Schema for a customer portal session. Every URL is an authenticated
 * link: anyone holding it is signed in as the customer, so send it only to
 * that customer and never log it.
 *
 * @example
 * ```typescript
 * import { CustomerPortalSessionSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, session] = CustomerPortalSessionSchemaObject.safeParse({
 *   id: 'cpls_01',
 *   customer_id: 'ctm_01',
 *   urls: {
 *     general: { overview: 'https://customer-portal.paddle.com/...' },
 *     subscriptions: [],
 *   },
 *   created_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const CustomerPortalSessionSchemaObject: BaseGuardian<
  CustomerPortalSessionSchema
> = Guardian.object({
  id: Guardian.string().notEmpty(),
  customer_id: Guardian.string(),
  urls: Guardian.object({
    general: Guardian.object({
      overview: Guardian.string().notEmpty(),
    }).passthrough(),
    subscriptions: Guardian.array(
      Guardian.object({
        id: Guardian.string(),
        cancel_subscription: Guardian.string(),
        update_subscription_payment_method: Guardian.string(),
        view_subscription: Guardian.string().optional(),
      }).passthrough(),
    ),
  }).passthrough(),
  created_at: Guardian.string(),
}).passthrough().describe({
  title: 'Customer portal session',
  description: 'Authenticated links into the Paddle customer portal.',
});
