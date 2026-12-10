
DO $$
DECLARE
  v_product_id TEXT;
BEGIN
  -- PVC: purchase by fixed-weight bags.
  INSERT INTO "PurchaseProduct"
    ("id", "name", "category", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'PVC', 'Raw Material', 1, TRUE, NOW(), NOW())
  ON CONFLICT ("name")
  DO UPDATE SET "category" = EXCLUDED."category"
  RETURNING "id" INTO v_product_id;

  INSERT INTO "PurchaseProductVariant"
    ("id", "purchaseProductId", "label", "unit", "weightPerUnitKg", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, v_product_id, '20 kg Bag', 'BAG', 20, 1, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, v_product_id, '25 kg Bag', 'BAG', 25, 2, TRUE, NOW(), NOW())
  ON CONFLICT ("purchaseProductId", "label")
  DO UPDATE SET
    "unit" = EXCLUDED."unit",
    "weightPerUnitKg" = EXCLUDED."weightPerUnitKg",
    "isActive" = TRUE;

  -- XLPE: purchase by fixed-weight bags.
  INSERT INTO "PurchaseProduct"
    ("id", "name", "category", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'XLPE', 'Raw Material', 2, TRUE, NOW(), NOW())
  ON CONFLICT ("name")
  DO UPDATE SET "category" = EXCLUDED."category"
  RETURNING "id" INTO v_product_id;

  INSERT INTO "PurchaseProductVariant"
    ("id", "purchaseProductId", "label", "unit", "weightPerUnitKg", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, v_product_id, '20 kg Bag', 'BAG', 20, 1, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, v_product_id, '25 kg Bag', 'BAG', 25, 2, TRUE, NOW(), NOW())
  ON CONFLICT ("purchaseProductId", "label")
  DO UPDATE SET
    "unit" = EXCLUDED."unit",
    "weightPerUnitKg" = EXCLUDED."weightPerUnitKg",
    "isActive" = TRUE;

  -- Copper products.
  INSERT INTO "PurchaseProduct"
    ("id", "name", "category", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'CC Copper', 'Copper Kg', 1, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, 'Copper Rod', 'Copper Kg', 2, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, 'Copper Wire', 'Copper Kg', 3, TRUE, NOW(), NOW())
  ON CONFLICT ("name")
  DO UPDATE SET "category" = EXCLUDED."category";

  -- Aluminium products.
  INSERT INTO "PurchaseProduct"
    ("id", "name", "category", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'Nalco', 'Alu Kg', 1, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, 'Alu. Rod Kg', 'Alu Kg', 2, TRUE, NOW(), NOW())
  ON CONFLICT ("name")
  DO UPDATE SET "category" = EXCLUDED."category";

  -- GI products.
  INSERT INTO "PurchaseProduct"
    ("id", "name", "category", "sortOrder", "isActive", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid()::TEXT, 'GI Strip', 'GI', 1, TRUE, NOW(), NOW()),
    (gen_random_uuid()::TEXT, 'GI Wire', 'GI', 2, TRUE, NOW(), NOW())
  ON CONFLICT ("name")
  DO UPDATE SET "category" = EXCLUDED."category";

  -- All copper and aluminium raw materials are purchased by Kg.
  FOR v_product_id IN
    SELECT "id"
    FROM "PurchaseProduct"
    WHERE "category" IN ('Copper Kg', 'Alu Kg')
  LOOP
    INSERT INTO "PurchaseProductVariant"
      ("id", "purchaseProductId", "label", "unit", "weightPerUnitKg", "sortOrder", "isActive", "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, v_product_id, 'Kg', 'KG', NULL, 1, TRUE, NOW(), NOW())
    ON CONFLICT ("purchaseProductId", "label")
    DO UPDATE SET "unit" = 'KG', "isActive" = TRUE;
  END LOOP;

  -- GI Strip and GI Wire can each be purchased by Nos. or Kg.
  FOR v_product_id IN
    SELECT "id"
    FROM "PurchaseProduct"
    WHERE "category" = 'GI'
  LOOP
    INSERT INTO "PurchaseProductVariant"
      ("id", "purchaseProductId", "label", "unit", "weightPerUnitKg", "sortOrder", "isActive", "createdAt", "updatedAt")
    VALUES
      (gen_random_uuid()::TEXT, v_product_id, 'Nos.', 'NOS', NULL, 1, TRUE, NOW(), NOW()),
      (gen_random_uuid()::TEXT, v_product_id, 'Kg', 'KG', NULL, 2, TRUE, NOW(), NOW())
    ON CONFLICT ("purchaseProductId", "label")
    DO UPDATE SET "unit" = EXCLUDED."unit", "isActive" = TRUE;
  END LOOP;
END $$;
