import { type BaseGuardian, Guardian } from '@guardian';
import {
  ISSUE_STATES,
  type IssueStateSchema,
  RepoSchemaObject,
} from './Common.ts';
import { type IssueLabelSchema, IssueLabelSchemaObject } from './Issue.ts';

/** Gitea's own webhook object. Fields not listed here are kept. */
export type WebhookResourceSchema = {
  id: number;
  active: boolean;
  events: string[];
  config: { url?: string };
};

/** Guardian schema that validates a {@link WebhookResourceSchema}. */
export const WebhookResourceSchemaObject: BaseGuardian<WebhookResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    active: Guardian.boolean().strict(),
    events: Guardian.array(Guardian.string()),
    config: Guardian.object({ url: Guardian.string().optional() })
      .passthrough(),
  }).passthrough();

/** A webhook registered on a repository. It never carries the secret. */
export type Webhook = {
  /** Id to pass to `deleteWebhook`. */
  webhookId: number;
  url: string;
  active: boolean;
  /** Event names, as the vendor spells them. */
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
  /** Repository as `owner/name`. */
  repo: string;
  /** Address that receives the deliveries. */
  url: string;
  /** Shared secret; pass the same value to `verifyWebhook`. */
  secret: string;
  /** Event names, as the vendor spells them. Defaults to `['issues']`. */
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
  events: Guardian.array(Guardian.string().notEmpty()).optional(),
});

/** Arguments naming one webhook. */
export type WebhookRefSchema = {
  /** Repository as `owner/name`. */
  repo: string;
  webhookId: number;
};

/** Guardian schema that validates a {@link WebhookRefSchema}. */
export const WebhookRefSchemaObject: BaseGuardian<WebhookRefSchema> = Guardian
  .object({
    repo: RepoSchemaObject,
    webhookId: Guardian.number().strict().integer().min(1),
  });

/** The parts of an `issues` delivery that `parseWebhook` reads. */
export type IssuesPayloadSchema = {
  action: string;
  issue: {
    id: number;
    number: number;
    title: string;
    html_url: string;
    state: IssueStateSchema;
    labels?: IssueLabelSchema[] | null;
  };
  repository: { full_name: string };
};

/** Guardian schema that validates an {@link IssuesPayloadSchema}. */
export const IssuesPayloadSchemaObject: BaseGuardian<IssuesPayloadSchema> =
  Guardian.object({
    action: Guardian.string(),
    issue: Guardian.object({
      id: Guardian.number().strict(),
      number: Guardian.number().strict(),
      title: Guardian.string(),
      html_url: Guardian.string(),
      state: Guardian.enum(ISSUE_STATES),
      labels: Guardian.array(IssueLabelSchemaObject).nullable().optional(),
    }).passthrough(),
    repository: Guardian.object({ full_name: Guardian.string() })
      .passthrough(),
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
  /** What happened, as the vendor spells it, e.g. `opened` or `label_updated`. */
  action: string;
  /** The vendor's global issue id, as a string. */
  externalId: string;
  title: string;
  url: string;
  /** Unique per delivery: use it to ignore repeats. `null` if not sent. */
  deliveryId: string | null;
};
