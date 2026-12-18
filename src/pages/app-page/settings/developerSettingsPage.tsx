import { t } from "@lingui/core/macro";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { alert } from "../../../components/ui/modal";
import {
  createApplication,
  getApplications,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { closestFromEvent } from "../../../utils/dom";
import { router } from "../../../utils/router";
import { type SettingsContext } from "./Settings";

import style from "./languageSettingsPage.module.css";

const getStrings = () => ({
  applications: t`Applications`,
  apiDocs: t`API Documentation`,
  nerimityJs: "Nerimity.js",
});

const developerSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();

  const { signal } = ac;

  const strings = getStrings();

  let apps: RawApplication[] = [];

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  const rerender = () => {
    el.replaceChildren(
      <div class={style.page}>
        <SettingsBlock.Group>
          <SettingsBlock.Root href="https://docs.nerimity.com/">
            <SettingsBlock.Icon name="menu_book" />
            <SettingsBlock.Details title={strings.apiDocs} />
          </SettingsBlock.Root>

          <SettingsBlock.Root href="https://github.com/nerimity/nerimity.js">
            <SettingsBlock.Icon name="code_blocks" />
            <SettingsBlock.Details title={strings.nerimityJs} />
          </SettingsBlock.Root>
        </SettingsBlock.Group>
        <div class={style.separator}></div>
        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="extension" />
            <SettingsBlock.Details
              title={strings.applications}
              description={`${apps.length}/10`}
            />
            <Button
              data-action="create-app"
              label={t`Create App`}
              icon="add"
              primary
            />
          </SettingsBlock.Root>

          {apps.map((app) => (
            <SettingsBlock.Root href={`./applications/${app.id}`}>
              <SettingsBlock.Icon name="fiber_manual_record" />
              <SettingsBlock.Details title={app.name} />
            </SettingsBlock.Root>
          ))}
        </SettingsBlock.Group>
      </div>,
    );
  };
  rerender();

  context.content.replaceChildren(el);
  getApplications().then(([res, err]) => {
    if (err) {
      return alert(err);
    }
    apps = res;
    rerender();
  });

  el.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, `[data-action="create-app"]`)) {
        const [app, err] = await createApplication();
        if (err) return alert(err);
        apps.push(app);
        router.navigate("./applications/" + app.id);
      }
    },
    { signal },
  );

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, developerSettingsPage as create };
