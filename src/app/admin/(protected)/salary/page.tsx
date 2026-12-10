import { Suspense } from "react";

import PermissionGate from "@/components/admin/permission-gate";
import { currentLocalDate, getSalaryRegisterData, monthKey } from "./data";
import SalaryDashboard from "./salary-dashboard";

async function SalaryContent() {
  const month = monthKey(currentLocalDate());
  const data = await getSalaryRegisterData(month);
  return (
    <SalaryDashboard
      initialMonth={month}
      initialDate={currentLocalDate().toISOString().slice(0, 10)}
      initialRows={data.rows}
    />
  );
}

function SalarySkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true">
      <div className="h-36 rounded-3xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-28 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-3xl bg-slate-200" />
    </div>
  );
}

export default function SalaryPage() {
  return (
    <Suspense fallback={<SalarySkeleton />}>
      <PermissionGate permission="salary.payroll.view">
        <SalaryContent />
      </PermissionGate>
    </Suspense>
  );
}
