// Constants used only by lib/hooks/people
import {
  blockUser,
  getBlocks,
  unblockUser,
  addFavorite,
  getFavorites,
  removeFavorite,
} from '@/lib/api';

// module-level: the same object every render (the load effect depends on it)

export const BLOCKS_API = {
  name: 'blocks',
  load: getBlocks,
  add: blockUser,
  remove: unblockUser,
};

// module-level: the same object every render (the load effect depends on it)
export const FAVORITES_API = {
  name: 'favorites',
  load: getFavorites,
  add: addFavorite,
  remove: removeFavorite,
};
