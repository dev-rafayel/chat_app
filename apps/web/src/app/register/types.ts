export type RegisterField = 'username' | 'displayName' | 'email' | 'password';

export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;
