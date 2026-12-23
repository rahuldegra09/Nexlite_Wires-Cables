"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Mail,
  Pencil,
  Phone,
  Power,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
  UserX,
  Wallet,
  X,
  Loader2,
} from "lucide-react";

import {
  createEmployee,
  deleteEmployee,
  setEmployeeStatus,
  updateEmployee,
} from "../actions";
import AnimatedNumber from "@/components/admin/animated-number";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Employee = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  designation: string | null;
  department: string | null;
  joiningDate: string | null;
  photoUrl: string | null;
  payType: string;
  monthlySalary: number | null;
  dailyRate: number | null;
  standardHoursPerDay: number;
  overtimeHourlyRate: number;
  weeklyOffDay: string;
  status: string;
  notes: string | null;
  createdAt: string;
  canDelete: boolean;
};

type Props = {
  initialEmployees: Employee[];
};

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function EmployeesWorkspace({ initialEmployees }: Props) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  useBusyIndicator(busy);
  const saveEmployeeLock = useRef(false);
  const employeeSubmissionId = useRef<string | null>(null);

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter((employee) => {
      const matchesStatus = statusFilter === "ALL" || employee.status === statusFilter;
      const matchesQuery =
        !query ||
        [
          employee.fullName,
          employee.email,
          employee.phone,
          employee.designation,
          employee.department,
        ]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  }, [employees, search, statusFilter]);

  const activeCount = employees.filter((employee) => employee.status === "ACTIVE").length;
  const inactiveCount = employees.length - activeCount;
  const dailyCount = employees.filter(
    (employee) => employee.status === "ACTIVE" && employee.payType === "DAILY",
  ).length;

  function saveEmployee(formData: FormData) {
    if (saveEmployeeLock.current) return;
    saveEmployeeLock.current = true;
    if (!editing) {
      const submissionId =
        employeeSubmissionId.current ?? window.crypto.randomUUID();
      employeeSubmissionId.current = submissionId;
      formData.set("_submissionId", submissionId);
    }

    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = editing
          ? await updateEmployee(editing.id, formData)
          : await createEmployee(formData);
        const saved = {
          ...result.employee,
          canDelete: editing?.canDelete ?? true,
        };
        setEmployees((current) => {
          const exists = current.some((employee) => employee.id === saved.id);
          return exists
            ? current.map((employee) => (employee.id === saved.id ? saved : employee))
            : [...current, saved].sort((a, b) => a.fullName.localeCompare(b.fullName));
        });
        setShowForm(false);
        setEditing(null);
        employeeSubmissionId.current = null;
        setMessage(editing ? "Employee details updated." : "Employee added.");
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not save employee.";
        setError(message);
        notifyAdminError(message);
      } finally {
        saveEmployeeLock.current = false;
      }
    });
  }

  function changeEmployeeStatus(employee: Employee) {
    const status = employee.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const action = status === "INACTIVE" ? "Deactivate" : "Reactivate";
    if (
      !window.confirm(
        status === "INACTIVE"
          ? `Deactivate ${employee.fullName}? Their payroll and attendance history will be kept.`
          : `Reactivate ${employee.fullName}? They will appear in active attendance entry again.`,
      )
    ) {
      return;
    }

    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await setEmployeeStatus(employee.id, status);
        if (result.employee) {
          setEmployees((current) =>
            current.map((item) =>
              item.id === employee.id
                ? { ...result.employee, canDelete: item.canDelete }
                : item,
            ),
          );
        } else {
          setEmployees((current) =>
            current.map((item) =>
              item.id === employee.id ? { ...item, status: result.status } : item,
            ),
          );
        }
        setMessage(`${employee.fullName} ${action.toLowerCase()}d.`);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : `Could not ${action.toLowerCase()} employee.`;
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  function removeEmployee(employee: Employee) {
    if (!employee.canDelete) return;
    if (
      !window.confirm(
        `Permanently delete ${employee.fullName}? This is only allowed when the employee has no payroll or attendance history.`,
      )
    ) {
      return;
    }

    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        await deleteEmployee(employee.id);
        setEmployees((current) =>
          current.filter((item) => item.id !== employee.id),
        );
        setMessage(`${employee.fullName} was deleted.`);
      } catch (reason) {
        const message =
          reason instanceof Error ? reason.message : "Could not delete employee.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  return (
    <div className="space-y-6 pb-10 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 p-6 text-white shadow-xl shadow-teal-950/15 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-teal-200">
              <Users size={16} />
              People &amp; payroll
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Employees</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Edit employee details, deactivate staff while preserving their history, or delete profiles with no payroll or attendance records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setError("");
              setShowForm(true);
            }}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-teal-950 shadow-sm transition hover:-translate-y-0.5 hover:bg-teal-50"
          >
            <Plus size={17} />
            Add employee
          </button>
        </div>
      </header>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 motion-safe:animate-[dashboard-enter_240ms_ease-out_both]">
          {message}
        </p>
      )}
      {error && !showForm && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Employee summary">
        <EmployeeStat label="All employees" value={employees.length} icon={<Users size={19} />} tone="indigo" />
        <EmployeeStat label="Active" value={activeCount} icon={<CheckCircle2 size={19} />} tone="emerald" />
        <EmployeeStat label="Inactive" value={inactiveCount} icon={<UserX size={19} />} tone="amber" />
        <EmployeeStat label="Active daily-wage staff" value={dailyCount} icon={<Wallet size={19} />} tone="blue" />
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_460ms_ease-out_both]">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Employee directory</h2>
            <p className="mt-1 text-sm text-slate-500">
              {filteredEmployees.length} of {employees.length} employee{employees.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_150px]">
            <label className="relative">
              <span className="sr-only">Search employees</span>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, role, phone..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-950"
              />
            </label>
            <label>
              <span className="sr-only">Filter employees by status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-950"
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
          </div>
        </div>

        {filteredEmployees.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              {employees.length ? <Search size={23} /> : <UserRound size={23} />}
            </div>
            <h3 className="font-semibold text-slate-900">
              {employees.length ? "No matching employees" : "No employees added yet"}
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              {employees.length
                ? "Try a different search or status filter."
                : "Add employees to prepare the salary register."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Employee</th>
                  <th scope="col" className="px-4 py-3.5">Contact</th>
                  <th scope="col" className="px-4 py-3.5">Pay basis</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Rate</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Full day</th>
                  <th scope="col" className="px-4 py-3.5 text-right">OT / hour</th>
                  <th scope="col" className="px-4 py-3.5">Weekly off</th>
                  <th scope="col" className="px-4 py-3.5">Joined</th>
                  <th scope="col" className="px-4 py-3.5">Status</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee, index) => (
                  <tr
                    key={employee.id}
                    style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                    className="group border-t border-slate-100 transition-colors duration-200 hover:bg-teal-50/60 motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-800 dark:hover:bg-teal-950/20"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <EmployeeAvatar employee={employee} />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 dark:text-slate-100">
                            {employee.fullName}
                          </p>
                          <p className="mt-0.5 max-w-56 truncate text-xs text-slate-500">
                            {[employee.designation, employee.department].filter(Boolean).join(" · ") || "Employee"}
                          </p>
                          {employee.address && (
                            <p className="mt-0.5 max-w-56 truncate text-[10px] text-slate-400" title={employee.address}>
                              {employee.address}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {employee.phone && (
                          <p className="flex items-center gap-1.5">
                            <Phone size={12} className="shrink-0 text-slate-400" />
                            <span>{employee.phone}</span>
                          </p>
                        )}
                        {employee.email && (
                          <p className="flex items-center gap-1.5">
                            <Mail size={12} className="shrink-0 text-slate-400" />
                            <span className="max-w-40 truncate" title={employee.email}>{employee.email}</span>
                          </p>
                        )}
                        {!employee.phone && !employee.email && <span className="text-slate-400">Not provided</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                        {employee.payType === "DAILY" ? "Daily wage" : "Monthly"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                      {money.format(
                        employee.payType === "DAILY"
                          ? employee.dailyRate ?? 0
                          : employee.monthlySalary ?? 0,
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {employee.standardHoursPerDay}h
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                      {money.format(employee.overtimeHourlyRate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {employee.weeklyOffDay === "NONE"
                        ? "None"
                        : employee.weeklyOffDay.charAt(0) + employee.weeklyOffDay.slice(1).toLowerCase()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {employee.joiningDate
                        ? new Date(`${employee.joiningDate}T00:00:00`).toLocaleDateString("en-IN")
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={employee.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${employee.fullName}`}
                          title="Edit employee"
                          disabled={busy}
                          onClick={() => {
                            setEditing(employee);
                            setError("");
                            setShowForm(true);
                          }}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-800 dark:hover:bg-teal-950"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label={`${employee.status === "ACTIVE" ? "Deactivate" : "Reactivate"} ${employee.fullName}`}
                          title={employee.status === "ACTIVE" ? "Deactivate employee" : "Reactivate employee"}
                          disabled={busy}
                          onClick={() => changeEmployeeStatus(employee)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-amber-800 dark:hover:bg-amber-950"
                        >
                          <Power size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label={
                            employee.canDelete
                              ? `Delete ${employee.fullName}`
                              : `Cannot delete ${employee.fullName}; history exists`
                          }
                          title={
                            employee.canDelete
                              ? "Delete employee"
                              : "Payroll or attendance history exists; deactivate instead"
                          }
                          disabled={busy || !employee.canDelete}
                          onClick={() => removeEmployee(employee)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-rose-800 dark:hover:bg-rose-950"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <EmployeeEditor
          key={editing?.id ?? "new-employee"}
          employee={editing}
          busy={busy}
          error={error}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
            setError("");
          }}
          onSubmit={saveEmployee}
        />
      )}
    </div>
  );
}

function EmployeeAvatar({ employee }: { employee: Pick<Employee, "fullName" | "photoUrl"> }) {
  const initials = employee.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-teal-100 to-indigo-100 text-lg font-bold text-teal-800 transition-transform duration-300 group-hover:scale-105 dark:bg-none dark:bg-slate-800 dark:text-teal-200">
      {employee.photoUrl ? (
        <Image
          src={employee.photoUrl}
          alt={`${employee.fullName} portrait`}
          width={56}
          height={56}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "E"
      )}
    </div>
  );
}

function EmployeeStat({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone: "indigo" | "emerald" | "blue" | "amber";
}) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    blue: "bg-sky-50 text-sky-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
          </p>
        </div>
        <span className={`flex size-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${colors[tone]}`}>
          {icon}
        </span>
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: string }) {
  return status === "ACTIVE" ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
      <CheckCircle2 size={12} /> Active
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600">
      <UserX size={12} /> Inactive
    </span>
  );
}

function EmployeeEditor({
  employee,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  employee: Employee | null;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (data: FormData) => void;
}) {
  const [photoUrl, setPhotoUrl] = useState(employee?.photoUrl ?? "");
  const [payType, setPayType] = useState(employee?.payType ?? "MONTHLY");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-5">
      <button type="button" aria-label="Close employee form" onClick={onClose} className="absolute inset-0 cursor-default" />
      <form
        onSubmit={submit}
        className="relative z-10 max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl motion-safe:animate-[dashboard-enter_240ms_ease-out_both] dark:bg-slate-900 sm:max-w-2xl sm:rounded-3xl sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-form-title"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="employee-form-title" className="text-xl font-bold text-slate-900">
              {employee ? "Edit employee" : "Add employee"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Save employment details and the employee’s pay basis.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-teal-50 to-indigo-50 p-4 dark:bg-none dark:bg-slate-800">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-teal-700 shadow-sm dark:bg-slate-700 dark:text-teal-200">
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt="Employee photo preview"
                width={64}
                height={64}
                unoptimized
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound size={26} />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-slate-800">Employee photo</p>
            <p className="mt-1 text-xs text-slate-500">Paste a public HTTPS image URL below.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="fullName" required defaultValue={employee?.fullName ?? ""} placeholder="Employee name" />
          <Field label="Phone" name="phone" type="tel" defaultValue={employee?.phone ?? ""} placeholder="+91 98765 43210" />
          <Field label="Email" name="email" type="email" defaultValue={employee?.email ?? ""} placeholder="Employee email address" />
          <Field label="Designation" name="designation" defaultValue={employee?.designation ?? ""} placeholder="e.g. Sales Executive" />
          <Field label="Department" name="department" defaultValue={employee?.department ?? ""} placeholder="e.g. Sales" />
          <Field label="Joining date" name="joiningDate" type="date" defaultValue={employee?.joiningDate ?? ""} />
          <label className="block text-sm font-semibold text-slate-700">
            Pay basis
            <select
              name="payType"
              value={payType}
              onChange={(event) => setPayType(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950"
            >
              <option value="MONTHLY">Monthly salary</option>
              <option value="DAILY">Daily wage</option>
            </select>
          </label>
          {payType === "MONTHLY" ? (
            <Field label="Monthly salary (INR)" name="monthlySalary" type="number" min="0.01" step="0.01" required defaultValue={employee?.monthlySalary ?? ""} placeholder="25000" />
          ) : (
            <Field label="Daily rate (INR)" name="dailyRate" type="number" min="0.01" step="0.01" required defaultValue={employee?.dailyRate ?? ""} placeholder="800" />
          )}
          <div>
            <Field label="Standard full-day hours" name="standardHoursPerDay" type="number" min="1" max="24" step="0.25" required defaultValue={employee?.standardHoursPerDay ?? 8} placeholder="8" />
            <p className="mt-1 text-[10px] text-slate-500">
              Half day is half this value; overtime starts above it.
            </p>
          </div>
          <Field label="Overtime rate (INR/hour)" name="overtimeHourlyRate" type="number" min="0" step="0.01" defaultValue={employee?.overtimeHourlyRate ?? 0} placeholder="100" />
          <label className="block text-sm font-semibold text-slate-700">
            Weekly day off
            <select name="weeklyOffDay" defaultValue={employee?.weeklyOffDay ?? "SUNDAY"} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950">
              <option value="NONE">No weekly day off</option>
              <option value="SUNDAY">Sunday</option>
              <option value="MONDAY">Monday</option>
              <option value="TUESDAY">Tuesday</option>
              <option value="WEDNESDAY">Wednesday</option>
              <option value="THURSDAY">Thursday</option>
              <option value="FRIDAY">Friday</option>
              <option value="SATURDAY">Saturday</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Employment status
            <select name="status" defaultValue={employee?.status ?? "ACTIVE"} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <Field label="Photo URL" name="photoUrl" type="url" defaultValue={employee?.photoUrl ?? ""} placeholder="Paste a public HTTPS photo URL" onChange={setPhotoUrl} />
          </div>
          <div className="sm:col-span-2">
            <Field label="Address" name="address" defaultValue={employee?.address ?? ""} placeholder="Street, city, state" />
          </div>
          <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
            Notes
            <textarea name="notes" rows={3} maxLength={2000} defaultValue={employee?.notes ?? ""} placeholder="Optional notes" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950" />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-60">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            {employee ? "Save changes" : "Save employee"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
  required = false,
  defaultValue,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue: string | number;
  min?: string;
  max?: string;
  step?: string;
  onChange?: (value: string) => void;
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
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        defaultValue={defaultValue}
        min={min}
        max={max}
        step={step}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-teal-950"
      />
    </label>
  );
}
