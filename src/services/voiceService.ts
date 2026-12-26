import { request } from "./request";

export const postJoinVoice = async (channelId: string, socketId: string) => {
  return request(`/channels/${channelId}/voice/join`, {
    method: "POST",
    body: { socketId },
    useToken: true,
  });
};

export const postLeaveVoice = async (channelId: string) => {
  return request(`/channels/${channelId}/voice/leave`, {
    method: "POST",
    useToken: true,
  });
};

const ONE_HOUR = 60 * 60 * 1000;

const lastCredentials = {
  generatedAt: null as null | number,
  result: null as any,
};

export const getCachedCredentials = () => lastCredentials.result;

export const postGenerateCredential = async () => {
  const { generatedAt, result } = lastCredentials;
  if (generatedAt && Date.now() - generatedAt < ONE_HOUR) {
    return [{ result }, null] as const;
  }

  const [data, error] = await request<{ result: any }>("/voice/generate", {
    method: "POST",
    useToken: true,
  });

  if (data) {
    lastCredentials.generatedAt = Date.now();
    lastCredentials.result = data.result;
  }

  return [data, error] as const;
};
