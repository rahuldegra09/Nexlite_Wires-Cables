"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import type { ReactNode } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import {
  DashboardActionForm,
  notifyAdminError,
} from "@/components/admin/dashboard-action-feedback";
import AnimatedNumber from "@/components/admin/animated-number";

import {
  createMonthlyPayroll,
  getSalaryRegister,
  recordSalaryPayment,
  updateSalaryRecord,
} from "./payroll-actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Payment = {
  id: string;
  amount: number;
  paymentType: string;
  paymentMethod: string | null;
  reference: string | null;
  paidAt: string;
  notes: string | null;
};

type Record = {
  id: string;
  month: string;
  payType: string;
  rateSnapshot: number;
  baseSalary: number;
  scheduledDays: number;
  elapsedScheduledDays: number;
  paidDays: number;
  regularPay: number;
  attendanceDeduction: number;
  overtimeHours: number;
  overtimeAmount: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  amountPaid: number;
  status: string;
  notes: string | null;
  payments: Payment[];
};

type Employee = {
  id: string;
  fullName: string;
  designation: string | null;
  department: string | null;
  photoUrl: string | null;
  payType: string;
  monthlySalary: number | null;
  dailyRate: number | null;
  overtimeHourlyRate: number;
  weeklyOffDay: string;
  status: string;
};

type SalaryRow = {
  employee: Employee;
  record: Record | null;
  openingBalance: number;
  closingBalance: number;
  scheduledDays: number;
  elapsedScheduledDays: number;
  unmarkedDays: number;
};

type SalaryFilter =
  | "ALL"
  | "DUE"
  | "ADVANCE"
  | "PAID"
  | "NOT_CALCULATED";

