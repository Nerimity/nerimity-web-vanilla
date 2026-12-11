import type { User } from "../store/userStore";
import type {
  ChannelType,
  RawBotCommand,
  RawChannel,
  RawCustomEmoji,
  RawExploreItem,
  RawMessage,
  RawServer,
  RawServerFolder,
  RawServerRole,
  RawServerWelcomeQuestion,
  RawUser,
  RawWebhook,
} from "../Types";
import type { SearchOpts } from "./channelService";
import { request } from "./request";

export interface UpdateServerOptions {
  name?: string;
  avatarId?: string;
  bannerId?: string;
  defaultChannelId?: string;
  systemChannelId?: string | null;
}

export async function updateServer(
  serverId: string,
  body: UpdateServerOptions,
) {
  return request<any>(`/servers/${serverId}`, {
    method: "POST",
    useToken: true,
    body,
  });
}

export const kickServerMember = async (opts: {
  serverId: string;
  userId: string;
}) => {
  return request(`/servers/${opts.serverId}/members/${opts.userId}/kick`, {
    useToken: true,
    method: "DELETE",
  });
};

export const muteServerMember = async (opts: {
  serverId: string;
  userId: string;
  body: {
    reason?: string;
    expireAt: number;
  };
}) => {
  return request(`/servers/${opts.serverId}/mutes/${opts.userId}`, {
    useToken: true,
    method: "POST",
    body: opts.body,
  });
};

export const unmuteServerMember = async (opts: {
  serverId: string;
  userId: string;
}) => {
  return request(`/servers/${opts.serverId}/mutes/${opts.userId}`, {
    useToken: true,
    method: "DELETE",
  });
};

export const banServerMember = async (opts: {
  serverId: string;
  userId: string;
  deleteRecentMessages: boolean;
  reason?: string;
}) => {
  return request(`/servers/${opts.serverId}/bans/${opts.userId}`, {
    useToken: true,
    method: "POST",
    params: {
      deleteRecentMessages: opts.deleteRecentMessages,
    },
    body: {
      reason: opts.reason,
    },
  });
};
export const unBanServerMember = async (opts: {
  serverId: string;
  userId: string;
}) => {
  return request(`/servers/${opts.serverId}/bans/${opts.userId}`, {
    useToken: true,
    method: "DELETE",
  });
};

export interface Ban {
  serverId: string;
  user: RawUser;
  reason?: boolean;
  bannedAt: number;
}

export const getServerBans = async (opts: { serverId: string }) => {
  return request<Ban[]>(`/servers/${opts.serverId}/bans`, {
    useToken: true,
    method: "GET",
  });
};

export const updateServerMember = async (opts: {
  serverId: string;
  userId: string;
  update: {
    roleIds?: string[];
  };
}) => {
  return request(`/servers/${opts.serverId}/members/${opts.userId}`, {
    useToken: true,
    method: "POST",

    body: opts.update,
  });
};

export const getServerCommands = async (serverId: string) => {
  return request<{ commands: RawBotCommand[] }>(
    `/servers/${serverId}/bot-commands`,
    {
      useToken: true,
      method: "GET",
    },
  );
};

export type ServerInviteDetails = RawServer & {
  memberCount: number;
  isJoined: boolean | null;
};

export const getServerDetailsByCode = async (code: string) => {
  return request<ServerInviteDetails>(`/servers/invites/${code}`, {
    useToken: true,
    method: "GET",
  });
};
export const getServerDetailsByEmojiId = async (emojiId: string) => {
  return request<RawExploreItem>(`/emojis/${emojiId}/server`, {
    useToken: true,
    method: "GET",
  });
};
export const deleteServer = async (serverId: string) => {
  return request<RawExploreItem>(`/servers/${serverId}`, {
    useToken: true,
    method: "DELETE",
  });
};
export const leaveServer = async (serverId: string) => {
  return request(`/servers/${serverId}/leave`, {
    useToken: true,
    method: "POST",
  });
};

export const joinServerByInviteCode = async (inviteCode: string) => {
  return request(`/servers/invites/${inviteCode}`, {
    useToken: true,
    method: "POST",
  });
};
export const joinPublicServer = async (serverId: string) => {
  return request(`/explore/servers/${serverId}/join`, {
    useToken: true,
    method: "POST",
  });
};

