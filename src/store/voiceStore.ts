import type { Instance as SimplePeerInstance } from "@thaunknown/simple-peer";

import { alert } from "../components/ui/modal";
import { socket } from "../services/socket";
import {
  getCachedCredentials,
  postGenerateCredential,
  postJoinVoice,
  postLeaveVoice,
} from "../services/voiceService";
import { type RawVoice } from "../Types";
import { Collection } from "../utils/Collection";
import { storeEmitter } from "../utils/EventEmitter";
import { LazySimplePeer, loadSimplePeer } from "../utils/LazySimplePeer";
import { getLocalItem } from "../utils/localStorage";
import { accountStore } from "./accountStore";
import { channelStore } from "./channelStore";
import { userStore } from "./userStore";

export const voiceStore = createVoiceStore();

const createIceServers = () => [
  ...(getLocalItem("voiceUseTurnServers", true)
    ? [getCachedCredentials()]
    : []),
  {
    urls: ["stun:stun.l.google.com:19302"],
  },
  {
    urls: "stun:stun.relay.metered.ca:80",
  },
  {
    urls: "turn:a.relay.metered.ca:80",
    username: "b9fafdffb3c428131bd9ae10",
    credential: "DTk2mXfXv4kJYPvD",
  },
  {
    urls: "turn:a.relay.metered.ca:80?transport=tcp",
    username: "b9fafdffb3c428131bd9ae10",
    credential: "DTk2mXfXv4kJYPvD",
  },
  {
    urls: "turn:a.relay.metered.ca:443",
    username: "b9fafdffb3c428131bd9ae10",
    credential: "DTk2mXfXv4kJYPvD",
  },
  {
    urls: "turn:a.relay.metered.ca:443?transport=tcp",
    username: "b9fafdffb3c428131bd9ae10",
    credential: "DTk2mXfXv4kJYPvD",
  },
];

const VoiceState = {
  Connecting: 0,
  Connected: 1,
} as const;

type VoiceState = (typeof VoiceState)[keyof typeof VoiceState];

export class VoiceUser {
  serverId?: string;
  channelId: string;
  userId: string;
  state: VoiceState;

  peer?: SimplePeerInstance;

  constructor(data: RawVoice) {
    this.serverId = data.serverId;
    this.channelId = data.channelId;
    this.userId = data.userId;
    this.state = VoiceState.Connecting;
    if (this.userId === accountStore.currentUser?.id) {
      this.state = VoiceState.Connected;
    }
  }
  get user() {
    return userStore.users.get(this.userId);
  }
}

type ChannelUsersMap = Collection<string, VoiceUser>;
type VoiceUsersMap = Collection<string, ChannelUsersMap>;

