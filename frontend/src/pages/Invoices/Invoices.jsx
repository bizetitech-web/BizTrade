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
  Tabs,
  Tab,
  LinearProgress,
  Avatar,
  AvatarGroup,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  AttachMoney,
  CheckCircle,
  Pending,
  Error,
  Edit,
  Delete,
  Visibility,
  Print,
  Download,
  CreditCard,
  Receipt,
  AccountBalance,
  Payment,
  TrendingUp,
  TrendingDown,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const invoiceStatus = [
  { label: 'Draft', value: 'draft', color: 'default' },
  { label: 'Issued', value: 'issued', color: 'info' },
  { label: 'Sent', value: 'sent', color: 'primary' },
  { label: 'Partially Paid', value: 'partially_paid', color: 'warning' },
  { label: 'Paid', value: 'paid', color: 'success' },
  { label: 'Overdue', value: 'overdue', color: 'error' },
  { label: 'Cancelled', value: 'cancelled', color: 'error' },
];

const paymentMethods = [
  { value: 'bank_transfer', label: 'Bank Transfer', icon: <AccountBalance /> },
  { value: 'credit_card', label: 'Credit Card', icon: <CreditCard /> },
  { value: 'cash', label: 'Cash', icon: <AttachMoney /> },
  { value: 'check', label: 'Check', icon: <Receipt /> },
];

const revenueData = [
  { month: 'Jan', revenue: 42000, outstanding: 15000 },
  { month: 'Feb', revenue: 48000, outstanding: 18000 },
  { month: 'Mar', revenue: 52000, outstanding: 22000 },
  { month: 'Apr', revenue: 61000, outstanding: 25000 },
  { month: 'May', revenue: 58000, outstanding: 20000 },
  { month: 'Jun', revenue: 72000, outstanding: 30000 },
];

