/**
 * Sell software through [Paddle Billing](https://www.paddle.com), a
 * merchant-of-record platform that charges the customer, files the tax and
 * pays you out. Covers the catalogue (products, prices, discounts),
 * customers and addresses, transactions with checkout links and invoice
 * PDFs, the subscription lifecycle (plan changes, cancel, pause, resume,
 * activate, one-time charges), refunds and credits, customer portal links,
 * the event log, and `Paddle-Signature` webhook verification. Runs on Deno,
 * Bun, Node.js and Cloudflare Workers.
 *
 * Subpaths: `./schemas` (Guardian schemas and types) and `./errors`
 * (`PaddleError` and its code registry).
 *
 * @example
 * ```ts
 * import { Paddle } from '@tundraconnect/paddle';
 *
 * const paddle = new Paddle({
 *   auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_...' },
 * });
 *
 * // 1. Create a checkout and send the buyer to it.
 * const transaction = await paddle.createTransaction({
 *   items: [{ price_id: 'pri_01', quantity: 1 }],
 * });
 * console.log(transaction.checkout?.url);
 *
 * // 2. Later: only `paid` or `completed` means the money arrived.
 * if (await paddle.isPaid(transaction.id)) {
 *   console.log('fulfil the order');
 * }
 * ```
 *
 * @module
 */

// Export main client class
export {
  type ChangePlanRequest,
  type CreateRefundRequest,
  type CustomerPortalSessionOptions,
  type DateRangeFilter,
  DEFAULT_MAX_PAGES,
  DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  type DocumentOptions,
  type FindProductsByCustomDataOptions,
  type GetTransactionOptions,
  type ListAddressesOptions,
  type ListAdjustmentsOptions,
  type ListAllOptions,
  type ListCustomersOptions,
  type ListDiscountsOptions,
  type ListEventsOptions,
  type ListOptions,
  type ListPricesOptions,
  type ListProductsOptions,
  type ListRefundsOptions,
  type ListSubscriptionsOptions,
  type ListTransactionsOptions,
  LIVE_API,
  Paddle,
  PADDLE_API_VERSION,
  type PaddleAuth,
  type PaddleEnvironment,
  type PaddleOptions,
  type PaddlePage,
  SANDBOX_API,
  type VerifyWebhookOptions,
  type WebhookHeadersLike,
} from './Paddle.ts';

// Export error handling
export * from './errors/mod.ts';

// Export the full schema barrel for advanced usage
export * from './schema/mod.ts';
