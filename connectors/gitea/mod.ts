/**
 * Typed REST API client for Gitea and Forgejo (including Codeberg): create, read, update, list and label issues,
 * comment on them, open and merge pull requests, register repository webhooks,
 * and verify and parse webhook deliveries.
 *
 * The issue, comment, label, repository and webhook methods have the same
 * names, arguments and results as `@tundraconnect/github` and
 * `@tundraconnect/gitlab`, so code written against one works with all three.
 *
 * Subpaths: `./schemas` (Guardian schemas and types) and `./errors`
 * (`GiteaError` and its code registry).
 *
 * @example
 * ```ts
 * import { Gitea } from '@tundraconnect/gitea';
 *
 * const client = new Gitea({
 *   baseURL: 'https://codeberg.org',
 *   auth: { type: 'BEARER', token: 'your-access-token' },
 * });
 *
 * const issue = await client.createIssue({
 *   repo: 'acme/website',
 *   title: 'Login page returns 500',
 *   labels: ['bug'],
 * });
 * console.log(issue.issueNumber, issue.url);
 * ```
 *
 * @module
 */

export {
  Gitea,
  type GiteaAuth,
  type GiteaOptions,
  type TestConnectionOptions,
  type VerifyWebhookOptions,
  type WebhookDelivery,
  type WebhookHeadersLike,
} from './Gitea.ts';

export * from './errors/mod.ts';

export * from './schema/mod.ts';
