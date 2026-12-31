/**
 * Guardian schemas behind `@tundraconnect/gitlab`: the arguments each method
 * accepts, the GitLab objects it reads, and the types it returns.
 *
 * `<Name>RequestSchema` types are method arguments, `<Name>ResourceSchema`
 * types are GitLab's own objects, and the plain names (`Issue`, `Comment`,
 * `Label`, ...) are the results, which have the same shape in the GitHub,
 * GitLab and Gitea connects.
 *
 * @example
 * ```ts
 * import { CreateIssueRequestSchemaObject } from '@tundraconnect/gitlab/schemas';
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
export * from './MergeRequest.ts';
export * from './Webhook.ts';
