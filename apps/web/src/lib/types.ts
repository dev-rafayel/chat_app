export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string; // access token
};

export type User = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type AuthResponse = {
  user: User;
  accessToken: string;
};
