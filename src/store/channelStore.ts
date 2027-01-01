import { socket } from "../services/socket";
import {
  ChannelType,
  NotificationMode,
  type ChannelPermissions,
  type RawBotCommand,
  type RawChannel,
} from "../Types";
import { applyIfPresent } from "../utils/applyIfPresent";
import { addBit, hasBit } from "../utils/bitwise";
import { ChannelPermissionFlag } from "../utils/channelPermissionFlag";
import { Collection } from "../utils/Collection";
import { createTokenSource } from "../utils/createTokenSource";
import { storeEmitter } from "../utils/EventEmitter";
import { updateFavicon } from "../utils/favicon";
import { fileToDimensions, isImage, isMoreThan12MB } from "../utils/file";
import { ManualMemo } from "../utils/memo";
import { RolePermissionFlag } from "../utils/RolePermissionFlag";
import { accountStore } from "./accountStore";
import { messageMentionStore } from "./messageMentionStore";
import type { Message } from "./messageStore";
import { serverMemberStore } from "./serverMemberStore";
import { serverStore } from "./serverStore";

export const channelStore = createChannelStore();

export class Channel {
  id: string;
  name?: string;
  serverId?: string;
  order?: number;
  type: ChannelType;
  categoryId?: string;
  icon?: string;
  permissions?: ChannelPermissions[];
  lastMessagedAt?: number;
  slowModeSeconds?: number;
  lastSeen?: number;
  constructor(data: RawChannel) {
    this.id = data.id;
    this.name = data.name;
    this.serverId = data.serverId;
    this.order = data.order;
    this.type = data.type;
    this.categoryId = data.categoryId;
    this.icon = data.icon;
    this.permissions = data.permissions;
    this.lastMessagedAt = data.lastMessagedAt;
    this.slowModeSeconds = data.slowModeSeconds;
  }
  update(updated: Partial<RawChannel>) {
    applyIfPresent(this, updated, "name");
    applyIfPresent(this, updated, "order");
    applyIfPresent(this, updated, "categoryId");
    applyIfPresent(this, updated, "icon");
    applyIfPresent(this, updated, "permissions");
    applyIfPresent(this, updated, "lastMessagedAt");
    applyIfPresent(this, updated, "slowModeSeconds");

    storeEmitter.emit("channel:updated", this);
  }

  get server() {
    return serverStore.servers.get(this.serverId!);
  }

  hasPermission(opts: {
    permission: number;
    defaultRoleOnly?: boolean;
    userId: string;
  }) {
    if (!this.serverId) return false;
    const member = serverMemberStore.getMember(this.serverId!, opts.userId!);
    const defaultRoleId = this.server?.defaultRoleId;

    if (opts.defaultRoleOnly) {
      const permissions = this.permissions?.find(
        (p) => p.roleId === defaultRoleId!,
      )?.permissions;
      return permissions || 0;
    }

    const roleIds = [...(member?.roleIds || []), defaultRoleId];

    let permissions = 0;
    for (let i = 0; i < this.permissions!.length; i++) {
      const perm = this.permissions![i]!;
      if (roleIds.includes(perm.roleId)) {
        permissions = addBit(permissions, perm?.permissions);
      }
    }
    return hasBit(permissions, opts.permission);
  }

  canSendMessages() {
    const user = accountStore.currentUser;
    const userId = accountStore.currentUser?.id;
    if (!userId) return false;

    const getMember = serverMemberStore.getMember;

    const member = getMember(this.serverId!, userId!);

    const muted =
      member?.muteExpireAt && new Date(member?.muteExpireAt) > new Date();
    const emailConfirmed = user?.emailConfirmed;

    if (!emailConfirmed) {
      return false;
    }
    if (!this.serverId) return true;
    if (!member) return false;
    if (member.hasPerm(RolePermissionFlag.admin.bit)) return true;

    if (muted) return false;

    if (
      !this.hasPermission({
        permission: ChannelPermissionFlag.sendMessage.bit,
        defaultRoleOnly: false,
        userId: userId,
      })
    ) {
      return false;
    }

    return member.hasPerm(RolePermissionFlag.sendMessage.bit);
  }
}

