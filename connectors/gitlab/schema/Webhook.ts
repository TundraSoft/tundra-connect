import { type BaseGuardian, Guardian } from '@guardian';
import { type IssueStateSchema, RepoSchemaObject } from './Common.ts';
import { GITLAB_ISSUE_STATES } from './Issue.ts';

/**
 * GitLab's own webhook object. The events are boolean `<event>_events`
 * fields; they and all other fields are kept.
 */
export type WebhookResourceSchema = {
  id: number;
  url: string;
  /** `executable`, or `disabled` / `temporarily_disabled` after failures. */
  alert_status?: string | null;
};

/** Guardian schema that validates a {@link WebhookResourceSchema}. */
export const WebhookResourceSchemaObject: BaseGuardian<WebhookResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    url: Guardian.string(),
    alert_status: Guardian.string().nullable().optional(),
  }).passthrough();

/** A webhook registered on a repository. It never carries the secret. */
export type Webhook = {
  /** Id to pass to `deleteWebhook`. */
  webhookId: number;
  url: string;
  /** `false` while GitLab has paused it after failed deliveries. */
  active: boolean;
  /** Event names: GitLab's `<event>_events` fields without the suffix. */
  events: string[];
};

/** One page of webhooks. */
export type WebhookPage = {
  webhooks: Webhook[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments to register a webhook. */
export type CreateWebhookRequestSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  /** Address that receives the deliveries. */
  url: string;
  /**
   * Shared secret; pass the same value to `verifyWebhook`. A value starting
   * with `whsec_` is registered as a signing token (GitLab 19.0 and later,
   * recommended): deliveries are then signed. Any other value is sent along
   * in plain text as `X-Gitlab-Token`.
   */
  secret: string;
  /**
   * Event names: GitLab's `<event>_events` fields without the suffix, e.g.
   * `merge_requests` or `note`. Defaults to `['issues']`, which leaves out
   * confidential issues; add `confidential_issues` for those.
   */
  events?: string[];
};

/** Guardian schema that validates a {@link CreateWebhookRequestSchema}. */
export const CreateWebhookRequestSchemaObject: BaseGuardian<
  CreateWebhookRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  url: Guardian.string().pattern(
    /^https?:\/\/\S+$/i,
    'must be an http(s) URL',
  ),
  secret: Guardian.string().notEmpty(),
  events: Guardian.array(
    Guardian.string().pattern(/^[a-z_]+$/, 'must be a GitLab event name'),
  ).optional(),
});

/** Arguments naming one webhook. */
export type WebhookRefSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  webhookId: number;
};

/** Guardian schema that validates a {@link WebhookRefSchema}. */
export const WebhookRefSchemaObject: BaseGuardian<WebhookRefSchema> = Guardian
  .object({
    repo: RepoSchemaObject,
    webhookId: Guardian.number().strict().integer().min(1),
  });

/** The parts of an issue delivery that `parseWebhook` reads. */
export type IssuesPayloadSchema = {
  project: { path_with_namespace: string };
  object_attributes: {
    id: number;
    iid: number;
    title: string;
    url: string;
    state: (typeof GITLAB_ISSUE_STATES)[number];
    /** Missing from deliveries sent with GitLab's Test button. */
    action?: string;
  };
  labels?: { title: string }[] | null;
};

/** Guardian schema that validates an {@link IssuesPayloadSchema}. */
export const IssuesPayloadSchemaObject: BaseGuardian<IssuesPayloadSchema> =
  Guardian.object({
    project: Guardian.object({ path_with_namespace: Guardian.string() })
      .passthrough(),
    object_attributes: Guardian.object({
      id: Guardian.number().strict(),
      iid: Guardian.number().strict(),
      title: Guardian.string(),
      url: Guardian.string(),
      state: Guardian.enum(GITLAB_ISSUE_STATES),
      action: Guardian.string().optional(),
    }).passthrough(),
    labels: Guardian.array(
      Guardian.object({ title: Guardian.string() }).passthrough(),
    ).nullable().optional(),
  }).passthrough();

/** An issue change, read from a webhook delivery. */
export type IssueWebhookEvent = {
  /** Repository full name. */
  repo: string;
  issueNumber: number;
  /** State after the change. */
  state: IssueStateSchema;
  /** Every label on the issue after the change. */
  labels: string[];
  /**
   * What happened, as the vendor spells it: `open`, `close`, `reopen` or
   * `update`. Also `update` when GitLab doesn't say (its Test button).
   */
  action: string;
  /** The vendor's global issue id, as a string. */
  externalId: string;
  title: string;
  url: string;
  /** The same across retries: use it to ignore repeats. `null` if not sent. */
  deliveryId: string | null;
};
