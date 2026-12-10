import { closestFromEvent } from "../../utils/dom";
import { SyntaxHighlighter } from "../SyntaxHighlighter";
import { Button } from "../ui/button";

import style from "./CodeBlock.module.css";

export const CodeBlock = (props: {
  value: string;
  lang?: string;
  wrap?: boolean;
}) => {
  const el = (
    <div class={[style.codeblock, props.wrap === false && style.nowrap]}>
      <code class={style.details}>
        <span class={style.lang}>{props.lang || "text"}</span>
        <div class={style.buttons}>
          <Button icon="wrap_text" class={style.button} data-action="wrap" />
          <Button icon="content_copy" class={style.button} data-action="copy" />
        </div>
      </code>
      <SyntaxHighlighter code={props.value} lang={props.lang} />
    </div>
  ) as HTMLElement;

  const details = el.querySelector(`.${style.details}`) as HTMLElement;
  details.onclick = (event: MouseEvent) => {
    const button = closestFromEvent(event, `.${style.button}`);
    if (!button) return;
    const action = button.dataset.action;
    switch (action) {
      case "copy": {
        navigator.clipboard.writeText(props.value);
        break;
      }
      case "wrap": {
        el.classList.toggle(style.nowrap!);
        break;
      }
    }
  };

  return el;
};
