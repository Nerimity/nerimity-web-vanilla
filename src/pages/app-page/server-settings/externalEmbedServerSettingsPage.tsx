import { t } from "@lingui/core/macro";

import { CodeBlock } from "../../../components/markup/CodeBlock";
import { Notice } from "../../../components/Notice";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Dropdown } from "../../../components/ui/createDropdown";
import { alert } from "../../../components/ui/modal";
import {
  createServerExternalEmbed,
  deleteServerExternalEmbed,
  getServerExternalEmbed,
  getServerInvites,
  type ServerInvite,
} from "../../../services/serverService";
import { serverStore } from "../../../store/serverStore";
import { closestFromEvent } from "../../../utils/dom";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./externalEmbedServerSettingsPage.module.css";

const getStrings = () => ({});

const HEIGHT = {
  hide_header: 48,
  hide_members: 330,
  hide_activities: 54,
  other: 48,
};

const verifySettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const serverId = () => serverStore.currentServerId!;

  let invites: null | undefined | ServerInvite[] = undefined;
  let embed: null | undefined | { id: string } = undefined;

  const fetchDetails = async () => {
    const [newInvites] = await getServerInvites(serverId());
    invites = newInvites;
    const [newEmbed] = await getServerExternalEmbed(serverId());
    embed = newEmbed ?? null;
    rerender();
  };

  fetchDetails();

  const options = {
    hide_header: false,
    hide_members: false,
    hide_activities: false,
  };

  const embedLink = () => {
    const url = "https://nerimity.com/external-embed/server/";
    const enabledOptions = Object.entries(options).reduce(
      (acc, [key, value]) => {
        if (value) acc[key] = value;
        return acc;
      },
      {} as Record<string, boolean>,
    );
    const search = new URLSearchParams({
      id: serverId(),
      ...enabledOptions,
    }).toString();
    return url + "?" + search;
  };

  const totalEmbedHeight = () => {
    const enabledOptions = Object.entries(options)
      .filter(([, value]) => !value)
      .map(([key]) => HEIGHT[key as keyof typeof HEIGHT]);

    const gap = enabledOptions.length * 4;

    const offset = 4 * 2;

    return (
      enabledOptions.reduce((acc, height) => acc + height, 0) +
      HEIGHT.other +
      offset +
      gap
    );
  };

  let el = (<div class={style.page}></div>) as HTMLDivElement;
  context.content.replaceChildren(el);

  const invitesDropdown = Dropdown.create({
    signal,
    initialSelectedId() {
      return "select";
    },
    async onChange(code) {
      const [res, error] = await createServerExternalEmbed(serverId(), code);
      if (error) {
        alert({ message: error.message });
        return;
      }
      embed = res;
      rerender();
    },
    items() {
      const _invites = invites || [];
      return [
        <Dropdown.Item id={"select"}>
          <Dropdown.Label>{t`Select Invite`}</Dropdown.Label>
        </Dropdown.Item>,
        ..._invites!.map((i) => (
          <Dropdown.Item id={i.code}>
            <Dropdown.Label>{i.code}</Dropdown.Label>
          </Dropdown.Item>
        )),
      ];
    },
  });

  document.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, "[data-delete-embed]")) {
        const [, err] = await deleteServerExternalEmbed(serverId());
        if (err) {
          alert({ message: err.message });
          return;
        }
        embed = null;
        rerender();
      }
    },
    { signal },
  );

  Checkbox.createHandler({
    el,
    signal,
    disableUpdateState: true,
    onChange(checked, el) {
      const id = el.dataset.id as keyof typeof options;
      options[id] = checked;
      rerender();
    },
  });

  const rerender = () => {
    if (invites && !invites.length) {
      el.replaceChildren(
        <Notice
          type="error"
          description={t`You must create an invite before you can create an external embed link.`}
          children={
            <Button
              href="../invites"
              label={t`Create Invite`}
              icon="mail"
              alert
              primary
            />
          }
        />,
      );
      return;
    }

    invitesDropdown.update();

    if (embed === null) {
      el.replaceChildren(
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="code" />
          <SettingsBlock.Details title={t`Create new Embed`} />
          {invitesDropdown.el}
        </SettingsBlock.Root>,
      );
      return;
    }
    el.replaceChildren(
      <>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="code" />
          <SettingsBlock.Details title={t`Embed`} />
          <Button
            data-delete-embed
            alert
            label={t`Delete Embed`}
            icon="delete"
          />
        </SettingsBlock.Root>
        <CodeBlock
          wrap={false}
          lang="html"
          value={`<iframe \n    src="${embedLink()}"\n    height="${totalEmbedHeight()}px"\n    style="border:none;border-radius:6px;">\n</iframe>`}
        />
        <div class={style.outer}>
          <div class={style.checkboxes}>
            <Checkbox.Root data-id="hide_header" checked={options.hide_header}>
              <Checkbox.Box />
              <Checkbox.Label>{t`Hide Header`}</Checkbox.Label>
            </Checkbox.Root>
            <Checkbox.Root
              data-id="hide_members"
              checked={options.hide_members}
            >
              <Checkbox.Box />
              <Checkbox.Label>{t`Hide Members List`}</Checkbox.Label>
            </Checkbox.Root>
            <Checkbox.Root
              data-id="hide_activities"
              checked={options.hide_activities}
            >
              <Checkbox.Box />
              <Checkbox.Label>{t`Hide Activity List`}</Checkbox.Label>
            </Checkbox.Root>
          </div>
          <div>
            <iframe
              src={embedLink()}
              height={`${totalEmbedHeight()}px`}
              style={{ border: "none", "border-radius": "6px" }}
            />
          </div>
        </div>
      </>,
    );
    return;
  };
  rerender();

  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };

  return { destroy };
};

export { getStrings, verifySettingsPage as create };
