import { createOauthAuthorizeModal } from "../components/modals/OauthAuthorizeModal";
import { isMobileWidth } from "../config";
import { router } from "../utils/router";

const createOauthAuthorizePage = () => {
  const ac = new AbortController();
  const { signal } = ac;
  const updateResponsiveClasses = () => {
    document.body.classList.toggle("mobileWidth", isMobileWidth());
    document.body.classList.toggle("desktopWidth", !isMobileWidth());
  };
  updateResponsiveClasses();
  window.addEventListener("resize", updateResponsiveClasses, { signal });

  const matcher = router.match<
    {},
    { clientId: string; redirectUri: string; scopes: string }
  >("/authorize");

  console.log(matcher?.query);

  createOauthAuthorizeModal({
    page: true,
    clientId: matcher?.query.clientId!,
    scopes: matcher?.query.scopes!,
    redirectUri: matcher?.query.redirectUri!,
  });

  const destroy = () => {
    ac.abort();
  };

  const render = () => {};

  return { render, destroy };
};

export default createOauthAuthorizePage;
