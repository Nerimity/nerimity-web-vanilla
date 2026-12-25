export interface RawExploreItem {
  id: string;
  serverId: string;
  createdAt: number;
  bumpedAt: number;
  description: string;
  bumpCount: number;
  pinnedAt?: number;
  lifetimeBumpCount: number;
  server?: RawServer & {
    _count: { serverMembers: number };
    createdBy: RawUser;
  };
  botPermissions?: number;
  botApplication?: {
    id: string;
    botUser: RawUser & {
      online: boolean;
      _count: {
        servers: number;
      };
    };
    creatorAccount: {
      user: RawUser;
    };
  };
}

export interface RawVoice {
  serverId?: string;
  channelId: string;
  userId: string;
}

export interface RawFriend {
  status: FriendStatus;
  createdAt: number;
  userId: string;
  recipient: RawUser;
}

export const FriendStatus = {
  SENT: 0,
  PENDING: 1,
  FRIENDS: 2,
  BLOCKED: 3,
};
export type FriendStatus = (typeof FriendStatus)[keyof typeof FriendStatus];

export const PostNotificationType = {
  LIKED: 0,
  REPLIED: 1,
  FOLLOWED: 2,
  REPOSTED: 3,
  MENTIONED: 4,
} as const;

export type PostNotificationType =
  (typeof PostNotificationType)[keyof typeof PostNotificationType];

export interface RawPostNotification {
  id: string;
  createdAt: number;
  type: PostNotificationType;
  by: RawUser;
  post?: RawPost;
}

export interface RawPostChoice {
  id: string;
  content: string;
  _count: { votedUsers: number };
}
export interface RawPostPoll {
  id: string;
  _count: { votedUsers: number };
  choices: RawPostChoice[];
  votedUsers: { pollChoiceId: string }[];
}
export interface RawPost {
  id: string;
  content?: string;
  attachments?: Array<Attachment>;
  deleted: boolean;
  block?: boolean;
  commentToId?: string;
  commentTo?: RawPost;
  createdBy: RawUser;
  embed?: RawMessageEmbed;
  createdAt: number;
  mentions: RawUser[];
  editedAt?: number;
  likedBy: { id: string }[]; // if you liked this post, array will not be empty
  reposts: { id: string; createdBy: { id: string; username: string } }[];
  repost?: RawPost;
  _count: { likedBy: number; comments: number; reposts: number };
  views: number;
  announcement?: any;
  pinned?: boolean;

  poll?: RawPostPoll;

  local?: {
    status: "creating" | "failed";
    attachmentProperty?: {
      file: File;
      image?: {
        width: number;
        height: number;
        src: string;
      };
    };
  };
}

export interface RawServerMember {
  id: string;
  userId: string;
  serverId: string;
  roleIds: string[];
  user: RawUser;
  nickname?: string;
  joinedAt: number;
  muteExpireAt?: number;
}

export interface RawServerRole {
  id: string;
  name: string;
  icon?: string;
  order: number;
  hexColor?: string;
  font?: number;
  createdById: string;
  permissions: number;
  serverId: string;
  hideRole: boolean;
  botRole?: boolean;
  applyOnJoin?: boolean;
}

export const ChannelType = {
  DM_TEXT: 0,
  SERVER_TEXT: 1,
  CATEGORY: 2,
} as const;

export type ChannelType = (typeof ChannelType)[keyof typeof ChannelType];
export interface RawChannel {
  id: string;
  serverId?: string;
  name?: string;
  type: ChannelType;
  icon?: string;
  categoryId?: string;
  order?: number;
  permissions?: ChannelPermissions[];
  lastMessagedAt?: number;
  slowModeSeconds?: number;
}

export interface RawWebhook {
  name: string;
  id: string;
  hexColor: string;
  avatar: string | null;
  channelId: string;
  serverId: string | null;
  createdById: string;
  createdAt: number;
}

export interface ChannelPermissions {
  permissions: number;
  roleId: string;
}

export interface RawServerFolder {
  id: string;
  serverIds: string[];
  color: string;
  name: string;
}

export interface RawBotCommand {
  botUserId: string;
  name: string;
  description: string | null;
  args: string | null;
  permissions: number | null;
}

export interface RawServer {
  id: string;
  name: string;
  hexColor: string;
  defaultChannelId: string;
  defaultRoleId: string;
  createdById: string;
  createdAt: number;
  clan?: ServerClan;
  avatar?: string;
  banner?: string;
  serverId: string;
  order?: number;
  customEmojis?: RawCustomEmoji[];
  verified?: boolean;
  systemChannelId?: string;
  _count: {
    welcomeQuestions: number;
  };
}

export const LastOnlineStatus = {
  HIDDEN: 0,
  FRIENDS: 1,
  FRIENDS_AND_SERVERS: 2,
} as const;

export type LastOnlineStatus =
  (typeof LastOnlineStatus)[keyof typeof LastOnlineStatus];

export interface RawUser {
  id: string;
  username: string;
  hexColor: string;
  avatar?: string;
  tag: string;
  profile?: Profile;
  banner?: string;
  bot?: boolean;
  joinedAt: number;
  badges: number;
  lastOnlineAt?: number;
  lastOnlineStatus?: LastOnlineStatus;
}

export interface RawNotice {
  id: string;
  type: 0;
  title: null;
  content: string;
  createdAt: number;
  createdBy: { username: string };
}

export interface RawUserPresence {
  status: number;
  userId: string;
  custom?: string;
  activities?: RawUserActivity[];
}

export interface RawUserActivity {
  action: string;
  name: string;
  startedAt: number;
  endsAt?: number;
  speed?: number;
  updatedAt?: number;

  imgSrc?: string;
  title?: string;
  subtitle?: string;
  link?: string;
  emoji?: string;
}

