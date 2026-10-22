import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { catchError, from, mergeMap, Observable, of, throwError } from 'rxjs';
import { AuthenticatedRequest } from '../auth/auth-user';
import { DomainError } from '../errors/domain-error';
import { isValidIdempotencyKey, requestFingerprint } from './idempotency';
import { IdempotencyStore } from './idempotency.store';

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
export const REPLAYED_HEADER = 'Idempotent-Replayed';

type UploadedFiles = Express.Multer.File[] | Record<string, Express.Multer.File[]> | undefined;

/**
 * Prise en charge de l'en-tête Idempotency-Key sur une route de création : une requête renvoyée
 * (réseau coupé avant la réponse) reçoit la réponse de la première, sans seconde création.
 * À placer après l'intercepteur d'upload : l'empreinte couvre le contenu des fichiers.
 * Sans en-tête, la route se comporte comme avant.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly store: IdempotencyStore) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest & { file?: Express.Multer.File }>();
    const key = request.get(IDEMPOTENCY_HEADER);
    if (key === undefined || !request.user) return next.handle();
    if (!isValidIdempotencyKey(key)) throw invalidKey();

    const response = http.getResponse<Response>();
    const begun = await this.store.begin(
      { userId: request.user.id, route: routeOf(request), key },
      requestFingerprint(request.body, filesOf(request)),
    );
    switch (begun.decision) {
      case 'REPLAY':
        response.status(begun.status);
        response.setHeader(REPLAYED_HEADER, 'true');
        return of(begun.body);
      case 'IN_PROGRESS':
        throw inProgress();
      case 'MISMATCH':
        throw reused();
    }
    return next.handle().pipe(
      mergeMap((body: unknown) =>
        from(this.store.complete(begun.id, response.statusCode, body)).pipe(
          mergeMap(() => of(body)),
        ),
      ),
      catchError((error: unknown) =>
        from(this.store.abandon(begun.id)).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }
}

const routeOf = (request: Request) =>
  `${request.method} ${request.baseUrl}${request.path}`.slice(0, 200);

function filesOf(
  request: Request & { file?: Express.Multer.File; files?: UploadedFiles },
): Buffer[] {
  const files = request.files;
  const all = [
    ...(request.file ? [request.file] : []),
    ...(Array.isArray(files) ? files : Object.values(files ?? {}).flat()),
  ];
  return all.map((file) => file.buffer).filter((buffer): buffer is Buffer => !!buffer);
}

const invalidKey = () =>
  new DomainError(
    'IDEMPOTENCY_KEY_INVALID',
    'En-tête Idempotency-Key invalide : 1 à 100 caractères parmi lettres, chiffres, « - », « _ », « : » et « . ».',
    HttpStatus.BAD_REQUEST,
  );

const inProgress = () =>
  new DomainError(
    'IDEMPOTENCY_REQUEST_IN_PROGRESS',
    'Cette demande est déjà en cours de traitement. Patientez quelques secondes puis réessayez.',
    HttpStatus.CONFLICT,
  );

const reused = () =>
  new DomainError(
    'IDEMPOTENCY_KEY_REUSED',
    'Cette clé a déjà servi pour une autre demande. Générez une nouvelle clé.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );
