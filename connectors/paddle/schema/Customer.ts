import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
} from './Common.ts';

/** Type definition for {@link CustomerSchemaObject}. */
export type CustomerSchema = {
  /** Paddle id, prefixed `ctm_`. */
  id: string;
  name?: string | null;
  email: string;
  /** Whether the customer agreed to marketing email. Paddle sets this. */
  marketing_consent?: boolean;
  status: EntityStatusSchema;
  custom_data?: CustomDataSchema | null;
  /** IETF BCP 47 locale; Paddle defaults it to `en`. */
  locale?: string;
  import_meta?: ImportMetaSchema | null;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for a Paddle customer. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { CustomerSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, customer] = CustomerSchemaObject.safeParse({
 *   id: 'ctm_01',
 *   email: 'ada@example.com',
 *   status: 'active',
 *   created_at: '2026-01-01T00:00:00Z',
 *   updated_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const CustomerSchemaObject: BaseGuardian<CustomerSchema> = Guardian
  .object({
    id: Guardian.string().notEmpty(),
    name: Guardian.string().nullable().optional(),
    email: Guardian.string(),
    marketing_consent: Guardian.boolean().strict().optional(),
    status: Guardian.enum(ENTITY_STATUSES),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    locale: Guardian.string().optional(),
    import_meta: ImportMetaSchemaObject.nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  }).passthrough().describe({
    title: 'Customer',
    description: 'A person or company that buys from you.',
  });

/** Type definition for {@link CreateCustomerRequestSchemaObject}. */
export type CreateCustomerRequestSchema = {
  /** Must be unique among your customers: Paddle answers a duplicate with 409. */
  email: string;
  name?: string | null;
  custom_data?: CustomDataSchema | null;
  locale?: string;
};

/**
 * Schema for `POST /customers`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreateCustomerRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateCustomerRequestSchemaObject.parse({
 *   email: 'ada@example.com',
 *   name: 'Ada Lovelace',
 * });
 * ```
 */
export const CreateCustomerRequestSchemaObject: BaseGuardian<
  CreateCustomerRequestSchema
> = Guardian.object({
  email: Guardian.string().email(),
  name: Guardian.string().maxLength(1024).nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  locale: Guardian.string().notEmpty().optional(),
}).strict().describe({
  title: 'Create customer request',
  description: 'Body of `POST /customers`.',
});

/** Type definition for {@link UpdateCustomerRequestSchemaObject}. */
export type UpdateCustomerRequestSchema =
  & Partial<CreateCustomerRequestSchema>
  & {
    status?: EntityStatusSchema;
  };

/**
 * Schema for `PATCH /customers/{customer_id}`. Unknown fields are
 * rejected.
 *
 * @example
 * ```typescript
 * import { UpdateCustomerRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateCustomerRequestSchemaObject.parse({ name: 'Ada King' });
 * ```
 */
export const UpdateCustomerRequestSchemaObject: BaseGuardian<
  UpdateCustomerRequestSchema
> = Guardian.object({
  email: Guardian.string().email().optional(),
  name: Guardian.string().maxLength(1024).nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  locale: Guardian.string().notEmpty().optional(),
  status: Guardian.enum(ENTITY_STATUSES).optional(),
}).strict().describe({
  title: 'Update customer request',
  description: 'Body of `PATCH /customers/{customer_id}`.',
});
