import { t } from "@lingui/core/macro";

export const ApplicationPermissionFlag = {
  USER_INFO: {
    name: () => t`User Info`,
    description: () => t`Access to your user information.`,
    bit: 1,
    icon: "person",
  },
  USER_EMAIL: {
    name: () => t`User Email`,
    description: () => t`Access to your email address`,
    bit: 2,
    icon: "mail",
  },
  USER_SERVERS: {
    name: () => t`User Servers"`,
    description: () => t`Get the list of servers you are in`,
    bit: 4,
    icon: "server",
  },
};
