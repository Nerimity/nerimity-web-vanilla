import { t } from "@lingui/core/macro";

import { Emoji } from "../../../components/markup/Emoji";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Avatar } from "../../../components/ui/avatar";
import { Button } from "../../../components/ui/button";
import {
  createServerRole,
  getServerEmojis,
  type GetServerEmojisResponse,
} from "../../../services/serverService";
import { serverRoleStore } from "../../../store/serverRoleStore";
import { serverStore } from "../../../store/serverStore";
import { closestFromEvent } from "../../../utils/dom";
import { router } from "../../../utils/router";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./emojisServerSettingsPage.module.css";

const getStrings = () => ({});

const emojisServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const getServerId = () => serverStore.currentServerId;

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  let emojis: GetServerEmojisResponse[] = [];

  const fetchEmojis = async () => {
    const serverId = getServerId();
    if (!serverId) return;
    const [res] = await getServerEmojis(serverId);
    if (signal.aborted) return;
    if (res) {
      emojis = res;
      rerender();
    }
  };
  fetchEmojis();

  const rerender = () => {
    if (signal.aborted) return;

    el.replaceChildren(
      <SettingsBlock.Group class="group">
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="face" />
          <SettingsBlock.Details title={t`Custom Emojis`} />
          <Button data-action="create-role" icon="add" label={t`Add Emoji`} />
        </SettingsBlock.Root>
        {emojis.map((e) => (
          <EmojiItem emoji={e} />
        ))}
      </SettingsBlock.Group>,
    );
  };

  rerender();

  let createdRoleId = "";
  el.addEventListener(
    "click",
    async (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");
      const action = actionEl?.dataset?.action;
      if (action === "create-role") {
        const [role] = await createServerRole(getServerId()!);
        if (role) {
          createdRoleId = role.id;
          navigateToCreatedRole(role.id);
        }
      }
    },
    { signal },
  );

  const navigateToCreatedRole = (roleId: string) => {
    if (createdRoleId != roleId) return;
    if (signal.aborted) return;
    const role = serverRoleStore.roles.get(getServerId()!)?.has(roleId);
    if (!role) return;
    if (signal.aborted) return;
    router.navigate(`./${roleId}`);
  };

  context.content.replaceChildren(el);

  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };

  return { destroy };
};

const EmojiItem = (props: { emoji: GetServerEmojisResponse }) => {
  const animated = props.emoji.gif;
  const webpAnimated = animated && props.emoji.webp;
  const url = `${props.emoji.id}${animated && !webpAnimated ? ".gif" : ".webp" + (webpAnimated ? "#a" : "")}`;

  return (
    <SettingsBlock.Root data-emoji-id={props.emoji.id}>
      <Emoji icon={url} animate />
      <div class={style.emojiDetails}>
        <input value={props.emoji.name} class={style.input} type="text" />
        <div class={style.emojiCreatedBy}>
          <Avatar user={props.emoji.uploadedBy} size={18} />
          <span>{props.emoji.uploadedBy.username}</span>
        </div>
      </div>
    </SettingsBlock.Root>
  );
};

export { getStrings, emojisServerSettingsPage as create };
