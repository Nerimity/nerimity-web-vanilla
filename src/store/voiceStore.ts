import { type RawVoice } from "../Types";
import { Collection } from "../utils/Collection";
import { storeEmitter } from "../utils/EventEmitter";
import { userStore } from "./userStore";

export const voiceStore = createVoiceStore();

export class VoiceUser {
  serverId?: string;
  channelId: string;
  userId: string;
  constructor(data: RawVoice) {
    this.serverId = data.serverId;
    this.channelId = data.channelId;
    this.userId = data.userId;
  }
  get user() {
    return userStore.users.get(this.userId);
  }
}

type ChannelUsersMap = Collection<string, VoiceUser>;
type VoiceUsersMap = Collection<string, ChannelUsersMap>;

function createVoiceStore() {
  const voiceUsers = new Collection() as VoiceUsersMap;

  const setVoiceUsers = (rawVoices: RawVoice[]) => {
    voiceUsers.clear();
    for (let i = 0; i < rawVoices.length; i++) {
      const raw = rawVoices[i]!;
      let channelVoiceUsers = voiceUsers.get(raw.channelId);
      if (!channelVoiceUsers) {
        channelVoiceUsers = new Collection();
        voiceUsers.set(raw.channelId, channelVoiceUsers);
      }

      const voiceUser = new VoiceUser(raw);

      channelVoiceUsers.set(raw.userId, voiceUser);
    }
  };

  const createVoiceUser = (raw: RawVoice) => {
    let channelVoiceUsers = voiceUsers.get(raw.channelId);
    if (!channelVoiceUsers) {
      channelVoiceUsers = new Collection();
      voiceUsers.set(raw.channelId, channelVoiceUsers);
    }

    const voiceUser = new VoiceUser(raw);

    channelVoiceUsers.set(raw.userId, voiceUser);
    storeEmitter.emit("voice:joined", voiceUser);
  };

  const removeVoiceUser = (channelId: string, userId: string) => {
    let channelVoiceUsers = voiceUsers.get(channelId);
    if (!channelVoiceUsers) return;
    const voiceUser = channelVoiceUsers.get(userId);
    if (!voiceUser) return;
    channelVoiceUsers.delete(userId);
    if (!channelVoiceUsers.size) {
      voiceUsers.delete(channelId);
    }
    storeEmitter.emit("voice:left", voiceUser);
  };

  const getVoiceUsersByChannelId = (channelId: string) => {
    return voiceUsers.get(channelId)?.array() || ([] as VoiceUser[]);
  };

  return {
    getVoiceUsersByChannelId,
    setVoiceUsers,
    createVoiceUser,
    removeVoiceUser,
  };
}
