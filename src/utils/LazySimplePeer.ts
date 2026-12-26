export let LazySimplePeer: typeof import("@thaunknown/simple-peer") | null =
  null;

export const loadSimplePeer = () =>
  import("@thaunknown/simple-peer").then((m) => {
    LazySimplePeer = m.default;
    return m.default;
  });
