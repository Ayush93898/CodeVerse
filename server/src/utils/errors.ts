export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, code = 'NOT_FOUND') {
    super(message, 404, code);
  }
}

export class GitHubError extends AppError {
  constructor(message: string, statusCode = 502, code = 'GITHUB_ERROR') {
    super(message, statusCode, code);
  }
}

export class GroqConfigError extends AppError {
  constructor(message: string, code = 'GROQ_CONFIG_ERROR') {
    super(message, 503, code);
  }
}

export class GroqServiceError extends AppError {
  constructor(message: string, statusCode = 502, code = 'GROQ_SERVICE_ERROR') {
    super(message, statusCode, code);
  }
}
