/**
 * Typed GitHub REST API client: create, read, update, list and label issues,
 * comment on them, open and merge pull requests, register repository webhooks,
 * and verify and parse webhook deliveries.
 *
 * The issue, comment, label, repository and webhook methods have the same
 * names, arguments and results as `@tundraconnect/gitlab` and
 * `@tundraconnect/gitea`, so code written against one works with all three.
 *
 * Subpaths: `./schemas` (Guardian schemas and types) and `./errors`
 * (`GitHubError` and its code registry).
 *
 * @example
 * ```ts
 * import { GitHub } from '@tundraconnect/github';
 *
 * const client = new GitHub({
 *   auth: { type: 'BEARER', token: 'github_pat_xxxxxxxx' },
 * });
 *
 * const issue = await client.createIssue({
 *   repo: 'octocat/hello-world',
 *   title: 'Login page returns 500',
 *   labels: ['bug'],
 * });
 * console.log(issue.issueNumber, issue.url);
 * ```
 *
 * @module
 */

export {
  GitHub,
  type GitHubAuth,
  type GitHubOptions,
  type TestConnectionOptions,
  type VerifyWebhookOptions,
  type WebhookDelivery,
  type WebhookHeadersLike,
} from './GitHub.ts';

export * from './errors/mod.ts';

export * from './schema/mod.ts';
