export type RegisterField =
  | 'username'
  | 'email'
  | 'phone'
  | 'password'
  | 'confirmPassword';

export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;
