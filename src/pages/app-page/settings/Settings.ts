import { t } from "@lingui/core/macro";

import type { CropPoints } from "../../../components/ui/ImageCropModal";
import * as accountSettingsPage from "./accountSettingsPage";
import * as applicationBotUserCreateLinkPage from "./applicationBotUserCreateLinkPage";
import * as applicationBotUserPage from "./applicationBotUserPage";
import * as applicationBotUserProfilePage from "./applicationBotUserProfilePage";
import * as applicationOAuth2SettingsPage from "./applicationOAuth2SettingsPage";
import * as applicationSettingsPage from "./applicationSettingsPage";
import * as badgeSettingsPage from "./badgeSettingsPage";
import * as callSettingsPage from "./callSettingsPage";
import * as connectionsSettingsPage from "./connectionsSettingsPage";
import * as developerSettingsPage from "./developerSettingsPage";
import * as InterfaceSettingsPage from "./InterfaceSettingsPage";
import * as languageSettingsPage from "./languageSettingsPage";
import * as notificationSettingsPage from "./notificationSettingsPage";
import * as privacySettingsPage from "./privacySettingsPage";
import * as profileSettingsPage from "./profileSettingsPage";
import * as publishBotSettingsPage from "./publishBotSettingsPage";
import * as sessionsSettingsPage from "./sessionsSettingsPage";

export interface Page {
  destroy: () => void;
}

export interface HeaderOverrides {
  username?: string;
  tag?: string;
  avatar?: {
    url: string;
    cropPoints?: CropPoints;
  };
  banner?: {
    url: string;
    cropPoints?: CropPoints;
  };
}

export interface SettingsContext {
  content: HTMLDivElement;
  overrideHeader: (override: HeaderOverrides) => void;
}

export interface Setting {
  id: string;
  icon: string;
  name: () => string;
  path: string;
  hideFromDrawer?: boolean;
  hideHeader?: boolean;
  pattern?: string;
  load: {
    create: (context: SettingsContext) => Page;
    getStrings: () => Record<string, string>;
  };
}

export const Settings: Setting[] = [
  {
    id: "account",
    icon: "account_circle",
    name: () => t`Account`,
    path: "/account",
    load: accountSettingsPage,
  },
  {
    id: "profile",
    icon: "person",
    name: () => t`Profile`,
    path: "/profile",
    load: profileSettingsPage,
  },
  {
    id: "sessions",
    icon: "data_loss_prevention",
    name: () => t`Sessions`,
    path: "/sessions",
    load: sessionsSettingsPage,
  },
  {
    id: "badges",
    icon: "award_star",
    name: () => t`Badges`,
    path: "/badges",
    load: badgeSettingsPage,
  },
  {
    id: "notifications",
    icon: "notification_settings",
    name: () => t`Notifications`,
    path: "/notifications",
    load: notificationSettingsPage,
  },
  {
    id: "call",
    icon: "call",
    name: () => t`Call`,
    path: "/call",
    load: callSettingsPage,
  },
  {
    id: "connections",
    icon: "hub",
    name: () => t`Connections`,
    path: "/connections",
    load: connectionsSettingsPage,
  },
  {
    id: "privacy",
    icon: "shield",
    name: () => t`Privacy`,
    path: "/privacy",
    load: privacySettingsPage,
  },
  {
    id: "interface",
    icon: "brush",
    name: () => t`Interface`,
    path: "/interface",
    load: InterfaceSettingsPage,
  },
  {
    id: "language",
    icon: "language",
    name: () => t`Language`,
    path: "/language",
    load: languageSettingsPage,
  },
  {
    id: "application",
    icon: "extension",
    hideHeader: true,
    hideFromDrawer: true,
    load: applicationSettingsPage,
    path: "/developer/applications/:applicationId",
    name: () => t`Application`,
  },
  {
    id: "oauth2",
    icon: "lock",
    hideHeader: true,
    hideFromDrawer: true,
    load: applicationOAuth2SettingsPage,
    path: "/developer/applications/:applicationId/oauth2",
    name: () => "OAuth2",
  },
  {
    id: "bot-user",
    icon: "account_circle",
    hideHeader: true,
    hideFromDrawer: true,
    load: applicationBotUserPage,
    path: "/developer/applications/:applicationId/bot",
    name: () => "Bot",
  },
  {
    id: "bot-user-link",
    icon: "link",
    hideHeader: true,
    hideFromDrawer: true,
    load: applicationBotUserCreateLinkPage,
    path: "/developer/applications/:applicationId/bot/link",
    name: () => "Bot Invite Link",
  },
  {
    id: "bot-publish",
    icon: "explore",
    hideHeader: true,
    hideFromDrawer: true,
    load: publishBotSettingsPage,
    path: "/developer/applications/:applicationId/bot/publish",
    name: () => "Publish Bot",
  },
  {
    id: "bot-profile",
    icon: "person",
    hideHeader: true,
    hideFromDrawer: true,
    load: applicationBotUserProfilePage,
    path: "/developer/applications/:applicationId/bot/profile",
    name: () => "Publish Bot",
  },
  {
    id: "developer",
    icon: "code",
    name: () => t`Developer`,
    pattern: "/developer{/*}?",
    path: "/developer",
    load: developerSettingsPage,
  },
];
