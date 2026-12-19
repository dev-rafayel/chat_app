import { useUserIdSet } from './useUserIdSet';
import { BLOCKS_API } from './constants';

// People you blocked. The server enforces it (no messages, no online
// status, no typing between you); this only shows it.
export function useBlocks(token: string | null) {
  const { ids, set } = useUserIdSet(token, BLOCKS_API);
  return {
    ids,
    block: (userId: string) => set(userId, true),
    unblock: (userId: string) => set(userId, false),
  };
}
