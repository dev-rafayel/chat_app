export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string; // access token
};

export type User = {
  id: string;
  username: string;
  email?: string; // returned by register
  displayName: string;
  avatarUrl: string | null;
};

export type AuthResponse = {
  user: User;
  accessToken: string;
};

export type MessageResponse = {
  message: string;
};

export type ResetCodeResponse = MessageResponse & {
  resendAfterSeconds: number; // wait this long before asking for another code
};
