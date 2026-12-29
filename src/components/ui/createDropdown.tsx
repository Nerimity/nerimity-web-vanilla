import { closestFromEvent } from "../../utils/dom";
import { Icon } from "../icon";
import { createModal, Modal } from "./modal";

import style from "./createDropdown.module.css";

const createDropdown = (opts: {
  signal: AbortSignal;
  initialSelectedId: () => string | null | undefined;
  placeholder?: string;
  items: () => any[];
  onChange: (id: string) => void;
  class?: string;
}) => {
  let popupEl: HTMLDivElement | null = null;

  let mainContainer = (<div class={style.main}></div>) as HTMLDivElement;

  let el = (<div class={opts.class}>{mainContainer}</div>) as HTMLDivElement;

  const selectedId = opts.initialSelectedId;

  const rerenderSelected = () => {
    const id = selectedId();
    const items = opts.items();
    const item =
      id != null
        ? items.find((item: HTMLDivElement) => item.dataset.id === id)
        : undefined;
    mainContainer.replaceChildren(
      item ?? (
        <Dropdown.Item id="">
          <Dropdown.Label>{opts.placeholder ?? ""}</Dropdown.Label>
        </Dropdown.Item>
      ),
    );
  };

  rerenderSelected();

  const buildPopup = () => {
    return (
      <div class={style.dropdownPopup}>{opts.items()}</div>
    ) as HTMLDivElement;
  };

  let popupAc: AbortController | null = null;
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as HTMLDivElement;

      if (popupEl && popupEl.contains(target)) {
        const clickedPopupEl = closestFromEvent(event, `.${style.item}`);
        if (clickedPopupEl) {
          opts.onChange(clickedPopupEl.dataset.id!);
          rerenderSelected();
          popupAc?.abort();
        }
        return;
      }

      const mainEl = closestFromEvent(event, `.${style.main}`);
      if (mainEl?.parentElement !== el) return;

      popupEl = buildPopup();

      const mainRect = el.getBoundingClientRect();

      popupEl.style.minWidth = `${mainRect.width}px`;

      const displayedId = (mainContainer.firstElementChild as HTMLElement)
        ?.dataset.id;
      const selectedEl = displayedId
        ? (popupEl.querySelector(
            `[data-id="${CSS.escape(displayedId)}"]`,
          ) as HTMLDivElement)
        : null;
      if (selectedEl) {
        selectedEl.dataset.selected = "true";

        requestAnimationFrame(() => {
          const modalRoot = selectedEl.closest(".modalRoot") as HTMLDivElement;
          if (!modalRoot || !popupEl) return;

          selectedEl.scrollIntoView({ block: "center" });

          const itemRect = selectedEl.getBoundingClientRect();
          const popupRect = popupEl.getBoundingClientRect();

          const offsetInPopup = itemRect.top - popupRect.top;
          let newY = mainRect.top - offsetInPopup;

          const padding = 8;
          const popupHeight = popupRect.height;

          if (newY < padding) newY = padding;
          if (newY + popupHeight > window.innerHeight - padding) {
            newY = window.innerHeight - padding - popupHeight;
          }

          modalRoot.style.setProperty("--y", `${newY}px`);
          popupEl.style.visibility = "visible";
        });
      }

      const currentPopupAc = (popupAc = new AbortController());
      currentPopupAc.signal.addEventListener(
        "abort",
        () => {
          popupEl = null;
        },
        { once: true },
      );

      createModal(
        () => (
          <Modal.Root
            pos={{
              x: `${mainRect.left}px`,
              y: `${mainRect.top + mainRect.height}px`,
            }}
          >
            {popupEl}
          </Modal.Root>
        ),
        popupAc,
      );
    },
    { signal: opts.signal },
  );

  opts.signal.addEventListener(
    "abort",
    () => {
      mainContainer.remove();

      popupAc?.abort();
      popupEl?.remove();

      el.remove();

      popupEl = null;
      (mainContainer as any) = null;
      (el as any) = null;
    },
    { once: true },
  );

  return { el, update: rerenderSelected };
};

const DropdownItem = (props: { children: any; id: string }) => {
  return (
    <div class={[style.item, "item"]} data-id={props.id}>
      {props.children}
      <Icon
        class={style.expandIcon}
        name="keyboard_arrow_down"
        style={{ marginLeft: "auto", flexShrink: 0 }}
      />
    </div>
  );
};

export const Dropdown = {
  create: createDropdown,
  Item: DropdownItem,
  Label: (props: { children: any; class?: string; style?: any }) => (
    <div class={props.class} style={props.style}>
      {props.children}
    </div>
  ),
};
