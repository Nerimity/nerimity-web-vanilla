import { t } from "@lingui/core/macro";

import { alert } from "../components/ui/modal";

function getPreferredAudioMimeType(): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/ogg;codecs=opus",
    "audio/webm",
    "audio/ogg",
  ];

  return (
    candidates.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) || ""
  );
}

export function createMediaRecorder() {
  let mediaRecorder: MediaRecorder | undefined;
  let stream: MediaStream | undefined;
  let chunks: BlobPart[] = [];

  const stopStream = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
  };

  const record = async () => {
    if (typeof MediaRecorder === "undefined") {
      alert({ message: t`MediaRecorder is not supported in this browser.` });
      return;
    }

    const preferredMimeType = getPreferredAudioMimeType();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (error instanceof Error && error.name === "NotAllowedError") {
        alert({ message: t`Microphone permission was denied.` });
      }
      console.error("Recording failed:", error);
      throw error;
    }

    mediaRecorder = new MediaRecorder(stream, {
      ...(preferredMimeType ? { mimeType: preferredMimeType } : {}),
      audioBitsPerSecond: 32000,
    });
    chunks = [];

    return await new Promise<Blob>((resolve, reject) => {
      mediaRecorder!.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder!.onerror = (event) => {
        chunks = [];
        alert({ message: t`Unable to record audio.` });
        reject(event.error || new Error("Unable to record audio."));
      };

      mediaRecorder!.onstop = () => {
        const blob = new Blob(chunks, {
          type: mediaRecorder?.mimeType || preferredMimeType || "audio/webm",
        });
        stopStream();
        resolve(blob);
        chunks = [];
      };

      mediaRecorder!.start();
    }).catch((error) => {
      stopStream();
      console.error("Recording failed:", error);
      throw error;
    });
  };

  const stop = () => {
    mediaRecorder?.stop();
  };

  return { record, stop };
}
