"use server";

import { getAdminNotifications } from "@/lib/admin-notifications";
import { getCurrentUserPermissions } from "@/lib/permissions";

export async function loadAdminNotifications() {
  const { permissions } = await getCurrentUserPermissions();
  return getAdminNotifications(permissions);
}
