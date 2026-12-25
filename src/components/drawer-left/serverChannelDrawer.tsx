import { t } from "@lingui/core/macro";
import morphdom from "morphdom";

import { channelStore, type Channel } from "../../store/channelStore";
import { serverStore } from "../../store/serverStore";
import { voiceStore } from "../../store/voiceStore";
import { ChannelType } from "../../Types";
import { closestFromEvent } from "../../utils/dom";
import { storeEmitter } from "../../utils/EventEmitter";
import { getFont } from "../../utils/font";
import { HoverAnimator } from "../../utils/HoverAnimator";
import { reconcile } from "../../utils/html";
import { router } from "../../utils/router";
import { CdnIcon } from "../cdnIcon";
import { createServerContextMenuHandler } from "../context-menus/ServerContextMenu";
import { Icon } from "../icon";
import {
  handleTypingIndicator,
  typingEmitter,
} from "../message-pane/typingIndicator";
import { NotificationPill } from "../NotificationPill";
import { createPillUpdater, Pill } from "../Pill";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { Drawer } from "../ui/drawer";
import { Item } from "../ui/item";
import { Link } from "../ui/link";

import style from "./serverChannelDrawer.module.css";

const HeaderPill = () => {
  const server = serverStore.currentServer();
  return (
    <Pill
      server={server}
      label={server?.name}
      suffix={
        server?.verified ? (
          <Icon name="verified" class={style.verifiedIcon} />
        ) : undefined
      }
    />
  );
};

export const createServerChannelDrawer = () => {
  let channelListEl = (
    <div class={style.serverChannelList}></div>
  ) as HTMLDivElement;

  const headerItemsEl = (
    <div class={style.headerItems}></div>
  ) as HTMLDivElement;

  const rerenderHeader = () => {
    const showCustomize = serverStore.currentServer()?.customizePage;
    headerItemsEl.style.display = showCustomize ? "flex" : "none";
    morphdom(
      headerItemsEl,
      <div>
        <Item.Base
          class={style.item}
          selected={!!router.match("/app/servers/:serverId/customize")}
          href={`/app/servers/${serverStore.currentServerId}/customize`}
        >
          <Icon class={style.icon} name="dashboard_customize" outlined />
          <Item.Label>{t`Customize`}</Item.Label>
        </Item.Base>
        <Item.Base
          class={style.item}
          selected={!!router.match("/app/servers/:serverId/members")}
          href={`/app/servers/${serverStore.currentServerId}/members`}
        >
          <Icon class={style.icon} name="group" outlined />
          <Item.Label>{t`Members`}</Item.Label>
        </Item.Base>
      </div>,
      { childrenOnly: true },
    );
  };
  rerenderHeader();

  let headerEl = (
    <div class={style.header}>
      <HeaderPill />
      <Button
        data-server-id={serverStore.currentServerId}
        class={style.headerButton}
        icon="more_horiz"
      />
    </div>
  ) as HTMLDivElement;
  let containerEl = (
    <div class={style.outerContainer}>
      <div class={style.headerBackdrop}></div>
      <div class={[style.container, "scrollbarHover"]}>
        {headerEl}
        {headerItemsEl}
        {channelListEl}
      </div>
    </div>
  ) as HTMLDivElement;
  const updatePill = createPillUpdater(() => containerEl, HeaderPill);

  let hoverAnimator: HoverAnimator | null = null;
  const abortController = new AbortController();
  const { signal } = abortController;

  createServerContextMenuHandler({
    mode: "click",
    signal,
    el: headerEl,
  });

  const renderList = (opts?: {
    channelId?: string;
    forceRecreate?: boolean;
  }) => {
    rerenderHeader();
    const serverChannels = serverStore.currentChannelsSorted.value() || [];

    handleTypingIndicator?.updateChannelIds(serverChannels.map((c) => c.id));

    if (!channelListEl) return;

    if (!serverChannels.length) {
      channelListEl.replaceChildren();
      return;
    }

    reconcile({
      container: channelListEl,
      dataAttr: "channel-id",
      values: serverChannels,
      valueId: "id",
      create: channelItemHelper.create,
      shouldRecreate(_, item) {
        if (opts?.forceRecreate) return true;
        return opts?.channelId === item.id;
      },
    });
  };

  serverStore.currentChannelsSorted.onUpdate(() => renderList(), signal);
  storeEmitter.on(
    "noti_settings:update",
    () => renderList({ forceRecreate: true }),
    signal,
  );

  storeEmitter.on(
    ["voice:joined", "voice:left"],
    (event) => {
      const currentServer = event.serverId === serverStore.currentServerId;
      if (!currentServer) return;
      renderList(event);
    },
    signal,
  );
  storeEmitter.on(
    "channel:notify_update",
    (event) => {
      const currentServer = event.serverId === serverStore.currentServerId;
      if (!currentServer) return;
      renderList(event);
    },
    signal,
  );
  storeEmitter.on(
    "server:update_role",
    (event) => {
      if (!event.hasRole) return;
      renderList();
    },
    signal,
  );

  storeEmitter.on(
    "navigate:channelId",
    () => {
      channelItemHelper.updateSelected(
        channelListEl!,
        channelStore.currentChannelId!,
      );
    },
    signal,
  );
  storeEmitter.on("ws:authStateUpdate", updatePill, signal);
  storeEmitter.on(
    "navigate:serverId",
    () => {
      headerEl
        .querySelector("[data-server-id]")
        ?.setAttribute("data-server-id", serverStore.currentServerId!);
      updatePill();
    },
    signal,
  );

  router.createMatchListener(
    "/app/servers/:serverId/customize",
    rerenderHeader,
    { signal },
  );
  router.createMatchListener("/app/servers/:serverId/members", rerenderHeader, {
    signal,
  });

  const render = () => {
    hoverAnimator = new HoverAnimator(containerEl, [
      {
        trigger: `.${style.item}:not(.${style.categoryItem})`,
        image: ".channelIcon img",
        crossAnimate: {
          attr: "data-category-id",
          targetAttr: "data-channel-id",
          target: "img",
        },
      },
      { trigger: `.${style.categoryItem}`, image: ".channelIcon img" },
    ]);

    channelListEl.addEventListener(
      "click",
      (e) => {
        if (closestFromEvent(e, `.${style.item}`)) {
          Drawer().updatePage({ page: 1 });
        }
      },
      { signal },
    );

    renderList();

    return containerEl;
  };

  const destroy = () => {
    abortController.abort();
    hoverAnimator?.destroy();
    channelListEl.remove();
    (channelListEl as any) = null;

    containerEl?.remove();
    (containerEl as any) = null;
  };

  // payload[channelId] = userIds[]
  typingEmitter.on(
    "typing:update",
    (typingChannels) => {
      const channelEls = channelListEl.querySelectorAll(`.${style.item}`);
      channelEls.forEach((c) => {
        const el = c as HTMLDivElement;
        const typingEl = el.querySelector(
          `.${style.typingIcon}`,
        ) as HTMLDivElement;
        typingEl?.classList.toggle(
          style.hide!,
          !typingChannels[(el.parentElement as HTMLElement).dataset.channelId!],
        );
      });
    },
    signal,
  );

  return {
    destroy,
    render,
  };
};

