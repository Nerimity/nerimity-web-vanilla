// TODO: On server join event, if its a bot, flush bot commands cache for that server.

import { isMentioned } from "../components/message-pane/utils";
import { accountStore, type CurrentUser } from "../store/accountStore";
import { channelStore } from "../store/channelStore";
import { friendStore } from "../store/friendStore";
import { inboxStore } from "../store/inboxStore";
import { messageMentionStore } from "../store/messageMentionStore";
import { messageStore } from "../store/messageStore";
import { serverMemberStore } from "../store/serverMemberStore";
import { serverRoleStore } from "../store/serverRoleStore";
import { serverStore } from "../store/serverStore";
import {
  userPresenceStore,
  UserPresenceType,
} from "../store/userPresenceStore";
import { userStore } from "../store/userStore";
import { voiceStore } from "../store/voiceStore";
import {
  ChannelType,
  FriendStatus,
  MessageType,
  type RawChannel,
  type RawCustomEmoji,
  type RawFriend,
  type RawInbox,
  type RawMessage,
  type RawNotice,
  type RawReminder,
  type RawServer,
  type RawServerFolder,
  type RawServerMember,
  type RawServerRole,
  type RawUser,
  type RawUserActivity,
  type RawUserConnection,
  type RawUserNotificationSettings,
  type RawUserPresence,
  type RawVoice,
  type ServerClan,
} from "../Types";
import {
  createCustomEmojiLoader,
  loadCustomEmojisFromServers,
  removeEmojisByServerId,
} from "../utils/emojis";
import { storeEmitter } from "../utils/EventEmitter";
import { handleMessageNotifications } from "../utils/notifications";
import { router } from "../utils/router";
import { decompressInWorker } from "../utils/zstdClient";
import { socket } from "./socket";

const handlers: Record<string, (payload: any) => void> = {
  "channel:typing": onTyping,
  "user:authenticated": onAuthenticated,
  "user:updated": onUserUpdated,
  "user:updatedSelf": onUserSelfUpdated,
  "user:authenticate_error": onAuthError,
  "user:presence_update": onUserPresenceUpdate,
  "user:notice_created": onNoticeCreated,
  "message:created": onMessageCreated,
  "message:deleted": onMessageDeleted,
  "message:updated": onMessageUpdated,
  "message:mark_unread": onMessageMarkUnread,
  "notification:dismissed": onNotificationDismissed,
  "server:members_fetched": onServerMembersFetched,
  "inbox:opened": onInboxOpened,
  "inbox:closed": onInboxClosed,
  "user:notification_settings_update": onNotificationSettingsUpdate,
  "server:joined": onServerJoined,
  "server:channel_created": onServerChannelCreated,
  "server:channel_updated": onServerChannelUpdated,
  "server:channel_permissions_updated": onServerChannelPermissionsUpdated,
  "server:channel_order_updated": onServerChannelOrderUpdated,
  "server:role_updated": onServerRoleUpdated,
  "server:role_created": onServerRoleCreated,
  "server:role_order_updated": onServerRoleOrderUpdated,
  "server:member_updated": onServerMemberUpdated,
  "server:member_joined": onServerMemberJoined,
  "server:member_left": onServerMemberLeft,
  "server:role_deleted": onServerRoleDeleted,
  "server:channel_deleted": onServerChannelDeleted,
  "server:updated": onServerUpdated,
  "server:clan_updated": onServerClanUpdated,
  "server:left": onServerLeft,
  "message:reaction_added": onMessageReactionAdded,
  "message:reaction_removed": onMessageReactionRemoved,
  "server:emoji_add": onServerEmojiAdded,
  "server:emoji_remove": onServerEmojiRemoved,
  "server:emoji_update": onServerEmojiUpdated,
  "server:order_updated": onServerOrderUpdate,
  "server:folder_updated": onServerFolderUpdate,
  "server:folder_created": onServerFolderCreate,
  "friend:request_sent": onFriendRequest,
  "friend:request_pending": onFriendRequest,
  "friend:request_accepted": onFriendRequestAccept,
  "friend:removed": onFriendRemove,
  "user:blocked": onUserBlocked,
  "user:unblocked": onUserUnblocked,

  "user:reminder_remove": onReminderRemove,
  "user:reminder_add": onReminderAdd,
  "user:reminder_update": onReminderUpdate,

  "user:connection_removed": onUserConnectionRemoved,
  "user:connection_added": onUserConnectionAdded,
  "voice:user_joined": onVoiceJoined,
  "voice:user_left": onVoiceLeft,
  "voice:signal_received": onVoiceSignal,
};

