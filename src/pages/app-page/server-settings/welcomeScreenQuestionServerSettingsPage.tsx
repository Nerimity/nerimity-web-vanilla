import { t } from "@lingui/core/macro";
import type Sortable from "sortablejs";

import { CdnIcon } from "../../../components/cdnIcon";
import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Input } from "../../../components/ui/input";
import { createModal, Modal } from "../../../components/ui/modal";
import {
  getWelcomeQuestion,
  updateWelcomeQuestion,
  type UpdateAnswer,
} from "../../../services/serverService";
import { serverRoleStore } from "../../../store/serverRoleStore";
import { serverStore } from "../../../store/serverStore";
import type {
  RawServerWelcomeAnswer,
  RawServerWelcomeQuestion,
} from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import { lazySortable } from "../../../utils/lazySortable";
import { router } from "../../../utils/router";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./welcomeScreenQuestionServerSettingsPage.module.css";

const getStrings = () => ({});

const welcomeScreenQuestionServerSettingsPage = (
  context: ServerSettingsContext,
) => {
  const ac = new AbortController();
  const { signal } = ac;

  const serverId = () => serverStore.currentServerId!;
  const route = router.match<{ questionId: string }>(
    "/app/servers/:serverId/settings/welcome-screen/:questionId",
  );

  let question: RawServerWelcomeQuestion | null = null;

  const initialValues = () => {
    return {
      title: question?.title || "",
      multiselect: question?.multiselect || false,
      answers: question?.answers || [],
    };
  };
  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  const fetchAnswer = async () => {
    const questionId = route?.params.questionId!;
    const [res] = await getWelcomeQuestion(serverId(), questionId);
    if (!res) return;
    question = res;
    handleUndo();
  };
  fetchAnswer();

  const answersBlockEl = (
    <SettingsBlock.Group></SettingsBlock.Group>
  ) as HTMLDivElement;

  const rerenderAnswers = () => {
    answersBlockEl.replaceChildren(
      <>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="quiz" />
          <SettingsBlock.Details title={<strong>{t`Answers`}</strong>} />
          <Button icon="add" data-action="add" label={t`Add Answer`} />
        </SettingsBlock.Root>
        {updateHandler.values.answers
          .sort((a, b) => a.order - b.order)
          .map((a) => {
            return <AnswerItem answer={a} serverId={serverId()} />;
          })}
      </>,
    );
  };

  let el = (
    <div class={style.page}>
      <Button
        class={style.back}
        icon="chevron_backward"
        primary
        label="Back"
        href="../"
      />
      <SettingsBlock.Group>
        <SettingsBlock.Root>
          <SettingsBlock.Icon name="edit" />
          <SettingsBlock.Details title={t`Question`} />
          <Input class="titleInput" />
        </SettingsBlock.Root>
        <SettingsBlock.Root
          clickable
          hideArrow
          data-action="toggle-multiselect"
        >
          <SettingsBlock.Icon name="library_add_check" />
          <SettingsBlock.Details title={t`Multiselect`} />
          <Checkbox.Root>
            <Checkbox.Box />
          </Checkbox.Root>
        </SettingsBlock.Root>
      </SettingsBlock.Group>
      {answersBlockEl}
      {actions.el}
    </div>
  ) as HTMLDivElement;

  let sortable: Sortable | null = null;

  const loadSortable = async () => {
    const Sortable = await lazySortable();

    if (signal.aborted) return;
    sortable = new Sortable(answersBlockEl, {
      delayOnTouchOnly: true,
      delay: 200,
      touchStartThreshold: 5,
      draggable: ".answerItem",
      filter: ".ignoreDrag",
      onUpdate(event) {
        const children = [...event.target.children].filter((c) =>
          c.classList.contains("answerItem"),
        ) as HTMLDivElement[];
        const answerIds = children.map((el) => el.dataset.aId) as string[];

        const answers = updateHandler.values.answers;
        const newAnswers = answerIds
          .map((id) => answers.find((a) => a.id === id))
          .filter(Boolean)
          .map((a, i) => ({ ...a, order: i })) as RawServerWelcomeAnswer[];

        updateHandler.changeValue("answers", newAnswers);

        rerenderAnswers();
      },
    });
  };
  loadSortable();

  rerenderAnswers();

  context.content.replaceChildren(el);

  const updateAnswer = (event: {
    title: string;
    roleIds: string[];
    answerId: string;
  }) => {
    let answers = JSON.parse(
      JSON.stringify(updateHandler.values.answers),
    ) as RawServerWelcomeAnswer[];
    const answer = answers.find((a) => a.id === event.answerId);
    if (!answer) return;
    answer.title = event.title;
    answer.roleIds = event.roleIds;
    updateHandler.changeValue("answers", answers);
  };

  el.addEventListener(
    "click",
    async (e) => {
      if (closestFromEvent(e, `[data-action="toggle-multiselect"]`)) {
        updateHandler.changeValue(
          "multiselect",
          !updateHandler.values.multiselect,
        );
      }
      const answerEl = closestFromEvent(e, `[data-a-id]`);
      const answerId = answerEl?.dataset.aId;
      if (closestFromEvent(e, `[data-action="delete-answer"]`)) {
        let answers = updateHandler.values.answers;
        answers = answers.filter((a) => a.id !== answerId);
        updateHandler.changeValue("answers", answers);
      }
      if (closestFromEvent(e, `[data-action="add"]`)) {
        let answers = [...updateHandler.values.answers];
        const answer: UpdateAnswer = {
          id: "c-" + answers.length,
          order: answers.length,
          roleIds: [],
          title: "Untitled Answer",
        };
        answers.push(answer as RawServerWelcomeAnswer);
        updateHandler.changeValue("answers", answers);

        createEditAnswerModal({
          answer: answer as RawServerWelcomeAnswer,
          done: updateAnswer,
        });
      }
      if (closestFromEvent(e, `[data-action="edit-answer"]`)) {
        const answers = updateHandler.values.answers;
        const answer = answers.find((a) => a.id === answerId);
        if (!answer) return;
        createEditAnswerModal({ answer, done: updateAnswer });
      }
    },
    { signal },
  );

  const multiselectCheckbox = Checkbox.createHandler({
    onChange() {},
    signal,
    el: el,
    initialState() {
      return updateHandler.values.multiselect;
    },
  });

  updateHandler.handleInput(el.querySelector(".titleInput")!, "title");

  updateHandler.onUpdate((_changes, hasChanges) => {
    multiselectCheckbox.update();
    rerenderAnswers();
    actions.setVisibility(hasChanges);
  });

  const handleUndo = () => {
    multiselectCheckbox.update();
    updateHandler.undo();
    rerenderAnswers();
  };
  actions.handleUndoClick(handleUndo);

  actions.handleSaveClick(async (cb) => {
    const values = updateHandler.values;
    const [res, err] = await updateWelcomeQuestion(
      serverId(),
      route?.params.questionId!,
      {
        answers: values.answers.map((a) => ({
          ...a,
          id: a.id.startsWith("c-") ? "" : a.id,
        })),
        multiselect: values.multiselect,
        title: values.title,
      },
    );
    if (err) {
      return cb(err.message);
    }
    question = res;
    handleUndo();
    cb();
  });

  ac.signal.addEventListener(
    "abort",
    () => {
      sortable?.destroy();
    },
    { once: true },
  );
  const destroy = () => {
    ac.abort();
    el.remove();
    (el as any) = null;
  };

  return { destroy };
};

