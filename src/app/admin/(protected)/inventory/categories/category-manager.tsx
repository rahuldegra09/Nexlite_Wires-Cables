"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Boxes,
  ChevronDown,
  Package,
  Pencil,
  Plus,
  Ruler,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import {
  createWireCategory,
  createWireMaterial,
  deleteWireCategory,
  deleteWireMaterial,
  updateWireCategory,
  updateWireMaterial,
  setCatalogueWebsiteVisibility,
  type CatalogueVisibilityLevel,
  type CategoryActionState,
} from "./actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Material = {
  id: string;
  name: string;
  imageUrl: string | null;
  isWebsiteVisible: boolean;
};
type CategorySize = {
  id: string;
  sizeMm: string;
  isWebsiteVisible: boolean;
  defaultSaleRate: number | null;
  hsnCode: string | null;
  hasHistory: boolean;
};
type CategoryConfiguration = {
  id: string;
  coreLabel: string | null;
  isWebsiteVisible: boolean;
  categoryIsWebsiteVisible: boolean;
  materialIsWebsiteVisible: boolean;
  sizes: CategorySize[];
};
type Category = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isWebsiteVisible: boolean;
  materialName: string;
  materialIsWebsiteVisible: boolean;
  configurations: CategoryConfiguration[];
  updatedAt: string;
};
type DraftSize = {
  sizeMm: string;
  customSize: string;
  defaultSaleRate: string;
  hsnCode: string;
};
type DraftConfiguration = {
  coreLabel: string;
  customCore: string;
  sizes: DraftSize[];
};

const CUSTOM_VALUE = "__custom__";
const initialState: CategoryActionState = { status: "idle", message: "" };
const fieldClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-950";
const labelClass =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300";

function createDraftConfiguration(): DraftConfiguration {
  return {
    coreLabel: "",
    customCore: "",
    sizes: [{ sizeMm: "", customSize: "", defaultSaleRate: "", hsnCode: "" }],
  };
}

function StatusMessage({ state }: { state: CategoryActionState }) {
  useEffect(() => {
    if (state.status === "error" && state.message) {
      notifyAdminError(state.message);
    }
  }, [state]);

  if (!state.message) return null;
  return (
    <p
      role="status"
      className={`rounded-xl px-3 py-2.5 text-sm ${
        state.status === "success"
          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          : "bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
      }`}
    >
      {state.message}
    </p>
  );
}