const dispatch = (event: string, payload: any) => {
  const handler = handlers[event];
  if (!handler) {
    console.warn("Unhandled socket event:", event, payload);
    return;
  }
  try {
    handler(payload);
  } catch (err) {
    console.error("Socket handler failed:", event, err);
  }
};

let tail: Promise<void> = Promise.resolve();
let pending = 0;

export const socketEventHandler = (event: string, payload: any) => {
  const decoded =
    payload instanceof ArrayBuffer ? decompressInWorker(payload) : undefined;

  if (!decoded && pending === 0) {
    dispatch(event, payload);
    return;
  }

  if (decoded) decoded.catch(() => {});
  pending++;
  tail = tail.then(async () => {
    try {
      dispatch(event, decoded ? await decoded : payload);
    } catch (err) {
      console.error("Socket event decode failed:", event, err);
    } finally {
      pending--;
    }
  });
};

const showWarnModal = async () => {
  if (!accountStore.currentUser?.notices.length) return;
  const { createWarnModal } =
    await import("../components/modals/createWarnModal");

  createWarnModal();
};

async function onAuthError(payload: any) {
  console.error("Auth Error", payload);
  accountStore.setAuthError(payload);
  const { createAuthErrorModal } =
    await import("../components/modals/createAuthErrorModal");
  createAuthErrorModal();
}

function onAuthenticated(payload: any) {
  voiceStore.setVoiceUsers(payload.voiceChannelUsers);
  accountStore.setNotificationSettings(payload.notificationSettings);
  channelStore.setChannels(payload.channels);
  channelStore.setLastSeenChannelIds(payload.lastSeenServerChannelIds);
  inboxStore.setInboxes(payload.inbox);
  userStore.addUser(payload.user);
  serverStore.setServers(payload.servers, payload.currentServerId);
  serverMemberStore.setServerMembers(payload.serverMembers);
  serverRoleStore.setRoles(payload.serverRoles);
  userPresenceStore.setPresences(payload.presences);
  messageMentionStore.setMentions(payload.messageMentions);
  accountStore.setCurrentUser(payload.user);
  friendStore.setFriends(payload.friends);

  loadCustomEmojisFromServers(payload.servers);

  channelStore.notificationsMemo.rerun();
  serverStore.notificationsMemo.rerun();
  accountStore.setAuthenticated(true);
  accountStore.setSessionId(payload.sessionId);

  showWarnModal();
  voiceStore.rejoinCall();
}

function onUserPresenceUpdate(payload: {
  userId: string;
  status?: (typeof UserPresenceType)[keyof typeof UserPresenceType];
  custom?: string;
  activities?: RawUserActivity[];
}) {
  if (payload.status === UserPresenceType.OFFLINE) {
    const user = userStore.users.get(payload.userId);
    user?.updateLastOnlineAt();
  }
  userPresenceStore.updatePresence(payload.userId, payload);
}

function onUserSelfUpdated(payload: Partial<CurrentUser>) {
  const user = userStore.users.get(accountStore.currentUser?.id!);
  user?.update(payload);
}

function onUserUpdated(payload: { userId: string; updated: Partial<RawUser> }) {
  const user = userStore.users.get(payload.userId);
  user?.update(payload.updated);
}

