import { plural, t } from "@lingui/core/macro";

import { Notice } from "../../../components/Notice";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { serverMemberStore } from "../../../store/serverMemberStore";
import { serverStore } from "../../../store/serverStore";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./verifyServerSettingsPage.module.css";

const getStrings = () => ({});

const TARGET_MEMBERS = 31;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const verifySettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  // const { signal } = ac;

  const server = () => serverStore.currentServer();

  const Requirements = [
    {
      icon: "calendar_month",
      title: t`At least 1 month OR supporter badge`,
      description: t`Your server must be at least 1 month old OR the owner of the server must have the supporter badge.`,
    },
    {
      icon: "group",
      title: t`30 or more members`,
      description: t`Your server must have at least 30 members.`,
    },
    {
      icon: "shield",
      title: t`Profanity free`,
      description: t`Server name, avatar and banner must be profanity free.`,
    },
    {
      icon: "image",
      title: t`Avatar & Banner`,
      description: t`Server must have an avatar and a banner.`,
    },
    {
      icon: "book",
      title: t`Server rules`,
      description: t`Server must have a rules channel.`,
    },
  ];

  const Perks = [
    {
      icon: "verified",
      title: t`Verified badge`,
      description: t`A badge to show that your server is special.`,
    },
    {
      icon: "explore",
      title: t`Highlight in Explore`,
      description: t`Your server will be displayed in a separate section on the explore page.`,
    },
    {
      icon: "link",
      title: t`Custom invite link`,
      description: t`Create your own invite link from the invites page.`,
    },
    {
      icon: "face",
      title: t`More emoji slots`,
      description: t`200 emoji slots for your server.`,
    },
    {
      icon: "computer",
      title: t`1080p@60fps screenshare`,
      description: t`Screenshare in 1080p at 60fps.`,
    },
  ];

  const createdAt = server()?.createdAt;
  const targetDate = createdAt ? createdAt + THIRTY_DAYS_MS : undefined;
  const ageOk = targetDate !== undefined && targetDate <= Date.now();
  const daysLeft =
    targetDate !== undefined && !ageOk
      ? Math.ceil((targetDate - Date.now()) / (24 * 60 * 60 * 1000))
      : undefined;

  const memberCount = serverMemberStore
    .currentMembers()
    .filter((m) => !m.user?.bot).length;

  const membersNeeded = Math.max(0, TARGET_MEMBERS - memberCount);
  const membersOk = membersNeeded === 0;

  const isVerified = !!server()?.verified;
  const needsWaiting = !isVerified && (!ageOk || !membersOk);

  let el = (
    <div class={style.page}>
      {server()?.verified && (
        <Notice type="info" description={t`Your server is already verified!`} />
      )}

      {needsWaiting && (
        <Notice
          type="warn"
          description={[
            !membersOk &&
              plural(membersNeeded, {
                one: "You need # more member to apply for verification.",
                other: "You need #  members to apply for verification.",
              }),
            !ageOk &&
              (daysLeft
                ? plural(daysLeft, {
                    one: "Wait # day to apply for server verification",
                    other: "Wait # days to apply for server verification",
                  })
                : t`Your server must be at least 30 days old to apply for verification.`),
          ]}
        />
      )}

      {!isVerified && !needsWaiting && (
        <Notice
          type="success"
          description={t`You have enough members to verify your server!`}
        />
      )}

      <SettingsBlock.Group>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="conditions" />
          <SettingsBlock.Details title={<strong>{t`Requirements`}</strong>} />
        </SettingsBlock.Root>
        {Requirements.map((r) => (
          <SettingsBlock.Root>
            <SettingsBlock.Icon name={r.icon} />
            <SettingsBlock.Details {...r} />
          </SettingsBlock.Root>
        ))}
      </SettingsBlock.Group>
      <div class={style.gap}></div>
      <SettingsBlock.Group>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="star" />
          <SettingsBlock.Details title={<strong>{t`Perks`}</strong>} />
        </SettingsBlock.Root>
        {Perks.map((r) => (
          <SettingsBlock.Root>
            <SettingsBlock.Icon name={r.icon} />
            <SettingsBlock.Details {...r} />
          </SettingsBlock.Root>
        ))}
      </SettingsBlock.Group>
    </div>
  ) as HTMLDivElement;

  context.content.replaceChildren(el);

  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };

  return { destroy };
};

export { getStrings, verifySettingsPage as create };
