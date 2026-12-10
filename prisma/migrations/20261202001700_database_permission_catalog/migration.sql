CREATE TABLE "PermissionDefinition" (
    "key" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "moduleLabel" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "PermissionDefinition_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "PermissionDefinition_module_sortOrder_idx"
ON "PermissionDefinition"("module", "sortOrder");

INSERT INTO "PermissionDefinition" ("key", "module", "moduleLabel", "label", "sortOrder")
VALUES
    ('dashboard.view', 'dashboard', 'Dashboard', 'View Dashboard', 10),
    ('sales.view', 'sales', 'Sales', 'View Sales', 20),
    ('sales.create', 'sales', 'Sales', 'Create Sales and Quotations', 21),
    ('sales.edit', 'sales', 'Sales', 'Edit Sales', 22),
    ('sales.delete', 'sales', 'Sales', 'Delete Sales', 23),
    ('purchases.view', 'purchases', 'Purchases', 'View Purchases', 30),
    ('purchases.create', 'purchases', 'Purchases', 'Create Purchases', 31),
    ('purchases.edit', 'purchases', 'Purchases', 'Edit Purchases and Catalogue', 32),
    ('purchases.delete', 'purchases', 'Purchases', 'Delete Purchases and Catalogue Items', 33),
    ('inventory.view', 'inventory', 'Inventory', 'View Inventory', 40),
    ('inventory.create', 'inventory', 'Inventory', 'Receive or Create Stock', 41),
    ('inventory.edit', 'inventory', 'Inventory', 'Edit Inventory', 42),
    ('inventory.delete', 'inventory', 'Inventory', 'Delete Inventory', 43),
    ('inventory.adjust', 'inventory', 'Inventory', 'Adjust Stock and Process Scrap', 44),
    ('suppliers.view', 'suppliers', 'Suppliers', 'View Suppliers', 50),
    ('suppliers.create', 'suppliers', 'Suppliers', 'Create Suppliers', 51),
    ('suppliers.edit', 'suppliers', 'Suppliers', 'Edit Suppliers', 52),
    ('suppliers.delete', 'suppliers', 'Suppliers', 'Delete Suppliers', 53),
    ('customers.view', 'customers', 'Customers', 'View Customers', 60),
    ('customers.create', 'customers', 'Customers', 'Create Customers', 61),
    ('customers.edit', 'customers', 'Customers', 'Edit Customers', 62),
    ('customers.delete', 'customers', 'Customers', 'Delete Customers', 63),
    ('reports.view', 'reports', 'Reports', 'View Reports', 70),
    ('reports.export', 'reports', 'Reports', 'Export Reports', 71),
    ('salary.payroll.view', 'salary', 'Salary', 'View Salary Dashboard and Register', 80),
    ('salary.payroll.create', 'salary', 'Salary', 'Generate Payroll', 81),
    ('salary.payroll.edit', 'salary', 'Salary', 'Edit Payroll Records', 82),
    ('salary.payroll.pay', 'salary', 'Salary', 'Record Salary Payments and Advances', 83),
    ('salary.attendance.view', 'salary', 'Salary', 'View Attendance', 84),
    ('salary.attendance.edit', 'salary', 'Salary', 'Record and Edit Attendance', 85),
    ('salary.employees.view', 'salary', 'Salary', 'View Employees', 86),
    ('salary.employees.create', 'salary', 'Salary', 'Create Employees', 87),
    ('salary.employees.edit', 'salary', 'Salary', 'Edit Employees', 88),
    ('salary.employees.delete', 'salary', 'Salary', 'Deactivate Employees', 89),
    ('profile.view', 'profile', 'Company Profile', 'View Company Profile', 90),
    ('profile.edit', 'profile', 'Company Profile', 'Edit Company Profile', 91),
    ('users.view', 'users', 'User Management', 'View User Accounts', 100),
    ('users.create', 'users', 'User Management', 'Create User Accounts', 101),
    ('users.edit', 'users', 'User Management', 'Edit User Accounts', 102),
    ('users.disable', 'users', 'User Management', 'Enable or Disable User Accounts', 103),
    ('users.permissions', 'users', 'User Management', 'Manage User Permissions', 104),
    ('users.password', 'users', 'User Management', 'Reset User Passwords', 105),
    ('users.sessions', 'users', 'User Management', 'Revoke User Sessions', 106);

INSERT INTO "UserPermission" ("id", "userId", "key", "allowed", "createdAt", "updatedAt")
SELECT
    'migration_' || md5("User"."id" || ':' || defaults."key"),
    "User"."id",
    defaults."key",
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "User"
CROSS JOIN (
    VALUES
        ('STAFF', 'dashboard.view'),
        ('STAFF', 'sales.view'),
        ('STAFF', 'sales.create'),
        ('STAFF', 'purchases.view'),
        ('STAFF', 'inventory.view'),
        ('STAFF', 'suppliers.view'),
        ('STAFF', 'customers.view'),
        ('STAFF', 'reports.view'),
        ('MANAGER', 'dashboard.view'),
        ('MANAGER', 'sales.view'),
        ('MANAGER', 'sales.create'),
        ('MANAGER', 'sales.edit'),
        ('MANAGER', 'purchases.view'),
        ('MANAGER', 'purchases.create'),
        ('MANAGER', 'purchases.edit'),
        ('MANAGER', 'inventory.view'),
        ('MANAGER', 'inventory.create'),
        ('MANAGER', 'inventory.edit'),
        ('MANAGER', 'inventory.adjust'),
        ('MANAGER', 'suppliers.view'),
        ('MANAGER', 'suppliers.create'),
        ('MANAGER', 'suppliers.edit'),
        ('MANAGER', 'customers.view'),
        ('MANAGER', 'customers.create'),
        ('MANAGER', 'customers.edit'),
        ('MANAGER', 'reports.view'),
        ('MANAGER', 'reports.export')
) AS defaults("role", "key")
WHERE "User"."role" = defaults."role"
  AND NOT EXISTS (
      SELECT 1
      FROM "UserPermission"
      WHERE "UserPermission"."userId" = "User"."id"
        AND "UserPermission"."key" = defaults."key"
  );

ALTER TABLE "UserPermission"
ADD CONSTRAINT "UserPermission_key_fkey"
FOREIGN KEY ("key") REFERENCES "PermissionDefinition"("key")
ON DELETE CASCADE ON UPDATE CASCADE;
