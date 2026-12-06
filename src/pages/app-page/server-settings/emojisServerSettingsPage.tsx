import { t } from "@lingui/core/macro";

import { createFileInput } from "../../../components/FileInput";
import { Emoji } from "../../../components/markup/Emoji";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Avatar } from "../../../components/ui/avatar";
import { Button } from "../../../components/ui/button";
import { alert } from "../../../components/ui/modal";
import { MAX_IMAGE_UPLOAD_SIZE } from "../../../config";
import { nerimityCDNUploadRequest } from "../../../services/cdnService";
import {
  addEmoji,
  deleteEmoji,
  getServerEmojis,
  updateEmoji,
  type GetServerEmojisResponse,
} from "../../../services/serverService";
import { accountStore } from "../../../store/accountStore";
import { serverStore } from "../../../store/serverStore";
import { closestFromEvent } from "../../../utils/dom";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./emojisServerSettingsPage.module.css";

const getStrings = () => ({});

const emojisServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const getServerId = () => serverStore.currentServerId;

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  let emojis: GetServerEmojisResponse[] = [];

  const sleep = (sleepFor: number) =>
    new Promise<void>((res) =>
      setTimeout(() => {
        res();
      }, sleepFor),
    );

  const uploadEmojis = async (files?: File[]) => {
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const name = formatFileEmojiName(file);
      if (!name?.trim()) continue;

      const [res, err] = await nerimityCDNUploadRequest({
        type: "emojis",
        file,
      });
      if (err) {
        alert({ message: err.message });
        break;
      }
      const [emoji, emojiErr] = await addEmoji(
        getServerId()!,
        res!.fileId,
        name,
      );
      if (emojiErr) {
        alert({ message: emojiErr.message });
        break;
      }

      emojis.unshift({
        ...(emoji as any),
        uploadedBy: accountStore.currentUser!,
        uploadedById: accountStore.currentUser?.id!,
      });
      rerender();
      sleep(800);
    }
  };

  const fileInput = createFileInput({
    signal,
    multiple: true,
    onChange: uploadEmojis,
    imageOnly: true,
    maxSize: MAX_IMAGE_UPLOAD_SIZE,
  });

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

  let renderAc = new AbortController();
  const rerender = () => {
    renderAc.abort();
    if (signal.aborted) return;
    renderAc = new AbortController();
    const sig = renderAc.signal;

    el.replaceChildren(
      <SettingsBlock.Group class="group">
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="face" />
          <SettingsBlock.Details title={t`Custom Emojis`} />
          <Button data-action="create" icon="add" label={t`Add Emoji`} />
        </SettingsBlock.Root>
        {emojis.map((e) => (
          <EmojiItem emoji={e} />
        ))}
      </SettingsBlock.Group>,
    );

    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      input.addEventListener(
        "blur",
        async (e) => {
          const emojiEl = closestFromEvent(e, "[data-emoji-id]");
          const emojiId = emojiEl?.dataset?.emojiId;

          const emoji = emojis.find((emoji) => emoji.id === emojiId);
          if (!emoji) return;
          if (emoji.name === input.value) return;
          if (!input.value) return rerender();

          const [res, err] = await updateEmoji(
            getServerId()!,
            emojiId!,
            input.value,
          );
          if (err) {
            rerender();
            return alert({ message: err.message });
          }
          emoji.name = res.name;
          rerender();
        },
        { signal: sig },
      );
    });
  };

  rerender();

  el.addEventListener(
    "click",
    async (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");
      const action = actionEl?.dataset?.action;

      const emojiEl = closestFromEvent(event, "[data-emoji-id]");
      const emojiId = emojiEl?.dataset?.emojiId;

      if (action === "delete") {
        if (!emojiId) return;
        const [, err] = await deleteEmoji(getServerId()!, emojiId);
        if (err) {
          alert({ message: err.message });
          return;
        }
        emojis = emojis.filter((e) => e.id !== emojiId);
        rerender();
      }

      if (action === "create") {
        fileInput.trigger();
      }
    },
    { signal },
  );

  el.addEventListener(
    "input",
    (e) => {
      const inputEl = e.target as HTMLInputElement;
      inputEl.value = inputEl.value.replace(/[^0-9a-zA-Z]/g, "_");
    },
    { signal },
  );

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
        <input
          value={props.emoji.name}
          class={style.input}
          type="text"
          maxlength={15}
          spellcheck="false"
        />
        <div class={style.emojiCreatedBy}>
          <Avatar user={props.emoji.uploadedBy} size={16} />
          <span>{props.emoji.uploadedBy.username}</span>
        </div>
      </div>
      <Button icon="delete" alert data-action="delete" />
    </SettingsBlock.Root>
  );
};

export { getStrings, emojisServerSettingsPage as create };

function formatFileEmojiName(file: File) {
  const name = file.name.split(".")[0];
  if (!name) return;
  return name.substring(0, 15);
}
