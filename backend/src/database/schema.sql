-- =============================================
-- COMPLETE IMPORT/EXPORT MANAGEMENT SYSTEM SCHEMA (PostgreSQL)
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create ENUM types for PostgreSQL
CREATE TYPE uom_type_enum AS ENUM ('length', 'weight', 'volume', 'quantity', 'time', 'other');
CREATE TYPE document_category_enum AS ENUM ('purchase', 'sales', 'shipping', 'customs', 'compliance', 'financial');
CREATE TYPE user_department_enum AS ENUM ('procurement', 'sales', 'logistics', 'warehouse', 'finance', 'management', 'admin');
CREATE TYPE employee_department_enum AS ENUM ('procurement', 'sales', 'logistics', 'warehouse', 'finance', 'hr', 'management', 'operations');
CREATE TYPE employment_type_enum AS ENUM ('full_time', 'part_time', 'contract', 'temporary');
CREATE TYPE work_location_enum AS ENUM ('head_office', 'warehouse', 'remote', 'branch');
CREATE TYPE company_type_enum AS ENUM ('supplier', 'customer', 'carrier', 'both', 'individual', 'operator', 'owner', 'other');
CREATE TYPE company_status_enum AS ENUM ('prospect', 'active', 'suspended', 'inactive');
CREATE TYPE customer_tier_enum AS ENUM ('platinum', 'gold', 'silver', 'bronze');
CREATE TYPE industry_enum AS ENUM ('retail', 'healthcare', 'technology', 'manufacturing', 'government', 'other');
CREATE TYPE supplier_type_enum AS ENUM ('manufacturer', 'distributor', 'wholesaler', 'broker', 'agent');
CREATE TYPE carrier_type_enum AS ENUM ('airline', 'shipping_line', 'trucking', 'courier', 'freight_forwarder', 'broker');
CREATE TYPE address_purpose_enum AS ENUM ('home', 'work', 'emergency', 'other');
CREATE TYPE leave_type_enum AS ENUM ('vacation', 'sick', 'personal', 'maternity', 'paternity', 'unpaid');
CREATE TYPE leave_status_enum AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE transaction_type_enum AS ENUM ('purchase_receipt', 'sales_shipment', 'stock_adjustment', 'stock_transfer', 'return_in', 'return_out');
CREATE TYPE reference_type_enum AS ENUM ('purchase_order', 'sales_order', 'adjustment', 'transfer');
CREATE TYPE approval_status_enum AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE adjustment_type_enum AS ENUM ('correction', 'damage', 'theft', 'expiry', 'cycle_count');
CREATE TYPE adjustment_status_enum AS ENUM ('draft', 'submitted', 'approved', 'rejected', 'processed');
CREATE TYPE reservation_status_enum AS ENUM ('reserved', 'confirmed', 'released', 'expired');
CREATE TYPE quotation_status_enum AS ENUM ('draft', 'sent', 'accepted', 'rejected', 'expired', 'converted');
CREATE TYPE po_status_enum AS ENUM ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'sent', 'confirmed', 'partially_received', 'completed', 'cancelled');
CREATE TYPE po_priority_enum AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE so_status_enum AS ENUM ('draft', 'submitted', 'credit_check', 'approved', 'rejected', 'confirmed', 'picked', 'shipped', 'delivered', 'invoiced', 'paid', 'cancelled');
CREATE TYPE so_priority_enum AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE invoice_type_enum AS ENUM ('sales', 'purchase', 'expense', 'credit_note', 'debit_note');
CREATE TYPE entity_type_enum AS ENUM ('sales_order', 'purchase_order', 'expense_claim');
CREATE TYPE invoice_status_enum AS ENUM ('draft', 'issued', 'sent', 'paid', 'overdue', 'cancelled', 'partially_paid');
CREATE TYPE payment_method_enum AS ENUM ('cash', 'bank_transfer', 'credit_card', 'check', 'digital_wallet');
CREATE TYPE payment_status_enum AS ENUM ('pending', 'completed', 'failed', 'cancelled');
CREATE TYPE shipping_method_enum AS ENUM ('sea', 'air', 'land', 'courier');
CREATE TYPE shipment_status_enum AS ENUM ('booked', 'in_transit', 'at_port', 'customs_clearance', 'delivered');
CREATE TYPE transport_mode_enum AS ENUM ('air', 'sea', 'land', 'multimodal');
CREATE TYPE cost_type_enum AS ENUM ('freight', 'insurance', 'duty', 'tax', 'handling', 'brokerage');
CREATE TYPE declaration_type_enum AS ENUM ('import', 'export');
CREATE TYPE declaration_status_enum AS ENUM ('draft', 'filed', 'under_review', 'approved', 'rejected', 'paid');
CREATE TYPE check_type_enum AS ENUM ('pre_shipment', 'post_delivery', 'random', 'complaint');
CREATE TYPE quality_status_enum AS ENUM ('passed', 'failed', 'conditional');
CREATE TYPE item_status_enum AS ENUM ('passed', 'failed');
CREATE TYPE document_status_enum AS ENUM ('draft', 'issued', 'approved', 'rejected', 'archived');
CREATE TYPE template_type_enum AS ENUM ('html', 'pdf', 'word', 'excel');
CREATE TYPE claim_status_enum AS ENUM ('draft', 'submitted', 'approved', 'rejected', 'paid');
CREATE TYPE claim_payment_method_enum AS ENUM ('cash', 'bank_transfer', 'company_credit_card', 'reimbursement');
CREATE TYPE workflow_document_type_enum AS ENUM ('purchase_order', 'sales_order', 'inventory_adjustment');
CREATE TYPE approval_order_enum AS ENUM ('sequential', 'parallel');
CREATE TYPE request_status_enum AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE approval_action_enum AS ENUM ('approved', 'rejected', 'returned');
CREATE TYPE notification_type_enum AS ENUM ('info', 'warning', 'error', 'success', 'approval');
CREATE TYPE setting_type_enum AS ENUM ('string', 'number', 'boolean', 'json');

-- =============================================
-- 1. MASTER REFERENCE TABLES
-- =============================================

