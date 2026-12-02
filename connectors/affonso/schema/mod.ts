/**
 * Guardian schemas and their types for `@tundraconnect/affonso` — the
 * request bodies the client validates before sending, and the response
 * shapes it validates on the way back. Use them to validate your own
 * fixtures or to type values you pass around.
 *
 * @example
 * ```ts
 * import { CreateAffiliateRequestSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error] = CreateAffiliateRequestSchemaObject.safeParse({
 *   name: 'Jane Smith',
 *   email: 'not-an-email',
 * });
 * console.log(error?.message);
 * ```
 *
 * @module
 */

export {
  type ErrorResponseSchema,
  ErrorResponseSchemaObject,
  type MetadataSchema,
  MetadataSchemaObject,
  type PaginationSchema,
  PaginationSchemaObject,
} from './Common.ts';
export {
  AFFILIATE_EXPANDS,
  AFFILIATE_STATUSES,
  type AffiliateExpand,
  type AffiliatePayoutMethodSchema,
  AffiliatePayoutMethodSchemaObject,
  type AffiliatePromoCodeSchema,
  AffiliatePromoCodeSchemaObject,
  type AffiliateSchema,
  AffiliateSchemaObject,
  type AffiliateStatusSchema,
  AffiliateStatusSchemaObject,
  type CreateAffiliateRequestSchema,
  CreateAffiliateRequestSchemaObject,
  type InvoiceDetailsSchema,
  InvoiceDetailsSchemaObject,
  type InvoiceDetailsUpdateSchema,
  InvoiceDetailsUpdateSchemaObject,
  PARTNERSHIP_STATUSES,
  type PartnershipStatusSchema,
  PAYOUT_METHODS,
  type PayoutDetailsSchema,
  PayoutDetailsSchemaObject,
  type PayoutMethodSchema,
  type PortalTokenSchema,
  PortalTokenSchemaObject,
  type UpdateAffiliateRequestSchema,
  UpdateAffiliateRequestSchemaObject,
} from './Affiliate.ts';
export {
  type CreateReferralRequestSchema,
  CreateReferralRequestSchemaObject,
  REFERRAL_STATUSES,
  type ReferralSchema,
  ReferralSchemaObject,
  type ReferralStatsSchema,
  ReferralStatsSchemaObject,
  type ReferralStatusSchema,
  ReferralStatusSchemaObject,
  type UpdateReferralRequestSchema,
  UpdateReferralRequestSchemaObject,
} from './Referral.ts';
export {
  type BonusSchema,
  BonusSchemaObject,
  COMMISSION_EXPANDS,
  COMMISSION_REPORTED_STATUSES,
  COMMISSION_STATUSES,
  type CommissionExpand,
  type CommissionReportedStatusSchema,
  type CommissionSchema,
  CommissionSchemaObject,
  type CommissionStatusSchema,
  CommissionStatusSchemaObject,
  type CreateBonusRequestSchema,
  CreateBonusRequestSchemaObject,
  type CreateCommissionRequestSchema,
  CreateCommissionRequestSchemaObject,
  SALES_STATUSES,
  type SalesStatusSchema,
  SalesStatusSchemaObject,
  type UpdateCommissionRequestSchema,
  UpdateCommissionRequestSchemaObject,
} from './Commission.ts';
export {
  PAYOUT_STATUSES,
  type PayoutSchema,
  PayoutSchemaObject,
  type PayoutStatusSchema,
  PayoutStatusSchemaObject,
  type PayoutTransactionSchema,
  PayoutTransactionSchemaObject,
  type UpdatePayoutRequestSchema,
  UpdatePayoutRequestSchemaObject,
} from './Payout.ts';
export {
  COUPON_DISCOUNT_TYPES,
  COUPON_DURATIONS,
  type CouponDiscountTypeSchema,
  type CouponDurationSchema,
  type CouponProviderRecordSchema,
  CouponProviderRecordSchemaObject,
  type CouponSchema,
  CouponSchemaObject,
  type CreateCouponRequestSchema,
  CreateCouponRequestSchemaObject,
} from './Coupon.ts';
export {
  type ClickSchema,
  ClickSchemaObject,
  CONVERSION_INTERVALS,
  type ConversionIntervalSchema,
  type ConversionSchema,
  ConversionSchemaObject,
  type CreateConversionRequestSchema,
  CreateConversionRequestSchemaObject,
  type RecordSignupRequestSchema,
  RecordSignupRequestSchemaObject,
  type RefundConversionRequestSchema,
  RefundConversionRequestSchemaObject,
  type TrackClickRequestSchema,
  TrackClickRequestSchemaObject,
} from './Tracking.ts';
export { type ProgramSchema, ProgramSchemaObject } from './Program.ts';
export {
  WEBHOOK_EVENT_TYPES,
  type WebhookEventSchema,
  WebhookEventSchemaObject,
  type WebhookEventType,
} from './Webhook.ts';
