import { type BaseGuardian, Guardian } from '@guardian';

/**
 * Type definition for {@link ProgramSchemaObject} — the affiliate program
 * the API key belongs to, with the plan's feature limits.
 */
export type ProgramSchema = {
  id: string;
  name: string;
  slug: string | null;
  tagline: string | null;
  description: string | null;
  /**
   * Deprecated by Affonso in favour of Promotion URLs; kept for
   * compatibility.
   */
  website_url: string;
  /** `public`, `private` or `invite`. */
  access_mode: string;
  /** e.g. `active`, `inactive`. */
  status: string;
  affiliate_links_enabled: boolean;
  logo_url: string | null;
  /** `hidden`, `name`, `email` or `name_and_email`. */
  customer_information_visibility: string;
  /** The query parameter affiliate links use, e.g. `ref`. */
  default_referral_parameter: string;
  created_at: string;
  updated_at: string;
  plan: {
    /** `launch`, `growth`, `elite`, `enterprise`, or `null` with no plan. */
    tier: string | null;
    postbacks: boolean;
    /** `null` means unlimited. */
    groups_limit: number | null;
  };
};

/**
 * Schema for `GET /program`.
 *
 * @example
 * ```typescript
 * import { ProgramSchemaObject } from '@tundraconnect/affonso/schemas';
 *
 * const [error, program] = ProgramSchemaObject.safeParse({
 *   id: 'cm7xutqbb0001yfkcrnpextmp',
 *   name: 'Acme SaaS',
 *   slug: 'acme-saas',
 *   tagline: null,
 *   description: null,
 *   website_url: 'https://acme.com',
 *   access_mode: 'public',
 *   status: 'active',
 *   affiliate_links_enabled: true,
 *   logo_url: null,
 *   customer_information_visibility: 'hidden',
 *   default_referral_parameter: 'ref',
 *   created_at: '2024-01-10T08:00:00.000Z',
 *   updated_at: '2024-06-15T14:30:00.000Z',
 *   plan: { tier: 'growth', postbacks: true, groups_limit: 5 },
 * });
 * ```
 */
export const ProgramSchemaObject: BaseGuardian<ProgramSchema> = Guardian
  .object({
    id: Guardian.string(),
    name: Guardian.string(),
    slug: Guardian.string().nullable(),
    tagline: Guardian.string().nullable(),
    description: Guardian.string().nullable(),
    website_url: Guardian.string(),
    access_mode: Guardian.string(),
    status: Guardian.string(),
    affiliate_links_enabled: Guardian.boolean().strict(),
    logo_url: Guardian.string().nullable(),
    customer_information_visibility: Guardian.string(),
    default_referral_parameter: Guardian.string(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    plan: Guardian.object({
      tier: Guardian.string().nullable(),
      postbacks: Guardian.boolean().strict(),
      groups_limit: Guardian.number().strict().integer().nullable(),
    }).passthrough(),
  }).passthrough().describe({
    title: 'Program',
    description: 'Your affiliate program and its plan features.',
  });
