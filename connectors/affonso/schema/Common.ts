import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Type definition for {@link MetadataSchemaObject} — free-form JSON a
 * caller stores on an affiliate, referral or conversion.
 */
export type MetadataSchema = Record<string, unknown>;

/**
 * Schema for a custom key-value `metadata` object. Any JSON-serializable
 * value is allowed under any key; Affonso stores it verbatim.
 *
 * @example
 * ```typescript
 * import { MetadataSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, metadata] = MetadataSchemaObject.safeParse({ plan: 'pro' });
 * ```
 */
export const MetadataSchemaObject: BaseGuardian<MetadataSchema> = Guardian
  .object({}).passthrough().describe({
    title: 'Metadata',
    description: 'Custom key-value data, stored verbatim.',
  });

/**
 * Type definition for {@link PaginationSchemaObject} — the `pagination`
 * block of a page-numbered list, exactly as Affonso sends it.
 *
 * Affonso is not consistent about its spelling: affiliates, payouts and
 * coupons document `totalPages` / `hasNextPage` / `hasPrevPage`, while
 * commissions document `total_pages` / `has_next_page` / `has_prev_page`.
 * Both are accepted here; the client normalizes them into
 * `AffonsoPageInfo`, so callers never see the difference.
 */
export type PaginationSchema = {
  /** Current page, from 1. */
  page: number;
  /** Results per page. */
  limit: number;
  /** Total results matching the filters. */
  total: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
  total_pages?: number;
  has_next_page?: boolean;
  has_prev_page?: boolean;
};

/**
 * Schema for the `pagination` block of a page-numbered list response.
 *
 * @example
 * ```typescript
 * import { PaginationSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, pagination] = PaginationSchemaObject.safeParse({
 *   page: 1,
 *   limit: 50,
 *   total: 100,
 *   totalPages: 2,
 *   hasNextPage: true,
 *   hasPrevPage: false,
 * });
 * ```
 */
export const PaginationSchemaObject: BaseGuardian<PaginationSchema> = Guardian
  .object({
    page: Guardian.number().strict().integer(),
    limit: Guardian.number().strict().integer(),
    total: Guardian.number().strict().integer(),
    totalPages: Guardian.number().strict().integer().optional(),
    hasNextPage: Guardian.boolean().strict().optional(),
    hasPrevPage: Guardian.boolean().strict().optional(),
    total_pages: Guardian.number().strict().integer().optional(),
    has_next_page: Guardian.boolean().strict().optional(),
    has_prev_page: Guardian.boolean().strict().optional(),
  }).passthrough().describe({
    title: 'Pagination',
    description:
      'Page-numbered list metadata, in either camelCase or snake_case spelling.',
  });

/** Type definition for {@link ErrorResponseSchemaObject}. */
export type ErrorResponseSchema = {
  success: false;
  error: {
    /** Affonso's own code, e.g. `VALIDATION_ERROR`, `INVALID_API_KEY`. */
    code: string;
    /** Human-readable description. */
    message: string;
    /** Seconds to wait, sent on a `RATE_LIMIT_EXCEEDED` 429. */
    retryAfter?: number;
    /** Per-field validation messages, sent on some `VALIDATION_ERROR`s. */
    issues?: Record<string, unknown>;
  };
};

/**
 * Schema for Affonso's error envelope,
 * `{ success: false, error: { code, message } }`.
 *
 * Used only to READ a rejection — the client parses a failure body with
 * this to recover the vendor's own code, falling back to HTTP-status
 * classification when the body isn't this shape (a gateway 502 serving
 * HTML, say). It never validates a success.
 *
 * @example
 * ```typescript
 * import { ErrorResponseSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, body] = ErrorResponseSchemaObject.safeParse({
 *   success: false,
 *   error: { code: 'VALIDATION_ERROR', message: 'Invalid email format' },
 * });
 * ```
 */
export const ErrorResponseSchemaObject: BaseGuardian<ErrorResponseSchema> =
  Guardian.object({
    success: Guardian.literal(false),
    error: Guardian.object({
      code: Guardian.string(),
      message: Guardian.string(),
      retryAfter: Guardian.number().strict().optional(),
      issues: Guardian.object({}).passthrough().optional(),
    }).passthrough(),
  }).passthrough().describe({
    title: 'Affonso error response',
    description: 'The `{ success: false, error: { code, message } }` envelope.',
  });

/**
 * Three-letter currency code, as Affonso takes it on requests
 * (`sale_amount_currency`, `commission_currency`, `currency`).
 *
 * @internal Reused by the request schemas; not part of the public barrel.
 */
export const CURRENCY_PATTERN: RegExp = /^[A-Z]{3}$/;
