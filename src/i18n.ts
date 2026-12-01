import { i18n } from "@lingui/core";

import { messages } from "./locales/en-US/messages.json";

i18n.load("en-US", messages as any);
i18n.activate("en-US");

export { i18n };
