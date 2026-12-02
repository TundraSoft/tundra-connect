import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
} from './Common.ts';

/** Type definition for {@link AddressSchemaObject}. */
export type AddressSchema = {
  /** Paddle id, prefixed `add_`. */
  id: string;
  customer_id?: string;
  /** Your own label for the address, e.g. `Head office`. */
  description?: string | null;
  first_line?: string | null;
  second_line?: string | null;
  city?: string | null;
  postal_code?: string | null;
  region?: string | null;
  /** ISO 3166-1 alpha-2 country code; the only field Paddle requires. */
  country_code: string;
  custom_data?: CustomDataSchema | null;
  status: EntityStatusSchema;
  import_meta?: ImportMetaSchema | null;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for a customer address. Paddle is the merchant of record and
 * taxes by it, which is why `country_code` is always present. Unknown
 * fields pass through.
 *
 * @example
 * ```typescript
 * import { AddressSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, address] = AddressSchemaObject.safeParse({
 *   id: 'add_01',
 *   country_code: 'DE',
 *   postal_code: '10115',
 *   status: 'active',
 *   created_at: '2026-01-01T00:00:00Z',
 *   updated_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const AddressSchemaObject: BaseGuardian<AddressSchema> = Guardian.object(
  {
    id: Guardian.string().notEmpty(),
    customer_id: Guardian.string().optional(),
    description: Guardian.string().nullable().optional(),
    first_line: Guardian.string().nullable().optional(),
    second_line: Guardian.string().nullable().optional(),
    city: Guardian.string().nullable().optional(),
    postal_code: Guardian.string().nullable().optional(),
    region: Guardian.string().nullable().optional(),
    country_code: Guardian.string(),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    status: Guardian.enum(ENTITY_STATUSES),
    import_meta: ImportMetaSchemaObject.nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  },
).passthrough().describe({
  title: 'Address',
  description: 'A customer address, used for tax.',
});

/** Type definition for {@link CreateAddressRequestSchemaObject}. */
export type CreateAddressRequestSchema = {
  country_code: string;
  description?: string | null;
  first_line?: string | null;
  second_line?: string | null;
  city?: string | null;
  /** Required by Paddle for some countries (US, CA). */
  postal_code?: string | null;
  region?: string | null;
  custom_data?: CustomDataSchema | null;
};

const ADDRESS_FIELDS = {
  description: Guardian.string().maxLength(1024).nullable().optional(),
  first_line: Guardian.string().maxLength(1024).nullable().optional(),
  second_line: Guardian.string().maxLength(1024).nullable().optional(),
  city: Guardian.string().maxLength(200).nullable().optional(),
  postal_code: Guardian.string().maxLength(200).nullable().optional(),
  region: Guardian.string().maxLength(200).nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
};

const COUNTRY = Guardian.string().pattern(
  /^[A-Z]{2}$/,
  '`country_code` must be ISO 3166-1 alpha-2, e.g. `US`',
);

/**
 * Schema for `POST /customers/{customer_id}/addresses`. Unknown fields are
 * rejected.
 *
 * @example
 * ```typescript
 * import { CreateAddressRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateAddressRequestSchemaObject.parse({
 *   country_code: 'US',
 *   postal_code: '10021',
 * });
 * ```
 */
export const CreateAddressRequestSchemaObject: BaseGuardian<
  CreateAddressRequestSchema
> = Guardian.object({
  country_code: COUNTRY,
  ...ADDRESS_FIELDS,
}).strict().describe({
  title: 'Create address request',
  description: 'Body of `POST /customers/{customer_id}/addresses`.',
});

/** Type definition for {@link UpdateAddressRequestSchemaObject}. */
export type UpdateAddressRequestSchema =
  & Partial<CreateAddressRequestSchema>
  & {
    status?: EntityStatusSchema;
  };

/**
 * Schema for `PATCH /customers/{customer_id}/addresses/{address_id}`.
 * Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdateAddressRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateAddressRequestSchemaObject.parse({ city: 'Berlin' });
 * ```
 */
export const UpdateAddressRequestSchemaObject: BaseGuardian<
  UpdateAddressRequestSchema
> = Guardian.object({
  country_code: COUNTRY.optional(),
  ...ADDRESS_FIELDS,
  status: Guardian.enum(ENTITY_STATUSES).optional(),
}).strict().describe({
  title: 'Update address request',
  description:
    'Body of `PATCH /customers/{customer_id}/addresses/{address_id}`.',
});
