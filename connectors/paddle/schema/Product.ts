import { type BaseGuardian, Guardian } from '@guardian';
import {
  type CustomDataSchema,
  CustomDataSchemaObject,
  ENTITY_STATUSES,
  type EntityStatusSchema,
  type ImportMetaSchema,
  ImportMetaSchemaObject,
} from './Common.ts';

/**
 * Tax categories Paddle accepts on a product. Paddle is the merchant of
 * record and taxes the sale by this category. Categories other than
 * `standard` and `saas` may need approval on your account first.
 */
export const TAX_CATEGORIES = [
  'digital-goods',
  'ebooks',
  'implementation-services',
  'professional-services',
  'saas',
  'software-programming-services',
  'standard',
  'training-services',
  'website-hosting',
] as const;

/** Type definition for {@link TaxCategorySchemaObject}. */
export type TaxCategorySchema = typeof TAX_CATEGORIES[number];

/**
 * Schema for a product tax category.
 *
 * @example
 * ```typescript
 * import { TaxCategorySchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, category] = TaxCategorySchemaObject.safeParse('saas');
 * ```
 */
export const TaxCategorySchemaObject: BaseGuardian<TaxCategorySchema> = Guardian
  .enum(TAX_CATEGORIES).describe({
    title: 'Tax category',
    description: 'Tax category Paddle taxes the product by.',
  });

/**
 * Catalog types: `standard` items appear in the catalog; `custom` items
 * are made for one transaction and stay out of it.
 */
export const CATALOG_TYPES = ['standard', 'custom'] as const;

/** Type definition for a product's or price's `type`. */
export type CatalogTypeSchema = typeof CATALOG_TYPES[number];

/** Type definition for {@link ProductSchemaObject}. */
export type ProductSchema = {
  /** Paddle id, prefixed `pro_`. */
  id: string;
  name: string;
  /**
   * Tax category, one of {@link TAX_CATEGORIES}. Typed as a string here so
   * a category Paddle adds later does not break reading the product.
   */
  tax_category: string;
  description?: string | null;
  type?: CatalogTypeSchema;
  image_url?: string | null;
  custom_data?: CustomDataSchema | null;
  status: EntityStatusSchema;
  import_meta?: ImportMetaSchema | null;
  created_at: string;
  updated_at: string;
};

/**
 * Schema for a Paddle product. Unknown fields pass through.
 *
 * @example
 * ```typescript
 * import { ProductSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, product] = ProductSchemaObject.safeParse({
 *   id: 'pro_01',
 *   name: 'Pro plan',
 *   tax_category: 'saas',
 *   status: 'active',
 *   created_at: '2026-01-01T00:00:00Z',
 *   updated_at: '2026-01-01T00:00:00Z',
 * });
 * ```
 */
export const ProductSchemaObject: BaseGuardian<ProductSchema> = Guardian.object(
  {
    id: Guardian.string().notEmpty(),
    name: Guardian.string(),
    tax_category: Guardian.string(),
    description: Guardian.string().nullable().optional(),
    type: Guardian.enum(CATALOG_TYPES).optional(),
    image_url: Guardian.string().nullable().optional(),
    custom_data: CustomDataSchemaObject.nullable().optional(),
    status: Guardian.enum(ENTITY_STATUSES),
    import_meta: ImportMetaSchemaObject.nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  },
).passthrough().describe({
  title: 'Product',
  description: 'A Paddle product: the item you sell, priced by its prices.',
});

/** Type definition for {@link CreateProductRequestSchemaObject}. */
export type CreateProductRequestSchema = {
  name: string;
  tax_category: TaxCategorySchema;
  description?: string | null;
  type?: CatalogTypeSchema;
  /** HTTPS URL of a square image shown at checkout. */
  image_url?: string | null;
  custom_data?: CustomDataSchema | null;
};

/**
 * Schema for `POST /products`. Unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { CreateProductRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * CreateProductRequestSchemaObject.parse({
 *   name: 'Pro plan',
 *   tax_category: 'saas',
 * });
 * ```
 */
export const CreateProductRequestSchemaObject: BaseGuardian<
  CreateProductRequestSchema
> = Guardian.object({
  name: Guardian.string().notEmpty('`name` is required').maxLength(200),
  tax_category: Guardian.enum(TAX_CATEGORIES),
  description: Guardian.string().maxLength(2048).nullable().optional(),
  type: Guardian.enum(CATALOG_TYPES).optional(),
  image_url: Guardian.string().nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
}).strict().describe({
  title: 'Create product request',
  description: 'Body of `POST /products`.',
});

/** Type definition for {@link UpdateProductRequestSchemaObject}. */
export type UpdateProductRequestSchema = {
  name?: string;
  tax_category?: TaxCategorySchema;
  description?: string | null;
  type?: CatalogTypeSchema;
  image_url?: string | null;
  custom_data?: CustomDataSchema | null;
  /** `archived` hides the product; `active` restores it. */
  status?: EntityStatusSchema;
};

/**
 * Schema for `PATCH /products/{product_id}`. Send only the fields to
 * change; unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { UpdateProductRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * UpdateProductRequestSchemaObject.parse({ status: 'archived' });
 * ```
 */
export const UpdateProductRequestSchemaObject: BaseGuardian<
  UpdateProductRequestSchema
> = Guardian.object({
  name: Guardian.string().notEmpty().maxLength(200).optional(),
  tax_category: Guardian.enum(TAX_CATEGORIES).optional(),
  description: Guardian.string().maxLength(2048).nullable().optional(),
  type: Guardian.enum(CATALOG_TYPES).optional(),
  image_url: Guardian.string().nullable().optional(),
  custom_data: CustomDataSchemaObject.nullable().optional(),
  status: Guardian.enum(ENTITY_STATUSES).optional(),
}).strict().describe({
  title: 'Update product request',
  description: 'Body of `PATCH /products/{product_id}`.',
});
