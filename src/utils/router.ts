import { closestFromEvent } from "./dom";

export interface MatchResult<
  P = {},
  Q extends Record<string, unknown> = Record<string, string | null>,
> {
  params: P;
  query: Q;
  path: string;
}

const createRouter = () => {
  document.addEventListener("click", (e) => {
    if (e.target instanceof Element) {
      const href = closestFromEvent(
        e,
        "a[data-route]",
      )?.attributes.getNamedItem("href")?.value;

      if (href) {
        if (e.ctrlKey) return;
        e.preventDefault();
        navigate(href);
      }
    }
  });
  const getSearchAndHash = () => location.search + location.hash;

  const stripTrailingSlash = (path: string) =>
    path.length > 1 ? path.replace(/\/+$/, "") : path;

  const resolveHref = (href: string) => {
    const currentPathname = stripTrailingSlash(location.pathname);
    const isRelative =
      href === "." ||
      href === ".." ||
      href.startsWith("./") ||
      href.startsWith("../");

    if (!isRelative) return href;

    const resolved = new URL(href, location.origin + currentPathname + "/");
    return (
      stripTrailingSlash(resolved.pathname) + resolved.search + resolved.hash
    );
  };

  type ShouldNavigate = boolean | void;

  const beforeNavigateCallbacks: Array<
    (event: { newPath: string; currentPath: string }) => ShouldNavigate
  > = [];

  const beforeNavigate = (
    callback: (event: {
      newPath: string;
      currentPath: string;
    }) => ShouldNavigate,
    signal: AbortSignal,
  ) => {
    beforeNavigateCallbacks.push(callback);
    signal.addEventListener("abort", () => {
      const index = beforeNavigateCallbacks.indexOf(callback);
      if (index !== -1) beforeNavigateCallbacks.splice(index, 1);
    });
  };

  const navigate = (
    pathname: string,
    options?: { replace?: boolean; state?: any },
  ) => {
    const newPath = resolveHref(pathname);
    const currentPathname = stripTrailingSlash(location.pathname);
    const currentSearchAndHash = getSearchAndHash();

    const pathAndSearch = currentPathname + currentSearchAndHash;
    if (pathAndSearch === newPath) return;

    const state = options?.state ?? null;

    for (let i = 0; i < beforeNavigateCallbacks.length; i++) {
      const shouldNavigate = beforeNavigateCallbacks[i]!({
        newPath,
        currentPath: currentPathname,
      });
      if (shouldNavigate === false) return;
    }

    if (options?.replace) {
      history.replaceState(state, "", newPath);
    } else {
      history.pushState(state, "", newPath);
    }

    queueMicrotask(() => window.dispatchEvent(new Event("navigate")));
  };

  const matchResult = <
    P,
    Q extends Record<string, unknown> = Record<string, string | null>,
  >(
    result: URLPatternResult,
    searchParams: URLSearchParams = getQueryParams(),
  ): MatchResult<P, Q> => {
    return {
      params: result.pathname.groups as P,
      query: parseQuery<Q>(searchParams),
      path: location.pathname,
    };
  };
  const match = <
    P = {},
    Q extends Record<string, unknown> = Record<string, string | null>,
  >(
    pattern: string,
    pathname?: string,
  ) => {
    const pat = new URLPattern({ pathname: pattern });
    const url = new URL(pathname ?? location.href, location.href);
    const result = pat.exec({
      pathname: stripTrailingSlash(url.pathname),
    });
    return result
      ? matchResult<P, Q>(result, new URLSearchParams(url.search))
      : null;
  };
  const namedGroups = (groups: Record<string, string | undefined>) =>
    Object.fromEntries(
      Object.entries(groups).filter(([k]) => isNaN(Number(k))),
    );

  const getQueryParams = (search = location.search) => {
    return new URLSearchParams(search);
  };

  const parseQuery = <
    T extends Record<string, unknown> = Record<string, string | null>,
  >(
    searchParams: URLSearchParams = getQueryParams(),
  ) => {
    const entries = Array.from(searchParams.entries());
    return Object.fromEntries(entries) as T;
  };

  const query = <
    T extends Record<string, unknown> = Record<string, string | null>,
  >() => {
    return () => parseQuery<T>(getQueryParams());
  };

  const setQuery = (
    key: string,
    value: string | null,
    options?: { replace?: boolean },
  ) => {
    const searchParams = getQueryParams();
    if (value === null) {
      searchParams.delete(key);
    } else {
      searchParams.set(key, value);
    }

    const search = searchParams.toString();
    navigate(
      location.pathname + (search ? `?${search}` : "") + location.hash,
      options,
    );
  };

  type QueryListenerOptions<T> = {
    signal?: AbortSignal;
    defer?: boolean;
    parse?: (searchParams: URLSearchParams) => T | null;
  };

  const createQueryListener = <
    T extends Record<string, unknown> = Record<string, string | null>,
  >(
    callback: (value: T | null) => void,
    opts: QueryListenerOptions<T> = {},
  ) => {
    const parse = opts.parse ?? ((searchParams) => parseQuery<T>(searchParams));
    let previousValue = parse(getQueryParams());

    const check = () => {
      const nextValue = parse(getQueryParams());
      if (nextValue !== previousValue) {
        previousValue = nextValue;
        callback(nextValue);
      }
    };

    if (!opts.defer) check();
    window.addEventListener("navigate", check, { signal: opts.signal });
  };

  const createMatchListener = <P = {}>(
    pattern: string | string[],
    callback: (res: MatchResult<P> | null) => void,
    opts: { signal: AbortSignal; defer?: boolean; always?: boolean },
  ) => {
    const pats = Array.isArray(pattern)
      ? pattern.map((p) => new URLPattern({ pathname: p }))
      : [new URLPattern({ pathname: pattern })];

    let didMatch: boolean | undefined = undefined;
    let prevParams: string | null = null;

    const checkMatch = () => {
      let result: URLPatternResult | null = null;

      for (let i = 0; i < pats.length; i++) {
        const pat = pats[i]!;
        const res = pat.exec({
          pathname: stripTrailingSlash(location.pathname),
        });
        if (res) {
          result = res;
          break;
        }
      }

      if (opts.always) {
        didMatch = !!result;
        prevParams = result
          ? JSON.stringify(namedGroups(result.pathname.groups))
          : null;
        callback(result ? matchResult(result) : null);
        return;
      }

      const newParams = result
        ? JSON.stringify(namedGroups(result.pathname.groups))
        : null;
      if (didMatch === undefined) {
        didMatch = !!result;
        prevParams = newParams;
        callback(result ? matchResult(result) : null);
        return;
      }
      if (!didMatch && result) {
        didMatch = true;
        prevParams = newParams;
        callback(matchResult(result));
        return;
      }
      if (didMatch && result && newParams !== prevParams) {
        prevParams = newParams;
        callback(matchResult(result));
        return;
      }
      if (didMatch && !result) {
        didMatch = false;
        callback(null);
        return;
      }
    };
    if (!opts.defer) checkMatch();
    window.addEventListener("navigate", checkMatch, { signal: opts.signal });
  };
  window.addEventListener("popstate", () => {
    queueMicrotask(() => {
      window.dispatchEvent(new Event("navigate"));
    });
  });

  return {
    navigate,
    resolveHref,
    match,
    beforeNavigate,
    createMatchListener,
    createQueryListener,
    query,
    setQuery,
  };
};

export const router = createRouter();

export const isChannelRoute = () =>
  !!router.match("/app/servers/:serverId/:channelId") ||
  !!router.match("/app/inbox/:channelId");
