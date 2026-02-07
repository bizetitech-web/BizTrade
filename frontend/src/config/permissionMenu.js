import React from 'react';
import {
  Dashboard,
  Business,
  Person,
  Settings,
  Security,
  Inventory,
  ShoppingCart,
  LocalShipping,
  Description,
  AttachMoney,
  CheckCircle,
  Assessment,
  People,
  Storefront,
  Category,
  Warehouse,
} from '@mui/icons-material';

// Mapping of app navigation items to required permission strings.
// Permission strings follow the pattern 'module.action.resource' (resource may be 'all').
// If `permission` is null, the item is shown to any authenticated user.
const permissionMenu = [
  { text: 'Dashboard', icon: Dashboard, path: '/', permission: null },
  {
    text: 'Company',
    icon: Business,
    path: '/companies',
    permission: 'companies.view.all',
    children: [
      { text: 'Companies', icon: Storefront, path: '/companies', permission: 'companies.view.all' },
      { text: 'Employees', icon: Person, path: '/companies/employees', permission: 'employees.manage' },
      { text: 'Customers', icon: People, path: '/companies/customers', permission: 'customers.view.all' },
      { text: 'Suppliers', icon: Business, path: '/companies/suppliers', permission: 'suppliers.view.all' },
      { text: 'Carriers', icon: LocalShipping, path: '/companies/carriers', permission: 'carriers.view.all' },
    ]
  },
  {
    text: 'User',
    icon: Person,
    path: '/users',
    permission: 'users.manage',
    children: [
      { text: 'Users', icon: Person, path: '/users', permission: 'users.manage' },
      { text: 'Roles', icon: Settings, path: '/roles', permission: 'roles.manage' },
      { text: 'Permissions', icon: Security, path: '/permissions', permission: 'permissions.view.all' },
    ],
  },
  {
    text: 'Products',
    icon: Inventory,
    path: '/products',
    permission: 'products.view.all',
    children: [
      { text: 'Products', icon: Inventory, path: '/products', permission: 'products.view.all' },
      { text: 'Categories', icon: Category, path: '/categories', permission: 'categories.view.all' },
    ],
  },
  {
    text: 'Inventory',
    icon: Warehouse,
    path: '/inventory',
    permission: 'inventory.view.all',
    children: [
      { text: 'Inventory', icon: Inventory, path: '/inventory', permission: 'inventory.view.all' },
      { text: 'Valuation', icon: Assessment, path: '/inventory/valuation', permission: 'inventory.view.all' },
      { text: 'Warehouses', icon: Warehouse, path: '/warehouses', permission: 'inventory.view.all' },
    ],
  },
  { text: 'Sales Orders', icon: ShoppingCart, path: '/orders', permission: 'sales_orders.view.all' },
  { text: 'Quotations', icon: Description, path: '/quotations', permission: 'quotations.view.all' },
  { text: 'Purchase Orders', icon: ShoppingCart, path: '/purchase-orders', permission: 'purchase_orders.view.all' },
  { text: 'Shipping', icon: LocalShipping, path: '/shipping', permission: 'shipping.view.all' },
  { text: 'Customs', icon: Description, path: '/customs', permission: 'customs.view.all' },
  { text: 'Invoices', icon: AttachMoney, path: '/invoices', permission: 'invoices.view.all' },
  { text: 'Quality Control', icon: CheckCircle, path: '/quality', permission: 'quality.view.all' },
  { text: 'Documents', icon: Description, path: '/documents', permission: 'documents.view.all' },
  { text: 'Reports', icon: Assessment, path: '/reports', permission: 'reports.view.all' },
  { text: 'Settings', icon: Settings, path: '/settings', permission: 'settings.manage' },
];

export default permissionMenu;
