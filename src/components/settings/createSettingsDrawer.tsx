import { t } from "@lingui/core/macro";
import { matchSorter } from "match-sorter";

import { Settings, type Setting } from "../../pages/app-page/settings/Settings";
import { closestFromEvent } from "../../utils/dom";
import { router } from "../../utils/router";
import { Icon } from "../icon";
import { Pill } from "../Pill";
import { Drawer } from "../ui/drawer";
import { Input } from "../ui/input";
import { Item } from "../ui/item";

import style from "./createSettingsDrawer.module.css";

const HeaderPill = () => {
  return <Pill icon="settings" label={t`Settings`} />;
};

const createItemHelper = () => {
  const create = (props: { setting: Setting }) => {
    const fullPath = "/app/settings" + props.setting.path;
    const fullPatternPath =
      "/app/settings" + (props.setting.pattern || props.setting.path);
    return (
      <Item.Base
        class={style.item}
        data-id={props.setting.id}
        href={fullPath}
        selected={!!router.match(fullPatternPath)}
      >
        <Item.Icon name={props.setting.icon} />
        <Item.Label>{props.setting.name()}</Item.Label>
      </Item.Base>
    );
  };

  const updateSelected = (container: HTMLElement, id: string) => {
    const selected = container.querySelector(
      `.${style.item}[data-selected="true"]`,
    );

    if (selected) {
      selected.setAttribute("data-selected", "false");
    }

    const item = container.querySelector(`.${style.item}[data-id="${id}"]`);

    item?.setAttribute("data-selected", "true");
  };

  return {
    updateSelected,
    create,
  };
};

const itemHelper = createItemHelper();

export const createSettingsDrawer = () => {
  const ac = new AbortController();
  const { signal } = ac;

  let listEl = (<div class={style.list}></div>) as HTMLDivElement;

  let containerEl = (
    <div class={style.outerContainer}>
      <div class={style.headerBackdrop}></div>
      <div class={[style.container, "scrollbarHover"]}>
        <div class={style.header}>
          <HeaderPill />
        </div>
        <Input
          id="searchSettings"
          prefix={<Icon class={style.searchIcon} name="search" />}
          class="searchInput"
          placeholder="Search Settings"
        />

        {listEl}
      </div>
    </div>
  ) as HTMLDivElement;

  containerEl.addEventListener(
    "click",
    (e) => {
      if (closestFromEvent(e, `.${style.item}`)) {
        Drawer().updatePage({ page: 1 });
      }
    },
    { signal },
  );

  let searchInputEl = containerEl.querySelector(
    ".searchInput input",
  ) as HTMLInputElement;

  const renderList = () => {
    const val = searchInputEl.value;

    const settingsWithoutHidden = Settings.filter((s) => !s.hideFromDrawer);
    const results = matchSorter(settingsWithoutHidden, val, {
      keys: [
        (item) => item.name(),
        (item) => Object.values(item.load.getStrings()),
      ],
    }).sort(
      (a, b) =>
        settingsWithoutHidden.indexOf(a) - settingsWithoutHidden.indexOf(b),
    );

    listEl.replaceChildren(
      <> {results.map((s) => itemHelper.create({ setting: s }))}</>,
    );
  };
  renderList();

  searchInputEl.addEventListener("input", renderList, { signal });

  const render = () => {
    return containerEl;
  };

  router.createMatchListener(
    "/app/settings/*",
    () => {
      const matchedRoutePattern = Settings.filter((s) => s.pattern).find((s) =>
        router.match("/app/settings" + s.pattern),
      );
      const matchedRoute = Settings.find((s) =>
        router.match("/app/settings" + (s.pattern || s.path)),
      );
      if (!matchedRoute) return;
      itemHelper.updateSelected(
        listEl,
        (matchedRoutePattern || matchedRoute).id,
      );
    },
    { signal, always: true },
  );

  const destroy = () => {
    ac.abort();
    listEl.remove();
    (listEl as any) = null;

    containerEl?.remove();
    (containerEl as any) = null;
    (searchInputEl as any) = null;
  };

  return {
    destroy,
    render,
  };
};
