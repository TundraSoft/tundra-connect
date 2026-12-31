import { type BaseGuardian, Guardian } from '@guardian';
import {
  ISSUE_STATES,
  type IssueStateSchema,
  LabelNameSchemaObject,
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

/** Issue states as GitLab spells them. */
export const GITLAB_ISSUE_STATES = ['opened', 'closed'] as const;

/**
 * GitLab's own issue object, as returned by the REST API. Fields not listed
 * here are kept, so everything GitLab sends is reachable through
 * {@link Issue.raw}.
 */
export type IssueResourceSchema = {
  id: number;
  /** Number inside the project. */
  iid: number;
  title: string;
  description?: string | null;
  state: (typeof GITLAB_ISSUE_STATES)[number];
  labels: string[];
  web_url: string;
  references?: { full?: string } | null;
  author?: UserSchema | null;
  assignees?: UserSchema[] | null;
  confidential?: boolean | null;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
};

/** Guardian schema that validates an {@link IssueResourceSchema}. */
export const IssueResourceSchemaObject: BaseGuardian<IssueResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    iid: Guardian.number().strict(),
    title: Guardian.string(),
    description: Guardian.string().nullable().optional(),
    state: Guardian.enum(GITLAB_ISSUE_STATES),
    labels: Guardian.array(Guardian.string()),
    web_url: Guardian.string(),
    references: Guardian.object({ full: Guardian.string().optional() })
      .passthrough().nullable().optional(),
    author: UserSchemaObject.nullable().optional(),
    assignees: Guardian.array(UserSchemaObject).nullable().optional(),
    confidential: Guardian.boolean().strict().nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
    closed_at: Guardian.string().nullable().optional(),
  }).passthrough().describe({
    title: 'GitLab issue',
    description: 'Issue object returned by the GitLab REST API.',
  });

/**
 * An issue, in the shape shared by the GitHub, GitLab and Gitea connects.
 */
export type Issue = {
  /** The vendor's global id, as a string. */
  externalId: string;
  /** Full path of the project the issue is in. */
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
  /** Username of the author; `null` for a deleted account. */
  author: string | null;
  /** Usernames of the assignees. */
  assignees: string[];
  /** Always `false`: GitLab numbers merge requests separately. */
  isPullRequest: boolean;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  /** GitLab's own object, with every field it sent. */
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
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  issueNumber: number;
};

/** Guardian schema that validates an {@link IssueRefSchema}. */
export const IssueRefSchemaObject: BaseGuardian<IssueRefSchema> = Guardian
  .object({ repo: RepoSchemaObject, issueNumber: NumberSchemaObject });

const ONE_MILESTONE = (
  value: { milestone?: number | null; milestoneId?: number },
): boolean => value.milestone === undefined || value.milestoneId === undefined;
const ONE_MILESTONE_MESSAGE = 'pass milestone or milestoneId, not both';

/** A milestone, as far as this connect reads it. */
export type MilestoneSchema = { id: number; iid: number };

/** Guardian schema that validates a {@link MilestoneSchema}. */
export const MilestoneSchemaObject: BaseGuardian<MilestoneSchema> = Guardian
  .object({
    id: Guardian.number().strict(),
    iid: Guardian.number().strict(),
  }).passthrough();

/** Arguments to create an issue. */
export type CreateIssueRequestSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  title: string;
  /** Description, in the vendor's Markdown. */
  body?: string;
  /** Label names, without commas. A name the project lacks is created. */
  labels?: string[];
  /** Usernames to assign. The Free tier keeps one. */
  assignees?: string[];
  /** Number of a project milestone, as in its URL. */
  milestone?: number;
  /** Global id of a milestone, for a group's. Not together with `milestone`. */
  milestoneId?: number;
  /** Visible only to project members. */
  confidential?: boolean;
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
  milestoneId: NumberSchemaObject.optional(),
  confidential: Guardian.boolean().strict().optional(),
}).refine(ONE_MILESTONE, ONE_MILESTONE_MESSAGE);

/** Arguments to change an issue. At least one change is required. */
export type UpdateIssueRequestSchema = IssueRefSchema & {
  state?: IssueStateSchema;
  /** REPLACES every label; `[]` removes them all. */
  labels?: string[];
  title?: string;
  body?: string;
  /** REPLACES every assignee; `[]` removes them all. */
  assignees?: string[];
  /** Number of a project milestone, as in its URL, or `null` to remove it. */
  milestone?: number | null;
  /** Global id of a milestone, for a group's. Not together with `milestone`. */
  milestoneId?: number;
  /** Visible only to project members. */
  confidential?: boolean;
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
  milestoneId: NumberSchemaObject.optional(),
  confidential: Guardian.boolean().strict().optional(),
}).refine(
  ({ repo: _repo, issueNumber: _number, ...changes }) =>
    Object.values(changes).some((value) => value !== undefined),
  'pass at least one field to change',
).refine(ONE_MILESTONE, ONE_MILESTONE_MESSAGE);

/** Arguments to list issues. */
export type ListIssuesRequestSchema = PageRequestSchema & {
  /** Project path (`group/project`, nested groups too) or numeric id. */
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
  label: LabelNameSchemaObject,
});
