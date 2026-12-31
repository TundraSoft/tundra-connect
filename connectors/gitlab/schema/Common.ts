import { type BaseGuardian, type FinishedGuardian, Guardian } from '@guardian';

/** The two issue states every forge connect reports. */
export const ISSUE_STATES = ['open', 'closed'] as const;

/** State of an issue: `'open'` or `'closed'`. */
export type IssueStateSchema = (typeof ISSUE_STATES)[number];

/** State filters accepted by the list methods. */
export const STATE_FILTERS = ['open', 'closed', 'all'] as const;

/** State filter for a list method. */
export type StateFilterSchema = (typeof STATE_FILTERS)[number];

/**
 * A project as its path, `group/project` with any number of nested groups, or
 * its numeric id. Empty, `.` and `..` segments are refused, because the value
 * becomes part of the request path.
 */
export const RepoSchemaObject: BaseGuardian<string> = Guardian.string().pattern(
  /^(?:\d+|(?!\.{1,2}\/)[A-Za-z0-9_.-]+(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9_.-]+)+)$/,
  "must be 'group/project' or a numeric project id",
).describe({
  title: 'Project',
  description: 'Project path, `group/project`, or numeric project id.',
});

/** A positive whole number: an issue, merge request or comment number. */
export const NumberSchemaObject: BaseGuardian<number> = Guardian.number()
  .strict().integer().min(1);

/** A label name. GitLab separates label names with commas, so it has none. */
export const LabelNameSchemaObject: BaseGuardian<string> = Guardian.string()
  .notEmpty().pattern(/^[^,]*$/, 'a label name cannot contain a comma');

/** A list of label names. */
export const LabelNamesSchemaObject: BaseGuardian<string[]> = Guardian.array(
  LabelNameSchemaObject,
);

/** A user as embedded in other resources. */
export type UserSchema = {
  id: number;
  username: string;
};

/** Guardian schema that validates a {@link UserSchema}. */
export const UserSchemaObject: BaseGuardian<UserSchema> = Guardian.object({
  id: Guardian.number(),
  username: Guardian.string(),
}).passthrough();

/** Paging options shared by every list method. */
export type PageRequestSchema = {
  /** `nextCursor` of the previous page. Omit it for the first page. */
  cursor?: string;
  /** Items per page, 1-100. The vendor's default applies when omitted. */
  perPage?: number;
};

/** The guards behind {@link PageRequestSchema}, for spreading into a schema. */
export const PAGE_FIELDS: {
  perPage: FinishedGuardian<number | undefined>;
  cursor: FinishedGuardian<string | undefined>;
} = {
  cursor: Guardian.string().optional(),
  perPage: Guardian.number().strict().integer().min(1).max(100).optional(),
};

/** Arguments naming one repository. */
export type RepoRequestSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
};

/** Guardian schema that validates a {@link RepoRequestSchema}. */
export const RepoRequestSchemaObject: BaseGuardian<RepoRequestSchema> = Guardian
  .object({ repo: RepoSchemaObject });

/** Arguments listing something inside one repository. */
export type RepoPageRequestSchema = RepoRequestSchema & PageRequestSchema;

/** Guardian schema that validates a {@link RepoPageRequestSchema}. */
export const RepoPageRequestSchemaObject: BaseGuardian<RepoPageRequestSchema> =
  Guardian.object({ repo: RepoSchemaObject, ...PAGE_FIELDS });