export interface UserAuditLog {
  actionType: string;
  actionById: string;
  createdAt: number;
  serverId?: string;
  id: string;
  data?: {
    serverName?: string;
    bannedUserId?: string;
    kickedUserId?: string;
    unbannedUserId?: string;
    name?: string;
    userId?: string;
    channelId?: string;
    roleId?: string;
  };
}
interface UserAuditLogResponse {
  users: RawUser[];
  servers: RawServer[];
  auditLogs: UserAuditLog[];
}
export const getServerAuditLogs = async (opts: {
  serverId: string;
  afterId?: string;
  limit?: number;
}) => {
  return request<UserAuditLogResponse>(`/servers/${opts.serverId}/audit-logs`, {
    useToken: true,
    method: "GET",
    params: {
      ...(opts.afterId ? { after: opts.afterId } : {}),
      limit: opts.limit,
    },
  });
};

interface UpdateServerRoleOptions {}

export async function updateServerRole(
  serverId: string,
  roleId: string,
  body: UpdateServerRoleOptions,
) {
  return request<any>(`/servers/${serverId}/roles/${roleId}`, {
    method: "POST",
    useToken: true,
    body,
  });
}

export async function deleteServerRole(serverId: string, roleId: string) {
  return request<any>(`/servers/${serverId}/roles/${roleId}`, {
    method: "DELETE",
    useToken: true,
  });
}
export async function createServerRole(serverId: string) {
  return request<RawServerRole>(`/servers/${serverId}/roles`, {
    method: "POST",
    useToken: true,
  });
}

export async function updateRoleOrder(serverId: string, roleIds: string[]) {
  return request(`/servers/${serverId}/roles/order`, {
    method: "POST",
    useToken: true,
    body: { roleIds },
  });
}
export async function updateChannelOrder(
  serverId: string,
  body: {
    channelIds: string[];
    categoryId?: string;
  },
) {
  return request(`/servers/${serverId}/channels/order`, {
    method: "POST",
    useToken: true,
    body,
  });
}
export async function createServerChannel(
  serverId: string,
  body: {
    name?: string;
    type?: ChannelType;
  },
) {
  return request<RawChannel>(`/servers/${serverId}/channels`, {
    method: "POST",
    useToken: true,
    body,
  });
}

interface UpdateServerChannelOptions {}

export async function updateServerChannel(
  serverId: string,
  channelId: string,
  body: UpdateServerChannelOptions,
) {
  return request<RawChannel>(`/servers/${serverId}/channels/${channelId}`, {
    method: "POST",
    useToken: true,
    body,
  });
}

export async function deleteServerChannel(serverId: string, channelId: string) {
  return request<RawChannel>(`/servers/${serverId}/channels/${channelId}`, {
    method: "DELETE",
    useToken: true,
  });
}

export async function updateServerChannelPermissions(opts: {
  serverId: string;
  channelId: string;
  roleId: string;
  permissions: number;
}) {
  return request<any>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/permissions/${opts.roleId}`,
    {
      method: "POST",
      useToken: true,
      body: { permissions: opts.permissions },
    },
  );
}
export async function getWebhooks(opts: {
  serverId: string;
  channelId: string;
}) {
  return request<RawWebhook[]>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks`,
    {
      method: "GET",
      useToken: true,
    },
  );
}
export async function createWebhook(opts: {
  serverId: string;
  channelId: string;
}) {
  return request<RawWebhook>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks`,
    {
      method: "POST",
      useToken: true,
    },
  );
}
export async function getWebhook(opts: {
  serverId: string;
  channelId: string;
  webhookId: string;
}) {
  return request<RawWebhook>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks/${opts.webhookId}`,
    {
      method: "GET",
      useToken: true,
    },
  );
}
export async function updateWebhook(opts: {
  serverId: string;
  channelId: string;
  webhookId: string;
  update: {
    name?: string;
  };
}) {
  return request<RawWebhook>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks/${opts.webhookId}`,
    {
      method: "POST",
      useToken: true,
      body: opts.update,
    },
  );
}
export async function getWebhookToken(opts: {
  serverId: string;
  channelId: string;
  webhookId: string;
}) {
  return request<{ token: string }>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks/${opts.webhookId}/token`,
    {
      method: "GET",
      useToken: true,
    },
  );
}
export async function deleteWebhook(opts: {
  serverId: string;
  channelId: string;
  webhookId: string;
}) {
  return request<{ token: string }>(
    `/servers/${opts.serverId}/channels/${opts.channelId}/webhooks/${opts.webhookId}`,
    {
      method: "DELETE",
      useToken: true,
    },
  );
}

