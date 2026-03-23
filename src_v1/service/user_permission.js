const { UserRole, Permissions } = require('../enums/eunms_permission');

const ROLES_PERMISSIONS = {
  [UserRole.ADMIN]: [
    Permissions.USER.CREATE,
    Permissions.USER.READ,
    Permissions.USER.UPDATE,
    Permissions.USER.DELETE,
    Permissions.SETTINGS.EDIT,
  ],
  [UserRole.EDITOR]: [Permissions.USER.READ, Permissions.USER.UPDATE, Permissions.REPORT.VIEW],
};
/**
 * Helper to check if a role has a specific permission
 */
const hasPermission = (role, permission) => ROLES_PERMISSIONS[role]?.includes(permission) || false;

module.exports = {
  ROLES_PERMISSIONS,
  hasPermission,
  Permissions,
};
