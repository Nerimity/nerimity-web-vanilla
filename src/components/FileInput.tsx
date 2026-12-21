import { ph, t } from "@lingui/core/macro";

import { alert } from "./ui/modal";

export const createFileInput = (opts: {
  signal: AbortSignal;
  onChange: (files?: File[]) => void;
  imageOnly?: boolean;
  maxSize?: number;
  multiple?: boolean;
}) => {
  let input = document.createElement("input");
  input.type = "file";
  if (opts.imageOnly) {
    input.accept = "image/gif, image/webp, image/png, image/jpeg, image/avif";
  }
  if (opts.multiple) {
    input.multiple = true;
  }

  input.addEventListener(
    "change",
    (event) => {
      const target = event.target as HTMLInputElement;
      const files = target.files;
      if (!files || files.length === 0) {
        opts.onChange(undefined);
        return;
      }

      for (let i = 0; i < files.length; i++) {
        let file = files[i];
        if (file && opts.maxSize && file?.size > opts.maxSize) {
          alert({
            message: t`Maximum file size allowed is ${ph({ size: opts.maxSize / (1024 * 1024) })} MB`,
          });
          return;
        }
      }

      opts.onChange(Array.from(files));
      target.value = "";
    },
    { signal: opts.signal },
  );
  const trigger = () => input.click();

  opts.signal.addEventListener(
    "abort",
    () => {
      input.remove();
      (input as any) = null;
    },
    { once: true },
  );

  return { trigger };
};