CREATE TABLE countries (
    id BIGSERIAL PRIMARY KEY,
    iso_code VARCHAR(3) UNIQUE NOT NULL,
    iso_code_2 VARCHAR(2) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    phone_code VARCHAR(10),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_iso_code ON countries(iso_code);

CREATE TABLE currencies (
    id BIGSERIAL PRIMARY KEY,
    currency_code VARCHAR(3) UNIQUE NOT NULL,
    currency_name VARCHAR(100) NOT NULL,
    currency_symbol VARCHAR(10),
    decimal_places INT DEFAULT 2,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_currency_code ON currencies(currency_code);

CREATE TABLE units_of_measure (
    id BIGSERIAL PRIMARY KEY,
    uom_code VARCHAR(20) UNIQUE NOT NULL,
    uom_name VARCHAR(100) NOT NULL,
    uom_type uom_type_enum NOT NULL,
    conversion_factor DECIMAL(15,6) DEFAULT 1.0,
    base_uom_id BIGINT REFERENCES units_of_measure(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_uom_type ON units_of_measure(uom_type);

CREATE TABLE address_types (
    id BIGSERIAL PRIMARY KEY,
    type_code VARCHAR(50) UNIQUE NOT NULL,
    type_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE contact_types (
    id BIGSERIAL PRIMARY KEY,
    type_code VARCHAR(50) UNIQUE NOT NULL,
    type_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE document_types (
    id BIGSERIAL PRIMARY KEY,
    type_code VARCHAR(50) UNIQUE NOT NULL,
    type_name VARCHAR(100) NOT NULL,
    description TEXT,
    category document_category_enum NOT NULL,
    is_required BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payment_terms (
    id BIGSERIAL PRIMARY KEY,
    term_code VARCHAR(50) UNIQUE NOT NULL,
    term_name VARCHAR(100) NOT NULL,
    description TEXT,
    net_days INT DEFAULT 0,
    discount_days INT DEFAULT 0,
    discount_percentage DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE incoterms (
    id BIGSERIAL PRIMARY KEY,
    incoterm_code VARCHAR(10) UNIQUE NOT NULL,
    incoterm_name VARCHAR(100) NOT NULL,
    description TEXT,
    risk_transfer_point VARCHAR(255),
    cost_responsibility VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- 2. USER MANAGEMENT & AUTHENTICATION
-- =============================================

CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(50),
    avatar_url VARCHAR(500),
    department user_department_enum NOT NULL,
    job_title VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP NULL,
    must_change_password BOOLEAN DEFAULT FALSE,
    login_attempts INT DEFAULT 0,
    locked_until TIMESTAMP NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_active_deleted ON users(is_active, is_deleted);

CREATE TABLE user_sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    session_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- 13. PROFILE MANAGEMENT TABLES
-- =============================================

CREATE TABLE user_preferences (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        theme VARCHAR(20) DEFAULT 'system',
        language VARCHAR(10) DEFAULT 'en',
        notifications_enabled BOOLEAN DEFAULT TRUE,
        email_notifications BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id)
);

CREATE TABLE login_history (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        ip_address VARCHAR(45),
        user_agent TEXT,
        login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        logout_at TIMESTAMP NULL,
        session_duration INT NULL
);

-- Add optional profile columns to users if they don't already exist
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS phone_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS department user_department_enum,
    ADD COLUMN IF NOT EXISTS job_title VARCHAR(100);


CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);

-- =============================================
-- 3. ROLE-BASED ACCESS CONTROL (RBAC)
-- =============================================

CREATE TABLE roles (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    is_system_role BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_roles_system_role ON roles(is_system_role);

CREATE TABLE permissions (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50) DEFAULT 'own',
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (module, action, resource_type)
);

CREATE TABLE user_roles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by BIGINT REFERENCES users(id),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE (user_id, role_id)
);

CREATE INDEX idx_user_roles_user_active ON user_roles(user_id, is_active);

CREATE TABLE role_permissions (
    id BIGSERIAL PRIMARY KEY,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_by BIGINT REFERENCES users(id),
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (role_id, permission_id)
);

-- =============================================
-- 4. NORMALIZED ADDRESS & CONTACT MANAGEMENT
-- =============================================

CREATE TABLE addresses (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    address_type_id BIGINT NOT NULL REFERENCES address_types(id),
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state_province VARCHAR(100),
    postal_code VARCHAR(20),
    country_id BIGINT NOT NULL REFERENCES countries(id),
    is_primary BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_addresses_country_city ON addresses(country_id, city);

CREATE TABLE contacts (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    contact_type_id BIGINT NOT NULL REFERENCES contact_types(id),
    salutation VARCHAR(20),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    position VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    mobile VARCHAR(50),
    is_primary BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_contacts_email ON contacts(email);

-- =============================================
-- 5. EMPLOYEE MANAGEMENT
-- =============================================

CREATE TABLE employees (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    user_id BIGINT UNIQUE REFERENCES users(id),
    employee_id VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    mobile VARCHAR(50),
    department employee_department_enum NOT NULL,
    job_title VARCHAR(100) NOT NULL,
    employment_type employment_type_enum DEFAULT 'full_time',
    hire_date DATE NOT NULL,
    termination_date DATE NULL,
    manager_id BIGINT REFERENCES employees(id),
    salary DECIMAL(12,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    work_location work_location_enum DEFAULT 'head_office',
    government_id VARCHAR(100),
    tax_id VARCHAR(100),
    bank_account_number VARCHAR(100),
    bank_name VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_employees_employee_id ON employees(employee_id);
CREATE INDEX idx_employees_department_status ON employees(department, is_active);

-- Backfill and enforce one-to-one relationship between employees and users
-- Populate missing user_id by matching emails (case-insensitive)
UPDATE employees e
SET user_id = u.id
FROM users u
WHERE e.user_id IS NULL
  AND lower(trim(u.email)) = lower(trim(e.email));

-- Add unique constraint on user_id if not present
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE c.contype = 'u'
          AND t.relname = 'employees'
          AND array_to_string(c.conkey, ',')::text LIKE '%user_id%'
    ) THEN
        ALTER TABLE employees ADD CONSTRAINT employees_user_id_unique UNIQUE (user_id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping add unique constraint on employees.user_id: %', SQLERRM;
END$$;

-- Remove duplicated identity/contact columns from employees and rely on users table
DO $$
BEGIN
    -- drop email (was UNIQUE) and other identity columns if they exist
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='email') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS email CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='first_name') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS first_name CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='last_name') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS last_name CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employees' AND column_name='phone') THEN
        ALTER TABLE employees DROP COLUMN IF EXISTS phone CASCADE;
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping drop identity columns on employees: %', SQLERRM;
END$$;

-- Add foreign key constraint on user_id if not present
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_name = 'employees'
          AND kcu.column_name = 'user_id'
    ) THEN
        ALTER TABLE employees ADD CONSTRAINT employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping add foreign key on employees.user_id: %', SQLERRM;
END$$;

CREATE TABLE employee_addresses (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    address_id BIGINT NOT NULL REFERENCES addresses(id) ON DELETE CASCADE,
    address_purpose address_purpose_enum DEFAULT 'home',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (employee_id, address_id)
);

CREATE TABLE employee_contacts (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    contact_id BIGINT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    relationship VARCHAR(100),
    is_emergency_contact BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (employee_id, contact_id)
);

CREATE TABLE employee_leave (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    employee_id BIGINT NOT NULL REFERENCES employees(id),
    leave_type leave_type_enum NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INT NOT NULL,
    status leave_status_enum DEFAULT 'pending',
    reason TEXT,
    approved_by BIGINT REFERENCES employees(id),
    approved_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_employee_leave ON employee_leave(employee_id, start_date);

-- =============================================
-- 6. UNIFIED COMPANY MANAGEMENT
-- =============================================

CREATE TABLE companies (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    company_code VARCHAR(100) UNIQUE NOT NULL,
    legal_name VARCHAR(255) NOT NULL,
    trading_name VARCHAR(255),
    company_type company_type_enum NOT NULL,
    business_registration_number VARCHAR(100),
    tax_id VARCHAR(100),
    vat_number VARCHAR(100),
    year_established INT,
    website VARCHAR(500),
    primary_currency_id BIGINT NOT NULL REFERENCES currencies(id),
    payment_term_id BIGINT REFERENCES payment_terms(id),
    incoterm_id BIGINT REFERENCES incoterms(id),
    status company_status_enum DEFAULT 'prospect',
    is_approved BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_individual BOOLEAN DEFAULT FALSE,
    date_of_birth DATE,
    gender VARCHAR(50),
    personal_id_type VARCHAR(100),
    personal_id_number VARCHAR(150),
    occupation VARCHAR(100),
    marital_status VARCHAR(100),
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id),
    approved_by BIGINT REFERENCES users(id),
    approved_at TIMESTAMP NULL
);

CREATE INDEX idx_companies_company_code ON companies(company_code);
CREATE INDEX idx_companies_company_type ON companies(company_type, status);

-- Customer-specific information
CREATE TABLE customer_details (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    customer_tier customer_tier_enum DEFAULT 'bronze',
    industry industry_enum NOT NULL,
    credit_limit DECIMAL(15,2) DEFAULT 0,
    current_balance DECIMAL(15,2) DEFAULT 0,
    total_credit_used DECIMAL(15,2) DEFAULT 0,
    account_manager_id BIGINT REFERENCES employees(id),
    is_credit_approved BOOLEAN DEFAULT FALSE,
    credit_approved_by BIGINT REFERENCES users(id),
    credit_approved_at TIMESTAMP NULL,
    preferred_shipping_method shipping_method_enum
);

CREATE INDEX idx_customer_details_tier ON customer_details(customer_tier);
CREATE INDEX idx_customer_details_credit_limit ON customer_details(credit_limit);

-- Supplier-specific information
CREATE TABLE supplier_details (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    supplier_type supplier_type_enum NOT NULL,
    quality_rating INT DEFAULT 0,
    reliability_rating INT DEFAULT 0,
    on_time_delivery_rate DECIMAL(5,2) DEFAULT 0,
    accepted_incoterms JSONB,
    minimum_order_value DECIMAL(12,2) DEFAULT 0,
    lead_time_days INT DEFAULT 0,
    preferred_transport_mode transport_mode_enum
);

CREATE INDEX idx_supplier_details_type ON supplier_details(supplier_type);
CREATE INDEX idx_supplier_details_quality_rating ON supplier_details(quality_rating);

-- Carrier-specific information
CREATE TABLE carrier_details (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    carrier_type carrier_type_enum NOT NULL,
    services_offered TEXT[],
    iata_code VARCHAR(20),
    fmc_license VARCHAR(100),
    performance_rating INT DEFAULT 0,
    reliability_rating INT DEFAULT 0,
    emergency_contact VARCHAR(255),
    emergency_phone VARCHAR(50)
);

CREATE INDEX idx_carrier_details_type ON carrier_details(carrier_type);

CREATE TABLE company_addresses (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    address_id BIGINT NOT NULL REFERENCES addresses(id) ON DELETE CASCADE,
    is_default_billing BOOLEAN DEFAULT FALSE,
    is_default_shipping BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (company_id, address_id)
);

CREATE TABLE company_contacts (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    contact_id BIGINT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    department VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (company_id, contact_id)
);

-- =============================================
-- 7. PRODUCT & CATEGORY MANAGEMENT
-- =============================================

CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    parent_id BIGINT REFERENCES categories(id),
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_categories_parent ON categories(parent_id);

CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id BIGINT REFERENCES categories(id),
    primary_uom_id BIGINT NOT NULL REFERENCES units_of_measure(id),
    weight_uom_id BIGINT REFERENCES units_of_measure(id),
    volume_uom_id BIGINT REFERENCES units_of_measure(id),
    country_of_origin_id BIGINT REFERENCES countries(id),
    hscode VARCHAR(20),
    weight_per_unit DECIMAL(10,3) DEFAULT 0,
    volume_per_unit DECIMAL(10,3) DEFAULT 0,
    shelf_life_days INT,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_category ON products(category_id, is_active);

-- Ensure pricing and carton fields exist; used by price history trigger
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS default_units_per_carton INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS price_change_reason TEXT;
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS updated_by BIGINT REFERENCES users(id);

CREATE TABLE product_attributes (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    attribute_name VARCHAR(100) NOT NULL,
    attribute_value TEXT NOT NULL,
    attribute_type VARCHAR(20) DEFAULT 'text',
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_product_attributes ON product_attributes(product_id, attribute_name);

-- =============================================
-- 8. WAREHOUSE & INVENTORY MANAGEMENT
-- =============================================

CREATE TABLE warehouses (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    address_id BIGINT NOT NULL REFERENCES addresses(id),
    contact_person VARCHAR(255),
    contact_phone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_warehouses_code ON warehouses(code);

CREATE TABLE product_inventory (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    location_code VARCHAR(100),
    quantity_on_hand DECIMAL(12,3) DEFAULT 0,
    quantity_committed DECIMAL(12,3) DEFAULT 0,
    quantity_available DECIMAL(12,3) DEFAULT 0,
    reorder_level DECIMAL(12,3) DEFAULT 0,
    last_counted_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (product_id, warehouse_id)
);

CREATE INDEX idx_product_inventory_warehouse ON product_inventory(warehouse_id);
CREATE INDEX idx_product_inventory_available ON product_inventory(quantity_available);

-- Add cartons/units_per_carton and trigger to keep quantities in sync
ALTER TABLE IF EXISTS product_inventory
    ADD COLUMN IF NOT EXISTS cartons NUMERIC(12,3) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS units_per_carton INT DEFAULT 1;

CREATE OR REPLACE FUNCTION product_inventory_sync_quantities() RETURNS trigger AS $$
BEGIN
    NEW.quantity_on_hand := COALESCE(NEW.cartons, 0) * COALESCE(NEW.units_per_carton, 1);
    NEW.quantity_available := NEW.quantity_on_hand - COALESCE(NEW.quantity_committed, 0);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_inventory_quantities ON product_inventory;
CREATE TRIGGER trg_sync_inventory_quantities
BEFORE INSERT OR UPDATE ON product_inventory
FOR EACH ROW EXECUTE FUNCTION product_inventory_sync_quantities();

-- Inventory movements (immutable audit log)
CREATE TABLE inventory_movements (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    location_code TEXT,
    change_qty NUMERIC(14,4) NOT NULL,
    change_cartons NUMERIC(14,4),
    movement_type TEXT NOT NULL,
    reference_type TEXT,
    reference_id BIGINT,
    notes TEXT,
    created_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_inventory_movements_product ON inventory_movements(product_id);
CREATE INDEX idx_inventory_movements_warehouse ON inventory_movements(warehouse_id);
CREATE INDEX idx_inventory_movements_created_at ON inventory_movements(created_at);

-- Reservations for pending allocations
CREATE TABLE inventory_reservations (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    quantity_reserved NUMERIC(14,4) NOT NULL,
    reference_type TEXT,
    reference_id BIGINT,
    status TEXT DEFAULT 'active',
    expires_at TIMESTAMP,
    created_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_inventory_reservations_product ON inventory_reservations(product_id);
CREATE INDEX idx_inventory_reservations_warehouse ON inventory_reservations(warehouse_id);

CREATE TABLE stock_adjustments (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    adjustment_number VARCHAR(100) UNIQUE NOT NULL,
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    adjustment_type adjustment_type_enum NOT NULL,
    reason TEXT NOT NULL,
    total_value DECIMAL(12,2) DEFAULT 0,
    status adjustment_status_enum DEFAULT 'draft',
    requires_approval BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id),
    approved_by BIGINT REFERENCES users(id),
    approved_at TIMESTAMP NULL
);

CREATE INDEX idx_stock_adjustments_status_warehouse ON stock_adjustments(status, warehouse_id);

CREATE TABLE stock_adjustment_items (
    id BIGSERIAL PRIMARY KEY,
    adjustment_id BIGINT NOT NULL REFERENCES stock_adjustments(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity_before DECIMAL(12,3) NOT NULL,
    quantity_adjustment DECIMAL(12,3) NOT NULL,
    quantity_after DECIMAL(12,3) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    line_value DECIMAL(12,2) NOT NULL,
    reason TEXT
);

CREATE INDEX idx_stock_adjustment_items_adjustment ON stock_adjustment_items(adjustment_id);

-- Note: stock_reservations table references sales_orders which will be created later
CREATE TABLE stock_reservations (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    product_id BIGINT NOT NULL REFERENCES products(id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    sales_order_id BIGINT NOT NULL, -- Will add foreign key after sales_orders is created
    quantity_reserved DECIMAL(12,3) NOT NULL,
    reserved_until TIMESTAMP NOT NULL,
    status reservation_status_enum DEFAULT 'reserved',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    released_at TIMESTAMP NULL
);

CREATE INDEX idx_stock_reservations_expiry ON stock_reservations(reserved_until, status);
CREATE INDEX idx_stock_reservations_so ON stock_reservations(sales_order_id, product_id);

-- =============================================
-- 9. QUOTATION MANAGEMENT
-- =============================================

CREATE TABLE quotations (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    quotation_number VARCHAR(100) UNIQUE NOT NULL,
    customer_id BIGINT NOT NULL REFERENCES companies(id),
    subject VARCHAR(500),
    quotation_date DATE NOT NULL,
    valid_until DATE NOT NULL,
    status quotation_status_enum DEFAULT 'draft',
    subtotal DECIMAL(15,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    notes TEXT,
    terms_conditions TEXT,
    converted_to_so BOOLEAN DEFAULT FALSE,
    sales_order_id BIGINT, -- Will add foreign key after sales_orders is created
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_quotations_customer ON quotations(customer_id, status);
CREATE INDEX idx_quotations_valid_until ON quotations(valid_until, status);

CREATE TABLE quotation_items (
    id BIGSERIAL PRIMARY KEY,
    quotation_id BIGINT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    discount_percentage DECIMAL(5,2) DEFAULT 0,
    line_total DECIMAL(12,2) DEFAULT 0,
    notes TEXT
);

CREATE INDEX idx_quotation_items_quotation ON quotation_items(quotation_id);
CREATE INDEX idx_quotation_items_product ON quotation_items(product_id);

-- =============================================
-- 10. PROCUREMENT & PURCHASE MANAGEMENT
-- =============================================

CREATE TABLE purchase_orders (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    po_number VARCHAR(100) UNIQUE NOT NULL,
    supplier_id BIGINT NOT NULL REFERENCES companies(id),
    order_date DATE NOT NULL,
    expected_delivery_date DATE,
    status po_status_enum DEFAULT 'draft',
    subtotal DECIMAL(15,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    priority po_priority_enum DEFAULT 'normal',
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id),
    approved_by BIGINT REFERENCES users(id),
    approved_at TIMESTAMP NULL
);

CREATE INDEX idx_purchase_orders_supplier_status ON purchase_orders(supplier_id, status);
CREATE INDEX idx_purchase_orders_dates ON purchase_orders(order_date, expected_delivery_date);

CREATE TABLE purchase_order_items (
    id BIGSERIAL PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity_ordered DECIMAL(12,3) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    received_quantity DECIMAL(12,3) DEFAULT 0,
    line_total DECIMAL(12,2) DEFAULT 0
);

CREATE INDEX idx_purchase_order_items_po ON purchase_order_items(purchase_order_id);
CREATE INDEX idx_purchase_order_items_product ON purchase_order_items(product_id);

-- =============================================
-- 11. SALES & ORDER MANAGEMENT
-- =============================================

CREATE TABLE sales_orders (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    so_number VARCHAR(100) UNIQUE NOT NULL,
    customer_id BIGINT NOT NULL REFERENCES companies(id),
    order_date DATE NOT NULL,
    requested_delivery_date DATE,
    status so_status_enum DEFAULT 'draft',
    subtotal DECIMAL(15,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    priority so_priority_enum DEFAULT 'normal',
    shipping_address_id BIGINT REFERENCES addresses(id),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id),
    approved_by BIGINT REFERENCES users(id),
    approved_at TIMESTAMP NULL,
    credit_checked_by BIGINT REFERENCES users(id),
    credit_checked_at TIMESTAMP NULL
);

CREATE INDEX idx_sales_orders_customer_status ON sales_orders(customer_id, status);

CREATE TABLE sales_order_items (
    id BIGSERIAL PRIMARY KEY,
    sales_order_id BIGINT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity_ordered DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    shipped_quantity DECIMAL(12,3) DEFAULT 0,
    line_total DECIMAL(12,2) DEFAULT 0
);

CREATE INDEX idx_sales_order_items_so ON sales_order_items(sales_order_id);
CREATE INDEX idx_sales_order_items_product ON sales_order_items(product_id);

-- =============================================
-- 12. INVOICE & PAYMENT MANAGEMENT
-- =============================================

CREATE TABLE invoices (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    invoice_type invoice_type_enum NOT NULL,
    entity_id BIGINT NOT NULL,
    entity_type entity_type_enum NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    subtotal DECIMAL(15,2) DEFAULT 0,
    tax_amount DECIMAL(15,2) DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    status invoice_status_enum DEFAULT 'draft',
    payment_terms TEXT,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_invoices_invoice_number ON invoices(invoice_number);
CREATE INDEX idx_invoices_entity ON invoices(entity_type, entity_id);
CREATE INDEX idx_invoices_status_date ON invoices(status, due_date);

CREATE TABLE invoice_items (
    id BIGSERIAL PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    product_id BIGINT REFERENCES products(id),
    description TEXT NOT NULL,
    quantity DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    line_total DECIMAL(12,2) DEFAULT 0
);

CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);

CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    payment_number VARCHAR(100) UNIQUE NOT NULL,
    invoice_id BIGINT NOT NULL REFERENCES invoices(id),
    payment_date DATE NOT NULL,
    payment_method payment_method_enum NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    exchange_rate DECIMAL(10,6) DEFAULT 1,
    reference_number VARCHAR(100),
    notes TEXT,
    status payment_status_enum DEFAULT 'pending',
    paid_by BIGINT REFERENCES users(id),
    paid_at TIMESTAMP NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_date_status ON payments(payment_date, status);

-- =============================================
-- 13. SHIPPING & LOGISTICS MANAGEMENT
-- =============================================

CREATE TABLE shipments (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    shipment_reference VARCHAR(100) UNIQUE NOT NULL,
    purchase_order_id BIGINT REFERENCES purchase_orders(id),
    carrier_id BIGINT REFERENCES companies(id),
    shipping_method shipping_method_enum NOT NULL,
    freight_forwarder VARCHAR(255),
    vessel_flight_number VARCHAR(100),
    port_of_loading VARCHAR(255),
    port_of_discharge VARCHAR(255),
    estimated_departure_date DATE,
    estimated_arrival_date DATE,
    actual_arrival_date DATE,
    tracking_number VARCHAR(100),
    carrier_reference VARCHAR(100),
    freight_charges DECIMAL(12,2) DEFAULT 0,
    insurance_charges DECIMAL(12,2) DEFAULT 0,
    total_charges DECIMAL(12,2) DEFAULT 0,
    status shipment_status_enum DEFAULT 'booked',
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_shipments_carrier_tracking ON shipments(carrier_id, tracking_number);
CREATE INDEX idx_shipments_status ON shipments(status);

CREATE TABLE shipment_items (
    id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity_shipped DECIMAL(12,3) NOT NULL
);

CREATE INDEX idx_shipment_items_shipment ON shipment_items(shipment_id);

CREATE TABLE landed_costs (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    shipment_id BIGINT NOT NULL REFERENCES shipments(id),
    cost_type cost_type_enum NOT NULL,
    description VARCHAR(500),
    amount DECIMAL(10,2) NOT NULL,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    exchange_rate DECIMAL(10,6) DEFAULT 1,
    amount_base_currency DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_landed_costs_shipment ON landed_costs(shipment_id);

CREATE TABLE carrier_services (
    id BIGSERIAL PRIMARY KEY,
    carrier_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    service_name VARCHAR(255) NOT NULL,
    transport_mode transport_mode_enum NOT NULL,
    origin_country_id BIGINT NOT NULL REFERENCES countries(id),
    origin_port VARCHAR(100) NOT NULL,
    destination_country_id BIGINT NOT NULL REFERENCES countries(id),
    destination_port VARCHAR(100) NOT NULL,
    transit_time_days INT,
    minimum_charge DECIMAL(10,2) DEFAULT 0,
    rate_per_kg DECIMAL(10,2) DEFAULT 0,
    rate_per_cbm DECIMAL(10,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    validity_start DATE NOT NULL,
    validity_end DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_carrier_services_route ON carrier_services(carrier_id, origin_country_id, destination_country_id);

CREATE TABLE carrier_performance (
    id BIGSERIAL PRIMARY KEY,
    carrier_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    shipment_id BIGINT NOT NULL REFERENCES shipments(id),
    on_time_performance DECIMAL(5,2) DEFAULT 100,
    damage_rate DECIMAL(5,2) DEFAULT 0,
    communication_rating INT DEFAULT 5,
    documentation_rating INT DEFAULT 5,
    cost_rating INT DEFAULT 5,
    overall_rating INT DEFAULT 5,
    issues_encountered TEXT,
    reviewed_by BIGINT REFERENCES users(id),
    reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_carrier_performance ON carrier_performance(carrier_id, reviewed_at);

-- =============================================
-- 14. CUSTOMS & COMPLIANCE MANAGEMENT
-- =============================================

CREATE TABLE customs_declarations (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    declaration_number VARCHAR(100) UNIQUE NOT NULL,
    shipment_id BIGINT NOT NULL REFERENCES shipments(id),
    declaration_type declaration_type_enum NOT NULL,
    declaration_date DATE NOT NULL,
    customs_office VARCHAR(255),
    declared_value DECIMAL(12,2) NOT NULL,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    duty_amount DECIMAL(10,2) DEFAULT 0,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    total_payable DECIMAL(10,2) DEFAULT 0,
    status declaration_status_enum DEFAULT 'draft',
    filed_by BIGINT REFERENCES users(id),
    filed_at TIMESTAMP NULL,
    approved_at TIMESTAMP NULL,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_customs_declarations_number ON customs_declarations(declaration_number);
CREATE INDEX idx_customs_declarations_shipment ON customs_declarations(shipment_id);

CREATE TABLE customs_declaration_items (
    id BIGSERIAL PRIMARY KEY,
    customs_declaration_id BIGINT NOT NULL REFERENCES customs_declarations(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity DECIMAL(12,3) NOT NULL,
    unit_value DECIMAL(10,2) NOT NULL,
    total_value DECIMAL(12,2) NOT NULL,
    hscode VARCHAR(20),
    country_of_origin_id BIGINT REFERENCES countries(id),
    duty_rate DECIMAL(5,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0
);

CREATE INDEX idx_customs_declaration_items ON customs_declaration_items(customs_declaration_id);

-- =============================================
-- 15. QUALITY CONTROL & INSPECTIONS
-- =============================================

CREATE TABLE quality_checks (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    check_type check_type_enum NOT NULL,
    entity_type entity_type_enum NOT NULL,
    entity_id BIGINT NOT NULL,
    check_date DATE NOT NULL,
    checked_by BIGINT REFERENCES users(id),
    overall_status quality_status_enum DEFAULT 'passed',
    defects_found TEXT,
    corrective_actions TEXT,
    recommendations TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_quality_checks_entity ON quality_checks(entity_type, entity_id);
CREATE INDEX idx_quality_checks_date_status ON quality_checks(check_date, overall_status);

CREATE TABLE quality_check_items (
    id BIGSERIAL PRIMARY KEY,
    quality_check_id BIGINT NOT NULL REFERENCES quality_checks(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id),
    batch_number VARCHAR(100),
    quantity_checked DECIMAL(12,3) NOT NULL,
    quantity_passed DECIMAL(12,3) NOT NULL,
    quantity_rejected DECIMAL(12,3) NOT NULL,
    rejection_reason TEXT,
    status item_status_enum DEFAULT 'passed'
);

CREATE INDEX idx_quality_check_items ON quality_check_items(quality_check_id);

-- =============================================
-- 16. DOCUMENT MANAGEMENT
-- =============================================

CREATE TABLE documents (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    document_type_id BIGINT NOT NULL REFERENCES document_types(id),
    document_number VARCHAR(100) NOT NULL,
    document_date DATE NOT NULL,
    entity_type entity_type_enum NOT NULL,
    entity_id BIGINT NOT NULL,
    file_name VARCHAR(500) NOT NULL,
    file_path VARCHAR(1000) NOT NULL,
    file_size BIGINT,
    mime_type VARCHAR(100),
    description TEXT,
    status document_status_enum DEFAULT 'draft',
    issued_by BIGINT REFERENCES users(id),
    issued_at TIMESTAMP NULL,
    approved_by BIGINT REFERENCES users(id),
    approved_at TIMESTAMP NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_documents_number ON documents(document_number);
CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);
CREATE INDEX idx_documents_type_status ON documents(document_type_id, status);

CREATE TABLE document_templates (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    template_name VARCHAR(255) NOT NULL,
    document_type_id BIGINT NOT NULL REFERENCES document_types(id),
    template_type template_type_enum DEFAULT 'html',
    template_content TEXT,
    header_template TEXT,
    footer_template TEXT,
    variables JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_document_templates_type ON document_templates(document_type_id, template_type);

-- =============================================
-- 17. EXPENSE MANAGEMENT
-- =============================================

CREATE TABLE expense_categories (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    category_code VARCHAR(50) UNIQUE NOT NULL,
    category_name VARCHAR(255) NOT NULL,
    description TEXT,
    parent_category_id BIGINT REFERENCES expense_categories(id),
    gl_account_code VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_expense_categories_code ON expense_categories(category_code);

CREATE TABLE expense_claims (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    claim_number VARCHAR(100) UNIQUE NOT NULL,
    employee_id BIGINT NOT NULL REFERENCES employees(id),
    claim_date DATE NOT NULL,
    purpose TEXT NOT NULL,
    total_amount DECIMAL(12,2) DEFAULT 0,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    status claim_status_enum DEFAULT 'draft',
    payment_method claim_payment_method_enum DEFAULT 'reimbursement',
    approved_by BIGINT REFERENCES employees(id),
    approved_at TIMESTAMP NULL,
    paid_by BIGINT REFERENCES employees(id),
    paid_at TIMESTAMP NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_expense_claims_employee_date ON expense_claims(employee_id, claim_date);

CREATE TABLE expense_items (
    id BIGSERIAL PRIMARY KEY,
    expense_claim_id BIGINT NOT NULL REFERENCES expense_claims(id) ON DELETE CASCADE,
    expense_date DATE NOT NULL,
    category_id BIGINT NOT NULL REFERENCES expense_categories(id),
    description TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency_id BIGINT NOT NULL REFERENCES currencies(id),
    tax_amount DECIMAL(10,2) DEFAULT 0,
    receipt_path VARCHAR(1000),
    billable_to_customer BOOLEAN DEFAULT FALSE,
    customer_id BIGINT REFERENCES companies(id),
    project_code VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_expense_items_claim_category ON expense_items(expense_claim_id, category_id);

-- =============================================
-- 18. APPROVAL WORKFLOWS & AUDIT
-- =============================================

CREATE TABLE approval_workflows (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    document_type workflow_document_type_enum NOT NULL,
    required_approvals INT DEFAULT 1,
    approval_order approval_order_enum DEFAULT 'sequential',
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP NULL,
    deleted_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT REFERENCES users(id)
);

CREATE INDEX idx_approval_workflows_document_type ON approval_workflows(document_type);

CREATE TABLE approval_requests (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    document_type workflow_document_type_enum NOT NULL,
    document_id BIGINT NOT NULL,
    workflow_id BIGINT NOT NULL REFERENCES approval_workflows(id),
    current_step INT DEFAULT 1,
    status request_status_enum DEFAULT 'pending',
    submitted_by BIGINT REFERENCES users(id),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL
);

CREATE INDEX idx_approval_requests_document ON approval_requests(document_type, document_id);

CREATE TABLE approval_actions (
    id BIGSERIAL PRIMARY KEY,
    approval_request_id BIGINT NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
    step_number INT NOT NULL,
    approver_id BIGINT NOT NULL REFERENCES users(id),
    action approval_action_enum NOT NULL,
    comments TEXT,
    acted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_approval_actions_request_step ON approval_actions(approval_request_id, step_number);
CREATE INDEX idx_approval_actions_approver ON approval_actions(approver_id);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id BIGINT,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_user_action ON audit_logs(user_id, action);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);

-- =============================================
-- 19. NOTIFICATION SYSTEM
-- =============================================

CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    uuid UUID UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
    user_id BIGINT NOT NULL REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type notification_type_enum DEFAULT 'info',
    related_entity_type VARCHAR(50),
    related_entity_id BIGINT,
    is_read BOOLEAN DEFAULT FALSE,
    action_url VARCHAR(500),
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at);
CREATE INDEX idx_notifications_expiry ON notifications(expires_at);

-- =============================================
-- 20. SYSTEM CONFIGURATION
-- =============================================

CREATE TABLE system_settings (
    id BIGSERIAL PRIMARY KEY,
    setting_key VARCHAR(255) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type setting_type_enum DEFAULT 'string',
    description TEXT,
    updated_by BIGINT REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_system_settings_key ON system_settings(setting_key);

-- =============================================
-- 21. ADD FOREIGN KEY CONSTRAINTS FOR LATER TABLES
-- =============================================

-- Add foreign key constraints that reference tables created later
ALTER TABLE stock_reservations 
ADD CONSTRAINT fk_stock_reservations_sales_order 
FOREIGN KEY (sales_order_id) REFERENCES sales_orders(id);

ALTER TABLE quotations 
ADD CONSTRAINT fk_quotations_sales_order 
FOREIGN KEY (sales_order_id) REFERENCES sales_orders(id);

-- =============================================
-- 22. DATABASE VIEWS
-- =============================================

CREATE VIEW active_users AS
SELECT * FROM users WHERE is_deleted = FALSE AND is_active = TRUE;

CREATE VIEW active_products AS
SELECT * FROM products WHERE is_deleted = FALSE AND is_active = TRUE;

CREATE VIEW active_companies AS
SELECT * FROM companies WHERE is_deleted = FALSE AND is_active = TRUE;

CREATE VIEW active_employees AS
SELECT * FROM employees WHERE is_deleted = FALSE AND is_active = TRUE;

CREATE VIEW customer_companies AS
SELECT 
    c.*,
    cd.customer_tier,
    cd.industry,
    cd.credit_limit,
    cd.current_balance,
    cd.account_manager_id,
    e.first_name as account_manager_first_name,
    e.last_name as account_manager_last_name
FROM companies c
JOIN customer_details cd ON c.id = cd.company_id
LEFT JOIN employees e ON cd.account_manager_id = e.id
WHERE c.is_deleted = FALSE AND c.company_type IN ('customer', 'both');

CREATE VIEW supplier_companies AS
SELECT 
    c.*,
    sd.supplier_type,
    sd.quality_rating,
    sd.reliability_rating,
    sd.on_time_delivery_rate,
    sd.lead_time_days
FROM companies c
JOIN supplier_details sd ON c.id = sd.company_id
WHERE c.is_deleted = FALSE AND c.company_type IN ('supplier', 'both');

CREATE VIEW carrier_companies AS
SELECT 
    c.*,
    cd.carrier_type,
    cd.services_offered,
    cd.performance_rating,
    cd.reliability_rating
FROM companies c
JOIN carrier_details cd ON c.id = cd.company_id
WHERE c.is_deleted = FALSE AND c.company_type = 'carrier';

CREATE VIEW current_inventory AS
SELECT 
    pi.*,
    p.sku,
    p.name as product_name,
    w.name as warehouse_name,
    w.code as warehouse_code
FROM product_inventory pi
JOIN products p ON pi.product_id = p.id
JOIN warehouses w ON pi.warehouse_id = w.id
WHERE p.is_deleted = FALSE AND w.is_deleted = FALSE;

CREATE VIEW pending_approvals AS
SELECT 
    ar.*,
    u.first_name as submitted_by_first_name,
    u.last_name as submitted_by_last_name
FROM approval_requests ar
JOIN users u ON ar.submitted_by = u.id
WHERE ar.status = 'pending';

CREATE VIEW overdue_invoices AS
SELECT 
    i.*,
    c.company_code,
    c.legal_name,
    -- Fixed: Subtract dates directly to get days difference
    (CURRENT_DATE - i.due_date)::INTEGER as days_overdue
FROM invoices i
JOIN companies c ON (
    (i.entity_type = 'sales_order' AND EXISTS (
        SELECT 1 FROM sales_orders so 
        WHERE so.id = i.entity_id AND so.customer_id = c.id
    )) OR
    (i.entity_type = 'purchase_order' AND EXISTS (
        SELECT 1 FROM purchase_orders po 
        WHERE po.id = i.entity_id AND po.supplier_id = c.id
    ))
)
WHERE i.status IN ('issued', 'sent', 'partially_paid')
AND i.due_date < CURRENT_DATE
AND i.is_deleted = FALSE;

-- =============================================
-- 23. INITIAL REFERENCE DATA
-- =============================================

INSERT INTO countries (iso_code, iso_code_2, name, currency_code) VALUES
('USA', 'US', 'United States', 'USD'),
('GBR', 'GB', 'United Kingdom', 'GBP'),
('CHN', 'CN', 'China', 'CNY'),
('DEU', 'DE', 'Germany', 'EUR'),
('JPN', 'JP', 'Japan', 'JPY'),
('SGP', 'SG', 'Singapore', 'SGD'),
('AUS', 'AU', 'Australia', 'AUD'),
('CAN', 'CA', 'Canada', 'CAD');

INSERT INTO currencies (currency_code, currency_name, currency_symbol, decimal_places) VALUES
('USD', 'US Dollar', '$', 2),
('EUR', 'Euro', '€', 2),
('GBP', 'British Pound', '£', 2),
('CNY', 'Chinese Yuan', '¥', 2),
('JPY', 'Japanese Yen', '¥', 0),
('SGD', 'Singapore Dollar', 'S$', 2),
('AUD', 'Australian Dollar', 'A$', 2),
('CAD', 'Canadian Dollar', 'C$', 2);

INSERT INTO address_types (type_code, type_name) VALUES
('BILLING', 'Billing Address'),
('SHIPPING', 'Shipping Address'),
('OFFICE', 'Office Address'),
('WAREHOUSE', 'Warehouse Address'),
('HOME', 'Home Address');

INSERT INTO contact_types (type_code, type_name) VALUES
('PRIMARY', 'Primary Contact'),
('BILLING', 'Billing Contact'),
('TECHNICAL', 'Technical Contact'),
('LOGISTICS', 'Logistics Contact'),
('EMERGENCY', 'Emergency Contact');

INSERT INTO document_types (type_code, type_name, category, is_required) VALUES
('COMM_INVOICE', 'Commercial Invoice', 'sales', TRUE),
('PACKING_LIST', 'Packing List', 'shipping', TRUE),
('BL_AWB', 'Bill of Lading/Air Waybill', 'shipping', TRUE),
('CERT_ORIGIN', 'Certificate of Origin', 'customs', TRUE),
('INSURANCE_CERT', 'Insurance Certificate', 'shipping', FALSE),
('CUSTOMS_DECL', 'Customs Declaration', 'customs', TRUE),
('QUOTATION', 'Quotation', 'sales', FALSE),
('PROFORMA_INV', 'Proforma Invoice', 'sales', FALSE);

INSERT INTO payment_terms (term_code, term_name, net_days, discount_days, discount_percentage) VALUES
('NET_15', 'Net 15', 15, 0, 0),
('NET_30', 'Net 30', 30, 0, 0),
('NET_60', 'Net 60', 60, 0, 0),
('2_10_NET_30', '2/10 Net 30', 30, 10, 2.00),
('1_15_NET_45', '1/15 Net 45', 45, 15, 1.00);

INSERT INTO incoterms (incoterm_code, incoterm_name, risk_transfer_point, cost_responsibility) VALUES
('EXW', 'Ex Works', 'Seller''s premises', 'Buyer bears all costs'),
('FOB', 'Free On Board', 'On board vessel', 'Seller to vessel, buyer thereafter'),
('CIF', 'Cost Insurance Freight', 'Destination port', 'Seller to destination port'),
('DAP', 'Delivered At Place', 'Named place', 'Seller to named place'),
('DDP', 'Delivered Duty Paid', 'Destination', 'Seller bears all costs');

INSERT INTO units_of_measure (uom_code, uom_name, uom_type) VALUES
('PCS', 'Pieces', 'quantity'),
('KG', 'Kilograms', 'weight'),
('LB', 'Pounds', 'weight'),
('M', 'Meters', 'length'),
('CM', 'Centimeters', 'length'),
('L', 'Liters', 'volume'),
('CBM', 'Cubic Meters', 'volume');

-- Insert default roles
INSERT INTO roles (name, description, is_system_role) VALUES
('system_admin', 'Full system access with user management', TRUE),
('procurement_manager', 'Manage purchasing and supplier relationships', TRUE),
('procurement_agent', 'Create and manage purchase orders', TRUE),
('sales_manager', 'Manage sales team and customer relationships', TRUE),
('sales_representative', 'Create and manage sales orders', TRUE),
('warehouse_manager', 'Manage all warehouse operations', TRUE),
('warehouse_supervisor', 'Supervise daily warehouse activities', TRUE),
('warehouse_operator', 'Perform inventory transactions', TRUE),
('logistics_manager', 'Manage shipments and logistics', TRUE),
('logistics_coordinator', 'Coordinate shipments and documentation', TRUE),
('finance_manager', 'Financial oversight and reporting', TRUE),
('finance_analyst', 'Financial analysis and reporting', TRUE),
('view_only', 'Read-only access to all modules', TRUE);

-- Insert basic permissions
INSERT INTO permissions (module, action, resource_type, description) VALUES
('dashboard', 'view', 'all', 'View dashboard'),
('products', 'view', 'all', 'View products'),
('products', 'create', 'all', 'Create products'),
('products', 'edit', 'all', 'Edit products'),
('products', 'delete', 'all', 'Delete products'),
('companies', 'view', 'all', 'View companies'),
('companies', 'create', 'all', 'Create companies'),
('companies', 'edit', 'all', 'Edit companies'),
('companies', 'delete', 'all', 'Delete companies'),
('inventory', 'view', 'all', 'View inventory'),
('inventory', 'create', 'all', 'Create inventory transactions'),
('inventory', 'edit', 'all', 'Edit inventory'),
('purchasing', 'view', 'all', 'View purchase orders'),
('purchasing', 'create', 'all', 'Create purchase orders'),
('purchasing', 'edit', 'all', 'Edit purchase orders'),
('sales', 'view', 'all', 'View sales orders'),
('sales', 'create', 'all', 'Create sales orders'),
('sales', 'edit', 'all', 'Edit sales orders'),
('administration', 'view', 'all', 'View administration'),
('administration', 'create', 'all', 'Create administration records'),
('administration', 'edit', 'all', 'Edit administration records');

-- Grant all permissions to system_admin role
INSERT INTO role_permissions (role_id, permission_id, granted_by)
SELECT 
    (SELECT id FROM roles WHERE name = 'system_admin'), 
    id, 
    (SELECT id FROM users ORDER BY id LIMIT 1)
FROM permissions;

COMMIT;

-- =============================================
-- END OF SCHEMA
-- =============================================