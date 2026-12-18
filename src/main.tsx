import { updateTheme } from "./utils/theme";
updateTheme();
import "./i18n";
import "./style.css";
import { isMobileWidth } from "./config";
import { activateLocale } from "./i18n";
import type createAppPage from "./pages/app-page/AppPage";
import { createTokenSource } from "./utils/createTokenSource";
import { updateFavicon } from "./utils/favicon";
import { getLocalItem } from "./utils/localStorage";
import { portalElement } from "./utils/portal";
import { router, type MatchResult } from "./utils/router";
import { userAgent } from "./utils/userAgent";

updateFavicon();

(async () => {
  if (!globalThis.URLPattern) {
    console.log("polyfilling URLPattern");
    const { URLPattern } = await import("urlpattern-polyfill");
    globalThis.URLPattern = URLPattern as typeof globalThis.URLPattern;
  }
  if (!globalThis.Temporal) {
    console.log("polyfilling Temporal");
    const { install } = await import("temporal-polyfill/shim");
    install();
  }
  if (!globalThis.Intl.DurationFormat) {
    console.log("polyfilling Intl.DurationFormat");
    await import("@formatjs/intl-durationformat/polyfill-force.js");
  }

  const AppPage = () => import("./pages/app-page/AppPage");
  const LoginPage = () => import("./pages/LoginPage");
  const RegisterPage = () => import("./pages/RegisterPage");
  const HomePage = () => import("./pages/HomePage");
  const TestingPage = () => import("./pages/TestingPage");
  const ServerInvitePage = () => import("./pages/ServerInvitePage");
  const OauthAuthorizePage = () => import("./pages/OauthAuthorizePage");
  const BotInvitePage = () => import("./pages/BotInvitePage");

  const App = async () => {
    const handleResize = () => {
      document.body.classList.toggle("mobileWidth", isMobileWidth());
      document.body.classList.toggle("desktopWidth", !isMobileWidth());
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    await activateLocale();
    const ac = new AbortController();
    const { signal } = ac;
    const app = document.getElementById("app")!;
    if (userAgent.mobile) {
      app.classList.add("mobileAgent");
      portalElement().classList.add("mobileAgent");
    }
    let currentPage: ReturnType<typeof createAppPage> | undefined = undefined;

    let pageSource = createTokenSource();

    const navigate = async (create?: typeof HomePage) => {
      const isStale = pageSource.capture();
      currentPage?.destroy();
      app.replaceChildren();
      const newPage = create ? (await create()).default : undefined;
      if (isStale()) return;
      currentPage = newPage?.();
      currentPage?.render();
    };
    const handleEnter = (cb: () => void) => {
      return (res: MatchResult | null) => {
        if (res) {
          cb();
        }
      };
    };

    router.createMatchListener(
      "/app/*?",
      handleEnter(() => {
        // if (!getLocalItem("userToken")) {
        //   return router.navigate("/login", { replace: true });
        // }
        navigate(AppPage);
      }),
      { signal },
    );
    router.createMatchListener(
      "/login",
      handleEnter(() => {
        if (getLocalItem("userToken")) {
          return location.replace("/app/");
        }
        navigate(LoginPage);
      }),
      { signal },
    );
    router.createMatchListener(
      "/register",
      handleEnter(() => {
        if (getLocalItem("userToken")) {
          return location.replace("/app/");
        }
        navigate(RegisterPage);
      }),
      { signal },
    );

    router.createMatchListener(
      "/",
      handleEnter(() => navigate(HomePage)),
      { signal },
    );

    router.createMatchListener(
      "/testing",
      handleEnter(() => navigate(TestingPage)),
      { signal },
    );
    router.createMatchListener(
      "/i/:code",
      handleEnter(() => navigate(ServerInvitePage)),
      { signal },
    );
    router.createMatchListener(
      "/authorize",
      handleEnter(() => navigate(OauthAuthorizePage)),
      { signal },
    );
    router.createMatchListener(
      "/bot/:appId",
      handleEnter(() => navigate(BotInvitePage)),
      { signal },
    );

    router.createMatchListener<{ postId: string }>(
      "/p/:postId",
      (res) => {
        if (res) {
          location.replace(`/app?postId=${res.params.postId}`);
        }
      },
      { signal },
    );
  };

  App();
})();
