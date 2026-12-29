import { t } from "@lingui/core/macro";

import { Notice } from "../../../components/Notice";
import { SettingsBlock } from "../../../components/SettingsBlock";
import { Checkbox } from "../../../components/ui/checkbox";
import { Dropdown } from "../../../components/ui/createDropdown";
import { Radiobox } from "../../../components/ui/radiobox";
import { getLocalItem, setLocalItem } from "../../../utils/localStorage";
import { type SettingsContext } from "./Settings";

import style from "./notificationSettingsPage.module.css";

const getStrings = () => ({
  outputDevices: t`Output Devices`,
  inputDevices: t`Input Devices`,
  echoCancellation: t`Echo Cancellation`,
  noiseSuppression: t`Noise Suppression`,
  autoGainControl: t`Auto Gain Control`,
  CFTurnServers: t`Cloudflare TURN Servers`,
  inputMode: t`Input Mode`,

  openMic: t`Open Mic`,
  voiceActivity: t`Voice Activity`,
  pushToTalk: t`Push To Talk`,
});

const callSettingsPage = (context: SettingsContext) => {
  const ac = new AbortController();
  const { signal } = ac;

  let el = (
    <div class={style.page}>
      <Notice
        type="info"
        description={t`Changes will be applied on your next calls.`}
      />
      <OutputBlock signal={signal} />
      <InputBlock signal={signal} />
      <InputModeBlock signal={signal} />
      <CFTurnServers signal={signal} />
    </div>
  ) as HTMLDivElement;
  context.content.replaceChildren(el);

  const destroy = () => {
    ac.abort();

    context.content.replaceChildren();
  };
  return { destroy };
};

interface AvailableConstraint {
  label: string;
  description?: string;
  icon: string;
  key: "echo" | "noise" | "gain";
  default: boolean;
}
type ModifiableConstraints = "echo" | "noise" | "gain";

const getSupportedConstraints = () => {
  const strings = getStrings();
  const supported = navigator.mediaDevices.getSupportedConstraints();
  const supportedList: AvailableConstraint[] = [];
  if (supported.echoCancellation)
    supportedList.push({
      label: strings.echoCancellation,
      description: t`Prevents the microphone from picking up sound from the speakers.`,
      icon: "record_voice_over",
      key: "echo",
      default: true,
    });
  if (supported.noiseSuppression)
    supportedList.push({
      label: strings.noiseSuppression,
      description: t`Filters out constant background noise (fans, hums).`,
      icon: "noise_aware",
      key: "noise",
      default: true,
    });
  if (supported.autoGainControl)
    supportedList.push({
      label: strings.autoGainControl,
      description: t`Automatically adjusts volume levels to maintain a consistent signal.`,
      icon: "settings_voice",
      key: "gain",
      default: true,
    });
  return supportedList;
};

const InputBlock = (props: { signal: AbortSignal }) => {
  const strings = getStrings();
  let defaultDeviceId: string | null | undefined = null;
  let devices: MediaDeviceInfo[] = [];

  const Block = SettingsBlock;

  const SupportedConstraints = getSupportedConstraints();

  const currentConstraints = () => getLocalItem("voiceMicConstraints")!;
  const currentInputDeviceId = () => getLocalItem("inputDeviceId");

  const devicesDropdown = Dropdown.create({
    signal: props.signal,
    placeholder: t`System Default`,
    initialSelectedId() {
      return currentInputDeviceId() || defaultDeviceId;
    },
    onChange(id) {
      setLocalItem("inputDeviceId", id);
    },
    items() {
      return devices.map((d) => (
        <Dropdown.Item id={d.deviceId}>
          <Dropdown.Label>{d.label}</Dropdown.Label>
        </Dropdown.Item>
      ));
    },
  });

  (async () => {
    const defaultStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });

    const audioTrack = defaultStream.getAudioTracks()[0];
    defaultDeviceId = audioTrack?.getSettings().deviceId;

    const allDevices = await navigator.mediaDevices.enumerateDevices();
    devices = allDevices.filter((device) => device.kind === "audioinput");
    devicesDropdown.update();
  })();

  const el = (
    <Block.Group>
      <Block.Root>
        <Block.Icon name="mic" />
        <Block.Details title={strings.inputDevices} />
        {devicesDropdown.el}
      </Block.Root>
      {SupportedConstraints.map((c) => {
        const cb = (
          <Block.Root clickable hideArrow data-options>
            <Block.Icon name={c.icon} />
            <Block.Details title={c.label} description={c.description} />
            <Checkbox.Root
              data-id={c.key}
              checked={currentConstraints()[c.key]}
            >
              <Checkbox.Box />
            </Checkbox.Root>
          </Block.Root>
        ) as HTMLDivElement;

        Checkbox.createHandler({
          signal: props.signal,
          triggerEl: cb,
          onChange(checked, el) {
            const voiceConstraints = currentConstraints();
            voiceConstraints[el.dataset.id as ModifiableConstraints] = checked;
            setLocalItem("voiceMicConstraints", voiceConstraints);
          },
        });

        return cb;
      })}
    </Block.Group>
  ) as HTMLDivElement;

  return el;
};

