const db = require('../src/database/db');
const bcrypt = require('bcrypt');

async function createAdmin() {
    try {
        console.log('🚀 Starting admin user setup...');
        
        // Hash password for '_Admin.123!'
        const hashedPassword = await bcrypt.hash('_Admin.123!', 10);
        
        // =============================================
        // 1. CREATE OR UPDATE ADMIN USER
        // =============================================
        console.log('\n📝 Checking admin user...');
        
        const existingUser = await db.query(
            'SELECT id FROM users WHERE email = $1',
            ['admin@bizetitech.com']
        );
        
        let adminUserId;
        
        if (existingUser.rows.length > 0) {
            adminUserId = existingUser.rows[0].id;
            console.log('✅ Admin user already exists (ID:', adminUserId + ')');
            
            // Update password
            await db.query(
                'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE email = $2',
                [hashedPassword, 'admin@bizetitech.com']
            );
            console.log('✅ Password updated');
        } else {
            // Create new admin user
            const result = await db.query(`
                INSERT INTO users (
                    uuid, email, password_hash, first_name, last_name, 
                    department, job_title, is_active, created_at, updated_at
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                ) RETURNING id
            `, [
                'admin@bizetitech.com',
                hashedPassword,
                'System',
                'Administrator',
                'admin',
                'System Administrator'
            ]);
            
            adminUserId = result.rows[0].id;
            console.log('✅ Admin user created: admin@bizetitech.com / _Admin.123!');
            console.log('   User ID:', adminUserId);
        }
        
        // =============================================
        // 2. CREATE SYSTEM ROLES IF NOT EXISTS
        // =============================================
        console.log('\n👥 Creating system roles...');
        
        const systemRoles = [
            { name: 'system_admin', description: 'Full system access with user management', is_system_role: true },
            { name: 'procurement_manager', description: 'Manage purchasing and supplier relationships', is_system_role: true },
            { name: 'procurement_agent', description: 'Create and manage purchase orders', is_system_role: true },
            { name: 'sales_manager', description: 'Manage sales team and customer relationships', is_system_role: true },
            { name: 'sales_representative', description: 'Create and manage sales orders', is_system_role: true },
            { name: 'warehouse_manager', description: 'Manage all warehouse operations', is_system_role: true },
            { name: 'warehouse_supervisor', description: 'Supervise daily warehouse activities', is_system_role: true },
            { name: 'warehouse_operator', description: 'Perform inventory transactions', is_system_role: true },
            { name: 'logistics_manager', description: 'Manage shipments and logistics', is_system_role: true },
            { name: 'logistics_coordinator', description: 'Coordinate shipments and documentation', is_system_role: true },
            { name: 'finance_manager', description: 'Financial oversight and reporting', is_system_role: true },
            { name: 'finance_analyst', description: 'Financial analysis and reporting', is_system_role: true },
            { name: 'quality_manager', description: 'Manage quality control processes', is_system_role: true },
            { name: 'quality_inspector', description: 'Perform quality inspections', is_system_role: true },
            { name: 'customs_manager', description: 'Manage customs and compliance', is_system_role: true },
            { name: 'customs_agent', description: 'Handle customs documentation', is_system_role: true },
            { name: 'view_only', description: 'Read-only access to all modules', is_system_role: true },
        ];
        
        const roleIds = {};
        
        for (const role of systemRoles) {
            const existingRole = await db.query(
                'SELECT id FROM roles WHERE name = $1',
                [role.name]
            );
            
            if (existingRole.rows.length > 0) {
                roleIds[role.name] = existingRole.rows[0].id;
                console.log(`   ✅ Role "${role.name}" already exists`);
            } else {
                const result = await db.query(`
                    INSERT INTO roles (
                        uuid, name, description, is_system_role, is_active, created_at
                    ) VALUES (
                        uuid_generate_v4(), $1, $2, $3, true, CURRENT_TIMESTAMP
                    ) RETURNING id
                `, [role.name, role.description, role.is_system_role]);
                
                roleIds[role.name] = result.rows[0].id;
                console.log(`   ✅ Created role: ${role.name}`);
            }
        }
        
        // =============================================
        // 3. CREATE BASIC PERMISSIONS IF NOT EXISTS
        // =============================================
        console.log('\n🔐 Creating basic permissions...');
        
        const basicPermissions = [
            { module: 'dashboard', action: 'view', resource_type: 'all', description: 'View dashboard' },
            { module: 'users', action: 'view', resource_type: 'all', description: 'View users' },
            { module: 'users', action: 'manage', resource_type: 'all', description: 'Manage users' },
            { module: 'companies', action: 'view', resource_type: 'all', description: 'View companies' },
            { module: 'companies', action: 'manage', resource_type: 'all', description: 'Manage companies' },
            { module: 'products', action: 'view', resource_type: 'all', description: 'View products' },
            { module: 'products', action: 'manage', resource_type: 'all', description: 'Manage products' },
            { module: 'inventory', action: 'view', resource_type: 'all', description: 'View inventory' },
            { module: 'inventory', action: 'manage', resource_type: 'all', description: 'Manage inventory' },
            { module: 'purchase_orders', action: 'view', resource_type: 'all', description: 'View purchase orders' },
            { module: 'purchase_orders', action: 'manage', resource_type: 'all', description: 'Manage purchase orders' },
            { module: 'sales_orders', action: 'view', resource_type: 'all', description: 'View sales orders' },
            { module: 'sales_orders', action: 'manage', resource_type: 'all', description: 'Manage sales orders' },
            { module: 'shipping', action: 'view', resource_type: 'all', description: 'View shipments' },
            { module: 'shipping', action: 'manage', resource_type: 'all', description: 'Manage shipments' },
            { module: 'customs', action: 'view', resource_type: 'all', description: 'View customs declarations' },
            { module: 'customs', action: 'manage', resource_type: 'all', description: 'Manage customs declarations' },
            { module: 'invoices', action: 'view', resource_type: 'all', description: 'View invoices' },
            { module: 'invoices', action: 'manage', resource_type: 'all', description: 'Manage invoices' },
            { module: 'quality', action: 'view', resource_type: 'all', description: 'View quality checks' },
            { module: 'quality', action: 'manage', resource_type: 'all', description: 'Manage quality checks' },
            { module: 'documents', action: 'view', resource_type: 'all', description: 'View documents' },
            { module: 'documents', action: 'manage', resource_type: 'all', description: 'Manage documents' },
            { module: 'reports', action: 'view', resource_type: 'all', description: 'View reports' },
            { module: 'settings', action: 'manage', resource_type: 'all', description: 'Manage system settings' },
        ];
        
        const permissionIds = {};
        
        for (const perm of basicPermissions) {
            const existingPerm = await db.query(
                'SELECT id FROM permissions WHERE module = $1 AND action = $2 AND resource_type = $3',
                [perm.module, perm.action, perm.resource_type]
            );
            
            if (existingPerm.rows.length > 0) {
                permissionIds[`${perm.module}.${perm.action}.${perm.resource_type}`] = existingPerm.rows[0].id;
            } else {
                const result = await db.query(`
                    INSERT INTO permissions (
                        uuid, module, action, resource_type, description, created_at
                    ) VALUES (
                        uuid_generate_v4(), $1, $2, $3, $4, CURRENT_TIMESTAMP
                    ) RETURNING id
                `, [perm.module, perm.action, perm.resource_type, perm.description]);
                
                permissionIds[`${perm.module}.${perm.action}.${perm.resource_type}`] = result.rows[0].id;
            }
        }
        
        console.log(`   ✅ Created ${Object.keys(permissionIds).length} permissions`);
        
        // =============================================
        // 4. ASSIGN ALL PERMISSIONS TO SYSTEM_ADMIN ROLE
        // =============================================
        console.log('\n🔗 Assigning permissions to system_admin role...');
        
        // First, remove existing permissions for system_admin
        await db.query(
            'DELETE FROM role_permissions WHERE role_id = $1',
            [roleIds.system_admin]
        );
        
        // Assign all permissions to system_admin role
        for (const permKey in permissionIds) {
            const [module, action, resourceType] = permKey.split('.');
            
            await db.query(`
                INSERT INTO role_permissions (role_id, permission_id, granted_by, granted_at)
                VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
                ON CONFLICT (role_id, permission_id) DO NOTHING
            `, [roleIds.system_admin, permissionIds[permKey], adminUserId]);
        }
        
        console.log(`   ✅ Assigned ${Object.keys(permissionIds).length} permissions to system_admin role`);
        
        // =============================================
        // 5. ASSIGN SYSTEM_ADMIN ROLE TO ADMIN USER
        // =============================================
        console.log('\n👑 Assigning system_admin role to admin user...');
        
        // Check if role already assigned
        const existingUserRole = await db.query(
            'SELECT id FROM user_roles WHERE user_id = $1 AND role_id = $2',
            [adminUserId, roleIds.system_admin]
        );
        
        if (existingUserRole.rows.length > 0) {
            console.log('   ✅ system_admin role already assigned to admin user');
        } else {
            await db.query(`
                INSERT INTO user_roles (
                    user_id, role_id, assigned_by, assigned_at, is_active
                ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, true)
            `, [adminUserId, roleIds.system_admin, adminUserId]);
            
            console.log('   ✅ Assigned system_admin role to admin user');
        }
        
        // =============================================
        // 6. CREATE BASIC REFERENCE DATA
        // =============================================
        console.log('\n📊 Creating basic reference data...');
        
        // Create sample countries if not exists
        const countries = [
            { iso_code: 'USA', iso_code_2: 'US', name: 'United States', currency_code: 'USD' },
            { iso_code: 'GBR', iso_code_2: 'GB', name: 'United Kingdom', currency_code: 'GBP' },
            { iso_code: 'CHN', iso_code_2: 'CN', name: 'China', currency_code: 'CNY' },
            { iso_code: 'DEU', iso_code_2: 'DE', name: 'Germany', currency_code: 'EUR' },
            { iso_code: 'JPN', iso_code_2: 'JP', name: 'Japan', currency_code: 'JPY' },
            { iso_code: 'SGP', iso_code_2: 'SG', name: 'Singapore', currency_code: 'SGD' },
            { iso_code: 'AUS', iso_code_2: 'AU', name: 'Australia', currency_code: 'AUD' },
            { iso_code_2: 'CA', iso_code: 'CAN', name: 'Canada', currency_code: 'CAD' },
        ];
        
        for (const country of countries) {
            await db.query(`
                INSERT INTO countries (iso_code, iso_code_2, name, currency_code, is_active, created_at)
                VALUES ($1, $2, $3, $4, true, CURRENT_TIMESTAMP)
                ON CONFLICT (iso_code) DO NOTHING
            `, [country.iso_code, country.iso_code_2, country.name, country.currency_code]);
        }
        console.log('   ✅ Created/verified countries');
        
        // Create currencies
        const currencies = [
            { code: 'USD', name: 'US Dollar', symbol: '$', decimal_places: 2 },
            { code: 'EUR', name: 'Euro', symbol: '€', decimal_places: 2 },
            { code: 'GBP', name: 'British Pound', symbol: '£', decimal_places: 2 },
            { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', decimal_places: 2 },
            { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimal_places: 0 },
            { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', decimal_places: 2 },
            { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimal_places: 2 },
            { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', decimal_places: 2 },
        ];
        
        for (const currency of currencies) {
            await db.query(`
                INSERT INTO currencies (currency_code, currency_name, currency_symbol, decimal_places, is_active, created_at)
                VALUES ($1, $2, $3, $4, true, CURRENT_TIMESTAMP)
                ON CONFLICT (currency_code) DO NOTHING
            `, [currency.code, currency.name, currency.symbol, currency.decimal_places]);
        }
        console.log('   ✅ Created/verified currencies');
        
        // Create address types
        const addressTypes = [
            { code: 'BILLING', name: 'Billing Address' },
            { code: 'SHIPPING', name: 'Shipping Address' },
            { code: 'OFFICE', name: 'Office Address' },
            { code: 'WAREHOUSE', name: 'Warehouse Address' },
            { code: 'HOME', name: 'Home Address' },
        ];
        
        for (const type of addressTypes) {
            await db.query(`
                INSERT INTO address_types (type_code, type_name, is_active, created_at)
                VALUES ($1, $2, true, CURRENT_TIMESTAMP)
                ON CONFLICT (type_code) DO NOTHING
            `, [type.code, type.name]);
        }
        
        // Create contact types
        const contactTypes = [
            { code: 'PRIMARY', name: 'Primary Contact' },
            { code: 'BILLING', name: 'Billing Contact' },
            { code: 'TECHNICAL', name: 'Technical Contact' },
            { code: 'LOGISTICS', name: 'Logistics Contact' },
            { code: 'EMERGENCY', name: 'Emergency Contact' },
        ];
        
        for (const type of contactTypes) {
            await db.query(`
                INSERT INTO contact_types (type_code, type_name, is_active, created_at)
                VALUES ($1, $2, true, CURRENT_TIMESTAMP)
                ON CONFLICT (type_code) DO NOTHING
            `, [type.code, type.name]);
        }
        
        // Create document types
        const documentTypes = [
            { code: 'COMM_INVOICE', name: 'Commercial Invoice', category: 'sales', required: true },
            { code: 'PACKING_LIST', name: 'Packing List', category: 'shipping', required: true },
            { code: 'BL_AWB', name: 'Bill of Lading/Air Waybill', category: 'shipping', required: true },
            { code: 'CERT_ORIGIN', name: 'Certificate of Origin', category: 'customs', required: true },
            { code: 'INSURANCE_CERT', name: 'Insurance Certificate', category: 'shipping', required: false },
            { code: 'CUSTOMS_DECL', name: 'Customs Declaration', category: 'customs', required: true },
        ];
        
        for (const type of documentTypes) {
            await db.query(`
                INSERT INTO document_types (type_code, type_name, category, is_required, is_active, created_at)
                VALUES ($1, $2, $3, $4, true, CURRENT_TIMESTAMP)
                ON CONFLICT (type_code) DO NOTHING
            `, [type.code, type.name, type.category, type.required]);
        }
        
        console.log('   ✅ Created/verified reference tables');
        
        // =============================================
        // 7. VERIFICATION
        // =============================================
        console.log('\n🔍 Verification...');
        
        // Verify admin user
        const verifyUser = await db.query(
            'SELECT id, email, first_name, last_name, department FROM users WHERE id = $1',
            [adminUserId]
        );
        
        console.log('   ✅ Admin User:', verifyUser.rows[0]);
        
        // Verify roles
        const userRoles = await db.query(`
            SELECT r.name, r.description 
            FROM user_roles ur 
            JOIN roles r ON ur.role_id = r.id 
            WHERE ur.user_id = $1 AND ur.is_active = true
        `, [adminUserId]);
        
        console.log('   ✅ Assigned Roles:', userRoles.rows.map(r => r.name).join(', '));
        
        // Verify permissions count
        const permissionsCount = await db.query(`
            SELECT COUNT(*) as count
            FROM role_permissions rp
            JOIN roles r ON rp.role_id = r.id
            WHERE r.name = 'system_admin'
        `);
        
        console.log(`   ✅ Permissions assigned to system_admin: ${permissionsCount.rows[0].count}`);
        
        console.log('\n🎉 Admin setup completed successfully!');
        console.log('\n📋 Login Credentials:');
        console.log('   Email: admin@bizetitech.com');
        console.log('   Password: _Admin.123!');
        console.log('\n🚀 You can now login with full system administrator privileges.');
        
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Error during admin setup:', error);
        
        // Log detailed error
        if (error.code) {
            console.error('   Error Code:', error.code);
        }
        if (error.message) {
            console.error('   Error Message:', error.message);
        }
        if (error.stack) {
            console.error('   Stack Trace:', error.stack.split('\n')[0]);
        }
        
        process.exit(1);
    }
}

// Run the setup
createAdmin();