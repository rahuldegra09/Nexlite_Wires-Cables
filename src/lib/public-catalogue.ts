import { prisma } from "@/lib/prisma";

export type PublicCategory = {
  id: string;
  name: string;
  displayName: string;
  materialName: string;
  imageUrl: string | null;
};

export type PublicProductSpecification = {
  name: string;
  value: string;
};

export type PublicProduct = {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  categoryLabel: string;
  categorySlug: string;
  categoryImageUrl: string | null;
  materialName: string;
  coreLabel: string | null;
  sizeOptions: string[];
  description: string;
  shortDescription: string;
  specifications: PublicProductSpecification[];
};

type CatalogueConfiguration = {
  id: string;
  coreLabel: string | null;
  sizes: Array<{ id: string; sizeMm: { toString(): string } }>;
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    material: { name: string };
  };
};

function formatCategoryName(name: string) {
  return name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function toPublicProduct(
  configuration: CatalogueConfiguration,
  categoryLabel: string,
): PublicProduct {
  const { category } = configuration;
  const materialName = category.material.name;
  const categoryName = formatCategoryName(category.name);
  const sizeOptions = configuration.sizes.map(({ sizeMm }) =>
    sizeMm.toString(),
  );
  const materialInCategoryName = category.name
    .toLowerCase()
    .includes(materialName.toLowerCase());
  const baseName = materialInCategoryName
    ? categoryName
    : `${materialName} ${categoryName}`;
  const name = configuration.coreLabel
    ? `${baseName} · ${configuration.coreLabel}`
    : baseName;
  const description =
    category.description?.trim() ||
    `Explore the available size options for ${name}. Contact Nexlite to confirm whether this configuration suits your application.`;

  return {
    id: configuration.id,
    slug: configuration.id,
    name,
    categoryId: category.id,
    categoryName,
    categoryLabel,
    categorySlug: category.slug,
    categoryImageUrl: category.imageUrl,
    materialName,
    coreLabel: configuration.coreLabel,
    sizeOptions,
    description,
    shortDescription: category.description?.trim() || `${materialName} · ${configuration.coreLabel ?? "Catalogue configuration"} · ${sizeOptions.length} sizes`,
    specifications: [
      { name: "Material", value: materialName },
      { name: "Cable family", value: categoryName },
      ...(configuration.coreLabel
        ? [{ name: "Configuration", value: configuration.coreLabel }]
        : []),
    ],
  };
}

export async function getPublicCatalogue() {
  const materials = await prisma.wireMaterial.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      name: true,
      isWebsiteVisible: true,
      categories: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          imageUrl: true,
          isWebsiteVisible: true,
          configurations: {
            orderBy: [{ sortOrder: "asc" }, { coreLabel: "asc" }],
            select: {
              id: true,
              coreLabel: true,
              isWebsiteVisible: true,
              sizes: {
                orderBy: [{ sortOrder: "asc" }, { sizeMm: "asc" }],
                select: {
                  id: true,
                  sizeMm: true,
                  isWebsiteVisible: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const categoryRows = materials.flatMap((material) =>
    material.isWebsiteVisible
      ? material.categories
          .filter(
            (category) =>
              category.isWebsiteVisible &&
              category.configurations.some(
                (configuration) =>
                  configuration.isWebsiteVisible &&
                  configuration.sizes.some((size) => size.isWebsiteVisible),
              ),
          )
          .map((category) => ({
            ...category,
            materialName: material.name,
          }))
      : [],
  );
  const categoryNameCounts = new Map<string, number>();

  for (const category of categoryRows) {
    const key = category.name.toLowerCase();
    categoryNameCounts.set(key, (categoryNameCounts.get(key) ?? 0) + 1);
  }

  const categories: PublicCategory[] = categoryRows.map((category) => ({
    id: category.id,
    name: category.name,
    displayName:
      (categoryNameCounts.get(category.name.toLowerCase()) ?? 0) > 1
        ? `${category.materialName} · ${formatCategoryName(category.name)}`
        : formatCategoryName(category.name),
    materialName: category.materialName,
    imageUrl: category.imageUrl,
  }));
  const categoryLabels = new Map(
    categories.map((category) => [category.id, category.displayName]),
  );
  const products = materials.flatMap((material) =>
    material.isWebsiteVisible
      ? material.categories.flatMap((category) =>
          category.isWebsiteVisible
            ? category.configurations.flatMap((configuration) => {
                const visibleSizes = configuration.sizes.filter(
                  (size) => size.isWebsiteVisible,
                );
                if (!configuration.isWebsiteVisible || visibleSizes.length === 0) {
                  return [];
                }

                return [
                  toPublicProduct(
                    {
                      ...configuration,
                      sizes: visibleSizes,
                      category: {
                        id: category.id,
                        name: category.name,
                        slug: category.slug,
                        description: category.description,
                        imageUrl: category.imageUrl,
                        material: { name: material.name },
                      },
                    },
                    categoryLabels.get(category.id) ?? category.name,
                  ),
                ];
              })
            : [],
        )
      : [],
  );

  return { categories, products };
}

export async function getPublicProductById(id: string) {
  const configuration = await prisma.wireConfiguration.findUnique({
    where: { id },
    select: {
      id: true,
      coreLabel: true,
      isWebsiteVisible: true,
      sizes: {
        where: { isWebsiteVisible: true },
        orderBy: [{ sortOrder: "asc" }, { sizeMm: "asc" }],
        select: { id: true, sizeMm: true },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          imageUrl: true,
          isWebsiteVisible: true,
          material: { select: { name: true, isWebsiteVisible: true } },
        },
      },
    },
  });

  if (
    !configuration ||
    !configuration.isWebsiteVisible ||
    !configuration.category.isWebsiteVisible ||
    !configuration.category.material.isWebsiteVisible ||
    configuration.sizes.length === 0
  ) {
    return null;
  }

  return toPublicProduct(configuration, configuration.category.name);
}
