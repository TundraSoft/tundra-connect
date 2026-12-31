import { type BaseGuardian, Guardian } from '@guardian';

/** GitHub's JSON error body. */
export type ErrorSchema = {
  /** What went wrong. */
  message: string;
  /** Per-field problems on a 422: objects, or plain strings. */
  errors?: unknown[];
  /** Link to the documentation of the endpoint. */
  documentation_url?: string;
};

/** Guardian schema that validates an {@link ErrorSchema}. */
export const ErrorSchemaObject: BaseGuardian<ErrorSchema> = Guardian.object({
  message: Guardian.string(),
  errors: Guardian.array(Guardian.unknown()).optional(),
  documentation_url: Guardian.string().optional(),
}).passthrough().describe({
  title: 'GitHub error response',
  description: 'JSON error body returned by GitHub on 4xx and 5xx responses.',
});
