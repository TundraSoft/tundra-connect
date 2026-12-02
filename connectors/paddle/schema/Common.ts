import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Type definition for {@link MoneySchemaObject}.
 *
 * Paddle sends every amount as a STRING of the currency's smallest unit:
 * `"1999"` is $19.99, `"1000"` is ¥1000. Never parse it as a decimal of the
 * major unit.
 */
export type MoneySchema = {
  /** Amount in the currency's smallest unit, as a string of digits. */
  amount: string;
  /** ISO 4217 currency code, e.g. `USD`. */
  currency_code: string;
};

/**
 * Schema for a Paddle money value, `{ amount, currency_code }`.
 *
 * @example
 * ```typescript
 * import { MoneySchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, price] = MoneySchemaObject.safeParse({
 *   amount: '1999',
 *   currency_code: 'USD',
 * });
 * ```
 */
export const MoneySchemaObject: BaseGuardian<MoneySchema> = Guardian.object({
  amount: Guardian.string().pattern(
    /^-?\d+$/,
    '`amount` must be a whole number of the smallest currency unit, as a string',
  ),
  currency_code: Guardian.string().pattern(
    /^[A-Z]{3}$/,
    '`currency_code` must be a three-letter ISO 4217 code',
  ),
}).passthrough().describe({
  title: 'Money',
  description:
    "An amount in the currency's smallest unit (as a string) and its ISO 4217 code.",
});

/**
 * Schema for a money value in a REQUEST — the same shape as
 * {@link MoneySchemaObject}, but unknown fields are rejected.
 *
 * @example
 * ```typescript
 * import { MoneyRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * MoneyRequestSchemaObject.parse({ amount: '500', currency_code: 'EUR' });
 * ```
 */
export const MoneyRequestSchemaObject: BaseGuardian<MoneySchema> = Guardian
  .object({
    amount: Guardian.string().pattern(
      /^\d+$/,
      '`amount` must be a non-negative whole number of the smallest currency unit, as a string',
    ),
    currency_code: Guardian.string().pattern(
      /^[A-Z]{3}$/,
      '`currency_code` must be a three-letter ISO 4217 code',
    ),
  }).strict().describe({
    title: 'Money request',
    description: 'A money value sent on a create or update call.',
  });

/** Units Paddle measures billing cycles, trials and payment terms in. */
export const INTERVALS = ['day', 'week', 'month', 'year'] as const;

/** Type definition for {@link IntervalSchemaObject}. */
export type IntervalSchema = typeof INTERVALS[number];

/**
 * Schema for a duration unit: `day`, `week`, `month` or `year`.
 *
 * @example
 * ```typescript
 * import { IntervalSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, interval] = IntervalSchemaObject.safeParse('month');
 * ```
 */
export const IntervalSchemaObject: BaseGuardian<IntervalSchema> = Guardian
  .enum(INTERVALS).describe({
    title: 'Interval',
    description: 'Duration unit for billing cycles, trials and payment terms.',
  });

/** Type definition for {@link DurationSchemaObject}. */
export type DurationSchema = {
  /** Unit of the duration. */
  interval: IntervalSchema;
  /** How many `interval`s, e.g. `1` month or `3` months. */
  frequency: number;
};

/**
 * Schema for a duration such as a billing cycle, `{ interval, frequency }`.
 *
 * @example
 * ```typescript
 * import { DurationSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, cycle] = DurationSchemaObject.safeParse({
 *   interval: 'month',
 *   frequency: 1,
 * });
 * ```
 */
export const DurationSchemaObject: BaseGuardian<DurationSchema> = Guardian
  .object({
    interval: Guardian.enum(INTERVALS),
    frequency: Guardian.number().strict().integer().min(1),
  }).passthrough().describe({
    title: 'Duration',
    description: 'A billing cycle, trial or payment term length.',
  });

