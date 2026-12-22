import { t } from "@lingui/core/macro";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import { addBit, hasBit, removeBit } from "../../../utils/bitwise";
import { closestFromEvent } from "../../../utils/dom";
import { RolePermissionFlag } from "../../../utils/RolePermissionFlag";
import { router } from "../../../utils/router";
import { type SettingsContext } from "./Settings";

import style from "./applicationSettinngsPage.module.css";

const getStrings = () => ({
  oAuth2Docs: t`OAuth2 Documentation`,
});

const applicationBotUserCreateLinkPage = (context: SettingsContext) => {
  const ac = new AbortController();

  const { signal } = ac;

  const route = router.match<{ applicationId: string }>(
    "/app/settings/developer/applications/:applicationId/bot/link",
  );

  let permissions = RolePermissionFlag.sendMessage.bit;

  const link = () => {
    return `https://nerimity.com/bot/${route?.params.applicationId!}?perms=${permissions}`;
  };

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  const rerender = () => {
    el.replaceChildren(
      <>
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
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="shield" />
            <SettingsBlock.Details title={t`Permissions`} />
            <Input
              data-link
              disabled
              value={link()}
              suffix={<Button data-copy-link icon="content_copy" />}
            />
          </SettingsBlock.Root>
          {Object.values(RolePermissionFlag).map((p) => (
            <SettingsBlock.Root clickable hideArrow data-bit={p.bit}>
              <SettingsBlock.Icon name={p.icon} />
              <SettingsBlock.Details
                title={p.name()}
                description={p.description()}
              />
              <Checkbox.Root checked={hasBit(permissions, p.bit)}>
                <Checkbox.Box />
              </Checkbox.Root>
            </SettingsBlock.Root>
          ))}
        </SettingsBlock.Group>
      </>,
    );
  };
  rerender();

  context.content.replaceChildren(el);

  context.content.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, "[data-copy-link]")) {
        navigator.clipboard.writeText(link());
        alert({ message: t`Link copied to clipboard!` });
        return;
      }
      let bitEl = closestFromEvent(e, "[data-bit]");
      if (!bitEl) return;
      const bit = parseInt(bitEl.dataset.bit!);
      if (hasBit(permissions, bit)) {
        permissions = removeBit(permissions, bit);
      } else {
        permissions = addBit(permissions, bit);
      }
      rerender();
    },
    { signal },
  );

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, applicationBotUserCreateLinkPage as create };
