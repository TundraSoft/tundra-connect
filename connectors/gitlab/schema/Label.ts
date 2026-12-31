import { type BaseGuardian, Guardian } from '@guardian';
import { LabelNameSchemaObject, RepoSchemaObject } from './Common.ts';

/** GitLab's own label object. Fields not listed here are kept. */
export type LabelResourceSchema = {
  id: number;
  name: string;
  color: string;
  description?: string | null;
};

/** Guardian schema that validates a {@link LabelResourceSchema}. */
export const LabelResourceSchemaObject: BaseGuardian<LabelResourceSchema> =
  Guardian.object({
    id: Guardian.number().strict(),
    name: Guardian.string(),
    color: Guardian.string(),
    description: Guardian.string().nullable().optional(),
  }).passthrough();

/** A label, in the shape shared by the forge connects. */
export type Label = {
  name: string;
  /** Always `#` plus six lowercase hex digits. */
  color: string;
  description: string | null;
};

/** One page of labels. */
export type LabelPage = {
  labels: Label[];
  /** Pass as `cursor` for the next page; absent on the last one. */
  nextCursor?: string;
};

/** Arguments to create a label. */
export type CreateLabelRequestSchema = {
  /** Project path (`group/project`, nested groups too) or numeric id. */
  repo: string;
  name: string;
  /** Six hex digits, with or without `#`. Defaults to `#ededed`. */
  color?: string;
  description?: string;
};

/** Guardian schema that validates a {@link CreateLabelRequestSchema}. */
export const CreateLabelRequestSchemaObject: BaseGuardian<
  CreateLabelRequestSchema
> = Guardian.object({
  repo: RepoSchemaObject,
  name: LabelNameSchemaObject,
  color: Guardian.string().pattern(
    /^#?[0-9a-fA-F]{6}$/,
    'must be six hex digits, e.g. #d73a4a',
  ).optional(),
  description: Guardian.string().optional(),
});
