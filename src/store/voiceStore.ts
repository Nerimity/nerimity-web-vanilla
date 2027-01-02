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

type RemoteStream = {
  stream: MediaStream;
  tracks: MediaStreamTrack[];
};

export class VoiceUser {
  serverId?: string;
  channelId: string;
  userId: string;
  state: VoiceState;
  remoteStreams: RemoteStream[] = [];
  audio?: HTMLAudioElement;

  micStream?: MediaStream;
  videoStream?: MediaStream;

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

  const state = {
    deafened: false,
    joinedChannelId: null as string | null,
    pendingChannelId: null as string | null,
  };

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

  const getVoiceUser = (channelId: string, userId: string) => {
    const channelVoiceUsers = voiceUsers.get(channelId);
    if (!channelVoiceUsers) return null;
    return channelVoiceUsers.get(userId) || null;
  };

  const getJoinedVoiceUser = (userId: string) => {
    const joinedChannelId = state.joinedChannelId;
    if (!joinedChannelId) return null;
    return getVoiceUser(joinedChannelId, userId);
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
    if (isSelf && raw.channelId === state.pendingChannelId) {
      state.joinedChannelId = raw.channelId;
    }
    if (!isSelf && raw.channelId === state.joinedChannelId) {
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
      channelId === state.joinedChannelId
    ) {
      destroyAll();
      state.joinedChannelId = null;
    }
    storeEmitter.emit("voice:left", voiceUser);
  };

  const removeVoiceUsersByServerId = (serverId: string) => {
    const joinedChannelBelongsToServer =
      !!state.joinedChannelId &&
      channelStore.channels.get(state.joinedChannelId)?.serverId === serverId;

    voiceUsers.forEach((channelVoiceUsers, channelId) => {
      if (channelStore.channels.get(channelId)?.serverId !== serverId) return;

      channelVoiceUsers.forEach((voiceUser, userId) => {
        destroyPeer(voiceUser);
        channelVoiceUsers.delete(userId);
        storeEmitter.emit("voice:left", voiceUser);
      });
      if (!channelVoiceUsers.size) voiceUsers.delete(channelId);
    });

    if (joinedChannelBelongsToServer) state.joinedChannelId = null;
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
    destroyAll();
    joining = true;
    state.pendingChannelId = channelId;
    try {
      await loadSimplePeer();
      if (getLocalItem("voiceUseTurnServers", true)) {
        await postGenerateCredential();
      }
      const [, err] = await postJoinVoice(channelId, socket.socketId);
      if (err) return alert({ message: err.message });
      state.joinedChannelId = channelId;
      storeEmitter.emit("voice:self_joined", { channelId });
    } finally {
      joining = false;
      state.pendingChannelId = null;
    }
  };

  const destroyPeer = (voiceUser: VoiceUser) => {
    voiceUser.remoteStreams = [];
    if (voiceUser.audio) voiceUser.audio.srcObject = null;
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
    if (!state.joinedChannelId) return;
    return joinCall(state.joinedChannelId);
  };

  const leaveCall = async (reason?: "connection_lost") => {
    destroyAll();
    if (!state.joinedChannelId) return;
    if (reason === "connection_lost") {
      return;
    }
    const channelId = state.joinedChannelId;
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
      voiceUser.remoteStreams = [];
      voiceUser.state = VoiceState.Connecting;
      storeEmitter.emit("voice:updateUser", voiceUser);
    });

    peer.on("track", (track, stream) => {
      console.log("track received", track, stream);
      handleTrackReceived(voiceUser, track, stream);
    });

    return peer;
  };

  const handleSignalReceived = (opts: {
    userId: string;
    channelId: string;
    signal: any;
  }) => {
    if (
      opts.channelId !== state.joinedChannelId &&
      opts.channelId !== state.pendingChannelId
    )
      return;
    const channelVoiceUsers = voiceUsers.get(opts.channelId);
    const voiceUser = channelVoiceUsers?.get(opts.userId);
    if (!voiceUser) return;

    const peer = voiceUser.peer || createPeer(voiceUser, false);
    peer.signal(opts.signal);

    voiceUser.peer = peer;
  };

  const getActiveRemoteStream = (userId: string, kind: "audio" | "video") => {
    const voiceUser = getJoinedVoiceUser(userId);
    if (!voiceUser) return null;

    if (kind === "audio") {
      return voiceUser.remoteStreams?.find((stream) =>
        stream.tracks.every((track) => track.kind === "audio"),
      )?.stream;
    }

    return voiceUser.remoteStreams?.find((stream) =>
      stream.tracks.find((track) => track.kind === "video"),
    )?.stream;
  };

  const handleTrackReceived = (
    voiceUser: VoiceUser,
    track: MediaStreamTrack,
    stream: MediaStream,
  ) => {
    const userId = voiceUser.userId;
    let remote = voiceUser.remoteStreams.find((r) => r.stream.id === stream.id);

    if (!remote) {
      const entry: RemoteStream = { stream, tracks: [] };
      voiceUser.remoteStreams.push(entry);
      remote = entry;

      stream.onremovetrack = (event) => {
        // const activeAudioStream = getActiveRemoteStream(userId, "audio");

        // if (activeAudioStream?.id === stream.id) {
        //   console.log("audio");
        // }

        entry.tracks = entry.tracks.filter((t) => t.id !== event.track.id);
        if (!entry.tracks.length) {
          voiceUser.remoteStreams = voiceUser.remoteStreams.filter(
            (r) => r !== entry,
          );
        }
        storeEmitter.emit("voice:updateUser", voiceUser);
      };
    }

    remote.tracks.push(track);

    const activeAudio = getActiveRemoteStream(userId, "audio");

    if (activeAudio) {
      const audio = voiceUser.audio || new Audio();

      if (audio.srcObject !== activeAudio) {
        const outputDeviceId = getLocalItem("outputDeviceId");
        if (outputDeviceId) {
          audio.setSinkId(outputDeviceId).catch(console.error);
        }
        audio.srcObject = activeAudio;
        audio.play().catch(console.error);
      }
      voiceUser.audio = audio;
    }
    storeEmitter.emit("voice:updateUser", voiceUser);
  };

  // const getMicStream = async () => {
  //   const deviceId = getLocalItem("inputDeviceId")!;
  //   const constraints = getLocalItem("voiceMicConstraints")!;

  //   const audioConstraints: MediaTrackConstraints = {
  //     echoCancellation: constraints.echo,
  //     noiseSuppression: constraints.noise,
  //     autoGainControl: constraints.gain,
  //   };

  //   return navigator.mediaDevices.getUserMedia({
  //     video: false,
  //     audio: {
  //       ...audioConstraints,
  //       ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
  //     },
  //   });
  // };

  // const addStreamToPeers = (stream: MediaStream) => {
  //   const channelId = joinedChannelId;
  //   if (!channelId) return;
  //   const voiceUsers = getVoiceUsersByChannelId(channelId);
  //   voiceUsers.forEach((v) => v.peer?.addStream(stream));
  // };

  // const enableMic = async () => {
  //   if (micStream) return;

  //   const stream = await getMicStream();

  //   micStream = stream;
  // };

  return {
    get state() {
      return state;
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