export interface AttachmentProperty {
  file: File;

  image?: {
    width: number;
    height: number;
    src: string;
  };
}

export interface ChannelProperty {
  content: string;
  canLoadTop: boolean;
  canLoadBottom: boolean;
  loading: boolean;
  scrollTop?: number;
  editingMessage?: Message;
  replyingMessages?: Message[];
  attachment?: AttachmentProperty;
  selectedBotCommand?: RawBotCommand;
  stale?: boolean;

  slowDownMode?: {
    ttl: number;
    startedAt: number;
  };
}

function createChannelStore() {
  let currentChannelId: string | null = null;
  const channels = new Collection<string, Channel>();
  const properties = new Collection<string, ChannelProperty>();

  const getProperty = (channelId: string, create = true) => {
    const property = properties.get(channelId);
    if (property) return property;
    if (!create) return null;
    const newProperty: ChannelProperty = {
      content: "",
      canLoadTop: false,
      loading: false,
      canLoadBottom: false,
    };
    properties.set(channelId, newProperty);
    return newProperty;
  };

  const setLastSeenChannelIds = (data: Record<string, number>) => {
    for (const [id, lastSeenAt] of Object.entries(data)) {
      const channel = channels.get(id);
      if (channel) {
        channel.lastSeen = lastSeenAt;
      }
    }
  };

  const deleteChannel = (channelId: string, serverId?: string) => {
    const notifications = hasNotification(channels.get(channelId)!);
    channels.delete(channelId);
    if (notifications) {
      delete notificationsMemo.value()[channelId];
      if (serverId) {
        serverStore.notificationsMemo.rerun();
      }
    }
    serverStore.currentChannelsSorted.rerun();
    storeEmitter.emit("channel:notify_update", { channelId, serverId });
  };

  const updatePermissions = (payload: {
    permissions: number;
    roleId: string;
    serverId: string;
    channelId: string;
  }) => {
    const server = serverStore.servers.get(payload.serverId);
    if (!server) return;
    const channel = channels.get(payload.channelId);
    if (!channel) return;
    const defaultRole = server.defaultRoleId === payload.roleId;

    const member = serverMemberStore.serverMembers
      .get(payload.serverId!)
      ?.get(accountStore.currentUser!.id);

    const hasRole = defaultRole || member?.roleIds.includes(payload.roleId);

    if (!defaultRole && payload.permissions === 0) {
      channel.permissions = channel.permissions?.filter(
        (perm) => perm.roleId !== payload.roleId,
      );
    }
    const perm = channel.permissions?.find(
      (perm) => perm.roleId === payload.roleId,
    );
    if (perm) {
      perm.permissions = payload.permissions;
    } else {
      channel.permissions?.push({
        roleId: payload.roleId,
        permissions: payload.permissions,
      });
    }

    if (hasRole) {
      notificationsMemo.rerun();
      serverStore.notificationsMemo.rerun();
      serverStore.currentChannelsSorted.rerun();
      storeEmitter.emit("channel:notify_update", {
        channelId: payload.channelId,
        serverId: payload.serverId,
      });
    }
  };

  const currentChannelProperty = () => getProperty(currentChannelId!);

  const setEditingMessage = (channelId: string, message?: Message) => {
    const property = getProperty(channelId, false);
    const prevMessage = property?.editingMessage;
    if (prevMessage === message) return;
    setProperty(channelId, {
      editingMessage: message,
      ...(message ? { content: message?.content || "" } : {}),
    });

    if (property?.replyingMessages?.length) {
      setProperty(channelId, { replyingMessages: [] });
      storeEmitter.emit("message_property:replying", { replies: [] });
    }
    if (message) {
      updateAttachment(channelId);
    }

    storeEmitter.emit("message_property:editing", { message, prevMessage });
  };

  const addReply = (channelId: string, message?: Message) => {
    const property = getProperty(channelId, false);
    if (!property) return;
    const replies = property.replyingMessages || [];
    if (replies.length >= 5) return;
    if (replies.includes(message!)) return;
    if (property.editingMessage) {
      setProperty(channelId, { editingMessage: undefined });
      storeEmitter.emit("message_property:editing", { message: undefined });
    }

    replies.push(message!);
    setProperty(channelId, { replyingMessages: replies });
    storeEmitter.emit("message_property:replying", { replies });
  };

  const removeReply = (channelId: string, messageId?: string) => {
    const property = getProperty(channelId, false);
    if (!property) return;
    let replies = property.replyingMessages;
    if (!replies) return;
    if (messageId) {
      const index = replies.findIndex((m) => m.id === messageId);
      if (index === -1) return;
      replies.splice(index, 1);
    } else {
      replies = [];
    }
    setProperty(channelId, { replyingMessages: replies });
    storeEmitter.emit("message_property:replying", { replies });
  };

  const updateAttachmentToken = createTokenSource();
  const updateAttachment = async (channelId: string, file?: File) => {
    const isStale = updateAttachmentToken.capture();
    const property = getProperty(channelId, false);
    if (!property) return;
    let attachment: AttachmentProperty | undefined = property.attachment;
    if (!file) {
      if (!property.attachment) return;
      attachment = undefined;
      setProperty(channelId, { attachment });
    } else {
      const image = isImage(file) && !isMoreThan12MB(file);
      setEditingMessage(channelId);
      attachment = { file };
      if (image) {
        const { image } = await fileToDimensions(file);
        if (isStale()) return;
        attachment.image = {
          width: image.width,
          height: image.height,
          src: image.src,
        };
      }
      setProperty(channelId, {
        attachment,
      });
    }
    storeEmitter.emit("message_property:attachment", { attachment });
  };

  const setProperty = (
    channelId: string,
    property: Partial<ChannelProperty>,
  ) => {
    properties.set(channelId, { ...getProperty(channelId)!, ...property });
    storeEmitter.emit("channel:property_updated", {
      channelId,
      updated: property,
    });
  };
  const staleAll = () => {
    properties.forEach((property, channelId) => {
      properties.set(channelId, { ...property, stale: true });
    });
  };
  const updateSelectedBotCommand = (
    channelId: string,
    botCommand?: RawBotCommand,
  ) => {
    setProperty(channelId, {
      selectedBotCommand: botCommand,
    });
    storeEmitter.emit("message_property:select_bot_command", botCommand);
  };

  const setChannels = (newChannels: RawChannel[], clear = true) => {
    if (clear) channels.clear();
    for (let i = 0; i < newChannels.length; i++) {
      const channel = newChannels[i]!;
      channels.set(channel.id, new Channel(channel));
    }
  };

  const setChannel = (rawChannel: RawChannel) => {
    const channel = new Channel(rawChannel);
    channels.set(channel.id, channel);
    if (channel.serverId) {
      if (channel.type !== ChannelType.CATEGORY) {
        addNotification(channel.id, channel.serverId);
      }
      if (channel.serverId === serverStore.currentServerId) {
        serverStore.currentChannelsSorted.rerun();
      }
    }
    storeEmitter.emit("channel:created", channel);
  };

  const removeChannel = (channelId: string) => {
    channels.delete(channelId);
    delete channelStore.notificationsMemo.value()[channelId];
    dismissNotification(channelId);
  };

  const addNotification = (channelId: string, serverId: string) => {
    const isMuted =
      accountStore.notificationSettings.get(channelId)?.notificationPingMode !==
      NotificationMode.MUTE;

    if (!notificationsMemo.value()[channelId]) {
      notificationsMemo.value()[channelId] = -1;
    }

    if (isMuted) {
      if (!serverStore.notificationsMemo.value()[serverId]) {
        serverStore.notificationsMemo.value()[serverId] = -1;
      }
    }
    storeEmitter.emit("channel:notify_update", {
      channelId: channelId,
      serverId,
    });
  };

  const setCurrentChannelId = (id?: string) => {
    let newId = id ?? null;
    if (newId === currentChannelId) return;
    currentChannelId = newId;
    storeEmitter.emit("navigate:channelId", newId);
  };

  const hasNotification = (channel: Channel) => {
    const mentions = messageMentionStore.mentions;
    const notifySettings = accountStore.notificationSettings.get(channel.id);

    const muted =
      notifySettings?.notificationPingMode === NotificationMode.MUTE;
    const mentionsOnly =
      notifySettings?.notificationPingMode === NotificationMode.MENTIONS_ONLY;
    if (muted) return false;

    const mentionCount = mentions.get(channel.id)?.count;
    if (mentionCount && mentionCount > 0) {
      return mentionCount;
    }
    if (mentionsOnly) return false;
    if (!channel.serverId) return false;
    const lastMessagedAt = channel.lastMessagedAt! || 0;

    const lastSeenAt = channel.lastSeen || 0;

    const hasNotSeen = !lastSeenAt || lastMessagedAt! > lastSeenAt;

    if (hasNotSeen) {
      return -1;
    }
    return false;
  };

  const notificationsMemo = new ManualMemo(() => {
    const notifications: Record<string, number> = {};

    for (const channel of channels.values()) {
      if (channel.type !== ChannelType.SERVER_TEXT) continue;
      const count = hasNotification(channel);

      if (count !== false) notifications[channel.id] = count;
    }
    return notifications;
  });

  const updateLastMessagedAt = (channelId: string, lastMessagedAt: number) => {
    const channel = channels.get(channelId);
    if (channel) {
      channel.lastMessagedAt = lastMessagedAt;
    }
  };

  const currentChannel = () => {
    return channels.get(currentChannelId!);
  };

  const dismissNotification = (channelId: string) => {
    const hasMention = messageMentionStore.mentions.get(channelId)?.count;
    if (hasMention || notificationsMemo.value()[channelId]) {
      socket.dismissNotification(channelId);
    }
  };

  const removeAllServerChannels = (serverId: string) => {
    channels.forEach((c) => {
      if (c.serverId === serverId) {
        channels.delete(c.id);
        properties.delete(c.id);
      }
    });
  };

  const updateLastSeenServerChannel = (channelId: string, seenAt?: number) => {
    const channel = channelStore.channels.get(channelId);
    if (!channel) return;
    channel.lastSeen = seenAt || (channel?.lastMessagedAt || Date.now()) + 1;

    delete channelStore.notificationsMemo.value()[channelId];
    serverStore.notificationsMemo.rerun();
    storeEmitter.emit("channel:notify_update", {
      channelId,
      serverId: channel?.serverId,
    });
  };

  return {
    channels,
    setChannels,
    get currentChannelId() {
      return currentChannelId;
    },
    updateLastSeenServerChannel,
    addReply,
    removeReply,
    setEditingMessage,
    updateLastMessagedAt,
    setCurrentChannelId,
    notificationsMemo,
    currentChannel,
    getProperty,
    currentChannelProperty,
    setProperty,
    staleAll,
    setChannel,
    hasNotification,
    dismissNotification,
    deleteChannel,
    updatePermissions,
    updateAttachment,
    removeChannel,
    updateSelectedBotCommand,
    removeAllServerChannels,
    setLastSeenChannelIds,
  };
}

const sig = new AbortController().signal;

const handleEvent = () => {
  updateFavicon(!!accountStore.hasNotifications());
};

storeEmitter.on("mention:dm_update", handleEvent, sig);
storeEmitter.on("channel:notify_update", handleEvent, sig);
storeEmitter.on("noti_settings:update", handleEvent, sig);
storeEmitter.on("ws:authStateUpdate", handleEvent, sig);
