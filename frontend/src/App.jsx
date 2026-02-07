import React, { useState, useEffect } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import theme from './theme';
import Layout from './components/Layout/Layout';
import Login from './pages/Auth/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import Companies from './pages/Companies/Companies';
import Users from './pages/Admin/Users/Users';
import Products from './pages/Products/Products';
import Inventory from './pages/Inventory/Inventory';
import Warehouses from './pages/Warehouses/Warehouses';
import Locations from './pages/Locations/Locations';
import Lots from './pages/Lots/Lots';
import Valuation from './pages/Valuation/Valuation';
import Orders from './pages/Orders/Orders';
import Roles from './pages/Roles/Roles';
import Permissions from './pages/Permissions/Permissions';
import Profile from './pages/Profile/Profile';
import Employees from './pages/Employees/Employees';
import Customers from './pages/Customers/Customers';
import Suppliers from './pages/Suppliers/Suppliers';
import Carriers from './pages/Carriers/Carriers';

import PurchaseOrders from './pages/PurchaseOrders/PurchaseOrders';
import SalesOrders from './pages/SalesOrders/SalesOrders';
import Shipping from './pages/Shipping/Shipping';
import Customs from './pages/Customs/Customs';
import Invoices from './pages/Invoices/Invoices';
import Quality from './pages/Quality/Quality';
import Documents from './pages/Documents/Documents';
import Categories from './pages/Categories/Categories';
import Quotations from './pages/Quotations/Quotations';


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Check for existing token
    const token = localStorage.getItem('accessToken');
    if (token) {
      setIsAuthenticated(true);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
          <Router>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={isAuthenticated ? <Layout /> : <Navigate to="/login" />}>
                <Route index element={<Dashboard />} />
                <Route path="companies" element={<Companies />} />
                <Route path="companies/employees" element={<Employees />} />
                <Route path="companies/customers" element={<Customers />} />
                <Route path="companies/suppliers" element={<Suppliers />} />
                <Route path="companies/carriers" element={<Carriers />} />
                <Route path="categories" element={<Categories />} />
                <Route path="products" element={<Products />} />
                <Route path="inventory" element={<Inventory />} />
                <Route path="inventory/valuation" element={<Valuation />} />
                <Route path="warehouses" element={<Warehouses />} />
                <Route path="locations" element={<Locations />} />
                <Route path="lots" element={<Lots />} />
                <Route path="orders" element={<Orders />} />
                <Route path="purchase-orders" element={<PurchaseOrders />} />
                <Route path="sales-orders" element={<SalesOrders />} />
                <Route path="quotations" element={<Quotations />} />
                <Route path="shipping" element={<Shipping />} />
                <Route path="customs" element={<Customs />} />
                <Route path="invoices" element={<Invoices />} />
                <Route path="quality" element={<Quality />} />
                <Route path="documents" element={<Documents />} />
                <Route path="roles" element={<Roles />} />
                <Route path="permissions" element={<Permissions />} />
                <Route path="users" element={<Users />} />
                <Route path="employees" element={<Employees />} />
                <Route path="profile" element={<Profile />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Route>
            </Routes>
          </Router>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;