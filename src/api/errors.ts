export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TEXT: Record<string, string> = {
  UNREACHABLE: 'The Simurgh server isn’t responding. Check that it’s running, then try again.',
  UNAUTHORIZED: 'Your session has ended. Sign in again to carry on.',
  ACCESS_DENIED: 'Your account doesn’t have permission to do this.',
  INVALID_CREDENTIALS: 'The username or password is incorrect.',
  ACCOUNT_NOT_ACTIVE: 'This account isn’t active. Ask your administrator to activate it.',
  USER_NOT_FOUND: 'This user no longer exists.',
  USERNAME_ALREADY_EXISTS: 'This username is already taken.',
  EMAIL_ALREADY_EXISTS: 'Another user already has this email.',
  LAST_ADMIN: 'This is the last active administrator. Make someone else an administrator first.',
  ROLE_NOT_FOUND: 'This role no longer exists.',
  ROLE_ALREADY_EXISTS: 'Another role already has this name or code.',
  SYSTEM_ROLE_MODIFICATION: 'System roles can’t be changed or deleted.',
  PERMISSION_NOT_FOUND: 'This permission no longer exists.',
  PERMISSION_ALREADY_EXISTS: 'Another permission already has this name or code.',
  SYSTEM_PERMISSION_MODIFICATION: 'System permissions can’t be changed or deleted.',
  SESSION_NOT_FOUND: 'This device is already signed out.',
  INTERNAL_SERVER_ERROR: 'Something went wrong on the server. Try again, or check the simurgh-core log.',
};

/** What to show for an error. `specific` replaces the text of a code where the screen knows more. */
export function errorText(error: unknown, specific: Record<string, string> = {}): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Reload the page and try again.';
  return specific[error.code] ?? TEXT[error.code] ?? (error.message || 'The request failed. Try again.');
}

/** Splits "email: must be valid, username: too short" into one message per field. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  if (error.code === 'USERNAME_ALREADY_EXISTS') return { username: errorText(error) };
  if (error.code === 'EMAIL_ALREADY_EXISTS') return { email: errorText(error) };
  if (error.code !== 'VALIDATION_ERROR') return {};

  const fields: Record<string, string> = {};
  for (const part of error.message.split(/, (?=\w+: )/)) {
    const match = /^(\w+): (.+)$/.exec(part);
    if (match?.[1] && match[2]) fields[match[1]] = match[2][0]?.toUpperCase() + match[2].slice(1) + '.';
  }
  return fields;
}
