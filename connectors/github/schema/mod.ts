/**
 * Guardian schemas behind `@tundraconnect/github`: the arguments each method
 * accepts, the GitHub objects it reads, and the types it returns.
 *
 * `<Name>RequestSchema` types are method arguments, `<Name>ResourceSchema`
 * types are GitHub's own objects, and the plain names (`Issue`, `Comment`,
 * `Label`, ...) are the results, which have the same shape in the GitHub,
 * GitLab and Gitea connects.
 *
 * @example
 * ```ts
 * import { CreateIssueRequestSchemaObject } from '@tundraconnect/github/schemas';
 *
 * declare const input: unknown; // e.g. a form or a queue message
 * const [error, value] = CreateIssueRequestSchemaObject.safeParse(input);
 * if (error) console.error(error.message);
 * else console.log(value);
 * ```
 *
 * @module
 */

export * from './Common.ts';
export * from './Error.ts';
export * from './Issue.ts';
export * from './Comment.ts';
export * from './Label.ts';
export * from './Repository.ts';
export * from './PullRequest.ts';
export * from './Webhook.ts';
