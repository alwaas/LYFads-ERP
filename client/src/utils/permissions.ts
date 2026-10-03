import { ROLES } from "../constants/roles";

export const permissions = {
  projects: {
    view: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.EMPLOYEE,
    ],
    create: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
    ],
    edit: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
    ],
    delete: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
  },

  employees: {
    view: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
    ],
    create: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
    edit: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
    delete: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
  },

  tasks: {
    view: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.EMPLOYEE,
    ],
    create: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
    ],
    edit: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
    ],
    delete: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
  },

  leaves: {
    view: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.EMPLOYEE,
    ],
    create: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.EMPLOYEE,
    ],
    edit: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.EMPLOYEE,
    ],
    delete: [
      ROLES.SUPER_ADMIN,
      ROLES.ADMIN,
    ],
  },
} as const;