function Invoices() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    type: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  
  const { data, isLoading } = useQuery({
    queryKey: ['invoices', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.type) params.append('invoiceType', filters.type);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/invoices?${params}`);
      return response.data;
    },
  });

  const getStatusColor = (status) => {
    const step = invoiceStatus.find(s => s.value === status);
    return step ? step.color : 'default';
  };

  const handleView = (invoice) => {
    setSelectedInvoice(invoice);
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
          Invoices & Payments
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage invoices, track payments, and monitor cash flow
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <AttachMoney color="primary" />
                </Box>
                <Box>
                  <Typography variant="h6">$245K</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Total Revenue
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <TrendingUp sx={{ color: 'success.main', mr: 1 }} fontSize="small" />
                <Typography variant="caption" color="success.main">
                  +12.5% from last month
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Pending color="warning" />
                </Box>
                <Box>
                  <Typography variant="h6">$45K</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Outstanding
                  </Typography>
                </Box>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={18} 
                color="warning" 
                sx={{ mt: 1, height: 6, borderRadius: 3 }}
              />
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
                  <Typography variant="h6">$12.5K</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Overdue
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <TrendingDown sx={{ color: 'error.main', mr: 1 }} fontSize="small" />
                <Typography variant="caption" color="error.main">
                  3 invoices overdue
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <CheckCircle color="success" />
                </Box>
                <Box>
                  <Typography variant="h6">94%</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Collection Rate
                  </Typography>
                </Box>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={94} 
                color="success" 
                sx={{ mt: 1, height: 6, borderRadius: 3 }}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Revenue Chart */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Revenue & Outstanding Trends
        </Typography>
        <Box sx={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Area type="monotone" dataKey="revenue" stroke="#0078D4" fill="#0078D4" fillOpacity={0.3} />
              <Area type="monotone" dataKey="outstanding" stroke="#FF6B35" fill="#FF6B35" fillOpacity={0.3} />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      </Paper>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Invoices" />
          <Tab label="Outstanding" />
          <Tab label="Overdue" />
          <Tab label="Paid" />
          <Tab label="Sales Invoices" />
          <Tab label="Purchase Invoices" />
        </Tabs>
      </Paper>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search invoices..."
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
                {invoiceStatus.map(status => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Type</InputLabel>
              <Select
                value={filters.type}
                label="Type"
                onChange={(e) => handleFilterChange('type', e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="sales">Sales</MenuItem>
                <MenuItem value="purchase">Purchase</MenuItem>
                <MenuItem value="expense">Expense</MenuItem>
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
                New Invoice
              </Button>
              <IconButton>
                <FilterList />
              </IconButton>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Invoices Table */}
      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Invoice No</TableCell>
                <TableCell>Customer/Supplier</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Due Date</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Payment Method</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.invoices?.slice(
                filters.page * filters.pageSize,
                (filters.page + 1) * filters.pageSize
              ).map((invoice) => (
                <TableRow key={invoice.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {invoice.invoice_number}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {invoice.invoice_type}
                    </Typography>
                  </TableCell>
                  <TableCell>{invoice.entity_name}</TableCell>
                  <TableCell>{new Date(invoice.invoice_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Typography 
                      variant="body2" 
                      color={new Date(invoice.due_date) < new Date() ? 'error' : 'inherit'}
                    >
                      {new Date(invoice.due_date).toLocaleDateString()}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      ${parseFloat(invoice.total_amount).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={invoice.status.replace('_', ' ').toUpperCase()}
                      size="small"
                      color={getStatusColor(invoice.status)}
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {paymentMethods.find(m => m.value === invoice.payment_method)?.icon || <CreditCard />}
                      <Typography variant="body2">
                        {paymentMethods.find(m => m.value === invoice.payment_method)?.label || 'Bank Transfer'}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(invoice)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Receipt fontSize="small" />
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

      {/* Recent Payments */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Recent Payments</Typography>
          <Button size="small" startIcon={<Payment />}>
            Record Payment
          </Button>
        </Box>
        <Grid container spacing={2}>
          {[
            { id: 1, invoice: 'INV-00123', amount: '$2,450.00', date: '2024-01-15', method: 'Bank Transfer', customer: 'Global Trading Inc.' },
            { id: 2, invoice: 'INV-00124', amount: '$1,890.50', date: '2024-01-14', method: 'Credit Card', customer: 'Tech Solutions Ltd.' },
            { id: 3, invoice: 'INV-00125', amount: '$3,210.75', date: '2024-01-13', method: 'Bank Transfer', customer: 'Retail Chain Co.' },
            { id: 4, invoice: 'INV-00126', amount: '$890.25', date: '2024-01-12', method: 'Cash', customer: 'Export Partners LLC' },
          ].map((payment) => (
            <Grid item xs={12} sm={6} md={3} key={payment.id}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="body2" fontWeight="medium">
                      {payment.invoice}
                    </Typography>
                    <Chip label="Paid" size="small" color="success" />
                  </Box>
                  <Typography variant="h6" gutterBottom>
                    {payment.amount}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" display="block">
                    {payment.customer}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" display="block">
                    {payment.date} • {payment.method}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Invoice Dialog */}
      <InvoiceDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedInvoice(null);
        }}
        invoice={selectedInvoice}
      />
    </Box>
  );
}

// Invoice Dialog Component
function InvoiceDialog({ open, onClose, invoice }) {
  const [activeTab, setActiveTab] = useState(0);
  const [paymentAmount, setPaymentAmount] = useState('');

  const invoiceItems = [
    { description: 'Electronic Components', quantity: 100, price: 25.00, total: 2500.00 },
    { description: 'Textile Materials', quantity: 50, price: 15.00, total: 750.00 },
    { description: 'Packaging Materials', quantity: 200, price: 2.50, total: 500.00 },
  ];

  const payments = [
    { date: '2024-01-10', amount: 1000.00, method: 'Bank Transfer', reference: 'REF-001' },
    { date: '2024-01-15', amount: 2000.00, method: 'Credit Card', reference: 'REF-002' },
  ];

  const subtotal = invoiceItems.reduce((sum, item) => sum + item.total, 0);
  const tax = subtotal * 0.10;
  const total = subtotal + tax;
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const outstanding = total - paid;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        {invoice ? `Invoice: ${invoice.invoice_number}` : 'Create Invoice'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {invoice ? (
            // View mode
            <Box>
              <Paper sx={{ p: 3, mb: 3 }}>
                <Grid container spacing={3}>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Invoice Number
                    </Typography>
                    <Typography variant="h6">{invoice.invoice_number}</Typography>
                  </Grid>
                  <Grid item xs={6} sx={{ textAlign: 'right' }}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Status
                    </Typography>
                    <Chip
                      label={invoice.status.replace('_', ' ').toUpperCase()}
                      color={getStatusColor(invoice.status)}
                      size="medium"
                    />
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Customer/Supplier
                    </Typography>
                    <Typography variant="body1">{invoice.entity_name}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Invoice Date
                    </Typography>
                    <Typography variant="body1">
                      {new Date(invoice.invoice_date).toLocaleDateString()}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Due Date
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {new Date(invoice.due_date).toLocaleDateString()}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Total Amount
                    </Typography>
                    <Typography variant="h5" color="primary">
                      ${parseFloat(invoice.total_amount).toLocaleString()}
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>

              <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}>
                  <Tab label="Items" />
                  <Tab label="Payments" />
                  <Tab label="Payment History" />
                </Tabs>
              </Box>

              {activeTab === 0 && (
                <Paper sx={{ p: 3, mb: 3 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Description</TableCell>
                        <TableCell align="right">Quantity</TableCell>
                        <TableCell align="right">Unit Price</TableCell>
                        <TableCell align="right">Total</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {invoiceItems.map((item, index) => (
                        <TableRow key={index}>
                          <TableCell>{item.description}</TableCell>
                          <TableCell align="right">{item.quantity}</TableCell>
                          <TableCell align="right">${item.price.toFixed(2)}</TableCell>
                          <TableCell align="right">${item.total.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell rowSpan={3} />
                        <TableCell colSpan={2}>
                          <Typography variant="subtitle2">Subtotal</Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle2">${subtotal.toFixed(2)}</Typography>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell colSpan={2}>
                          <Typography variant="subtitle2">Tax (10%)</Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle2">${tax.toFixed(2)}</Typography>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell colSpan={2}>
                          <Typography variant="subtitle1" fontWeight="bold">
                            Total
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle1" fontWeight="bold">
                            ${total.toFixed(2)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </Paper>
              )}

              {activeTab === 1 && (
                <Paper sx={{ p: 3, mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Record Payment
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        fullWidth
                        label="Payment Amount"
                        type="number"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        InputProps={{
                          startAdornment: <AttachMoney sx={{ mr: 1, color: 'text.secondary' }} />,
                        }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <FormControl fullWidth>
                        <InputLabel>Payment Method</InputLabel>
                        <Select label="Payment Method">
                          {paymentMethods.map(method => (
                            <MenuItem key={method.value} value={method.value}>
                              {method.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <Button
                        fullWidth
                        variant="contained"
                        startIcon={<Payment />}
                        sx={{ height: '56px' }}
                      >
                        Record Payment
                      </Button>
                    </Grid>
                  </Grid>

                  <Box sx={{ mt: 3, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                    <Grid container spacing={2}>
                      <Grid item xs={4}>
                        <Typography variant="subtitle2" color="textSecondary">
                          Total Amount
                        </Typography>
                        <Typography variant="h6">${total.toFixed(2)}</Typography>
                      </Grid>
                      <Grid item xs={4}>
                        <Typography variant="subtitle2" color="textSecondary">
                          Paid Amount
                        </Typography>
                        <Typography variant="h6" color="success.main">
                          ${paid.toFixed(2)}
                        </Typography>
                      </Grid>
                      <Grid item xs={4}>
                        <Typography variant="subtitle2" color="textSecondary">
                          Outstanding
                        </Typography>
                        <Typography variant="h6" color={outstanding > 0 ? 'error.main' : 'success.main'}>
                          ${outstanding.toFixed(2)}
                        </Typography>
                      </Grid>
                    </Grid>
                  </Box>
                </Paper>
              )}
            </Box>
          ) : (
            // Create mode
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Invoice Details
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField fullWidth label="Invoice Number" required />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Invoice Type</InputLabel>
                        <Select label="Invoice Type">
                          <MenuItem value="sales">Sales Invoice</MenuItem>
                          <MenuItem value="purchase">Purchase Invoice</MenuItem>
                          <MenuItem value="expense">Expense Invoice</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Invoice Date"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Due Date"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControl fullWidth>
                        <InputLabel>Customer/Supplier</InputLabel>
                        <Select label="Customer/Supplier">
                          <MenuItem value="1">Global Trading Inc.</MenuItem>
                          <MenuItem value="2">Tech Solutions Ltd.</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Summary
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Subtotal</Typography>
                      <Typography variant="body2">$0.00</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Tax</Typography>
                      <Typography variant="body2">$0.00</Typography>
                    </Box>
                    <Divider sx={{ my: 1 }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1">Total</Typography>
                      <Typography variant="subtitle1" fontWeight="bold">
                        $0.00
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              </Grid>
            </Grid>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {invoice ? 'Close' : 'Cancel'}
        </Button>
        {invoice ? (
          <>
            <Button variant="outlined" startIcon={<Print />}>
              Print
            </Button>
            <Button variant="contained" startIcon={<Receipt />}>
              Send Invoice
            </Button>
          </>
        ) : (
          <Button variant="contained" onClick={onClose}>
            Create Invoice
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

// Import Divider
import Divider from '@mui/material/Divider';

// Helper function for status color
function getStatusColor(status) {
  const invoiceStatus = [
    { value: 'draft', color: 'default' },
    { value: 'issued', color: 'info' },
    { value: 'sent', color: 'primary' },
    { value: 'partially_paid', color: 'warning' },
    { value: 'paid', color: 'success' },
    { value: 'overdue', color: 'error' },
    { value: 'cancelled', color: 'error' },
  ];
  const step = invoiceStatus.find(s => s.value === status);
  return step ? step.color : 'default';
}

export default Invoices;