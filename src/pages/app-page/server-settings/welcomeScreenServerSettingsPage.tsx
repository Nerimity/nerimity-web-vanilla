import { t } from "@lingui/core/macro";
import type Sortable from "sortablejs";

import { SettingsBlock } from "../../../components/SettingsBlock";
import { Button } from "../../../components/ui/button";
import { alert } from "../../../components/ui/modal";
import {
  addWelcomeQuestion,
  deleteWelcomeQuestion,
  getWelcomeQuestions,
  updateWelcomeQuestionOrder,
} from "../../../services/serverService";
import { serverStore } from "../../../store/serverStore";
import type { RawServerWelcomeQuestion } from "../../../Types";
import { closestFromEvent } from "../../../utils/dom";
import { lazySortable } from "../../../utils/lazySortable";
import { router } from "../../../utils/router";
import type { ServerSettingsContext } from "./ServerSettings";

import style from "./welcomeScreenServerSettingsPage.module.css";

const getStrings = () => ({
  questions: t`Questions`,
});

const welcomeScreenSettingsPage = (context: ServerSettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;
  const strings = getStrings();

  const serverId = () => serverStore.currentServerId!;

  let questions: RawServerWelcomeQuestion[] = [];

  const fetchQuestion = async () => {
    const [res] = await getWelcomeQuestions(serverId());
    if (!res) return;
    questions = res;
    rerender();
  };
  fetchQuestion();

  let el = (<div class={style.page}></div>) as HTMLDivElement;

  context.content.replaceChildren(el);

  let sortable: Sortable | null = null;

  let id = 0;

  const loadSortable = async () => {
    const newId = id + 1;
    id = newId;
    sortable?.destroy();
    const Sortable = await lazySortable();

    if (signal.aborted) return;
    const first = el.firstChild as HTMLDivElement;
    if (!first) return;
    if (newId !== id) return;
    sortable = new Sortable(first, {
      delayOnTouchOnly: true,
      delay: 200,
      touchStartThreshold: 5,
      draggable: ".questionItem",
      filter: ".ignoreDrag",
      async onUpdate(event) {
        const children = [...event.target.children].filter((c) =>
          c.classList.contains("questionItem"),
        ) as HTMLDivElement[];
        const questionIds = children.map((el) => el.dataset.qId) as string[];

        const update = questionIds.map((id, i) => ({ id, order: i + 1 }));

        const [, err] = await updateWelcomeQuestionOrder(serverId(), update);
        if (err) {
          rerender();

          return alert({ message: err.message });
        }
        questions = questionIds.map(
          (id) =>
            questions.find((q) => q.id === id) as RawServerWelcomeQuestion,
        );

        rerender();
      },
    });
  };
  loadSortable();

  const rerender = () => {
    el.replaceChildren(
      <>
        <SettingsBlock.Group>
          <SettingsBlock.Root>
            <SettingsBlock.Icon name="quiz" />
            <SettingsBlock.Details
              title={<strong>{strings.questions}</strong>}
              description={t`Set up questions. Let users assign roles.`}
            />
            <Button icon="add" data-action="add" label={t`Add Question`} />
          </SettingsBlock.Root>
          {questions.map((q) => (
            <SettingsBlock.Root data-q-id={q.id} class="questionItem">
              <SettingsBlock.Icon name="help" />
              <SettingsBlock.Details title={q.title} />
              <Button
                data-action="delete"
                icon="delete"
                label={t`Delete`}
                alert
              />
              <Button href={`./${q.id}`} icon="edit" label={t`Edit`} />
            </SettingsBlock.Root>
          ))}
        </SettingsBlock.Group>
      </>,
    );
    loadSortable();
  };
  rerender();

  el.addEventListener(
    "click",
    async (e) => {
      const questionEl = closestFromEvent(e, "[data-q-id]");
      const questionId = questionEl?.dataset.qId!;

      if (closestFromEvent(e, `[data-action="add"]`)) {
        const [res, err] = await addWelcomeQuestion(serverId());
        if (err) {
          alert({ message: err.message });
          return;
        }
        router.navigate(`./${res.id}`);
      }
      if (closestFromEvent(e, `[data-action="delete"]`)) {
        const [, err] = await deleteWelcomeQuestion(serverId(), questionId);
        if (err) {
          alert({ message: err.message });
          return;
        }
        questions = questions.filter((q) => q.id !== questionId);
        rerender();
      }
    },
    { signal },
  );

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

export { getStrings, welcomeScreenSettingsPage as create };
