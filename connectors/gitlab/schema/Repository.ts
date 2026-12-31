import { type BaseGuardian, Guardian } from '@guardian';
import { PAGE_FIELDS, type PageRequestSchema } from './Common.ts';

/** GitLab's own project object. Fields not listed here are kept. */
export type RepositoryResourceSchema = {
  id: number;
  path_with_namespace: string;
  web_url: string;
  description?: string | null;
  /** `private`, `internal` or `public`; absent for anonymous reads. */
  visibility?: string;
  archived?: boolean;
  /** `disabled`, `private` or `enabled`. */
  issues_access_level?: string;
  default_branch?: string | null;
};

/** Guardian schema that validates a {@link RepositoryResourceSchema}. */
export const RepositoryResourceSchemaObject: BaseGuardian<
  RepositoryResourceSchema
> = Guardian.object({
  id: Guardian.number().strict(),
  path_with_namespace: Guardian.string(),
  web_url: Guardian.string(),
  description: Guardian.string().nullable().optional(),
  visibility: Guardian.string().optional(),
  archived: Guardian.boolean().strict().optional(),
  issues_access_level: Guardian.string().optional(),
  default_branch: Guardian.string().nullable().optional(),
}).passthrough();

/** A repository, in the shape shared by the forge connects. */
export type Repository = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Full name: pass it as `repo` to every other method. */
  repo: string;
  url: string;
  description: string | null;
  /** `true` for anything not public, GitLab's `internal` included. */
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

/** Arguments to list the projects the token's user is a member of. */
export type ListRepositoriesRequestSchema = PageRequestSchema;

/** Guardian schema that validates a {@link ListRepositoriesRequestSchema}. */
export const ListRepositoriesRequestSchemaObject: BaseGuardian<
  ListRepositoriesRequestSchema
> = Guardian.object({ ...PAGE_FIELDS });

/** What `testConnection` found. */
export type ConnectionInfo = {
  /**
   * Username the token belongs to: a bot user for a project or group access
   * token. Never `null` on GitLab.
   */
  login: string | null;
  /** The repository asked about, or `null` when none was. */
  repository: Repository | null;
};
