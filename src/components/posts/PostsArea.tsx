import { ph, t } from "@lingui/core/macro";
import { Trans } from "@trans";

import { MAX_IMAGE_UPLOAD_SIZE } from "../../config";
import {
  createPost,
  getDiscoverPosts,
  getFeedPosts,
  getPostReplies,
  getUserLikedPosts,
  getUserPosts,
  type DiscoverSort,
} from "../../services/PostService";
import { accountStore } from "../../store/accountStore";
import type { AttachmentProperty } from "../../store/channelStore";
import type { User } from "../../store/userStore";
import type { RawPost } from "../../Types";
import { Collection } from "../../utils/Collection";
import { closestFromEvent } from "../../utils/dom";
import { storeEmitter } from "../../utils/EventEmitter";
import { fileToDimensions } from "../../utils/file";
import { createIntersectionObserver } from "../../utils/observer";
import { createFileInput } from "../FileInput";
import {
  createImageEmbedResizer,
  ImageEmbed,
} from "../message-pane/imageEmbed";
import { formatMessage } from "../message-pane/utils";
import { Button } from "../ui/button";
import {
  createTextareaHeightHandler,
  handleFormatBar,
  handleInputUserSuggestions,
  Input,
} from "../ui/input";
import { alert, createModal, Modal } from "../ui/modal";
import { PostSkeleton } from "../ui/skeleton";
import {
  createPostHandler,
  PostItem,
  updatePostItemNextPost,
} from "./PostItem";

import style from "./PostsArea.module.css";

type PostsAreaProps = {
  hideNewDayMarker?: boolean;
  signal: AbortSignal;
} & (
  | {
      type: "profile";
      userId: string;
      withReplies?: boolean;
      pinnedPosts?: RawPost[];
    }
  | {
      type: "user_liked_posts";
      userId: string;
    }
  | {
      type: "replies";
      postId: string;
    }
  | {
      type: "feed"; // now called "following"
    }
  | {
      type: "discover"; // now called "Feed"
      sort: DiscoverSort;
    }
  | {
      type: "post_replies";
      postId: string;
    }
  | {
      type: "user_liked_posts";
      userId: string;
    }
);

