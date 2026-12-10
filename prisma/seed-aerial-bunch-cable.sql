
DO $$
DECLARE
  v_material_id TEXT;
  v_category_id TEXT;
  v_configuration_id TEXT;
  v_core TEXT;
  v_size NUMERIC(7,2);
  v_order INTEGER;
BEGIN
  -- Create or reuse the independent material.
  INSERT INTO "WireMaterial"
    ("id", "name", "slug", "sortOrder", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'Aerial Bunch Cable',
     'aerial-bunch-cable', 3, NOW(), NOW())
  ON CONFLICT ("slug")
  DO UPDATE SET "name" = EXCLUDED."name"
  RETURNING "id" INTO v_material_id;

  -- Reuse the previously created category if it was nested
  -- under Aluminium/Aluminum. This preserves its existing sizes.
  SELECT c."id"
  INTO v_category_id
  FROM "WireCategory" c
  JOIN "WireMaterial" m ON m."id" = c."materialId"
  WHERE LOWER(c."name") = 'aerial bunch cable'
    AND LOWER(m."name") IN ('aluminium', 'aluminum')
  LIMIT 1;

  IF v_category_id IS NOT NULL THEN
    UPDATE "WireCategory"
    SET
      "materialId" = v_material_id,
      "slug" = 'aerial-bunch-cable',
      "updatedAt" = NOW()
    WHERE "id" = v_category_id;
  ELSE
    INSERT INTO "WireCategory"
      ("id", "materialId", "name", "slug", "sortOrder",
       "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, v_material_id,
       'Aerial Bunch Cable', 'aerial-bunch-cable', 1,
       NOW(), NOW())
    ON CONFLICT ("materialId", "slug")
    DO UPDATE SET "name" = EXCLUDED."name"
    RETURNING "id" INTO v_category_id;
  END IF;

  -- Create/reuse the four core configurations.
  FOREACH v_core IN ARRAY ARRAY[
    '1 Core', '2 Core', '3 Core', '4 Core'
  ]
  LOOP
    v_order := CASE v_core
      WHEN '1 Core' THEN 1
      WHEN '2 Core' THEN 2
      WHEN '3 Core' THEN 3
      ELSE 4
    END;

    INSERT INTO "WireConfiguration"
      ("id", "categoryId", "coreLabel", "sortOrder",
       "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, v_category_id, v_core,
       v_order, NOW(), NOW())
    ON CONFLICT ("categoryId", "coreLabel")
    DO UPDATE SET "sortOrder" = EXCLUDED."sortOrder"
    RETURNING "id" INTO v_configuration_id;

    -- Create/reuse the four sizes.
    FOREACH v_size IN ARRAY ARRAY[
      16, 25, 35, 50
    ]::NUMERIC[]
    LOOP
      INSERT INTO "WireSize"
        ("id", "configurationId", "sizeMm", "sortOrder", "createdAt")
      VALUES
        (gen_random_uuid()::TEXT, v_configuration_id,
         v_size,
         CASE v_size
           WHEN 16 THEN 1
           WHEN 25 THEN 2
           WHEN 35 THEN 3
           ELSE 4
         END,
         NOW())
      ON CONFLICT ("configurationId", "sizeMm")
      DO NOTHING;
    END LOOP;
  END LOOP;
END $$;
