import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  TextField,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Card,
  CardContent,
  Stepper,
  Step,
  StepLabel,
  Tabs,
  Tab,
  LinearProgress,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  ShoppingCart,
  LocalShipping,
  CheckCircle,
  Pending,
  Error,
  Edit,
  Delete,
  Visibility,
  Print,
  Download,
  AttachMoney,
  CreditCard,
  People,
  Inventory,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const statusSteps = [
  { label: 'Draft', value: 'draft', color: 'default' },
  { label: 'Submitted', value: 'submitted', color: 'info' },
  { label: 'Credit Check', value: 'credit_check', color: 'warning' },
  { label: 'Approved', value: 'approved', color: 'primary' },
  { label: 'Confirmed', value: 'confirmed', color: 'success' },
  { label: 'Picked', value: 'picked', color: 'warning' },
  { label: 'Shipped', value: 'shipped', color: 'info' },
  { label: 'Delivered', value: 'delivered', color: 'success' },
  { label: 'Invoiced', value: 'invoiced', color: 'secondary' },
  { label: 'Paid', value: 'paid', color: 'success' },
  { label: 'Cancelled', value: 'cancelled', color: 'error' },
];

const salesData = [
  { month: 'Jan', revenue: 45000, orders: 45 },
  { month: 'Feb', revenue: 52000, orders: 52 },
  { month: 'Mar', revenue: 48000, orders: 48 },
  { month: 'Apr', revenue: 61000, orders: 61 },
  { month: 'May', revenue: 55000, orders: 55 },
  { month: 'Jun', revenue: 72000, orders: 72 },
];

