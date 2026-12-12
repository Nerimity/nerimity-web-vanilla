import { t } from "@lingui/core/macro";

import { bumpExploreItem } from "../../services/exploreService";
import type { RawExploreItem } from "../../Types";
import { closestFromEvent } from "../../utils/dom";
import { createCaptcha } from "../createCaptcha";
import { Button } from "../ui/button";
import { alert, createModal, Modal } from "../ui/modal";

export const createBumpExploreModal = (props: {
  exploreItem: RawExploreItem;
  onBump: (item: RawExploreItem) => void;
}) => {
  const ac = new AbortController();
  const { signal } = ac;

  let token = "";

  const captcha = createCaptcha({
    signal,
    onVerify(newToken) {
      token = newToken;
    },
  });

  const name =
    props.exploreItem.server?.name ||
    props.exploreItem.botApplication?.botUser.username ||
    "";

  const modal = (
    <Modal.Root>
      <Modal.Header label={t`Bump ${name}`} icon="arrow_upward" />
      <Modal.Body>{captcha.element}</Modal.Body>
      <Modal.Footer>
        <Button data-close hoverBorder alert label={t`Don't Bump`} />
        <Button data-bump icon="arrow_upward" label={t`Bump`} primary />
      </Modal.Footer>
    </Modal.Root>
  );

  modal.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, "[data-close]")) {
        ac.abort();
      }
      if (closestFromEvent(e, "[data-bump]")) {
        if (!token) {
          return;
        }
        ac.abort();

        const [item, err] = await bumpExploreItem(props.exploreItem.id, token);
        if (err) {
          return alert({ message: err.message });
        }
        props.onBump(item);
      }
    },
    { signal },
  );

  createModal(() => modal, ac);
};
