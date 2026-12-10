"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export type CategoryActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

function makeSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function validateImageUrl(value: string) {
  const imageUrl = value.trim();
  if (!imageUrl || imageUrl.length > 2048) return null;

  try {
    const parsedUrl = new URL(imageUrl);
    return parsedUrl.protocol === "https:" ? imageUrl : null;
  } catch {
    return null;
  }
}

function isPrismaCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function revalidateCatalogue() {
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath("/admin/inventory/categories");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/sales");
}

export type CatalogueVisibilityLevel =
  | "material"
  | "category"
  | "configuration"
  | "size";

export async function setCatalogueWebsiteVisibility(
  level: CatalogueVisibilityLevel,
  entityId: string,
  isWebsiteVisible: boolean,
) {
  await requirePermission("inventory.edit");
  const id = entityId.trim();
  if (!id) throw new Error("Catalogue item ID is required.");
  if (typeof isWebsiteVisible !== "boolean") {
    throw new Error("Choose whether this catalogue item is visible on the website.");
  }

  let result: { count: number };
  switch (level) {
    case "material":
      result = await prisma.wireMaterial.updateMany({
        where: { id },
        data: { isWebsiteVisible },
      });
      break;
    case "category":
      result = await prisma.wireCategory.updateMany({
        where: { id },
        data: { isWebsiteVisible },
      });
      break;
    case "configuration":
      result = await prisma.wireConfiguration.updateMany({
        where: { id },
        data: { isWebsiteVisible },
      });
      break;
    case "size":
      result = await prisma.wireSize.updateMany({
        where: { id },
        data: { isWebsiteVisible },
      });
      break;
    default:
      throw new Error("Choose a valid catalogue level.");
  }
  if (result.count !== 1) {
    throw new Error("This catalogue item no longer exists. Refresh and try again.");
  }

  revalidateCatalogue();
  return { success: true };
}

type SubmittedSize = {
  id?: string;
  sizeMm: string;
  defaultSaleRate: string;
  hsnCode: string;
};
type SubmittedConfiguration = {
  id?: string;
  coreLabel: string;
  sizes: SubmittedSize[];
};

function validSaleRate(value: string) {
  return !value || /^\d+(\.\d{1,2})?$/.test(value);
}

function validHsnCode(value: string) {
  return !value || /^\d{4,8}$/.test(value);
}

export async function createWireMaterial(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.create");
  const name = String(formData.get("name") ?? "").trim();
  const imageUrl = validateImageUrl(String(formData.get("imageUrl") ?? ""));
  if (!name || name.length > 80) {
    return { status: "error", message: "Material name must be between 1 and 80 characters." };
  }
  if (!imageUrl) {
    return { status: "error", message: "Enter a valid HTTPS image URL." };
  }
  const slug = makeSlug(name);
  if (!slug) {
    return { status: "error", message: "Material name must contain letters or numbers." };
  }

  const existing = await prisma.wireMaterial.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) {
    return { status: "error", message: "A material with this name already exists." };
  }

  try {
    await prisma.wireMaterial.create({ data: { name, slug, imageUrl } });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) {
      return { status: "error", message: "A material with this name already exists." };
    }
    throw error;
  }

  revalidateCatalogue();
  return { status: "success", message: "Material added." };
}

export async function updateWireMaterial(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.edit");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const imageUrl = validateImageUrl(String(formData.get("imageUrl") ?? ""));
  if (!id) return { status: "error", message: "Material ID is missing." };
  if (!name || name.length > 80) {
    return { status: "error", message: "Material name must be between 1 and 80 characters." };
  }
  if (!imageUrl) {
    return { status: "error", message: "Enter a valid HTTPS image URL." };
  }
  const slug = makeSlug(name);
  if (!slug) {
    return { status: "error", message: "Material name must contain letters or numbers." };
  }

  try {
    await prisma.wireMaterial.update({
      where: { id },
      data: { name, slug, imageUrl },
    });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) {
      return { status: "error", message: "A material with this name already exists." };
    }
    if (isPrismaCode(error, "P2025")) {
      return { status: "error", message: "This material no longer exists. Refresh and try again." };
    }
    throw error;
  }

  revalidateCatalogue();
  return { status: "success", message: "Material updated." };
}

