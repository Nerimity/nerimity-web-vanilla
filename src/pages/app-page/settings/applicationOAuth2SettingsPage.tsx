import { ph, t } from "@lingui/core/macro";

import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Dropdown } from "../../../components/ui/createDropdown";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import {
  createAppBotUser,
  getApplication,
  refreshAppClientSecret,
  updateApp,
} from "../../../services/applicationService";
import type { RawApplication } from "../../../Types";
import { ApplicationPermissionFlag } from "../../../utils/ApplicationPermissionFlag";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import { router } from "../../../utils/router";
import { type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({
  oAuth2Docs: t`OAuth2 Documentation`,
});

const applicationSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();

  const strings = getStrings();

  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId/oauth2",
  );

  let app: RawApplication | null = null;

  const initialValues = () => ({
    id: app?.id || "",
    redirectUris: app?.redirectUris || [],
  });

  let redirectAc = new AbortController();
  getApplication(route?.params.applicationId!).then(([res, err]) => {
    if (signal.aborted) return;
    if (err) {
      return alert(err);
    }
    app = res;

    const actions = createSettingsActions({ signal });
    const updateHandler = createUpdatedHandler(initialValues, signal);

    const redirectBlockEl = (<div></div>) as HTMLDivElement;

    const rerenderRedirectBlockEl = () => {
      redirectAc.abort();
      redirectAc = new AbortController();

      redirectBlockEl.replaceChildren(
        <RedirectUriBlock
          signal={redirectAc.signal}
          app={app!}
          onUpdate={(uris) => updateHandler.changeValue("redirectUris", uris)}
        />,
      );
    };

    let el = (
      <div class={style.page}>
        <div>
          <Button
            icon="chevron_backward"
            href="../"
            label={t`Back`}
            class={style.back}
            primary
          />
        </div>

        <SettingsBlock.Root href="https://docs.nerimity.com/endpoints/oauth2/ExchangeCode">
          <SettingsBlock.Icon name="menu_book" />
          <SettingsBlock.Details title={strings.oAuth2Docs} />
        </SettingsBlock.Root>

        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="id_card" />
            <SettingsBlock.Details title={t`Client ID`} />
            <Input disabled value={""} data-id />
          </SettingsBlock.Root>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="key" />
            <SettingsBlock.Details title={t`Client Secret`} />
            <Button
              label={t`Refresh`}
              icon="refresh"
              data-action="refresh-secret"
            />
            <Button
              label={t`Copy`}
              icon="content_copy"
              data-action="copy-secret"
            />
          </SettingsBlock.Root>
        </SettingsBlock.Group>

        {redirectBlockEl}

        <LinkGenerateBlock signal={signal} app={app} />

        {actions.el}
      </div>
    ) as HTMLDivElement;
    rerenderRedirectBlockEl();

    updateHandler.onUpdate((_, hasChanges) => {
      actions.setVisibility(hasChanges);
    });

    updateHandler.handleInput(
      el.querySelector<HTMLDivElement>("[data-id] ")!,
      "id",
    );
    context.content.replaceChildren(el);

    updateHandler.undo();
    el.addEventListener(
      "click",
      async (e) => {
        const actionEl = closestFromEvent(e, "[data-action]");
        const action = actionEl?.dataset.action;
        if (action === "create-bot") {
          const [, err] = await createAppBotUser(route?.params.applicationId!);
          if (err) return alert(err);
          router.navigate("./bot");
        }
        if (action === "copy-secret") {
          let secret = app?.clientSecret!;
          navigator.clipboard.writeText(secret);
          alert({ message: t`Secret copied to clipboard` });
        }
        if (action === "refresh-secret") {
          const [res, err] = await refreshAppClientSecret(
            route?.params.applicationId!,
          );
          if (err) return alert(err);

          if (app) {
            app.clientSecret = res.clientSecret;
          }

          navigator.clipboard.writeText(res.clientSecret!);
          alert({ message: t`Secret copied to clipboard` });
        }
      },
      { signal },
    );

    actions.handleSaveClick(async (done) => {
      const [res, err] = await updateApp(route?.params.applicationId!, {
        redirectUris: updateHandler.values.redirectUris,
      });

      if (err) return done(err.message);
      if (app) {
        app.redirectUris = res.redirectUris || [];
      }

      done();
      updateHandler.undo();
    });

    actions.handleUndoClick(() => {
      updateHandler.undo();
      rerenderRedirectBlockEl();
    });
  });

  signal.addEventListener(
    "abort",
    () => {
      redirectAc.abort();
    },
    { once: true },
  );

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

