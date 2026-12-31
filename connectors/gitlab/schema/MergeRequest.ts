import { type BaseGuardian, Guardian } from '@guardian';
import {
  NumberSchemaObject,
  PAGE_FIELDS,
  type PageRequestSchema,
  RepoSchemaObject,
  STATE_FILTERS,
  type StateFilterSchema,
  type UserSchema,
  UserSchemaObject,
} from './Common.ts';

/** Merge request states as GitLab spells them. */
export const GITLAB_MERGE_REQUEST_STATES = [
  'opened',
  'closed',
  'locked',
  'merged',
] as const;

/** GitLab's own merge request object. Fields not listed here are kept. */
export type MergeRequestResourceSchema = {
  id: number;
  /** Number inside the project. */
  iid: number;
  title: string;
  description?: string | null;
  /** `locked` is brief: a merge is in progress. */
  state: (typeof GITLAB_MERGE_REQUEST_STATES)[number];
  draft?: boolean;
  web_url: string;
  references?: { full?: string } | null;
  author?: UserSchema | null;
  labels?: string[] | null;
  source_branch: string;
  target_branch: string;
  sha?: string | null;
  merge_commit_sha?: string | null;
  squash_commit_sha?: string | null;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
  merged_at?: string | null;
};

/** Guardian schema that validates a {@link MergeRequestResourceSchema}. */
export const MergeRequestResourceSchemaObject: BaseGuardian<
  MergeRequestResourceSchema
> = Guardian.object({
  id: Guardian.number().strict(),
  iid: Guardian.number().strict(),
  title: Guardian.string(),
  description: Guardian.string().nullable().optional(),
  state: Guardian.enum(GITLAB_MERGE_REQUEST_STATES),
  draft: Guardian.boolean().strict().optional(),
  web_url: Guardian.string(),
  references: Guardian.object({ full: Guardian.string().optional() })
    .passthrough().nullable().optional(),
  author: UserSchemaObject.nullable().optional(),
  labels: Guardian.array(Guardian.string()).nullable().optional(),
  source_branch: Guardian.string(),
  target_branch: Guardian.string(),
  sha: Guardian.string().nullable().optional(),
  merge_commit_sha: Guardian.string().nullable().optional(),
  squash_commit_sha: Guardian.string().nullable().optional(),
  created_at: Guardian.string(),
  updated_at: Guardian.string(),
  closed_at: Guardian.string().nullable().optional(),
  merged_at: Guardian.string().nullable().optional(),
}).passthrough();

/** A merge request. */
export type MergeRequest = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Repository it was opened against. */
  repo: string;
  mergeRequestNumber: number;
  title: string;
  body: string | null;
  /** `'merged'` is reported apart from `'closed'` (closed without merging). */
  state: 'open' | 'closed' | 'merged';
  draft: boolean;
  url: string;
  author: string | null;
  labels: string[];
  sourceBranch: string;
  targetBranch: string;
  /** Commit at the tip of the source branch; `null` when it has none. */
  headSha: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  mergedAt: string | null;
  /** The vendor's own object, with every field it sent. */
  raw: MergeRequestResourceSchema;
};

/** One page of merge requests. */
export type MergeRequestPage = {
  mergeRequests: MergeRequest[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments naming one merge request. */
export type MergeRequestRefSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  mergeRequestNumber: number;
};

/** Guardian schema that validates a {@link MergeRequestRefSchema}. */
export const MergeRequestRefSchemaObject: BaseGuardian<MergeRequestRefSchema> =
  Guardian.object({
    repo: RepoSchemaObject,
    mergeRequestNumber: NumberSchemaObject,
  });

/** Arguments to list merge requests. */
export type ListMergeRequestsRequestSchema = PageRequestSchema & {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  /** Defaults to `'open'`. `'closed'` excludes merged ones; `'all'` has them. */
  state?: StateFilterSchema;
};

/** Guardian schema that validates a {@link ListMergeRequestsRequestSchema}. */
export const ListMergeRequestsRequestSchemaObject: BaseGuardian<
  ListMergeRequestsRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  state: Guardian.enum(STATE_FILTERS).optional(),
  ...PAGE_FIELDS,
});

/** Arguments to open a merge request. */
export type CreateMergeRequestRequestSchema = {
  /** Repository to open it against, as `owner/name`. */
  repo: string;
  title: string;
  body?: string;
  /** Branch with the changes, in the same project. */
  sourceBranch: string;
  /** Branch to merge into. */
  targetBranch: string;
  /** Open as a draft: GitLab marks one with a `Draft: ` title prefix. */
  draft?: boolean;
};

/** Guardian schema that validates a {@link CreateMergeRequestRequestSchema}. */
export const CreateMergeRequestRequestSchemaObject: BaseGuardian<
  CreateMergeRequestRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  title: Guardian.string().trim().notEmpty(),
  body: Guardian.string().optional(),
  sourceBranch: Guardian.string().notEmpty(),
  targetBranch: Guardian.string().notEmpty(),
  draft: Guardian.boolean().strict().optional(),
});

/**
 * Ways to merge. Whether `merge` adds a merge commit or fast-forwards is a
 * project setting on GitLab.
 */
export const MERGE_METHODS = ['merge', 'squash'] as const;

/** Arguments to merge a merge request. */
export type MergeMergeRequestRequestSchema = MergeRequestRefSchema & {
  /** Defaults to `'merge'`. */
  method?: (typeof MERGE_METHODS)[number];
  /** Refuse the merge unless the source branch is still at this commit. */
  sha?: string;
  /** First line of the merge commit, or of the squashed one. */
  commitTitle?: string;
  /** Rest of its message; the whole message without `commitTitle`. */
  commitMessage?: string;
};

/** Guardian schema that validates a {@link MergeMergeRequestRequestSchema}. */
export const MergeMergeRequestRequestSchemaObject: BaseGuardian<
  MergeMergeRequestRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  mergeRequestNumber: NumberSchemaObject,
  method: Guardian.enum(MERGE_METHODS).optional(),
  sha: Guardian.string().notEmpty().optional(),
  commitTitle: Guardian.string().optional(),
  commitMessage: Guardian.string().optional(),
});

/** Result of a merge. */
export type MergeResult = {
  merged: boolean;
  /** The resulting commit, when the vendor returns it. */
  sha: string | null;
};
