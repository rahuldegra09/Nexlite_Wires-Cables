import { Suspense } from "react";

import PermissionGate from "@/components/admin/permission-gate";
import { currentLocalDate, dateKey, getAttendanceData } from "../data";
import AttendanceWorkspace from "./attendance-workspace";

async function AttendanceContent() {
  const today = dateKey(currentLocalDate());
  const data = await getAttendanceData(today);
  return <AttendanceWorkspace initialDate={today} initialRows={data.rows} />;
}

function AttendanceSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true">
      <div className="h-36 rounded-3xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-24 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-3xl bg-slate-200" />
    </div>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <PermissionGate permission="salary.attendance.view">
        <AttendanceContent />
      </PermissionGate>
    </Suspense>
  );
}
