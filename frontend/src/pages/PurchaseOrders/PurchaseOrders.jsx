import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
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
  List,
  ListItem,
  ListItemText,
  Card,
  CardContent,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Tabs,
  Tab,
  Menu,
  CircularProgress,
  Stack,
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
  MoreVert,
  Refresh,
  Receipt,
  ArrowUpward,
  ArrowDownward,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

const statusSteps = [
  { label: 'Draft', value: 'draft', color: 'default' },
  { label: 'Submitted', value: 'submitted', color: 'info' },
  { label: 'Approved', value: 'approved', color: 'primary' },
  { label: 'Sent', value: 'sent', color: 'warning' },
  { label: 'Confirmed', value: 'confirmed', color: 'success' },
  { label: 'Completed', value: 'completed', color: 'success' },
  { label: 'Cancelled', value: 'cancelled', color: 'error' },
];

// Top-level helper so dialog components can access status index
function getStatusIndex(status) {
  return statusSteps.findIndex(s => s.value === status);
}

function getStatusColor(status) {
  const step = statusSteps.find(s => s.value === status);
  return step ? step.color : 'default';
}

function PurchaseOrders() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [dialogMode, setDialogMode] = useState('create'); // 'create' | 'edit' | 'view'
  const [tabValue, setTabValue] = useState(0);
  
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const roles = currentUser?.roles || [];
  // Align permissions with Order Management dropdowns; allow sales_manager as well.
  const canCreatePo = roles.some(r => ['procurement_manager', 'system_admin', 'sales_manager'].includes(r));
  const canChangeStatus = roles.some(r => ['procurement_manager', 'system_admin', 'sales_manager'].includes(r));
  const canDeletePo = roles.some(r => ['procurement_manager', 'system_admin', 'sales_manager'].includes(r));

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/purchase-orders?${params}`);
      return response.data;
    },
  });

  const { data: products = [] } = useQuery({
    queryKey: ['po-products'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=100');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['po-suppliers'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?companyType=supplier&limit=100');
      return r.data?.companies || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: currencies = [] } = useQuery({
    queryKey: ['po-currencies'],
    queryFn: async () => {
      const r = await axios.get('/api/currencies?limit=100');
      return r.data?.currencies || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['purchase-orders-summary'],
    queryFn: async () => {
      const r = await axios.get('/api/purchase-orders/summary');
      return r.data;
    },
    staleTime: 60_000,
  });

  const { data: recentActivities = [], isLoading: isActivitiesLoading } = useQuery({
    queryKey: ['po-activities'],
    queryFn: async () => {
      const r = await axios.get('/api/purchase-orders/recent-activities?limit=6');
      return r.data || [];
    },
    staleTime: 60_000,
  });

  const summaryCards = useMemo(() => {
    const totals = summaryData || {};
    return [
      { label: 'Total POs', value: totals.total ?? (data?.pagination?.total || 0), color: 'primary', Icon: ShoppingCart },
      { label: 'Draft', value: totals.draft ?? totals.draft_count ?? 0, color: 'warning', Icon: Pending },
      { label: 'Submitted', value: totals.submitted ?? totals.submitted_count ?? 0, color: 'warning', Icon: ArrowUpward },
      { label: 'In Flight', value: totals.in_flight ?? totals.awaiting_delivery ?? 0, color: 'info', Icon: LocalShipping },
      { label: 'Delivered', value: totals.delivered ?? totals.delivered_count ?? totals.delivered_invoiced ?? 0, color: 'success', Icon: CheckCircle },
      { label: 'Invoiced', value: totals.invoiced ?? totals.invoiced_count ?? totals.delivered_invoiced ?? 0, color: 'primary', Icon: Receipt },
    ];
  }, [summaryData, data]);

  // Owner company (for print header/footer)
  const { data: ownerCompanies = [], isLoading: isOwnerLoading } = useQuery({
    queryKey: ['owner-company'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?companyType=owner&limit=1');
      return r.data?.companies || [];
    },
    staleTime: 60_000,
  });

  const ownerCompany = ownerCompanies[0] || null;
  const { data: ownerDetails = null } = useQuery({
    queryKey: ['owner-company-detail', ownerCompany?.id],
    queryFn: async () => {
      if (!ownerCompany?.id) return null;
      const r = await axios.get(`/api/companies/${ownerCompany.id}`);
      return r.data || null;
    },
    enabled: Boolean(ownerCompany?.id),
    staleTime: 60_000,
  });

  const formatYMD = (iso) => {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) {
        return (iso && iso.split && iso.split('T')[0]) || iso;
      }
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    } catch (e) {
      return (iso && iso.split && iso.split('T')[0]) || iso;
    }
  };

  const handlePrint = (data) => {
    if (!data) return;
    const ownerName = ownerDetails?.legal_name || ownerCompany?.legal_name || '';
    const ownerAddress = (() => {
      const a = ownerDetails?.addresses?.[0];
      if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
      return ownerCompany?.address_line1 || '';
    })();
    const ownerEmail = ownerDetails?.email || ownerCompany?.email || '';
    const ownerPhone = (() => { const phoneContact = ownerDetails?.contacts?.find((c) => c.phone); return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || ''; })();

    const orderDateFormatted = formatYMD(data.order_date || data.orderDate || data.created_at);
    const expectedFormatted = formatYMD(data.expected_delivery_date || data.expectedDeliveryDate);

    const itemsRows = (data.items || []).map((it) => `
      <tr>
        <td>${it.sku || ''}</td>
        <td>${it.product_name || it.name || ''}</td>
        <td style="text-align:right">${it.quantity_ordered ?? it.quantity ?? ''}</td>
        <td style="text-align:right">${it.unit_cost ?? it.unitCost ?? ''}</td>
        <td style="text-align:right">${it.line_total ?? it.lineTotal ?? ''}</td>
      </tr>`).join('');

    const doc = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${data.po_number || data.poNumber || ''}</title>
          <style>
            @page { size: auto; margin: 20mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0 0 60mm 0; }
            header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
            .owner { max-width:60%; }
            .po-meta { text-align:right; }
            table { width:100%; border-collapse:collapse; font-size:12px; page-break-inside: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            table th, table td { border:1px solid #ccc; padding:6px; }
            footer { position: fixed; bottom: 0; left: 0; right: 0; border-top:1px solid #ddd; padding:8px 12px; display:flex; justify-content:space-between; background:#fff; }
            @media print {
              footer { position: fixed; bottom: 0; left: 0; right: 0; }
              body { margin-bottom: 60mm; }
              .page-break { page-break-before: always; }
            }
          </style>
        </head>
        <body>
          <header>
            <div class="owner">
              <h2 style="margin:0 0 6px 0">${ownerName}</h2>
              <div style="font-size:12px;color:#444">${ownerAddress}</div>
              <div style="font-size:12px;color:#444">${ownerEmail}${ownerPhone ? ' • ' + ownerPhone : ''}</div>
            </div>
            <div class="po-meta">
              <div><strong>Purchase Order</strong></div>
              <div>${data.po_number || data.poNumber || ''}</div>
              <div style="margin-top:8px;font-size:13px">Order Date: ${orderDateFormatted}</div>
              <div style="font-size:13px">Expected: ${expectedFormatted}</div>
              <div style="margin-top:8px">Status: ${data.status || ''}</div>
            </div>
          </header>

          <section style="margin-top:6px;">
            <p style="margin:4px 0;"><strong>Supplier:</strong> ${data.supplier_name || data.supplier || ''}</p>
            <p style="margin:4px 0;"><strong>Notes:</strong> ${data.notes || data.note || ''}</p>
          </section>

          <table cellspacing="0" cellpadding="0">
            <thead><tr><th>SKU</th><th>Product</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Cost</th><th style="text-align:right">Line Total</th></tr></thead>
            <tbody>${itemsRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="3"></td>
                <td style="text-align:right">Subtotal</td>
                <td style="text-align:right">${data.subtotal != null ? Number(data.subtotal).toLocaleString() : ''} ${data.currency_code || data.currency || ''}</td>
              </tr>
              <tr>
                <td colspan="3"></td>
                <td style="text-align:right"><strong>Total</strong></td>
                <td style="text-align:right"><strong>${data.total_amount != null ? Number(data.total_amount).toLocaleString() : ''} ${data.currency_code || data.currency || ''}</strong></td>
              </tr>
            </tfoot>
          </table>

          <footer>
            <div>Generated: ${new Date().toLocaleString()}</div>
            <div>PO: ${data.po_number || data.poNumber || ''}</div>
          </footer>
        </body>
      </html>`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.open();
    win.document.write(doc);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 300);
  };

  const defaultCurrencyId = useMemo(() => {
    const etb = currencies.find((c) => (c.currency_code || c.code || '').toUpperCase() === 'ETB');
    return etb?.id ?? currencies[0]?.id ?? 1;
  }, [currencies]);

  // use top-level getStatusIndex

  const columns = [
    {
      field: 'po_number',
      headerName: 'PO Number',
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'supplier_name',
      headerName: 'Supplier',
      flex: 1,
    },
    {
      field: 'order_date',
      headerName: 'Order Date',
      width: 120,
    },
    {
      field: 'expected_delivery_date',
      headerName: 'Delivery Date',
      width: 130,
    },
    {
      field: 'total_amount',
      headerName: 'Amount',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          ${parseFloat(params.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 130,
      renderCell: (params) => (
        <Chip
          label={params.value.charAt(0).toUpperCase() + params.value.slice(1)}
          size="small"
          color={getStatusColor(params.value)}
          variant="outlined"
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <IconButton size="small" onClick={() => handleView(params.row)}>
            <Visibility fontSize="small" />
          </IconButton>
          <IconButton size="small">
            <Edit fontSize="small" />
          </IconButton>
        </Box>
      ),
    },
  ];

  const handleView = async (order) => {
    setDialogMode('view');
    setSelectedOrder({ loading: true });
    setOpenDialog(true);
    try {
      const r = await axios.get(`/api/purchase-orders/${order.id}`);
      setSelectedOrder(r.data);
    } catch (err) {
      setSelectedOrder({ error: err?.response?.data?.error || err?.message || 'Failed to load purchase order' });
    }
  };

  const handleEdit = async (row) => {
    try {
      const r = await axios.get(`/api/purchase-orders/${row.id}`);
      setDialogMode('edit');
      setSelectedOrder(r.data);
      setOpenDialog(true);
    } catch (err) {
      console.error('Failed to load PO for edit', err);
      setSelectedOrder({ error: err?.response?.data?.error || err?.message });
      setOpenDialog(true);
    }
  };

  const [statusMenu, setStatusMenu] = useState({ anchorEl: null, order: null });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => axios.put(`/api/purchase-orders/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries(['purchase-orders']),
  });

  const openStatusMenu = (event, order) => setStatusMenu({ anchorEl: event.currentTarget, order });
  const closeStatusMenu = () => setStatusMenu({ anchorEl: null, order: null });
  const handleStatusChange = (nextStatus) => {
    if (!statusMenu.order) return;
    statusMutation.mutate({ id: statusMenu.order.id, status: nextStatus }, { onSettled: closeStatusMenu });
  };

  const openCreateDialog = () => {
    setDialogMode('create');
    setSelectedOrder(null);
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
          Purchase Orders
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage supplier purchase orders and deliveries
        </Typography>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {(isSummaryLoading ? new Array(4).fill(null) : summaryCards).map((card, idx) => (
          <Grid size={{ xs: 12, sm: 6, md: 2 }} key={card ? card.label : idx}>
            <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, minHeight: 72 }}>
              {isSummaryLoading ? (
                <Box sx={{ width: 40, height: 40 }}>
                  <CircularProgress size={24} thickness={4} />
                </Box>
              ) : (
                <Box sx={{ bgcolor: `${card.color}.light`, p: 1, borderRadius: 1 }}>
                  <card.Icon color={card.color} />
                </Box>
              )}
              <Box sx={{ flex: 1 }}>
                {isSummaryLoading ? (
                  <>
                    <Box sx={{ width: '50%', height: 18, bgcolor: 'action.hover', borderRadius: 1, mb: 0.5 }} />
                    <Box sx={{ width: '80%', height: 12, bgcolor: 'action.hover', borderRadius: 1 }} />
                  </>
                ) : (
                  <>
                    <Typography variant="h6">{card.value}</Typography>
                    <Typography variant="body2" color="textSecondary">{card.label}</Typography>
                  </>
                )}
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Tabs */}
      {/* <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Orders" />
          <Tab label="Pending Approval" />
          <Tab label="Awaiting Delivery" />
          <Tab label="Overdue" />
        </Tabs>
      </Paper> */}

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search PO number, supplier, notes"
            value={filters.search}
            onChange={(e) => { handleFilterChange('search', e.target.value); setFilters(prev => ({ ...prev, page: 0 })); }}
            InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> }}
            sx={{ minWidth: 240, flex: '1 1 260px' }}
          />

          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => { handleFilterChange('status', e.target.value); setFilters(prev => ({ ...prev, page: 0 })); }}
            >
              <MenuItem value="">All</MenuItem>
              {statusSteps.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Supplier</InputLabel>
            <Select
              label="Supplier"
              value={filters.supplier || ''}
              onChange={(e) => { setFilters(prev => ({ ...prev, supplier: e.target.value, page: 0 })); }}
            >
              <MenuItem value="">All</MenuItem>
              {(suppliers || []).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.legal_name || s.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<Add />} onClick={openCreateDialog} disabled={!canCreatePo}>
              New PO
            </Button>
            <IconButton onClick={() => queryClient.invalidateQueries(['purchase-orders'])}>
              <Refresh />
            </IconButton>
            <IconButton>
              <FilterList />
            </IconButton>
            <IconButton>
              <Print />
            </IconButton>
            <IconButton>
              <Download />
            </IconButton>
          </Box>
        </Box>
      </Paper>

      {/* Orders Table */}
      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>PO Number</TableCell>
                <TableCell>Supplier</TableCell>
                <TableCell>Order Date</TableCell>
                <TableCell>Delivery Date</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.purchaseOrders?.slice(
                filters.page * filters.pageSize,
                (filters.page + 1) * filters.pageSize
              ).map((order) => (
                <TableRow key={order.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {order.po_number}
                    </Typography>
                  </TableCell>
                  <TableCell>{order.supplier_name}</TableCell>
                  <TableCell>{new Date(order.order_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {order.expected_delivery_date ? 
                      new Date(order.expected_delivery_date).toLocaleDateString() : '-'}
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      ${parseFloat(order.total_amount).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={order.status.charAt(0).toUpperCase() + order.status.slice(1)}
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
                      <IconButton size="small" onClick={() => handleEdit(order)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      {canChangeStatus && (
                        <IconButton size="small" onClick={(e) => openStatusMenu(e, order)} title="Change status">
                          <MoreVert fontSize="small" />
                        </IconButton>
                      )}
                      {canDeletePo && (
                        <IconButton size="small" color="error">
                          <Delete fontSize="small" />
                        </IconButton>
                      )}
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

      <Menu
        anchorEl={statusMenu.anchorEl}
        open={Boolean(statusMenu.anchorEl)}
        onClose={closeStatusMenu}
      >
        {statusSteps.map((s) => (
          <MenuItem key={s.value} onClick={() => handleStatusChange(s.value)} disabled={!statusMenu.order || statusMenu.order.status === s.value}>
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Recent Activities */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recent Activities
            </Typography>
            <List>
              {(isActivitiesLoading ? new Array(5).fill(null) : recentActivities).map((item, idx) => {
                  if (isActivitiesLoading) {
                  return (
                    <ListItem key={idx}>
                      <ListItemText
                        primary={<Box component="span" sx={{ display: 'inline-block', width: '70%', height: 12, bgcolor: 'action.hover', borderRadius: 1 }} />}
                        secondary={<Box component="span" sx={{ display: 'inline-block', width: '40%', height: 10, bgcolor: 'action.hover', borderRadius: 1, mt: 0.5 }} />}
                      />
                    </ListItem>
                  );
                }

                const when = item.activity_time ? new Date(item.activity_time).toLocaleString() : '—';
                const desc = item.po_number ? `PO ${item.po_number} • ${item.supplier_name || '—'} • ${item.status || ''}` : item.activity || 'Update';

                return (
                  <ListItem key={item.id || idx}>
                    <ListItemText primary={desc} secondary={when} />
                  </ListItem>
                );
              })}
              {!isActivitiesLoading && recentActivities.length === 0 && (
                <ListItem>
                  <ListItemText primary="No recent activities." />
                </ListItem>
              )}
            </List>
          </Paper>
        </Grid>
      </Grid>

      {/* Order Dialog */}
      <PurchaseOrderDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedOrder(null);
          setDialogMode('create');
        }}
        order={selectedOrder}
        mode={dialogMode}
      />
    </Box>
  );
}

// Purchase Order Dialog Component
function PurchaseOrderDialog({ open, onClose, order, mode = 'create' }) {
  const isViewMode = mode === 'view';
  const isEditMode = mode === 'edit';
  const [formData, setFormData] = useState({
    poNumber: '',
    supplierId: '',
    orderDate: new Date().toISOString().split('T')[0],
    expectedDeliveryDate: '',
    currencyId: 1,
    priority: 'normal',
    status: 'draft',
    notes: '',
    items: [{ productId: '', quantity: '', unitCost: '' }],
  });
  // Owner company for header/footer in dialog view mode
  const { data: ownerCompanies = [] } = useQuery({
    queryKey: ['owner-company-dialog'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?companyType=owner&limit=1');
      return r.data?.companies || [];
    },
    staleTime: 60_000,
  });
  const ownerCompany = ownerCompanies[0] || null;
  const { data: ownerDetails = null } = useQuery({
    queryKey: ['owner-company-detail-dialog', ownerCompany?.id],
    queryFn: async () => {
      if (!ownerCompany?.id) return null;
      const r = await axios.get(`/api/companies/${ownerCompany.id}`);
      return r.data || null;
    },
    enabled: Boolean(ownerCompany?.id),
    staleTime: 60_000,
  });

  const formatYMD = (iso) => {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) {
        return (iso && iso.split && iso.split('T')[0]) || iso;
      }
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    } catch (e) {
      return (iso && iso.split && iso.split('T')[0]) || iso;
    }
  };

  const handlePrint = (data) => {
    if (!data) return;

    const ownerName = ownerDetails?.legal_name || ownerCompany?.legal_name || '';
    const ownerEmail = ownerDetails?.email || ownerCompany?.email || '';
    const ownerPhone = (() => {
      const phoneContact = ownerDetails?.contacts?.find((c) => c.phone);
      return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || '';
    })();
    const ownerAddress = (() => {
      const a = ownerDetails?.addresses?.[0];
      if (a) {
        return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
      }
      return ownerCompany?.address_line1 || '';
    })();

    const orderDateFormatted = formatYMD(data.order_date || data.orderDate || data.created_at);
    const expectedFormatted = formatYMD(data.expected_delivery_date || data.expectedDeliveryDate);

    const itemsRows = (data.items || []).map((it) => `
      <tr>
        <td>${it.sku || ''}</td>
        <td>${it.product_name || it.name || ''}</td>
        <td style="text-align:right">${it.quantity_ordered ?? it.quantity ?? ''}</td>
        <td style="text-align:right">${it.unit_cost ?? it.unitCost ?? ''}</td>
        <td style="text-align:right">${it.line_total ?? it.lineTotal ?? ''}</td>
      </tr>`).join('');

    const doc = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${data.po_number || data.poNumber || ''}</title>
          <style>
            @page { size: auto; margin: 20mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0 0 60mm 0; }
            header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
            .owner { max-width:60%; }
            .po-meta { text-align:right; }
            table { width:100%; border-collapse:collapse; font-size:12px; page-break-inside: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            table th, table td { border:1px solid #ccc; padding:6px; }
            footer { position: fixed; bottom: 0; left: 0; right: 0; border-top:1px solid #ddd; padding:8px 12px; display:flex; justify-content:space-between; background:#fff; }
            @media print {
              footer { position: fixed; bottom: 0; left: 0; right: 0; }
              body { margin-bottom: 60mm; }
              .page-break { page-break-before: always; }
            }
          </style>
        </head>
        <body>
          <header>
            <div class="owner">
              <h2 style="margin:0 0 6px 0">${ownerName}</h2>
              <div style="font-size:12px;color:#444">${ownerAddress}</div>
              <div style="font-size:12px;color:#444">${ownerEmail}${ownerPhone ? ' • ' + ownerPhone : ''}</div>
            </div>
            <div class="po-meta">
              <div><strong>Purchase Order</strong></div>
              <div>${data.po_number || data.poNumber || ''}</div>
              <div style="margin-top:8px;font-size:13px">Order Date: ${orderDateFormatted}</div>
              <div style="font-size:13px">Expected: ${expectedFormatted}</div>
              <div style="margin-top:8px">Status: ${data.status || ''}</div>
            </div>
          </header>

          <section style="margin-top:6px;">
            <p style="margin:4px 0;"><strong>Supplier:</strong> ${data.supplier_name || data.supplier || ''}</p>
            <p style="margin:4px 0;"><strong>Notes:</strong> ${data.notes || data.note || ''}</p>
          </section>

          <table cellspacing="0" cellpadding="0">
            <thead><tr><th>SKU</th><th>Product</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Cost</th><th style="text-align:right">Line Total</th></tr></thead>
            <tbody>${itemsRows || '<tr><td colspan="5" style="text-align:center">No items</td></tr>'}</tbody>
            <tfoot>
              <tr>
                <td colspan="3"></td>
                <td style="text-align:right">Subtotal</td>
                <td style="text-align:right">${data.subtotal != null ? Number(data.subtotal).toLocaleString() : ''} ${data.currency_code || data.currency || ''}</td>
              </tr>
              <tr>
                <td colspan="3"></td>
                <td style="text-align:right"><strong>Total</strong></td>
                <td style="text-align:right"><strong>${data.total_amount != null ? Number(data.total_amount).toLocaleString() : ''} ${data.currency_code || data.currency || ''}</strong></td>
              </tr>
            </tfoot>
          </table>

          <footer>
            <div>Generated: ${new Date().toLocaleString()}</div>
            <div>PO: ${data.po_number || data.poNumber || ''}</div>
          </footer>
        </body>
      </html>`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.open();
    win.document.write(doc);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 300);
  };
  const generatePoNumber = () => {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PO-${ymd}-${rand}`;
  };
  // Local queries inside dialog to ensure data available in this scope
  const { data: products = [] } = useQuery({
    queryKey: ['po-dialog-products'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=100');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['po-dialog-suppliers'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?companyType=supplier&limit=100');
      return r.data?.companies || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: currencies = [] } = useQuery({
    queryKey: ['po-dialog-currencies'],
    queryFn: async () => {
      const r = await axios.get('/api/currencies?limit=100');
      return r.data?.currencies || r.data || [];
    },
    staleTime: 60_000,
  });

  const defaultCurrencyId = React.useMemo(() => {
    const etb = currencies.find((c) => (c.currency_code || c.code || '').toUpperCase() === 'ETB');
    return etb?.id ?? currencies[0]?.id ?? 1;
  }, [currencies]);

  React.useEffect(() => {
    if (!order && defaultCurrencyId) {
      setFormData((f) => ({ ...f, currencyId: defaultCurrencyId }));
    }
  }, [order, defaultCurrencyId]);

  React.useEffect(() => {
    if (open && !order) {
      setFormData((f) => ({ ...f, poNumber: f.poNumber || generatePoNumber(), currencyId: f.currencyId || defaultCurrencyId }));
    }
  }, [open, order, defaultCurrencyId]);

  const addItem = () => {
    setFormData((prev) => ({ ...prev, items: [...(prev.items || []), { productId: '', quantity: '', unitCost: '' }] }));
  };

  const removeItem = (idx) => {
    setFormData((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));
  };

  const updateItem = (idx, key, value) => {
    setFormData((prev) => {
      const items = [...(prev.items || [])];
      items[idx] = { ...items[idx], [key]: value };
      return { ...prev, items };
    });
  };

  const subtotal = React.useMemo(() => {
    return (formData.items || []).reduce((sum, it) => {
      const qty = Number(it.quantity) || 0;
      const cost = Number(it.unitCost) || 0;
      return sum + qty * cost;
    }, 0);
  }, [formData.items]);

  React.useEffect(() => {
    if (order) {
      setFormData({
        poNumber: order.po_number,
        supplierId: order.supplier_id,
        orderDate: order.order_date,
        expectedDeliveryDate: order.expected_delivery_date || '',
        currencyId: order.currency_id,
        priority: order.priority,
        status: order.status || 'draft',
        notes: order.notes || '',
        items: (order.items || []).map((it) => ({ productId: it.product_id, quantity: it.quantity_ordered ?? it.quantity, unitCost: it.unit_cost })),
      });
    }
  }, [order]);

  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (order && mode === 'edit') return axios.put(`/api/purchase-orders/${order.id}`, payload);
      if (order && mode === 'view') return Promise.resolve();
      return axios.post('/api/purchase-orders', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['purchase-orders']);
      onClose();
    }
  });

  const handleSubmit = (statusOverride) => {
    const payload = {
      poNumber: formData.poNumber,
      supplierId: formData.supplierId ? Number(formData.supplierId) : undefined,
      orderDate: formData.orderDate,
      expectedDeliveryDate: formData.expectedDeliveryDate || null,
      currencyId: formData.currencyId ? Number(formData.currencyId) : undefined,
      priority: formData.priority,
      status: statusOverride || formData.status || 'draft',
      notes: formData.notes,
      items: (formData.items || []).map((it) => ({
        product_id: it.productId ? Number(it.productId) : undefined,
        quantity_ordered: it.quantity === '' ? undefined : Number(it.quantity),
        unit_cost: it.unitCost === '' ? undefined : Number(it.unitCost),
      })),
    };

    mutation.mutate(payload);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{isViewMode ? 'Purchase Order Details' : isEditMode ? 'Edit Purchase Order' : 'New Purchase Order'}</DialogTitle>
      <DialogContent dividers sx={{ maxHeight: 640, overflowY: 'auto' }}>
        <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isViewMode ? (
            // View mode
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {order.loading && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CircularProgress size={18} />
                  <Typography variant="body2">Loading purchase order...</Typography>
                </Box>
              )}
              {order.error && !order.loading && (
                <Typography variant="body2" color="error">{order.error}</Typography>
              )}
              {!order.loading && !order.error && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="h6">{ownerDetails?.legal_name || ownerCompany?.legal_name || ''}</Typography>
                      <Typography variant="body2" color="textSecondary">
                        {(() => {
                          const a = ownerDetails?.addresses?.[0];
                          if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
                          return ownerCompany?.address_line1 || '';
                        })()}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        {(() => { const phoneContact = ownerDetails?.contacts?.find((c) => c.phone); return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || ''; })()}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ alignItems: 'flex-end' }}>
                      <Typography variant="body2">PO Number: {order.po_number}</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="body2" component="span">Status:</Typography>
                        <Chip
                          label={(order.status || '').toUpperCase()}
                          size="small"
                          color={getStatusColor(order.status)}
                        />
                      </Box>
                    </Stack>
                  </Box>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="subtitle2" color="textSecondary">Supplier</Typography>
                      <Typography variant="body1">{order.supplier_name || '—'}</Typography>
                      <Typography variant="body2" color="textSecondary">{order.supplier_address || order.supplier_address_line || ''}</Typography>
                      <Typography variant="body2" color="textSecondary">{order.supplier_phone || ''}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Grid container spacing={1}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Typography variant="subtitle2" color="textSecondary">Order Date</Typography>
                          <Typography variant="body2">{formatYMD(order.order_date || order.orderDate)}</Typography>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Typography variant="subtitle2" color="textSecondary">Expected Delivery</Typography>
                          <Typography variant="body2">{formatYMD(order.expected_delivery_date || order.expectedDeliveryDate)}</Typography>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <Typography variant="subtitle2" color="textSecondary">Notes</Typography>
                          <Typography variant="body2">{order.notes || '—'}</Typography>
                        </Grid>
                      </Grid>
                    </Grid>
                  </Grid>

                  <Stepper activeStep={getStatusIndex(order.status)} sx={{ mt: 1 }}>
                    {statusSteps.map((step) => (
                      <Step key={step.label}>
                        <StepLabel>{step.label}</StepLabel>
                      </Step>
                    ))}
                  </Stepper>

                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>SKU</TableCell>
                        <TableCell>Product</TableCell>
                        <TableCell align="right">Qty</TableCell>
                        <TableCell align="right">Unit Cost</TableCell>
                        <TableCell align="right">Line Total</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(order.items || []).map((it) => (
                        <TableRow key={it.id || it.product_id || JSON.stringify(it)}>
                          <TableCell>{it.sku}</TableCell>
                          <TableCell>{it.product_name || it.name}</TableCell>
                          <TableCell align="right">{it.quantity_ordered ?? it.quantity}</TableCell>
                          <TableCell align="right">{it.unit_cost ?? it.unitCost}</TableCell>
                          <TableCell align="right">{(it.line_total ?? (Number((it.quantity_ordered ?? it.quantity) || 0) * Number((it.unit_cost ?? it.unitCost) || 0))).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                        </TableRow>
                      ))}
                      {(order.items || []).length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} align="center">
                            <Typography variant="body2" color="textSecondary">No items.</Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>

                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="flex-end" spacing={3} sx={{ mt: 1 }}>
                    <Typography variant="body2">Subtotal: {order.subtotal != null ? Number(order.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (order.currency_code ? ' ' + order.currency_code : '') : '—'}</Typography>
                    <Typography variant="body2">Total: {order.total_amount != null ? Number(order.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (order.currency_code ? ' ' + order.currency_code : '') : '—'}</Typography>
                  </Stack>

                  <Box sx={{ mt: 2, borderTop: 1, borderColor: 'divider', pt: 1, display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        {(() => {
                          const a = ownerDetails?.addresses?.[0];
                          if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
                          return ownerCompany?.address_line1 || '';
                        })()}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        {(() => { const phoneContact = ownerDetails?.contacts?.find((c) => c.phone); return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || ''; })()}
                      </Typography>
                    </Box>
                  </Box>
                </>
              )}
            </Box>
          ) : (
            // Create mode
            <Box>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="PO Number"
                    value={formData.poNumber}
                    onChange={(e) => setFormData((f) => ({ ...f, poNumber: e.target.value }))}
                    InputProps={{ readOnly: isViewMode }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Supplier</InputLabel>
                    <Select
                      label="Supplier"
                      value={formData.supplierId}
                      onChange={(e) => setFormData((f) => ({ ...f, supplierId: e.target.value }))}
                    >
                      {(suppliers || []).map((s) => (
                        <MenuItem key={s.id} value={s.id}>{s.legal_name || s.name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Order Date"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={formData.orderDate}
                    onChange={(e) => setFormData((f) => ({ ...f, orderDate: e.target.value }))}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Expected Delivery Date"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={formData.expectedDeliveryDate}
                    onChange={(e) => setFormData((f) => ({ ...f, expectedDeliveryDate: e.target.value }))}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Currency</InputLabel>
                    <Select
                      label="Currency"
                      value={formData.currencyId}
                      onChange={(e) => setFormData((f) => ({ ...f, currencyId: e.target.value }))}
                    >
                      {(currencies || []).map((c) => (
                        <MenuItem key={c.id} value={c.id}>{c.currency_code || c.code || c.name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Notes"
                    multiline
                    minRows={2}
                    value={formData.notes}
                    onChange={(e) => setFormData((f) => ({ ...f, notes: e.target.value }))}
                  />
                </Grid>
              </Grid>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Order Items
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Product</TableCell>
                        <TableCell>Quantity</TableCell>
                        <TableCell>Unit Cost</TableCell>
                        <TableCell align="right">Line Total</TableCell>
                        <TableCell align="center">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(formData.items || []).map((it, idx) => {
                        const qty = Number(it.quantity) || 0;
                        const cost = Number(it.unitCost) || 0;
                        const lineTotal = qty * cost;
                        return (
                          <TableRow key={idx}>
                            <TableCell sx={{ minWidth: 200 }}>
                              <FormControl fullWidth size="small">
                                <Select
                                  displayEmpty
                                  value={it.productId}
                                  onChange={(e) => updateItem(idx, 'productId', e.target.value)}
                                >
                                  <MenuItem value=""><em>Select product</em></MenuItem>
                                  {(products || []).map((p) => (
                                    <MenuItem key={p.id} value={p.id}>{p.sku} — {p.name}</MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                            </TableCell>
                            <TableCell sx={{ minWidth: 120 }}>
                              <TextField
                                type="number"
                                size="small"
                                fullWidth
                                value={it.quantity}
                                onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                inputProps={{ min: 0 }}
                              />
                            </TableCell>
                            <TableCell sx={{ minWidth: 140 }}>
                              <TextField
                                type="number"
                                size="small"
                                fullWidth
                                value={it.unitCost}
                                onChange={(e) => updateItem(idx, 'unitCost', e.target.value)}
                                inputProps={{ min: 0, step: '0.01' }}
                              />
                            </TableCell>
                            <TableCell align="right">{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                            <TableCell align="center">
                              <IconButton size="small" onClick={() => removeItem(idx)} disabled={(formData.items || []).length === 1}>
                                <Delete fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mt: 1, alignItems: 'center' }}>
                  <Button startIcon={<Add />} onClick={addItem} sx={{ width: { xs: '100%', sm: 'auto' } }}>
                    Add Item
                  </Button>
                  <Box sx={{ flex: 1 }} />
                  <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>Subtotal: {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{formData.currencyId ? ' ' + (currencies.find(c => c.id === formData.currencyId)?.currency_code || '') : ''}</Typography>
                </Box>
              </Box>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        {isViewMode ? (
          <>
            <Button onClick={onClose}>Close</Button>
            <Button variant="contained" onClick={() => order && handlePrint(order)}>Print / PDF</Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button onClick={() => handleSubmit('draft')} disabled={mutation.isLoading}>Save Draft</Button>
            <Button variant="contained" onClick={() => handleSubmit()} disabled={mutation.isLoading}>{mutation.isLoading ? <CircularProgress size={18} /> : isEditMode ? 'Update PO' : 'Create PO'}</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default PurchaseOrders;