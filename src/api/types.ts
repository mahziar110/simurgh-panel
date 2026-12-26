export type UserStatus = 'ACTIVE' | 'LOCKED' | 'PENDING' | 'DISABLED';

export interface User {
  id: string;
  username: string;
  email: string | null;
  firstname: string | null;
  lastname: string | null;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

/** Roles and permissions come back in the same shape. */
export interface Role {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Permission = Role;

export interface Session {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  userAgent: string | null;
  ipAddress: string | null;
  current: boolean;
}

export interface CurrentUser {
  user: User;
  permissions: string[];
}

export interface TokenResponse {
  tokenType: string;
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string;
}

export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface NewUser {
  username: string;
  email: string;
  firstname?: string;
  lastname?: string;
  password: string;
}

export type UserChanges = Partial<Pick<NewUser, 'username' | 'email' | 'firstname' | 'lastname'>>;

/** The body for creating or changing a role or a permission. */
export interface NamedInput {
  name: string;
  code: string;
  description: string;
}
