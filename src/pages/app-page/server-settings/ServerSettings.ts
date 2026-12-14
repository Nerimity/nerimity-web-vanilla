import { t } from "@lingui/core/macro";

import type { CropPoints } from "../../../components/ui/ImageCropModal";
import * as auditLogsServerSettingsPage from "./auditLogsServerSettingsPage";
import * as bansServerSettingsPage from "./bansServerSettingsPage";
import * as channelServerSettingsPage from "./channelServerSettingsPage";
import * as channelsServerSettingsPage from "./channelsServerSettingsPage";
import * as clanTagServerSettingsPage from "./clanTagServerSettingsPage";
import * as emojisServerSettingsPage from "./emojisServerSettingsPage";
import * as externalEmbedServerSettingsPage from "./externalEmbedServerSettingsPage";
import * as generalServerSettingsPage from "./generalServerSettingsPage";
import * as inviteSettingsPage from "./inviteSettingsPage";
import * as notificationServerSettingsPage from "./notificationServerSettingsPage";
import * as publishServerSettingsPage from "./publishServerSettingsPage";
import * as roleServerSettingsPage from "./roleServerSettingsPage";
import * as rolesServerSettingsPage from "./rolesServerSettingsPage";
import * as verifyServerSettingsPage from "./verifyServerSettingsPage";
import * as welcomeScreenQuestionServerSettingsPage from "./welcomeScreenQuestionServerSettingsPage";
import * as welcomeScreenServerSettingsPage from "./welcomeScreenServerSettingsPage";

export interface Page {
  destroy: () => void;
}

export interface ServerHeaderOverrides {
  name?: string;
  avatar?: {
    url: string;
    cropPoints?: CropPoints;
  };
  banner?: {
    url: string;
    cropPoints?: CropPoints;
  };
}

export interface ServerSettingsContext {
  content: HTMLDivElement;
  overrideHeader: (override: ServerHeaderOverrides) => void;
}

export interface ServerSetting {
  id: string;
  icon: string;
  name: () => string;
  path: string;
  hideFromDrawer?: boolean;
  pattern?: string;
  load: {
    create: (context: ServerSettingsContext) => Page;
    getStrings: () => Record<string, string>;
  };
}

export const ServerSettings: ServerSetting[] = [
  {
    id: "general",
    icon: "info",
    name: () => t`General`,
    path: "/general",
    load: generalServerSettingsPage,
  },
  {
    id: "audit-logs",
    icon: "search_activity",
    name: () => t`Audit Logs`,
    path: "/audit-logs",
    load: auditLogsServerSettingsPage,
  },
  {
    id: "notifications",
    icon: "notification_settings",
    name: () => t`Notifications`,
    pattern: "/notifications{/*}?",
    path: "/notifications",
    load: notificationServerSettingsPage,
  },
  {
    id: "notification",
    icon: "notification_settings",
    name: () => t`Notifications`,
    path: "/notifications/:channelId",
    hideFromDrawer: true,
    load: notificationServerSettingsPage,
  },
  {
    id: "roles",
    icon: "leaderboard",
    name: () => t`Roles`,
    path: "/roles",
    pattern: "/roles{/*}?",
    load: {
      ...rolesServerSettingsPage,
      getStrings() {
        return {
          ...rolesServerSettingsPage.getStrings(),
          ...roleServerSettingsPage.getStrings(),
        };
      },
    },
  },
  {
    id: "role",
    icon: "leaderboard",
    name: () => t`Role`,
    path: "/roles/:roleId",
    hideFromDrawer: true,
    load: roleServerSettingsPage,
  },
  {
    id: "channels",
    icon: "tag",
    name: () => t`Channels`,
    path: "/channels",
    pattern: "/channels{/*}?",
    load: {
      ...channelsServerSettingsPage,
      getStrings() {
        return {
          ...channelsServerSettingsPage.getStrings(),
          ...channelServerSettingsPage.getStrings(),
        };
      },
    },
  },
  {
    id: "channel",
    icon: "leaderboard",
    name: () => t`Channel`,
    path: "/channels/:channelId{/*}?",
    hideFromDrawer: true,
    load: channelServerSettingsPage,
  },

  {
    id: "welcome-screen",
    icon: "quiz",
    name: () => t`Welcome Screen`,
    path: "/welcome-screen",
    pattern: "/welcome-screen{/*}?",
    load: welcomeScreenServerSettingsPage,
  },
  {
    id: "welcome-screen-question",
    icon: "help",
    name: () => t`Welcome Screen Question`,
    path: "/welcome-screen/:id{/*}?",
    hideFromDrawer: true,
    load: welcomeScreenQuestionServerSettingsPage,
  },
  {
    id: "emojis",
    icon: "face",
    name: () => t`Emojis`,
    path: "/emojis",
    load: emojisServerSettingsPage,
  },
  {
    id: "bans",
    icon: "block",
    name: () => t`Bans`,
    path: "/bans",
    load: bansServerSettingsPage,
  },

  {
    id: "invites",
    icon: "mail",
    name: () => t`Invites`,
    path: "/invites",
    load: inviteSettingsPage,
  },
  {
    id: "publish",
    icon: "globe",
    name: () => t`Publish Server`,
    path: "/publish",
    load: publishServerSettingsPage,
  },
  {
    id: "clan-tag",
    icon: "label",
    name: () => t`Clan Tag`,
    path: "/clan",
    load: clanTagServerSettingsPage,
  },
  {
    id: "verify",
    icon: "verified",
    name: () => t`Verify`,
    path: "/verify",
    load: verifyServerSettingsPage,
  },
  {
    id: "external-embed",
    icon: "code",
    name: () => t`External Embed`,
    path: "/external-embed",
    load: externalEmbedServerSettingsPage,
  },
];
