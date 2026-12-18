import { t } from "@lingui/core/macro";

import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import {
  getApplication,
  updateApp,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { router } from "../../../utils/router";
import { type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({
  applications: t`Applications`,
  apiDocs: t`API Documentation`,
  nerimityJs: "Nerimity.js",
});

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

      <SettingsBlock.Group>
        <SettingsBlock.Root href="#">
          <SettingsBlock.Icon name="robot_2" />
          <SettingsBlock.Details title={t`Bot User`} />
        </SettingsBlock.Root>
        <SettingsBlock.Root href="#">
          <SettingsBlock.Icon name="lock" />
          <SettingsBlock.Details title={t`OAuth2`} />
        </SettingsBlock.Root>
      </SettingsBlock.Group>

      <div class={style.separator}></div>
      <SettingsBlock.Root alert data-action="delete-account" clickable>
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
    if (err) {
      return alert(err);
    }
    app = res;
    updateHandler.undo();
  });

  el.addEventListener("click", async (_e) => {}, { signal });

  actions.handleSaveClick(async (done) => {
    updateApp(route?.params.applicationId!, {
      name: updateHandler.values.name,
    });

    done();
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