function createVoiceStore() {
  const voiceUsers = new Collection() as VoiceUsersMap;
  let joinedChannelId: string | null;
  let pendingChannelId: string | null = null;

  const setVoiceUsers = (rawVoices: RawVoice[]) => {
    destroyAll();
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

    const existing = channelVoiceUsers.get(raw.userId);
    if (existing) destroyPeer(existing);

    const voiceUser = new VoiceUser(raw);
    channelVoiceUsers.set(raw.userId, voiceUser);

    const isSelf = raw.userId === accountStore.currentUser?.id;
    if (isSelf && raw.channelId === pendingChannelId) {
      joinedChannelId = raw.channelId;
    }
    if (!isSelf && raw.channelId === joinedChannelId) {
      voiceUser.peer = createPeer(voiceUser, true);
    }

    storeEmitter.emit("voice:joined", voiceUser);
  };
  const removeVoiceUser = (channelId: string, userId: string) => {
    const channelVoiceUsers = voiceUsers.get(channelId);
    const voiceUser = channelVoiceUsers?.get(userId);
    if (!channelVoiceUsers || !voiceUser) return;

    destroyPeer(voiceUser);
    channelVoiceUsers.delete(userId);
    if (!channelVoiceUsers.size) voiceUsers.delete(channelId);

    if (
      userId === accountStore.currentUser?.id &&
      channelId === joinedChannelId
    ) {
      destroyAll();
      joinedChannelId = null;
    }
    storeEmitter.emit("voice:left", voiceUser);
  };

  const removeVoiceUsersByServerId = (serverId: string) => {
    const joinedChannelBelongsToServer =
      !!joinedChannelId &&
      channelStore.channels.get(joinedChannelId)?.serverId === serverId;

    voiceUsers.forEach((channelVoiceUsers, channelId) => {
      if (channelStore.channels.get(channelId)?.serverId !== serverId) return;

      channelVoiceUsers.forEach((voiceUser, userId) => {
        destroyPeer(voiceUser);
        channelVoiceUsers.delete(userId);
        storeEmitter.emit("voice:left", voiceUser);
      });
      if (!channelVoiceUsers.size) voiceUsers.delete(channelId);
    });

    if (joinedChannelBelongsToServer) joinedChannelId = null;
  };

  const removeVoiceUserByServerId = (serverId: string, userId: string) => {
    voiceUsers.forEach((_, channelId) => {
      if (channelStore.channels.get(channelId)?.serverId !== serverId) return;
      removeVoiceUser(channelId, userId);
    });
  };

  const getVoiceUsersByChannelId = (channelId: string) => {
    return voiceUsers.get(channelId)?.array() || ([] as VoiceUser[]);
  };

  let joining = false;
  const joinCall = async (channelId: string) => {
    if (joining) return;
    joining = true;
    pendingChannelId = channelId;
    try {
      await loadSimplePeer();
      if (getLocalItem("voiceUseTurnServers", true)) {
        await postGenerateCredential();
      }
      const [, err] = await postJoinVoice(channelId, socket.socketId);
      if (err) return alert({ message: err.message });
      joinedChannelId = channelId;
      storeEmitter.emit("voice:self_joined", { channelId });
    } finally {
      joining = false;
      pendingChannelId = null;
    }
  };

  const destroyPeer = (voiceUser: VoiceUser) => {
    const peer = voiceUser.peer;
    if (!peer) return;
    voiceUser.peer = undefined;
    voiceUser.state = VoiceState.Connecting;
    peer.destroy();
  };

  const destroyAll = () => {
    voiceUsers.array().forEach((u) =>
      u.array().forEach((voiceUser) => {
        if (!voiceUser.peer) return;
        destroyPeer(voiceUser);
        storeEmitter.emit("voice:updateUser", voiceUser);
      }),
    );
  };

  const rejoinCall = () => {
    if (!joinedChannelId) return;
    return joinCall(joinedChannelId);
  };

  const leaveCall = async (reason?: "connection_lost") => {
    destroyAll();
    if (!joinedChannelId) return;
    if (reason === "connection_lost") {
      return;
    }
    const channelId = joinedChannelId;
    const currentUserId = accountStore.currentUser?.id;
    if (currentUserId) removeVoiceUser(channelId, currentUserId);
    const [, err] = await postLeaveVoice(channelId);
    destroyAll();
    if (err) {
      return alert({ message: err.message });
    }
  };

  const createPeer = (voiceUser: VoiceUser, initiator: boolean) => {
    const peer: SimplePeerInstance = new LazySimplePeer!({
      initiator,
      trickle: true,
      config: {
        iceServers: createIceServers(),
      },
    });

    peer.on("signal", (signal) => {
      socket.emitVoiceSignal(voiceUser.channelId, voiceUser.userId, signal);
    });
    peer.on("connect", () => {
      console.log("connected to", voiceUser.user?.username);
      voiceUser.state = VoiceState.Connected;
      storeEmitter.emit("voice:updateUser", voiceUser);
    });

    peer.on("error", (err) => console.error(voiceUser.user?.username, err));
    peer.on("close", () => {
      if (voiceUser.peer !== peer) return;
      voiceUser.peer = undefined;
      voiceUser.state = VoiceState.Connecting;
      storeEmitter.emit("voice:updateUser", voiceUser);
    });

    return peer;
  };

  const handleSignalReceived = (opts: {
    userId: string;
    channelId: string;
    signal: any;
  }) => {
    if (
      opts.channelId !== joinedChannelId &&
      opts.channelId !== pendingChannelId
    )
      return;
    const channelVoiceUsers = voiceUsers.get(opts.channelId);
    const voiceUser = channelVoiceUsers?.get(opts.userId);
    if (!voiceUser) return;

    const peer = voiceUser.peer || createPeer(voiceUser, false);
    peer.signal(opts.signal);

    voiceUser.peer = peer;
  };

  return {
    get joinedChannelId() {
      return joinedChannelId;
    },
    handleSignalReceived,
    rejoinCall,
    joinCall,
    leaveCall,
    getVoiceUsersByChannelId,
    setVoiceUsers,
    createVoiceUser,
    removeVoiceUser,
    removeVoiceUsersByServerId,
    removeVoiceUserByServerId,
  };
}
