import type { RawExploreItem } from "../Types";
import { request } from "./request";

export type PublicServerSort =
  | "pinned_at"
  | "most_bumps"
  | "most_members"
  | "recently_added"
  | "recently_bumped"
  | "most_active";
export type PublicServerFilter =
  | "pinned"
  | "all"
  | "verified"
  | "clans"
  | "online_bots"
  | "offline_bots";

interface getExploreItemsOpts {
  sort: PublicServerSort;
  filter: PublicServerFilter;
  limit?: number;
  afterId?: string;
  search?: string;
  type?: "bot" | "server";
}

export const getExploreItems = async (opts: getExploreItemsOpts) => {
  return request<RawExploreItem[]>(`/explore`, {
    useToken: true,
    method: "GET",
    params: opts,
  });
};

export const getExploreServerItem = async (serverId: string) => {
  return request<RawExploreItem>(`/explore/servers/${serverId}`, {
    useToken: true,
    method: "GET",
  });
};

export const getExploreBotItem = async (appId: string) => {
  return request<RawExploreItem>(`/explore/bots/${appId}`, {
    useToken: true,
    method: "GET",
  });
};

export const updateExploreBot = async (
  appId: string,
  description: string,
  permissions: number,
) => {
  return request<RawExploreItem>(`/explore/bots/${appId}`, {
    useToken: true,
    method: "POST",
    body: { description, permissions },
  });
};

export const updateExploreServer = async (
  serverId: string,
  description: string,
) => {
  return request<RawExploreItem>(`/explore/servers/${serverId}`, {
    useToken: true,
    method: "POST",
    body: { description },
  });
};
export const deleteExploreItem = async (id: string) => {
  return request(`/explore/${id}`, {
    useToken: true,
    method: "DELETE",
  });
};

export interface ExploreTheme {
  name: string;
  colors: Record<string, string>;
  maintainers: string[];
}