function WebsiteVisibilitySwitch({
  id,
  level,
  label,
  isWebsiteVisible,
  parentVisible = true,
  compact = false,
}: {
  id: string;
  level: CatalogueVisibilityLevel;
  label: string;
  isWebsiteVisible: boolean;
  parentVisible?: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function toggleVisibility() {
    startTransition(async () => {
      setError("");
      try {
        await setCatalogueWebsiteVisibility(level, id, !isWebsiteVisible);
        router.refresh();
      } catch (reason) {
        const message =
          reason instanceof Error
            ? reason.message
            : "Could not update website visibility.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:ml-auto sm:items-end">
      <button
        type="button"
        role="switch"
        aria-checked={isWebsiteVisible}
        aria-label={`${isWebsiteVisible ? "Hide" : "Show"} ${label} on website`}
        disabled={pending}
        onClick={toggleVisibility}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
          isWebsiteVisible
            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
            : "border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        }`}
      >
        <span
          aria-hidden="true"
          className={`relative h-4 w-7 rounded-full transition ${
            isWebsiteVisible ? "bg-emerald-500" : "bg-slate-400"
          }`}
        >
          <span
            className={`absolute top-0.5 size-3 rounded-full bg-white transition ${
              isWebsiteVisible ? "left-3.5" : "left-0.5"
            }`}
          />
        </span>
        {pending
          ? "Saving…"
          : compact
            ? isWebsiteVisible
              ? "Visible"
              : "Hidden"
            : isWebsiteVisible
              ? "Shown on website"
              : "Hidden from website"}
      </button>
      {!parentVisible && (
        <span className="text-[10px] text-amber-700 dark:text-amber-300">
          Hidden by a parent setting
        </span>
      )}
      {error && (
        <p role="alert" className="max-w-64 text-right text-[11px] text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

function MaterialCard({ material }: { material: Material }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previousState: CategoryActionState, formData: FormData) => {
      const result = await updateWireMaterial(previousState, formData);
      if (result.status === "success") {
        setEditing(false);
        router.refresh();
      }
      return result;
    },
    initialState,
  );
  useBusyIndicator(pending);
  const [deleteState, deleteAction, deletePending] = useActionState(
    async (previousState: CategoryActionState, formData: FormData) => {
      const result = await deleteWireMaterial(previousState, formData);
      if (result.status === "success") router.refresh();
      return result;
    },
    initialState,
  );
  useBusyIndicator(deletePending);

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-xl motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-900">
      <div className="flex items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
        <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
          {material.imageUrl ? (
            <Image
              src={material.imageUrl}
              alt={`${material.name} material`}
              fill
              unoptimized
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <Package size={20} />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Wire material
          </p>
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
            {material.name}
          </h3>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <WebsiteVisibilitySwitch
          id={material.id}
          level="material"
          label={`${material.name} material`}
          isWebsiteVisible={material.isWebsiteVisible}
        />
        {editing ? (
          <>
            <form
              aria-busy={pending}
              key={`${material.id}:${material.name}:${material.imageUrl ?? ""}`}
              action={formAction}
              className="grid gap-3"
            >
              <input type="hidden" name="id" value={material.id} />
              <label>
                <span className={labelClass}>Material name</span>
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={material.name}
                  className={fieldClass}
                />
              </label>
              <label>
                <span className={labelClass}>Material image URL (HTTPS)</span>
                <input
                  name="imageUrl"
                  type="url"
                  inputMode="url"
                  required
                  maxLength={2048}
                  defaultValue={material.imageUrl ?? ""}
                  placeholder="Paste a public HTTPS material image URL"
                  className={fieldClass}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {pending ? "Saving…" : "Save material"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
            <form
              aria-busy={deletePending}
              action={deleteAction}
              onSubmit={(event) => {
                if (!window.confirm(`Delete "${material.name}" and its unused categories?`)) {
                  event.preventDefault();
                }
              }}
            >
              <input type="hidden" name="id" value={material.id} />
              <button
                type="submit"
                disabled={deletePending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
              >
                <Trash2 size={13} />
                {deletePending ? "Deleting…" : "Delete material"}
              </button>
            </form>
            <StatusMessage state={state} />
            <StatusMessage state={deleteState} />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
              {material.imageUrl ?? "No image URL"}
            </p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
            >
              <Pencil size={13} />
              Modify
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function CategoryRow({
  category,
  index,
}: {
  category: Category;
  index: number;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previousState: CategoryActionState, formData: FormData) => {
      const result = await updateWireCategory(previousState, formData);
      if (result.status === "success") {
        setExpanded(false);
        setEditing(false);
        router.refresh();
      }
      return result;
    },
    initialState,
  );
  useBusyIndicator(pending);
  const [deleteState, deleteAction, deletePending] = useActionState(
    async (previousState: CategoryActionState, formData: FormData) => {
      const result = await deleteWireCategory(previousState, formData);
      if (result.status === "success") {
        setExpanded(false);
        setEditing(false);
        router.refresh();
      }
      return result;
    },
    initialState,
  );
  useBusyIndicator(deletePending);
  const createEditedConfigurations = () =>
    category.configurations.map((configuration) => ({
      id: configuration.id,
      coreLabel: configuration.coreLabel ?? "",
      sizes: configuration.sizes.map((size) => ({
        id: size.id,
        sizeMm: size.sizeMm,
        defaultSaleRate:
          size.defaultSaleRate === null ? "" : String(size.defaultSaleRate),
        hsnCode: size.hsnCode ?? "",
        hasHistory: size.hasHistory,
      })),
    }));
  const [editedConfigurations, setEditedConfigurations] = useState(
    createEditedConfigurations,
  );
  const sizeCount = category.configurations.reduce(
    (total, configuration) => total + configuration.sizes.length,
    0,
  );
  const updateEditedSize = (
    configurationId: string,
    sizeId: string,
    changes: Partial<(typeof editedConfigurations)[number]["sizes"][number]>,
  ) => {
    setEditedConfigurations((current) =>
      current.map((configuration) =>
        configuration.id !== configurationId
          ? configuration
          : {
              ...configuration,
              sizes: configuration.sizes.map((size) =>
                size.id === sizeId ? { ...size, ...changes } : size,
              ),
            },
      ),
    );
  };
  const submittedEditedConfigurations = editedConfigurations.map(
    (configuration) => ({
      id: configuration.id,
      coreLabel: configuration.coreLabel,
      sizes: configuration.sizes.map(
        ({ id, sizeMm, defaultSaleRate, hsnCode }) => ({
          id,
          sizeMm,
          defaultSaleRate,
          hsnCode,
        }),
      ),
    }),
  );

  return (
    <article
      style={{ animationDelay: `${index * 55}ms` }}
      className={`group relative overflow-hidden rounded-2xl border bg-white shadow-sm transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-xl motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:bg-slate-900 ${
        editing
          ? "border-indigo-300 shadow-lg shadow-indigo-100/70 dark:border-indigo-700 dark:shadow-indigo-950/40"
          : "border-slate-200/80 hover:border-indigo-200 dark:border-slate-800 dark:hover:border-indigo-900"
      }`}
    >
      <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-sky-500 to-indigo-400" />
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`category-details-${category.id}`}
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center gap-3 p-5 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 sm:p-6 dark:hover:bg-slate-800/40"
      >
        <span className="relative grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-300">
          {category.imageUrl ? (
            <Image
              src={category.imageUrl}
              alt={`${category.name} cable`}
              fill
              unoptimized
              sizes="64px"
              className="object-cover"
            />
          ) : (
            <Package size={20} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold text-slate-950 dark:text-white">
              {category.name}
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              {category.materialName}
            </span>
          </span>
          <span className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {category.configurations.length}{" "}
              {category.configurations.length === 1 ? "core" : "cores"}
            </span>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {sizeCount} {sizeCount === 1 ? "size" : "sizes"}
            </span>
          </span>
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-slate-400 transition-transform duration-300 ${
            expanded ? "rotate-180 text-indigo-600 dark:text-indigo-300" : ""
          }`}
        />
      </button>

      <div
        id={`category-details-${category.id}`}
        aria-hidden={!expanded}
        inert={!expanded}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-5 border-t border-slate-100 p-5 sm:p-6 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-950 dark:bg-indigo-950/30">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Show this category on the website
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Turning this off hides its cores and sizes without changing inventory.
                </p>
              </div>
              <WebsiteVisibilitySwitch
                id={category.id}
                level="category"
                label={`${category.name} category`}
                isWebsiteVisible={category.isWebsiteVisible}
                parentVisible={category.materialIsWebsiteVisible}
              />
            </div>
            <form
              aria-busy={pending}
              id={`update-category-${category.id}`}
              key={category.updatedAt}
              action={formAction}
              className="space-y-5"
            >
              <input type="hidden" name="id" value={category.id} />
              <input
                type="hidden"
                name="configurations"
                value={JSON.stringify(submittedEditedConfigurations)}
              />
              {editing ? (
                <div className="grid gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-sky-50/50 p-4 sm:grid-cols-2 dark:border-indigo-950 dark:from-indigo-950/30 dark:to-slate-950/30">
                  <label>
                    <span className={labelClass}>Category / cable type</span>
                    <input
                      name="name"
                      required
                      maxLength={80}
                      defaultValue={category.name}
                      className={fieldClass}
                    />
                  </label>
                  <label>
                    <span className={labelClass}>Cable image URL (HTTPS)</span>
                    <input
                      name="imageUrl"
                      type="url"
                      inputMode="url"
                      required
                      maxLength={2048}
                      defaultValue={category.imageUrl ?? ""}
                      placeholder="Paste a public HTTPS cable image URL"
                      className={fieldClass}
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className={labelClass}>Description</span>
                    <textarea
                      name="description"
                      maxLength={300}
                      rows={2}
                      defaultValue={category.description ?? ""}
                      className={fieldClass}
                    />
                  </label>
                </div>
              ) : (
                category.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {category.description}
                  </p>
                )
              )}
              <div className="grid gap-3">
              {category.configurations.map((configuration, index) => (
                <section
                  key={`${configuration.coreLabel ?? "core"}-${index}`}
                  className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 transition-colors duration-300 hover:border-indigo-200 dark:border-slate-800 dark:from-slate-950/70 dark:to-slate-900 dark:hover:border-indigo-900"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Boxes
                        size={16}
                        className="shrink-0 text-indigo-500 dark:text-indigo-300"
                      />
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {configuration.coreLabel || "Core not specified"}
                      </h3>
                    </div>
                    <WebsiteVisibilitySwitch
                      id={configuration.id}
                      level="configuration"
                      label={`${configuration.coreLabel || "Unspecified core"} core`}
                      isWebsiteVisible={configuration.isWebsiteVisible}
                      parentVisible={
                        configuration.categoryIsWebsiteVisible &&
                        configuration.materialIsWebsiteVisible
                      }
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {configuration.sizes.map((size) => {
                      const editedSize = editedConfigurations
                        .find((item) => item.id === configuration.id)
                        ?.sizes.find((item) => item.id === size.id);
                      return editing ? (
                        <div
                          key={size.id}
                          className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-indigo-100 bg-white px-2.5 py-2 shadow-sm transition duration-200 hover:border-indigo-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
                        >
                          <label className="inline-flex items-center gap-1">
                            <Ruler size={12} className="shrink-0 text-sky-600 dark:text-sky-300" />
                            <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              Size
                            </span>
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                aria-label={`${configuration.coreLabel || "Core"} size in square millimeters`}
                                value={editedSize?.sizeMm ?? size.sizeMm}
                                disabled={size.hasHistory}
                                onChange={(event) =>
                                  updateEditedSize(configuration.id, size.id, {
                                    sizeMm: event.target.value,
                                  })
                                }
                                className="w-[4.5rem] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-indigo-950"
                              />
                          </label>
                          <label className="inline-flex items-center gap-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              ₹/m
                            </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                aria-label={`${configuration.coreLabel || "Core"} sale rate per meter`}
                                value={
                                  editedSize?.defaultSaleRate ??
                                  (size.defaultSaleRate === null
                                    ? ""
                                    : String(size.defaultSaleRate))
                                }
                                onChange={(event) =>
                                  updateEditedSize(configuration.id, size.id, {
                                    defaultSaleRate: event.target.value,
                                  })
                                }
                                placeholder="Not set"
                                className="w-[5.5rem] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-emerald-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300 dark:focus:ring-indigo-950"
                              />
                          </label>
                          <label className="inline-flex items-center gap-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              HSN
                            </span>
                              <input
                                inputMode="numeric"
                                maxLength={8}
                                aria-label={`${configuration.coreLabel || "Core"} HSN or SAC code`}
                                value={editedSize?.hsnCode ?? size.hsnCode ?? ""}
                                onChange={(event) =>
                                  updateEditedSize(configuration.id, size.id, {
                                    hsnCode: event.target.value.replace(/\D/g, "").slice(0, 8),
                                  })
                                }
                                placeholder="Not set"
                                className="w-[4.5rem] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-indigo-950"
                              />
                          </label>
                          {size.hasHistory && (
                            <span className="text-[9px] font-medium text-amber-700 dark:text-amber-300">
                              Size locked by history
                            </span>
                          )}
                          <WebsiteVisibilitySwitch
                            id={size.id}
                            level="size"
                            label={`${size.sizeMm} sq mm size`}
                            isWebsiteVisible={size.isWebsiteVisible}
                            parentVisible={
                              configuration.isWebsiteVisible &&
                              configuration.categoryIsWebsiteVisible &&
                              configuration.materialIsWebsiteVisible
                            }
                            compact
                          />
                        </div>
                      ) : (
                        <div
                          key={size.id}
                          className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-white bg-white px-2.5 py-2 text-xs shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                        >
                          <Ruler
                            size={13}
                            className="text-sky-600 dark:text-sky-300"
                          />
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {size.sizeMm} sq mm
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {size.defaultSaleRate === null
                              ? "Rate not set"
                              : `₹${size.defaultSaleRate.toFixed(2)} / m`}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-medium text-slate-500 dark:text-slate-400">
                            HSN {size.hsnCode ?? "not set"}
                          </span>
                          <WebsiteVisibilitySwitch
                            id={size.id}
                            level="size"
                            label={`${size.sizeMm} sq mm size`}
                            isWebsiteVisible={size.isWebsiteVisible}
                            parentVisible={
                              configuration.isWebsiteVisible &&
                              configuration.categoryIsWebsiteVisible &&
                              configuration.materialIsWebsiteVisible
                            }
                            compact
                          />
                        </div>
                      );
                    })}
                    {configuration.sizes.length === 0 && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        No sizes added
                      </span>
                    )}
                  </div>
                </section>
              ))}
              {category.configurations.length === 0 && (
                <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No core, size, or rate details have been added.
                </p>
              )}
              </div>
            </form>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                {!editing && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Edit category details, sizes, rates, and HSN codes in place.
                  </p>
                )}
                <div className="ml-auto flex flex-wrap justify-end gap-2">
                  {editing ? (
                    <>
                      <button
                        type="submit"
                        form={`update-category-${category.id}`}
                        disabled={pending}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md disabled:opacity-50"
                      >
                        {pending ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          setEditedConfigurations(createEditedConfigurations());
                          setEditing(false);
                        }}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setEditedConfigurations(createEditedConfigurations());
                        setEditing(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
                    >
                      <Pencil size={15} />
                      Modify category
                    </button>
                  )}
                </div>
              </div>
              <StatusMessage state={state} />

            {editing && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/70 p-3 dark:border-rose-950 dark:bg-rose-950/20">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                    Delete category
                  </p>
                  <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-400">
                    Only unused categories can be deleted. Inventory, purchase,
                    and sales history is protected.
                  </p>
                </div>
                <form
                  aria-busy={deletePending}
                  action={deleteAction}
                  onSubmit={(event) => {
                    if (
                      !window.confirm(
                        `Delete "${category.name}" and its unused configurations and sizes?`,
                      )
                    ) {
                      event.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="id" value={category.id} />
                  <button
                    type="submit"
                    disabled={deletePending}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"
                  >
                    <Trash2 size={14} />
                    {deletePending ? "Deleting…" : "Delete category"}
                  </button>
                </form>
              </div>
            )}
            {editing && <StatusMessage state={deleteState} />}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function CategoryManager({
  categories,
  materials,
}: {
  categories: Category[];
  materials: Material[];
}) {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<"materials" | "categories">(
    "categories",
  );
  const [query, setQuery] = useState("");
  const [materialFilter, setMaterialFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [materialChoice, setMaterialChoice] = useState("");
  const [configurations, setConfigurations] = useState<DraftConfiguration[]>([
    createDraftConfiguration(),
  ]);
  const [createState, createAction, createPending] = useActionState(
    createWireCategory,
    initialState,
  );
  useBusyIndicator(createPending);
  const [createMaterialState, createMaterialAction, createMaterialPending] =
    useActionState(createWireMaterial, initialState);
  useBusyIndicator(createMaterialPending);
  const coreOptions = useMemo(
    () =>
      Array.from(
        new Set(
          categories
            .flatMap((category) =>
              category.configurations.map((configuration) =>
                configuration.coreLabel?.trim(),
              ),
            )
            .filter((core): core is string => Boolean(core)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [categories],
  );
  const sizeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          categories.flatMap((category) =>
            category.configurations.flatMap((configuration) =>
              configuration.sizes.map((size) => size.sizeMm),
            ),
          ),
        ),
      ).sort((a, b) => Number(a) - Number(b)),
    [categories],
  );
  const sizeCount = categories.reduce(
    (total, category) =>
      total +
      category.configurations.reduce(
        (configTotal, configuration) =>
          configTotal + configuration.sizes.length,
        0,
      ),
    0,
  );
  const configurationCount = categories.reduce(
    (total, category) => total + category.configurations.length,
    0,
  );

  useEffect(() => {
    if (createState.status === "success") router.refresh();
  }, [createState.status, router]);
  useEffect(() => {
    if (createMaterialState.status === "success") router.refresh();
  }, [createMaterialState.status, router]);

  const filteredCategories = useMemo(
    () =>
      categories.filter((category) => {
        const searchable = [
          category.name,
          category.materialName,
          category.description ?? "",
          ...category.configurations.flatMap((configuration) => [
            configuration.coreLabel ?? "",
            ...configuration.sizes.map((size) => size.sizeMm),
          ]),
        ]
          .join(" ")
          .toLowerCase();
        const matchesQuery = searchable.includes(query.trim().toLowerCase());
        const matchesMaterial =
          materialFilter === "ALL" || category.materialName === materialFilter;
        return matchesQuery && matchesMaterial;
      }),
    [categories, materialFilter, query],
  );

  function updateConfiguration(
    index: number,
    patch: Partial<DraftConfiguration>,
  ) {
    setConfigurations((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  function updateSize(
    configurationIndex: number,
    sizeIndex: number,
    patch: Partial<DraftSize>,
  ) {
    setConfigurations((current) =>
      current.map((configuration, index) =>
        index !== configurationIndex
          ? configuration
          : {
              ...configuration,
              sizes: configuration.sizes.map((size, index2) =>
                index2 === sizeIndex ? { ...size, ...patch } : size,
              ),
            },
      ),
    );
  }

  const submittedConfigurations = configurations.map((configuration) => ({
    coreLabel:
      configuration.coreLabel === CUSTOM_VALUE
        ? configuration.customCore
        : configuration.coreLabel,
    sizes: configuration.sizes.map((size) => ({
      sizeMm: size.sizeMm === CUSTOM_VALUE ? size.customSize : size.sizeMm,
      defaultSaleRate: size.defaultSaleRate,
      hsnCode: size.hsnCode,
    })),
  }));

  return (
    <main className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-3xl border border-indigo-900/10 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-5 text-white shadow-xl shadow-indigo-950/10 sm:flex sm:items-end sm:justify-between sm:gap-6 sm:p-7">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-20 -z-10 size-64 rounded-full border-[28px] border-white/10"
        />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-300">
            Inventory management
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
            Wire categories
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">
            Manage materials, cable types, core configurations, sizes, and
            selling rates in one place.
          </p>
        </div>
        {activeSection === "categories" && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-4 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-indigo-950/20 transition duration-200 hover:-translate-y-0.5 hover:bg-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-200 sm:mt-0"
          >
            <Plus size={17} />
            Add category
          </button>
        )}
      </header>

      <div
        role="tablist"
        aria-label="Wire inventory sections"
        className="grid w-full grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-white/80 p-2 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80"
      >
        <button
          type="button"
          role="tab"
          id="wire-materials-tab"
          aria-selected={activeSection === "materials"}
          aria-controls="wire-materials-panel"
          onClick={() => setActiveSection("materials")}
          className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition duration-200 sm:px-4 ${
            activeSection === "materials"
              ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15 dark:bg-slate-700"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          <Package size={17} className="shrink-0" />
          <span>Wire Materials</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeSection === "materials"
                ? "bg-white text-slate-900"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {materials.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          id="wire-categories-tab"
          aria-selected={activeSection === "categories"}
          aria-controls="wire-categories-panel"
          onClick={() => setActiveSection("categories")}
          className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition duration-200 sm:px-4 ${
            activeSection === "categories"
              ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15 dark:bg-slate-700"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          <Boxes size={17} className="shrink-0" />
          <span>Wire Categories</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeSection === "categories"
                ? "bg-white text-slate-900"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {categories.length}
          </span>
        </button>
      </div>

      <div
        id="wire-categories-panel"
        role="tabpanel"
        aria-labelledby="wire-categories-tab"
        hidden={activeSection !== "categories"}
        className="space-y-6"
      >
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Cable categories",
            value: categories.length,
            detail: "Product families",
            icon: Package,
            tone: "indigo",
          },
          {
            label: "Wire materials",
            value: materials.length,
            detail: "Database-backed",
            icon: Boxes,
            tone: "sky",
          },
          {
            label: "Core configurations",
            value: configurationCount,
            detail: "Selectable in sales",
            icon: ChevronDown,
            tone: "violet",
          },
          {
            label: "Catalogue sizes",
            value: sizeCount,
            detail: "Size-specific rates & HSN",
            icon: Ruler,
            tone: "emerald",
          },
        ].map((metric, index) => {
          const Icon = metric.icon;
          const toneClasses = {
            indigo:
              "border-slate-200/80 bg-white text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-300",
            sky: "border-slate-200/80 bg-white text-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:text-sky-300",
            violet:
              "border-slate-200/80 bg-white text-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-violet-300",
            emerald:
              "border-slate-200/80 bg-white text-emerald-600 dark:border-slate-800 dark:bg-slate-900 dark:text-emerald-300",
          }[metric.tone];

          return (
            <article
              key={metric.label}
              style={{ animationDelay: `${index * 70}ms` }}
              className={`group relative isolate overflow-hidden rounded-2xl border p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-safe:animate-[dashboard-enter_420ms_ease-out_both] sm:p-5 ${toneClasses}`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-7 -top-8 -z-10 size-28 rounded-full border-[14px] border-current opacity-[0.06] transition-transform duration-500 group-hover:scale-125"
              />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {metric.detail}
                  </p>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-50 shadow-sm transition-transform duration-300 group-hover:scale-105 dark:bg-slate-950/70">
                  <Icon size={20} aria-hidden="true" />
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-shadow duration-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search categories</span>
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search category, material, core, or size…"
            className={`${fieldClass} pl-10`}
          />
        </label>
        <select
          value={materialFilter}
          onChange={(event) => setMaterialFilter(event.target.value)}
          aria-label="Filter by material"
          className={`${fieldClass} sm:w-56 sm:shrink-0`}
        >
          <option value="ALL">All materials</option>
          {materials.map((material) => (
            <option key={material.id} value={material.name}>
              {material.name}
            </option>
          ))}
        </select>
      </section>

      <p
        className="text-sm font-medium text-slate-600 dark:text-slate-400"
        aria-live="polite"
      >
        Showing {filteredCategories.length} of {categories.length} categories
      </p>

      {filteredCategories.length ? (
        <section className="grid auto-rows-min items-start gap-4 xl:grid-cols-2">
          {filteredCategories.map((category, index) => (
            <CategoryRow
              key={category.id}
              category={category}
              index={index}
            />
          ))}
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {categories.length ? "No matching categories" : "No wire categories yet"}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {categories.length
              ? "Try another search or material filter."
              : "Add your first category to start building the wire catalogue."}
          </p>
        </div>
      )}

      {createOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-category-title"
            className="max-h-[95dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur sm:px-7 dark:border-slate-800 dark:bg-slate-950/95">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-400">
                  Catalogue builder
                </p>
                <h2
                  id="create-category-title"
                  className="mt-1 text-xl font-bold text-slate-950 dark:text-white"
                >
                  Add wire category
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Choose a material, enter the cable type, then set core, size,
                  and rate details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form aria-busy={createPending} action={createAction} className="space-y-6 p-5 sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>Material</span>
                  <select
                    name="materialId"
                    required
                    value={materialChoice}
                    onChange={(event) => setMaterialChoice(event.target.value)}
                    className={fieldClass}
                  >
                    <option value="" disabled>
                      Select material
                    </option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Category / cable type</span>
                  <input
                    name="name"
                    required
                    maxLength={80}
                    placeholder="Enter cable type"
                    className={fieldClass}
                  />
                </label>
                <label>
                  <span className={labelClass}>Cable image URL (HTTPS, required)</span>
                  <input
                    name="imageUrl"
                    type="url"
                    inputMode="url"
                    required
                    maxLength={2048}
                    placeholder="Paste a public HTTPS cable image URL"
                    className={fieldClass}
                  />
                  <span className="mt-1 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    Use a public HTTPS image URL so customers can view the
                    product image.
                  </span>
                </label>
                <label className="sm:col-span-2">
                  <span className={labelClass}>Description (optional)</span>
                  <input
                    name="description"
                    maxLength={300}
                    placeholder="Short category description"
                    className={fieldClass}
                  />
                </label>
              </div>

              <input
                type="hidden"
                name="configurations"
                value={JSON.stringify(submittedConfigurations)}
              />
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Core, size & rate
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Core and size choices are drawn from existing catalogue
                      data. New values can be entered when needed.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfigurations((current) => [
                        ...current,
                        createDraftConfiguration(),
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950"
                  >
                    <Plus size={14} />
                    Add core
                  </button>
                </div>

                {configurations.map((configuration, configurationIndex) => (
                  <section
                    key={configurationIndex}
                    className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                          Core configuration {configurationIndex + 1}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                          Select or add a core
                        </p>
                      </div>
                      {configurations.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfigurations((current) =>
                              current.filter(
                                (_, index) => index !== configurationIndex,
                              ),
                            )
                          }
                          aria-label={`Remove core configuration ${configurationIndex + 1}`}
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>

                    <label className="mt-3 block">
                      <span className={labelClass}>Core</span>
                      <select
                        value={configuration.coreLabel}
                        onChange={(event) =>
                          updateConfiguration(configurationIndex, {
                            coreLabel: event.target.value,
                            customCore: "",
                          })
                        }
                        className={fieldClass}
                      >
                        <option value="">No core label</option>
                        {coreOptions.map((core) => (
                          <option key={core} value={core}>
                            {core}
                          </option>
                        ))}
                        <option value={CUSTOM_VALUE}>Add new core…</option>
                      </select>
                    </label>
                    {configuration.coreLabel === CUSTOM_VALUE && (
                      <label className="mt-3 block">
                        <span className={labelClass}>New core label</span>
                        <input
                          value={configuration.customCore}
                          onChange={(event) =>
                            updateConfiguration(configurationIndex, {
                              customCore: event.target.value,
                            })
                          }
                          maxLength={80}
                          placeholder="Enter core label"
                          className={fieldClass}
                        />
                      </label>
                    )}

                    <div className="mt-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Sizes and selling rates
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            updateConfiguration(configurationIndex, {
                              sizes: [
                                ...configuration.sizes,
                                {
                                  sizeMm: "",
                                  customSize: "",
                                  defaultSaleRate: "",
                                  hsnCode: "",
                                },
                              ],
                            })
                          }
                          className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                        >
                          + Add size
                        </button>
                      </div>
                      {configuration.sizes.map((size, sizeIndex) => (
                        <div
                          key={sizeIndex}
                          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end dark:border-slate-800 dark:bg-slate-950"
                        >
                          <div className="space-y-3">
                            <label>
                              <span className={labelClass}>Size (sq mm)</span>
                              <select
                                required
                                value={size.sizeMm}
                                onChange={(event) =>
                                  updateSize(configurationIndex, sizeIndex, {
                                    sizeMm: event.target.value,
                                    customSize: "",
                                  })
                                }
                                className={fieldClass}
                              >
                                <option value="" disabled>
                                  Select size
                                </option>
                                {sizeOptions.map((value) => (
                                  <option key={value} value={value}>
                                    {value} sq mm
                                  </option>
                                ))}
                                <option value={CUSTOM_VALUE}>
                                  Add new size…
                                </option>
                              </select>
                            </label>
                            {size.sizeMm === CUSTOM_VALUE && (
                              <label>
                                <span className={labelClass}>
                                  New size (sq mm)
                                </span>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  required
                                  value={size.customSize}
                                  onChange={(event) =>
                                    updateSize(configurationIndex, sizeIndex, {
                                      customSize: event.target.value,
                                    })
                                  }
                                  placeholder="Enter size"
                                  className={fieldClass}
                                />
                              </label>
                            )}
                          </div>
                          <label>
                            <span className={labelClass}>Sale rate (₹ / m)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={size.defaultSaleRate}
                              onChange={(event) =>
                                updateSize(configurationIndex, sizeIndex, {
                                  defaultSaleRate: event.target.value,
                                })
                              }
                              placeholder="Enter rate"
                              className={fieldClass}
                            />
                          </label>
                          <label>
                            <span className={labelClass}>HSN / SAC code</span>
                            <input
                              inputMode="numeric"
                              maxLength={8}
                              value={size.hsnCode}
                              onChange={(event) =>
                                updateSize(configurationIndex, sizeIndex, {
                                  hsnCode: event.target.value
                                    .replace(/\D/g, "")
                                    .slice(0, 8),
                                })
                              }
                              placeholder="4–8 digits"
                              className={fieldClass}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={configuration.sizes.length === 1}
                            onClick={() =>
                              updateConfiguration(configurationIndex, {
                                sizes: configuration.sizes.filter(
                                  (_, index) => index !== sizeIndex,
                                ),
                              })
                            }
                            aria-label="Remove size"
                            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:opacity-30 dark:border-slate-700"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>

              <StatusMessage state={createState} />
              {materials.length === 0 && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  No materials are available. Add a material to the catalogue
                  first.
                </p>
              )}
              <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-5 sm:flex-row dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPending || materials.length === 0}
                  className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-50"
                >
                  {createPending ? "Saving catalogue…" : "Save category"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      </div>

      <div
        id="wire-materials-panel"
        role="tabpanel"
        aria-labelledby="wire-materials-tab"
        hidden={activeSection !== "materials"}
        className="space-y-6"
      >
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                Material catalogue
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                Wire materials
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Add, edit, or remove materials and their database-backed image
                URLs.
              </p>
            </div>
            <form
              aria-busy={createMaterialPending}
              action={createMaterialAction}
              className="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end dark:border-indigo-950 dark:bg-indigo-950/20"
            >
              <label>
                <span className={labelClass}>New material name</span>
                <input
                  name="name"
                  required
                  maxLength={80}
                  placeholder="e.g. Copper"
                  className={fieldClass}
                />
              </label>
              <label>
                <span className={labelClass}>Image URL (HTTPS)</span>
                <input
                  name="imageUrl"
                  type="url"
                  inputMode="url"
                  required
                  maxLength={2048}
                  placeholder="Paste a public HTTPS material image URL"
                  className={fieldClass}
                />
              </label>
              <button
                type="submit"
                disabled={createMaterialPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus size={16} />
                {createMaterialPending ? "Adding…" : "Add material"}
              </button>
              <div className="sm:col-span-3">
                <StatusMessage state={createMaterialState} />
              </div>
            </form>
            {materials.length ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {materials.map((material) => (
                  <MaterialCard key={material.id} material={material} />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
                Add a material before creating its cable categories.
              </p>
            )}
          </section>
      </div>
    </main>
  );
}
