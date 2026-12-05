import { t } from "@lingui/core/macro";

import { mobileWidth } from "../../config";
import { closestFromEvent } from "../../utils/dom";
import { createResizeObserver } from "../../utils/observer";
import { portalElement } from "../../utils/portal";
import { router } from "../../utils/router";
import { Icon } from "../icon";
import { Button } from "./button";

import style from "./modal.module.css";

type ModalAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

type ModalStackEntry = {
  destroy: () => void;
  historyId: string;
  historyPath: string;
};
const modalStack: ModalStackEntry[] = [];
const pendingModalHistoryBacks = new Set<string>();
let syntheticParentHistoryUrl: string | null = null;
let isSyncingModalHistory = false;
let isClosingSyntheticParent = false;
const pushModal = (entry: ModalStackEntry) => modalStack.push(entry);
const popModal = (entry: ModalStackEntry) => {
  const idx = modalStack.lastIndexOf(entry);
  if (idx !== -1) modalStack.splice(idx, 1);
};
const isTopModal = (entry: { destroy: () => void }) =>
  modalStack[modalStack.length - 1] === entry;

const goForwardAndSyncRoute = (route: string, hasParentModal = false) => {
  setTimeout(() => {
    let timeout: ReturnType<typeof setTimeout>;
    let didPopState = false;

    const sync = () => {
      clearTimeout(timeout);
      window.removeEventListener("popstate", onPopState);
      if (hasParentModal) isSyncingModalHistory = true;
      if (hasParentModal && didPopState) {
        syntheticParentHistoryUrl = route;
      }
      router.navigate(route, { replace: true });
      if (hasParentModal) {
        queueMicrotask(() => {
          isSyncingModalHistory = false;
        });
      }
    };

    const onPopState = () => {
      didPopState = true;
      setTimeout(sync, 0);
    };

    window.addEventListener("popstate", onPopState, { once: true });
    timeout = setTimeout(sync, 200);
    if (hasParentModal) isSyncingModalHistory = true;
    history.forward();
  }, 50);
};

window.addEventListener(
  "popstate",
  () => {
    const currentHistoryUrl =
      location.pathname + location.search + location.hash;

    if (syntheticParentHistoryUrl === currentHistoryUrl) {
      syntheticParentHistoryUrl = null;
      const topModal = modalStack.at(-1);
      if (topModal?.historyId === location.hash) {
        isClosingSyntheticParent = true;
        try {
          topModal.destroy();
        } finally {
          isClosingSyntheticParent = false;
        }
      } else {
        history.back();
      }
      return;
    }

    if (
      !location.hash.startsWith("#modal") ||
      modalStack.some((entry) => entry.historyId === location.hash)
    ) {
      return;
    }

    history.replaceState(
      history.state,
      "",
      location.pathname +
        location.search +
        (modalStack.at(-1)?.historyId ?? ""),
    );
    window.dispatchEvent(new Event("navigate"));
  },
  { capture: true },
);

window.addEventListener("navigate", () => {
  if (
    syntheticParentHistoryUrl &&
    syntheticParentHistoryUrl !==
      location.pathname + location.search + location.hash
  ) {
    syntheticParentHistoryUrl = null;
  }
});