function onMessageCreated(payload: { message: RawMessage; socketId?: string }) {
  if (payload.message.channelId !== channelStore.currentChannelId) {
    handleMessageNotifications(payload.message);
  }
  storeEmitter.emit("message:created_raw", payload.message);
  if (payload.socketId && payload.socketId === socket.socketId) return;
  const message = payload.message;

  const channel = channelStore.channels.get(message.channelId);
  const currentUserId = accountStore.currentUser?.id;
  const createdByMe = message.createdBy.id == currentUserId;
  const isDmMessage = !channel || !channel?.serverId;
  const isServerMessage = channel && channel?.serverId;
  const server = channel?.serverId
    ? serverStore.servers.get(channel?.serverId)
    : undefined;

  const messageMember = server
    ? serverMemberStore.getMember(server.id, message.createdBy.id)
    : undefined;

  const mentioned = isMentioned({
    message: payload.message,
    server,
    member: messageMember,
  });

  const isSystemMessage = payload.message.type !== MessageType.CONTENT;

  const notificationBefore = !channel
    ? false
    : channelStore.hasNotification(channel);

  if (!isSystemMessage && createdByMe) {
    channelStore.updateLastSeenServerChannel(
      message.channelId,
      message.createdAt + 1,
    );
  }

  channelStore.updateLastMessagedAt(message.channelId, message.createdAt);
  if (!createdByMe) {
    if (isDmMessage || mentioned) {
      const mention = messageMentionStore.incrementMention({
        channelId: message.channelId,
        mentionedBy: message.createdBy,
        serverId: channel?.serverId,
        count: 1,
      });
      if (isDmMessage) {
        storeEmitter.emit("mention:dm_update", mention);
      }
    }
    if (isServerMessage) {
      const notificationAfter = channelStore.hasNotification(channel);
      if (notificationBefore !== notificationAfter) {
        channelStore.notificationsMemo.rerun();
        serverStore.notificationsMemo.rerun();
        storeEmitter.emit("channel:notify_update", {
          channelId: message.channelId,
          serverId: channel?.serverId,
        });
      }
    }
  }

  messageStore.pushMessage(message.channelId, message);
}

function onMessageDeleted(payload: any) {
  messageStore.deleteMessage(payload.channelId, payload.messageId);
}

function onMessageUpdated(payload: {
  channelId: string;
  messageId: string;
  updated: RawMessage;
}) {
  storeEmitter.emit("message:updated_raw", payload.updated);
  messageStore.updateMessage(
    payload.channelId,
    payload.messageId,
    payload.updated,
  );
}

function onMessageMarkUnread(payload: { at: number; channelId: string }) {
  const channel = channelStore.channels.get(payload.channelId);
  if (!channel) return;
  channelStore.updateLastSeenServerChannel(payload.channelId, payload.at);
  if (channel.type === ChannelType.DM_TEXT) {
    const mention = messageMentionStore.incrementMention({
      channelId: payload.channelId,
      count: 1,
      mentionedBy: accountStore.currentUser!,
    });
    mention.count = 1;
    storeEmitter.emit("mention:dm_update", mention);
  } else {
    channelStore.notificationsMemo.rerun();
    serverStore.notificationsMemo.rerun();
    storeEmitter.emit("channel:notify_update", {
      channelId: payload.channelId,
      serverId: channel?.serverId,
      markUnread: true,
    });
  }
}

function onNotificationDismissed(payload: { channelId: string }) {
  messageMentionStore.removeMention(payload.channelId);
  channelStore.updateLastSeenServerChannel(payload.channelId);
}

function onServerMembersFetched(payload: {
  serverId: string;
  members: RawServerMember[];
}) {
  serverMemberStore.setServerMembers(payload.members, payload.serverId);
}

function onInboxOpened(payload: { channel: RawChannel } & RawInbox) {
  channelStore.setChannel(payload.channel);
  inboxStore.setInbox(payload);
}

async function onInboxClosed(payload: { channelId: string }) {
  channelStore.removeChannel(payload.channelId);
  inboxStore.removeInbox(payload.channelId);
}

function onTyping(payload: { channelId: string; userId: string }) {
  storeEmitter.emit("channel:typing", payload);
}

async function onServerJoined(payload: {
  server: RawServer;
  members: RawServerMember[];
  channels: RawChannel[];
  roles: RawServerRole[];
  memberPresences: RawUserPresence[];
  voiceChannelUsers: any[];
}) {
  voiceStore.setVoiceUsers(payload.voiceChannelUsers);
  serverStore.setServer(payload.server);
  channelStore.setChannels(payload.channels, false);
  serverRoleStore.setRoles(payload.roles, false);
  serverMemberStore.setServerMembers(payload.members, payload.server.id);
  userPresenceStore.setPresences(payload.memberPresences, false);

  channelStore.notificationsMemo.rerun();
  serverStore.notificationsMemo.rerun();
  storeEmitter.emit("noti_settings:update");

  const emojiLoader = await createCustomEmojiLoader();
  emojiLoader?.putFromServer(payload.server);
  await emojiLoader?.done();
}
function onServerLeft(payload: { serverId: string }) {
  if (payload.serverId === serverStore.currentServerId) router.navigate("/app");

  voiceStore.removeVoiceUsersByServerId(payload.serverId);
  serverStore.remove(payload.serverId);
  channelStore.removeAllServerChannels(payload.serverId);
  serverRoleStore.removeAll(payload.serverId);
  serverMemberStore.removeAll(payload.serverId);

  channelStore.notificationsMemo.rerun();
  serverStore.notificationsMemo.rerun();
  storeEmitter.emit("noti_settings:update");

  removeEmojisByServerId(payload.serverId);
}