export interface RawCustomEmoji {
  id: string;
  gif: boolean;
  name: string;
  webp: boolean;
}

export interface RawInbox {
  id: string;
  channelId: string;
  closed: boolean;
  createdAt: number;
  createdById: string;
  lastSeen: number;
  recipient: RawUser;
  recipientId: string;
}

// interface CustomEmoji {
//   id: string;
// }

export interface Profile {
  clan?: ServerClan;
  bgColorOne?: string;
  bgColorTwo?: string;
  bio?: string;
  font?: number;
  primaryColor?: string;
}

export interface ServerClan {
  icon: string;
  serverId: string;
  tag: string;
}

export const MessageType = {
  CONTENT: 0,
  JOIN_SERVER: 1,
  LEAVE_SERVER: 2,
  KICK_USER: 3,
  BAN_USER: 4,
  CALL_STARTED: 5,
  BUMP_SERVER: 6,
  PINNED_MESSAGE: 7,
};
export type MessageType = (typeof MessageType)[keyof typeof MessageType];

export interface RawMessage {
  id: string;
  content?: string;
  channelId: string;
  createdBy: RawUser & { avatarUrl?: string };
  createdAt: number;
  editedAt?: number;
  mentions?: RawUser[];
  attachments?: Attachment[];
  embed?: RawMessageEmbed;
  htmlEmbed?: HtmlNode | HtmlNode[];
  mentionReplies?: boolean;
  replyMessages?: RawReplyMessage[];
  type: MessageType;
  reactions?: RawMessageReaction[];
  quotedMessages: Partial<RawMessage>[];
  roleMentions: RawServerRole[];
  silent?: boolean;
  webhookId?: string;
  pinned?: boolean;
}

export interface RawReminder {
  id: string;
  message?: RawMessage;
  post?: RawPost;
  channelId?: string;
  createdAt: number;
  remindAt: number;
}

export interface HtmlNode {
  tag: string;
  attributes: Record<string, string> | null;
  content: (HtmlNode | string)[];
}

export interface RawMessageReaction {
  id: string;
  name: string;
  emojiId: string;
  gif: boolean;
  webp: boolean;
  messageId: string;
  reacted: boolean;
  count: number;
}

export interface RawApplication {
  id: string;
  name: string;
  description?: string;
  avatar?: string;

  botUserId?: string;
  botUser?: RawUser;

  creatorAccount?: {
    user: RawUser;
  };
  creatorAccountId: string;
  createdAt: number;
  redirectUris: string[];
  clientSecret?: string;
}

export type UserConnectionProvider = "GOOGLE" | "GOOGLE_DRIVE";
export interface RawUserConnection {
  id: string;
  provider: UserConnectionProvider;
  connectedAt: number;
}

export interface PartialMessage {
  id: string;
  content?: string;
  createdAt: number;
  createdBy: RawUser;
  attachments?: Attachment[];
}
export interface RawReplyMessage {
  replyToMessage?: PartialMessage;
}

export interface RawMessageEmbed {
  title?: string;
  type?: string;
  description?: string;
  url: string;
  origUrl?: string;
  imageUrl?: string;
  imageWidth?: number;
  animated?: boolean;
  imageHeight?: number;
  imageMime?: string;
  themeColor?: string;

  video?: boolean;
  largeImage?: boolean;

  // for youtube
  uploadDate: string;
  channelName: string;
  viewCount: number;
  domain: string;
}

export interface FullAttachment {
  id: string;
  channelId: null | string;
  createdAt: number;
  duration: null | number;
  expireAt: null | number;
  fileId: null | string;
  filesize: number;
  height: null | number;
  width: null | number;
  messageId: null | string;
  mime: string;
  path: string;
  postId: null | string;
  provider: "local" | "google_drive";
  serverId: null | string;
}
export interface Attachment {
  id: string;
  path?: string;
  mime?: string;

  width?: number;
  height?: number;
  filesize?: number;
  expireAt?: number;
}

export interface RawMessageMention {
  channelId: string;
  serverId?: string;
  count: number;
  mentionedBy: RawUser;
}

export const NotificationMode = {
  ALL: 0,
  MENTIONS_ONLY: 1,
  MUTE: 2,
} as const;

export type NotificationMode =
  (typeof NotificationMode)[keyof typeof NotificationMode];

export interface RawUserNotificationSettings {
  notificationSoundMode: NotificationMode;
  notificationPingMode: NotificationMode;
  serverId?: string;
  channelId?: string;
}

export interface RawExploreItem {
  id: string;
  serverId: string;
  createdAt: number;
  bumpedAt: number;
  description: string;
  bumpCount: number;
  pinnedAt?: number;
  lifetimeBumpCount: number;
  server?: RawServer & {
    _count: { serverMembers: number };
    createdBy: RawUser;
  };
  botPermissions?: number;
  botApplication?: {
    id: string;
    botUser: RawUser & {
      online: boolean;
      _count: {
        servers: number;
      };
    };
    creatorAccount: {
      user: RawUser;
    };
  };
}

export const InventoryItemType = {
  Badge: "badge",
} as const;

export interface RawInventoryItem {
  id: string;
  itemType: (typeof InventoryItemType)[keyof typeof InventoryItemType];
  userId: string;
  itemId: string;
  acquiredAt: number;
}

export interface RawServerWelcomeQuestion {
  id: string;
  title: string;
  multiselect: boolean;
  answers: RawServerWelcomeAnswer[];
  createdAt?: number;
  order: number;
}

export interface RawServerWelcomeAnswer {
  id: string;
  title: string;
  roleIds: string[];
  createdAt?: number;
  answered: boolean;
  questionId: string;
  order: number;
  _count: { answeredUsers: number };
}