export const getExploreThemes = async () => {
  const res: Record<string, ExploreTheme> = {
    "Cherry Blossom": {
      name: "Cherry Blossom",
      colors: {
        "background-color": "#2A1922",
        "pane-color": "#2A1922",
        "side-pane-color": "#3A2430",
        "header-background-color": "#2F1D27",
        "header-background-color-blur-disabled": "#3A2430",
        "tooltip-background-color": "#3A2430",
        "primary-color": "#C06C9C",
        "primary-color-dark": "#7A2F52",
        "alert-color": "#9E3A4F",
        "alert-color-dark": "#5C1F2C",
        "warn-color": "#E3B86B",
        "warn-color-dark": "#9A743A",
        "success-color": "#EFDCE8",
        "success-color-dark": "#9D6C87",
        "status-offline": "#8B7A85",
        "status-online": "#7FAF8F",
        "status-looking-to-play": "#A78BD6",
        "status-away-from-keyboard": "#E6C27A",
        "status-do-not-disturb": "#7A1F2D",
        "text-color": "#F3C7D7",
        "markup-code-background-color": "#3A2430",
        "markup-mention-background-color": "#4A2D3A",
        "markup-mention-background-color-hover": "#5A3445",
        "markup-codeblock-background-color": "#3A2430",
        "markup-spoiler-background-color": "#3A2430",
        "markup-spoiler-background-color-hover": "#2F1D27",
      },
      maintainers: ["Xansi"],
    },
    "Evening Candy Blue": {
      name: "Evening Candy Blue",
      colors: {
        "background-color": "#04232c",
        "pane-color": "#021116",
        "side-pane-color": "#071b21",
        "header-background-color": "#071b21c4",
        "header-background-color-blur-disabled": "#071b21",
        "tooltip-background-color": "#03171c",
        "chat-input-background-color": "#020c0fc4",
        "chat-input-background-color-blur-disabled": "#020c0f",
        "chat-markup-bar-background-color": "#020c0fc4",
        "chat-markup-bar-background-color-blur-disabled": "#020c0f",
        "primary-color": "#00bfd8",
        "primary-color-dark": "#07393e",
        "alert-color": "#fe2376",
        "alert-color-dark": "#731036",
        "warn-color": "#f2be30",
        "warn-color-dark": "#6f5615",
        "success-color": "#37d37a",
        "success-color-dark": "#196037",
        "status-offline": "#bbbbbb",
        "status-online": "#00ffaa",
        "status-looking-to-play": "#00aaff",
        "status-away-from-keyboard": "#ff913d",
        "status-do-not-disturb": "#ff5959",
        "text-color": "#ffffff",
        "markup-code-background-color": "#020a0c",
        "markup-mention-background-color": "#020a0c",
        "markup-mention-background-color-hover": "#07272f",
        "markup-codeblock-background-color": "#020a0c",
        "markup-spoiler-background-color": "#042730",
        "markup-spoiler-background-color-hover": "#05313c",
      },
      maintainers: ["Yasuki-dayo!"],
    },
    Kawaii: {
      name: "Kawaii",
      colors: {
        "background-color": "#0d0b10",
        "pane-color": "#141118",
        "side-pane-color": "#09080c",
        "header-background-color": "hsla(270deg, 20%, 8%, 0.85)",
        "header-background-color-blur-disabled": "#0d0b10",
        "tooltip-background-color": "#1a1621",
        "primary-color": "#bb99ff",
        "primary-color-dark": "#9977e6",
        "alert-color": "#bc0061",
        "alert-color-dark": "#69003f",
        "warn-color": "#eb9549",
        "warn-color-dark": "#cca352",
        "success-color": "#99ffeb",
        "success-color-dark": "#66ccb8",
        "status-offline": "#3d3846",
        "status-online": "#b2ffdf",
        "status-looking-to-play": "#d1b3ff",
        "status-away-from-keyboard": "#fff5b3",
        "status-do-not-disturb": "#ffb3c1",
        "text-color": "#e5d9f2",
        "markup-code-background-color": "rgba(30, 20, 40, 0.8)",
        "markup-mention-background-color": "rgba(187, 153, 255, 0.2)",
        "markup-mention-background-color-hover": "rgba(187, 153, 255, 0.4)",
        "markup-codeblock-background-color": "rgba(10, 5, 15, 0.9)",
        "markup-spoiler-background-color": "#241e2b",
        "markup-spoiler-background-color-hover": "#362d40",
      },
      maintainers: ["Femboy With A Gun"],
    },
    Mercenary: {
      name: "Mercenary",
      colors: {
        "background-color": "#383330",
        "pane-color": "#383330",
        "side-pane-color": "#766b5e",
        "header-background-color": "#383330",
        "header-background-color-blur-disabled": "#766b5e",
        "tooltip-background-color": "#100b05",
        "chat-input-background-color": "#766b5e",
        "chat-input-background-color-blur-disabled": "#766b5e",
        "chat-markup-bar-background-color": "#10100f",
        "chat-markup-bar-background-color-blur-disabled": "#10100f",
        "message-hover-background-color": "#47413d",
        "message-floating-options-background-color": "#766b5e",
        "primary-color": "#f3e9dd",
        "primary-color-dark": "#d5c9b3",
        "alert-color": "#ff4040",
        "alert-color-dark": "#b8383b",
        "warn-color": "#99ccff",
        "warn-color-dark": "#4873a0",
        "success-color": "#78e380",
        "success-color-dark": "#1c221d",
        "status-offline": "#adadad",
        "status-online": "#78e380",
        "status-looking-to-play": "#78a5e3",
        "status-away-from-keyboard": "#e3a878",
        "status-do-not-disturb": "#e37878",
        "text-color": "#f3e9dd",
        "content-color": "#f3e9dd",
        "side-pane-text-color": "#f3e9dd",
        "typing-indicator-color": "#f3e9dd",
        "typing-indicator-secondary-color": "#f3e9dd",
        "markup-code-background-color": "#1e1e16",
        "markup-mention-background-color": "#1e1e16",
        "markup-mention-background-color-hover": "#1e1e16",
        "markup-codeblock-background-color": "#1e1e16",
        "markup-spoiler-background-color": "#1d1f20ff",
        "markup-spoiler-background-color-hover": "#3e3e3e",
        "drawer-item-background-color": "rgba(66, 70, 76, 0.6)",
        "drawer-item-hover-background-color": "rgba(66, 70, 76, 0.4)",
      },
      maintainers: ["LuigisLuigi"],
    },
    "Meteor Rain": {
      name: "Meteor Rain",
      colors: {
        "background-color": "#1a1b2a",
        "pane-color": "#1a1b2a",
        "side-pane-color": "#272a43",
        "header-background-color": "#191c2f",
        "header-background-color-blur-disabled": "#24283b",
        "tooltip-background-color": "#24283b",
        "primary-color": "#836cad",
        "primary-color-dark": "#5e4d7c",
        "alert-color": "#b05a77",
        "alert-color-dark": "#582d3c",
        "warn-color": "#e0af68",
        "warn-color-dark": "#9d7a49",
        "success-color": "#c5eaff",
        "success-color-dark": "#5891b3",
        "status-offline": "#959eaf",
        "status-online": "#7dcc82",
        "status-looking-to-play": "#6a8ebd",
        "status-away-from-keyboard": "#f6c586",
        "status-do-not-disturb": "#c94e4e",
        "text-color": "#fab682",
        "markup-code-background-color": "#24283b",
        "markup-mention-background-color": "#1a1b26",
        "markup-mention-background-color-hover": "#1a1b26",
        "markup-codeblock-background-color": "#24283b",
        "markup-spoiler-background-color": "#24283b",
        "markup-spoiler-background-color-hover": "#1a1b26",
      },
      maintainers: ["YourKindAlly"],
    },
    Nebula: {
      name: "Nebula",
      colors: {
        "background-color": "#080a12",
        "pane-color": "#0d1020",
        "side-pane-color": "#060810",
        "header-background-color": "hsla(230deg, 40%, 8%, 0.85)",
        "header-background-color-blur-disabled": "#080a12",
        "tooltip-background-color": "#131628",
        "primary-color": "#a78bfa",
        "primary-color-dark": "#5b3a9e",
        "alert-color": "#ff6b9d",
        "alert-color-dark": "#7a1a40",
        "warn-color": "#ffb347",
        "warn-color-dark": "#7a5520",
        "success-color": "#5effa0",
        "success-color-dark": "#1a6640",
        "status-offline": "#4a4560",
        "status-online": "#5effa0",
        "status-looking-to-play": "#5ec8ff",
        "status-away-from-keyboard": "#ffe066",
        "status-do-not-disturb": "#ff6b9d",
        "text-color": "#e8e0ff",
        "markup-code-background-color": "rgba(10, 5, 30, 0.85)",
        "markup-mention-background-color": "rgba(94, 200, 255, 0.15)",
        "markup-mention-background-color-hover": "rgba(94, 200, 255, 0.35)",
        "markup-codeblock-background-color": "rgba(5, 2, 20, 0.9)",
        "markup-spoiler-background-color": "#12152a",
        "markup-spoiler-background-color-hover": "#1e2240",
      },
      maintainers: ["Nox"],
    },
    "Red Glory": {
      name: "Red Glory",
      colors: {
        "background-color": "hsl(0deg 5% 5%)",
        "pane-color": "hsl(0deg 8% 10%)",
        "side-pane-color": "hsl(0deg 10% 8%)",
        "header-background-color": "hsla(0deg 10% 12% / 85%)",
        "header-background-color-blur-disabled": "hsl(0deg 10% 12%)",
        "tooltip-background-color": "rgb(28, 18, 18)",
        "primary-color": "#cc0000",
        "primary-color-dark": "#4a0000",
        "alert-color": "#ff3333",
        "alert-color-dark": "#3d0a0a",
        "warn-color": "#e0a100",
        "warn-color-dark": "#332400",
        "success-color": "#4e8c4a",
        "success-color-dark": "#1a241a",
        "status-offline": "#7a7a7a",
        "status-online": "#ffd700",
        "status-looking-to-play": "#d4af37",
        "status-away-from-keyboard": "#8b0000",
        "status-do-not-disturb": "#ff0000",
        "text-color": "#e0e0e0",
        "markup-code-background-color": "rgba(10, 10, 10, 0.8)",
        "markup-mention-background-color": "rgba(204, 0, 0, 0.2)",
        "markup-mention-background-color-hover": "rgba(204, 0, 0, 0.4)",
        "markup-codeblock-background-color": "rgba(5, 5, 5, 0.9)",
        "markup-spoiler-background-color": "#1a0505",
        "markup-spoiler-background-color-hover": "#2e0a0a",
      },
      maintainers: ["Sippy"],
    },
    "Sleek Pink": {
      name: "Sleek Pink",
      colors: {
        "background-color": "hsl(330, 8%, 10%)",
        "pane-color": "hsl(330, 15%, 14%)",
        "side-pane-color": "hsl(330, 12%, 12%)",
        "header-background-color": "hsla(330, 15%, 16%, 0.8)",
        "header-background-color-blur-disabled": "hsl(330, 15%, 16%)",
        "tooltip-background-color": "hsl(330, 10%, 18%)",
        "primary-color": "#ff6bb5",
        "primary-color-dark": "#3d2a35",
        "alert-color": "#eb6e6e",
        "alert-color-dark": "#3e2626",
        "warn-color": "#ff8f2c",
        "warn-color-dark": "#3a3229",
        "success-color": "#78e380",
        "success-color-dark": "#1c221d",
        "status-offline": "#ff6bb5",
        "status-online": "#ff6bb5",
        "status-looking-to-play": "#ff6bb5",
        "status-away-from-keyboard": "#ff6bb5",
        "status-do-not-disturb": "#ff6bb5",
        "text-color": "hsl(330, 20%, 95%)",
        "markup-code-background-color": "hsla(330, 20%, 8%, 0.6)",
        "markup-mention-background-color": "hsla(330, 40%, 30%, 0.2)",
        "markup-mention-background-color-hover": "hsla(330, 40%, 30%, 0.4)",
        "markup-codeblock-background-color": "hsla(330, 20%, 8%, 0.6)",
        "markup-spoiler-background-color": "hsl(330, 10%, 6%)",
        "markup-spoiler-background-color-hover": "hsl(330, 10%, 10%)",
      },
      maintainers: ["auth"],
    },
    Template: {
      name: "Template",
      colors: {
        "background-color": "hsl(216deg 9% 8%)",
        "pane-color": "hsl(216deg 8% 15%)",
        "side-pane-color": "hsl(216deg 7.82% 12.55%)",
        "header-background-color": "hsla(216deg 8% 15% / 80%)",
        "header-background-color-blur-disabled": "hsl(216deg 8% 15%)",
        "tooltip-background-color": "rgb(40, 40, 40)",
        "primary-color": "#4c93ff",
        "primary-color-dark": "#2d3746",
        "alert-color": "#eb6e6e",
        "alert-color-dark": "#3e2626",
        "warn-color": "#ff8f2c",
        "warn-color-dark": "#3a3229",
        "success-color": "#78e380",
        "success-color-dark": "#1c221d",
        "status-offline": "#adadad",
        "status-online": "#78e380",
        "status-looking-to-play": "#78a5e3",
        "status-away-from-keyboard": "#e3a878",
        "status-do-not-disturb": "#e37878",
        "text-color": "white",
        "markup-code-background-color": "rgba(0, 0, 0, 0.6)",
        "markup-mention-background-color": "rgba(0, 0, 0, 0.2)",
        "markup-mention-background-color-hover": "rgba(0, 0, 0, 0.6)",
        "markup-codeblock-background-color": "rgba(0, 0, 0, 0.6)",
        "markup-spoiler-background-color": "#0e0f10",
        "markup-spoiler-background-color-hover": "#1c1e20",
      },
      maintainers: ["Asraye", "Superkitten"],
    },
  };

  delete res["Template"];

  return [res, null];
};

export const bumpExploreItem = async (id: string, token: string) => {
  return request<RawExploreItem>(`/explore/${id}/bump`, {
    useToken: true,
    body: { token },
    method: "POST",
  });
};
