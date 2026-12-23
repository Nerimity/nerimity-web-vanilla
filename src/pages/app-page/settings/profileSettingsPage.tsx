import { t } from "@lingui/core/macro";

import { formatMessage } from "../../../components/message-pane/utils";
import {
  createMiniProfileModal,
  MiniProfile,
} from "../../../components/miniProfile";
import { ServerClanItem } from "../../../components/serverClanItem";
import { createSettingsActions } from "../../../components/settings-actions/SettingsActions";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Avatar } from "../../../components/ui/avatar";
import { Button } from "../../../components/ui/button";
import { createColorPicker } from "../../../components/ui/ColorPicker";
import { Dropdown } from "../../../components/ui/createDropdown";
import { handleFormatBar, Input } from "../../../components/ui/input";
import { createModal, Modal } from "../../../components/ui/modal";
import {
  getUserDetails,
  updateUser,
  type UpdateUserOptions,
  type UserDetails,
} from "../../../services/userService";
import { accountStore } from "../../../store/accountStore";
import { Server, serverStore } from "../../../store/serverStore";
import { userStore } from "../../../store/userStore";
import type { RawUser } from "../../../Types";
import { createUpdatedHandler } from "../../../utils/createUpdatedHandler";
import { closestFromEvent } from "../../../utils/dom";
import { FocusAnimator } from "../../../utils/FocusAnimator";
import { Fonts } from "../../../utils/font";
import { createResizeObserver } from "../../../utils/observer";
import { DefaultTheme } from "../../../utils/theme";
import { type SettingsContext } from "./Settings";

import style from "./profileSettingsPage.module.css";

const getStrings = () => ({
  clanTag: t`Clan Tag`,
  gradientColor1: t`Gradient Color 1`,
  gradientColor2: t`Gradient Color 2`,
  primaryColor: t`Primary Color`,
  usernameFont: t`Username Font`,
  bio: t`Bio`,
});

