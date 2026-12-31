import { type BaseGuardian, Guardian } from '@guardian';

/** Gitea's JSON error body. */
export type ErrorSchema = {
  /** What went wrong. */
  message: string;
  /** Underlying problems, on some answers. */
  errors?: unknown[] | null;
  /** Link to the API documentation. */
  url?: string;
};

/** Guardian schema that validates an {@link ErrorSchema}. */
export const ErrorSchemaObject: BaseGuardian<ErrorSchema> = Guardian.object({
  message: Guardian.string(),
  errors: Guardian.array(Guardian.unknown()).nullable().optional(),
  url: Guardian.string().optional(),
}).passthrough().describe({
  title: 'Gitea error response',
  description: 'JSON error body returned by Gitea on 4xx and 5xx responses.',
});
