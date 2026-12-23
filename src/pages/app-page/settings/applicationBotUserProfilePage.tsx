import { t } from "@lingui/core/macro";
import morphdom from "morphdom";

import { Button } from "../../../components/ui/button";
import {
  getAppBotToken,
  getApplication,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { router } from "../../../utils/router";
import { SettingsHeader } from "./createSettingsRoute";
import { create as profileSettingsPage } from "./profileSettingsPage";
import { type HeaderOverrides, type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({
  oAuth2Docs: t`OAuth2 Documentation`,
});

const applicationBotUserProfilePage = (context: SettingsContext) => {
  const ac = new AbortController();

  // const _strings = getStrings();

  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId/bot/profile",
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

  let profilePage: ReturnType<typeof profileSettingsPage> | null = null;
  getApplication(route?.params.applicationId!).then(async ([res]) => {
    if (!res) return;

    const [tokenRes] = await getAppBotToken(route?.params.applicationId!);
    if (!tokenRes) return;
    if (signal.aborted) return;
    botToken = tokenRes.token;
    app = res;
    profilePage = profileSettingsPage(botContext, {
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

        {botContext.content}
      </div>
    ) as HTMLDivElement;

    context.content.replaceChildren(el);
  });

  context.content.addEventListener("click", async () => {}, { signal });

  ac.signal.addEventListener(
    "abort",
    () => {
      profilePage?.destroy();
    },
    { once: true },
  );

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, applicationBotUserProfilePage as create };