const Root = (props: {
  children: any;
  class?: any;
  pos?: { x: string; y: string; anchor?: ModalAnchor };
  ignoreBgClick?: boolean;
  disableGestures?: boolean;
  disableGestureClose?: boolean;
  initialFullHeight?: boolean;
  fullHeight?: boolean;
  backdropClass?: string;
}) => {
  const anchorOffsetX = () => {
    const a = props.pos?.anchor ?? "top-left";
    if (a === "top-center" || a === "bottom-center" || a === "center")
      return "-50%";
    if (a === "center-right" || a === "top-right" || a === "bottom-right")
      return "-100%";
    return "0%";
  };
  const anchorOffsetY = () => {
    const a = props.pos?.anchor ?? "top-left";
    if (a === "center-left" || a === "center-right" || a === "center")
      return "-50%";
    if (a === "bottom-left" || a === "bottom-center" || a === "bottom-right")
      return "-100%";
    return "0%";
  };
  return (
    <div class={[style.modalBackdrop, "modalBackdrop", props.backdropClass]}>
      <div
        class={[
          style.modalRoot,
          "modalRoot",
          props.pos && style.hasPos,
          props.class,
        ]}
        data-x={props.pos?.x}
        data-y={props.pos?.y}
        data-ignore-bg-click={props.ignoreBgClick}
        data-disable-gestures={props.disableGestures}
        data-disable-gesture-close={props.disableGestureClose}
        data-initial-full-height={props.initialFullHeight}
        data-full-height={props.fullHeight}
        style={{
          "--x": props.pos?.x,
          "--y": props.pos?.y,
          "--anchor-x": anchorOffsetX(),
          "--anchor-y": anchorOffsetY(),
        }}
      >
        {props.children}
      </div>
    </div>
  );
};
const Header = (props: {
  label: string;
  icon?: string;
  alert?: boolean;
  warn?: boolean;
}) => {
  return (
    <div class={style.header} data-alert={props.alert} data-warn={props.warn}>
      <div class={style.headerDetails}>
        {props.icon && <Icon class={style.icon} name={props.icon} />}
        <span class={style.label}>{props.label}</span>
      </div>
      <Button
        class={style.closeButton}
        data-action="close"
        icon="close"
        hoverBorder
        alert
      />
    </div>
  );
};
const Body = (props: {
  class?: any;
  children?: any;
  width?: string;
  maxWidth?: string;
}) => {
  return (
    <div
      class={[style.body, "modalBody", "scrollbarHover", props.class]}
      style={{ "--width": props.width, "--max-width": props.maxWidth }}
    >
      {props.children}
    </div>
  );
};

const Footer = (props: { children: any }) => {
  return <div class={style.footer}>{props.children}</div>;
};

export const Modal = {
  Root,
  Header,
  Body,
  Footer,
};