function onServerOrderUpdate(payload: { serverIds: string[] }) {
  accountStore.updateServerOrder(payload.serverIds);
}

function onServerFolderUpdate(payload: { folder: RawServerFolder }) {
  accountStore.updateServerFolder(payload.folder);
}

function onServerFolderCreate(payload: { folder: RawServerFolder }) {
  accountStore.insertServerFolder(payload.folder);
}

function onNotificationSettingsUpdate(payload: {
  serverId?: string;
  channelId?: string;
  updated: Partial<RawUserNotificationSettings>;
}) {
  accountStore.updateNotificationSetting({
    serverId: payload.serverId,
    channelId: payload.channelId,
    ...payload.updated,
  });
}

function onServerChannelCreated(payload: { channel: RawChannel }) {
  channelStore.setChannel(payload.channel);
}
function onServerChannelUpdated(payload: {
  channelId: string;
  serverId: string;
  updated: Partial<RawChannel>;
}) {
  const channel = channelStore.channels.get(payload.channelId);
  channel?.update(payload.updated);
}

function onServerChannelPermissionsUpdated(payload: {
  permissions: 0;
  roleId: string;
  serverId: string;
  channelId: string;
}) {
  channelStore.updatePermissions(payload);
}
function onServerChannelOrderUpdated(payload: {
  serverId: string;
  categoryId?: string;
  orderedChannelIds: string[];
}) {
  const channels = serverStore.sortedChannels(payload.serverId, false);

  for (let i = 0; i < channels.length; i++) {
    const channel = channels[i]!;

    const updateOrder = payload.orderedChannelIds.includes(channel.id)
      ? { order: payload.orderedChannelIds.indexOf(channel.id) + 1 }
      : undefined;

    const updateOrAddCategoryId =
      payload.categoryId &&
      payload.categoryId !== channel.categoryId &&
      payload.orderedChannelIds.includes(channel.id)
        ? {
            categoryId: payload.categoryId,
          }
        : undefined;

    const removeCategoryId =
      !payload.categoryId &&
      channel.categoryId &&
      payload.orderedChannelIds.includes(channel.id)
        ? {
            categoryId: undefined,
          }
        : undefined;

    channel.update({
      ...updateOrder,
      ...updateOrAddCategoryId,
      ...removeCategoryId,
    });
  }
}

function onServerRoleUpdated(payload: {
  serverId: string;
  roleId: string;
  updated: Partial<RawServerRole>;
}) {
  const role = serverRoleStore.roles.get(payload.serverId)?.get(payload.roleId);
  role?.update(payload.updated);
}
function onServerRoleCreated(payload: RawServerRole) {
  serverRoleStore.addRole(payload);
}
function onServerRoleOrderUpdated(payload: {
  serverId: string;
  roleIds: string[];
}) {
  const roles = serverRoleStore.roles.get(payload.serverId);
  for (let i = 0; i < payload.roleIds.length; i++) {
    const roleId = payload.roleIds[i];
    const role = roles?.get(roleId!);
    role?.update({ order: i + 1 });
  }
}

function onServerMemberUpdated(payload: {
  serverId: string;
  userId: string;
  updated: Partial<RawServerMember>;
}) {
  serverMemberStore.updateMember(
    payload.serverId,
    payload.userId,
    payload.updated,
  );
}
function onServerMemberJoined(payload: {
  serverId: string;
  member: RawServerMember;
}) {
  serverMemberStore.setMember(payload.member);
}
function onServerMemberLeft(payload: { userId: string; serverId: string }) {
  voiceStore.removeVoiceUserByServerId(payload.serverId, payload.userId);
  serverMemberStore.remove(payload.serverId, payload.userId);
}

function onServerRoleDeleted(payload: { serverId: string; roleId: string }) {
  serverRoleStore.deleteRole(payload.serverId, payload.roleId);
}

function onServerChannelDeleted(payload: {
  serverId: string;
  channelId: string;
}) {
  channelStore.deleteChannel(payload.channelId, payload.serverId);
}