function SalesOrders() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  
  const { data, isLoading } = useQuery({
    queryKey: ['sales-orders', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/sales-orders?${params}`);
      return response.data;
    },
  });

  const getStatusColor = (status) => {
    const step = statusSteps.find(s => s.value === status);
    return step ? step.color : 'default';
  };

  const handleView = (order) => {
    setSelectedOrder(order);
    setOpenDialog(true);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value, page: 0 }));
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Sales Orders
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage customer sales orders and track fulfillment
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Pending color="warning" />
                </Box>
                <Box>
                  <Typography variant="h6">18</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Pending Approval
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'info.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <LocalShipping color="info" />
                </Box>
                <Box>
                  <Typography variant="h6">24</Typography>
                  <Typography variant="caption" color="textSecondary">
                    To Be Shipped
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <AttachMoney color="success" />
                </Box>
                <Box>
                  <Typography variant="h6">$245K</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Monthly Revenue
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Error color="error" />
                </Box>
                <Box>
                  <Typography variant="h6">3</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Overdue Orders
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Revenue Chart */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Sales Performance
        </Typography>
        <Box sx={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="revenue" fill="#0078D4" name="Revenue ($)" />
              <Bar yAxisId="right" dataKey="orders" fill="#00BC8C" name="Orders" />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Paper>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Orders" />
          <Tab label="Pending Approval" />
          <Tab label="To Ship" />
          <Tab label="Overdue" />
        </Tabs>
      </Paper>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search sales orders..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              InputProps={{
                startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All Status</MenuItem>
                {statusSteps.map(step => (
                  <MenuItem key={step.value} value={step.value}>
                    {step.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => setOpenDialog(true)}
                fullWidth
              >
                New Order
              </Button>
              <IconButton>
                <FilterList />
              </IconButton>
            </Box>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton>
                <Print />
              </IconButton>
              <IconButton>
                <Download />
              </IconButton>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Orders Table */}
      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>SO Number</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Order Date</TableCell>
                <TableCell>Requested Date</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.salesOrders?.slice(
                filters.page * filters.pageSize,
                (filters.page + 1) * filters.pageSize
              ).map((order) => (
                <TableRow key={order.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {order.so_number}
                    </Typography>
                  </TableCell>
                  <TableCell>{order.customer_name}</TableCell>
                  <TableCell>{new Date(order.order_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {order.requested_delivery_date ? 
                      new Date(order.requested_delivery_date).toLocaleDateString() : '-'}
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      ${parseFloat(order.total_amount).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={order.status.replace('_', ' ').toUpperCase()}
                      size="small"
                      color={getStatusColor(order.status)}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(order)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Edit fontSize="small" />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={data?.pagination?.total || 0}
          rowsPerPage={filters.pageSize}
          page={filters.page}
          onPageChange={(e, newPage) => setFilters(prev => ({ ...prev, page: newPage }))}
          onRowsPerPageChange={(e) => setFilters(prev => ({ ...prev, pageSize: parseInt(e.target.value, 10), page: 0 }))}
        />
      </Paper>

      {/* Top Customers */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Top Customers
        </Typography>
        <Grid container spacing={2}>
          {[
            { name: 'Global Trading Inc.', orders: 45, revenue: '$125,000' },
            { name: 'Tech Solutions Ltd.', orders: 32, revenue: '$89,500' },
            { name: 'Retail Chain Co.', orders: 28, revenue: '$76,200' },
            { name: 'Export Partners LLC', orders: 24, revenue: '$68,300' },
          ].map((customer, index) => (
            <Grid item xs={12} sm={6} md={3} key={index}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, mr: 2 }}>
                      <People color="primary" />
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {customer.name}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" color="textSecondary">
                      Orders
                    </Typography>
                    <Typography variant="body2">{customer.orders}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" color="textSecondary">
                      Revenue
                    </Typography>
                    <Typography variant="body2" fontWeight="medium">
                      {customer.revenue}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Order Dialog */}
      <SalesOrderDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
      />
    </Box>
  );
}

// Sales Order Dialog Component
function SalesOrderDialog({ open, onClose, order }) {
  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState({
    soNumber: '',
    customerId: '',
    orderDate: new Date().toISOString().split('T')[0],
    requestedDeliveryDate: '',
    currencyId: 1,
    priority: 'normal',
    notes: '',
    items: [],
  });

  React.useEffect(() => {
    if (order) {
      setFormData({
        soNumber: order.so_number,
        customerId: order.customer_id,
        orderDate: order.order_date,
        requestedDeliveryDate: order.requested_delivery_date || '',
        currencyId: order.currency_id,
        priority: order.priority,
        notes: order.notes || '',
        items: [],
      });
    }
  }, [order]);

  const steps = [
    'Customer Details',
    'Order Items',
    'Shipping & Payment',
    'Review & Submit',
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {order ? `Sales Order: ${order.so_number}` : 'Create Sales Order'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {order ? (
            // View mode
            <Box>
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    SO Number
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {order.so_number}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Status
                  </Typography>
                  <Chip
                    label={order.status.toUpperCase()}
                    color={getStatusColor(order.status)}
                    size="small"
                  />
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Customer
                  </Typography>
                  <Typography variant="body1">{order.customer_name}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Order Date
                  </Typography>
                  <Typography variant="body1">
                    {new Date(order.order_date).toLocaleDateString()}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Total Amount
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    ${parseFloat(order.total_amount).toLocaleString()}
                  </Typography>
                </Grid>
              </Grid>

              <Stepper activeStep={statusSteps.findIndex(s => s.value === order.status)} sx={{ mt: 3, mb: 3 }}>
                {statusSteps.map((step) => (
                  <Step key={step.label}>
                    <StepLabel>{step.label}</StepLabel>
                  </Step>
                ))}
              </Stepper>

              <Paper sx={{ p: 2, mb: 2 }}>
                <Typography variant="subtitle1" gutterBottom>
                  Order Items
                </Typography>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Product</TableCell>
                      <TableCell align="right">Quantity</TableCell>
                      <TableCell align="right">Price</TableCell>
                      <TableCell align="right">Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow>
                      <TableCell>Electronic Components</TableCell>
                      <TableCell align="right">100</TableCell>
                      <TableCell align="right">$25.00</TableCell>
                      <TableCell align="right">$2,500.00</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>Textile Materials</TableCell>
                      <TableCell align="right">50</TableCell>
                      <TableCell align="right">$15.00</TableCell>
                      <TableCell align="right">$750.00</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </Paper>
            </Box>
          ) : (
            // Create mode
            <Box>
              <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
              
              {activeStep === 0 && (
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="SO Number"
                      value={formData.soNumber}
                      onChange={(e) => setFormData(prev => ({ ...prev, soNumber: e.target.value }))}
                      required
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Customer</InputLabel>
                      <Select
                        value={formData.customerId}
                        label="Customer"
                        onChange={(e) => setFormData(prev => ({ ...prev, customerId: e.target.value }))}
                      >
                        <MenuItem value="1">Global Trading Inc.</MenuItem>
                        <MenuItem value="2">Tech Solutions Ltd.</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Order Date"
                      type="date"
                      value={formData.orderDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, orderDate: e.target.value }))}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Requested Delivery Date"
                      type="date"
                      value={formData.requestedDeliveryDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, requestedDeliveryDate: e.target.value }))}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                </Grid>
              )}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        {order ? (
          <>
            <Button onClick={onClose}>Close</Button>
            <Button variant="contained" startIcon={<Print />}>
              Print
            </Button>
            <Button variant="contained" startIcon={<LocalShipping />}>
              Create Shipment
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            {activeStep > 0 && (
              <Button onClick={() => setActiveStep(activeStep - 1)}>
                Back
              </Button>
            )}
            {activeStep < steps.length - 1 ? (
              <Button variant="contained" onClick={() => setActiveStep(activeStep + 1)}>
                Next
              </Button>
            ) : (
              <Button variant="contained" onClick={onClose}>
                Create Order
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

// Helper function for status color
function getStatusColor(status) {
  const statusSteps = [
    { value: 'draft', color: 'default' },
    { value: 'submitted', color: 'info' },
    { value: 'credit_check', color: 'warning' },
    { value: 'approved', color: 'primary' },
    { value: 'confirmed', color: 'success' },
    { value: 'picked', color: 'warning' },
    { value: 'shipped', color: 'info' },
    { value: 'delivered', color: 'success' },
    { value: 'invoiced', color: 'secondary' },
    { value: 'paid', color: 'success' },
    { value: 'cancelled', color: 'error' },
  ];
  const step = statusSteps.find(s => s.value === status);
  return step ? step.color : 'default';
}

export default SalesOrders;