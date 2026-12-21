// Types used only by the common components

// anything with a name to show: the logged-in User or a SearchUser
export type UserLabelProps = {
  user: { displayName: string | null; username: string };
};

// avatar + name + @username (your row in Settings, a row in Favorites)
export type PersonInfoProps = {
  user: {
    id: string; // picks the avatar color
    displayName: string | null;
    username: string;
    avatarUrl?: string | null;
  };
  subtitle?: string; // under the name; @username if not given
};
