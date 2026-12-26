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