export async function searchServerMessages(
  serverId: string,
  opts?: SearchOpts,
) {
  return request<RawMessage[]>(`/servers/${serverId}/messages/search`, {
    method: "GET",
    useToken: true,
    paramsArrayMode: "keys",
    params: {
      ...(opts?.afterMessageId ? { after: opts.afterMessageId } : undefined),
      ...(opts?.beforeMessageId ? { before: opts.beforeMessageId } : undefined),
      ...(opts?.order ? { order: opts.order } : undefined),
      ...(opts?.query?.trim() ? { query: opts.query } : undefined),
      ...(opts?.userIds?.length ? { user_id: opts.userIds } : undefined),
      ...(opts?.order ? { order: opts.order } : undefined),
    },
  });
}

export const inviteBot = async (opts?: {
  serverId: string;
  appId: string;
  perms: number;
}) => {
  return request(
    `/servers/${opts?.serverId}/invites/applications/${opts?.appId}/bot?permissions=49`,
    {
      useToken: true,
      method: "POST",
      params: {
        permissions: opts?.perms.toString(),
      },
    },
  );
};

export const updateServerOrder = (serverIds: string[]) => {
  return request("/servers/order", {
    method: "POST",
    body: { serverIds },
    useToken: true,
  });
};

export const updateServerFolder = (
  folderId: string,
  update: { name?: string; color?: string; serverIds?: string[] },
) => {
  return request(`/servers/folders/${folderId}`, {
    method: "POST",
    body: update,

    useToken: true,
  });
};

export const createServerFolder = (serverIds: string[]) => {
  return request<RawServerFolder>("/servers/folders", {
    method: "POST",
    body: { serverIds },
    useToken: true,
  });
};

export const updateMemberProfile = (
  serverId: string,
  userId: string,
  update?: { nickname?: null | string },
) => {
  return request(`/servers/${serverId}/members/${userId}/profile`, {
    method: "POST",
    body: update,
    useToken: true,
  });
};

export async function transferOwnership(
  serverId: string,
  password: string,
  newOwnerUserId: string,
): Promise<any> {
  return request(`/servers/${serverId}/transfer-ownership`, {
    method: "POST",
    body: { password, newOwnerUserId },
    useToken: true,
  });
}

export interface ServerInvite {
  code: string;
  createdAt: number;
  createdBy: User;
  createdById: string;
  id: string;
  isCustom: boolean;
  serverId: string;
  uses: number;
}
export function getServerInvites(serverId: string) {
  return request<ServerInvite[]>(`/servers/${serverId}/invites`, {
    method: "GET",
    useToken: true,
  });
}
export function createServerInvite(serverId: string) {
  return request<Omit<ServerInvite, "createdBy">>(
    `/servers/${serverId}/invites`,
    {
      method: "POST",
      useToken: true,
    },
  );
}
export function createServerCustomInvite(serverId: string, code: string) {
  return request<Omit<ServerInvite, "createdBy">>(
    `/servers/${serverId}/invites/custom`,
    {
      method: "POST",
      useToken: true,
      body: { code },
    },
  );
}
export function deleteServerInvites(serverId: string, code: string) {
  return request(`/servers/${serverId}/invites/${code}`, {
    method: "DELETE",
    useToken: true,
  });
}

export async function getWelcomeQuestions(serverId: string) {
  return request<RawServerWelcomeQuestion[]>(
    `/servers/${serverId}` + "/welcome/questions",
    {
      method: "GET",
      useToken: true,
    },
  );
}
export async function getWelcomeQuestion(serverId: string, questionId: string) {
  return request<RawServerWelcomeQuestion>(
    `/servers/${serverId}/welcome/questions/${questionId}`,
    {
      method: "GET",
      useToken: true,
    },
  );
}