const profileSettingsPage = (
  context: SettingsContext,
  opts?: {
    bot?: () => RawUser | undefined;
    botToken?: () => string | undefined | null;
    onUpdate?: (user: Partial<RawUser>) => void;
  },
) => {
  const ac = new AbortController();
  const { signal } = ac;
  const strings = getStrings();

  const currentUserId = opts?.bot?.()?.id || accountStore.currentUser?.id!;

  let miniProfileContainer = (
    <div class={style.miniProfileContainer}></div>
  ) as HTMLDivElement;
  let miniProfileAc = new AbortController();

  let userDetails: UserDetails | null = null;

  const DefaultValues = {
    primaryColor: DefaultTheme["primary-color"],
    bgColorOne: "#000000",
    bgColorTwo: "#000000",
  };

  const initialValues = () => {
    if (!userDetails) return {};
    return {
      bio: userDetails.profile?.bio,
      clanServerId: userDetails.profile?.clan?.serverId,
      font: userDetails.profile?.font || 0,
      primaryColor:
        userDetails.profile?.primaryColor || DefaultValues.primaryColor,
      bgColorOne: userDetails.profile?.bgColorOne || DefaultValues.bgColorOne,
      bgColorTwo: userDetails.profile?.bgColorTwo || DefaultValues.bgColorTwo,
    };
  };

  const actions = createSettingsActions({ signal });
  const updateHandler = createUpdatedHandler(initialValues, signal);

  let isMobileWidth: boolean | null = null;

  const renderMiniProfile = () => {
    miniProfileAc.abort();

    const button = page?.querySelector(
      `.${style.previewButton}`,
    ) as HTMLButtonElement | null;
    if (button && button.isConnected) {
      button.style.display = isMobileWidth ? "flex" : "none";
    }

    miniProfileContainer.style.display = isMobileWidth ? "none" : "block";

    if (!page || !page.isConnected || isMobileWidth) {
      if (isMobileWidth) miniProfileContainer.replaceChildren();
      return;
    }

    miniProfileAc = new AbortController();
    miniProfileContainer.replaceChildren(
      <MiniProfile
        abort={miniProfileAc}
        class={style.miniProfile}
        userId={currentUserId!}
        overrides={updateHandler.values}
        animationMode="focus"
      />,
    );
  };

  updateHandler.onUpdate((_, hasChanges) => {
    renderMiniProfile();
    actions.setVisibility(hasChanges);
    updateDeleteButtons();
    updateValues();
  });

  let page: HTMLDivElement | null = null;

  const MOBILE_WIDTH = 628;
  createResizeObserver(
    context.content,
    (event) => {
      const isMobile = event.width <= MOBILE_WIDTH;
      if (isMobileWidth === isMobile) return;
      isMobileWidth = isMobile;
      renderMiniProfile();
    },
    { signal },
  );

  const updateValues = () => {
    clanDropdown.update();
    fontDropdown.update();
    primaryColorPicker.update();
    gradientColorOnePicker.update();
    gradientColorTwoPicker.update();
  };

  getUserDetails({
    userId: currentUserId!,
    token: opts?.botToken?.(),
  }).then(([res]) => {
    if (ac.signal.aborted) return;
    if (!res) return;
    userDetails = res;
    updateHandler.undo();
    page = createPage();
    updateValues();
    updateDeleteButtons();

    context.content.replaceChildren(page);
    renderMiniProfile();
  });
  context.content.addEventListener(
    "click",
    (event) => {
      const button = closestFromEvent(event, "[data-action], [data-delete]");
      if (!button) return;
      if (button.dataset.action === "updateBio") {
        createUpdateBioModal({
          value: updateHandler.values.bio || "",
          done(value) {
            updateHandler.changeValue("bio", value);
          },
        });
      }
      if (button.dataset.action === "preview") {
        createMiniProfileModal({
          overrides: updateHandler.values,
          userId: currentUserId!,
          triggerEl: button,
        });
      }
      if (button.dataset.delete) {
        const deleteKey = button.dataset.delete as keyof typeof DefaultValues;
        const deleteVal = DefaultValues[deleteKey];
        updateHandler.changeValue(deleteKey, deleteVal);
      }
    },
    { signal },
  );

  const clanDropdown = Dropdown.create({
    signal,
    onChange(id) {
      updateHandler.changeValue("clanServerId", id);
    },
    initialSelectedId: () => updateHandler.values.clanServerId || "none",
    items: () => {
      const clanServers = serverStore
        .orderedServers()
        .servers.filter((s) => s.type === "s" && s.server.clan);

      return [
        <Dropdown.Item id="none">
          <Dropdown.Label>{t`None`}</Dropdown.Label>
        </Dropdown.Item>,
        ...clanServers.map((s) => {
          const server = (s as any).server as Server;
          return (
            <Dropdown.Item id={server.id}>
              <Avatar server={server} size={16} />
              <Dropdown.Label>{server.name}</Dropdown.Label>
              <div class={style.dropdownClanContainer}>
                <ServerClanItem initialAnimate clan={server.clan!} />
              </div>
            </Dropdown.Item>
          );
        }),
      ];
    },
  });
  const fontDropdown = Dropdown.create({
    signal,
    onChange(id) {
      updateHandler.changeValue("font", parseInt(id));
    },
    initialSelectedId: () => (updateHandler.values.font ?? "0").toString(),
    items: () => {
      return Fonts.map((f, i) => {
        return (
          <Dropdown.Item id={i.toString()}>
            <Dropdown.Label>
              <span class={[f.class, "font"]}>{f.name}</span>
            </Dropdown.Label>
          </Dropdown.Item>
        );
      });
    },
  });

  const primaryColorPicker = createColorPicker({
    initialColor: () => updateHandler.values.primaryColor,
    signal,
    onChange(color) {
      updateHandler.changeValue("primaryColor", color);
    },
  });
  const gradientColorOnePicker = createColorPicker({
    initialColor: () => updateHandler.values.bgColorOne,
    signal,
    onChange(color) {
      updateHandler.changeValue("bgColorOne", color);
    },
  });
  const gradientColorTwoPicker = createColorPicker({
    initialColor: () => updateHandler.values.bgColorTwo,
    signal,
    onChange(color) {
      updateHandler.changeValue("bgColorTwo", color);
    },
  });

  const focusAnimator = new FocusAnimator(
    document.body,
    `.${style.dropdownClanContainer} img, .${style.options} img`,
  );

  let createPage = () =>
    (
      <div class={style.page}>
        <div class={style.container}>
          <div class={style.options}>
            {/* Bio */}
            <SettingsBlock.Root clickable data-action="updateBio">
              <SettingsBlock.Icon name="info" />
              <SettingsBlock.Details title={strings.bio} />
            </SettingsBlock.Root>
            {/* Clan Tag */}
            <SettingsBlock.Root>
              <SettingsBlock.Icon name="sell" />
              <SettingsBlock.Details title={strings.clanTag} />
              {clanDropdown.el}
            </SettingsBlock.Root>
            {/* Username Font */}
            <SettingsBlock.Root>
              <SettingsBlock.Icon name="font_download" />
              <SettingsBlock.Details title={strings.usernameFont} />
              {fontDropdown.el}
            </SettingsBlock.Root>
            <SettingsBlock.Group>
              {/* Primary Color */}
              <SettingsBlock.Root>
                <SettingsBlock.Icon name="palette" />
                <SettingsBlock.Details title={strings.primaryColor} />
                <div class={style.blockContainer}>
                  <Button
                    data-delete="primaryColor"
                    icon="delete"
                    alert
                    class={style.deleteButton}
                  />
                  {primaryColorPicker.el}
                </div>
              </SettingsBlock.Root>
              {/* Gradient 1 */}
              <SettingsBlock.Root>
                <SettingsBlock.Icon name="palette" />
                <SettingsBlock.Details title={strings.gradientColor1} />

                <div class={style.blockContainer}>
                  <Button
                    data-delete="bgColorOne"
                    icon="delete"
                    alert
                    class={style.deleteButton}
                  />
                  {gradientColorOnePicker.el}
                </div>
              </SettingsBlock.Root>
              {/* Gradient 2 */}
              <SettingsBlock.Root>
                <SettingsBlock.Icon name="palette" />
                <SettingsBlock.Details title={strings.gradientColor2} />

                <div class={style.blockContainer}>
                  <Button
                    data-delete="bgColorTwo"
                    icon="delete"
                    alert
                    class={style.deleteButton}
                  />
                  {gradientColorTwoPicker.el}
                </div>
              </SettingsBlock.Root>
            </SettingsBlock.Group>
            <Button
              label={t`Preview`}
              data-action="preview"
              icon="visibility"
              class={style.previewButton}
              style={{ display: isMobileWidth ? "flex" : "none" }}
            />
            {actions.el}
          </div>

          {miniProfileContainer}
        </div>
      </div>
    ) as HTMLDivElement;

  const buildProfileUpdatePayload = (
    values: Partial<UpdateUserOptions>,
  ): Partial<UpdateUserOptions> => {
    const normalized: Partial<UpdateUserOptions> = {};

    if (values.clanServerId !== undefined) {
      normalized.clanServerId =
        values.clanServerId === "none" ? null : values.clanServerId;
    }

    if (values.bio !== undefined && values.bio !== null) {
      const trimmed = values.bio.trim();
      normalized.bio =
        trimmed === "" ? null : formatMessage({ content: trimmed });
    }

    const normalizeColor = (
      value: string | null | undefined,
      defaultValue: string,
    ) => {
      if (value === undefined) return undefined;
      if (value === "") return null;
      if (value === defaultValue) return null;
      return value;
    };

    normalized.bgColorOne = normalizeColor(
      values.bgColorOne,
      DefaultValues.bgColorOne,
    );
    normalized.bgColorTwo = normalizeColor(
      values.bgColorTwo,
      DefaultValues.bgColorTwo,
    );
    normalized.primaryColor = normalizeColor(
      values.primaryColor,
      DefaultValues.primaryColor,
    );

    if (values.font !== undefined) {
      normalized.font = values.font === null ? null : values.font;
    }

    return normalized;
  };

  actions.handleSaveClick(async (done) => {
    const userId = currentUserId!;
    const payload = buildProfileUpdatePayload(updateHandler.changedValues);

    const [res, error] = await updateUser(payload, opts?.botToken?.());
    if (error) {
      return done(error.message);
    }

    opts?.onUpdate?.(res.user);
    userStore.users.get(userId)?.update(res.user);
    userDetails = { ...userDetails!, profile: res.user.profile };
    done();
    updateHandler.undo();
  });

  actions.handleUndoClick(() => {
    updateHandler.undo();
    updateValues();
    updateDeleteButtons();
  });

  const updateDeleteButtons = () => {
    const buttons = page?.querySelectorAll("[data-delete]");
    buttons?.forEach((b) => {
      const el = b as HTMLDivElement;
      const key = el.dataset.delete || "";
      const value =
        updateHandler.values[key as keyof typeof updateHandler.values];

      const hasChanges =
        value !== DefaultValues[key as keyof typeof DefaultValues];

      el.style.display = hasChanges ? "flex" : "none";
    });
  };

  const destroy = () => {
    focusAnimator.destroy();
    miniProfileAc.abort();
    ac.abort();
    miniProfileContainer.remove();
    (miniProfileContainer as any) = null;
    page?.remove();
    (page as any) = null;
  };

  return { destroy };
};

