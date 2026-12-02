import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  SlackAttachmentSchemaObject,
  SlackBlockSchemaObject,
  WEBHOOK_MAX_ATTACHMENTS,
  WEBHOOK_MAX_BLOCKS,
  WebhookMessageRequestSchemaObject,
} from './WebhookMessage.ts';

describe('Slack.schema.WebhookMessage', () => {
  it('accepts text alone, and keeps every documented field', () => {
    const [error, message] = WebhookMessageRequestSchemaObject.safeParse({
      text: 'Deploy succeeded',
      thread_ts: '1503435956.000247',
      mrkdwn: false,
      unfurl_links: false,
      unfurl_media: true,
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(message?.mrkdwn, false);
  });

  it('passes block and attachment fields through untouched', () => {
    const block = {
      type: 'section',
      text: { type: 'mrkdwn', text: '*hi*' },
      accessory: { type: 'image', image_url: 'https://example.com/a.png' },
    };
    const [error, message] = WebhookMessageRequestSchemaObject.safeParse({
      blocks: [block],
      attachments: [{ color: '#36a64f', fields: [] }],
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(message?.blocks?.[0], block);
    asserts.assertEquals(message?.attachments?.[0]?.color, '#36a64f');
  });

  it('needs text, blocks or attachments', () => {
    for (
      const body of [{}, { text: '' }, { blocks: [] }, { attachments: [] }]
    ) {
      const [error] = WebhookMessageRequestSchemaObject.safeParse(body);
      asserts.assertNotEquals(error, null, JSON.stringify(body));
    }
  });

  it('rejects fields a webhook cannot honour', () => {
    for (const extra of ['channel', 'username', 'icon_emoji', 'icon_url']) {
      const [error] = WebhookMessageRequestSchemaObject.safeParse({
        text: 'hi',
        [extra]: 'x',
      });
      asserts.assertNotEquals(error, null, extra);
    }
  });

  it('enforces Slack limits and block shape', () => {
    const blocks = (n: number) =>
      Array.from({ length: n }, () => ({ type: 'divider' }));
    const attachments = (n: number) => Array.from({ length: n }, () => ({}));
    asserts.assertEquals(
      WebhookMessageRequestSchemaObject.safeParse({
        blocks: blocks(WEBHOOK_MAX_BLOCKS),
      })[0],
      null,
    );
    asserts.assertNotEquals(
      WebhookMessageRequestSchemaObject.safeParse({
        blocks: blocks(WEBHOOK_MAX_BLOCKS + 1),
      })[0],
      null,
    );
    asserts.assertNotEquals(
      WebhookMessageRequestSchemaObject.safeParse({
        attachments: attachments(WEBHOOK_MAX_ATTACHMENTS + 1),
      })[0],
      null,
    );
    asserts.assertNotEquals(SlackBlockSchemaObject.safeParse({})[0], null);
    asserts.assertNotEquals(
      SlackAttachmentSchemaObject.safeParse(null)[0],
      null,
    );
  });

  it('does not coerce booleans', () => {
    const [error] = WebhookMessageRequestSchemaObject.safeParse({
      text: 'hi',
      mrkdwn: 'false',
    });
    asserts.assertNotEquals(error, null);
  });
});
