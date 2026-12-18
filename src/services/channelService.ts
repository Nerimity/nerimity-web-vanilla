import type { FullAttachment, RawMessage } from "../Types";
import { Collection } from "../utils/Collection";
import { newQueue } from "../utils/queue";
import { request } from "./request";

export const postTyping = async (channelId: string) => {
  return request(`/channels/${channelId}/typing`, {
    useToken: true,
    method: "POST",
    text: true,
  });
};
export const getAttachments = async (channelId: string) => {
  return request<FullAttachment[]>(
    `/channels/${channelId}/attachments?limit=50`,
    {
      useToken: true,
      method: "GET",
    },
  );
};

export const updateChannelNotice = async (
  serverId: string,
  channelId: string,
  content: string,
) => {
  return request<{ notice: { content: string } }>(
    `/servers/${serverId}/channels/${channelId}/notice`,
    {
      useToken: true,
      method: "PUT",
      body: { content },
    },
  );
};

export const deleteChannelNotice = async (
  serverId: string,
  channelId: string,
) => {
  return request(`/servers/${serverId}/channels/${channelId}/notice`, {
    useToken: true,
    method: "DELETE",
  });
};

export const getChannelNotice = async (channelId: string) => {
  return request<{ notice: { content: string } }>(
    `/channels/${channelId}/notice`,
    {
      useToken: true,
      method: "GET",
    },
  );
};

export const markChannelUnread = async (
  channelId: string,
  messageId: string,
) => {
  return request(`/channels/${channelId}/messages/${messageId}/mark-unread`, {
    useToken: true,
    method: "POST",
  });
};

const noticeQueue = newQueue();
const notices = new Collection<string, string | null>();
const MAX_CACHE_SIZE = 20;

const touch = (channelId: string, value: string | null) => {
  notices.delete(channelId);
  notices.set(channelId, value);

  if (notices.size > MAX_CACHE_SIZE) {
    const oldestKey = notices.keys().next().value;
    if (oldestKey !== undefined) notices.delete(oldestKey);
  }
};

export const getOrCacheChannelNotice = (channelId: string) => {
  return noticeQueue.add(async () => {
    const cachedNotice = notices.get(channelId);
    if (cachedNotice || cachedNotice === null) {
      touch(channelId, cachedNotice);
      return cachedNotice;
    }

    const [result] = await getChannelNotice(channelId);

    const content = result?.notice.content || null;
    touch(channelId, content);

    return content;
  });
};

export interface SearchOpts {
  limit?: number;
  order?: "asc" | "desc";
  beforeMessageId?: string;
  afterMessageId?: string;
  userIds?: string[];
  query?: string;
}
export async function searchChannelMessages(
  channelId: string,
  opts?: SearchOpts,
) {
  return request<RawMessage[]>(`/channels/${channelId}/messages/search`, {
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
