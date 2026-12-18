import { router } from "../../utils/router";

import style from "./link.module.css";

type LinkProps = Partial<Omit<HTMLAnchorElement, keyof HTMLElement>> & {
  children?: any;
  [key: string]: any;
  decoration?: boolean;
  class?: string | (string | boolean | undefined)[];
};

export const Link = (props: LinkProps) => {
  const { children, decoration, href, ...rest } = props;

  return (
    <a
      {...rest}
      href={href === undefined ? undefined : router.resolveHref(href)}
      class={[style.link, decoration && style.decoration, props.class]}
      data-route
    >
      {children}
    </a>
  );
};
