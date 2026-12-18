import type { RawApplication, RawServer, RawUser } from "../Types";
import { request } from "./request";

export interface GetApplicationBotResponse {
  bot: RawUser & {
    application: {
      creatorAccount: { user: RawUser };
    };
  };
  servers: RawServer[];
}

export const getApplicationBot = async (opts?: {
  appId: string;
  includeServers?: boolean;
}) => {
  return request<GetApplicationBotResponse>(
    `/applications/${opts?.appId}/bot`,
    {
      useToken: true,
      method: "GET",
      params: {
        includeServers: opts?.includeServers,
      },
    },
  );
};

export const getApplication = async (id: string) => {
  return request<RawApplication>(`/applications/${id}`, {
    useToken: true,
    method: "GET",
  });
};

export const getApplications = async () => {
  return request<RawApplication[]>(`/applications`, {
    useToken: true,
    method: "GET",
  });
};

export const createApplication = async () => {
  return request<RawApplication>(`/applications`, {
    useToken: true,
    method: "POST",
  });
};

export const createAppBotUser = async (appId: string) => {
  return request<RawUser>(`/applications/${appId}/bot`, {
    useToken: true,
    method: "POST",
  });
};

export const updateAppBotUser = async (
  appId: string,
  update: { username?: string; tag?: string },
) => {
  return request<RawUser>(`/applications/${appId}/bot`, {
    useToken: true,
    method: "PATCH",
    body: update,
  });
};

export const updateApp = async (
  appId: string,
  update: { name?: string; redirectUris?: string[] },
) => {
  return request<Partial<RawApplication>>(`/applications/${appId}`, {
    useToken: true,
    method: "PATCH",
    body: update,
  });
};

export const getAppBotToken = async (appId: string) => {
  return request<{ token: string }>(`/applications/${appId}/token`, {
    useToken: true,
    method: "GET",
  });
};

export const refreshAppBotToken = async (appId: string) => {
  return request<{ status: true }>(`/applications/${appId}/token`, {
    useToken: true,
    method: "POST",
  });
};

export const deleteApp = async (appId: string) => {
  return request<{ success: string }>(`/applications/${appId}`, {
    useToken: true,
    method: "DELETE",
  });
};

export type RawBotUser = RawUser & {
  application: { creatorAccount: { user: RawUser } };
};

export const refreshAppClientSecret = async (appId: string) => {
  return request<RawApplication>(
    `/applications/${appId}/client-secret-refresh`,
    {
      useToken: true,
      method: "POST",
    },
  );
};