export const createUpdateBioModal = (props: {
  done: (value: string) => void;
  value: string;
}) => {
  const abortController = new AbortController();
  const { signal } = abortController;

  const modal = (
    <Modal.Root ignoreBgClick>
      <Modal.Header label={t`Bio`} icon="info" />
      <Modal.Body width="500px">
        <div class={style.updateBioBody}>
          <Input
            showFormatBar
            showFormatBarEmoji
            id="bioInput"
            type="textarea"
            placeholder="I like cats."
            value={props.value}
          />
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button
          data-action="close"
          label={t`Don't Update`}
          icon="close"
          hoverBorder
        />
        <Button data-action="update" label={t`Done`} icon="check" primary />
      </Modal.Footer>
    </Modal.Root>
  ) as HTMLDivElement;

  const inputEl = () => modal.querySelector("#bioInput") as HTMLInputElement;

  handleFormatBar({
    signal,
    inputContainer: modal,
    onTextUpdate(text) {
      inputEl().value = text;
    },
  });

  modal.addEventListener(
    "click",
    async (event) => {
      const button = closestFromEvent(event, `[data-action]`);
      if (!button) return;

      if (button.dataset.action === "update") {
        const content = inputEl().value.trim();
        props.done(content);

        abortController.abort();
      }
      if (button.dataset.action === "close") {
        abortController.abort();
      }
    },
    { signal },
  );

  (async () => {
    inputEl().focus();
  })();

  createModal(() => {
    return modal;
  }, abortController);
};

export { getStrings, profileSettingsPage as create };
