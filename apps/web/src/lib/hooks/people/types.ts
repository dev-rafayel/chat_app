// Types used only by lib/hooks/people

// the server calls behind one list of user ids (favorites, blocks)
export type UserIdSetApi = {
  name: string; // for the logs
  load: (token: string) => Promise<{ userIds: string[] }>;
  add: (token: string, userId: string) => Promise<void>;
  remove: (token: string, userId: string) => Promise<void>;
};
