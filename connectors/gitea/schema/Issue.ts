import { type BaseGuardian, Guardian } from '@guardian';
import {
  ISSUE_STATES,
  type IssueStateSchema,
  LabelNamesSchemaObject,
  NumberSchemaObject,
  PAGE_FIELDS,
  type PageRequestSchema,
  RepoSchemaObject,
  STATE_FILTERS,
  type StateFilterSchema,
  type UserSchema,
  UserSchemaObject,
} from './Common.ts';

/** A label inside an issue. */
export type IssueLabelSchema = { id: number; name: string };

/** Guardian schema that validates an {@link IssueLabelSchema}. */
export const IssueLabelSchemaObject: BaseGuardian<IssueLabelSchema> = Guardian
  .object({ id: Guardian.number().strict(), name: Guardian.string() })
  .passthrough();

/**
 * Gitea's own issue object, as returned by the REST API. Fields not listed
 * here are kept, so everything Gitea sends is reachable through
 * {@link Issue.raw}.
 */
export type IssueResourceSchema = {
  id: number;
  number: number;
  title: string;
  body?: string | null;
  state: IssueStateSchema;
  html_url: string;
  repository?: { full_name: string } | null;
  labels?: IssueLabelSchema[] | null;
  user?: UserSchema | null;
  assignees?: UserSchema[] | null;
  /** Present only when the "issue" is a pull request. */
  pull_request?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
};

/** Guardian schema that validates an {@link IssueResourceSchema}. */
export const IssueResourceSchemaObject: BaseGuardian<IssueResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    number: Guardian.number().strict(),
    title: Guardian.string(),
    body: Guardian.string().nullable().optional(),
    state: Guardian.enum(ISSUE_STATES),
    html_url: Guardian.string(),
    repository: Guardian.object({ full_name: Guardian.string() })
      .passthrough().nullable().optional(),
    labels: Guardian.array(IssueLabelSchemaObject).nullable().optional(),
    user: UserSchemaObject.nullable().optional(),
    assignees: Guardian.array(UserSchemaObject).nullable().optional(),
    pull_request: Guardian.object({}).passthrough().nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    closed_at: Guardian.string().nullable().optional(),
  }).passthrough().describe({
    title: 'Gitea issue',
    description: 'Issue object returned by the Gitea REST API.',
  });

/**
 * An issue, in the shape shared by the GitHub, GitLab and Gitea connects.
 */
export type Issue = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Repository the issue is in. */
  repo: string;
  /** Number of the issue inside its repository. */
  issueNumber: number;
  title: string;
  body: string | null;
  state: IssueStateSchema;
  /** Label names. */
  labels: string[];
  /** Web page of the issue. */
  url: string;
  /** Login of the author; `null` for a deleted account. */
  author: string | null;
  /** Logins of the assignees. */
  assignees: string[];
  /** `true` when the number belongs to a pull request. */
  isPullRequest: boolean;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  /** Gitea's own object, with every field it sent. */
  raw: IssueResourceSchema;
};

/** One page of issues. */
export type IssuePage = {
  issues: Issue[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments naming one issue. */
export type IssueRefSchema = {
  /** Repository as `owner/name`. */
  repo: string;
  issueNumber: number;
};

/** Guardian schema that validates an {@link IssueRefSchema}. */
export const IssueRefSchemaObject: BaseGuardian<IssueRefSchema> = Guardian
  .object({ repo: RepoSchemaObject, issueNumber: NumberSchemaObject });

/** Arguments to create an issue. */
export type CreateIssueRequestSchema = {
  /** Repository as `owner/name`. */
  repo: string;
  title: string;
  /** Description, in the vendor's Markdown. */
  body?: string;
  /**
   * Label names. A name neither the repository nor its organization defines
   * is created, unless the client sets `createMissingLabels: false`.
   */
  labels?: string[];
  /** Logins to assign. */
  assignees?: string[];
  /** Milestone number, as in its URL. */
  milestone?: number;
};

/** Guardian schema that validates a {@link CreateIssueRequestSchema}. */
export const CreateIssueRequestSchemaObject: BaseGuardian<
  CreateIssueRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  title: Guardian.string().trim().notEmpty(),
  body: Guardian.string().optional(),
  labels: LabelNamesSchemaObject.optional(),
  assignees: Guardian.array(Guardian.string().notEmpty()).optional(),
  milestone: NumberSchemaObject.optional(),
});

/** Arguments to change an issue. At least one change is required. */
export type UpdateIssueRequestSchema = IssueRefSchema & {
  state?: IssueStateSchema;
  /** REPLACES every label; `[]` removes them all. */
  labels?: string[];
  title?: string;
  body?: string;
  /** REPLACES every assignee; `[]` removes them all. */
  assignees?: string[];
  /** Milestone number, as in its URL, or `null` to remove it. */
  milestone?: number | null;
};

/** Guardian schema that validates an {@link UpdateIssueRequestSchema}. */
export const UpdateIssueRequestSchemaObject: BaseGuardian<
  UpdateIssueRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  state: Guardian.enum(ISSUE_STATES).optional(),
  labels: LabelNamesSchemaObject.optional(),
  title: Guardian.string().trim().notEmpty().optional(),
  body: Guardian.string().optional(),
  assignees: Guardian.array(Guardian.string().notEmpty()).optional(),
  milestone: NumberSchemaObject.nullable().optional(),
}).refine(
  ({ repo: _repo, issueNumber: _number, ...changes }) =>
    Object.values(changes).some((value) => value !== undefined),
  'pass at least one field to change',
);

/** Arguments to list issues. */
export type ListIssuesRequestSchema = PageRequestSchema & {
  /** Repository as `owner/name`. */
  repo: string;
  /** Defaults to `'open'`. */
  state?: StateFilterSchema;
  /** Only issues carrying all of these labels. */
  labels?: string[];
  /** Only issues updated at or after this ISO 8601 time. */
  since?: string;
};

/** Guardian schema that validates a {@link ListIssuesRequestSchema}. */
export const ListIssuesRequestSchemaObject: BaseGuardian<
  ListIssuesRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  state: Guardian.enum(STATE_FILTERS).optional(),
  labels: LabelNamesSchemaObject.optional(),
  since: Guardian.string().notEmpty().optional(),
  ...PAGE_FIELDS,
});

/** Arguments to add labels to an issue. */
export type AddIssueLabelsRequestSchema = IssueRefSchema & { labels: string[] };

/** Guardian schema that validates an {@link AddIssueLabelsRequestSchema}. */
export const AddIssueLabelsRequestSchemaObject: BaseGuardian<
  AddIssueLabelsRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  labels: LabelNamesSchemaObject,
}).refine(({ labels }) => labels.length > 0, 'pass at least one label');

/** Arguments to remove one label from an issue. */
export type RemoveIssueLabelRequestSchema = IssueRefSchema & { label: string };

/** Guardian schema that validates a {@link RemoveIssueLabelRequestSchema}. */
export const RemoveIssueLabelRequestSchemaObject: BaseGuardian<
  RemoveIssueLabelRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  label: Guardian.string().notEmpty(),
});
