import type {
  AttachmentProperty,
  Channel,
  ChannelProperty,
} from "../store/channelStore";
import type { Friend } from "../store/friendStore";
import type { Inbox } from "../store/inboxStore";
import type { MessageMention } from "../store/messageMentionStore";
import type { Message, MessageReaction } from "../store/messageStore";
import type { ServerMember } from "../store/serverMemberStore";
import type { ServerRole } from "../store/serverRoleStore";
import type { Server } from "../store/serverStore";
import type { UserPresence } from "../store/userPresenceStore";
import type { User } from "../store/userStore";
import type { VoiceUser } from "../store/voiceStore";
import type {
  RawBotCommand,
  RawMessage,
  RawPost,
  RawServer,
  RawServerMember,
} from "../Types";
import { Collection } from "./Collection";

type WithId<T> = Omit<Partial<T>, "id"> & { id: string };

type StoreEvents = {
  "server:update": WithId<RawServer>;
  "server:members_fetched": { serverId: string };
  "server:members_added": { member: ServerMember };
  "server:member_removed": { serverId: string; userId: string };
  "server:add": { server: Server };
  "server:remove": { serverId: string };
  "ws:authStateUpdate": boolean;
  "ws:connectStateUpdate": boolean;
  "navigate:channelId": string | null;
  "navigate:serverId": string | null;
  "user:presence_update": { userId: string; presence?: UserPresence };
  "user:update": { user: User };
  "message:created": Message;
  "message:created_raw": RawMessage;
  "message:deleted": { id: string; channelId: string };
  "message:updated": { message: Message; index: number };
  "message:updated_raw": RawMessage;
  "message_property:editing": { message?: Message; prevMessage?: Message };
  "message_property:replying": { replies: Message[] };
  "message_property:attachment": { attachment: AttachmentProperty | undefined };
  "channel:property_updated": {
    channelId: string;
    updated: Partial<ChannelProperty>;
  };
  "message:reaction_updated": { reaction: MessageReaction; message: Message };
  "drawer:pageVisible": number;
  "drawer:modeChange": "mobile" | "desktop";
  "drawer:toggleRightDesktop": boolean;
  "drawer:rightDrawerAvailable": boolean;
  "mention:dm_update": MessageMention;
  "channel:notify_update": {
    channelId: string;
    serverId?: string;
    markUnread?: boolean;
  };
  "channel:scrolledToBottom": boolean;
  "inbox:open": Inbox;
  "inbox:close": Inbox;
  "channel:typing": { channelId: string; userId: string };
  "noti_settings:update": { channelId?: string; serverId?: string };
  "server:update_role": { roleId: string; serverId: string; hasRole: boolean };
  "server:create_role": ServerRole;
  "server:order_update": void;
  "server:clan_update": { serverId: string };
  "channel:updated": Channel;
  "channel:created": Channel;
  "server:member_update": {
    serverId: string;
    userId: string;
    isMe: boolean;
    updated: Partial<RawServerMember>;
  };
  "attachment:upload_progress": {
    messageId?: string;
    channelId?: string;
    postId?: string;
    progress: number;
    speed?: string;
  };
  recent_server_update: { serverId: string; channelId: string };
  "message_property:select_bot_command": RawBotCommand;
  "friend:request": { friend: Friend };
  "post:updated": RawPost;
  quote_message: { message: Message };
  "reminders:update": void;
  "user:connections_update": void;
  "voice:joined": VoiceUser;
  "voice:left": VoiceUser;
  "voice:updateUser": VoiceUser;
  "voice:self_joined": { channelId: string };
};

export const storeEmitter = createEventEmitter<StoreEvents>();

export function createEventEmitter<T extends Record<string, unknown>>() {
  const listeners = new Collection<keyof T, Set<(data: any) => void>>();

  const on = <K extends keyof T>(
    event: K | ReadonlyArray<K>,
    listener: (data: T[K]) => void,
    signal: AbortSignal,
  ) => {
    const events = Array.isArray(event) ? event : [event];
    for (const e of events) {
      if (!listeners.has(e)) listeners.set(e, new Set());
      listeners.get(e)!.add(listener);
    }
    const unsub = () => {
      for (const e of events) {
        listeners.get(e)?.delete(listener);
      }
    };
    signal.addEventListener("abort", unsub, { once: true });
  };

  const emit = <K extends keyof T>(event: K, data?: T[K]) => {
    listeners.get(event)?.forEach((l) => l(data));
  };

  return { on, emit };
}
