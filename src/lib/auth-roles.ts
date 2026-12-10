
import {
  createAccessControl,
} from "better-auth/plugins/access";

import {
  adminAc,
  defaultStatements,
} from "better-auth/plugins/admin/access";

export const authAccessControl = createAccessControl(defaultStatements);

// Owner: full Better Auth user-management permissions.
export const ownerRole = authAccessControl.newRole({
  ...adminAc.statements,
});

// Admin: full Better Auth user-management permissions.
export const adminRole = authAccessControl.newRole({
  ...adminAc.statements,
});

// Manager: no direct Better Auth administrative permissions.
// Nexlite permissions are managed separately.
export const managerRole = authAccessControl.newRole({});

// Staff: no direct Better Auth administrative permissions.
// Nexlite permissions are managed separately.
export const staffRole = authAccessControl.newRole({});

export const authRoles = {
  OWNER: ownerRole,
  ADMIN: adminRole,
  MANAGER: managerRole,
  STAFF: staffRole,
};
