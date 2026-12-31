import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateWebhookRequestSchemaObject,
  IssuesPayloadSchemaObject,
  WebhookResourceSchemaObject,
} from './Webhook.ts';

describe('GitHub.schema.Webhook', () => {
  it('accepts a registered webhook', () => {
    asserts.assertEquals(
      WebhookResourceSchemaObject.safeParse({
        id: 1,
        active: true,
        events: ['issues'],
        config: { url: 'u' },
      })[0],
      null,
    );
    asserts.assertExists(WebhookResourceSchemaObject.safeParse({})[0]);
  });

  it('requires an http(s) address and a secret', () => {
    asserts.assertEquals(
      CreateWebhookRequestSchemaObject.safeParse({
        repo: 'a/b',
        url: 'https://x.test',
        secret: 's',
      })[0],
      null,
    );
    asserts.assertExists(
      CreateWebhookRequestSchemaObject.safeParse({
        repo: 'a/b',
        url: 'https://x.test',
      })[0],
    );
    asserts.assertExists(
      CreateWebhookRequestSchemaObject.safeParse({
        repo: 'a/b',
        url: 'x.test',
        secret: 's',
      })[0],
    );
  });

  it('accepts the parts of an issue delivery it reads', () => {
    asserts.assertEquals(
      IssuesPayloadSchemaObject.safeParse({
        action: 'opened',
        issue: {
          id: 1,
          number: 7,
          title: 'x',
          html_url: 'u',
          state: 'open',
          labels: [],
        },
        repository: { full_name: 'a/b' },
      })[0],
      null,
    );
    asserts.assertExists(IssuesPayloadSchemaObject.safeParse({})[0]);
    asserts.assertExists(
      IssuesPayloadSchemaObject.safeParse({
        action: 'opened',
        issue: {
          id: 1,
          number: 7,
          title: 'x',
          html_url: 'u',
          state: 'gone',
          labels: [],
        },
        repository: { full_name: 'a/b' },
      })[0],
    );
  });
});