export const PostsArea = (props: PostsAreaProps) => {
  let pinnedPosts = props.type === "profile" ? (props.pinnedPosts ?? []) : [];
  const pinnedPostIds = new Set(pinnedPosts.map((post) => post.id));

  let posts: RawPost[] | null = null;
  let renderedPosts: RawPost[] = [];

  let postsEl = (<div class={style.posts}></div>) as HTMLDivElement;

  let loading = false;
  let offsetId = undefined;
  let lastPostEl: HTMLDivElement | undefined;

  const hideNewDayMarker =
    props.hideNewDayMarker || (props.type === "discover" && props.sort !== "");

  createPostHandler({
    signal: props.signal,
    container: postsEl,
  });

  const skeletonsContainer = (
    <div>
      {Array.from({ length: 10 }, () => (
        <PostSkeleton />
      ))}
    </div>
  ) as HTMLDivElement;

  const setSkeletonVisibility = (visible: boolean) => {
    skeletonsContainer.style.display = visible ? "block" : "none";
  };

  const isOnSelfProfile = () =>
    props.type === "profile" && props.userId === accountStore.currentUser?.id;

  const showInputArea = () =>
    isOnSelfProfile() || ["replies", "feed"].includes(props.type);

  const handlePostCreate = async (event: PostCreateEvent) => {
    const content = event.content.trim();
    if (!content && !event.file) return;
    const newPost: RawPost = {
      content,

      id: Math.random().toString(),
      _count: { comments: 0, likedBy: 0, reposts: 0 },
      createdAt: Date.now(),
      ...(event.pollOptions?.length
        ? {
            poll: {
              _count: { votedUsers: 0 },
              id: "0",
              choices:
                event.pollOptions?.map((option, index) => ({
                  id: index.toString(),
                  content: option,
                  _count: { votedUsers: 0 },
                })) || [],
              votedUsers: [],
            },
          }
        : {}),
      createdBy: accountStore.currentUser!,
      deleted: false,
      block: false,
      likedBy: [],
      mentions: [],
      reposts: [],
      views: 0,
      local: {
        status: "creating",
        attachmentProperty: event.file,
      },
    };
    posts = [newPost, ...(posts || [])];
    rerender();

    const [createdPost, err] = await createPost({
      id: newPost.id,
      attachment: event.file?.file,
      content,
      replyToPostId: props.type === "replies" ? props.postId : undefined,
      ...(event.pollOptions?.length
        ? { poll: { choices: event.pollOptions } }
        : {}),
    });
    if (props.signal.aborted) return;
    if (err) {
      alert({ message: err.message });
      newPost.local!.status = "failed";
      rerender();
      return;
    }
    posts = posts.filter((post) => post.id !== newPost.id);
    posts = [createdPost!, ...(posts || [])];
    rerender();
  };

  const postInputArea = (
    <PostInputArea onPostCreate={handlePostCreate} signal={props.signal} />
  ) as HTMLDivElement;
  let containerEl = (
    <div class={[style.container, "postArea"]}>
      {postInputArea}
      {postsEl}
    </div>
  ) as HTMLDivElement;

  createIntersectionObserver(
    skeletonsContainer,
    null,
    async () => {
      if (loading) return;

      offsetId = posts?.[posts.length - 1]?.id;
      await fetchPosts(offsetId);
      appendPosts();
    },
    { signal: props.signal },
  );

  const fetchPosts = async (afterId?: string) => {
    if (loading) return;
    loading = true;
    let fetchedPosts: RawPost[] | null = null;

    if (props.type === "user_liked_posts") {
      const [newPosts] = await getUserLikedPosts({ userId: props.userId });
      fetchedPosts = newPosts?.reverse() || null;
    }
    if (props.type === "profile") {
      const [newPosts] = await getUserPosts({
        userId: props.userId,
        withReplies: props.withReplies,
        afterId,
      });
      fetchedPosts = newPosts?.reverse() || null;
    }
    if (props.type === "replies") {
      const [newPosts] = await getPostReplies(props.postId, { afterId });
      fetchedPosts = newPosts?.reverse() || null;
    }
    if (props.type === "discover") {
      const [newPosts] = await getDiscoverPosts({ sort: props.sort, afterId });
      fetchedPosts = newPosts?.reverse() || null;
    }

    if (props.type === "feed") {
      const [newPosts] = await getFeedPosts({ afterId });
      fetchedPosts = newPosts;
    }

    if (afterId && fetchedPosts) {
      posts = [...(posts || []), ...fetchedPosts];
    }
    if (!afterId && fetchedPosts) {
      posts = fetchedPosts;
    }

    let showSkeleton = true;

    if (!fetchedPosts?.length) {
      showSkeleton = true;
    }
    if (fetchedPosts && fetchedPosts?.length < 30) {
      showSkeleton = false;
    }
    if (props.type === "user_liked_posts") {
      showSkeleton = false;
    }
    setSkeletonVisibility(showSkeleton);

    requestAnimationFrame(() => {
      loading = false;
    });
  };

  const fetchAndRender = async () => {
    await fetchPosts();

    rerender();
  };

  storeEmitter.on(
    "ws:authStateUpdate",
    (e) => {
      if (e) {
        rerender();
      }
    },
    props.signal,
  );

  storeEmitter.on(
    "post:updated",
    (post) => {
      pinnedPosts = pinnedPosts.map((p) => (p.id === post.id ? post : p));
      if (posts) {
        posts = posts.map((p) => (p.id === post.id ? post : p));
      }
      rerender();
    },
    props.signal,
  );

  const rerender = () => {
    if (props.signal.aborted) return;

    postInputArea.style.display = showInputArea() ? "block" : "none";

    const currentPosts = [
      ...pinnedPosts,
      ...(posts || []).filter((post) => !pinnedPostIds.has(post.id)),
    ];
    const postItems = currentPosts.map((post, index) =>
      renderPost(post, index, currentPosts, pinnedPostIds.has(post.id)),
    );
    renderedPosts = currentPosts;
    lastPostEl = postItems.at(-1);
    postsEl.replaceChildren(...postItems, skeletonsContainer);
  };

  const appendPosts = () => {
    if (props.signal.aborted) return;

    const currentPosts = [
      ...pinnedPosts,
      ...(posts || []).filter((post) => !pinnedPostIds.has(post.id)),
    ];
    const renderedPostIds = new Set(renderedPosts.map((post) => post.id));
    const newPosts = currentPosts.filter(
      (post) => !renderedPostIds.has(post.id),
    );
    if (!newPosts.length) return;

    const firstNewPost = newPosts[0];
    if (lastPostEl && firstNewPost) {
      const lastRenderedPost = renderedPosts.at(-1);
      const lastPostIsPinned =
        !!lastRenderedPost && pinnedPostIds.has(lastRenderedPost.id);
      updatePostItemNextPost(
        lastPostEl,
        firstNewPost,
        hideNewDayMarker || lastPostIsPinned,
      );
    }

    const postItems = newPosts.map((post) => {
      const index = currentPosts.indexOf(post);
      return renderPost(post, index, currentPosts, pinnedPostIds.has(post.id));
    });
    renderedPosts = currentPosts;
    lastPostEl = postItems.at(-1);
    postsEl.insertBefore(<>{postItems}</>, skeletonsContainer);
  };

  const renderPost = (
    post: RawPost,
    index: number,
    currentPosts: RawPost[],
    pinned = false,
  ): HTMLDivElement =>
    (
      <PostItem
        hideNewDayMarker={hideNewDayMarker || pinned}
        post={post}
        container={postsEl}
        prevPost={currentPosts[index - 1]}
        nextPost={currentPosts[index + 1]}
        pinned={pinned}
      />
    ) as HTMLDivElement;

  rerender();

  fetchAndRender();

  props.signal.addEventListener(
    "abort",
    () => {
      postsEl.replaceChildren();
      containerEl.replaceChildren();
      postsEl.remove();
      containerEl.remove();
      lastPostEl = undefined;
      posts = null;
      renderedPosts = [];
      (postsEl as any) = null;
      (containerEl as any) = null;
    },
    { once: true },
  );

  return containerEl;
};

