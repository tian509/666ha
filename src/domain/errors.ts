export type DomainErrorCode =
  | 'UNAUTHENTICATED'
  | 'VALIDATION_ERROR'
  | 'ADMIN_ONLY'
  | 'CANNOT_RESERVE_OWN'
  | 'NOT_BUYER'
  | 'NOT_PARTY'
  | 'LISTING_NOT_FOUND'
  | 'LISTING_QUOTA_EXCEEDED'
  | 'LISTING_NOT_AVAILABLE'
  | 'INVALID_STATE'
  | 'NOT_IMPLEMENTED';

export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