type Props = {
  initialMonth: string;
  initialDate: string;
  initialRows: SalaryRow[];
};

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function SalaryDashboard({
  initialMonth,
  initialDate,
  initialRows,
}: Props) {
  const [month, setMonth] = useState(initialMonth);
  const [rows, setRows] = useState(initialRows);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [salaryFilter, setSalaryFilter] = useState<SalaryFilter>("ALL");
  const [paymentTarget, setPaymentTarget] = useState<SalaryRow | null>(null);
  const [paymentType, setPaymentType] = useState<"PAYOUT" | "ADVANCE">("ADVANCE");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentFetching, setPaymentFetching] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [adjustmentTarget, setAdjustmentTarget] = useState<SalaryRow | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  useBusyIndicator(busy);

  const totals = useMemo(() => {
    const earned = rows.reduce((sum, row) => sum + (row.record?.netSalary ?? 0), 0);
    const paid = rows.reduce((sum, row) => sum + (row.record?.amountPaid ?? 0), 0);
    const due = rows.reduce((sum, row) => sum + Math.max(row.closingBalance, 0), 0);
    const advances = rows.reduce(
      (sum, row) => sum + Math.max(-row.closingBalance, 0),
      0,
    );
    return { earned, paid, due, advances };
  }, [rows]);
  const filterCounts = useMemo(
    () => ({
      due: rows.filter((row) => row.closingBalance > 0).length,
      advance: rows.filter((row) => row.closingBalance < 0).length,
      paid: rows.filter((row) => row.record?.status === "PAID").length,
      uncalculated: rows.filter((row) => row.record === null).length,
    }),
    [rows],
  );
  const visibleRows = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    return rows.filter((row) => {
      const { employee } = row;
      const matchesSearch =
        !query ||
        [employee.fullName, employee.designation, employee.department]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
      const matchesFilter =
        salaryFilter === "ALL" ||
        (salaryFilter === "DUE" && row.closingBalance > 0) ||
        (salaryFilter === "ADVANCE" && row.closingBalance < 0) ||
        (salaryFilter === "PAID" && row.record?.status === "PAID") ||
        (salaryFilter === "NOT_CALCULATED" && row.record === null);
      return matchesSearch && matchesFilter;
    });
  }, [employeeSearch, rows, salaryFilter]);

  function loadMonth(selectedMonth: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const data = await getSalaryRegister(selectedMonth);
        setRows(data.rows);
        setMonth(selectedMonth);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not load salary register.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  function recalculate() {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await createMonthlyPayroll(month);
        const data = await getSalaryRegister(month);
        setRows(data.rows);
        setMessage(
          `Statement updated: ${result.created} created, ${result.updated} recalculated.`,
        );
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not update payroll.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  function submitPayment(formData: FormData) {
    if (!paymentTarget) return;
    setError("");
    setPaymentError("");
    setMessage("");
    startTransition(async () => {
      try {
        await recordSalaryPayment(paymentTarget.employee.id, month, formData);
        const data = await getSalaryRegister(month);
        setRows(data.rows);
        setPaymentTarget(null);
        setMessage("Payment recorded and balance updated.");
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not record payment.";
        setPaymentError(message);
        notifyAdminError(message);
      }
    });
  }

  function openPayment(row: SalaryRow) {
    setError("");
    setPaymentError("");
    setPaymentType("ADVANCE");
    setPaymentAmount("");
    setPaymentTarget(row);
  }

  function choosePaymentType(nextType: "PAYOUT" | "ADVANCE") {
    setPaymentError("");
    setPaymentType(nextType);
    if (nextType === "ADVANCE") {
      setPaymentAmount("");
      return;
    }
    if (!paymentTarget || paymentFetching) return;

    setPaymentFetching(true);
    setPaymentAmount("");
    startTransition(async () => {
      try {
        await createMonthlyPayroll(month);
        const data = await getSalaryRegister(month);
        const refreshedRow =
          data.rows.find(
            (row) => row.employee.id === paymentTarget.employee.id,
          ) ?? paymentTarget;
        const unpaidPayroll = Math.max(
          (refreshedRow.record?.netSalary ?? 0) -
            (refreshedRow.record?.amountPaid ?? 0),
          0,
        );
        setRows(data.rows);
        setPaymentTarget(refreshedRow);
        setPaymentAmount(unpaidPayroll > 0 ? unpaidPayroll.toFixed(2) : "");
      } catch (reason) {
        const message =
          reason instanceof Error
            ? reason.message
            : "Could not fetch the payroll amount. You can enter it manually.";
        setPaymentError(message);
        notifyAdminError(message);
      } finally {
        setPaymentFetching(false);
      }
    });
  }

  function submitAdjustment(formData: FormData) {
    const record = adjustmentTarget?.record;
    if (!record) return;
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        await updateSalaryRecord(record.id, formData);
        const data = await getSalaryRegister(month);
        setRows(data.rows);
        setAdjustmentTarget(null);
        setMessage("Salary statement adjustments saved.");
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not update statement.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  return (
    <div className="space-y-6 pb-10 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 p-6 text-white shadow-xl shadow-teal-950/15 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-teal-200">
              <Wallet size={16} />
              People &amp; payroll
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Salary register
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Track attendance-based earnings, advances, payouts, and each
              employee&apos;s carried balance by month.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/admin/salary/attendance"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/15"
            >
              <CalendarDays size={16} />
              Daily attendance
            </Link>
            <button
              type="button"
              onClick={recalculate}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-teal-950 shadow-sm transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />}
              Recalculate statement
            </button>
          </div>
        </div>
        <div className="relative mt-6 flex flex-col gap-2 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-3 text-sm font-semibold text-teal-100">
            <span>Statement month</span>
            <input
              type="month"
              value={month}
              disabled={busy || Boolean(paymentTarget || adjustmentTarget)}
              onChange={(event) => loadMonth(event.target.value)}
              className="h-10 rounded-lg border border-white/20 bg-white/10 px-3 text-white outline-none [color-scheme:dark] focus:border-teal-300 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </label>
          <p className="text-xs text-slate-300">
            Payments can be entered any day; choose an earlier month to review past payroll and paid entries.
          </p>
        </div>
      </header>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Salary summary">
        <SummaryCard label="Employees" value={<AnimatedNumber value={rows.length} />} detail="In this register" icon={<Wallet size={18} />} />
        <SummaryCard label="Earned this month" value={<AnimatedNumber value={totals.earned} currency="INR" maximumFractionDigits={2} />} detail="Calculated statement earnings" icon={<IndianRupee size={18} />} />
        <SummaryCard label="Paid this month" value={<AnimatedNumber value={totals.paid} currency="INR" maximumFractionDigits={2} />} detail="Advances and salary payouts" icon={<Check size={18} />} />
        <SummaryCard label="Still owed" value={<AnimatedNumber value={totals.due} currency="INR" maximumFractionDigits={2} />} detail="Including carried balances" icon={<Clock3 size={18} />} />
        <SummaryCard label="Advance balance" value={<AnimatedNumber value={totals.advances} currency="INR" maximumFractionDigits={2} />} detail="Paid ahead of earnings" icon={<Wallet size={18} />} />
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Employee statements</h2>
            <p className="mt-1 text-sm text-slate-500">
              Recalculate after attendance changes. Choose a past month and expand Payment history to inspect each paid entry.
            </p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800">
            {visibleRows.length} of {rows.length} employees
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-semibold text-slate-900">No employees in this register</p>
            <p className="mt-1 text-sm text-slate-500">Add an employee before recording attendance or payroll.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter salary employees">
                {([
                  ["ALL", "Everyone", rows.length],
                  ["DUE", "Amount due", filterCounts.due],
                  ["ADVANCE", "Advance balance", filterCounts.advance],
                  ["PAID", "Settled", filterCounts.paid],
                  ["NOT_CALCULATED", "Not calculated", filterCounts.uncalculated],
                ] as const).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={salaryFilter === value}
                    onClick={() => setSalaryFilter(value)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition duration-200 hover:-translate-y-0.5 ${
                      salaryFilter === value
                        ? "border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-900/15"
                        : "border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-800 dark:hover:bg-teal-950"
                    }`}
                  >
                    {label} <span className={salaryFilter === value ? "text-teal-100" : "text-slate-600 dark:text-slate-400"}>{count}</span>
                  </button>
                ))}
              </div>
              <label className="relative block w-full lg:max-w-xs">
                <span className="sr-only">Search salary register</span>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={employeeSearch}
                  onChange={(event) => setEmployeeSearch(event.target.value)}
                  placeholder="Find an employee..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100"
                />
              </label>
            </div>
            {visibleRows.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-semibold text-slate-900">No matching employee statements</p>
                <p className="mt-1 text-sm text-slate-500">Try another search or balance filter.</p>
              </div>
            ) : (
          <div className="grid gap-4 p-4 sm:gap-5 sm:p-6">
            {visibleRows.map((row, index) => (
              <SalaryEmployeeRow
                key={row.employee.id}
                row={row}
                index={index}
                onPayment={() => openPayment(row)}
                onAdjustment={() => {
                  setError("");
                  setAdjustmentTarget(row);
                }}
              />
            ))}
          </div>
            )}
          </>
        )}
      </section>

      {paymentTarget && (
        <Modal
          title={paymentType === "ADVANCE" ? `Record advance for ${paymentTarget.employee.fullName}` : `Pay payroll for ${paymentTarget.employee.fullName}`}
          subtitle="Payroll fills the unpaid statement amount automatically. Advances stay manual; either amount can be edited before saving."
          onClose={() => {
            if (!paymentFetching) setPaymentTarget(null);
          }}
          closeDisabled={paymentFetching}
        >
          <DashboardActionForm action={submitPayment} className="space-y-4">
            <input type="hidden" name="paymentType" value={paymentType} />
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">
                Payment type <span className="text-rose-600">*</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={paymentFetching}
                  aria-pressed={paymentType === "ADVANCE"}
                  onClick={() => choosePaymentType("ADVANCE")}
                  className={`group rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 ${
                    paymentType === "ADVANCE"
                      ? "border-amber-400 bg-amber-50 shadow-md shadow-amber-900/5 ring-2 ring-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:ring-amber-900"
                      : "border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-amber-800 dark:hover:bg-amber-950/40"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Wallet size={17} className="text-amber-600 transition-transform group-hover:rotate-[-8deg]" />
                    Advance
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">Enter the amount manually</span>
                </button>
                <button
                  type="button"
                  disabled={paymentFetching}
                  aria-pressed={paymentType === "PAYOUT"}
                  onClick={() => choosePaymentType("PAYOUT")}
                  className={`group rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 ${
                    paymentType === "PAYOUT"
                      ? "border-teal-500 bg-teal-50 shadow-md shadow-teal-900/5 ring-2 ring-teal-100 dark:border-teal-700 dark:bg-teal-950/60 dark:ring-teal-900"
                      : "border-slate-200 bg-white hover:border-teal-200 hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-800 dark:hover:bg-teal-950/40"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    {paymentFetching ? (
                      <Loader2 size={17} className="animate-spin text-teal-700" />
                    ) : (
                      <IndianRupee size={17} className="text-teal-700 transition-transform group-hover:scale-110" />
                    )}
                    Payroll payout
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {paymentFetching ? "Fetching latest payroll…" : "Fetch latest net salary"}
                  </span>
                </button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Payment date" required>
                <input name="paidAt" type="date" defaultValue={initialDate} max={initialDate} required className={inputClass} />
              </FormField>
              <FormField label="Amount (INR)" required>
                <input name="amount" type="number" min="0.01" step="0.01" required autoFocus disabled={paymentFetching} className={`${inputClass} disabled:cursor-wait disabled:bg-slate-50`} placeholder={paymentFetching ? "Fetching payroll…" : paymentType === "ADVANCE" ? "Enter advance amount" : "Enter payroll amount"} value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} />
              </FormField>
              <FormField label="Method">
                <select name="paymentMethod" defaultValue="CASH" className={inputClass}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </FormField>
              <FormField label="Reference (optional)">
                <input name="reference" maxLength={100} className={inputClass} placeholder="Transaction or cheque no." />
              </FormField>
              <FormField label="Notes (optional)">
                <input name="notes" maxLength={500} className={inputClass} placeholder="Payment details" />
              </FormField>
            </div>
            <p className="text-xs text-slate-500" aria-live="polite">
              {paymentType === "ADVANCE"
                ? "Advance amount is entered manually and remains editable."
                : paymentFetching
                  ? "Calculating the latest attendance-based payroll for this month."
                  : paymentTarget.record && paymentAmount
                    ? `Prefilled with unpaid payroll: ${money.format(Number(paymentAmount))}. You can change it.`
                    : "No unpaid payroll amount is available. You can still enter an amount manually."}
            </p>
            {paymentError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                {paymentError}
              </p>
            )}
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Current carried balance:{" "}
              <strong>{money.format(paymentTarget.closingBalance)}</strong>
              <span className="mt-1 block text-xs text-amber-800">
                Positive means owed to the employee; negative means the employee has an advance balance.
              </span>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setPaymentTarget(null)} disabled={paymentFetching} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-60">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                Record payment
              </button>
            </div>
          </DashboardActionForm>
        </Modal>
      )}

      {adjustmentTarget?.record && (
        <Modal
          title={`Adjust ${adjustmentTarget.employee.fullName}'s statement`}
          subtitle="Add other earnings or deductions for this month. Attendance and overtime are recalculated separately."
          onClose={() => setAdjustmentTarget(null)}
        >
          <DashboardActionForm action={submitAdjustment} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Other earnings (INR)">
                <input name="allowances" type="number" min="0" step="0.01" defaultValue={adjustmentTarget.record.allowances} className={inputClass} />
              </FormField>
              <FormField label="Other deductions (INR)">
                <input name="deductions" type="number" min="0" step="0.01" defaultValue={adjustmentTarget.record.deductions} className={inputClass} />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Notes (optional)">
                  <textarea name="notes" maxLength={1000} defaultValue={adjustmentTarget.record.notes ?? ""} rows={3} className={`${inputClass} h-auto py-3`} />
                </FormField>
              </div>
            </div>
            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setAdjustmentTarget(null)} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-60">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                Save adjustments
              </button>
            </div>
          </DashboardActionForm>
        </Modal>
      )}
    </div>
  );
}

function SalaryEmployeeRow({
  row,
  index,
  onPayment,
  onAdjustment,
}: {
  row: SalaryRow;
  index: number;
  onPayment: () => void;
  onAdjustment: () => void;
}) {
  const { employee, record } = row;
  const rate = employee.payType === "DAILY" ? employee.dailyRate : employee.monthlySalary;
  const paidProgress = record?.netSalary
    ? Math.min((record.amountPaid / record.netSalary) * 100, 100)
    : 0;
  return (
    <article
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-teal-50/40 p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-700 dark:bg-none dark:bg-slate-900 dark:hover:border-teal-700 sm:p-6"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-teal-500 via-cyan-400 to-indigo-400 transition-transform duration-500 group-hover:scale-x-100" />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-teal-50 text-sm font-bold text-teal-800">
            {employee.photoUrl ? (
              <Image
                src={employee.photoUrl}
                alt=""
                width={44}
                height={44}
                sizes="44px"
                unoptimized
                className="size-full object-cover"
              />
            ) : (
              employee.fullName.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-bold text-slate-900">{employee.fullName}</h3>
              {record && <StatusBadge status={record.status} />}
              {!record && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">NOT CALCULATED</span>}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {employee.designation ?? employee.department ?? "Employee"} ·{" "}
              {employee.payType === "DAILY" ? "Daily wage" : "Monthly salary"}{" "}
              {rate === null ? "—" : money.format(rate)}
              {employee.payType === "DAILY" ? " / day" : " / month"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:min-w-[660px]">
          <AmountCell label="Regular pay" value={record ? money.format(record.regularPay) : "—"} />
          <AmountCell label="Overtime" value={record ? money.format(record.overtimeAmount) : "—"} detail={record ? `${record.overtimeHours} hours` : undefined} />
          <AmountCell label="Net earned" value={record ? money.format(record.netSalary) : "—"} tone="earned" />
          <AmountCell label="Paid this month" value={record ? money.format(record.amountPaid) : "—"} tone="paid" />
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Attendance" value={`${record?.paidDays ?? 0} paid days`} detail={`${row.unmarkedDays} unmarked scheduled days`} />
        <Detail label="Other earnings / deductions" value={`${money.format(record?.allowances ?? 0)} / ${money.format(record?.deductions ?? 0)}`} detail={record?.attendanceDeduction ? `${money.format(record.attendanceDeduction)} attendance deduction` : "No attendance deduction"} />
        <Detail label="Opening balance" value={money.format(row.openingBalance)} detail="Carried from earlier months" />
        <Detail
          label={row.closingBalance < 0 ? "Advance balance" : "Still owed"}
          value={money.format(Math.abs(row.closingBalance))}
          detail={`${row.scheduledDays} scheduled workdays this month`}
          negative={row.closingBalance < 0}
        />
      </div>

      {record && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-500">
            <span>Payroll paid</span>
            <span>{Math.round(paidProgress)}% · {money.format(Math.max(record.netSalary - record.amountPaid, 0))} remaining</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400 motion-safe:transition-[width] motion-safe:duration-700"
              style={{ width: `${paidProgress}%` }}
            />
          </div>
        </div>
      )}

      {record?.payments.length ? (
        <details className="group mt-3 overflow-hidden rounded-xl border border-emerald-100 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/30">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-emerald-900 marker:hidden">
            <span>
              Payment history · {record.payments.length} entr{record.payments.length === 1 ? "y" : "ies"} ·{" "}
              {money.format(record.payments.reduce((total, payment) => total + payment.amount, 0))}
            </span>
            <ChevronDown size={15} className="shrink-0 transition group-open:rotate-180" />
          </summary>
          <div className="divide-y divide-emerald-100 border-t border-emerald-100 bg-white dark:divide-emerald-900 dark:border-emerald-900">
            {record.payments.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <div>
                  <span className="font-bold text-slate-800">{payment.paymentType === "ADVANCE" ? "Advance" : "Salary payout"}</span>
                  <span className="ml-2 text-slate-500">{formatDate(payment.paidAt)}{payment.paymentMethod ? ` · ${payment.paymentMethod.replaceAll("_", " ")}` : ""}</span>
                  {payment.reference && <p className="mt-1 text-slate-500">Reference: {payment.reference}</p>}
                  {payment.notes && <p className="mt-1 text-slate-500">{payment.notes}</p>}
                </div>
                <span className="font-bold tabular-nums text-slate-900">{money.format(payment.amount)}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {record
            ? `${record.scheduledDays} workdays · ${record.elapsedScheduledDays} elapsed · rate snapshot ${money.format(record.rateSnapshot)}`
            : "Create the monthly statement to calculate attendance-based pay."}
        </p>
        <div className="flex flex-wrap gap-2">
          {record && (
            <button type="button" onClick={onAdjustment} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              Adjust statement
            </button>
          )}
          <button type="button" onClick={onPayment} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-bold text-white transition hover:bg-teal-800">
            <Plus size={14} />
            Record advance / payout
          </button>
        </div>
      </div>
    </article>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <article className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-teal-50/30 p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-700 dark:bg-none dark:bg-slate-900 dark:hover:border-teal-700">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">{icon}</span>
      </div>
      <p className="mt-3 truncate text-xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 truncate text-[11px] text-slate-500">{detail}</p>
    </article>
  );
}

function AmountCell({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "neutral" | "earned" | "paid";
}) {
  const tones = {
    neutral: "border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-800",
    earned: "border-indigo-100 bg-gradient-to-br from-white to-indigo-50/70 dark:border-indigo-900 dark:bg-none dark:bg-indigo-950/40",
    paid: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 dark:border-emerald-900 dark:bg-none dark:bg-emerald-950/40",
  };
  return (
    <div className={`min-w-0 rounded-xl border px-3 py-2.5 transition duration-300 hover:-translate-y-0.5 hover:shadow-sm ${tones[tone]}`}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 truncate text-sm font-bold tabular-nums text-slate-900">{value}</p>
      {detail && <p className="mt-0.5 truncate text-[10px] text-slate-500">{detail}</p>}
    </div>
  );
}

function Detail({
  label,
  value,
  detail,
  negative = false,
}: {
  label: string;
  value: string;
  detail: string;
  negative?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 truncate text-sm font-bold tabular-nums ${negative ? "text-amber-700" : "text-slate-800"}`}>{value}</p>
      <p className="mt-0.5 truncate text-[10px] text-slate-500">{detail}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style =
    status === "PAID"
      ? "bg-emerald-100 text-emerald-800"
      : status === "PARTIAL"
        ? "bg-amber-100 text-amber-800"
        : status === "ADVANCE"
          ? "bg-violet-100 text-violet-800"
          : "bg-slate-100 text-slate-600";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${style}`}>{status}</span>;
}

function Modal({
  title,
  subtitle,
  onClose,
  closeDisabled = false,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeDisabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="salary-modal-title" className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl motion-safe:animate-[dashboard-enter_220ms_ease-out_both] dark:bg-slate-900 sm:max-w-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="salary-modal-title" className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} disabled={closeDisabled} aria-label="Close dialog" className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50">
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function FormField({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        {required && (
          <span className="text-[10px] font-bold uppercase tracking-wide text-rose-600">
            * Required
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
