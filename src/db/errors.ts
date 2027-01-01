export type DuplicateEntity = 'entry' | 'grammar' | 'tag';

export class DuplicateRecordError extends Error {
  readonly code = 'DUPLICATE_RECORD';

  constructor(
    readonly entity: DuplicateEntity,
    message: string,
  ) {
    super(message);
    this.name = 'DuplicateRecordError';
  }
}

export class RecordNotFoundError extends Error {
  readonly code = 'RECORD_NOT_FOUND';

  constructor(
    readonly entity: string,
    message: string,
  ) {
    super(message);
    this.name = 'RecordNotFoundError';
  }
}

export function isConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'ConstraintError'
  );
}

/** Converts IndexedDB unique-index errors into a typed error; rethrows anything else. */
export function rethrowConstraint(
  error: unknown,
  entity: DuplicateEntity,
  message: string,
): never {
  if (isConstraintError(error)) {
    throw new DuplicateRecordError(entity, message);
  }
  throw error;
}
