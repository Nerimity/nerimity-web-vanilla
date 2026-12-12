import { plural, t } from "@lingui/core/macro";
import { Trans } from "@trans";

import { createBumpExploreModal } from "../../../components/modals/createBumpExploreModal";
import { Notice } from "../../../components/Notice";
import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Checkbox } from "../../../components/ui/checkbox";
import {
  createTextareaHeightHandler,
  handleFormatBar,
  Input,
} from "../../../components/ui/input";
import { Link } from "../../../components/ui/link";
import {
  deleteExploreItem,
  getExploreServerItem,
  updateExploreServer,
} from "../../../services/exploreService";
import { serverStore } from "../../../store/serverStore";
import type { RawExploreItem } from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./publishServerSettingsPage.module.css";

const getStrings = () => ({});

const publishServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const getServerId = () => serverStore.currentServerId;
  let exploreItem: RawExploreItem | null = null;

  const initialValues = () => {
    return {
      publish: !!exploreItem,
      description: exploreItem?.description || "",
    };
  };
  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  getExploreServerItem(getServerId()!).then(([res]) => {
    if (res) {
      exploreItem = res;
      softRerender();
      updateHandler.undo();
    }
  });

  let el = (
    <div class={style.page}>
      <Notice
        type="info"
        description={
          <Trans>
            Publishing your server will make it be available on the{" "}
            <Link decoration href="/app/explore">
              explore page
            </Link>
            .
          </Trans>
        }
      />

      <SettingsBlock.Group>
        <SettingsBlock.Root clickable hideArrow data-action="toggle-publish">
          <SettingsBlock.Icon name="globe" />
          <SettingsBlock.Details
            title={t`Publish`}
            description={t`Publish this server to the explore page.`}
          />
          <Checkbox.Root data-publish-box>
            <Checkbox.Box />
          </Checkbox.Root>
        </SettingsBlock.Root>
        <SettingsBlock.Root
          data-action="bump-server"
          clickable
          data-hide-disabled
        >
          <SettingsBlock.Icon name="globe" />
          <SettingsBlock.Details
            title={t`Bump Server`}
            description={t`Bump this server to get to the top.`}
          />
          <div data-bumps>{}</div>
        </SettingsBlock.Root>
        <SettingsBlock.Root
          class={style.descriptionTitleBlock}
          data-hide-disabled
        >
          <SettingsBlock.Icon name="edit" />
          <SettingsBlock.Details title={t`Description`} />
        </SettingsBlock.Root>
        <SettingsBlock.Root class={style.descriptionBlock} data-hide-disabled>
          <Input
            class={style.textArea}
            value={updateHandler.values.description}
            type="textarea"
            maxLength={150}
            showFormatBar
            showFormatBarGif
          />
        </SettingsBlock.Root>
      </SettingsBlock.Group>

      {actions.el}
    </div>
  ) as HTMLDivElement;

  const descriptionEl = () =>
    el.querySelector<HTMLDivElement>(`.${style.textArea}`)!;
  const descriptionTextEl = () => el.querySelector("textarea")!;

  const publishCheckbox = () =>
    el.querySelector<HTMLDivElement>("[data-publish-box]")!;

  updateHandler.handleInput(descriptionEl(), "description");

  createTextareaHeightHandler({
    signal,
    textarea: descriptionTextEl(),
  });

  handleFormatBar({
    signal,
    inputContainer: descriptionEl(),
    onTextUpdate(text) {
      updateHandler.changeValue("description", text);
      descriptionTextEl().value = text;
    },
  });

  updateHandler.onUpdate((_changes, hasChanges) => {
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
    if (updates.publish === false) {
      const [, error] = await deleteExploreItem(exploreItem?.id!);

      if (error) {
        return done(error.message);
      }

      exploreItem = null;

      done();
      handleUndo();
      return;
    }

    const [res, error] = await updateExploreServer(
      serverId,
      updates.description!,
    );
    if (error) {
      return done(error.message);
    }

    exploreItem = res;

    done();
    updateHandler.undo();
    softRerender();
  };

  actions.handleSaveClick(async (done) => {
    handleSave(done);
  });

  const softRerender = () => {
    const published = updateHandler.values.publish;
    publishCheckbox().dataset.checked = published.toString();

    el.querySelectorAll<HTMLDivElement>("[data-hide-disabled]").forEach((e) => {
      e.dataset.hidden = published ? "false" : "true";
    });

    const bumpCount = exploreItem?.bumpCount || 0;

    const count = plural(bumpCount, {
      0: "No bumps",
      one: "# bump",
      other: "# bumps",
    });
    el.querySelector("[data-bumps]")!.textContent = count;
  };
  softRerender();

  el.addEventListener(
    "click",
    (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;

      if (action === "toggle-publish") {
        updateHandler.changeValue("publish", !updateHandler.values.publish);
        softRerender();
      }
      if (action === "bump-server") {
        if (!exploreItem) return;
        createBumpExploreModal({
          exploreItem,
          onBump(updatedItem) {
            exploreItem = updatedItem;
            softRerender();
          },
        });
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

export { getStrings, publishServerSettingsPage as create };
