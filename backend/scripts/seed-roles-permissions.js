const db = require('../src/database/db');

async function seedRolesPermissions() {
  try {
    console.log('Seeding roles.manage permission and assigning to system_admin...');

    // Ensure permission exists (avoid is_active if the column is not present)
    await db.query(`
      INSERT INTO permissions (module, action, resource_type, description)
      VALUES ('roles', 'manage', 'all', 'Manage roles and permissions')
      ON CONFLICT (module, action, resource_type) DO NOTHING;
    `);

    // Get permission id
    const permRes = await db.query(`SELECT id FROM permissions WHERE module = 'roles' AND action = 'manage' AND resource_type = 'all' LIMIT 1`);
    if (permRes.rows.length === 0) {
      throw new Error('Failed to ensure roles.manage permission');
    }
    const permissionId = permRes.rows[0].id;

    // Get system_admin role id
    const roleRes = await db.query(`SELECT id FROM roles WHERE name = 'system_admin' LIMIT 1`);
    if (roleRes.rows.length === 0) {
      throw new Error('system_admin role not found');
    }
    const roleId = roleRes.rows[0].id;

    // Assign permission to system_admin (schema may not have is_active column)
    await db.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      VALUES ($1, $2)
      ON CONFLICT (role_id, permission_id) DO NOTHING;
    `, [roleId, permissionId]);

    console.log('✅ roles.manage permission ensured and assigned to system_admin');
    process.exit(0);
  } catch (err) {
    console.error('Seeding roles.permissions error:', err);
    process.exit(1);
  }
}

seedRolesPermissions();
