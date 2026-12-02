/**
 * Guardian schemas behind `@tundraconnect/dodo-payments`: every request and
 * response shape the client validates, each exported as a schema object with
 * its inferred TypeScript type. Use them to validate a payload you stored or
 * received elsewhere (a webhook body, a cached response), or to type your own
 * code against the client's shapes.
 *
 * @example
 * ```ts
 * import { PaymentSchemaObject } from '@tundraconnect/dodo-payments/schemas';
 *
 * declare const body: unknown; // e.g. a stored or forwarded payload
 * const [error, value] = PaymentSchemaObject.safeParse(body);
 * if (error) console.error(error.message);
 * else console.log(value);
 * ```
 *
 * @module
 */

export {
  type AddonCartItemSchema,
  AddonCartItemSchemaObject,
  type AddonListSchema,
  AddonListSchemaObject,
  type AddonSchema,
  AddonSchemaObject,
  type CreateAddonRequestSchema,
  CreateAddonRequestSchemaObject,
  type UpdateAddonRequestSchema,
  UpdateAddonRequestSchemaObject,
} from './Addon.ts';
export {
  BillingAddressRequestSchemaObject,
  type BillingAddressSchema,
  BillingAddressSchemaObject,
  type CustomerDetailsSchema,
  CustomerDetailsSchemaObject,
  type CustomerRequestSchema,
  CustomerRequestSchemaObject,
  INTENT_STATUSES,
  type IntentStatusSchema,
  IntentStatusSchemaObject,
  SUBSCRIPTION_STATUSES,
  type SubscriptionStatusSchema,
  SubscriptionStatusSchemaObject,
} from './Common.ts';
export {
  type ChangePlanRequestSchema,
  ChangePlanRequestSchemaObject,
  type ChangePlanResponseSchema,
  ChangePlanResponseSchemaObject,
  PLAN_CHANGE_EFFECTIVE_AT,
  PLAN_CHANGE_ON_PAYMENT_FAILURE,
  type PlanChangeEffectiveAtSchema,
  type PlanChangeOnPaymentFailureSchema,
  PRORATION_BILLING_MODES,
  type ProrationBillingModeSchema,
  ProrationBillingModeSchemaObject,
} from './ChangePlan.ts';
export {
  type CreatePaymentRequestSchema,
  CreatePaymentRequestSchemaObject,
  type CreatePaymentResponseSchema,
  CreatePaymentResponseSchemaObject,
  type ProductCartItemSchema,
  ProductCartItemSchemaObject,
} from './CreatePayment.ts';
export {
  type CreateSubscriptionRequestSchema,
  CreateSubscriptionRequestSchemaObject,
  type CreateSubscriptionResponseSchema,
  CreateSubscriptionResponseSchemaObject,
} from './CreateSubscription.ts';
export { type CustomerSchema, CustomerSchemaObject } from './Customer.ts';
export {
  type CreateDiscountRequestSchema,
  CreateDiscountRequestSchemaObject,
  DISCOUNT_CUSTOMER_ELIGIBILITIES,
  DISCOUNT_TYPES,
  type DiscountCurrencyOptionRequestSchema,
  DiscountCurrencyOptionRequestSchemaObject,
  type DiscountCurrencyOptionSchema,
  DiscountCurrencyOptionSchemaObject,
  type DiscountCustomerEligibilitySchema,
  DiscountCustomerEligibilitySchemaObject,
  type DiscountCustomerListSchema,
  DiscountCustomerListSchemaObject,
  type DiscountCustomerSchema,
  DiscountCustomerSchemaObject,
  type DiscountListSchema,
  DiscountListSchemaObject,
  type DiscountSchema,
  DiscountSchemaObject,
  type DiscountTypeSchema,
  DiscountTypeSchemaObject,
  type UpdateDiscountRequestSchema,
  UpdateDiscountRequestSchemaObject,
} from './Discount.ts';
export {
  type CustomerPortalSessionSchema,
  CustomerPortalSessionSchemaObject,
} from './CustomerPortal.ts';
export {
  type ErrorResponseSchema,
  ErrorResponseSchemaObject,
} from './Error.ts';
export {
  type PaymentListItemSchema,
  PaymentListItemSchemaObject,
  type PaymentListSchema,
  PaymentListSchemaObject,
  type PaymentProductCartItemSchema,
  PaymentProductCartItemSchemaObject,
  type PaymentSchema,
  PaymentSchemaObject,
} from './Payment.ts';
export {
  DISPUTE_STAGES,
  DISPUTE_STATUSES,
  type DisputeSchema,
  DisputeSchemaObject,
  OPEN_DISPUTE_STATUSES,
} from './Dispute.ts';
export {
  type CreateProductRequestSchema,
  CreateProductRequestSchemaObject,
  type OneTimePriceSchema,
  OneTimePriceSchemaObject,
  type PriceSchema,
  PriceSchemaObject,
  type ProductListItemSchema,
  ProductListItemSchemaObject,
  type ProductListSchema,
  ProductListSchemaObject,
  type ProductMetadataSchema,
  ProductMetadataSchemaObject,
  type ProductMetadataValueSchema,
  type ProductPriceRequestSchema,
  ProductPriceRequestSchemaObject,
  type ProductSchema,
  ProductSchemaObject,
  type RecurringPriceSchema,
  RecurringPriceSchemaObject,
  TAX_CATEGORIES,
  type TaxCategorySchema,
  TaxCategorySchemaObject,
  type UpdateProductRequestSchema,
  UpdateProductRequestSchemaObject,
  type UsageBasedPriceSchema,
  UsageBasedPriceSchemaObject,
} from './Product.ts';
export {
  type CreateRefundRequestSchema,
  CreateRefundRequestSchemaObject,
  REFUND_NETWORK_REFERENCE_TYPES,
  REFUND_STATUSES,
  type RefundItemRequestSchema,
  RefundItemRequestSchemaObject,
  type RefundListItemSchema,
  RefundListItemSchemaObject,
  type RefundListSchema,
  RefundListSchemaObject,
  type RefundSchema,
  RefundSchemaObject,
  type RefundStatusSchema,
  RefundStatusSchemaObject,
} from './Refund.ts';
export {
  type SubscriptionDiscountSchema,
  SubscriptionDiscountSchemaObject,
  type SubscriptionListSchema,
  SubscriptionListSchemaObject,
  type SubscriptionSchema,
  SubscriptionSchemaObject,
  TIME_INTERVALS,
  type TimeIntervalSchema,
  TimeIntervalSchemaObject,
} from './Subscription.ts';