const AnswerItem = (props: {
  answer: RawServerWelcomeAnswer;
  serverId: string;
}) => {
  return (
    <SettingsBlock.Root data-a-id={props.answer.id} class="answerItem">
      <SettingsBlock.Icon name="forum" />
      <SettingsBlock.Details
        title={props.answer.title}
        description={props.answer.roleIds
          .map((id) => serverRoleStore.roles.get(props.serverId)?.get(id)?.name)
          .filter(Boolean)
          .join(" ~ ")}
      />
      <Button
        data-action="delete-answer"
        icon="delete"
        alert
        label={t`Delete`}
      />
      <Button icon="edit" data-action="edit-answer" label={t`Edit`} />
    </SettingsBlock.Root>
  );
};

const createEditAnswerModal = (opts: {
  answer: RawServerWelcomeAnswer;
  done: (event: { title: string; roleIds: string[]; answerId: string }) => void;
}) => {
  const ac = new AbortController();
  const { signal } = ac;

  const roles = serverStore.currentServerSortedRoles.rerun();

  const modal = (
    <Modal.Root disableGestureClose ignoreBgClick>
      <Modal.Header label={t`Edit Answer`} icon="edit" />
      <Modal.Body width="300px">
        <Input label={t`Answer`} value={opts.answer.title} />
        <div class={style.title}>{t`Roles`}</div>
        <div class={style.roleList}>
          {roles.map((r) => (
            <div class={style.roleItem} data-role-id={r.id}>
              <Checkbox.Root
                data-checkbox
                checked={opts.answer.roleIds.includes(r.id)}
              >
                <Checkbox.Box />
              </Checkbox.Root>
              {r.icon && <CdnIcon role={r} size={14} />}
              {r.name}
            </div>
          ))}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button alert icon="close" label={t`Don't Edit`} data-action="close" />
        <Button primary icon="edit" label={t`Edit`} data-action="edit" />
      </Modal.Footer>
    </Modal.Root>
  ) as HTMLDivElement;

  modal.addEventListener(
    "click",
    (e) => {
      if (closestFromEvent(e, `[data-action="close"]`)) {
        ac.abort();
      }
      const roleEl = closestFromEvent(e, "[data-role-id]");
      if (roleEl) {
        const checkbox =
          roleEl.querySelector<HTMLDivElement>("[data-checkbox]")!;
        const checked = checkbox.dataset.checked === "true";
        checkbox.dataset.checked = (!checked).toString();
      }
      if (closestFromEvent(e, `[data-action="edit"]`)) {
        const input = modal.querySelector("input")!;
        const title = input.value;

        const roleEls =
          modal.querySelectorAll<HTMLDivElement>("[data-role-id]");

        const newRoleIds = [...roleEls]
          .filter(
            (el) =>
              el.querySelector<HTMLDivElement>("[data-checkbox]")?.dataset
                .checked === "true",
          )
          .map((el) => el.dataset.roleId!);

        opts.done({
          answerId: opts.answer.id,
          roleIds: newRoleIds,
          title,
        });
        ac.abort();
      }
    },
    { signal },
  );

  createModal(() => modal, ac);
};

export { getStrings, welcomeScreenQuestionServerSettingsPage as create };
