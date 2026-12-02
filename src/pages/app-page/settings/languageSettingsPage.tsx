import { t } from "@lingui/core/macro";

import { Emoji } from "../../../components/markup/Emoji";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Checkbox } from "../../../components/ui/checkbox";
import { fetchLanguages, type Language } from "../../../i18n";
import { closestFromEvent } from "../../../utils/dom";
import { getLocalItem } from "../../../utils/localStorage";
import { type SettingsContext } from "./Settings";

import style from "./languageSettingsPage.module.css";

const getStrings = () => ({
  timeFormat: t`Time Format`,
  twelveHour: t`12-Hour`,
  twentyFourHour: t`24-Hour`,
  customizeColors: t`Customize Colors`,
});

const languageSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  let languages: Language[] | null = null;

  const rerender = () => {
    let el = (
      <div class={style.page}>
        <SettingsBlock.Group>
          {languages?.map((lang) => (
            <SettingsBlock.Root clickable hideArrow data-lang-id={lang.id}>
              <Emoji icon={lang.flag} />
              <SettingsBlock.Details title={lang.name} />
              <Checkbox.Root checked={lang.id === getLocalItem("language")!}>
                <Checkbox.Box />
              </Checkbox.Root>
            </SettingsBlock.Root>
          ))}
        </SettingsBlock.Group>
      </div>
    ) as HTMLDivElement;
    context.content.replaceChildren(el);
  };

  context.content.addEventListener(
    "click",
    (e) => {
      const langEl = closestFromEvent(e, `[data-lang-id]`);
      if (!langEl) return;
      const langId = langEl.dataset.langId!;
      if (langId === getLocalItem("language")) return;
      localStorage.setItem("language", langId);
      rerender();
      location.reload();
    },
    { signal },
  );

  fetchLanguages().then((newLanguages) => {
    if (signal.aborted) return;
    languages = newLanguages;
    rerender();
  });

  const destroy = () => {
    ac.abort();
    context.content.replaceChildren();
  };
  return { destroy };
};

export { getStrings, languageSettingsPage as create };
