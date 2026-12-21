import { t } from "@lingui/core/macro";

import { formatMessage } from "../../../components/message-pane/utils";
import { Button } from "../../../components/ui/button";
import { handleFormatBar, Input } from "../../../components/ui/input";
import { createModal, Modal } from "../../../components/ui/modal";
import {
  deleteChannelNotice,
  getChannelNotice,
  updateChannelNotice,
} from "../../../services/channelService";
import {
  deleteUserChannelNotice,
  getUserChannelNotice,
  updateUserChannelNotice,
} from "../../../services/userService";
import type { RawUser } from "../../../Types";
import { closestFromEvent } from "../../../utils/dom";

import style from "./UpdateNoticeModal.module.css";

export const createUpdateNoticeModal = (props?: {
  channelId?: string;
  serverId?: string;
  bot?: () => RawUser | undefined;
  botToken?: () => string | null | undefined;
}) => {
  const abortController = new AbortController();
  const { signal } = abortController;

  let changing = false;

  const UpdateButton = ({ mode }: { mode: "delete" | "update" }) => {
    const deleteLabel = changing ? t`Deleting...` : t`Delete`;
    const updateLabel = changing ? t`Updating...` : t`Update`;

    return (
      <Button
        data-action="update"
        label={mode === "delete" ? deleteLabel : updateLabel}
        icon={mode === "delete" ? "delete" : "check"}
        primary
        alert={mode === "delete"}
      />
    );
  };

  let buttonEl = (<UpdateButton mode="update" />) as HTMLDivElement;
  const modal = (
    <Modal.Root ignoreBgClick>
      <Modal.Header
        label={props?.channelId ? t`Channel Notice` : t`DM Notice`}
        icon="info"
      />
      <Modal.Body width="400px">
        <div class={style.body}>
          <Input
            showFormatBarEmoji
            showFormatBar
            id="noticeInput"
            type="textarea"
            placeholder="Don't talk to me if you're an insect."
          />

          <div class={style.error}></div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button
          data-action="close"
          label={t`Don't Update`}
          icon="close"
          hoverBorder
        />
        {buttonEl}
      </Modal.Footer>
    </Modal.Root>
  ) as HTMLDivElement;

  const updateButton = () => {
    const newBtn = (
      <UpdateButton
        mode={!initialContent || inputEl().value.trim() ? "update" : "delete"}
      />
    ) as HTMLDivElement;
    buttonEl.replaceWith(newBtn);
    buttonEl = newBtn;
  };

  const inputEl = () => modal.querySelector("#noticeInput") as HTMLInputElement;

  handleFormatBar({
    signal,
    inputContainer: modal,
    onTextUpdate(text) {
      inputEl().value = text;
    },
  });

  const setError = (val?: string) => {
    const el = modal.querySelector(`.${style.error}`) as HTMLDivElement;
    el.style.display = val ? "flex" : "none";
    el.textContent = val || "";
  };

  let initialContent = "";
  modal.addEventListener(
    "click",
    async (event) => {
      const button = closestFromEvent(event, `[data-action]`);
      if (!button) return;

      if (button.dataset.action === "update") {
        const newContent = inputEl().value.trim();

        if (newContent === initialContent) {
          abortController.abort();
          return;
        }

        if (changing) return;
        changing = true;
        setError();
        updateButton();

        const [, error] = await (newContent
          ? updateNotice(formatMessage({ content: newContent }))
          : deleteNotice());

        changing = false;
        updateButton();
        if (error) {
          setError(error.message);
          return;
        }

        abortController.abort();
      }
      if (button.dataset.action === "close") {
        abortController.abort();
      }
    },
    { signal },
  );

  inputEl().addEventListener(
    "input",
    () => {
      updateButton();
    },
    { signal },
  );

  const deleteNotice = () => {
    return props?.channelId
      ? deleteChannelNotice(props?.serverId!, props.channelId)
      : deleteUserChannelNotice(props?.botToken?.());
  };

  const updateNotice = (message: string) => {
    return props?.channelId
      ? updateChannelNotice(props?.serverId!, props.channelId, message)
      : updateUserChannelNotice(message, props?.botToken?.());
  };

  const getNotice = () => {
    return props?.channelId
      ? getChannelNotice(props.channelId)
      : getUserChannelNotice(props?.botToken?.());
  };

  (async () => {
    inputEl().disabled = true;
    const [res] = await getNotice();
    if (signal.aborted) return;
    initialContent = res?.notice.content.trim() || "";
    inputEl().value = initialContent;
    inputEl().disabled = false;
    inputEl().focus();
    updateButton();
  })();

  createModal(() => {
    return modal;
  }, abortController);
};
