import { t } from "@lingui/core/macro";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { createColorPicker } from "../../../components/ui/ColorPicker";
import { Dropdown } from "../../../components/ui/createDropdown";
import { Input } from "../../../components/ui/input";
import { alert } from "../../../components/ui/modal";
import { closestFromEvent } from "../../../utils/dom";
import {
  getLocalItem,
  setLocalItem,
  type CharBarOptions,
} from "../../../utils/localStorage";
import {
  CategoryThemes,
  getCurrentTheme,
  ThemeCategories,
  ThemeType,
  updateTheme,
} from "../../../utils/theme";
import { userAgent } from "../../../utils/userAgent";
import { type SettingsContext } from "./Settings";

import style from "./interfaceSettingsPage.module.css";

const getStrings = () => ({
  timeFormat: t`Time Format`,
  twelveHour: t`12-Hour`,
  twentyFourHour: t`24-Hour`,
  customizeColors: t`Customize Colors`,
  ChatbarOptions: t`Chat bar Options`,
  disableAdvancedMarkupBar: t`Disable Advanced Markup Bar`,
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
      <ChatBarOptionsBlock signal={signal} />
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

const ChatBarOptionsBlock = (props: { signal: AbortSignal }) => {
  const strings = getStrings();

  const options = [
    {
      id: "vm",
      icon: "mic",
      label: t`Voice Message`,
    },
    {
      id: "gif",
      icon: "gif",
      label: t`GIF Picker`,
    },
    {
      id: "emoji",
      icon: "face",
      label: t`Emoji Picker`,
    },
    ...(!userAgent.mobile
      ? [
          {
            id: "send",
            icon: "send",
            label: t`Send Message`,
          } as const,
        ]
      : []),
  ] as const;

  const el = (<SettingsBlock.Group></SettingsBlock.Group>) as HTMLDivElement;

  const rerender = () => {
    el.replaceChildren(
      <>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="chat" />
          <SettingsBlock.Details title={strings.ChatbarOptions} />
        </SettingsBlock.Root>
        {options.map((o) => (
          <SettingsBlock.Root clickable hideArrow data-id={o.id}>
            <SettingsBlock.Icon name={o.icon} />
            <SettingsBlock.Details title={o.label} />
            <Checkbox.Root
              checked={!getLocalItem("disabledCharBarOptions")?.includes(o.id)}
            >
              <Checkbox.Box />
            </Checkbox.Root>
          </SettingsBlock.Root>
        ))}
        <SettingsBlock.Root clickable hideArrow data-id={"advanced-markup-bar"}>
          <SettingsBlock.Icon name="mobile_dots" />
          <SettingsBlock.Details title={strings.disableAdvancedMarkupBar} />
          <Checkbox.Root checked={!!getLocalItem("disableAdvancedMarkupBar")}>
            <Checkbox.Box />
          </Checkbox.Root>
        </SettingsBlock.Root>
      </>,
    );
  };
  rerender();

  el.addEventListener(
    "click",
    (e) => {
      const clickedBlock = closestFromEvent(e, "[data-id]");
      const id = clickedBlock?.dataset.id as
        | CharBarOptions
        | "advanced-markup-bar";
      if (!id) return;

      if (id === "advanced-markup-bar") {
        setLocalItem(
          "disableAdvancedMarkupBar",
          !getLocalItem("disableAdvancedMarkupBar"),
        );
        rerender();
        return;
      }

      let items = getLocalItem("disabledCharBarOptions") || [];
      const isDisabled = items?.includes(id);
      if (isDisabled) items = items.filter((itemId) => itemId !== id);
      else items.push(id);
      setLocalItem("disabledCharBarOptions", items);
      rerender();
    },
    { signal: props.signal },
  );

  return el;
};

export { getStrings, interfaceSettingsPage as create };

export function dashesToTitleCase(input: string): string {
  return input
    .replace(/-/g, " ")
    .replace(/(^|\s)\S/g, (match) => match.toUpperCase());
}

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