export interface UpdateAnswer {
  id: string;
  title: string;
  roleIds: string[];
  order?: number;
}
export interface UpdateQuestion {
  id?: string;
  title: string;
  multiselect: boolean;
  answers: UpdateAnswer[];
}

export async function updateWelcomeQuestion(
  serverId: string,
  questionId: string,
  question: UpdateQuestion,
) {
  return request<RawServerWelcomeQuestion>(
    `/servers/${serverId}/welcome/questions/${questionId}`,
    {
      method: "POST",
      useToken: true,
      body: question,
    },
  );
}

export async function updateWelcomeQuestionOrder(
  serverId: string,
  update: { id: string; order: number }[],
) {
  return request<RawServerWelcomeQuestion>(
    `/servers/${serverId}` + "/welcome/questions/order",
    {
      body: { questions: update },
      method: "POST",
      useToken: true,
    },
  );
}

export async function addWelcomeQuestion(serverId: string) {
  return request<RawServerWelcomeQuestion>(
    `/servers/${serverId}` + "/welcome/questions",
    {
      body: { title: "Untitled Question", answers: [], multiselect: false },
      method: "POST",
      useToken: true,
    },
  );
}
export async function deleteWelcomeQuestion(
  serverId: string,
  questionId: string,
) {
  return request(`/servers/${serverId}` + "/welcome/questions/" + questionId, {
    method: "DELETE",
    useToken: true,
  });
}

export async function answerWelcomeQuestion(
  serverId: string,
  answerId: string,
) {
  return request(`/servers/${serverId}/welcome/answers/${answerId}/answer`, {
    method: "POST",
    useToken: true,
  });
}
export async function removeAnswerWelcomeQuestion(
  serverId: string,
  answerId: string,
) {
  return request(`/servers/${serverId}/welcome/answers/${answerId}/answer`, {
    method: "DELETE",
    useToken: true,
  });
}

export interface GetServerEmojisResponse {
  gif: boolean;
  id: string;
  name: string;
  serverId: string;
  uploadedBy: RawUser;
  uploadedById: string;
  webp: boolean;
}
export function getServerEmojis(serverId: string) {
  return request<GetServerEmojisResponse[]>(`/servers/${serverId}/emojis`, {
    method: "GET",
    useToken: true,
  });
}

export async function addEmoji(serverId: string, fileId: string, name: string) {
  return request<RawCustomEmoji>(`/servers/${serverId}/emojis`, {
    method: "POST",
    body: { fileId, name },
    useToken: true,
  });
}

export async function deleteEmoji(serverId: string, emojiId: string) {
  return request(`/servers/${serverId}/emojis/${emojiId}`, {
    method: "DELETE",
    text: true,
    useToken: true,
  });
}

export async function updateEmoji(
  serverId: string,
  emojiId: string,
  name: string,
) {
  return request<RawCustomEmoji>(`/servers/${serverId}/emojis/${emojiId}`, {
    method: "POST",
    body: { name },
    useToken: true,
  });
}

export async function updateServerClan(
  serverId: string,
  tag: string,
  icon: string,
) {
  return request(`/servers/${serverId}/clans`, {
    method: "POST",
    body: { tag, icon },
    useToken: true,
  });
}
export async function removeServerClan(serverId: string) {
  return request(`/servers/${serverId}/clans`, {
    method: "DELETE",
    useToken: true,
  });
}

export function getServerExternalEmbed(serverId: string) {
  return request<{ id: string }>(`/servers/${serverId}/external-embed`, {
    method: "GET",
    useToken: true,
  });
}

export function createServerExternalEmbed(serverId: string, inviteId: string) {
  return request<{ id: string }>(`/servers/${serverId}/external-embed`, {
    method: "POST",
    params: { inviteId },
    useToken: true,
  });
}
export function deleteServerExternalEmbed(serverId: string) {
  return request<{ id: string }>(`/servers/${serverId}/external-embed`, {
    method: "DELETE",
    useToken: true,
  });
}
