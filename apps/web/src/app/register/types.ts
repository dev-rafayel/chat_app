export type RegisterField = 'username' | 'displayName' | 'password';

export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;
