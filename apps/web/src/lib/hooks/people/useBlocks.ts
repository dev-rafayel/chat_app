import { blockUser, getBlocks, unblockUser } from '../../api';
import { useUserIdSet } from './useUserIdSet';

// module-level: the same object every render (the load effect depends on it)
const BLOCKS_API = {
  name: 'blocks',
  load: getBlocks,
  add: blockUser,
  remove: unblockUser,
};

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
