import { t } from "@lingui/core/macro";
import morphdom from "morphdom";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { alert } from "../../../components/ui/modal";
import {
  getAppBotToken,
  getApplication,
  refreshAppBotToken,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { closestFromEvent } from "../../../utils/dom";
import { router } from "../../../utils/router";
import { create as accountSettingsPage } from "./accountSettingsPage";
import { SettingsHeader } from "./createSettingsRoute";
import { type HeaderOverrides, type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({
  oAuth2Docs: t`OAuth2 Documentation`,
});

const applicationBotUserPage = (context: SettingsContext) => {
  const ac = new AbortController();

  // const _strings = getStrings();

  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId/bot",
  );

  let app: RawApplication | null = null;
  let botToken: string | null = null;

  let headerOverride: HeaderOverrides = {};

  let botContext: SettingsContext = {
    content: (<div></div>) as HTMLDivElement,
    overrideHeader(override) {
      headerOverride = override;
      renderHeader();
    },
  };

  const headerContainerEl = (<div></div>) as HTMLDivElement;

  const renderHeader = () => {
    morphdom(
      headerContainerEl,
      <div>
        <SettingsHeader overrides={headerOverride} bot={app?.botUser} />
      </div>,
      {
        childrenOnly: true,
      },
    );
  };

  let accountPage: ReturnType<typeof accountSettingsPage> | null = null;
  getApplication(route?.params.applicationId!).then(async ([res]) => {
    if (!res) return;

    const [tokenRes] = await getAppBotToken(route?.params.applicationId!);
    if (!tokenRes) return;
    if (signal.aborted) return;
    botToken = tokenRes.token;
    app = res;
    accountPage = accountSettingsPage(botContext, {
      bot: () => res.botUser,
      botToken: () => botToken,
      onUpdate(user) {
        if (app?.botUser) {
          app.botUser = { ...app.botUser, ...user };
        }
      },
    });
    renderHeader();
    let el = (
      <div class={style.page}>
        {headerContainerEl}

        <div>
          <Button
            icon="chevron_backward"
            href="../"
            label={t`Back`}
            class={style.back}
            primary
          />
        </div>
        <SettingsBlock.Group>
          <SettingsBlock.Root href="./link">
            <SettingsBlock.Icon name="link" />
            <SettingsBlock.Details title={t`Create Invite Link`} />
          </SettingsBlock.Root>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="key" />
            <SettingsBlock.Details title={t`Token`} />
            <Button
              label={t`Refresh`}
              icon="refresh"
              data-action="refresh-token"
            />
            <Button
              label={t`Copy`}
              icon="content_copy"
              data-action="copy-token"
            />
          </SettingsBlock.Root>
          <SettingsBlock.Root href="./publish">
            <SettingsBlock.Icon name="explore" />
            <SettingsBlock.Details
              title={t`Publish Bot`}
              description={t`Publish your bot to the explore page so other users can find it.`}
            />
          </SettingsBlock.Root>
        </SettingsBlock.Group>

        {botContext.content}
      </div>
    ) as HTMLDivElement;

    context.content.replaceChildren(el);
  });

  context.content.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, `[data-action="refresh-token"]`)) {
        const [, err] = await refreshAppBotToken(route?.params.applicationId!);
        if (err) return alert(err);
        const [tokenRes] = await getAppBotToken(route?.params.applicationId!);
        if (!tokenRes) return;
        if (signal.aborted) return;
        botToken = tokenRes.token;
        navigator.clipboard.writeText(botToken!);
        alert({ message: t`Token copied to clipboard` });
      }
      if (closestFromEvent(e, `[data-action="copy-token"]`)) {
        navigator.clipboard.writeText(botToken!);
        alert({ message: t`Token copied to clipboard` });
      }
    },
    { signal },
  );

  ac.signal.addEventListener(
    "abort",
    () => {
      accountPage?.destroy();
    },
    { once: true },
  );

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, applicationBotUserPage as create };
