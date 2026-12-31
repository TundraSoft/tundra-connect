/**
 * Typed GitLab REST API client: create, read, update, list and label issues,
 * comment on them, open and merge merge requests, register repository webhooks,
 * and verify and parse webhook deliveries.
 *
 * The issue, comment, label, repository and webhook methods have the same
 * names, arguments and results as `@tundraconnect/github` and
 * `@tundraconnect/gitea`, so code written against one works with all three.
 *
 * Subpaths: `./schemas` (Guardian schemas and types) and `./errors`
 * (`GitLabError` and its code registry).
 *
 * @example
 * ```ts
 * import { GitLab } from '@tundraconnect/gitlab';
 *
 * const client = new GitLab({
 *   auth: { type: 'BEARER', token: 'glpat-xxxxxxxx' },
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
  GitLab,
  type GitLabAuth,
  type GitLabOptions,
  type TestConnectionOptions,
  type VerifyWebhookOptions,
  type WebhookDelivery,
  type WebhookHeadersLike,
} from './GitLab.ts';

export * from './errors/mod.ts';

export * from './schema/mod.ts';
