import { t } from "@lingui/core/macro";

import { createGenericDeleteModal } from "../../../components/modals/GenericDeleteModal";
import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import {
  createAppBotUser,
  deleteApp,
  getApplication,
  updateApp,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import { router } from "../../../utils/router";
import { type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({});

const applicationSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();

  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId",
  );

  let app: RawApplication | null = null;

  const initialValues = () => ({
    name: app?.name || "",
    id: app?.id || "",
  });

  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  const otherEl = (<div></div>) as HTMLDivElement;

  const rerenderOther = () => {
    otherEl.replaceChildren(
      <SettingsBlock.Group>
        <SettingsBlock.Root href={app?.botUser ? `./bot` : undefined}>
          <SettingsBlock.Icon name="robot_2" />
          <SettingsBlock.Details title={t`Bot User`} />
          {!app?.botUser && (
            <Button data-action="create-bot" icon="add" label={t`Create Bot`} />
          )}
        </SettingsBlock.Root>
        <SettingsBlock.Root href="./oauth2">
          <SettingsBlock.Icon name="lock" />
          <SettingsBlock.Details title={t`OAuth2`} />
        </SettingsBlock.Root>
      </SettingsBlock.Group>,
    );
  };

  let el = (
    <div class={style.page}>
      <div>
        <Button
          icon="chevron_backward"
          href="../../"
          label={t`Back`}
          class={style.back}
          primary
        />
      </div>
      <SettingsBlock.Group>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="edit" />
          <SettingsBlock.Details title={t`App Name`} />
          <Input value={""} data-name />
        </SettingsBlock.Root>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="id_card" />
          <SettingsBlock.Details title={t`App/Client ID`} />
          <Input disabled value={""} data-id />
        </SettingsBlock.Root>
      </SettingsBlock.Group>
      {otherEl}

      <div class={style.separator}></div>
      <SettingsBlock.Root alert data-action="delete-app" clickable>
        <SettingsBlock.Icon name="delete" alert />
        <SettingsBlock.Details
          title={t`Delete App`}
          description={t`Permanently delete ths app and all associated data.`}
        />
      </SettingsBlock.Root>
      {actions.el}
    </div>
  ) as HTMLDivElement;

  updateHandler.onUpdate((_, hasChanges) => {
    actions.setVisibility(hasChanges);
  });

  updateHandler.handleInput(
    el.querySelector<HTMLDivElement>("[data-name] ")!,
    "name",
  );
  updateHandler.handleInput(
    el.querySelector<HTMLDivElement>("[data-id] ")!,
    "id",
  );
  context.content.replaceChildren(el);
  getApplication(route?.params.applicationId!).then(([res, err]) => {
    if (signal.aborted) return;
    if (err) {
      return alert(err);
    }
    app = res;
    updateHandler.undo();
    rerenderOther();
  });

  el.addEventListener(
    "click",
    async (e) => {
      const actionEl = closestFromEvent(e, "[data-action]");
      const action = actionEl?.dataset.action;
      if (action == "create-bot") {
        const [, err] = await createAppBotUser(route?.params.applicationId!);
        if (err) return alert(err);
        router.navigate("./bot");
      }
      if (action === "delete-app") {
        const name = app?.name!;
        createGenericDeleteModal({
          confirmLabel: name,
          body: t`Posts and messages will not be deleted. You may manually delete them.`,
          title: t`Delete ${name}`,
          async onDelete(done) {
            const [, err] = await deleteApp(app?.id!);
            if (err) return done(err.message);
            done();
            router.navigate("../../");
          },
        });
      }
    },
    { signal },
  );

  actions.handleSaveClick(async (done) => {
    const [res, err] = await updateApp(route?.params.applicationId!, {
      name: updateHandler.values.name,
    });
    if (err) {
      return done(err.message);
    }
    if (app) {
      app.name = res.name || "";
      done();
    }

    updateHandler.undo();
  });

  actions.handleUndoClick(() => {
    updateHandler.undo();
  });

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, applicationSettingsPage as create };
