import { t } from "@lingui/core/macro";

import { MessageItem } from "../../../components/message-pane/messageItem";
import { Notice } from "../../../components/Notice";
import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Checkbox } from "../../../components/ui/checkbox";
import { createEmojiSelector } from "../../../components/ui/createEmojiSelector";
import { Input } from "../../../components/ui/input";
import {
  removeServerClan,
  updateServerClan,
} from "../../../services/serverService";
import { accountStore } from "../../../store/accountStore";
import { Message } from "../../../store/messageStore";
import { serverStore } from "../../../store/serverStore";
import { MessageType } from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./clanTagServerSettingsPage.module.css";

const getStrings = () => ({});

const clanTagServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const server = () => serverStore.currentServer();
  const getServerId = () => serverStore.currentServerId;

  const initialValues = () => {
    return {
      enabled: !!server()?.clan,
      tag: server()?.clan?.tag || "",
      icon: server()?.clan?.icon || "",
    };
  };
  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  const roleIconPicker = createEmojiSelector({
    signal,
    initialEmoji() {
      return updateHandler.values.icon;
    },
    onChange(icon) {
      updateHandler.changeValue("icon", icon);
    },
  });

  const messageContainerEl = (<div></div>) as HTMLDivElement;

  let el = (
    <div class={style.page}>
      {!server()?.verified && (
        <Notice
          type="info"
          description={t`Clan Tag is only available for verified servers.`}
        />
      )}

      {messageContainerEl}
      <SettingsBlock.Group>
        <SettingsBlock.Root clickable hideArrow data-action="toggle-enabled">
          <SettingsBlock.Icon name="label" />
          <SettingsBlock.Details title={t`Enable Clan Tag`} />
          <Checkbox.Root data-enabled-box>
            <Checkbox.Box />
          </Checkbox.Root>
        </SettingsBlock.Root>
        <SettingsBlock.Root data-hide-disabled>
          <SettingsBlock.Icon name="sell" />
          <SettingsBlock.Details title={t`Tag`} />
          <Input
            maxLength={4}
            value={updateHandler.values.tag}
            data-tag-input
          />
        </SettingsBlock.Root>
        <SettingsBlock.Root data-hide-disabled>
          <SettingsBlock.Icon name="face" />
          <SettingsBlock.Details title={t`Icon`} />
          {roleIconPicker.el}
        </SettingsBlock.Root>
      </SettingsBlock.Group>

      {actions.el}
    </div>
  ) as HTMLDivElement;

  const rerenderMessagePreview = () => {
    const icon = updateHandler.values.icon;
    const tag = updateHandler.values.tag;
    messageContainerEl.replaceChildren(
      <MessageItem
        hideNewDayMarker
        container={el}
        message={
          new Message({
            id: "1",
            type: MessageType.CONTENT,
            channelId: "123",
            createdAt: Date.now(),
            quotedMessages: [],
            roleMentions: [],
            attachments: [],
            content: "Hello, World!",
            createdBy: {
              ...accountStore.currentUser!,
              profile: {
                ...accountStore.currentUser?.profile,
                clan:
                  icon || tag
                    ? {
                        serverId: "1",
                        icon: updateHandler.values.icon,
                        tag: updateHandler.values.tag,
                      }
                    : undefined,
              },
            },
          })
        }
      />,
    );
  };
  rerenderMessagePreview();

  const enabledCheckbox = () =>
    el.querySelector<HTMLDivElement>("[data-enabled-box]")!;

  const tagInputEl = el.querySelector<HTMLDivElement>("[data-tag-input]")!;

  updateHandler.handleInput(tagInputEl, "tag");

  updateHandler.onUpdate((_changes, hasChanges) => {
    rerenderMessagePreview();
    actions.setVisibility(hasChanges);
  });

  const handleUndo = () => {
    updateHandler.undo();
    softRerender();
  };

  actions.handleUndoClick(handleUndo);

  const handleSave = async (done: (msg?: string) => void) => {
    const serverId = getServerId()!;

    const { ...updates } = updateHandler.changedValues;
    if (updates.enabled === false) {
      const [, error] = await removeServerClan(getServerId()!);

      if (error) {
        return done(error.message);
      }

      server()?.update({
        clan: undefined,
      });

      done();
      handleUndo();
      return;
    }

    const [, error] = await updateServerClan(
      serverId,
      updateHandler.values.tag,
      updateHandler.values.icon,
    );
    if (error) {
      return done(error.message);
    }

    server()?.update({
      clan: {
        serverId: serverId,
        icon: updateHandler.values.icon,
        tag: updateHandler.values.tag,
      },
    });

    done();
    updateHandler.undo();
    softRerender();
  };

  actions.handleSaveClick(async (done) => {
    handleSave(done);
  });

  const softRerender = () => {
    rerenderMessagePreview();
    roleIconPicker.update();

    const enabled = updateHandler.values.enabled;
    enabledCheckbox().dataset.checked = enabled.toString();

    el.querySelectorAll<HTMLDivElement>("[data-hide-disabled]").forEach((e) => {
      e.dataset.hidden = enabled ? "false" : "true";
    });
  };
  softRerender();

  el.addEventListener(
    "click",
    (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;

      if (action === "toggle-enabled") {
        updateHandler.changeValue("enabled", !updateHandler.values.enabled);
        softRerender();
      }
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

export { getStrings, clanTagServerSettingsPage as create };