export interface ReactionAddedPayload {
  reactedByUserId: string;
  messageId: string;
  channelId: string;
  emojiId: string;
  name: string;
  gif: boolean;
  webp: boolean;
  count: number;
}

function onServerUpdated(payload: {
  serverId: string;
  updated: Partial<RawServer>;
}) {
  serverStore.servers.get(payload.serverId)?.update(payload.updated);
}

function onServerClanUpdated(payload: { clan: ServerClan; serverId: string }) {
  serverStore.servers.get(payload.serverId)?.update({ clan: payload.clan });
  storeEmitter.emit("server:clan_update", { serverId: payload.serverId });
}

function onMessageReactionAdded(payload: ReactionAddedPayload) {
  messageStore.addReaction(payload);
}
export interface ReactionRemovedPayload {
  reactionRemovedByUserId: string;
  messageId: string;
  channelId: string;
  emojiId: string;
  name: string;
  count: number;
  gif: boolean;
}

function onMessageReactionRemoved(payload: ReactionRemovedPayload) {
  messageStore.removeReaction(payload);
}

type EmojiAddedPayload = {
  emoji: RawCustomEmoji & {
    uploadedById?: string;
  };
  serverId: string;
};
async function onServerEmojiAdded(payload: EmojiAddedPayload) {
  delete payload.emoji.uploadedById;
  const loader = await createCustomEmojiLoader();
  loader?.put(payload.serverId, payload.emoji);
  loader?.done();
}
async function onServerEmojiRemoved(payload: {
  serverId: string;
  emojiId: string;
}) {
  const loader = await createCustomEmojiLoader();
  loader?.remove(payload.emojiId);
  loader?.done();
}

async function onServerEmojiUpdated(payload: {
  serverId: string;
  emojiId: string;
  name: string;
}) {
  const loader = await createCustomEmojiLoader();
  await loader?.update(payload.emojiId, payload.name);
  loader?.done();
}

function onFriendRequest(payload: RawFriend) {
  friendStore.setFriend(payload);
}

function onFriendRequestAccept(payload: { friendId: string }) {
  friendStore.updateStatus(payload.friendId, FriendStatus.FRIENDS);
}

function onFriendRemove(payload: { friendId: string }) {
  friendStore.remove(payload.friendId);
}
function onUserBlocked(payload: { user: RawUser }) {
  friendStore.setFriend({
    createdAt: Date.now(),
    status: FriendStatus.BLOCKED,
    userId: payload.user.id,
    recipient: payload.user,
  });
}
function onUserUnblocked(payload: { userId: string }) {
  friendStore.remove(payload.userId);
}

function onNoticeCreated(payload: RawNotice) {
  accountStore.currentUser?.notices.push(payload);
  showWarnModal();
}

function onReminderRemove(payload: { id: string }) {
  const user = accountStore.currentUser;
  if (!user) return;
  user.reminders = user.reminders.filter((r) => r.id !== payload.id);
  storeEmitter.emit("reminders:update");
}
function onReminderAdd(payload: RawReminder) {
  const user = accountStore.currentUser;
  if (!user) return;
  user.reminders.push(payload);
  storeEmitter.emit("reminders:update");
}

function onReminderUpdate(payload: RawReminder) {
  const user = accountStore.currentUser;
  if (!user) return;
  user.reminders = user.reminders.filter((r) => r.id !== payload.id);
  user.reminders.push(payload);
  storeEmitter.emit("reminders:update");
}

function onUserConnectionRemoved(payload: { connectionId: string }) {
  const user = accountStore.currentUser;
  if (!user) return;
  user.connections = user.connections.filter(
    (c) => c.id !== payload.connectionId,
  );
  storeEmitter.emit("user:connections_update");
}
function onUserConnectionAdded(payload: { connection: RawUserConnection }) {
  const user = accountStore.currentUser;
  if (!user) return;
  user.connections.push(payload.connection);
  storeEmitter.emit("user:connections_update");
}

function onVoiceJoined(payload: RawVoice) {
  voiceStore.createVoiceUser(payload);
}
function onVoiceLeft(payload: { channelId: string; userId: string }) {
  voiceStore.removeVoiceUser(payload.channelId, payload.userId);
}

function onVoiceSignal(payload: {
  fromUserId: string;
  channelId: string;
  signal: any;
}) {
  voiceStore.handleSignalReceived({
    userId: payload.fromUserId,
    channelId: payload.channelId,
    signal: payload.signal,
  });
}
