import { ph, t } from "@lingui/core/macro";
import { Trans } from "@trans";

import { closestFromEvent } from "../../utils/dom";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { createModal, Modal } from "../ui/modal";

import style from "./GenericDeleteModal.module.css";

interface GenericDeleteModalOpts {
  title: string;
  confirmLabel: string;
  onDelete: (done: (error?: string | null) => void) => void;
  body?: any;
}

export const createGenericDeleteModal = (opts: GenericDeleteModalOpts) => {
  const abortController = new AbortController();
  const { signal } = abortController;

  const el = (
    <Modal.Root>
      <Modal.Header label={opts.title} alert icon="delete" />
      <Modal.Body class={style.body}>
        <div>{opts.body}</div>
        <span class={style.text}>
          <Trans>
            Type{" "}
            <span class={style.confirm}>
              {ph({ confirmLabel: opts.confirmLabel })}
            </span>{" "}
            to confirm
          </Trans>
        </span>
        <Input placeholder={opts.confirmLabel} />
        <div class={style.error}></div>
      </Modal.Body>
      <Modal.Footer>
        <Button data-action="close" icon="close" label={t`Don't Delete`} />
        <Button
          data-action="delete"
          icon="delete"
          alert
          primary
          label={t`Delete`}
        />
      </Modal.Footer>
    </Modal.Root>
  ) as HTMLDivElement;
  const input = el.querySelector("input") as HTMLInputElement;
  const deleteBtnLabel = el.querySelector(
    `[data-action="delete"] .label`,
  ) as HTMLInputElement;
  const errorVal = el.querySelector(`.${style.error}`) as HTMLDivElement;

  const setError = (message?: string | null) => {
    errorVal.style.display = message ? "block" : "none";
    errorVal.innerText = message || "";
  };

  let requesting = false;

  el.addEventListener(
    "click",
    (event) => {
      const actionBtn = closestFromEvent(event, "[data-action]");
      const action = actionBtn?.dataset.action;
      if (action === "close") return abortController.abort();

      if (action === "delete") {
        if (requesting) return;
        setError();
        if (input.value !== opts.confirmLabel) {
          return setError(t`Text doesn't match, try again.`);
        }
        requesting = true;
        deleteBtnLabel.innerText = t`Deleting...`;

        opts.onDelete((error) => {
          setError(error);
          if (!error) abortController.abort();
          deleteBtnLabel.innerText = t`Delete`;
        });
      }
    },
    { signal },
  );

  createModal(() => {
    return el;
  }, abortController);
};
