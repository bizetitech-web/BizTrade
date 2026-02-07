const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = express();

// Security middleware
app.use(helmet());
app.use(compression());

// CORS configuration
const corsOptions = {
    origin: process.env.NODE_ENV === 'production' 
        ? ['https://yourdomain.com'] 
        : ['http://localhost:5173'],
    credentials: true,
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
// app.use('/api/', limiter);
if (process.env.NODE_ENV !== 'development') {
  app.use('/api/', limiter);
}
// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use('/uploads', express.static('uploads'));

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Routes will be imported here
const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const companyRoutes = require('./src/routes/company.routes');
const productRoutes = require('./src/routes/product.routes');

const purchaseOrderRoutes = require('./src/routes/purchase-order.routes');
const salesOrderRoutes = require('./src/routes/sales-order.routes');
const shippingRoutes = require('./src/routes/shipping.routes');
const customsRoutes = require('./src/routes/customs.routes');
const invoiceRoutes = require('./src/routes/invoice.routes');
const qualityRoutes = require('./src/routes/quality.routes');
const documentRoutes = require('./src/routes/document.routes');
const companyContactRoutes = require('./src/routes/company-contacts.routes');
const companyAddressRoutes = require('./src/routes/company-addresses.routes');
const rolesRoutes = require('./src/routes/roles.routes');
const permissionsRoutes = require('./src/routes/permission.routes');
const profileRoutes = require('./src/routes/profile.routes');
const auditRoutes = require('./src/routes/audit.routes');
const sessionsRoutes = require('./src/routes/sessions.routes');
const employeeRoutes = require('./src/routes/employee.routes');
const customerRoutes = require('./src/routes/customer.routes');
const employeeAddressesRoutes = require('./src/routes/employee-addresses.routes');
const employeeContactsRoutes = require('./src/routes/employee-contacts.routes');
const employeeLeavesRoutes = require('./src/routes/employee-leaves.routes');
const currencyRoutes = require('./src/routes/currency.routes');
const countriesRoutes = require('./src/routes/countries.routes');
const supplierRoutes = require('./src/routes/supplier.routes');
const carrierRoutes = require('./src/routes/carrier.routes');
const categoryRoutes = require('./src/routes/category.routes');
const unitRoutes = require('./src/routes/unit.routes');
const warehouseRoutes = require('./src/routes/warehouse.routes');
const inventoryRoutes = require('./src/routes/inventory.routes');
const warehouseLocationsRoutes = require('./src/routes/warehouse-locations.routes');
const productLotsRoutes = require('./src/routes/product-lots.routes');
const quotationRoutes = require('./src/routes/quotation.routes');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/products', productRoutes);

app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/sales-orders', salesOrderRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/customs', customsRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/quality', qualityRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/companies', companyContactRoutes);
app.use('/api/companies', companyAddressRoutes);
const roleRoutes = require('./src/routes/role.routes');
app.use('/api/roles', roleRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/employees', employeeAddressesRoutes);
app.use('/api/employees', employeeContactsRoutes);
app.use('/api/employees', employeeLeavesRoutes);
app.use('/api/currencies', currencyRoutes);
app.use('/api/countries', countriesRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/carriers', carrierRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/units', unitRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/warehouses', warehouseLocationsRoutes);
app.use('/api/products', productLotsRoutes);
app.use('/api/quotations', quotationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: 'connected' // You can add DB health check here
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Cannot ${req.method} ${req.originalUrl}`
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);

    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    res.status(statusCode).json({
        error: {
            message,
            ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
        }
    });
});

// Start server only when run directly (allow tests to import without listening)
if (require.main === module) {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV} mode`);
    });
}

module.exports = app;