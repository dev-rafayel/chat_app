import type { SearchUser } from '@/lib/types';

export type UserSearchProps = {
  onSelect: (user: SearchUser) => void;
};