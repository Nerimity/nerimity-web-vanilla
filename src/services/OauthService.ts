import type { RawApplication, RawUser } from "../Types";
import { request } from "./request";

export interface OAuth2AuthorizedApplication {
  application: RawApplication;
  createdAt: number;
  id: string;
}

export const OAuth2AuthorizedApplications = async () => {
  return request<OAuth2AuthorizedApplication[]>(`/oauth2/applications`, {
    method: "GET",
    useToken: true,
  });
};

export const OAuth2Unauthorize = async (appId: string) => {
  return request(`/oauth2/applications/${appId}`, {
    method: "DELETE",
    useToken: true,
  });
};

interface Oauth2AuthorizeResponse {
  redirectUri: string;
  code: string;
}

export interface OAuth2Details {
  user: RawUser;
  application: RawApplication;
}

export const Oauth2GetDetails = async (opts: {
  clientId: string;
  redirectUri: string;
}) => {
  return request<OAuth2Details>("/oauth2/authorize", {
    method: "GET",
    useToken: true,
    params: {
      clientId: opts.clientId,
      redirectUri: opts.redirectUri,
    },
  });
};

export const Oauth2Authorize = async (opts: {
  clientId: string;
  redirectUri: string;
  scopes: string[];
}) => {
  return request<Oauth2AuthorizeResponse>(`/oauth2/authorize`, {
    method: "POST",
    useToken: true,
    params: {
      clientId: opts.clientId,
      redirectUri: opts.redirectUri,
      scopes: opts.scopes.join(" "),
    },
  });
};
