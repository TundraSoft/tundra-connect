/**
 * Run an affiliate program on [Affonso](https://affonso.io) from your
 * backend: a typed client for Affonso's REST API covering affiliates (and
 * hosted-portal sign-in links), referrals, commissions and bonuses,
 * payouts, coupons, server-side click / signup / conversion tracking with
 * refunds, program settings, and webhook signature verification. Runs on
 * Deno, Bun, Node.js and Cloudflare Workers.
 *
 * Subpaths: `./schemas` (Guardian schemas and inferred types) and `./errors`
 * (`AffonsoError` and its code registry).
 *
 * @example
 * ```ts
 * import { Affonso } from '@tundraconnect/affonso';
 *
 * const client = new Affonso({
 *   auth: { type: 'BEARER', token: 'sk_live_your_api_key' },
 * });
 *
 * // Credit a sale to whoever referred this customer; Affonso works out
 * // the commission. Retrying with the same external_event_id is safe.
 * const conversion = await client.createConversion({
 *   customer_id: 'cus_123',
 *   sale_amount: 99,
 *   sale_amount_currency: 'USD',
 *   external_event_id: 'in_2026_000145',
 * });
 * console.log(conversion.commission_amount);
 * ```
 *
 * @module
 */

// Export main client class
export {
  Affonso,
  AFFONSO_API_BASE_URL,
  type AffonsoAuth,
  type AffonsoCursorPage,
  type AffonsoOptions,
  type AffonsoPage,
  type AffonsoPageInfo,
  type AutoPageOptions,
  DEFAULT_MAX_PAGES,
  DEFAULT_PAGE_SIZE,
  DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  type GetAffiliateOptions,
  type GetCommissionOptions,
  type GetReferralOptions,
  type ListAffiliatesOptions,
  type ListCommissionsOptions,
  type ListCouponsOptions,
  type ListPayoutsOptions,
  type ListReferralsOptions,
  type PageOptions,
  type SortDirection,
  type VerifyWebhookOptions,
  type WebhookHeadersLike,
} from './Affonso.ts';

// Export error handling
export * from './errors/mod.ts';

// Export the full schema barrel for advanced usage
export * from './schema/mod.ts';
