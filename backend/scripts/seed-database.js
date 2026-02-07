const db = require('../src/database/db');
const bcrypt = require('bcrypt');

async function seedDatabase() {
    try {
        console.log('Seeding database...');
        
        // Seed countries
        await db.query(`
            INSERT INTO countries (iso_code, iso_code_2, name, currency_code) VALUES
            ('USA', 'US', 'United States', 'USD'),
            ('GBR', 'GB', 'United Kingdom', 'GBP'),
            ('CHN', 'CN', 'China', 'CNY'),
            ('DEU', 'DE', 'Germany', 'EUR'),
            ('JPN', 'JP', 'Japan', 'JPY'),
            ('SGP', 'SG', 'Singapore', 'SGD'),
            ('AUS', 'AU', 'Australia', 'AUD'),
            ('CAN', 'CA', 'Canada', 'CAD')
            ON CONFLICT (iso_code) DO NOTHING;
        `);
        
        // Seed currencies
        await db.query(`
            INSERT INTO currencies (currency_code, currency_name, currency_symbol, decimal_places) VALUES
            ('USD', 'US Dollar', '$', 2),
            ('EUR', 'Euro', '€', 2),
            ('GBP', 'British Pound', '£', 2),
            ('CNY', 'Chinese Yuan', '¥', 2),
            ('JPY', 'Japanese Yen', '¥', 0),
            ('SGD', 'Singapore Dollar', 'S$', 2),
            ('AUD', 'Australian Dollar', 'A$', 2),
            ('CAD', 'Canadian Dollar', 'C$', 2)
            ON CONFLICT (currency_code) DO NOTHING;
        `);
        
        // Create admin user
        const hashedPassword = await bcrypt.hash('_Admin.123!', 10);
        await db.query(`
            INSERT INTO users (uuid, email, password_hash, first_name, last_name, department, is_active) 
            VALUES (
                uuid_generate_v4(),
                'admin@bizetitech.com',
                $1,
                'System',
                'Administrator',
                'admin',
                true
            ) ON CONFLICT (email) DO NOTHING;
        `, [hashedPassword]);
        
        // Get the admin user ID
        const adminResult = await db.query(
            'SELECT id FROM users WHERE email = $1',
            ['admin@bizetitech.com']
        );
        
        if (adminResult.rows.length > 0) {
            const adminId = adminResult.rows[0].id;
            
            // Seed roles
            await db.query(`
                INSERT INTO roles (uuid, name, description, is_system_role) VALUES
                (uuid_generate_v4(), 'system_admin', 'Full system access with user management', true),
                (uuid_generate_v4(), 'procurement_manager', 'Manage purchasing and supplier relationships', true),
                (uuid_generate_v4(), 'sales_manager', 'Manage sales team and customer relationships', true),
                (uuid_generate_v4(), 'warehouse_manager', 'Manage all warehouse operations', true),
                (uuid_generate_v4(), 'logistics_manager', 'Manage shipments and logistics', true),
                (uuid_generate_v4(), 'finance_manager', 'Financial oversight and reporting', true)
                ON CONFLICT (name) DO NOTHING;
            `);
            
            // Assign system_admin role to admin user
            await db.query(`
                INSERT INTO user_roles (user_id, role_id, assigned_by)
                SELECT $1, id, $1 FROM roles WHERE name = 'system_admin'
                ON CONFLICT (user_id, role_id) DO NOTHING;
            `, [adminId]);
        }

        // Seed a demo warehouse location and lot if base warehouse/product exist
        const wh = await db.query('SELECT id FROM warehouses LIMIT 1');
        const prod = await db.query('SELECT id FROM products LIMIT 1');
        if (wh.rows.length && prod.rows.length) {
            const warehouseId = wh.rows[0].id;
            const productId = prod.rows[0].id;
            await db.query(
                `INSERT INTO warehouse_locations (warehouse_id, code, name, is_active)
                 VALUES ($1, 'A1', 'Default Rack', true)
                 ON CONFLICT DO NOTHING`,
                [warehouseId]
            );
            await db.query(
                `INSERT INTO inventory_lots (product_id, warehouse_id, lot_number)
                 VALUES ($1, $2, 'LOT-001')
                 ON CONFLICT DO NOTHING`,
                [productId, warehouseId]
            );
        }
        
        console.log('✅ Database seeding completed!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding failed:', error);
        process.exit(1);
    }
}

seedDatabase();