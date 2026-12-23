"use client";

import { useMemo, useState, useTransition } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Loader2,
  Save,
  Search,
  History,
  Users,
} from "lucide-react";

import {
  getAttendanceHistory,
  getAttendanceForDate,
  saveAttendance,
} from "../payroll-actions";
import AnimatedNumber from "@/components/admin/animated-number";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type AttendanceEmployee = {
  id: string;
  fullName: string;
  designation: string | null;
  department: string | null;
  photoUrl: string | null;
  payType: string;
  monthlySalary: number | null;
  dailyRate: number | null;
  standardHoursPerDay: number;
  overtimeHourlyRate: number;
  weeklyOffDay: string;
  status: string;
};

type AttendanceRow = {
  employee: AttendanceEmployee;
  status: string;
  workedHours: string;
  overtimeHours: number;
  notes: string;
};

type AttendanceHistoryRow = {
  id: string;
  date: string;
  status: string;
  workedHours: number | null;
  standardHoursPerDay: number | null;
  overtimeHours: number;
  overtimeRate: number;
  overtimeAmount: number;
  notes: string | null;
  employee: Pick<
    AttendanceEmployee,
    "id" | "fullName" | "designation" | "department" | "photoUrl"
  >;
};

type Props = {
  initialDate: string;
  initialRows: AttendanceRow[];
};

type AttendanceFilter = "ALL" | "PRESENT" | "ABSENT" | "UNMARKED" | "OTHER";
type HistoryStatus =
  | "ALL"
  | "PRESENT"
  | "HALF_DAY"
  | "ABSENT"
  | "LEAVE"
  | "OFF";

