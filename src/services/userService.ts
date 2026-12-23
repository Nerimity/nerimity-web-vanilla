import type {
  Profile,
  RawBotCommand,
  RawInventoryItem,
  RawMessage,
  RawPost,
  RawServer,
  RawUser,
  RawUserPresence,
} from "../Types";
import { request } from "./request";

interface GetUserDetailsOpts {
  userId: string;
  includePinnedPosts?: boolean;
  token?: string | null;
}

export type UserDetails = {
  block: boolean;
  suspensionExpiresAt?: number | null;
  followsYou: boolean;
  hideFollowers: boolean;
  hideFollowing: boolean;
  profile?: Profile;
  mutualFriendIds: string[];
  mutualServerIds: string[];
  pinnedPosts: RawPost[];
  latestPost?: RawPost;
  user: RawUser & {
    application?: {
      botCommands?: RawBotCommand[];
      creatorAccount: {
        user: {
          username: string;
          tag: string;
          id: string;
          avatar?: string;
          badges: number;
          hexColor: string;
        };
      };
    };
    following: any[];
    followers: any[];
    _count: {
      followers: number;
      following: number;
      likedPosts: number;
      posts: number;
    };
  };
};

export const getUserDetails = async (opts: GetUserDetailsOpts) => {
  return request<UserDetails>(`/users/${opts.userId}`, {
    method: "GET",
    useToken: opts.token,
    params: {
      includePinnedPosts: opts.includePinnedPosts,
    },
  });
};
export const userLogout = async () => {
  return request<any>(`/users/logout`, {
    method: "DELETE",
    useToken: true,
  });
};

export async function updatePresence(presence: Partial<RawUserPresence>) {
  return request("/users/presence", {
    method: "POST",
    body: presence,
    useToken: true,
  });
}

export async function followUser(userId: string) {
  return request(`/users/${userId}/follow`, {
    method: "POST",
    useToken: true,
  });
}

export async function unfollowUser(userId: string) {
  return request(`/users/${userId}/follow`, {
    method: "DELETE",
    useToken: true,
  });
}

export async function dismissNotice(noticeId: string) {
  return request(`/users/notices/${noticeId}`, {
    method: "DELETE",
    useToken: true,
  });
}

export interface UpdateUserOptions {
  email?: string;
  username?: string;
  avatarId?: string;
  bannerId?: string;
  tag?: string;
  password?: string;
  newPassword?: string;
  bio?: string | null;
  clanServerId?: string | null;
  bgColorOne?: string | null;
  bgColorTwo?: string | null;
  primaryColor?: string | null;
  font?: number | null;
  socketId?: string;
  dmStatus?: number;
  friendRequestStatus?: number;
  lastOnlineStatus?: number;
  hideFollowers?: boolean;
  hideFollowing?: boolean;
}

export async function updateUser(
  body: UpdateUserOptions,
  token?: string | null,
) {
  return request<{ user: any; newToken?: string }>(`/users`, {
    method: "POST",
    useToken: token || true,
    body,
  });
}

export async function postResetPassword(email: string) {
  return request<{ message: string }>(`/users/reset-password/send-code`, {
    method: "POST",
    useToken: true,
    body: { email },
  });
}

export const getUserChannelNotice = async (token?: string | null) => {
  return request<{ notice: { content: string } }>(`/users/channel-notice`, {
    useToken: token || true,
    method: "GET",
  });
};
export const updateUserChannelNotice = async (
  content: string,
  token?: string | null,
) => {
  return request<{ notice: { content: string } }>(`/users/channel-notice`, {
    useToken: token || true,
    method: "PUT",
    body: { content },
  });
};
export const deleteUserChannelNotice = async (token?: string | null) => {
  return request<{ notice: { content: string } }>(`/users/channel-notice`, {
    useToken: token || true,
    method: "DELETE",
  });
};
export const deleteAccount = async (opts: {
  password: string;
  deleteContent: boolean;
}) => {
  return request(`/users/delete-account`, {
    useToken: true,
    method: "DELETE",
    body: opts,
  });
};

export const DeviceType = {
  Browser: 0,
  Desktop: 1,
  Mobile: 2,
} as const;

export type DeviceTypeId = (typeof DeviceType)[keyof typeof DeviceType];

export interface UserSession {
  lastSeenAt: number;
  location: string;
  sessionId: string;
  deviceType: DeviceTypeId;
}
export const getSessions = async () => {
  return request<UserSession[]>(`/users/sessions`, {
    useToken: true,
    method: "GET",
  });
};

export const destroySession = async (password: string, sessionId?: string) => {
  return request(`/users/sessions/${sessionId || ""}`, {
    useToken: true,
    body: { password },
    method: "DELETE",
  });
};
export const getInventory = async () => {
  return request<RawInventoryItem[]>(`/users/inventory`, {
    useToken: true,
    method: "GET",
  });
};
export const toggleBadge = async (bit: number) => {
  return request<{ badges: number }>(`/users/badges/toggle`, {
    useToken: true,
    body: { bit },
    method: "POST",
  });
};
export const getFollowingUsers = async (userId: string) => {
  return request<RawUser[]>(`/users/${userId}/following`, {
    useToken: true,
    method: "GET",
  });
};
export const getFollowers = async (userId: string) => {
  return request<RawUser[]>(`/users/${userId}/followers`, {
    useToken: true,
    method: "GET",
  });
};

export const blockUser = (userId: string) => {
  return request(`/users/${userId}/block`, {
    method: "POST",
    useToken: true,
  });
};

export const unblockUser = (userId: string) => {
  return request(`/users/${userId}/block`, {
    method: "DELETE",
    useToken: true,
  });
};

export const sendEmailConfirmCode = () => {
  return request("/users/emails/verify/send-code", {
    method: "POST",
    useToken: true,
  });
};

export const verifyEmailConfirmCode = (code: string) => {
  return request<{ status: boolean }>("/users/emails/verify", {
    params: { code },
    method: "POST",
    useToken: true,
  });
};

export interface SearchUserResult {
  avatar: string;
  badges: number;
  hexColor: string;
  id: string;
  tag: string;
  username: string;
}
export const searchUser = (query: string) => {
  return request<SearchUserResult[]>("/users/search", {
    params: { q: query },
    method: "GET",
    useToken: true,
  });
};

export interface RawUserNotification {
  message: RawMessage;
  server: RawServer;
}

export const getUserNotifications = () => {
  return request<RawUserNotification[]>("/users/notifications", {
    method: "GET",
    useToken: true,
  });
};

interface PostNotificationSettings {
  notificationSoundMode?: number | null;
  notificationPingMode?: number | null;
  serverId?: string;
  channelId?: string;
}
export const postNotificationSettings = (update: PostNotificationSettings) => {
  return request("/users/notifications", {
    method: "POST",
    useToken: true,
    body: update,
  });
};

export function createGoogleAccountLink(login?: boolean) {
  return request<string>(`/connections/google/create-link`, {
    params: login ? { login } : undefined,
    method: "GET",
    text: true,
    useToken: true,
  });
}
export function unlinkGoogleAccount() {
  return request<string>("/connections/google/unlink-account", {
    method: "POST",
    useToken: true,
  });
}
