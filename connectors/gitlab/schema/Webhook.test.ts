import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateWebhookRequestSchemaObject,
  IssuesPayloadSchemaObject,
  WebhookResourceSchemaObject,
} from './Webhook.ts';

describe('GitLab.schema.Webhook', () => {
  it('accepts a registered webhook', () => {
    asserts.assertEquals(
      WebhookResourceSchemaObject.safeParse({
        id: 1,
        url: 'u',
        issues_events: true,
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
    asserts.assertExists(
      CreateWebhookRequestSchemaObject.safeParse({
        repo: 'a/b',
        url: 'https://x.test',
        secret: 's',
        events: ['Issue Hook'],
      })[0],
    );
  });

  it('accepts the parts of an issue delivery it reads', () => {
    asserts.assertEquals(
      IssuesPayloadSchemaObject.safeParse({
        project: { path_with_namespace: 'a/b' },
        object_attributes: {
          id: 1,
          iid: 7,
          title: 'x',
          url: 'u',
          state: 'opened',
        },
      })[0],
      null,
    );
    asserts.assertExists(IssuesPayloadSchemaObject.safeParse({})[0]);
    asserts.assertExists(
      IssuesPayloadSchemaObject.safeParse({
        project: { path_with_namespace: 'a/b' },
        object_attributes: {
          id: 1,
          iid: 7,
          title: 'x',
          url: 'u',
          state: 'goneed',
        },
      })[0],
    );
  });
});
