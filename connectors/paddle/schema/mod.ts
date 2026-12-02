/**
 * Guardian schemas behind `@tundraconnect/paddle`: every request and
 * response shape the client validates, each exported as a schema object
 * with its TypeScript type. Use them to validate a payload you stored or
 * received elsewhere (a webhook's `data`, a cached response), or to type
 * your own code against the client's shapes.
 *
 * @example
 * ```ts
 * import { SubscriptionSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * declare const body: unknown; // e.g. a webhook event's `data`
 * const [error, value] = SubscriptionSchemaObject.safeParse(body);
 * if (error) console.error(error.message);
 * else console.log(value.status);
 * ```
 *
 * @module
 */

export {
  type AddressSchema,
  AddressSchemaObject,
  type CreateAddressRequestSchema,
  CreateAddressRequestSchemaObject,
  type UpdateAddressRequestSchema,
  UpdateAddressRequestSchemaObject,
} from './Address.ts';
export {
  ADJUSTMENT_ACTIONS,
  ADJUSTMENT_STATUSES,
  type AdjustmentActionSchema,
  type AdjustmentItemRequestSchema,
  type AdjustmentItemSchema,
  AdjustmentItemSchemaObject,
  type AdjustmentSchema,
  AdjustmentSchemaObject,
  type AdjustmentStatusSchema,
  AdjustmentStatusSchemaObject,
  type CreateAdjustmentRequestSchema,
  CreateAdjustmentRequestSchemaObject,
} from './Adjustment.ts';
export {
  type CustomDataSchema,
  CustomDataSchemaObject,
  type DocumentUrlSchema,
  DocumentUrlSchemaObject,
  DurationRequestSchemaObject,
  type DurationSchema,
  DurationSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  EntityStatusSchemaObject,
  type ErrorResponseSchema,
  ErrorResponseSchemaObject,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
  INTERVALS,
  type IntervalSchema,
  IntervalSchemaObject,
  MoneyRequestSchemaObject,
  type MoneySchema,
  MoneySchemaObject,
  type PaginationSchema,
  PaginationSchemaObject,
  type TimePeriodSchema,
  TimePeriodSchemaObject,
} from './Common.ts';
export {
  type CreateCustomerRequestSchema,
  CreateCustomerRequestSchemaObject,
  type CustomerSchema,
  CustomerSchemaObject,
  type UpdateCustomerRequestSchema,
  UpdateCustomerRequestSchemaObject,
} from './Customer.ts';
export {
  type CustomerPortalSessionSchema,
  CustomerPortalSessionSchemaObject,
} from './CustomerPortalSession.ts';
export {
  type CreateDiscountRequestSchema,
  CreateDiscountRequestSchemaObject,
  DISCOUNT_MODES,
  DISCOUNT_TYPES,
  type DiscountModeSchema,
  type DiscountSchema,
  DiscountSchemaObject,
  type DiscountTypeSchema,
  DiscountTypeSchemaObject,
  type UpdateDiscountRequestSchema,
  UpdateDiscountRequestSchemaObject,
} from './Discount.ts';
export { type EventSchema, EventSchemaObject } from './Event.ts';
export {
  type CreatePriceRequestSchema,
  CreatePriceRequestSchemaObject,
  type PriceQuantitySchema,
  PriceQuantitySchemaObject,
  type PriceSchema,
  PriceSchemaObject,
  TAX_MODES,
  type TaxModeSchema,
  type TrialPeriodSchema,
  TrialPeriodSchemaObject,
  type UnitPriceOverrideSchema,
  UnitPriceOverrideSchemaObject,
  type UpdatePriceRequestSchema,
  UpdatePriceRequestSchemaObject,
} from './Price.ts';
export {
  CATALOG_TYPES,
  type CatalogTypeSchema,
  type CreateProductRequestSchema,
  CreateProductRequestSchemaObject,
  type ProductSchema,
  ProductSchemaObject,
  TAX_CATEGORIES,
  type TaxCategorySchema,
  TaxCategorySchemaObject,
  type UpdateProductRequestSchema,
  UpdateProductRequestSchemaObject,
} from './Product.ts';
export {
  type CancelSubscriptionRequestSchema,
  CancelSubscriptionRequestSchemaObject,
  type ChargeSubscriptionRequestSchema,
  ChargeSubscriptionRequestSchemaObject,
  EFFECTIVE_FROM,
  type EffectiveFromSchema,
  ON_RESUME_BEHAVIOURS,
  type OnResumeSchema,
  type PauseSubscriptionRequestSchema,
  PauseSubscriptionRequestSchemaObject,
  PAYMENT_FAILURE_BEHAVIOURS,
  type PaymentFailureBehaviourSchema,
  PRORATION_BILLING_MODES,
  type ProrationBillingModeSchema,
  type ResumeSubscriptionRequestSchema,
  ResumeSubscriptionRequestSchemaObject,
  SCHEDULED_CHANGE_ACTIONS,
  type ScheduledChangeSchema,
  ScheduledChangeSchemaObject,
  SUBSCRIPTION_STATUSES,
  type SubscriptionItemRequestSchema,
  type SubscriptionItemSchema,
  SubscriptionItemSchemaObject,
  type SubscriptionSchema,
  SubscriptionSchemaObject,
  type SubscriptionStatusSchema,
  SubscriptionStatusSchemaObject,
  type UpdateSubscriptionRequestSchema,
  UpdateSubscriptionRequestSchemaObject,
} from './Subscription.ts';
export {
  BillingDetailsRequestSchemaObject,
  type BillingDetailsSchema,
  BillingDetailsSchemaObject,
  COLLECTION_MODES,
  type CollectionModeSchema,
  type CreateTransactionRequestSchema,
  CreateTransactionRequestSchemaObject,
  TRANSACTION_INCLUDES,
  TRANSACTION_STATUSES,
  type TransactionIncludeSchema,
  type TransactionItemRequestSchema,
  TransactionItemRequestSchemaObject,
  type TransactionItemSchema,
  TransactionItemSchemaObject,
  type TransactionPaymentSchema,
  TransactionPaymentSchemaObject,
  type TransactionSchema,
  TransactionSchemaObject,
  type TransactionStatusSchema,
  TransactionStatusSchemaObject,
  type TransactionTotalsSchema,
  TransactionTotalsSchemaObject,
  type UpdateTransactionRequestSchema,
  UpdateTransactionRequestSchemaObject,
} from './Transaction.ts';
