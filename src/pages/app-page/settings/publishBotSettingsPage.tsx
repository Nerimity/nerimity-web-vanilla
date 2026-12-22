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
  getExploreBotItem,
  updateExploreBot,
} from "../../../services/exploreService";
import type { RawExploreItem } from "../../../Types";
import { addBit, hasBit, removeBit } from "../../../utils/bitwise";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import { RolePermissionFlag } from "../../../utils/RolePermissionFlag";
import { router } from "../../../utils/router";
import type { SettingsContext } from "./Settings";

import style from "./publishBotSettingsPage.module.css";

const getStrings = () => ({});

const publishBotSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId/bot/publish",
  );

  let exploreItem: RawExploreItem | null = null;

  const initialValues = () => {
    return {
      publish: !!exploreItem,
      description: exploreItem?.description || "",
      permissions:
        exploreItem?.botPermissions || RolePermissionFlag.sendMessage.bit,
    };
  };
  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  getExploreBotItem(route?.params.applicationId!).then(([res]) => {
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
            Publishing your bot will make it be available on the{" "}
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
            description={t`Publish this bot to the explore page.`}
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
            title={t`Bump Bot`}
            description={t`Bump this bot to get to the top.`}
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
        {Object.values(RolePermissionFlag).map((p) => (
          <SettingsBlock.Root
            clickable
            hideArrow
            data-bit={p.bit}
            data-hide-disabled
          >
            <SettingsBlock.Icon name={p.icon} />
            <SettingsBlock.Details
              title={p.name()}
              description={p.description()}
            />
            <Checkbox.Root
              class={"checkbox"}
              checked={hasBit(updateHandler.values.permissions, p.bit)}
            >
              <Checkbox.Box />
            </Checkbox.Root>
          </SettingsBlock.Root>
        ))}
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
    const { ...updates } = updateHandler.values;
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

    const [res, error] = await updateExploreBot(
      route?.params.applicationId!,
      updates.description!,
      updates.permissions,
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

    const permEls = el.querySelectorAll<HTMLDivElement>("[data-bit]");
    permEls.forEach((el) => {
      let perm = parseInt(el.dataset.bit!);
      let checked = hasBit(updateHandler.values.permissions, perm);
      const checkbox = el.querySelector<HTMLDivElement>(".checkbox")!;
      checkbox.dataset.checked = checked.toString();
    });
  };
  softRerender();

  el.addEventListener(
    "click",
    (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");

      if (actionEl) {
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
      }

      let bitEl = closestFromEvent(event, "[data-bit]");

      if (!bitEl) return;
      let permissions = updateHandler.values.permissions;
      const bit = parseInt(bitEl.dataset.bit!);
      if (hasBit(permissions, bit)) {
        permissions = removeBit(permissions, bit);
      } else {
        permissions = addBit(permissions, bit);
      }
      updateHandler.changeValue("permissions", permissions);
      softRerender();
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

export { getStrings, publishBotSettingsPage as create };