export async function deleteWireMaterial(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.delete");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { status: "error", message: "Material ID is missing." };

  const material = await prisma.wireMaterial.findUnique({
    where: { id },
    include: {
      suppliers: { select: { supplierId: true } },
      categories: {
        include: {
          configurations: {
            include: {
              sizes: {
                include: {
                  _count: {
                    select: {
                      inventoryUnits: true,
                      saleItems: true,
                      purchaseItems: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!material) {
    return { status: "error", message: "This material no longer exists. Refresh and try again." };
  }
  if (material.suppliers.length > 0) {
    return {
      status: "error",
      message: "Remove this material from its supplier catalogue before deleting it.",
    };
  }
  const hasHistory = material.categories.some((category) =>
    category.configurations.some((configuration) =>
      configuration.sizes.some(
        (size) =>
          size._count.inventoryUnits > 0 ||
          size._count.saleItems > 0 ||
          size._count.purchaseItems > 0,
      ),
    ),
  );
  if (hasHistory) {
    return {
      status: "error",
      message: "This material has inventory, purchase, or sales history and cannot be deleted.",
    };
  }

  await prisma.wireMaterial.delete({ where: { id } });
  revalidateCatalogue();
  return { status: "success", message: "Material and its unused categories were deleted." };
}

export async function createWireCategory(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.create");

  const materialChoice = String(formData.get("materialId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const imageUrl = validateImageUrl(
    String(formData.get("imageUrl") ?? ""),
  );
  const rawConfigurations = String(formData.get("configurations") ?? "");

  if (!materialChoice) return { status: "error", message: "Select a material." };
  if (!name || name.length > 80) {
    return { status: "error", message: "Category name must be between 1 and 80 characters." };
  }
  if (!imageUrl) {
    return {
      status: "error",
      message: "Enter a valid HTTPS image URL.",
    };
  }
  if (description.length > 300) {
    return { status: "error", message: "Description must be 300 characters or fewer." };
  }
  const slug = makeSlug(name);
  if (!slug) return { status: "error", message: "Enter a category name containing letters or numbers." };

  let configurations: SubmittedConfiguration[];
  try {
    configurations = JSON.parse(rawConfigurations) as SubmittedConfiguration[];
  } catch {
    return { status: "error", message: "The configuration details are invalid. Please review them." };
  }

  if (!Array.isArray(configurations) || configurations.length === 0) {
    return { status: "error", message: "Add at least one type/core configuration and size." };
  }

  const seenCores = new Set<string>();
  for (const configuration of configurations) {
    const core = String(configuration.coreLabel ?? "").trim();
    const coreKey = core.toLowerCase();
    if (seenCores.has(coreKey)) {
      return { status: "error", message: `The configuration "${core || "Single core / no core label"}" is duplicated.` };
    }
    seenCores.add(coreKey);

    if (!Array.isArray(configuration.sizes) || configuration.sizes.length === 0) {
      return { status: "error", message: `Add at least one size for ${core || "the configuration"}.` };
    }

    const seenSizes = new Set<string>();
    for (const size of configuration.sizes) {
      const sizeMm = String(size.sizeMm ?? "").trim();
      const rate = String(size.defaultSaleRate ?? "").trim();
      const hsnCode = String(size.hsnCode ?? "").trim();
      if (!/^\d+(\.\d{1,2})?$/.test(sizeMm) || Number(sizeMm) <= 0) {
        return { status: "error", message: `Enter a valid positive size in Sq mm for ${core || "the configuration"}.` };
      }
      const sizeKey = Number(sizeMm).toString();
      if (seenSizes.has(sizeKey)) {
        return { status: "error", message: `Size ${sizeMm} Sq mm is repeated in the same configuration.` };
      }
      seenSizes.add(sizeKey);
      if (!validSaleRate(rate)) {
        return { status: "error", message: `Enter a valid non-negative sale rate for ${sizeMm} Sq mm.` };
      }
      if (!validHsnCode(hsnCode)) {
        return { status: "error", message: `Enter a valid 4–8 digit HSN/SAC code for ${sizeMm} Sq mm.` };
      }
    }
  }

  const material = await prisma.wireMaterial.findUnique({
    where: { id: materialChoice },
    select: { id: true },
  });
  if (!material) {
    return {
      status: "error",
      message: "The selected material no longer exists. Refresh and try again.",
    };
  }

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.wireCategory.create({
        data: {
          materialId: material.id,
          name,
          slug,
          description: description || null,
          imageUrl,
          configurations: {
            create: configurations.map((configuration, configurationIndex) => ({
              coreLabel: String(configuration.coreLabel ?? "").trim() || null,
              sortOrder: configurationIndex,
              sizes: {
                create: configuration.sizes.map((size, sizeIndex) => ({
                  sizeMm: String(size.sizeMm).trim(),
                  defaultSaleRate: String(size.defaultSaleRate ?? "").trim()
                    ? String(size.defaultSaleRate).trim()
                    : null,
                  hsnCode: String(size.hsnCode ?? "").trim() || null,
                  sortOrder: sizeIndex,
                })),
              },
            })),
          },
        },
      });
    });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) {
      return {
        status: "error",
        message:
          "This material or category already exists, or this core/size combination is duplicated.",
      };
    }
    throw error;
  }

  revalidateCatalogue();
  return { status: "success", message: "Category, configurations, sizes and sale rates have been saved." };
}

export async function updateWireCategory(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.edit");

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const imageUrl = validateImageUrl(
    String(formData.get("imageUrl") ?? ""),
  );
  const rawConfigurations = String(formData.get("configurations") ?? "");

  if (!id) return { status: "error", message: "Category ID is missing." };
  if (!name || name.length > 80) return { status: "error", message: "Enter a category name between 1 and 80 characters." };
  if (description.length > 300) return { status: "error", message: "Description must be 300 characters or fewer." };
  if (!imageUrl) {
    return {
      status: "error",
      message: "Enter a valid HTTPS image URL.",
    };
  }

  const slug = makeSlug(name);
  if (!slug) return { status: "error", message: "Category name must contain letters or numbers." };

  let submittedConfigurations: SubmittedConfiguration[];
  try {
    submittedConfigurations = JSON.parse(rawConfigurations) as SubmittedConfiguration[];
  } catch {
    return { status: "error", message: "The size and rate details are invalid. Please review them." };
  }
  if (!Array.isArray(submittedConfigurations)) {
    return { status: "error", message: "The size and rate details are invalid. Please review them." };
  }

  const category = await prisma.wireCategory.findUnique({
    where: { id },
    include: {
      configurations: {
        include: {
          sizes: {
            include: {
              _count: {
                select: {
                  inventoryUnits: true,
                  saleItems: true,
                  purchaseItems: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!category) {
    return { status: "error", message: "This category no longer exists. Refresh and try again." };
  }
  if (submittedConfigurations.length !== category.configurations.length) {
    return { status: "error", message: "Refresh the category before changing its sizes." };
  }

  const submittedConfigurationIds = new Set<string>();
  const updates: Array<{
    id: string;
    sizeMm: string;
    defaultSaleRate: string | null;
    hsnCode: string | null;
  }> = [];
  for (const configuration of category.configurations) {
    const submitted = submittedConfigurations.find(
      (item) => item.id === configuration.id,
    );
    if (
      !submitted ||
      submittedConfigurationIds.has(submitted.id ?? "") ||
      !Array.isArray(submitted.sizes) ||
      submitted.sizes.length !== configuration.sizes.length
    ) {
      return { status: "error", message: "Refresh the category before changing its sizes." };
    }
    submittedConfigurationIds.add(submitted.id!);

    const submittedSizeIds = new Set<string>();
    const seenSizes = new Set<string>();
    for (const size of configuration.sizes) {
      const edited = submitted.sizes.find((item) => item.id === size.id);
      if (!edited || submittedSizeIds.has(edited.id ?? "")) {
        return { status: "error", message: "Refresh the category before changing its sizes." };
      }
      submittedSizeIds.add(edited.id!);

      const sizeMm = String(edited.sizeMm ?? "").trim();
      const rate = String(edited.defaultSaleRate ?? "").trim();
      const hsnCode = String(edited.hsnCode ?? "").trim();
      if (!/^\d+(\.\d{1,2})?$/.test(sizeMm) || Number(sizeMm) <= 0) {
        return { status: "error", message: "Enter a valid positive size in Sq mm." };
      }
      const sizeKey = Number(sizeMm).toString();
      if (seenSizes.has(sizeKey)) {
        return { status: "error", message: `Size ${sizeMm} Sq mm is repeated in this core configuration.` };
      }
      seenSizes.add(sizeKey);
      if (!validSaleRate(rate)) {
        return { status: "error", message: `Enter a valid rate for ${sizeMm} Sq mm, or leave it blank.` };
      }
      if (!validHsnCode(hsnCode)) {
        return { status: "error", message: `Enter a valid 4–8 digit HSN/SAC code for ${sizeMm} Sq mm.` };
      }
      if (
        Number(sizeMm) !== Number(size.sizeMm) &&
        (size._count.inventoryUnits > 0 ||
          size._count.saleItems > 0 ||
          size._count.purchaseItems > 0)
      ) {
        return {
          status: "error",
          message: `${size.sizeMm.toString()} Sq mm has inventory, purchase, or sales history, so its size cannot be changed.`,
        };
      }
      updates.push({
        id: size.id,
        sizeMm,
        defaultSaleRate: rate || null,
        hsnCode: hsnCode || null,
      });
    }
  }

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.wireCategory.update({
        where: { id },
        data: { name, slug, description: description || null, imageUrl },
      });
      for (const size of updates) {
        await transaction.wireSize.update({
          where: { id: size.id },
          data: {
            sizeMm: size.sizeMm,
            defaultSaleRate: size.defaultSaleRate,
            hsnCode: size.hsnCode,
          },
        });
      }
    });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) return { status: "error", message: "A category with this name already exists for the material." };
    if (isPrismaCode(error, "P2025")) return { status: "error", message: "This category no longer exists. Refresh and try again." };
    throw error;
  }

  revalidateCatalogue();
  return { status: "success", message: "Category, sizes, rates, and HSN codes updated." };
}

export async function deleteWireCategory(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requirePermission("inventory.delete");

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { status: "error", message: "Category ID is missing." };

  const category = await prisma.wireCategory.findUnique({
    where: { id },
    include: {
      configurations: {
        include: {
          sizes: {
            include: {
              _count: {
                select: {
                  inventoryUnits: true,
                  saleItems: true,
                  purchaseItems: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!category) return { status: "error", message: "This category no longer exists. Refresh and try again." };

  const hasHistory = category.configurations.some((configuration) =>
    configuration.sizes.some(
      (size) =>
        size._count.inventoryUnits > 0 ||
        size._count.saleItems > 0 ||
        size._count.purchaseItems > 0,
    ),
  );
  if (hasHistory) {
    return {
      status: "error",
      message: "This category has inventory, purchase, or sales history. It cannot be deleted because that would affect existing records.",
    };
  }

  await prisma.wireCategory.delete({ where: { id } });
  revalidateCatalogue();
  return { status: "success", message: "Category and its unused configurations and sizes were deleted." };
}
