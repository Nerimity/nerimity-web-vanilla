import { t } from "@lingui/core/macro";

import { channelStore } from "../store/channelStore";
import { voiceStore, VoiceUser } from "../store/voiceStore";
import { storeEmitter } from "../utils/EventEmitter";
import { reconcile } from "../utils/html";
import { Avatar } from "./ui/avatar";
import { Button } from "./ui/button";
import { Link } from "./ui/link";

import style from "./CallHeader.module.css";

// call
// call_end

// headset_mic
// headset_off

// mic
// mic_off

export const CallHeader = (props: { signal: AbortSignal }) => {
  const participantsEl = (
    <div class={style.participantList}></div>
  ) as HTMLDivElement;

  const toggleMicButton = (
    <Button icon="mic_off" alert label={t`Muted`} />
  ) as HTMLElement;

  const joinCallButton = (
    <Button icon="call" label={t`Join`} primary success />
  ) as HTMLElement;
  const leaveCallButton = (
    <Button icon="call_end" label={t`Leave`} primary alert />
  ) as HTMLElement;

  const footerButtonsEl = (
    <div class={style.buttons}>
      {toggleMicButton}
      {leaveCallButton}
      {joinCallButton}
    </div>
  );

  const el = (
    <div class={style.callHeaderContainer}>
      {participantsEl}
      <div class={style.footer}>{footerButtonsEl}</div>
    </div>
  ) as HTMLDivElement;

  const currentChannelVoiceUsers = () => {
    const channelId = channelStore.currentChannelId;
    const voiceUsers = voiceStore.getVoiceUsersByChannelId(channelId!);
    return voiceUsers;
  };

  const update = (opts?: { rerenderUserId?: string }) => {
    const channelId = channelStore.currentChannelId;

    const voiceUsers = currentChannelVoiceUsers();
    if (!voiceUsers.length) {
      participantsEl.replaceChildren();
      el.style.display = "none";
      return;
    }
    el.style.display = "flex";

    let callJoined = voiceStore.joinedChannelId === channelId;

    if (callJoined) {
      toggleMicButton.style.display = "flex";
      leaveCallButton.style.display = "flex";
      joinCallButton.style.display = "none";
      el.dataset.joined = "true";
    } else {
      toggleMicButton.style.display = "none";
      leaveCallButton.style.display = "none";
      joinCallButton.style.display = "flex";
      el.dataset.joined = "false";
    }

    reconcile({
      container: participantsEl,
      dataAttr: "user-id",

      values: voiceUsers,
      valueId: "userId",
      shouldRecreate(__, item, _) {
        if (opts?.rerenderUserId) {
          if (opts.rerenderUserId === item.userId) {
            return true;
          }
        }
        return false;
      },
      create(item) {
        return (
          <>
            <ParticipantItem voiceUser={item} />
          </>
        );
      },
    });
  };
  update();

  storeEmitter.on("navigate:channelId", () => update(), props.signal);
  storeEmitter.on("ws:authStateUpdate", () => update(), props.signal);
  storeEmitter.on(
    ["voice:joined", "voice:left", "voice:self_joined"],
    (event) => {
      if (event.channelId !== channelStore.currentChannelId) return;
      update();
    },
    props.signal,
  );
  storeEmitter.on(
    "voice:updateUser",
    (event) => {
      if (event.channelId !== channelStore.currentChannelId) return;
      update({
        rerenderUserId: event.userId,
      });
    },
    props.signal,
  );

  joinCallButton.addEventListener(
    "click",
    () => {
      voiceStore.joinCall(channelStore.currentChannelId!);
    },
    { signal: props.signal },
  );
  leaveCallButton.addEventListener(
    "click",
    () => {
      voiceStore.leaveCall(channelStore.currentChannelId!);
    },
    { signal: props.signal },
  );

  return el;
};

const ParticipantItem = (props: { voiceUser: VoiceUser }) => {
  const user = props.voiceUser.user;

  return (
    <Link
      href={`/app/profile/${user?.id}`}
      data-user-id={user?.id}
      data-state={props.voiceUser.state}
      class={style.participantItem}
    >
      <Avatar size={72} user={{ ...user!, badges: 0 }} />
    </Link>
  );
};
