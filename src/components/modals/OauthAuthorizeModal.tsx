import { t } from "@lingui/core/macro";
import { Trans } from "@trans";

import {
  Oauth2Authorize,
  Oauth2GetDetails,
  type OAuth2Details,
} from "../../services/OauthService";
import { ApplicationPermissionFlag } from "../../utils/ApplicationPermissionFlag";
import { formatTimestamp } from "../../utils/date";
import { closestFromEvent } from "../../utils/dom";
import { getLocalItem } from "../../utils/localStorage";
import { router } from "../../utils/router";
import { Icon } from "../icon";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Link } from "../ui/link";
import { alert, createModal, Modal } from "../ui/modal";
import { Skeleton } from "../ui/skeleton";
import { createLogoutModal } from "./LogoutModal";

import style from "./OauthAuthorizeModal.module.css";

export interface ServerInviteModalOpts {
  page?: boolean;
  clientId: string;
  redirectUri: string;
  scopes?: string;
}
export const createOauthAuthorizeModal = (opts: ServerInviteModalOpts) => {
  const ac = new AbortController();

  if (!getLocalItem("userToken")) {
    return router.navigate(
      `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`,
      { replace: true },
    );
  }

  const body = (
    <Modal.Body class={style.oauthAuthorizeModal} width="400px">
      <div class={style.info} aria-hidden="true">
        <Skeleton class={style.titleSkeleton} />
        <div class={style.userPreviewContainer}>
          <div class={style.displayUser}>
            <Skeleton class={style.avatarSkeleton} />
            <Skeleton class={style.usernameSkeleton} />
          </div>
          <div class={style.displayUser}>
            <Skeleton class={style.avatarSkeleton} />
            <Skeleton class={style.usernameSkeleton} />
          </div>
        </div>
        <Skeleton class={style.subtitleSkeleton} />
        <div class={style.permissions}>
          {Object.keys(ApplicationPermissionFlag).map(() => (
            <div class={style.permissionSkeleton}>
              <Skeleton class={style.checkboxSkeleton} />
              <Skeleton class={style.permissionLabelSkeleton} />
            </div>
          ))}
        </div>
        <div class={style.otherDetails}>
          <Skeleton class={style.detailSkeleton} />
          <Skeleton class={style.detailSkeleton} />
        </div>
      </div>
    </Modal.Body>
  ) as HTMLDivElement;

  const footer = (
    <Modal.Footer>
      <Skeleton
        class={"button"}
        style={{ "min-width": "130px", height: "38px", "border-radius": "6px" }}
      />
      <Skeleton
        class={"button"}
        style={{ "min-width": "120px", height: "38px", "border-radius": "6px" }}
      />
    </Modal.Footer>
  ) as HTMLDivElement;

  let details: OAuth2Details | null = null;
  const scopes = opts.scopes ? opts.scopes.split(" ") : [];

  const fetchDetails = async () => {
    let [newDetails, err] = await Oauth2GetDetails({
      clientId: opts.clientId,
      redirectUri: opts.redirectUri,
    });
    details = newDetails;

    const hasValidScopes = scopes.every((scope) => {
      return Object.keys(ApplicationPermissionFlag).includes(scope);
    });

    if (!err) {
      if (!scopes.length) {
        err = { message: t`No scopes provided.` };
      }
      if (!hasValidScopes) {
        err = { message: t`Invalid scopes provided.` };
      }
    }
    if (err) {
      body.replaceChildren(
        <div class={style.errorContainer}>
          <Icon class={style.errorIcon} name="error" />
          <div>{err.message}</div>
        </div>,
      );
      footer.replaceChildren(
        <Button
          data-action="close"
          label={opts.page ? t`Back to Nerimity` : t`Close`}

          primary
          icon="home"
        />,
      );
      return;
    }

    footer.replaceChildren(
      <>
        <Button label={t`Don't Authorize`} data-action="close" hoverBorder />
        <Button
          label={t`Authorize`}
          data-action="authorize"
          icon="check"
          success
          primary
        />
      </>,
    );

    const application = details?.application!;
    const appName = application.name;
    const createdAt = formatTimestamp(application.createdAt);

    const creatorUsername = application.creatorAccount?.user.username;
    const creatorId = application.creatorAccount?.user.id;

    body.replaceChildren(
      <>
        <div class={style.info}>
          <div
            class={style.title}
          >{t`${appName} wants to access your account`}</div>
          <div class={style.userPreviewContainer}>
            <DisplayUser
              user={
                application.botUser
                  ? {
                      ...application.botUser,
                      hexColor: application.botUser?.hexColor ?? "white",
                      username: application.name!,
                    }
                  : {
                      hexColor: "white",
                      username: application.name!,
                    }
              }
            />
            <DisplayUser self user={details?.user!} />
          </div>
          <div class={style.subtitle}>{t`Permissions`}</div>

          <div class={style.permissions}>
            {Object.keys(ApplicationPermissionFlag).map((scopeKey) => {
              return (
                <Checkbox.Root checked={scopes.includes(scopeKey)}>
                  <Checkbox.Box />
                  <Checkbox.Label>
                    {ApplicationPermissionFlag[
                      scopeKey as keyof typeof ApplicationPermissionFlag
                    ].description()}
                  </Checkbox.Label>
                </Checkbox.Root>
              );
            })}
          </div>

          <div class={style.otherDetails}>
            <div>
              <Trans>
                App created by{" "}
                <a
                  target="_blank"
                  href={`/app/profile/${creatorId}`}
                  decoration
                >
                  {creatorUsername}
                </a>
              </Trans>
            </div>
            <div>
              <Trans>App created at {createdAt}</Trans>
            </div>
          </div>
        </div>
      </>,
    );
  };
  fetchDetails();

  const modalEl = (
    <Modal.Root
      fullHeight
      ignoreBgClick={opts.page}
      disableGestures={opts.page}
    >
      {body}
      {footer}
    </Modal.Root>
  ) as HTMLDivElement;

  let requesting = false;

  modalEl.addEventListener(
    "click",
    async (e) => {
      const actionEl = closestFromEvent(e, "[data-action]");
      const action = actionEl?.dataset.action;
      if (action === "close") {
        if (!opts.page) return ac.abort();
        location.href = "/app";
      }

      if (action === "logout") {
        createLogoutModal();
      }
      if (action === "authorize") {
        if (requesting) return;
        requesting = true;

        const [res, err] = await Oauth2Authorize({
          clientId: opts.clientId,
          redirectUri: opts.redirectUri,
          scopes: scopes,
        });
        requesting = false;

        if (err) {
          alert(err);
          return;
        }
        const url = new URL(opts.redirectUri);
        url.searchParams.set("code", res.code!);
        window.location.href = url.href;
        ac.abort();
      }
    },
    { signal: ac.signal },
  );

  createModal(() => modalEl, ac);
};

const DisplayUser = (props: {
  self?: boolean;
  user: {
    username: string;
    avatar?: string;
    hexColor: string;
    badges?: number;
  };
}) => {
  return (
    <div class={style.displayUser}>
      <Avatar user={props.user} class={style.avatar} size={80} />
      <div>{props.user.username}</div>
      {props.self && (
        <Link decoration href="#" data-action="logout">{t`Logout`}</Link>
      )}
    </div>
  );
};
