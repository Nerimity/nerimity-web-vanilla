import { t } from "@lingui/core/macro";

import { CdnIcon } from "../../../components/cdnIcon";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Radiobox } from "../../../components/ui/radiobox";
import { accountStore } from "../../../store/accountStore";
import { channelStore } from "../../../store/channelStore";
import { serverStore } from "../../../store/serverStore";
import { ChannelType, NotificationMode } from "../../../Types";
import { storeEmitter } from "../../../utils/EventEmitter";
import { router } from "../../../utils/router";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./notificationServerSettingsPage.module.css";

const getStrings = () => ({});

const notificationServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();

  const route = router.match<{ channelId?: string }>(
    "/app/servers/:serverId/settings/notifications/:channelId",
  );

  const { signal } = ac;

  const server = () => serverStore.currentServer();
  const channel = () =>
    channelStore.channels.get(route?.params.channelId || "");

  const notifications = accountStore.notificationSettings;

  const id = channel()?.id || server()?.id || "";

  const currentPingMode = () =>
    notifications.get(id)?.notificationPingMode ?? (channel()?.id ? null : 0);

  const currentSoundMode = () =>
    notifications.get(id)?.notificationSoundMode ?? (channel()?.id ? null : 0);

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  const RadioboxGroup = ({ type }: { type: "ping" | "sound" }) => {
    const id = type === "ping" ? "ping-mode" : "sound-mode";
    const mode = type === "ping" ? currentPingMode : currentSoundMode;

    const disabled = (value: null | NotificationMode) => {
      let disabled = false;
      if (id === "sound-mode") {
        if (currentPingMode() !== null && value === null) {
          disabled = true;
        }

        if (
          currentPingMode() === NotificationMode.MENTIONS_ONLY &&
          value === NotificationMode.ALL
        ) {
          disabled = true;
        }

        if (currentPingMode() === NotificationMode.MUTE) {
          disabled = true;
        }
      }
      return disabled;
    };

    return (
      <Radiobox.Group id={id}>
        {channel() && (
          <Radiobox.Root disabled={disabled(null)} checked={mode() === null}>
            <Radiobox.Box />
            <Radiobox.Label>{t`Initial`}</Radiobox.Label>
          </Radiobox.Root>
        )}
        <Radiobox.Root
          disabled={disabled(NotificationMode.ALL)}
          checked={mode() === NotificationMode.ALL}
        >
          <Radiobox.Box />
          <Radiobox.Label>{t`Everything`}</Radiobox.Label>
        </Radiobox.Root>
        <Radiobox.Root
          disabled={disabled(NotificationMode.MENTIONS_ONLY)}
          checked={mode() === NotificationMode.MENTIONS_ONLY}
        >
          <Radiobox.Box />
          <Radiobox.Label>{t`Mentions Only`}</Radiobox.Label>
        </Radiobox.Root>
        <Radiobox.Root
          disabled={disabled(NotificationMode.MUTE)}
          checked={mode() === NotificationMode.MUTE}
        >
          <Radiobox.Box /> <Radiobox.Label>{t`Mute`}</Radiobox.Label>
        </Radiobox.Root>
      </Radiobox.Group>
    );
  };

  const rerender = () => {
    el.replaceChildren(
      <>
        {channel() && (
          <div>
            <Button
              icon="chevron_backward"
              href="../"
              label={t`Back`}
              class={style.back}
              primary
            />
          </div>
        )}
        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="notifications" />
            <SettingsBlock.Details
              description={t`Display a notification indicator.`}
              title={<strong>{t`Ping`}</strong>}
            />
          </SettingsBlock.Root>
          <SettingsBlock.Root>
            <RadioboxGroup type="ping" />
          </SettingsBlock.Root>
        </SettingsBlock.Group>
        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="volume_up" />
            <SettingsBlock.Details
              description={t`Make a sound when receiving a notification.`}
              title={<strong>{t`Sound`}</strong>}
            />
          </SettingsBlock.Root>
          <SettingsBlock.Root>
            <RadioboxGroup type="sound" />
          </SettingsBlock.Root>
        </SettingsBlock.Group>
        <div class={style.gap}></div>
        {!channel() && <ChannelsBlock />}
      </>,
    );
  };

  rerender();

  Radiobox.createHandler({
    signal,
    el,
    onChange(event) {
      const type = event.id === "ping-mode" ? "ping" : "sound";

      const index = event.index;

      if (channel()) {
        accountStore.updateUserNotificationSettings({
          serverId: server()?.id,
          channelId: channel()?.id,
          ...(type === "ping"
            ? { pingMode: index == 0 ? null : index - 1 }
            : { soundMode: index == 0 ? null : index - 1 }),
        });
      } else {
        accountStore.updateUserNotificationSettings({
          serverId: server()?.id,
          ...(type === "ping" ? { pingMode: index } : { soundMode: index }),
        });
      }
    },
  });

  storeEmitter.on("noti_settings:update", rerender, signal);

  context.content.replaceChildren(el);

  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };

  return { destroy };
};

export { getStrings, notificationServerSettingsPage as create };

const ChannelsBlock = () => {
  const channels = serverStore.currentChannelsSorted
    .rerun()
    ?.filter((c) => c.type === ChannelType.SERVER_TEXT);

  const hasOverride = (channelId: string) => {
    const setting = accountStore.notificationSettings.get(channelId);
    const pingMode = setting?.notificationPingMode;
    const soundMode = setting?.notificationSoundMode;
    const combined = pingMode || soundMode;
    return combined !== undefined && combined !== null;
  };

  const overrides = () => {
    return channels?.filter((c) => hasOverride(c.id));
  };

  const sortedChannels = () => [
    ...(overrides() || []),
    ...(channels?.filter((c) => !hasOverride(c.id)) || []),
  ];

  return (
    <div>
      <SettingsBlock.Group>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="tag" />
          <SettingsBlock.Details
            title={<strong>{t`Channels`}</strong>}
            description={t`Manage notifications per channel.`}
          />
        </SettingsBlock.Root>
        {sortedChannels().map((c) => (
          <SettingsBlock.Root href={`./${c.id}`}>
            {c.icon ? (
              <CdnIcon channel={c} size={18} />
            ) : (
              <SettingsBlock.Icon name="tag" />
            )}
            <SettingsBlock.Details
              title={c.name! + `${hasOverride(c.id) ? "*" : ""}`}
            />
          </SettingsBlock.Root>
        ))}
      </SettingsBlock.Group>
    </div>
  );
};