const ATTENDANCE_STATUSES = [
  { value: "", label: "Not marked" },
  { value: "PRESENT", label: "Present" },
  { value: "HALF_DAY", label: "Half day" },
  { value: "ABSENT", label: "Absent" },
  { value: "PAID_LEAVE", label: "Paid leave" },
  { value: "UNPAID_LEAVE", label: "Unpaid leave" },
  { value: "OFF", label: "Weekly off" },
] as const;

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function AttendanceWorkspace({
  initialDate,
  initialRows,
}: Props) {
  const [day, setDay] = useState(initialDate);
  const [view, setView] = useState<"daily" | "history">("daily");
  const [rows, setRows] = useState(initialRows);
  const [historyMonth, setHistoryMonth] = useState(initialDate.slice(0, 7));
  const [historyRows, setHistoryRows] = useState<AttendanceHistoryRow[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>("ALL");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<AttendanceFilter>("ALL");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  useBusyIndicator(busy);

  const counts = useMemo(
    () => ({
      present: rows.filter((row) => row.status === "PRESENT").length,
      absent: rows.filter((row) => row.status === "ABSENT").length,
      unmarked: rows.filter((row) => !row.status).length,
    }),
    [rows],
  );
  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesSearch =
        !query ||
        [row.employee.fullName, row.employee.designation, row.employee.department]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
      const matchesFilter =
        filter === "ALL" ||
        (filter === "PRESENT" && row.status === "PRESENT") ||
        (filter === "ABSENT" && row.status === "ABSENT") ||
        (filter === "UNMARKED" && !row.status) ||
        (filter === "OTHER" &&
          ["HALF_DAY", "PAID_LEAVE", "UNPAID_LEAVE", "OFF"].includes(row.status));
      return matchesSearch && matchesFilter;
    });
  }, [filter, rows, search]);
  const historyCounts = useMemo(
    () => ({
      present: historyRows.filter((row) => row.status === "PRESENT").length,
      absent: historyRows.filter((row) => row.status === "ABSENT").length,
      overtime: historyRows.reduce((total, row) => total + row.overtimeAmount, 0),
    }),
    [historyRows],
  );
  const filteredHistoryRows = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return historyRows.filter((row) => {
      const matchesSearch =
        !query ||
        [
          row.employee.fullName,
          row.employee.designation,
          row.employee.department,
        ]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
      const matchesStatus =
        historyStatus === "ALL" ||
        (historyStatus === "PRESENT" && row.status === "PRESENT") ||
        (historyStatus === "HALF_DAY" && row.status === "HALF_DAY") ||
        (historyStatus === "ABSENT" && row.status === "ABSENT") ||
        (historyStatus === "LEAVE" &&
          ["PAID_LEAVE", "UNPAID_LEAVE"].includes(row.status)) ||
        (historyStatus === "OFF" && row.status === "OFF");
      return matchesSearch && matchesStatus;
    });
  }, [historyRows, historySearch, historyStatus]);

  function loadHistory(month: string) {
    if (!month) return;
    setHistoryMonth(month);
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await getAttendanceHistory(month);
        setHistoryRows(result.rows);
        setView("history");
      } catch (reason) {
        const message =
          reason instanceof Error
            ? reason.message
            : "Could not load attendance history.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  function loadDay(nextDay: string) {
    if (!nextDay) return;
    setDay(nextDay);
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await getAttendanceForDate(nextDay);
        setRows(result.rows);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not load attendance.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  function updateRow(
    employeeId: string,
    changes: Partial<
      Pick<AttendanceRow, "status" | "workedHours" | "overtimeHours" | "notes">
    >,
  ) {
    setRows((current) =>
      current.map((row) =>
        row.employee.id === employeeId ? { ...row, ...changes } : row,
      ),
    );
  }

  function markRemainingPresent() {
    setRows((current) =>
      current.map((row) =>
        row.status
          ? row
          : { ...row, status: "PRESENT" },
      ),
    );
  }

  function submitAttendance() {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveAttendance(
          day,
          rows.map((row) => ({
            employeeId: row.employee.id,
            status: row.status,
            workedHours: row.workedHours,
            overtimeHours: String(row.overtimeHours || 0),
            notes: row.notes,
          })),
        );
        setMessage(`Attendance saved for ${result.saved} employee${result.saved === 1 ? "" : "s"}.`);
        const refreshed = await getAttendanceForDate(day);
        setRows(refreshed.rows);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not save attendance.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  return (
    <div className="space-y-6 pb-10 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-cyan-950 to-slate-900 p-6 text-white shadow-xl shadow-cyan-950/15 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
              <Clock3 size={16} />
              People &amp; payroll
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Daily attendance
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Review attendance, record total hours when they differ,
              and track overtime. Attendance and overtime flow into the monthly salary statement. Use Attendance
              history to find any employee&apos;s saved records by month.
            </p>
          </div>
          <label className="text-xs font-semibold text-cyan-100">
            {view === "daily" ? "Attendance date" : "History month"}
            <span className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-white focus-within:ring-2 focus-within:ring-cyan-300">
              {view === "daily" ? (
                <>
                  <CalendarDays size={16} className="text-cyan-200" />
                  <input
                    type="date"
                    value={day}
                    max={initialDate}
                    disabled={busy}
                    onChange={(event) => loadDay(event.target.value)}
                    aria-label="Attendance date"
                    className="min-w-0 bg-transparent text-sm outline-none [color-scheme:dark] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </>
              ) : (
                <>
                  <History size={16} className="text-cyan-200" />
                  <input
                    type="month"
                    value={historyMonth}
                    max={initialDate.slice(0, 7)}
                    disabled={busy}
                    onChange={(event) => loadHistory(event.target.value)}
                    aria-label="Attendance history month"
                    className="min-w-0 bg-transparent text-sm outline-none [color-scheme:dark] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </>
              )}
            </span>
          </label>
        </div>
      </header>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 motion-safe:animate-[dashboard-enter_240ms_ease-out_both]">
          {message} Recalculate the selected month on the salary dashboard to refresh earnings.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </p>
      )}

      <div className="flex w-fit max-w-full rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900" role="tablist" aria-label="Attendance views">
        <button
          type="button"
          role="tab"
          aria-selected={view === "daily"}
          onClick={() => setView("daily")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition duration-200 ${
            view === "daily"
              ? "bg-cyan-700 text-white shadow-md shadow-cyan-900/15"
              : "text-slate-600 hover:bg-cyan-50 hover:text-cyan-800 dark:text-slate-300 dark:hover:bg-cyan-950 dark:hover:text-cyan-200"
          }`}
        >
          <CalendarDays size={16} />
          Daily entry
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "history"}
          disabled={busy}
          onClick={() => loadHistory(historyMonth)}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition duration-200 disabled:opacity-60 ${
            view === "history"
              ? "bg-cyan-700 text-white shadow-md shadow-cyan-900/15"
              : "text-slate-600 hover:bg-cyan-50 hover:text-cyan-800 dark:text-slate-300 dark:hover:bg-cyan-950 dark:hover:text-cyan-200"
          }`}
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <History size={16} />
          )}
          Attendance history
        </button>
      </div>

      {view === "daily" ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Attendance summary">
            <AttendanceStat label="Employees" value={rows.length} icon={<Users size={19} />} tone="indigo" />
            <AttendanceStat label="Present" value={counts.present} icon={<CheckCircle2 size={19} />} tone="emerald" />
            <AttendanceStat label="Absent" value={counts.absent} icon={<Clock3 size={19} />} tone="amber" />
            <AttendanceStat label="Not marked" value={counts.unmarked} icon={<Clock3 size={19} />} tone={counts.unmarked ? "amber" : "blue"} />
          </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_460ms_ease-out_both]">
        <div className="border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Attendance book</h2>
            <p className="mt-1 text-sm text-slate-500">
              {day === initialDate
                ? "Today starts with scheduled employees set to their standard workday / Present for review. Enter actual hours to apply each employee’s full-day, half-day, and overtime thresholds."
                : "Select attendance status or enter total hours to apply each employee’s full-day, half-day, and overtime thresholds."}{" "}
              Saved overtime uses the employee’s hourly rate.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={markRemainingPresent}
              disabled={busy || counts.unmarked === 0}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
            >
              <Check size={15} />
              Mark unmarked present
            </button>
            <button
              type="button"
              onClick={submitAttendance}
              disabled={busy || rows.length === 0 || counts.unmarked > 0}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 text-sm font-bold text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save attendance
            </button>
          </div>
        </div>
        {rows.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter attendance by status">
              {([
                ["ALL", "Everyone", rows.length],
                ["PRESENT", "Present", counts.present],
                ["ABSENT", "Absent", counts.absent],
                ["UNMARKED", "Unmarked", counts.unmarked],
                ["OTHER", "Leave / off", rows.filter((row) => ["HALF_DAY", "PAID_LEAVE", "UNPAID_LEAVE", "OFF"].includes(row.status)).length],
              ] as const).map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition duration-200 hover:-translate-y-0.5 ${
                    filter === value
                      ? "border-cyan-700 bg-cyan-700 text-white shadow-md shadow-cyan-900/15"
                      : "border-slate-200 bg-white text-slate-600 hover:border-cyan-200 hover:bg-cyan-50 hover:text-cyan-800 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-cyan-800 dark:hover:bg-cyan-950"
                  }`}
                >
                  {label} <span className={filter === value ? "text-cyan-100" : "text-slate-400"}>{count}</span>
                </button>
              ))}
            </div>
            <label className="relative block w-full lg:max-w-xs">
              <span className="sr-only">Search attendance list</span>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find an employee..."
                className="h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              />
            </label>
          </div>
        )}
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700">
              <Users size={23} />
            </div>
            <h3 className="font-semibold text-slate-900">No active employees</h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Add active employees before recording attendance.
            </p>
          </div>
        ) : (
          filteredRows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-semibold text-slate-800">No employees match this view</p>
              <p className="mt-1 text-sm text-slate-500">Choose another status or search term.</p>
            </div>
          ) : (
          <div           className="grid gap-3 p-4 sm:p-5">
            {filteredRows.map((row, index) => (
              <article
                key={row.employee.id}
                style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                className="grid gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-cyan-50/25 p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-700 dark:bg-none dark:bg-slate-900 dark:hover:border-cyan-800 sm:p-5 lg:grid-cols-[minmax(220px,1fr)_165px_130px_130px_minmax(160px,1fr)] lg:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <EmployeeAvatar employee={row.employee} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{row.employee.fullName}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {[row.employee.designation, row.employee.department]
                        .filter(Boolean)
                        .join(" · ") || (row.employee.payType === "DAILY" ? "Daily wage" : "Monthly salary")}
                    </p>
                    {row.employee.overtimeHourlyRate > 0 ? (
                      <p className="mt-1 text-[11px] text-slate-400">
                        OT rate {money.format(row.employee.overtimeHourlyRate)}/hr
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] font-medium text-amber-700">
                        Set an overtime rate to calculate extra pay
                      </p>
                    )}
                  </div>
                </div>

                <label className="block text-xs font-semibold text-slate-600">
                  Attendance <span className="font-bold text-rose-600">*</span>
                  <select
                    value={row.status}
                    aria-required="true"
                    onChange={(event) => {
                      const status = event.target.value;
                      updateRow(row.employee.id, {
                        status,
                        workedHours: "",
                        ...(["ABSENT", "OFF", "PAID_LEAVE", "UNPAID_LEAVE"].includes(status)
                          ? { overtimeHours: 0 }
                          : {}),
                      });
                    }}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-cyan-950"
                  >
                    {ATTENDANCE_STATUSES.map((status) => (
                      <option key={status.value || "unmarked"} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-slate-600">
                  Hours worked
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.25"
                    value={row.workedHours}
                    onChange={(event) => {
                      const workedHours = event.target.value;
                      if (!workedHours) {
                        updateRow(row.employee.id, {
                          workedHours,
                          overtimeHours: 0,
                        });
                        return;
                      }
                      const hours = Number(workedHours);
                      updateRow(row.employee.id, {
                        workedHours,
                        status:
                          hours >= row.employee.standardHoursPerDay
                            ? "PRESENT"
                            : hours >= row.employee.standardHoursPerDay / 2
                              ? "HALF_DAY"
                              : "ABSENT",
                        overtimeHours: Math.max(
                          0,
                          hours - row.employee.standardHoursPerDay,
                        ),
                      });
                    }}
                    disabled={["PAID_LEAVE", "UNPAID_LEAVE"].includes(row.status)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:focus:ring-cyan-950"
                  />
                  <span className="mt-1 block text-[10px] font-normal text-slate-400">
                    {row.employee.standardHoursPerDay}h full ·{" "}
                    {row.employee.standardHoursPerDay / 2}h half · OT after{" "}
                    {row.employee.standardHoursPerDay}
                  </span>
                </label>

                <label className="block text-xs font-semibold text-slate-600">
                  {row.workedHours ? "Overtime (auto)" : "Extra hours"}
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.25"
                    value={row.overtimeHours}
                    onChange={(event) =>
                      updateRow(row.employee.id, {
                        overtimeHours: Number(event.target.value),
                      })
                    }
                    readOnly={Boolean(row.workedHours)}
                    disabled={!row.status || row.status === "ABSENT" || row.status === "OFF" || ["PAID_LEAVE", "UNPAID_LEAVE"].includes(row.status)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 read-only:bg-slate-50 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:read-only:bg-slate-800 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:focus:ring-cyan-950"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-600">
                  Note (optional)
                  <input
                    value={row.notes}
                    onChange={(event) =>
                      updateRow(row.employee.id, { notes: event.target.value })
                    }
                    maxLength={500}
                    placeholder="Short note"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-cyan-950"
                  />
                </label>
              </article>
            ))}
          </div>
          )
        )}
      </section>
        </>
      ) : (
        <AttendanceHistoryPanel
          month={historyMonth}
          rows={filteredHistoryRows}
          totalRows={historyRows.length}
          search={historySearch}
          status={historyStatus}
          onSearch={setHistorySearch}
          onStatus={setHistoryStatus}
          counts={historyCounts}
        />
      )}
    </div>
  );
}

function EmployeeAvatar({
  employee,
}: {
  employee: Pick<AttendanceEmployee, "fullName" | "photoUrl">;
}) {
  const initials = employee.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cyan-100 font-bold text-cyan-800">
      {employee.photoUrl ? (
        <Image
          src={employee.photoUrl}
          alt={`${employee.fullName} portrait`}
          width={48}
          height={48}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "E"
      )}
    </div>
  );
}

function AttendanceHistoryPanel({
  month,
  rows,
  totalRows,
  search,
  status,
  onSearch,
  onStatus,
  counts,
}: {
  month: string;
  rows: AttendanceHistoryRow[];
  totalRows: number;
  search: string;
  status: HistoryStatus;
  onSearch: (value: string) => void;
  onStatus: (value: HistoryStatus) => void;
  counts: { present: number; absent: number; overtime: number };
}) {
  return (
    <div className="space-y-5 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Attendance history summary">
        <AttendanceStat label="Saved attendance records" value={totalRows} icon={<History size={19} />} tone="indigo" />
        <AttendanceStat label="Present days" value={counts.present} icon={<CheckCircle2 size={19} />} tone="emerald" />
        <AttendanceStat label="Absent days" value={counts.absent} icon={<Clock3 size={19} />} tone="amber" />
        <AttendanceStat
          label="Overtime earned"
          value={
            <AnimatedNumber
              value={counts.overtime}
              currency="INR"
              maximumFractionDigits={2}
            />
          }
          icon={<Clock3 size={19} />}
          tone="blue"
        />
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4 sm:px-6 sm:py-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-700">
                Attendance archive
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                Saved records for {formatMonth(month)}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review the employee, date, status, overtime, and notes saved for each day. Unmarked days do not appear in the archive.
              </p>
            </div>
            <span className="mt-2 w-fit rounded-full bg-cyan-50 px-3 py-1.5 text-xs font-bold text-cyan-800 sm:mt-0">
              {rows.length} of {totalRows} records
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_190px]">
            <label className="relative">
              <span className="sr-only">Search attendance history</span>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => onSearch(event.target.value)}
                placeholder="Search employee..."
                className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              />
            </label>
            <label>
              <span className="sr-only">Filter history by attendance status</span>
              <select
                value={status}
                onChange={(event) => onStatus(event.target.value as HistoryStatus)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              >
                <option value="ALL">All saved statuses</option>
                <option value="PRESENT">Present</option>
                <option value="HALF_DAY">Half day</option>
                <option value="ABSENT">Absent</option>
                <option value="LEAVE">Paid / unpaid leave</option>
                <option value="OFF">Weekly off</option>
              </select>
            </label>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700">
              <History size={23} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              {totalRows ? "No records match these filters" : "No attendance saved for this month"}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {totalRows
                ? "Clear the employee search or choose another attendance status."
                : "Saved daily entries will appear here. Use Daily entry to mark and save attendance."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:p-5">
            {rows.map((row, index) => (
              <article
                key={row.id}
                style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                className="grid gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-cyan-50/30 p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-700 dark:bg-none dark:bg-slate-900 dark:hover:border-cyan-800 sm:grid-cols-[minmax(220px,1.3fr)_minmax(120px,0.8fr)_minmax(180px,1fr)] sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <EmployeeAvatar employee={row.employee} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{row.employee.fullName}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {[row.employee.designation, row.employee.department].filter(Boolean).join(" · ") || "Employee"}
                    </p>
                    {row.notes && <p className="mt-1 truncate text-xs text-slate-500">{row.notes}</p>}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Attendance date</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">{formatAttendanceDate(row.date)}</p>
                  <span className={`mt-1.5 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${attendanceStatusClass(row.status)}`}>
                    {attendanceStatusLabel(row.status)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-white/80 p-3 dark:bg-slate-800/80 sm:grid-cols-5">
                  <HistoryValue label="Day target" value={row.standardHoursPerDay === null ? "8h" : `${row.standardHoursPerDay}h`} />
                  <HistoryValue label="Hours worked" value={row.workedHours === null ? "—" : row.workedHours.toFixed(2)} />
                  <HistoryValue label="OT hours" value={row.overtimeHours.toFixed(2)} />
                  <HistoryValue label="OT rate" value={`${money.format(row.overtimeRate)}/hr`} />
                  <HistoryValue label="OT earned" value={money.format(row.overtimeAmount)} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function HistoryValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 truncate text-xs font-bold tabular-nums text-slate-800">{value}</p>
    </div>
  );
}

function attendanceStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PRESENT: "Present",
    HALF_DAY: "Half day",
    ABSENT: "Absent",
    PAID_LEAVE: "Paid leave",
    UNPAID_LEAVE: "Unpaid leave",
    OFF: "Weekly off",
  };
  return labels[status] ?? status;
}

function attendanceStatusClass(status: string) {
  if (status === "PRESENT") return "bg-emerald-100 text-emerald-800";
  if (status === "HALF_DAY") return "bg-amber-100 text-amber-800";
  if (status === "ABSENT" || status === "UNPAID_LEAVE") {
    return "bg-rose-100 text-rose-800";
  }
  if (status === "OFF") return "bg-slate-100 text-slate-700";
  return "bg-sky-100 text-sky-800";
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00.000Z`));
}

function formatAttendanceDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

function AttendanceStat({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone: "indigo" | "emerald" | "amber" | "blue";
}) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-sky-50 text-sky-700",
  };
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
          </p>
        </div>
        <span className={`flex size-10 items-center justify-center rounded-xl ${colors[tone]}`}>
          {icon}
        </span>
      </div>
    </article>
  );
}