/**
 * Schema for a duration in a REQUEST — the same shape as
 * {@link DurationSchemaObject}, with unknown fields rejected.
 *
 * @example
 * ```typescript
 * import { DurationRequestSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * DurationRequestSchemaObject.parse({ interval: 'year', frequency: 1 });
 * ```
 */
export const DurationRequestSchemaObject: BaseGuardian<DurationSchema> =
  Guardian.object({
    interval: Guardian.enum(INTERVALS),
    frequency: Guardian.number().strict().integer().min(1),
  }).strict().describe({
    title: 'Duration request',
    description: 'A billing cycle or trial length sent on a create call.',
  });

/** Type definition for {@link TimePeriodSchemaObject}. */
export type TimePeriodSchema = {
  /** RFC 3339 start of the period. */
  starts_at: string;
  /** RFC 3339 end of the period. */
  ends_at: string;
};

/**
 * Schema for a time period, `{ starts_at, ends_at }` (RFC 3339 strings).
 *
 * @example
 * ```typescript
 * import { TimePeriodSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, period] = TimePeriodSchemaObject.safeParse({
 *   starts_at: '2026-01-01T00:00:00Z',
 *   ends_at: '2026-02-01T00:00:00Z',
 * });
 * ```
 */
export const TimePeriodSchemaObject: BaseGuardian<TimePeriodSchema> = Guardian
  .object({
    starts_at: Guardian.string(),
    ends_at: Guardian.string(),
  }).passthrough().describe({
    title: 'Time period',
    description: 'A billing period or similar window, in RFC 3339.',
  });

/**
 * Type definition for {@link CustomDataSchemaObject}: your own key-value
 * data, stored on an entity and returned unchanged. Paddle accepts any
 * JSON object here.
 */
export type CustomDataSchema = Record<string, unknown>;

/**
 * Schema for `custom_data`: any JSON object, nested values and nulls
 * included.
 *
 * @example
 * ```typescript
 * import { CustomDataSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, data] = CustomDataSchemaObject.safeParse({
 *   account_id: 'acc_42',
 *   seats: 5,
 * });
 * ```
 */
export const CustomDataSchemaObject: BaseGuardian<CustomDataSchema> = Guardian
  .object({}).passthrough().describe({
    title: 'Custom data',
    description: 'Your own JSON object, stored on the entity.',
  });

/** Lifecycle states shared by catalog entities and customers. */
export const ENTITY_STATUSES = ['active', 'archived'] as const;

/** Type definition for {@link EntityStatusSchemaObject}. */
export type EntityStatusSchema = typeof ENTITY_STATUSES[number];

/**
 * Schema for the `active` / `archived` status Paddle uses on products,
 * prices, discounts, customers and addresses. Paddle never deletes these —
 * it archives them.
 *
 * @example
 * ```typescript
 * import { EntityStatusSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, status] = EntityStatusSchemaObject.safeParse('archived');
 * ```
 */
export const EntityStatusSchemaObject: BaseGuardian<EntityStatusSchema> =
  Guardian.enum(ENTITY_STATUSES).describe({
    title: 'Entity status',
    description: 'Whether the entity is active or archived.',
  });

/** Type definition for {@link ImportMetaSchemaObject}. */
export type ImportMetaSchema = {
  /** Id of the entity in the platform it was imported from. */
  external_id?: string | null;
  /** Name of the platform it was imported from. */
  imported_from: string;
};

/**
 * Schema for `import_meta`, set on entities imported from another platform.
 *
 * @example
 * ```typescript
 * import { ImportMetaSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * ImportMetaSchemaObject.parse({ imported_from: 'paddle_classic' });
 * ```
 */
export const ImportMetaSchemaObject: BaseGuardian<ImportMetaSchema> = Guardian
  .object({
    external_id: Guardian.string().nullable().optional(),
    imported_from: Guardian.string(),
  }).passthrough().describe({
    title: 'Import metadata',
    description: 'Where an imported entity came from.',
  });

