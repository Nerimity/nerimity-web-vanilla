import { closestFromEvent } from "../../utils/dom";
import { Icon } from "../icon";

import style from "./checkbox.module.css";

const Root = (props: {
  checked?: boolean;
  [key: string]: any;
  children?: any;
  disabled?: boolean;
}) => {
  const { checked, children, ...rest } = props;
  return (
    <div
      data-disabled={props.disabled}
      data-checked={checked}
      {...rest}
      class={[style.checkboxContainer, props.class]}
    >
      {children}
    </div>
  );
};

const Label = (props: { children: any }) => {
  return <div>{props.children}</div>;
};

const Box = () => {
  return (
    <div class={style.checkbox}>
      <Icon class={style.icon} name="check" />
    </div>
  );
};

const createHandler = (
  opts: {
    onChange?: (checked: boolean, el: HTMLElement) => void;
    signal: AbortSignal;
    disableUpdateState?: boolean;
    initialState?: () => boolean;
  } & (
    | { el: HTMLDivElement; triggerEl?: HTMLDivElement }
    | { el?: HTMLDivElement; triggerEl: HTMLDivElement }
  ),
) => {
  if (opts.triggerEl) {
    opts.triggerEl.addEventListener(
      "click",
      () => {
        const checkEl = opts.triggerEl?.querySelector(
          `.${style.checkboxContainer}`,
        ) as HTMLDivElement;
        if (checkEl) {
          if (checkEl.dataset.disabled) {
            return;
          }

          const checked = checkEl.dataset.checked === "true" ? false : true;

          if (!opts.disableUpdateState) {
            checkEl.dataset.checked = `${checked}`;
          }

          opts.onChange?.(checked, checkEl);
          update();
        }
      },
      { signal: opts.signal },
    );
  } else {
    opts.el?.addEventListener(
      "click",
      (e) => {
        const checkEl = closestFromEvent(e, `.${style.checkboxContainer}`);
        if (checkEl) {
          if (checkEl.dataset.disabled) {
            return;
          }

          const checked = checkEl.dataset.checked === "true" ? false : true;

          if (!opts.disableUpdateState) {
            checkEl.dataset.checked = `${checked}`;
          }

          opts.onChange?.(checked, checkEl);
          update();
        }
      },
      { signal: opts.signal },
    );
  }

  const update = () => {
    if (!opts.initialState) return;
    const container = opts.el ?? opts.triggerEl;
    const initial = opts.initialState();
    const checkboxEl = container?.querySelector(
      `.${style.checkboxContainer}`,
    ) as HTMLDivElement;
    if (!checkboxEl) return;
    checkboxEl.dataset.checked = initial ? "true" : "false";
  };
  update();

  return {
    update,
  };
};

export const Checkbox = {
  Root,
  Label,
  Box,
  createHandler,
};
