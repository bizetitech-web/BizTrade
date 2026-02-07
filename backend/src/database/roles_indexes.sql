-- Add unique index on lower(name) to enforce case-insensitive uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_name_lower ON roles (LOWER(name));

-- Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_roles_is_system_role ON roles (is_system_role);
CREATE INDEX IF NOT EXISTS idx_roles_is_active ON roles (is_active);

-- Ensure role_permissions has index for role lookups
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions (role_id);