/** Type definition for {@link PaginationSchemaObject}. */
export type PaginationSchema = {
  /** Page size used for this page. */
  per_page: number;
  /**
   * URL of the next page, with the original filters plus `after`. Paddle
   * returns it even on the last page; check `has_more`.
   */
  next: string;
  /** Whether another page exists. */
  has_more: boolean;
  /**
   * Approximate number of matches: exact up to 100,000, `100001` beyond
   * that, `-1` when counting was skipped.
   */
  estimated_total: number;
};

/**
 * Schema for `meta.pagination` on a list response.
 *
 * @example
 * ```typescript
 * import { PaginationSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * PaginationSchemaObject.parse({
 *   per_page: 50,
 *   next: 'https://api.paddle.com/products?after=pro_1',
 *   has_more: false,
 *   estimated_total: 1,
 * });
 * ```
 */
export const PaginationSchemaObject: BaseGuardian<PaginationSchema> = Guardian
  .object({
    per_page: Guardian.number().strict(),
    next: Guardian.string(),
    has_more: Guardian.boolean().strict(),
    estimated_total: Guardian.number().strict(),
  }).passthrough().describe({
    title: 'Pagination',
    description: 'Cursor pagination details on a list response.',
  });

/** Type definition for {@link DocumentUrlSchemaObject}. */
export type DocumentUrlSchema = {
  /** Temporary URL of the PDF. Paddle expires it after an hour. */
  url: string;
};

/**
 * Schema for the `{ url }` Paddle returns for an invoice or credit note
 * PDF.
 *
 * @example
 * ```typescript
 * import { DocumentUrlSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * DocumentUrlSchemaObject.parse({ url: 'https://invoice.paddle.com/x.pdf' });
 * ```
 */
export const DocumentUrlSchemaObject: BaseGuardian<DocumentUrlSchema> = Guardian
  .object({
    url: Guardian.string().notEmpty(),
  }).passthrough().describe({
    title: 'Document URL',
    description: 'A temporary link to an invoice or credit-note PDF.',
  });

/** Type definition for {@link ErrorResponseSchemaObject}. */
export type ErrorResponseSchema = {
  error: {
    /** `request_error` (a 4xx) or `api_error` (a Paddle-side problem). */
    type: string;
    /** Paddle's error code, e.g. `not_found` or `invalid_field`. */
    code: string;
    /** Human-readable description. */
    detail: string;
    /** Link to the code's documentation. */
    documentation_url?: string;
    /** Per-field validation failures, on a 400 `invalid_field`. */
    errors?: { field: string; message: string }[];
  };
  meta?: { request_id?: string };
};

/**
 * Schema for Paddle's error envelope,
 * `{ error: { type, code, detail, documentation_url, errors? }, meta }`.
 *
 * Used only to READ a rejection: the client parses a failure body with it
 * to recover Paddle's own code, and falls back to the HTTP status when the
 * body is not this shape (a gateway page, say).
 *
 * @example
 * ```typescript
 * import { ErrorResponseSchemaObject } from '@tundraconnect/paddle/schemas';
 *
 * const [error, body] = ErrorResponseSchemaObject.safeParse({
 *   error: {
 *     type: 'request_error',
 *     code: 'not_found',
 *     detail: 'Entity pro_1 not found',
 *   },
 *   meta: { request_id: 'req_1' },
 * });
 * ```
 */
export const ErrorResponseSchemaObject: BaseGuardian<ErrorResponseSchema> =
  Guardian.object({
    error: Guardian.object({
      type: Guardian.string(),
      code: Guardian.string(),
      detail: Guardian.string(),
      documentation_url: Guardian.string().optional(),
      errors: Guardian.array(
        Guardian.object({
          field: Guardian.string(),
          message: Guardian.string(),
        }).passthrough(),
      ).optional(),
    }).passthrough(),
    meta: Guardian.object({
      request_id: Guardian.string().optional(),
    }).passthrough().optional(),
  }).passthrough().describe({
    title: 'Paddle error response',
    description: 'The `{ error, meta }` envelope Paddle returns on a failure.',
  });
