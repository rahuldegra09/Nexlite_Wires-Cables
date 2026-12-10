-- Adds Aerial Bunch Cable to the Aluminium material catalogue.
-- Safe to run more than once: existing category/configuration/size rows are reused.
-- Does not delete or overwrite stock, sales, purchase, or configured selling rates.

DO $$
DECLARE
  v_material_id TEXT;
  v_category_id TEXT;
  v_configuration_id TEXT;
  v_core_label TEXT;
  v_size NUMERIC(7, 2);
  v_core_order INTEGER;
  v_size_order INTEGER;
BEGIN
  SELECT "id"
    INTO v_material_id
  FROM "WireMaterial"
  WHERE LOWER("name") IN ('aluminium', 'aluminum')
  ORDER BY CASE WHEN LOWER("name") = 'aluminium' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_material_id IS NULL THEN
    INSERT INTO "WireMaterial"
      ("id", "name", "slug", "sortOrder", "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, 'Aluminium', 'aluminium', 2, NOW(), NOW())
    RETURNING "id" INTO v_material_id;
  END IF;

  INSERT INTO "WireCategory"
    ("id", "materialId", "name", "slug", "description", "sortOrder", "createdAt", "updatedAt")
  VALUES
    (
      gen_random_uuid()::TEXT,
      v_material_id,
      'Aerial Bunch Cable',
      'aerial-bunch-cable',
      'Aerial Bunch Cable with 1 Core, 2 Core, 3 Core and 4 Core variants.',
      90,
      NOW(),
      NOW()
    )
  ON CONFLICT ("materialId", "slug")
  DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "sortOrder" = EXCLUDED."sortOrder",
    "updatedAt" = NOW()
  RETURNING "id" INTO v_category_id;

  FOREACH v_core_label IN ARRAY ARRAY['1 Core', '2 Core', '3 Core', '4 Core']
  LOOP
    v_core_order := CASE v_core_label
      WHEN '1 Core' THEN 1
      WHEN '2 Core' THEN 2
      WHEN '3 Core' THEN 3
      ELSE 4
    END;

    INSERT INTO "WireConfiguration"
      ("id", "categoryId", "coreLabel", "sortOrder", "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, v_category_id, v_core_label, v_core_order, NOW(), NOW())
    ON CONFLICT ("categoryId", "coreLabel")
    DO UPDATE SET
      "sortOrder" = EXCLUDED."sortOrder",
      "updatedAt" = NOW()
    RETURNING "id" INTO v_configuration_id;

    v_size_order := 0;
    FOREACH v_size IN ARRAY ARRAY[16, 25, 35, 50]::NUMERIC[]
    LOOP
      v_size_order := v_size_order + 1;

      INSERT INTO "WireSize"
        ("id", "configurationId", "sizeMm", "sortOrder", "createdAt")
      VALUES
        (
          gen_random_uuid()::TEXT,
          v_configuration_id,
          v_size,
          v_size_order,
          NOW()
        )
      ON CONFLICT ("configurationId", "sizeMm")
      DO NOTHING;
    END LOOP;
  END LOOP;
END $$;
