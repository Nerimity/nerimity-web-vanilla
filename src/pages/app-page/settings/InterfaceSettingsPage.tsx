import { t } from "@lingui/core/macro";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { createColorPicker } from "../../../components/ui/ColorPicker";
import { Dropdown } from "../../../components/ui/createDropdown";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import { closestFromEvent } from "../../../utils/dom";
import { getLocalItem, setLocalItem } from "../../../utils/localStorage";
import {
  CategoryThemes,
  getCurrentTheme,
  ThemeCategories,
  ThemeType,
  updateTheme,
} from "../../../utils/theme";
import { type SettingsContext } from "./Settings";

import style from "./interfaceSettingsPage.module.css";

const getStrings = () => ({
  timeFormat: t`Time Format`,
  twelveHour: t`12-Hour`,
  twentyFourHour: t`24-Hour`,
  customizeColors: t`Customize Colors`,
});

const TimeFormat = () => [
  { title: getStrings().twelveHour, id: "12" },
  { title: getStrings().twentyFourHour, id: "24" },
];

const categoryRank = (category: string) => {
  const index = ThemeCategories.indexOf(
    category as (typeof ThemeCategories)[number],
  );
  return index === -1 ? ThemeCategories.length : index;
};

const sortedThemes = CategoryThemes.toSorted(
  (a, b) => categoryRank(a.category) - categoryRank(b.category),
);

const interfaceSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  let el = (
    <div class={style.page}>
      <TimeFormatBlock signal={signal} />
      <ColorSettings signal={signal} />
    </div>
  ) as HTMLDivElement;
  context.content.replaceChildren(el);

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

const TimeFormatBlock = (props: { signal: AbortSignal }) => {
  const strings = getStrings();
  const dropdown = Dropdown.create({
    signal: props.signal,
    onChange(id) {
      setLocalItem("timeFormat", parseInt(id) as 12 | 24);
    },
    initialSelectedId() {
      return getLocalItem("timeFormat")?.toString()!;
    },
    items() {
      return TimeFormat().map((f) => (
        <Dropdown.Item id={f.id}>
          <Dropdown.Label>{f.title}</Dropdown.Label>
        </Dropdown.Item>
      ));
    },
  });

  return (
    <SettingsBlock.Root>
      <SettingsBlock.Icon name="schedule" />
      <SettingsBlock.Details title={strings.timeFormat} />
      {dropdown.el}
    </SettingsBlock.Root>
  );
};
const ColorSettings = (props: { signal: AbortSignal }) => {
  const strings = getStrings();

  let expanded = false;

  const el = (<div></div>) as HTMLDivElement;

  let ac = new AbortController();

  const rerender = () => {
    ac.abort();
    ac = new AbortController();

    const { signal } = ac;

    el.replaceChildren(
      <SettingsBlock.Group>
        <SettingsBlock.Root
          data-type="root"
          expandable
          data-expanded={expanded}
        >
          <SettingsBlock.Icon name="palette" />
          <SettingsBlock.Details
            title={strings.customizeColors}
            description={t`Edit theme colors & import/export.`}
          />
        </SettingsBlock.Root>

        {expanded && (
          <SettingsBlock.Root>
            <Button
              data-action="export"
              label={t`Export`}
              icon="content_copy"
            />
            <Button data-action="import" label={t`Import`} />
          </SettingsBlock.Root>
        )}

        {expanded &&
          sortedThemes.map((ct, i) => {
            const getValue = () => getCurrentTheme()[ct.name];
            const isDefaultValue = () => getValue() === ct.value;

            const getVariable = () => getVarName(getValue()!);
            const resolvedValue = () =>
              getVariable() ? resolveVar(getValue()!) : getValue();

            const undoButtonEl = (
              <Button icon="undo" data-action="undo" />
            ) as HTMLDivElement;

            const inheritElement = (
              <div class={style.inherit}>
                Inherits {dashesToTitleCase(getVariable()! || "")}
              </div>
            ) as HTMLDivElement;

            const updateUndoVisibility = () => {
              undoButtonEl.style.display = isDefaultValue() ? "none" : "flex";
            };

            const updateInheritVisibility = () => {
              inheritElement.style.display = !getVariable() ? "none" : "flex";
            };

            updateUndoVisibility();
            updateInheritVisibility();

            const update = (val: string) => {
              const value = getCurrentTheme() as any;
              value[ct.name] = val;
              updateTheme(value);
              updateUndoVisibility();
              updateInheritVisibility();
            };

            const colorPicker =
              ct.type === ThemeType.COLOR
                ? createColorPicker({
                    signal,
                    onClose: () => rerender(),
                    initialColor: () => resolvedValue(),
                    onChange(color) {
                      update(color);
                    },
                  })
                : null;

            const inputEl = [ThemeType.FONT, ThemeType.PX].includes(
              ct.type as any,
            )
              ? ((
                  <Input
                    value={resolvedValue()}
                    class={ct.type === ThemeType.PX && style.smallInput}
                  />
                ) as HTMLDivElement)
              : null;

            inputEl?.addEventListener(
              "input",
              (e) => {
                const target = e.target as HTMLInputElement;

                update(target.value);
              },
              { signal },
            );

            undoButtonEl.addEventListener(
              "click",
              () => {
                const value = getCurrentTheme() as any;
                value[ct.name] = ct.value;
                updateTheme(value);
                rerender();
              },
              { signal },
            );

            return (
              <>
                {(i === 0 || ct.category !== sortedThemes[i - 1]?.category) && (
                  <SettingsBlock.Root class={style.colorCategory}>
                    <SettingsBlock.Details title={ct.category} />
                  </SettingsBlock.Root>
                )}
                <SettingsBlock.Root>
                  <SettingsBlock.Details title={dashesToTitleCase(ct.name)} />

                  {inheritElement}

                  {undoButtonEl}
                  {inputEl}
                  {colorPicker?.el}
                </SettingsBlock.Root>
              </>
            );
          })}
      </SettingsBlock.Group>,
    );
  };
  rerender();

  const toggleExpanded = () => {
    expanded = !expanded;
    rerender();
  };

  props.signal.addEventListener(
    "abort",
    () => {
      ac.abort();
    },
    { once: true },
  );
  el.addEventListener(
    "click",
    (e) => {
      if (closestFromEvent(e, `[data-type="root"]`)) {
        return toggleExpanded();
      }
      if (closestFromEvent(e, `[data-action="export"]`)) {
        navigator.clipboard.writeText(
          JSON.stringify(getLocalItem("theme", {})),
        );
        alert({ message: t`Copied to clipboard.`, alert: false });
      }
      if (closestFromEvent(e, `[data-action="import"]`)) {
        const raw = prompt("Paste exported JSON theme");
        if (!raw) return;
        updateTheme(JSON.parse(raw));
        rerender();
      }
    },
    { signal: props.signal },
  );

  return el;
};

export function dashesToTitleCase(input: string): string {
  return input
    .replace(/-/g, " ")
    .replace(/(^|\s)\S/g, (match) => match.toUpperCase());
}

export { getStrings, interfaceSettingsPage as create };

function getVarName(value: string): string | null {
  return value.match(/var\(\s*--([\w-]+)/)?.[1] ?? null;
}

function resolveVar(
  value: string,
  scope: Element = document.documentElement,
): string {
  const el = document.createElement("div");
  el.style.display = "none";
  el.style.setProperty("--_resolved", value);
  scope.appendChild(el);
  const result = getComputedStyle(el).getPropertyValue("--_resolved");
  el.remove();
  return result.trim();
}
