import type { User } from '@/lib/types';

export type AuthState = {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  // opens the emailed activation link's token: activates and signs in
  activate: (token: string) => Promise<void>;
  // saves the name chosen on the welcome screen and updates `user`
  setDisplayName: (displayName: string) => Promise<void>;
  logout: () => Promise<void>;
};
