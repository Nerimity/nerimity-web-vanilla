import { plural, t } from "@lingui/core/macro";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Avatar } from "../../../components/ui/avatar";
import { Button } from "../../../components/ui/button";
import { alert } from "../../../components/ui/modal";
import {
  OAuth2AuthorizedApplications,
  OAuth2Unauthorize,
  type OAuth2AuthorizedApplication,
} from "../../../services/OauthService";
import {
  createGoogleAccountLink,
  unlinkGoogleAccount,
} from "../../../services/userService";
import { accountStore } from "../../../store/accountStore";
import type { UserConnectionProvider } from "../../../Types";
import { closestFromEvent } from "../../../utils/dom";
import { storeEmitter } from "../../../utils/EventEmitter";
import { type SettingsContext } from "./Settings";

import style from "./connectionsSettingsPage.module.css";

const getStrings = () => ({});

const connectionsSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  let authApps: OAuth2AuthorizedApplication[] = [];

  const rerender = () => {
    const hasConnection = (provider: UserConnectionProvider) => {
      return accountStore.currentUser?.connections.find(
        (c) => c.provider === provider,
      );
    };

    const count = authApps.length;
    el.replaceChildren(
      <>
        <SettingsBlock.Root data-connection="google">
          <img class={style.thirdPartyIcons} src="/third-party/google.svg" />
          <SettingsBlock.Details
            title={"Google"}

            description={t`Linking your Google account will allow you to login using Google quickly and easily.`}
          />
          {hasConnection("GOOGLE") ? (
            <Button
              data-action="unlink"
              icon="link_off"
              alert
              primary
              label={t`Unlink`}
            />
          ) : (
            <Button data-action="link" icon="link" primary label={t`Link`} />
          )}
        </SettingsBlock.Root>

        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="info" />
            <SettingsBlock.Details title={t`Third Party Connections`} />
            <div class={style.connectionCount}>
              {plural(count, {
                0: "No connections",
                one: "# connection",
                other: "# connections",
              })}
            </div>
          </SettingsBlock.Root>
          {authApps.map((a) => (
            <SettingsBlock.Root data-id={a.application.id}>
              <Avatar
                size={42}
                user={{
                  username: a.application.name,
                  hexColor: a.application.botUser?.hexColor || "white",
                  avatar: a.application.botUser?.avatar,
                }}
              />
              <SettingsBlock.Details title={a.application.name} />
              <Button
                data-action="unlink"
                icon="key_off"
                alert
                primary
                label={t`Unauthorise`}
              />
            </SettingsBlock.Root>
          ))}
        </SettingsBlock.Group>
      </>,
    );
  };

  rerender();
  context.content.replaceChildren(el);

  OAuth2AuthorizedApplications().then(([res, err]) => {
    if (err) {
      alert(err);
      return;
    }
    authApps = res;
    rerender();
  });

  el.addEventListener(
    "click",
    (e) => {
      const connectionEl = closestFromEvent(e, "[data-connection]");
      const connection = connectionEl?.dataset.connection as "google";

      const appId = closestFromEvent(e, "[data-id]")?.dataset.id;

      if (closestFromEvent(e, `[data-action="link"]`)) {
        if (connection === "google") {
          createGoogleAccountLink().then(([url, err]) => {
            if (err) {
              alert({ message: err.message });
              return;
            }
            window.open(url, "_blank");
          });
        }
      }

      if (closestFromEvent(e, `[data-action="unlink"]`)) {
        if (appId) {
          console.log(appId);
          OAuth2Unauthorize(appId).then(([, err]) => {
            if (err) {
              alert({ message: err.message });
              return;
            }
            authApps = authApps.filter((a) => a.application.id !== appId);
            rerender();
          });
          return;
        }
        if (connection === "google") {
          unlinkGoogleAccount().then(([, err]) => {
            if (err) {
              alert({ message: err.message });
              return;
            }
          });
        }
      }
    },
    { signal },
  );

  storeEmitter.on(
    "user:connections_update",
    () => {
      rerender();
    },
    signal,
  );

  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };
  return { destroy };
};

export { getStrings, connectionsSettingsPage as create };
