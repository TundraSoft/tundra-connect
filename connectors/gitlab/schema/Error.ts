import { type BaseGuardian, Guardian } from '@guardian';

/**
 * GitLab's JSON error body. Most answers use `message`, which is a string, a
 * list, or an object of field names to problems. OAuth and scope failures use
 * `error` with `error_description`.
 */
export type ErrorSchema = {
  message?: unknown;
  error?: unknown;
  error_description?: string;
};

/** Guardian schema that validates an {@link ErrorSchema}. */
export const ErrorSchemaObject: BaseGuardian<ErrorSchema> = Guardian.object({
  message: Guardian.unknown().optional(),
  error: Guardian.unknown().optional(),
  error_description: Guardian.string().optional(),
}).passthrough().describe({
  title: 'GitLab error response',
  description: 'JSON error body returned by GitLab on 4xx and 5xx responses.',
});
