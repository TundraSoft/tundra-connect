import { type BaseGuardian, Guardian } from '@guardian';
import {
  NumberSchemaObject,
  PAGE_FIELDS,
  type PageRequestSchema,
  RepoSchemaObject,
  type UserSchema,
  UserSchemaObject,
} from './Common.ts';
import type { IssueRefSchema } from './Issue.ts';

/** GitHub's own comment object. Fields not listed here are kept. */
export type CommentResourceSchema = {
  id: number;
  body?: string | null;
  html_url: string;
  user?: UserSchema | null;
  created_at: string;
  updated_at: string;
};

/** Guardian schema that validates a {@link CommentResourceSchema}. */
export const CommentResourceSchemaObject: BaseGuardian<CommentResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    body: Guardian.string().nullable().optional(),
    html_url: Guardian.string(),
    user: UserSchemaObject.nullable().optional(),
    created_at: Guardian.string(),
    updated_at: Guardian.string(),
  }).passthrough();

/** A comment, in the shape shared by the forge connects. */
export type Comment = {
  /** Id to pass to `updateIssueComment` and `deleteIssueComment`. */
  commentId: number;
  body: string;
  /** Login of the author; `null` for a deleted account. */
  author: string | null;
  /** Web link to the comment, when the vendor returns one. */
  url: string | null;
  createdAt: string;
  updatedAt: string;
  /** The vendor's own object, with every field it sent. */
  raw: CommentResourceSchema;
};

/** One page of comments. */
export type CommentPage = {
  comments: Comment[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments to comment on an issue. */
export type CreateIssueCommentRequestSchema = IssueRefSchema & { body: string };

/** Guardian schema that validates a {@link CreateIssueCommentRequestSchema}. */
export const CreateIssueCommentRequestSchemaObject: BaseGuardian<
  CreateIssueCommentRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  body: Guardian.string().notEmpty(),
});

/** Arguments to list an issue's comments. */
export type ListIssueCommentsRequestSchema = IssueRefSchema & PageRequestSchema;

/** Guardian schema that validates a {@link ListIssueCommentsRequestSchema}. */
export const ListIssueCommentsRequestSchemaObject: BaseGuardian<
  ListIssueCommentsRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  ...PAGE_FIELDS,
});

/** Arguments naming one comment. */
export type CommentRefSchema = {
  /** Repository as `owner/name`. */
  repo: string;
  /** Issue the comment is on. Required so one call works on every host. */
  issueNumber: number;
  commentId: number;
};

/** Guardian schema that validates a {@link CommentRefSchema}. */
export const CommentRefSchemaObject: BaseGuardian<CommentRefSchema> = Guardian
  .object({
    repo: RepoSchemaObject,
    issueNumber: NumberSchemaObject,
    commentId: NumberSchemaObject,
  });

/** Arguments to replace a comment's text. */
export type UpdateIssueCommentRequestSchema = CommentRefSchema & {
  body: string;
};

/** Guardian schema that validates an {@link UpdateIssueCommentRequestSchema}. */
export const UpdateIssueCommentRequestSchemaObject: BaseGuardian<
  UpdateIssueCommentRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  issueNumber: NumberSchemaObject,
  commentId: NumberSchemaObject,
  body: Guardian.string().notEmpty(),
});
