export type PermissionKey = string;

export type PermissionDefinition = {
  key: PermissionKey;
  module: string;
  moduleLabel: string;
  label: string;
  sortOrder: number;
};