const createChannelItemHelper = () => {
  const create = (channel: Channel) => {
    const isCategory = channel.type === ChannelType.CATEGORY;

    const notification = channelStore.notificationsMemo.value()[channel.id];

    const voiceUsers = voiceStore.getVoiceUsersByChannelId(channel.id);
    const voiceCount = voiceUsers.length;

    return (
      <div data-channel-id={channel.id} data-category-id={channel.categoryId}>
        <Item.Base
          class={[style.item, isCategory && style.categoryItem]}

          title={channel.name}
          href={
            isCategory
              ? undefined
              : `/app/servers/${channel.serverId}/${channel.id}`
          }
          disabled={isCategory}
          selected={channelStore.currentChannelId === channel.id}
          alert={!!notification}
        >
          <>
            <CdnIcon
              class="channelIcon"
              size={isCategory ? 10 : 16}
              channel={channel}
            />
            <Item.Label
              class={[style.itemLabel, isCategory && style.categoryLabel]}
              size={isCategory ? 12 : 14}
            >
              {channel.name}
            </Item.Label>
            {notification && notification > 0 ? (
              <NotificationPill count={notification} />
            ) : null}

            <Icon
              class={[
                style.typingIcon,
                !handleTypingIndicator?.typingUsers.get(channel.id)?.size &&
                  style.hide,
              ]}
              name="more_horiz"
              outlined
            />
          </>
        </Item.Base>

        {!!voiceCount && (
          <div class={style.voiceUserList}>
            <div class={style.callTitle}>
              <Icon name="call" />
              <div>{t`In Call ~ ${voiceCount}`}</div>
            </div>
            {voiceUsers.map((v) => {
              const user = v.user;
              const font = getFont(v.user?.profile?.font);
              return (
                <Link
                  data-user-id={user?.id}
                  href={`/app/profile/${user?.id}`}
                  class={style.voiceUser}
                >
                  <Avatar size={18} user={v.user} />
                  <div class={[font?.class, "font"]}>{user?.username}</div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const updateSelected = (container: HTMLElement, channelId: string) => {
    const selected = container.querySelector(
      `.${style.item}[data-selected="true"]`,
    );

    if (selected) {
      selected.setAttribute("data-selected", "false");
    }

    const item = container.querySelector(
      `[data-channel-id="${channelId}"] .${style.item}`,
    );

    item?.setAttribute("data-selected", "true");
  };

  return {
    updateSelected,
    create,
  };
};

const channelItemHelper = createChannelItemHelper();
