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
import { type IssueLabelSchema, IssueLabelSchemaObject } from './Issue.ts';

/** One side of a pull request. */
export type PullRequestBranchSchema = {
  ref: string;
  sha: string;
};

const _branch: BaseGuardian<PullRequestBranchSchema> = Guardian.object({
  ref: Guardian.string(),
  sha: Guardian.string(),
}).passthrough();

/** GitHub's own pull request object. Fields not listed here are kept. */
export type PullRequestResourceSchema = {
  id: number;
  number: number;
  title: string;
  body?: string | null;
  state: 'open' | 'closed';
  draft?: boolean;
  html_url: string;
  user?: UserSchema | null;
  labels?: IssueLabelSchema[] | null;
  head: PullRequestBranchSchema;
  base: PullRequestBranchSchema;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
  merged_at?: string | null;
};

/** Guardian schema that validates a {@link PullRequestResourceSchema}. */
export const PullRequestResourceSchemaObject: BaseGuardian<
  PullRequestResourceSchema
> = Guardian.object({
  id: Guardian.number().strict(),
  number: Guardian.number().strict(),
  title: Guardian.string(),
  body: Guardian.string().nullable().optional(),
  state: Guardian.enum(['open', 'closed']),
  draft: Guardian.boolean().strict().optional(),
  html_url: Guardian.string(),
  user: UserSchemaObject.nullable().optional(),
  labels: Guardian.array(IssueLabelSchemaObject).nullable().optional(),
  head: _branch,
  base: _branch,
  created_at: Guardian.string(),
  updated_at: Guardian.string(),
  closed_at: Guardian.string().nullable().optional(),
  merged_at: Guardian.string().nullable().optional(),
}).passthrough();

/** A pull request. */
export type PullRequest = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Repository it was opened against. */
  repo: string;
  pullRequestNumber: number;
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
  /** Commit at the tip of the source branch. */
  headSha: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  mergedAt: string | null;
  /** The vendor's own object, with every field it sent. */
  raw: PullRequestResourceSchema;
};

/** One page of pull requests. */
export type PullRequestPage = {
  pullRequests: PullRequest[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments naming one pull request. */
export type PullRequestRefSchema = {
  /** Repository as `owner/name`. */
  repo: string;
  pullRequestNumber: number;
};

/** Guardian schema that validates a {@link PullRequestRefSchema}. */
export const PullRequestRefSchemaObject: BaseGuardian<PullRequestRefSchema> =
  Guardian.object({
    repo: RepoSchemaObject,
    pullRequestNumber: NumberSchemaObject,
  });

/** Arguments to list pull requests. */
export type ListPullRequestsRequestSchema = PageRequestSchema & {
  /** Repository as `owner/name`. */
  repo: string;
  /** Defaults to `'open'`. `'closed'` includes merged ones. */
  state?: StateFilterSchema;
};

/** Guardian schema that validates a {@link ListPullRequestsRequestSchema}. */
export const ListPullRequestsRequestSchemaObject: BaseGuardian<
  ListPullRequestsRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  state: Guardian.enum(STATE_FILTERS).optional(),
  ...PAGE_FIELDS,
});

/** Arguments to open a pull request. */
export type CreatePullRequestRequestSchema = {
  /** Repository to open it against, as `owner/name`. */
  repo: string;
  title: string;
  body?: string;
  /** Branch with the changes; `owner:branch` when it is in a fork. */
  sourceBranch: string;
  /** Branch to merge into. */
  targetBranch: string;
  /** Open as a draft. */
  draft?: boolean;
};

/** Guardian schema that validates a {@link CreatePullRequestRequestSchema}. */
export const CreatePullRequestRequestSchemaObject: BaseGuardian<
  CreatePullRequestRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  title: Guardian.string().trim().notEmpty(),
  body: Guardian.string().optional(),
  sourceBranch: Guardian.string().notEmpty(),
  targetBranch: Guardian.string().notEmpty(),
  draft: Guardian.boolean().strict().optional(),
});

/** Ways to merge. */
export const MERGE_METHODS = ['merge', 'squash', 'rebase'] as const;

/** Arguments to merge a pull request. */
export type MergePullRequestRequestSchema = PullRequestRefSchema & {
  /** Defaults to `'merge'`. */
  method?: (typeof MERGE_METHODS)[number];
  /** Refuse the merge unless the source branch is still at this commit. */
  sha?: string;
  commitTitle?: string;
  commitMessage?: string;
};

/** Guardian schema that validates a {@link MergePullRequestRequestSchema}. */
export const MergePullRequestRequestSchemaObject: BaseGuardian<
  MergePullRequestRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  pullRequestNumber: NumberSchemaObject,
  method: Guardian.enum(MERGE_METHODS).optional(),
  sha: Guardian.string().notEmpty().optional(),
  commitTitle: Guardian.string().optional(),
  commitMessage: Guardian.string().optional(),
});

/** GitHub's answer to a merge. */
export type MergeResultResourceSchema = {
  merged: boolean;
  sha?: string | null;
};

/** Guardian schema that validates a {@link MergeResultResourceSchema}. */
export const MergeResultResourceSchemaObject: BaseGuardian<
  MergeResultResourceSchema
> = Guardian.object({
  merged: Guardian.boolean().strict(),
  sha: Guardian.string().nullable().optional(),
}).passthrough();

/** Result of a merge. */
export type MergeResult = {
  merged: boolean;
  /** The resulting commit, when the vendor returns it. */
  sha: string | null;
};