export const createModal = (
  children: any,
  abortController: AbortController,
) => {
  const isMobileWidth = () => window.innerWidth < mobileWidth;
  const root = children() as HTMLElement;
  const modal = root.querySelector(`.${style.modalRoot}`) as HTMLDivElement;
  const footerElement = root.querySelector(
    `.${style.footer}`,
  ) as HTMLDivElement;
  const backdrop = root;
  const { signal } = abortController;

  const footerOriginalParent = footerElement?.parentElement;
  const footerPlaceholder = document.createComment("footer-placeholder");
  const disableGestures = modal.dataset.disableGestures === "true";
  const disableGestureClose = modal.dataset.disableGestureClose === "true";
  const startsFullHeight = modal.dataset.initialFullHeight === "true";
  const alwaysOpenFully = modal.dataset.fullHeight === "true";

  const id = "#modal" + Math.random().toString(36).substring(2, 10);

  const currentHistoryUrl = location.pathname + location.search + location.hash;
  const hasParentModal = modalStack.length > 0;
  const replacesSyntheticParent =
    syntheticParentHistoryUrl === currentHistoryUrl;
  const replacesClosingModal = pendingModalHistoryBacks.delete(location.hash);
  router.navigate(
    id,
    !hasParentModal && (replacesClosingModal || replacesSyntheticParent)
      ? { replace: true }
      : undefined,
  );
  if (replacesSyntheticParent && location.hash === id) {
    syntheticParentHistoryUrl = null;
  }

  if (footerOriginalParent && footerElement) {
    footerOriginalParent.insertBefore(footerPlaceholder, footerElement);
  }

  if (footerElement) {
    modal.classList.add(style.hasFooter!);
  }

  const moveFooterToBackdrop = () => {
    if (!footerElement || footerElement.parentElement === backdrop) return;
    backdrop.appendChild(footerElement);
  };

  const restoreFooter = () => {
    if (!footerElement || !footerOriginalParent) return;
    if (footerElement.parentElement === footerOriginalParent) return;
    const referenceNode =
      footerPlaceholder.parentElement === footerOriginalParent
        ? footerPlaceholder
        : null;
    footerOriginalParent.insertBefore(footerElement, referenceNode);
    footerElement.style.transform = "";
  };

  const getWindowHeight = () => window.innerHeight;
  const getModalHeight = () => modal.offsetHeight;
  const getMinY = () => getWindowHeight() - getModalHeight();
  const getInitialY = () => initialY();
  const getFooterTranslateY = (value: number) =>
    Math.max(0, value - getInitialY());

  const updateFooterPosition = () => {
    if (isMobileWidth()) {
      moveFooterToBackdrop();
    } else {
      restoreFooter();
    }
  };

  const updateFooterTransform = () => {
    if (!footerElement || !isMobileWidth()) return;
    const offset = getFooterTranslateY(modalY);
    footerElement.style.transform = offset > 0 ? `translateY(${offset}px)` : "";
  };

  const animateFooter = (
    fromY: number,
    toY: number,
    options: KeyframeAnimationOptions,
  ) => {
    if (!footerElement || !isMobileWidth()) return null;

    const anim = footerElement.animate(
      [
        { transform: `translateY(${fromY}px)` },
        { transform: `translateY(${toY}px)` },
      ],
      options,
    );
    anim.onfinish = () => {
      footerElement.style.transform = `translateY(${toY}px)`;
      anim.cancel();
    };
    return anim;
  };

  const setModalY = (value: number) => {
    modalY = value;
    modal.style.transform = `translateY(${modalY}px)`;
    updateFooterTransform();
  };

  const animateElement = (
    element: Element,
    keyframes: Keyframe[] | PropertyIndexedKeyframes,
    options: KeyframeAnimationOptions,
    finish?: () => void,
  ) => {
    const anim = element.animate(keyframes, options);
    if (finish) {
      anim.onfinish = () => {
        finish();
        anim.commitStyles();
        anim.cancel();
      };
    }
    return anim;
  };

  const animateModalToY = (
    targetY: number,
    options: KeyframeAnimationOptions,
    onFinish?: () => void,
  ) => {
    return animateElement(
      modal,
      { transform: `translateY(${targetY}px)` },
      options,
      () => {
        setModalY(targetY);
        if (onFinish) onFinish();
      },
    );
  };

  const animateModalPositionToY = (targetY: number) => {
    if (modalPositionAnimation) {
      const transform = getComputedStyle(modal).transform;
      const currentY =
        transform === "none" ? modalY : new DOMMatrixReadOnly(transform).m42;
      modalPositionAnimation.cancel();
      modalPositionAnimation = null;
      setModalY(currentY);
    }

    const animation = animateModalToY(targetY, mobileModalAnimation, () => {
      if (modalPositionAnimation === animation) {
        modalPositionAnimation = null;
      }
      updateFooterTransform();
    });
    modalPositionAnimation = animation;
  };

  const mobileModalAnimation: KeyframeAnimationOptions = {
    duration: 200,
    fill: "forwards",
    easing: "cubic-bezier(0.05, 0.7, 0.1, 1.0)",
  };

  const desktopModalAnimation: KeyframeAnimationOptions = {
    duration: 180,
    fill: "forwards",
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  };

  let modalY = 0;
  let startY = 0;
  let baseY = 0;

  let lastTouchY = 0;
  let lastTouchTime = 0;
  let velocityY = 0;
  let startedAtInitialPosition = false;
  let lastMobileWidth = isMobileWidth();
  let hasUserAdjustedPosition = false;
  let lastObservedModalHeight = 0;

  let inertiaAnimation: Animation | null = null;
  let inertiaFooterAnimation: Animation | null = null;
  let modalPositionAnimation: Animation | null = null;
  let destroyed = false;
  let initialPositionRaf: number | null = null;

  const cancelInertia = () => {
    if (!inertiaAnimation) {
      inertiaFooterAnimation?.cancel();
      inertiaFooterAnimation = null;
      return;
    }

    const transform = getComputedStyle(modal).transform;
    const currentY =
      transform === "none" ? modalY : new DOMMatrixReadOnly(transform).m42;

    inertiaAnimation.cancel();
    inertiaAnimation = null;
    inertiaFooterAnimation?.cancel();
    inertiaFooterAnimation = null;
    setModalY(currentY);
  };

  const stackEntry: ModalStackEntry = {
    destroy: () => {},
    historyId: id,
    historyPath: location.pathname + location.search,
  };
  pushModal(stackEntry);
  router.createMatchListener(
    "/*",
    () => {
      if (isSyncingModalHistory) return;

      const currentModalIndex = modalStack.indexOf(stackEntry);
      const targetModalIndex = modalStack.findIndex(
        (entry) => entry.historyId === location.hash,
      );
      if (targetModalIndex >= currentModalIndex) return;
      abortController.abort();
    },
    { signal, always: true },
  );

  let touchStarted = false;
  window.addEventListener(
    "touchstart",
    (event) => {
      touchStarted = true;
      if (disableGestures) return;

      if (!isMobileWidth() || !isTopModal(stackEntry)) return;
      cancelInertia();

      const touch = event.touches[0];
      if (!touch) return;
      startY = touch.clientY;
      baseY = modalY;

      const currentInitialY =
        startsFullHeight && !hasUserAdjustedPosition ? getMinY() : initialY();
      startedAtInitialPosition = Math.abs(modalY - currentInitialY) < 2;

      lastTouchY = touch.clientY;
      lastTouchTime = performance.now();
      velocityY = 0;
    },
    { signal, passive: true },
  );

  window.addEventListener(
    "touchmove",
    (event) => {
      if (disableGestures) return;

      if (!isMobileWidth() || !isTopModal(stackEntry)) return;
      const touch = event.touches[0];
      if (!touch) return;
      const currentTime = performance.now();
      const deltaY = touch.clientY - startY;
      let targetY = baseY + deltaY;

      const modalHeight = modal.offsetHeight;
      const windowHeight = window.innerHeight;
      const minY = windowHeight - modalHeight;

      if (targetY < minY) targetY = minY;
      if (targetY > windowHeight) targetY = windowHeight;

      if (targetY !== modalY) hasUserAdjustedPosition = true;

      const timeDelta = currentTime - lastTouchTime;
      if (timeDelta > 0) {
        velocityY = (touch.clientY - lastTouchY) / timeDelta;
      }

      lastTouchY = touch.clientY;
      lastTouchTime = currentTime;

      setModalY(targetY);
    },
    { signal, passive: true },
  );

  window.addEventListener(
    "touchend",
    () => {
      if (!touchStarted) return;
      touchStarted = false;
      if (disableGestures) return;

      if (!isMobileWidth() || !isTopModal(stackEntry)) return;
      const windowHeight = window.innerHeight;
      const modalHeight = modal.offsetHeight;
      const minY = windowHeight - modalHeight;
      const currentInitialY = initialY();

      const velocityThreshold = 0.02;
      const closeVelocityThreshold = 0.7;
      const deceleration = 0.0035;

      const animateToPosition = (targetY: number) => {
        const startFooterOffset = getFooterTranslateY(modalY);
        const targetFooterOffset = getFooterTranslateY(targetY);
        modalY = targetY;

        animateModalToY(modalY, mobileModalAnimation, () => {
          updateFooterTransform();
        });
        animateFooter(
          startFooterOffset,
          targetFooterOffset,
          mobileModalAnimation,
        );
      };

      const releaseAtBottom = modalY >= windowHeight - 1;
      if (releaseAtBottom && !disableGestureClose) {
        destroy();
        return;
      }

      if (
        startedAtInitialPosition &&
        velocityY > closeVelocityThreshold &&
        !disableGestureClose
      ) {
        destroy();
        return;
      }

      if (Math.abs(velocityY) < velocityThreshold) {
        if (startsFullHeight && startedAtInitialPosition) {
          const targetY =
            modalY - minY <= currentInitialY - modalY ? minY : currentInitialY;
          animateToPosition(targetY);
        } else if (modalY > currentInitialY) {
          animateToPosition(currentInitialY);
        }
        return;
      }

      if (modalY > currentInitialY) {
        animateToPosition(currentInitialY);
        return;
      }

      const direction = Math.sign(velocityY);
      const boundaryY = direction > 0 ? currentInitialY : minY;
      const speed = Math.abs(velocityY);
      const stoppingDistance = (speed * speed) / (2 * deceleration);
      const distance = Math.min(stoppingDistance, Math.abs(boundaryY - modalY));

      if (distance === 0) return;

      const duration =
        distance < stoppingDistance
          ? (speed - Math.sqrt(speed * speed - 2 * deceleration * distance)) /
            deceleration
          : speed / deceleration;
      const targetY = modalY + direction * distance;
      const inertiaOptions: KeyframeAnimationOptions = {
        duration,
        fill: "forwards",
        easing: "cubic-bezier(0.3333, 0.6667, 0.6667, 1)",
      };

      const animation = modal.animate(
        [
          { transform: `translateY(${modalY}px)` },
          { transform: `translateY(${targetY}px)` },
        ],
        inertiaOptions,
      );
      inertiaAnimation = animation;

      const startFooterOffset = getFooterTranslateY(modalY);
      const targetFooterOffset = getFooterTranslateY(targetY);
      inertiaFooterAnimation = animateFooter(
        startFooterOffset,
        targetFooterOffset,
        inertiaOptions,
      );

      animation.onfinish = () => {
        if (inertiaAnimation !== animation) return;
        inertiaAnimation = null;
        setModalY(targetY);
        animation.cancel();
      };
    },
    { signal, passive: true },
  );

  const initialY = () => {
    if (alwaysOpenFully) return getMinY();

    const targetVisibility = 50;

    const modalHeight = getModalHeight();
    const windowHeight = getWindowHeight();
    const percentTakingScreen = (modalHeight / windowHeight) * 100;

    if (percentTakingScreen < targetVisibility) {
      return getMinY();
    } else {
      return windowHeight / 2;
    }
  };

  let lastWindowHeight = window.innerHeight;
  const initialPosition = () => {
    const windowHeight = window.innerHeight;
    lastWindowHeight = windowHeight;

    if (isMobileWidth()) {
      modalY = windowHeight;
      modal.style.transform = `translateY(${modalY}px)`;

      modalY = startsFullHeight ? getMinY() : initialY();
      const startFooterOffset = getFooterTranslateY(windowHeight);
      const targetFooterOffset = getFooterTranslateY(modalY);
      updateFooterTransform();

      modalPositionAnimation = animateModalToY(
        modalY,
        mobileModalAnimation,
        () => {
          modalPositionAnimation = null;
          updateFooterTransform();
        },
      );
      animateFooter(
        startFooterOffset,
        targetFooterOffset,
        mobileModalAnimation,
      );
      return;
    }

    modalY = 0;

    if (modal.classList.contains(style.hasPos!)) {
      modal.style.opacity = "0";
      const anim = modal.animate(
        [
          { transform: "translateY(20px)", opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        desktopModalAnimation,
      );
      anim.onfinish = () => {
        modal.style.opacity = "";
        modal.style.transform = "";
        anim.cancel();
        requestAnimationFrame(() => {
          clampPosition();
        });
      };
      return;
    }

    modal.style.transform = "translateY(-20px)";
    modal.style.opacity = "0";
    const anim = modal.animate(
      [
        { transform: "translateY(20px)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      desktopModalAnimation,
    );
    anim.onfinish = () => {
      anim.commitStyles();
      anim.cancel();
    };
  };
  initialPositionRaf = requestAnimationFrame(() => {
    initialPositionRaf = null;
    if (!destroyed) initialPosition();
  });

  let wheelTimeout: number | null = null;

  const handleScroll = (event: WheelEvent) => {
    if (disableGestures) return;
    if (!isMobileWidth() || !isTopModal(stackEntry)) return;
    cancelInertia();

    const previousY = modalY;
    modalY = modalY - event.deltaY;

    const modalHeight = modal.offsetHeight;
    const windowHeight = window.innerHeight;
    const minY = windowHeight - modalHeight;

    if (modalY < minY) modalY = minY;
    if (modalY > windowHeight) modalY = windowHeight;

    if (modalY !== previousY) hasUserAdjustedPosition = true;

    setModalY(modalY);

    if (wheelTimeout) {
      clearTimeout(wheelTimeout);
    }

    wheelTimeout = window.setTimeout(() => {
      const currentVisibleHeight = windowHeight - modalY;

      const currentInitialY = initialY();
      const draggedDistance = modalY - currentInitialY;

      if (currentVisibleHeight <= 0) {
        destroy();
      } else if (draggedDistance > 0) {
        const startFooterOffset = getFooterTranslateY(modalY);
        modalY = currentInitialY;
        const targetFooterOffset = getFooterTranslateY(modalY);
        animateModalToY(modalY, mobileModalAnimation, () => {
          updateFooterTransform();
        });
        animateFooter(
          startFooterOffset,
          targetFooterOffset,
          mobileModalAnimation,
        );
      }
    }, 200);
  };

  const clampPosition = () => {
    if (!modal.classList.contains(style.hasPos!)) return;
    const rect = modal.getBoundingClientRect();
    const overflowLeft = Math.min(0, rect.left);
    const overflowRight = Math.max(0, rect.right - window.innerWidth);
    const overflowBottom = Math.max(0, rect.bottom - window.innerHeight);
    const overflowTop = Math.min(0, rect.top);

    const currentX = parseFloat(modal.style.getPropertyValue("--x")) || 0;
    const currentY = parseFloat(modal.style.getPropertyValue("--y")) || 0;
    const anchorYStr = modal.style.getPropertyValue("--anchor-y").trim();
    const anchorYPercent = anchorYStr ? parseFloat(anchorYStr) / 100 : 0;
    const anchorYPixels = anchorYPercent * rect.height;

    let adjustedY = currentY;

    if (overflowBottom > 0) {
      adjustedY = window.innerHeight - rect.height - anchorYPixels;
    } else if (overflowTop < 0) {
      adjustedY = -anchorYPixels;
    }

    modal.style.setProperty(
      "--x",
      `${currentX - overflowLeft - overflowRight}px`,
    );
    modal.style.setProperty("--y", `${adjustedY}px`);
  };
  const handleResize = (size?: { height: number; width: number }) => {
    const modalHeightChanged =
      size !== undefined && size.height !== lastObservedModalHeight;
    if (size) lastObservedModalHeight = size.height;

    clampPosition();

    const currentMobile = isMobileWidth();
    if (lastMobileWidth !== currentMobile) {
      lastMobileWidth = currentMobile;
      updateFooterPosition();
      if (!lastMobileWidth) {
        modalPositionAnimation?.cancel();
        modalPositionAnimation = null;
        modal.getAnimations().forEach((a) => a.cancel());
        modal.style.transform = "";
        modal.style.opacity = "";
        if (footerElement) {
          footerElement.getAnimations().forEach((a) => a.cancel());
          footerElement.style.transform = "";
        }
        modalY = 0;
      } else {
        initialPosition();
      }
    }
    if (!currentMobile) return;
    const windowHeight = window.innerHeight;

    if (alwaysOpenFully) {
      const targetY = getMinY();
      if (modalPositionAnimation) {
        animateModalPositionToY(targetY);
      } else {
        modalY = targetY;
        setModalY(modalY);
      }
      lastWindowHeight = windowHeight;
      return;
    }

    if (modalHeightChanged && !hasUserAdjustedPosition) {
      const targetY = startsFullHeight ? getMinY() : initialY();
      animateModalPositionToY(targetY);
      lastWindowHeight = windowHeight;
      return;
    }

    const distanceFromBottom = lastWindowHeight - modalY;

    modalY = windowHeight - distanceFromBottom;

    const modalHeight = modal.offsetHeight;
    const minY = windowHeight - modalHeight;
    if (modalY < minY) modalY = minY;
    if (modalY > windowHeight) modalY = windowHeight;

    setModalY(modalY);

    lastWindowHeight = windowHeight;
  };
  createResizeObserver(modal, handleResize, { signal, defer: true });

  window.addEventListener("resize", () => handleResize(), {
    signal: abortController.signal,
    passive: true,
    capture: false,
  });

  window.addEventListener("wheel", handleScroll, {
    signal: abortController.signal,
    passive: false,
    capture: false,
  });

  let downX = 0;
  let downY = 0;
  backdrop.addEventListener(
    "mousedown",
    (e) => {
      downX = e.clientX;
      downY = e.clientY;
    },
    { signal },
  );

  backdrop.addEventListener(
    "click",
    (e) => {
      const ignoreBgClick = (e.target as HTMLElement).querySelector(
        '[data-ignore-bg-click="true"]',
      );

      if (!ignoreBgClick && e.currentTarget === e.target) {
        const movedX = Math.abs(e.clientX - downX);
        const movedY = Math.abs(e.clientY - downY);
        if (movedX > 10 || movedY > 10) return;
        destroy();
      }
      const isCloseButton = closestFromEvent(e, `.${style.closeButton}`);
      if (isCloseButton) {
        destroy();
        return;
      }
    },
    { signal },
  );

  updateFooterPosition();
  portalElement().appendChild(backdrop);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;

    const wasTopModal = isTopModal(stackEntry);
    const isCurrentHistoryEntry = location.hash === id;
    if (wasTopModal && isCurrentHistoryEntry && isClosingSyntheticParent) {
      const parentHistoryId = modalStack.at(-2)?.historyId;
      const nextHistoryUrl =
        location.pathname + location.search + (parentHistoryId ?? "");
      goForwardAndSyncRoute(nextHistoryUrl, !!parentHistoryId);
    } else if (wasTopModal && isCurrentHistoryEntry) {
      pendingModalHistoryBacks.add(id);
      queueMicrotask(() => {
        if (!pendingModalHistoryBacks.delete(id)) return;
        if (location.hash !== id) return;
        const parentHistoryId = modalStack.at(-1)?.historyId;
        const nextHistoryUrl =
          location.pathname + location.search + (parentHistoryId ?? "");
        router.navigate(nextHistoryUrl, { replace: true });
        if (parentHistoryId) {
          queueMicrotask(() => {
            syntheticParentHistoryUrl = nextHistoryUrl;
          });
        }
      });
    }

    if (initialPositionRaf !== null) {
      cancelAnimationFrame(initialPositionRaf);
      initialPositionRaf = null;
    }
    if (wheelTimeout) {
      clearTimeout(wheelTimeout);
      wheelTimeout = null;
    }
    cancelInertia();
    restoreFooter();
    popModal(stackEntry);
    if (
      wasTopModal &&
      !isCurrentHistoryEntry &&
      location.pathname + location.search === stackEntry.historyPath
    ) {
      const parentHistoryId = modalStack.at(-1)?.historyId;
      const nextHistoryUrl =
        location.pathname + location.search + (parentHistoryId ?? "");
      if (parentHistoryId) {
        goForwardAndSyncRoute(nextHistoryUrl, true);
      } else {
        goForwardAndSyncRoute(stackEntry.historyPath);
      }
    }

    const backdropAnim = backdrop.animate(
      { background: "rgba(0, 0, 0, 0)" },
      {
        duration: 200,
        fill: "forwards",
      },
    );

    const mobileExit = isMobileWidth();
    const exitOptions = mobileExit
      ? mobileModalAnimation
      : desktopModalAnimation;
    const modalAnim = modal.animate(
      mobileExit
        ? { transform: `translateY(${window.innerHeight}px)` }
        : { transform: `translateY(50px)`, opacity: 0 },
      exitOptions,
    );

    const startFooterOffset = footerElement ? getFooterTranslateY(modalY) : 0;
    const targetFooterOffset = Math.max(
      0,
      startFooterOffset + window.innerHeight - modalY,
    );
    let footerAnim: Animation | null = null;
    if (mobileExit) {
      footerAnim = animateFooter(
        startFooterOffset,
        targetFooterOffset,
        mobileModalAnimation,
      );
    }

    const finalizeDestroy = () => {
      if (modalAnim.onfinish === null && modalAnim.oncancel === null) return;
      modalAnim.onfinish = null;
      modalAnim.oncancel = null;
      modalAnim.cancel();
      backdropAnim.cancel();
      footerAnim?.cancel();
      abortController.abort();
      backdrop.replaceChildren();
      backdrop.remove();
    };
    modalAnim.onfinish = finalizeDestroy;
    modalAnim.oncancel = finalizeDestroy;
  };

  stackEntry.destroy = destroy;

  abortController.signal.addEventListener("abort", () => destroy(), {
    once: true,
  });

  return { destroy };
};

export const alert = (opts: {
  title?: string;
  icon?: string;
  alert?: boolean;
  message: any;
  closeOnPathChange?: boolean;
}) => {
  const ac = new AbortController();
  createModal(() => {
    const el = (
      <Modal.Root ignoreBgClick>
        <Modal.Header
          alert={opts.alert === undefined ? true : opts.alert}
          label={opts.title || "Alert"}
          icon={opts.icon}
        />
        <Modal.Body>
          <div>{opts.message}</div>
        </Modal.Body>
        <Modal.Footer>
          <Button
            alert={opts.alert === undefined ? true : opts.alert}
            label={t`Understood`}
            data-action="close"
          />
        </Modal.Footer>
      </Modal.Root>
    ) as HTMLDivElement;

    el.addEventListener(
      "click",
      (e) => {
        const action = closestFromEvent(e, "[data-action]");
        if (action?.dataset.action === "close") {
          ac.abort();
        }
      },
      { signal: ac.signal },
    );

    if (opts.closeOnPathChange) {
      router.createMatchListener(
        "/*",
        () => {
          ac.abort();
        },
        { always: true, defer: true, signal: ac.signal },
      );
    }

    return el;
  }, ac);
};
