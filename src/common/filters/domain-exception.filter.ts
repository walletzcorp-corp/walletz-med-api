import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { DomainError } from '../errors/domain-error';
import { InvalidTransitionError } from '../errors/common.errors';

const STATUS_BY_CODE: Record<string, HttpStatus> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  NOT_CONFIGURED: HttpStatus.NOT_IMPLEMENTED,
};

/** Traduz erros de domínio (sem conhecimento de HTTP) para respostas JSON padronizadas. */
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  /** Converte o código do erro em status HTTP e devolve corpo { statusCode, error, message }. */
  catch(error: DomainError, host: ArgumentsHost) {
    const status = STATUS_BY_CODE[error.code] ?? HttpStatus.BAD_REQUEST;
    const body: Record<string, unknown> = {
      statusCode: status,
      error: error.name,
      message: error.message,
    };
    if (error instanceof InvalidTransitionError && error.pending.length > 0) {
      body.pending = error.pending;
    }
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
