import { type BaseGuardian, Guardian } from '@guardian';
import { PAGE_FIELDS, type PageRequestSchema } from './Common.ts';

/** GitHub's own repository object. Fields not listed here are kept. */
export type RepositoryResourceSchema = {
  id: number;
  full_name: string;
  html_url: string;
  description?: string | null;
  private: boolean;
  archived?: boolean;
  has_issues?: boolean;
  default_branch?: string | null;
};

/** Guardian schema that validates a {@link RepositoryResourceSchema}. */
export const RepositoryResourceSchemaObject: BaseGuardian<
  RepositoryResourceSchema
> = Guardian.object({
  id: Guardian.number().strict(),
  full_name: Guardian.string(),
  html_url: Guardian.string(),
  description: Guardian.string().nullable().optional(),
  private: Guardian.boolean().strict(),
  archived: Guardian.boolean().strict().optional(),
  has_issues: Guardian.boolean().strict().optional(),
  default_branch: Guardian.string().nullable().optional(),
}).passthrough();

/** GitHub's answer when listing an App installation's repositories. */
export type InstallationRepositoriesSchema = {
  repositories: RepositoryResourceSchema[];
};

/** Guardian schema that validates an {@link InstallationRepositoriesSchema}. */
export const InstallationRepositoriesSchemaObject: BaseGuardian<
  InstallationRepositoriesSchema
> = Guardian.object({
  repositories: Guardian.array(RepositoryResourceSchemaObject),
}).passthrough();

/** A repository, in the shape shared by the forge connects. */
export type Repository = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Full name: pass it as `repo` to every other method. */
  repo: string;
  url: string;
  description: string | null;
  private: boolean;
  archived: boolean;
  /** Whether the issue tracker is on; `null` when the vendor doesn't say. */
  issuesEnabled: boolean | null;
  defaultBranch: string | null;
  /** The vendor's own object, with every field it sent. */
  raw: RepositoryResourceSchema;
};

/** One page of repositories. */
export type RepositoryPage = {
  repositories: Repository[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Where {@link ListRepositoriesRequestSchema} reads repositories from. */
export const REPOSITORY_SOURCES = ['user', 'installation'] as const;

/** Arguments to list the repositories the token can reach. */
export type ListRepositoriesRequestSchema = PageRequestSchema & {
  /**
   * `'user'` (default) for a personal or OAuth token, `'installation'` for a
   * GitHub App installation token, which GitHub refuses on the user endpoint.
   */
  source?: (typeof REPOSITORY_SOURCES)[number];
};

/** Guardian schema that validates a {@link ListRepositoriesRequestSchema}. */
export const ListRepositoriesRequestSchemaObject: BaseGuardian<
  ListRepositoriesRequestSchema
> = Guardian.object({
  source: Guardian.enum(REPOSITORY_SOURCES).optional(),
  ...PAGE_FIELDS,
});

/** What `testConnection` found. */
export type ConnectionInfo = {
  /**
   * Login the token belongs to; `null` for a token that acts as an app
   * rather than a user.
   */
  login: string | null;
  /** The repository asked about, or `null` when none was. */
  repository: Repository | null;
};