let respectfulPopupShown = false;

interface PostCreateEvent {
  content: string;
  file?: AttachmentProperty;
  pollOptions?: string[];
}

let inputContent = "";
let inputFile: undefined | File;
let pollOptions: string[] = [];
export const mentionCache = new Collection<string, User>();
const MENTION_CACHE_LIMIT = 30;
const setMentionCache = (user: User) => {
  if (mentionCache.size >= MENTION_CACHE_LIMIT) {
    const firstKey = mentionCache.keys().next().value;
    if (firstKey) mentionCache.delete(firstKey);
  }
  mentionCache.set(user.id, user);
};

const PostInputArea = (props: {
  signal: AbortSignal;
  onPostCreate: (e: PostCreateEvent) => void;
}) => {
  const attachmentContainer = (<div></div>) as HTMLDivElement;

  const getPollOptions = () =>
    pollOptions.filter((option) => option.trim() !== "");

  const pollContainer = (
    <div class={style.pollContainer}></div>
  ) as HTMLDivElement;
  let showPoll = !!getPollOptions().length;

  const PollItem = (props: { index: number; option: string }) => {
    return (
      <div class={style.pollOption} key={props.index}>
        <Input
          class={style.pollInput}
          placeholder={t`Option ${ph({ count: props.index + 1 })}`}
          data-index={props.index}
          value={props.option}
        />
      </div>
    );
  };

  const addPollOption = () => {
    if (pollOptions.length === 6) return;
    if (pollOptions[pollOptions.length - 1]?.trim() !== "") {
      pollOptions.push("");
      pollContainer.appendChild(
        <PollItem index={pollOptions.length - 1} option="" />,
      );
    }
  };

  const rerenderPoll = () => {
    if (!showPoll) {
      pollOptions = [];
      pollContainer.replaceChildren();
      return;
    }
    if (pollOptions.length === 0) {
      pollOptions = [""];
    }
    pollContainer.replaceChildren(
      ...pollOptions.map((option, index) => (
        <PollItem index={index} option={option} />
      )),
    );
    addPollOption();
  };
  rerenderPoll();

  const footer = (
    <div class={style.footerOuterContainer}>
      {attachmentContainer}
      {pollContainer}
      <div class={style.footerContainer}>
        <Button
          class={style.hidden}
          icon="close"
          hoverBorder
          alert
          data-action="attach_remove"
        />
        <Button icon="attach_file" hoverBorder data-action="attach" />
        <Button icon="insert_chart" hoverBorder data-action="toggle_poll" />
        <div class={style.spacer}></div>
        <Button
          icon="send"
          hoverBorder
          class={style.sendButton}
          data-action="send"
        />
      </div>
    </div>
  ) as HTMLDivElement;

  footer.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement;
    const parent = target.parentElement?.parentElement?.parentElement;
    const index = parseInt(parent?.dataset.index!);
    pollOptions[index] = target.value;
    if (index >= 0) {
      addPollOption();
    }
  });
  const handleFileInput = async (file?: File) => {
    if (!file) return;

    const dimResults = await fileToDimensions(file);
    attachmentContainer.replaceChildren(
      <div class={style.uploadImagePreviewContainer}>
        <ImageEmbed
          container={el}
          horizPadding={10}
          class={style.uploadImagePreview}
          customHeight={1120}
          raw={{
            width: dimResults.width,
            height: dimResults.height,
            src: dimResults.image.src,
          }}
        />
      </div>,
    );

    footer
      .querySelector(`[data-action="attach_remove"]`)
      ?.classList.remove(style.hidden!);

    inputFile = file;
  };

  handleFileInput(inputFile);

  const fileInput = createFileInput({
    signal: props.signal,
    onChange: (files) => {
      if (!files?.[0]) return;
      inputFile = files[0];
      handleFileInput(inputFile);
    },
    imageOnly: true,
    maxSize: MAX_IMAGE_UPLOAD_SIZE,
  });

  const removeAttachment = () => {
    inputFile = undefined;

    attachmentContainer.replaceChildren();
    footer
      .querySelector(`[data-action="attach_remove"]`)
      ?.classList.add(style.hidden!);
  };

  footer.addEventListener(
    "click",
    (event) => {
      if (closestFromEvent(event, `[data-action="attach"]`)) {
        fileInput.trigger();
      }
      if (closestFromEvent(event, `[data-action="toggle_poll"]`)) {
        showPoll = !showPoll;
        rerenderPoll();
      }
      if (closestFromEvent(event, `[data-action="attach_remove"]`)) {
        removeAttachment();
      }
    },
    { signal: props.signal },
  );

  const el = (
    <div class={style.inputAreaContainer} style={{ display: "none" }}>
      <Input
        showFormatBar
        showFormatBarGif
        value={inputContent}
        showFormatBarEmoji
        type="textarea"
        placeholder={t`Create a post...`}
        footer={footer}
      />
    </div>
  ) as HTMLDivElement;

  const imageEmbedResizer = createImageEmbedResizer(el);

  handleInputUserSuggestions({
    signal: props.signal,
    inputContainer: el,
    mode: "insert",
    onSelect(user) {
      setMentionCache(user as User);
    },
  });

  const textareaEl = el.querySelector("textarea") as HTMLTextAreaElement;

  textareaEl.addEventListener(
    "click",
    (event) => {
      if (!respectfulPopupShown) {
        event.stopImmediatePropagation();
        event.stopPropagation();
        event.preventDefault();
        textareaEl.blur();
        createRespectfulModal({
          accepted() {
            textareaEl.focus();
          },
        });
        respectfulPopupShown = true;
      }
    },
    { signal: props.signal },
  );

  textareaEl.addEventListener(
    "input",
    () => {
      inputContent = textareaEl.value;
    },
    { signal: props.signal },
  );

  el.addEventListener(
    "click",
    async (event) => {
      if (closestFromEvent(event, `[data-action="send"]`)) {
        const dimResults = inputFile
          ? await fileToDimensions(inputFile)
          : undefined;
        const pollOptions = getPollOptions();
        const formattedContent = formatMessage({
          content: inputContent,
          postMentions: mentionCache.array(),
        });
        props.onPostCreate({
          content: formattedContent,
          ...(pollOptions.length ? { pollOptions } : {}),
          ...(dimResults
            ? {
                file: {
                  file: inputFile!,
                  image: {
                    height: dimResults.height,
                    width: dimResults.width,
                    src: dimResults.image.src,
                  },
                },
              }
            : {}),
        });

        removeAttachment();
        inputContent = "";
        textareaEl.value = "";
      }
    },
    { signal: props.signal },
  );

  handleFormatBar({
    signal: props.signal,
    inputContainer: el,
    onTextUpdate(text) {
      inputContent = text;
      textareaEl.value = text;
    },
  });

  createTextareaHeightHandler({
    textarea: textareaEl,
    signal: props.signal,
  });

  props.signal.addEventListener(
    "abort",
    () => {
      imageEmbedResizer.destroy();
    },
    { once: true },
  );

  return el;
};

const createRespectfulModal = (opts: { accepted: () => void }) => {
  const ac = new AbortController();
  const { signal } = ac;

  const modalEl = (
    <Modal.Root disableGestures ignoreBgClick>
      <Modal.Header warn label={t`Respectful Posting`} icon="diversity_1" />
      <Modal.Body maxWidth="400px" class={style.respectfulModal}>
        <div>
          <Trans>
            Please be <strong>respectful</strong> when creating posts.
          </Trans>
        </div>
        <div>
          <Trans>
            <strong>Self-harm</strong> content is not allowed.
          </Trans>
        </div>

        <div class={style.warningText}>
          <Trans>
            Violating these rules may result in content removal or account
            suspension.
          </Trans>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button
          warn
          primary
          data-action="close"
          icon="diversity_1"
          label={t`I Will Be Respectful`}
          onClick={() => ac.abort()}
        />
      </Modal.Footer>
    </Modal.Root>
  ) as HTMLDivElement;

  modalEl.querySelector('[data-action="close"]')?.addEventListener(
    "click",
    () => {
      opts.accepted();
      ac.abort();
    },
    { signal },
  );

  createModal(() => modalEl, ac);
};
