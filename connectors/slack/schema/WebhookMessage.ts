import { type BaseGuardian, Guardian } from '@guardian';

/** Slack's limit on Block Kit blocks in one message. */
export const WEBHOOK_MAX_BLOCKS = 50;

/** Slack's limit on legacy attachments in one message (`too_many_attachments` above it). */
export const WEBHOOK_MAX_ATTACHMENTS = 100;

/**
 * One Block Kit block: an object with a string `type`. The rest of the
 * block (Block Kit is a large, independently versioned format) is passed
 * through untouched for Slack to validate; Slack answers a malformed one
 * with `invalid_blocks`.
 */
export type SlackBlockSchema = { type: string } & Record<string, unknown>;

/** Schema for one {@link SlackBlockSchema}. */
export const SlackBlockSchemaObject: BaseGuardian<SlackBlockSchema> = Guardian
  .object({ type: Guardian.string().minLength(1) })
  .passthrough()
  .describe({
    title: 'Block Kit block',
    description:
      'An object with a string `type`; every other field passes through for Slack to validate.',
  }) as BaseGuardian<SlackBlockSchema>;

/** One legacy message attachment, passed through untouched. */
export type SlackAttachmentSchema = Record<string, unknown>;

/** Schema for one {@link SlackAttachmentSchema}: any JSON object. */
export const SlackAttachmentSchemaObject: BaseGuardian<SlackAttachmentSchema> =
  Guardian.object({}).passthrough().describe({
    title: 'Message attachment',
    description:
      'A legacy attachment object, passed through for Slack to validate.',
  }) as BaseGuardian<SlackAttachmentSchema>;

/**
 * Body of an Incoming Webhook message.
 *
 * At least one of `text`, `blocks` or `attachments` is required. Send
 * `text` alongside `blocks` anyway: it is what notifications and screen
 * readers show.
 *
 * There is no `channel`, `username` or icon field: an Incoming Webhook
 * always posts to the channel, and as the app, it was created for, and
 * Slack ignores overrides. They are rejected here rather than silently
 * dropped.
 *
 * Hand-written (rather than inferred) so JSR sees an explicit type.
 *
 * @example
 * ```typescript
 * import { WebhookMessageRequestSchemaObject } from '@tundraconnect/slack/schemas';
 *
 * const [error] = WebhookMessageRequestSchemaObject.safeParse({
 *   text: 'Deploy succeeded',
 *   blocks: [
 *     { type: 'section', text: { type: 'mrkdwn', text: '*Deploy* succeeded' } },
 *   ],
 * });
 * console.log(error === null); // true
 * ```
 */
export type WebhookMessageRequestSchema = {
  /** Message text, or the fallback text for `blocks`. */
  text?: string;
  /** Block Kit blocks, at most {@link WEBHOOK_MAX_BLOCKS}. */
  blocks?: SlackBlockSchema[];
  /** Legacy attachments, at most {@link WEBHOOK_MAX_ATTACHMENTS}. */
  attachments?: SlackAttachmentSchema[];
  /** Reply in this message's thread (a `ts` from elsewhere). */
  thread_ts?: string;
  /** Set `false` to send `text` without mrkdwn formatting. */
  mrkdwn?: boolean;
  /** Unfurl links to text-based content. */
  unfurl_links?: boolean;
  /** Unfurl links to media content. */
  unfurl_media?: boolean;
};

const hasContent = (value: WebhookMessageRequestSchema): boolean =>
  (typeof value.text === 'string' && value.text.trim() !== '') ||
  (value.blocks?.length ?? 0) > 0 ||
  (value.attachments?.length ?? 0) > 0;

/** Schema for {@link WebhookMessageRequestSchema}. Unknown fields are rejected. */
export const WebhookMessageRequestSchemaObject: BaseGuardian<
  WebhookMessageRequestSchema
> = Guardian.object({
  text: Guardian.string().optional(),
  blocks: Guardian.array(SlackBlockSchemaObject)
    .maxLength(WEBHOOK_MAX_BLOCKS)
    .optional(),
  attachments: Guardian.array(SlackAttachmentSchemaObject)
    .maxLength(WEBHOOK_MAX_ATTACHMENTS)
    .optional(),
  thread_ts: Guardian.string().minLength(1).optional(),
  mrkdwn: Guardian.boolean().strict().optional(),
  unfurl_links: Guardian.boolean().strict().optional(),
  unfurl_media: Guardian.boolean().strict().optional(),
}).strict().refine(
  hasContent,
  'a webhook message needs `text`, `blocks` or `attachments`',
).describe({
  title: 'Incoming Webhook message',
  description: 'Body POSTed to a hooks.slack.com/services/… URL.',
}) as BaseGuardian<WebhookMessageRequestSchema>;