type InputMode = "OPEN" | "VOICE_ACTIVITY" | "PTT";

const getInputModes = () => {
  const strings = getStrings();
  return [
    { id: "OPEN", label: strings.openMic },
    { id: "VOICE_ACTIVITY", label: strings.voiceActivity },
    { id: "PTT", label: strings.pushToTalk },
  ] as const;
};

const InputModeBlock = (props: { signal: AbortSignal }) => {
  const strings = getStrings();

  const Block = SettingsBlock;

  const currentInputMode = () => getLocalItem("voiceInputMode");

  const InputModes = getInputModes();

  const radioBoxContainer = (
    <Block.Root>
      <></>
    </Block.Root>
  ) as HTMLDivElement;

  const rerender = () => {
    radioBoxContainer.replaceChildren(
      <>
        {InputModes.map((m) => (
          <Radiobox.Group id="modes">
            <Radiobox.Root data-id={m.id} checked={currentInputMode() === m.id}>
              <Radiobox.Box />
              <Radiobox.Label>{m.label}</Radiobox.Label>
            </Radiobox.Root>
          </Radiobox.Group>
        ))}
      </>,
    );
  };
  rerender();

  const el = (
    <Block.Group>
      <Block.Root>
        <Block.Icon name="mic_gear" />
        <Block.Details title={strings.inputMode} />
      </Block.Root>
      {radioBoxContainer}
    </Block.Group>
  ) as HTMLDivElement;

  Radiobox.createHandler({
    signal: props.signal,
    el: el,

    onChange(event) {
      const id = event.el.dataset.id as InputMode;
      setLocalItem("voiceInputMode", id);
      rerender();
    },
  });

  return el;
};

const OutputBlock = (props: { signal: AbortSignal }) => {
  const strings = getStrings();
  let defaultDeviceId: string | null | undefined = null;
  let devices: MediaDeviceInfo[] = [];

  const Block = SettingsBlock;

  const currentOutputDeviceId = () => getLocalItem("outputDeviceId");

  const devicesDropdown = Dropdown.create({
    signal: props.signal,
    placeholder: t`System Default`,
    initialSelectedId() {
      return currentOutputDeviceId() || defaultDeviceId;
    },
    onChange(id) {
      setLocalItem("outputDeviceId", id);
    },
    items() {
      return devices.map((d) => (
        <Dropdown.Item id={d.deviceId}>
          <Dropdown.Label>{d.label}</Dropdown.Label>
        </Dropdown.Item>
      ));
    },
  });

  const getDefaultDeviceId = () => {
    const defaultDevice = devices.find((d) => d.deviceId === "default");
    if (defaultDevice) {
      return defaultDevice.deviceId;
    }
    return devices[0]?.deviceId;
  };

  (async () => {
    await navigator.mediaDevices
      .getUserMedia({ audio: true, video: false })
      .then((s) => s.getAudioTracks()[0]?.stop());

    const allDevices = await navigator.mediaDevices.enumerateDevices();
    devices = allDevices.filter((device) => device.kind === "audiooutput");
    defaultDeviceId = getDefaultDeviceId();
    devicesDropdown.update();
  })();

  const el = (
    <Block.Group>
      <Block.Root>
        <Block.Icon name="speaker" />
        <Block.Details title={strings.outputDevices} />
        {devicesDropdown.el}
      </Block.Root>
    </Block.Group>
  ) as HTMLDivElement;

  return el;
};

const CFTurnServers = (props: { signal: AbortSignal }) => {
  const strings = getStrings();

  const useTurnServers = getLocalItem("voiceUseTurnServers");

  const el = (
    <SettingsBlock.Root hideArrow clickable>
      <SettingsBlock.Icon name="cloud" />
      <SettingsBlock.Details
        title={strings.CFTurnServers}
        description={t`Use TURN servers for better connectivity`}
      />
      <Checkbox.Root checked={!!useTurnServers}>
        <Checkbox.Box />
      </Checkbox.Root>
    </SettingsBlock.Root>
  ) as HTMLDivElement;
  Checkbox.createHandler({
    signal: props.signal,
    triggerEl: el,
    onChange(checked) {
      setLocalItem("voiceUseTurnServers", checked);
    },
  });

  return el;
};

export { getStrings, callSettingsPage as create };