const RedirectUriBlock = (props: {
  signal: AbortSignal;
  app: RawApplication;
  onUpdate: (uris: string[]) => void;
}) => {
  const Block = SettingsBlock;

  const createRedirectUriInput = (uri: string, i: number, added = false) => (
    <Block.Root
      data-redirect-uri-row
      data-redirect-uri-added={added || undefined}
    >
      <Block.Icon name="link" />
      <Block.Details
        title={
          <span data-redirect-uri-title>{t`URL ${ph({ count: i + 1 })}`}</span>
        }
      />
      <Input
        value={uri}
        placeholder="https://example.com/redirect"
        data-redirect-uri-input
      />
    </Block.Root>
  );

  const updateRedirectUriTitles = () => {
    const rows = [
      ...el.querySelectorAll<HTMLElement>("[data-redirect-uri-row]"),
    ];

    rows.forEach((row, i) => {
      const title = row.querySelector<HTMLElement>("[data-redirect-uri-title]");
      if (title) {
        title.textContent = t`URL ${ph({ count: i + 1 })}`;
      }
    });
  };

  const el = (
    <div>
      <Block.Group>
        <Block.Root>
          <Block.Icon name="link" />
          <Block.Details title={t`Redirect URIs`} />
        </Block.Root>
        {props.app.redirectUris
          .filter((uri) => uri.trim())
          .map((uri, i) => createRedirectUriInput(uri, i))}
        {props.app.redirectUris.every((uri) => !uri.trim()) &&
          createRedirectUriInput("", 0)}
      </Block.Group>
    </div>
  ) as HTMLDivElement;

  const getUrls = () => {
    let inputs = [...el.querySelectorAll("input")];
    const urls = inputs.map((i) => i.value).filter(Boolean);
    return urls;
  };

  const addOrRemoveInputs = (target?: HTMLInputElement) => {
    if (target && !target.value.trim()) {
      const targetRow = target.closest<HTMLElement>("[data-redirect-uri-row]");

      if (targetRow?.hasAttribute("data-redirect-uri-added")) {
        targetRow.remove();
        updateRedirectUriTitles();
        return;
      }

      const rows = [
        ...el.querySelectorAll<HTMLElement>("[data-redirect-uri-row]"),
      ];
      const lastRow = rows.at(-1);
      const lastInput = lastRow?.querySelector<HTMLInputElement>(
        "[data-redirect-uri-input] input",
      );

      if (
        lastRow?.hasAttribute("data-redirect-uri-added") &&
        !lastInput?.value.trim() &&
        rows
          .slice(0, -1)
          .every(
            (row) =>
              !row
                .querySelector<HTMLInputElement>(
                  "[data-redirect-uri-input] input",
                )
                ?.value.trim(),
          )
      ) {
        lastRow.remove();
        updateRedirectUriTitles();
        return;
      }
    }

    const rows = [
      ...el.querySelectorAll<HTMLElement>("[data-redirect-uri-row]"),
    ];
    const lastRow = rows[rows.length - 1];
    const lastInput = lastRow?.querySelector<HTMLInputElement>(
      "[data-redirect-uri-input] input",
    );

    if (lastInput?.value.trim()) {
      const group = el.querySelector(".settingsBlockGroup");
      group?.append(createRedirectUriInput("", rows.length, true));
    }
  };

  addOrRemoveInputs();

  el.addEventListener(
    "input",
    (event) => {
      const target =
        event.target instanceof HTMLInputElement ? event.target : undefined;
      addOrRemoveInputs(target);
      props.onUpdate(getUrls());
    },
    { signal: props.signal },
  );

  return el;
};

type ScopeKey = keyof typeof ApplicationPermissionFlag;
const LinkGenerateBlock = (props: {
  signal: AbortSignal;
  app: RawApplication;
}) => {
  const Block = SettingsBlock;

  const el = (<div></div>) as HTMLDivElement;

  let scopes: ScopeKey[] = ["USER_INFO"];

  let redirectUri = "";

  const link = () => {
    const url = new URL(`https://nerimity.com/authorize`);

    url.searchParams.set("clientId", props.app.id);
    if (scopes.length) url.searchParams.set("scopes", scopes.join(" "));

    if (redirectUri) url.searchParams.set("redirectUri", redirectUri);

    return url.href;
  };

  const dropdown = Dropdown.create({
    signal: props.signal,
    initialSelectedId() {
      return redirectUri;
    },
    onChange(id) {
      redirectUri = id;
    },
    items() {
      return props.app.redirectUris.map((uri) => (
        <Dropdown.Item id={uri}>
          <Dropdown.Label>{uri}</Dropdown.Label>
        </Dropdown.Item>
      ));
    },
  });

  const rerender = () => {
    el.replaceChildren(
      <>
        <Block.Group>
          <Block.Root>
            <Block.Icon name="shield" />
            <Block.Details title={t`Generate Link`} />
            <Input
              data-link
              disabled
              value={link()}
              suffix={<Button data-copy-link icon="content_copy" />}
            />
          </Block.Root>
          <Block.Root>
            <Block.Icon name="link" />
            <Block.Details title={t`Redirect URI`} />
            {dropdown.el}
          </Block.Root>
          {Object.keys(ApplicationPermissionFlag).map((f) => {
            let scope = ApplicationPermissionFlag[f as ScopeKey];
            return (
              <Block.Root clickable hideArrow data-scope={f}>
                <Block.Icon name={scope.icon} />
                <Block.Details
                  title={scope.name()}
                  description={scope.description()}
                />
                <Checkbox.Root checked={scopes.includes(f as ScopeKey)}>
                  <Checkbox.Box />
                </Checkbox.Root>
              </Block.Root>
            );
          })}
        </Block.Group>
      </>,
    );
  };
  rerender();

  el.addEventListener(
    "click",
    (e) => {
      if (closestFromEvent(e, "[data-copy-link]")) {
        navigator.clipboard.writeText(link());
        alert({ message: t`Link copied to clipboard!` });
        return;
      }

      const scopeEl = closestFromEvent(e, "[data-scope]");
      const scope = scopeEl?.dataset.scope as ScopeKey | undefined;
      if (!scope) return;

      const index = scopes.indexOf(scope);
      if (index === -1) {
        scopes.push(scope);
      } else {
        scopes.splice(index, 1);
      }
      rerender();
    },
    { signal: props.signal },
  );

  return el;
};

export { getStrings, applicationSettingsPage as create };
