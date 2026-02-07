const db = require('../database/db');

class Company {
  static async findAll(filters = {}, pagination = {}) {
    const { 
      companyType, status, search, 
      page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' 
    } = filters;
    
    let query = `
      SELECT 
        c.*,
        cur.currency_code,
        pt.term_name as payment_term,
        i.incoterm_name,
        COUNT(*) OVER() as total_count
      FROM companies c
      LEFT JOIN currencies cur ON c.primary_currency_id = cur.id
      LEFT JOIN payment_terms pt ON c.payment_term_id = pt.id
      LEFT JOIN incoterms i ON c.incoterm_id = i.id
      WHERE c.is_deleted = false
    `;
    
    const queryParams = [];
    let paramCount = 1;
    
    if (companyType) {
      query += ` AND c.company_type = $${paramCount}`;
      queryParams.push(companyType);
      paramCount++;
    }
    
    if (status) {
      query += ` AND c.status = $${paramCount}`;
      queryParams.push(status);
      paramCount++;
    }
    
    if (search) {
      query += ` AND (
        c.company_code ILIKE $${paramCount} OR
        c.legal_name ILIKE $${paramCount} OR
        c.trading_name ILIKE $${paramCount}
      )`;
      queryParams.push(`%${search}%`);
      paramCount++;
    }
    
    query += ` ORDER BY c.${sortBy} ${sortOrder}`;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    queryParams.push(limit, (page - 1) * limit);
    
    const result = await db.query(query, queryParams);
    return result.rows;
  }
  
  static async findById(id) {
    const result = await db.query(`
      SELECT 
        c.*,
        cur.currency_code,
        pt.term_name as payment_term,
        i.incoterm_name,
        cd.customer_tier,
        cd.industry,
        cd.credit_limit,
        cd.current_balance,
        sd.supplier_type,
        sd.quality_rating,
        sd.on_time_delivery_rate,
        crd.carrier_type,
        crd.services_offered
      FROM companies c
      LEFT JOIN currencies cur ON c.primary_currency_id = cur.id
      LEFT JOIN payment_terms pt ON c.payment_term_id = pt.id
      LEFT JOIN incoterms i ON c.incoterm_id = i.id
      LEFT JOIN customer_details cd ON c.id = cd.company_id
      LEFT JOIN supplier_details sd ON c.id = sd.company_id
      LEFT JOIN carrier_details crd ON c.id = crd.company_id
      WHERE c.id = $1 AND c.is_deleted = false
    `, [id]);
    
    return result.rows[0];
  }
  
  static async create(companyData) {
    const {
      companyCode, legalName, tradingName, companyType,
      businessRegistrationNumber, taxId, vatNumber,
      yearEstablished, website, primaryCurrencyId,
      paymentTermId, incotermId, status,
      isApproved = false, isActive = true,
      isIndividual = false, dateOfBirth = null, gender = null,
      personalIdType = null, personalIdNumber = null,
      occupation = null, maritalStatus = null,
    } = companyData;

    const result = await db.query(`
      INSERT INTO companies (
        uuid, company_code, legal_name, trading_name, company_type,
        business_registration_number, tax_id, vat_number,
        year_established, website, primary_currency_id,
        payment_term_id, incoterm_id, status,
        is_approved, is_active,
        is_individual, date_of_birth, gender,
        personal_id_type, personal_id_number, occupation, marital_status
      ) VALUES (
        uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15,
        $16, $17, $18,
        $19, $20, $21, $22
      ) RETURNING *
    `, [
      companyCode, legalName, tradingName, companyType,
      businessRegistrationNumber, taxId, vatNumber,
      yearEstablished, website, primaryCurrencyId,
      paymentTermId, incotermId, status || 'prospect',
      isApproved, isActive,
      isIndividual, dateOfBirth, gender,
      personalIdType, personalIdNumber, occupation, maritalStatus
    ]);
    
    return result.rows[0];
  }
  
  static async update(id, companyData) {
    const camelToSnake = (k) => k.replace(/([A-Z])/g, (m) => `_${m.toLowerCase()}`);
    const allowedFields = [
      'companyCode', 'legalName', 'tradingName', 'companyType',
      'businessRegistrationNumber', 'taxId', 'vatNumber',
      'yearEstablished', 'website', 'primaryCurrencyId',
      'paymentTermId', 'incotermId', 'status',
      'isApproved', 'isActive',
      'isIndividual', 'dateOfBirth', 'gender',
      'personalIdType', 'personalIdNumber', 'occupation', 'maritalStatus'
    ];

    const updateFields = [];
    const values = [];

    allowedFields.forEach((key) => {
      if (companyData[key] === undefined) return;
      updateFields.push(`${camelToSnake(key)} = $${updateFields.length + 1}`);
      values.push(companyData[key]);
    });

    if (updateFields.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    const result = await db.query(`
      UPDATE companies
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${values.length} AND is_deleted = false
      RETURNING *
    `, values);

    return result.rows[0];
  }
  
  static async delete(id, userId) {
    await db.query(`
      UPDATE companies 
      SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2
      WHERE id = $1
    `, [id, userId]);
  }
  
  static async getAddresses(companyId) {
    const result = await db.query(`
      SELECT 
        a.*,
        ca.is_default_billing,
        ca.is_default_shipping,
        at.type_name as address_type,
        c.name as country_name
      FROM company_addresses ca
      JOIN addresses a ON ca.address_id = a.id
      JOIN address_types at ON a.address_type_id = at.id
      JOIN countries c ON a.country_id = c.id
      WHERE ca.company_id = $1 AND a.is_deleted = false
      ORDER BY ca.is_default_billing DESC, ca.is_default_shipping DESC
    `, [companyId]);
    
    return result.rows;
  }
  
  static async getContacts(companyId) {
    const result = await db.query(`
      SELECT 
        co.*,
        cc.department,
        cc.notes,
        ct.type_name as contact_type
      FROM company_contacts cc
      JOIN contacts co ON cc.contact_id = co.id
      JOIN contact_types ct ON co.contact_type_id = ct.id
      WHERE cc.company_id = $1 AND co.is_deleted = false
      ORDER BY co.is_primary DESC
    `, [companyId]);
    
    return result.rows;
  }

  static async getSummary() {
    const res = await db.query(`
      SELECT
        COUNT(*) FILTER (WHERE company_type IN ('customer','both') AND status = 'active' AND is_deleted = false) AS active_customers,
        COUNT(*) FILTER (WHERE company_type IN ('supplier','both') AND status = 'active' AND is_deleted = false) AS active_suppliers,
        COUNT(*) FILTER (WHERE company_type IN ('carrier','both') AND status = 'active' AND is_deleted = false) AS carriers
      FROM companies;
    `);
    return res.rows[0];
  }
}

module.exports = Company;