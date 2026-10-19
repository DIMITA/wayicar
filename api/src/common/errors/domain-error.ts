import { HttpStatus } from '@nestjs/common';

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const notFound = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.NOT_FOUND);
export const conflict = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.CONFLICT);
export const forbidden = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.FORBIDDEN);
export const unauthorized = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.UNAUTHORIZED);
export const tooManyRequests = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.TOO_MANY_REQUESTS);
