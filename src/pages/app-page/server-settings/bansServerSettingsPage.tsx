import { t } from "@lingui/core/macro";
import { Trans } from "@trans";

import { createGenericConfirmModal } from "../../../components/modals/GenericConfirmModal";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Avatar } from "../../../components/ui/avatar";
import { Button } from "../../../components/ui/button";
import { Link } from "../../../components/ui/link";
import {
  getServerBans,
  unBanServerMember,
  type Ban,
} from "../../../services/serverService";
import { serverStore } from "../../../store/serverStore";
import { formatTimestamp } from "../../../utils/date";
import { closestFromEvent } from "../../../utils/dom";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./bansServerSettingsPage.module.css";

const getStrings = () => ({});

const bansServerSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  const getServerId = () => serverStore.currentServerId;

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  let bans: Ban[] = [];

  const fetchBans = async () => {
    const serverId = getServerId();
    if (!serverId) return;
    const [res] = await getServerBans({ serverId });
    if (signal.aborted) return;
    if (res) {
      bans = res;
      rerender();
    }
  };
  fetchBans();

  const rerender = () => {
    el.replaceChildren(
      <SettingsBlock.Group class="group">
        {bans.map((e) => (
          <BanItem ban={e} />
        ))}
      </SettingsBlock.Group>,
    );
  };

  rerender();

  el.addEventListener(
    "click",
    async (event) => {
      const actionEl = closestFromEvent(event, "[data-action]");
      const action = actionEl?.dataset?.action;

      const el = closestFromEvent(event, "[data-user-id]");
      const userId = el?.dataset?.userId;
      const ban = bans.find((b) => b.user.id === userId);
      const username = ban?.user.username!;

      if (action === "unban") {
        if (!userId) return;

        createGenericConfirmModal({
          body: t`Are you sure you would like to unban ${username}`,
          confirmLabel: t`Unban`,
          cancelLabel: t`Don't Unban`,
          loadingLabel: t`Unbanning...`,
          title: t`Unban User`,
          alert: true,
          async onConfirm(done) {
            const [, err] = await unBanServerMember({
              serverId: getServerId()!,
              userId,
            });
            if (err) {
              done(err.message);
              return;
            }
            bans = bans.filter((e) => e.user.id !== userId);
            rerender();
            done();
          },
        });
      }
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

const BanItem = (props: { ban: Ban }) => {
  const user = props.ban.user;
  const reason = props.ban.reason;

  const bannedAt = formatTimestamp(props.ban.bannedAt);

  return (
    <SettingsBlock.Root data-user-id={user.id}>
      <Avatar user={user} size={28} />
      <div class={style.details}>
        <Link decoration href={`/app/profile/${user.id}`}>
          {user.username}
        </Link>
        {reason && (
          <div>
            <Trans>
              <span class={style.dim}>Reason: </span>
              <span>{reason}</span>
            </Trans>
          </div>
        )}
        <div>
          <Trans>
            <span class={style.dim}>Banned At: </span>
            <span>{bannedAt}</span>
          </Trans>
        </div>
      </div>
      <Button icon="undo" alert label={t`Unban`} data-action="unban" />
    </SettingsBlock.Root>
  );
};

export { getStrings, bansServerSettingsPage as create };
