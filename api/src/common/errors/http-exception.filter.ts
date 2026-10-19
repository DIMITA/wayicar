import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { DomainError } from './domain-error';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toBody(exception);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof DomainError) {
      return {
        statusCode: exception.status,
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Une erreur inattendue est survenue. Veuillez réessayer.',
    };
  }

  private fromHttpException(exception: HttpException): ErrorBody {
    const statusCode: HttpStatus = exception.getStatus();
    const response = exception.getResponse();
    if (
      statusCode === HttpStatus.BAD_REQUEST &&
      typeof response === 'object' &&
      'message' in response
    ) {
      const messages = ([] as string[]).concat(
        (response as { message: string | string[] }).message,
      );
      return {
        statusCode,
        code: 'VALIDATION_FAILED',
        message: messages.join(' '),
      };
    }
    if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
      return {
        statusCode,
        code: 'RATE_LIMITED',
        message: 'Trop de requêtes. Veuillez patienter avant de réessayer.',
      };
    }
    return {
      statusCode,
      code: HttpStatus[statusCode] ?? 'HTTP_ERROR',
      message: exception.message,
    };
  }
}
