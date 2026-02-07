import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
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
  MenuItem,
  Menu,
  Select,
  FormControl,
  InputLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  DialogContentText,
  Grid,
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
  Phone,
  Refresh,
} from '@mui/icons-material';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'credit_check', label: 'Credit Check' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'picked', label: 'Picked' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'invoiced', label: 'Invoiced' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];

const ALLOWED_STATUS_TRANSITIONS = {
  draft: ['submitted', 'cancelled'],
  submitted: ['credit_check', 'approved', 'rejected', 'cancelled'],
  credit_check: ['approved', 'rejected', 'cancelled'],
  approved: ['confirmed', 'cancelled'],
  rejected: ['cancelled'],
  confirmed: ['picked', 'shipped', 'cancelled'],
  picked: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: ['invoiced', 'paid', 'cancelled'],
  invoiced: ['paid', 'cancelled'],
  paid: [],
  cancelled: [],
};

const getAllowedStatuses = (status) => new Set([status, ...(ALLOWED_STATUS_TRANSITIONS[status] || [])]);

function Orders() {
  const OWNER_COMPANY = {
    name: 'BizTrade Cloud',
    address: '123 Business Ave, Addis Ababa',
    contact: 'info@biztradecloud.example',
  };

  const { data: ownerCompanies = [], isLoading: isOwnerLoading } = useQuery({
    queryKey: ['owner-company'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?companyType=owner&limit=1');
      return r.data?.companies || [];
    },
    staleTime: 60_000,
  });

  const ownerCompany = ownerCompanies[0] || null;
  const { data: ownerDetails = null, isLoading: isOwnerDetailsLoading } = useQuery({
    queryKey: ['owner-company-detail', ownerCompany?.id],
    queryFn: async () => {
      if (!ownerCompany?.id) return null;
      const r = await axios.get(`/api/companies/${ownerCompany.id}`);
      return r.data || null;
    },
    enabled: Boolean(ownerCompany?.id),
    staleTime: 60_000,
  });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    customer: '',
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [dialogMode, setDialogMode] = useState('create');
  const [editingId, setEditingId] = useState(null);
  const [originalStatus, setOriginalStatus] = useState('draft');
  const [form, setForm] = useState({
    soNumber: '',
    customerId: '',
    orderDate: '',
    requestedDeliveryDate: '',
    currencyId: '',
    priority: 'normal',
    status: 'draft',
    notes: '',
    items: [{ productId: '', quantity: '', unitPrice: '' }],
  });
  const [statusMenu, setStatusMenu] = useState({ anchorEl: null, order: null });
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['sales-orders', filters, page, rowsPerPage],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', page + 1);
      params.append('limit', rowsPerPage);
      if (filters.search) params.append('search', filters.search);
      if (filters.status) params.append('status', filters.status);
      if (filters.customer) params.append('customerId', filters.customer);
      const r = await axios.get(`/api/sales-orders?${params.toString()}`);
      return r.data;
    },
    keepPreviousData: true,
  });

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['sales-orders-summary'],
    queryFn: async () => {
      const r = await axios.get('/api/sales-orders/summary');
      return r.data;
    },
    staleTime: 60_000,
  });

  const rows = data?.salesOrders || [];
  const total = data?.pagination?.total || 0;

  const { user: currentUser } = useAuth();
  const roles = currentUser?.roles || [];
  const canCreateSo = roles.some(r => ['sales_manager', 'system_admin'].includes(r));
  const canChangeStatus = roles.some(r => ['sales_manager', 'system_admin'].includes(r));
  const canDeleteSo = roles.some(r => ['sales_manager', 'system_admin'].includes(r));

  const { data: customers = [] } = useQuery({
    queryKey: ['so-customers'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?limit=100');
      return r.data?.companies || r.data?.items || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: currencies = [] } = useQuery({
    queryKey: ['so-currencies'],
    queryFn: async () => {
      const r = await axios.get('/api/currencies?limit=100');
      return r.data?.currencies || r.data || [];
    },
    staleTime: 60_000,
  });

  const defaultCurrencyId = useMemo(() => {
    const etb = currencies.find((c) => (c.currency_code || c.code || '').toUpperCase() === 'ETB');
    return etb?.id ?? currencies[0]?.id ?? '';
  }, [currencies]);

  const { data: products = [] } = useQuery({
    queryKey: ['so-products'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=100');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: recentActivities = [], isLoading: isActivitiesLoading } = useQuery({
    queryKey: ['so-activities'],
    queryFn: async () => {
      const r = await axios.get('/api/sales-orders/recent-activities?limit=6');
      return r.data || [];
    },
    staleTime: 60_000,
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'draft':
      case 'submitted':
        return 'warning';
      case 'credit_check':
      case 'confirmed':
      case 'picked':
      case 'invoiced':
        return 'info';
      case 'approved':
      case 'delivered':
      case 'paid':
        return 'success';
      case 'shipped':
        return 'primary';
      case 'rejected':
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'draft':
      case 'submitted':
        return <Pending />;
      case 'credit_check':
      case 'confirmed':
      case 'picked':
      case 'invoiced':
        return <LocalShipping />;
      case 'approved':
      case 'delivered':
      case 'paid':
        return <CheckCircle />;
      case 'shipped':
        return <LocalShipping />;
      case 'rejected':
      case 'cancelled':
        return <Error />;
      default:
        return null;
    }
  };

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

  const filteredData = rows; // backend filtering already applied

  const summaryCards = useMemo(() => {
    const totals = summaryData || {};
    return [
      { label: 'Total Orders', value: totals.total ?? total, color: 'primary', Icon: ShoppingCart },
      { label: 'Draft / Submitted', value: totals.draft_submitted ?? 0, color: 'warning', Icon: Pending },
      { label: 'In Flight', value: totals.in_flight ?? 0, color: 'info', Icon: LocalShipping },
      { label: 'Delivered / Invoiced', value: totals.delivered_invoiced ?? 0, color: 'success', Icon: CheckCircle },
    ];
  }, [summaryData, total]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleView = async (row) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const r = await axios.get(`/api/sales-orders/${row.id}`);
      setDetail(r.data);
    } catch (err) {
      setDetail({ error: err?.response?.data?.error || err?.message || 'Failed to load order' });
    } finally {
      setDetailLoading(false);
    }
  };

  const generateSoNumber = () => {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SO-${ymd}-${rand}`;
  };

  const openCreateDialog = () => {
    setDialogMode('create');
    setEditingId(null);
    setOriginalStatus('draft');
    setForm({
      soNumber: generateSoNumber(),
      customerId: '',
      orderDate: '',
      requestedDeliveryDate: '',
      currencyId: defaultCurrencyId,
      priority: 'normal',
      status: 'draft',
      notes: '',
      items: [{ productId: '', quantity: '', unitPrice: '' }],
    });
    setOpenDialog(true);
  };

  useEffect(() => {
    if (openDialog && dialogMode === 'create' && !form.currencyId && defaultCurrencyId) {
      setForm((f) => ({ ...f, currencyId: defaultCurrencyId }));
    }
  }, [openDialog, dialogMode, form.currencyId, defaultCurrencyId]);

  const addItem = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, { productId: '', quantity: '', unitPrice: '' }] }));
  };

  const removeItem = (idx) => {
    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));
  };

  const updateItem = (idx, key, value) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [key]: value };
      return { ...prev, items };
    });
  };

  const subtotal = useMemo(() => {
    return (form.items || []).reduce((sum, it) => {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unitPrice) || 0;
      return sum + qty * price;
    }, 0);
  }, [form.items]);

  const allowedFormStatuses = useMemo(() => {
    const base = dialogMode === 'edit' ? originalStatus : 'draft';
    return getAllowedStatuses(base);
  }, [dialogMode, originalStatus]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (editingId) {
        return axios.put(`/api/sales-orders/${editingId}`, payload);
      }
      return axios.post('/api/sales-orders', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sales-orders']);
      setOpenDialog(false);
      setEditingId(null);
      setDialogMode('create');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => axios.put(`/api/sales-orders/${id}/status`, { status }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['sales-orders']);
      if (detailOpen && detail?.id === variables.id) {
        handleView({ id: variables.id });
      }
    },
  });

  const handleSubmit = (statusOverride) => {
    const nextStatus = statusOverride || form.status || 'draft';
    const baseStatus = dialogMode === 'edit' ? originalStatus : 'draft';
    if (!getAllowedStatuses(baseStatus).has(nextStatus)) {
      window.alert(`Status change from ${baseStatus} to ${nextStatus} is not allowed`);
      return;
    }

    const payload = {
      soNumber: form.soNumber,
      customerId: form.customerId ? Number(form.customerId) : undefined,
      orderDate: form.orderDate,
      requestedDeliveryDate: form.requestedDeliveryDate || null,
      currencyId: form.currencyId ? Number(form.currencyId) : undefined,
      priority: form.priority,
      status: nextStatus,
      notes: form.notes,
      items: (form.items || []).map((it) => ({
        product_id: it.productId ? Number(it.productId) : undefined,
        quantity_ordered: it.quantity === '' ? undefined : Number(it.quantity),
        unit_price: it.unitPrice === '' ? undefined : Number(it.unitPrice),
      })),
    };
    mutation.mutate(payload);
  };

  const handleEdit = async (row) => {
    try {
      setDialogMode('edit');
      setEditingId(row.id);
      setOriginalStatus(row.status || 'draft');
      const r = await axios.get(`/api/sales-orders/${row.id}`);
      const d = r.data;
      setForm({
        soNumber: d.so_number,
        customerId: d.customer_id,
        orderDate: d.order_date ? d.order_date.slice(0, 10) : '',
        requestedDeliveryDate: d.requested_delivery_date ? d.requested_delivery_date.slice(0, 10) : '',
        currencyId: d.currency_id,
        priority: d.priority || 'normal',
        status: d.status || 'draft',
        notes: d.notes || '',
        items: (d.items || []).map((it) => ({
          productId: it.product_id,
          quantity: it.quantity_ordered ?? it.quantity,
          unitPrice: it.unit_price,
        })),
      });
      setOpenDialog(true);
    } catch (err) {
      setDetailOpen(true);
      setDetail({ error: err?.response?.data?.error || err?.message || 'Failed to load order for edit' });
    }
  };

  const openStatusMenu = (event, order) => {
    setStatusMenu({ anchorEl: event.currentTarget, order });
  };

  const closeStatusMenu = () => setStatusMenu({ anchorEl: null, order: null });

  const handleStatusChange = (nextStatus) => {
    if (!statusMenu.order) return;
    const allowed = getAllowedStatuses(statusMenu.order.status);
    if (!allowed.has(nextStatus) || nextStatus === statusMenu.order.status) {
      return;
    }
    statusMutation.mutate({ id: statusMenu.order.id, status: nextStatus }, { onSettled: closeStatusMenu });
  };

  const handlePrint = async (row) => {
    try {
      const data = detail && detail.id === row.id ? detail : (await axios.get(`/api/sales-orders/${row.id}`)).data;

      const ownerName = ownerDetails?.legal_name || ownerCompany?.legal_name || OWNER_COMPANY.name;
      const ownerEmail = ownerDetails?.email || ownerCompany?.email || OWNER_COMPANY.contact;
      const ownerPhone = (ownerDetails?.contacts && ownerDetails.contacts.find((c) => c.phone)?.phone) || ownerDetails?.phone || ownerCompany?.phone || '';
      const ownerAddress = (() => {
        const a = ownerDetails?.addresses?.[0];
        if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
        return ownerCompany?.address_line1 || OWNER_COMPANY.address;
      })();

      const orderDateFormatted = formatYMD(data.order_date);
      const requestedFormatted = formatYMD(data.requested_delivery_date);

      const itemsRows = (data.items || [])
        .map((it) => `
          <tr>
            <td>${it.sku || ''}</td>
            <td>${it.product_name || ''}</td>
            <td style="text-align:right">${it.quantity_ordered ?? it.quantity ?? ''}</td>
            <td style="text-align:right">${it.unit_price ?? ''}</td>
            <td style="text-align:right">${it.line_total ?? ''}</td>
          </tr>`)
        .join('');

      const doc = `<!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>${data.so_number}</title>
            <style>
              @page { size: auto; margin: 20mm; }
              body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0 0 60mm 0; }
              header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
              .owner { max-width:60%; }
              .so-meta { text-align:right; }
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
                <div class="so-meta">
                <div><strong>Sales Order</strong></div>
                <div>${data.so_number || ''}</div>
                <div style="margin-top:8px;font-size:13px">Sales Date: ${orderDateFormatted}</div>
                <div style="font-size:13px">Requested: ${requestedFormatted}</div>
                <div style="margin-top:8px">Status: ${data.status || ''}</div>
              </div>
            </header>

            <section style="margin-top:6px;">
              <p style="margin:4px 0;"><strong>Customer:</strong> ${data.customer_name || ''}</p>
              <p style="margin:4px 0;"><strong>Notes:</strong> ${data.notes || ''}</p>
            </section>

            <table cellspacing="0" cellpadding="0">
              <thead><tr><th>SKU</th><th>Product</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Line Total</th></tr></thead>
              <tbody>
                ${itemsRows || '<tr><td colspan="5" style="text-align:center">No items</td></tr>'}
              </tbody>
            </table>

            <div style="text-align:right;margin-top:12px;font-size:13px;">
              <div>Subtotal: ${data.subtotal != null ? Number(data.subtotal).toLocaleString() + (data.currency_code ? ' ' + data.currency_code : '') : ''}</div>
              <div><strong>Total: ${data.total_amount != null ? Number(data.total_amount).toLocaleString() + (data.currency_code ? ' ' + data.currency_code : '') : ''}</strong></div>
            </div>

            <footer>
              <div style="font-size:12px;color:#444">${ownerName} • ${ownerAddress}</div>
              <div style="font-size:12px;color:#444">${ownerEmail}${ownerPhone ? ' • ' + ownerPhone : ''}</div>
            </footer>
          </body>
        </html>`;

      const w = window.open('', '_blank');
      w.document.write(doc);
      w.document.close();
      w.focus();
      w.print();
    } catch (err) {
      window.alert(err?.response?.data?.error || err?.message || 'Failed to print order');
    }
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Order Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage purchase and sales orders
        </Typography>
      </Box>

      {/* Summary Cards (aligned to Inventory style) */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          mb: 3,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
        }}
      >
        {(isSummaryLoading ? new Array(4).fill(null) : summaryCards).map((card, idx) => (
          <Paper key={card ? card.label : idx} sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, minHeight: 72 }}>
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
                  <Typography variant="caption" color="textSecondary">{card.label}</Typography>
                </>
              )}
            </Box>
          </Paper>
        ))}
      </Box>

      {/* Filters and Actions (aligned to Quotations styling) */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search number, customer, notes"
            value={filters.search}
            onChange={(e) => { setFilters((f) => ({ ...f, search: e.target.value })); setPage(0); }}
            InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> }}
            sx={{ minWidth: 240, flex: '1 1 260px' }}
          />

          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => { setFilters((f) => ({ ...f, status: e.target.value })); setPage(0); }}
            >
              <MenuItem value="">All</MenuItem>
              {STATUS_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Customer</InputLabel>
            <Select
              label="Customer"
              value={filters.customer}
              onChange={(e) => { setFilters((f) => ({ ...f, customer: e.target.value })); setPage(0); }}
            >
              <MenuItem value="">All</MenuItem>
              {customers.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.legal_name || c.name || c.trading_name || c.company_code}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<Add />} onClick={openCreateDialog} disabled={!canCreateSo}>
              New Order
            </Button>
            <IconButton onClick={() => queryClient.invalidateQueries(['sales-orders'])}>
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
        {(isLoading || isFetching) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2 }}>
            <CircularProgress size={18} />
            <Typography variant="body2">Loading orders...</Typography>
          </Box>
        )}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Order No</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Items</TableCell>
                <TableCell align="right">Total Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredData
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((order) => (
                  <TableRow key={order.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {order.so_number}
                      </Typography>
                    </TableCell>
                    <TableCell>{order.customer_name}</TableCell>
                    <TableCell>{order.order_date ? new Date(order.order_date).toLocaleDateString() : '—'}</TableCell>
                    <TableCell align="right">{order.items_count || '—'}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight="medium">
                        {order.total_amount != null ? Number(order.total_amount).toLocaleString() : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getStatusIcon(order.status)}
                        label={(order.status || '').charAt(0).toUpperCase() + (order.status || '').slice(1)}
                        size="small"
                        color={getStatusColor(order.status)}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                                  <IconButton size="small" color="primary" onClick={() => handleView(order)}>
                          <Visibility fontSize="small" />
                        </IconButton>
                        <IconButton size="small" color="primary" onClick={() => handleEdit(order)}>
                          <Edit fontSize="small" />
                        </IconButton>
                                  {canChangeStatus && (
                                    <IconButton size="small" onClick={(e) => openStatusMenu(e, order)} title="Change status">
                                      <MoreVert fontSize="small" />
                                    </IconButton>
                                  )}
                                  {canDeleteSo && (
                                    <IconButton size="small" color="error">
                                      <Delete fontSize="small" />
                                    </IconButton>
                                  )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              {filteredData.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="textSecondary">No orders found.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={total}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper>

      {/* Quick Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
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
                        primary={<Box sx={{ width: '70%', height: 12, bgcolor: 'action.hover', borderRadius: 1 }} />}
                        secondary={<Box sx={{ width: '40%', height: 10, bgcolor: 'action.hover', borderRadius: 1, mt: 0.5 }} />}
                      />
                    </ListItem>
                  );
                }

                const when = item.activity_time ? new Date(item.activity_time).toLocaleString() : '—';
                const desc = item.so_number
                  ? `Order ${item.so_number} • ${item.customer_name || '—'} • ${item.status || ''}`
                  : item.activity || 'Order update';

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
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Order Summary
            </Typography>
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="textSecondary">
                    Today's Orders
                  </Typography>
                  <Typography variant="h6">24</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="textSecondary">
                    This Week's Revenue
                  </Typography>
                  <Typography variant="h6">$45,820</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="textSecondary">
                    Average Order Value
                  </Typography>
                  <Typography variant="h6">$1,920</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="body2" color="textSecondary">
                    Conversion Rate
                  </Typography>
                  <Typography variant="h6">3.2%</Typography>
                </Grid>
              </Grid>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Menu
        anchorEl={statusMenu.anchorEl}
        open={Boolean(statusMenu.anchorEl)}
        onClose={closeStatusMenu}
      >
        {STATUS_OPTIONS.map((opt) => {
          const allowed = statusMenu.order ? getAllowedStatuses(statusMenu.order.status) : new Set();
          const disabled = !statusMenu.order
            || !allowed.has(opt.value)
            || opt.value === statusMenu.order?.status
            || statusMutation.isLoading;
          return (
            <MenuItem
              key={opt.value}
              disabled={disabled}
              onClick={() => handleStatusChange(opt.value)}
            >
              {opt.label}
            </MenuItem>
          );
        })}
      </Menu>

      {/* New Order Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>{dialogMode === 'edit' ? 'Edit Sales Order' : 'New Sales Order'}</DialogTitle>
        <DialogContent dividers sx={{ maxHeight: 640, overflowY: 'auto' }}>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="SO Number"
                  value={form.soNumber}
                  onChange={(e) => setForm((f) => ({ ...f, soNumber: e.target.value }))}
                  InputProps={{ readOnly: dialogMode === 'edit' }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Customer</InputLabel>
                  <Select
                    label="Customer"
                    value={form.customerId}
                    onChange={(e) => setForm((f) => ({ ...f, customerId: e.target.value }))}
                  >
                    {customers.map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.legal_name || c.name || c.trading_name || c.company_code}</MenuItem>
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
                  value={form.orderDate}
                  onChange={(e) => setForm((f) => ({ ...f, orderDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Requested Delivery"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={form.requestedDeliveryDate}
                  onChange={(e) => setForm((f) => ({ ...f, requestedDeliveryDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Currency</InputLabel>
                  <Select
                    label="Currency"
                    value={form.currencyId}
                    onChange={(e) => setForm((f) => ({ ...f, currencyId: e.target.value }))}
                  >
                    {currencies.map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.currency_code || c.code || c.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Priority</InputLabel>
                  <Select
                    label="Priority"
                    value={form.priority}
                    onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                  >
                    <MenuItem value="low">Low</MenuItem>
                    <MenuItem value="normal">Normal</MenuItem>
                    <MenuItem value="high">High</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    label="Status"
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <MenuItem
                        key={opt.value}
                        value={opt.value}
                        disabled={!allowedFormStatuses.has(opt.value)}
                      >
                        {opt.label}
                      </MenuItem>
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
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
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
                      <TableCell>Unit Price</TableCell>
                      <TableCell align="right">Line Total</TableCell>
                      <TableCell align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(form.items || []).map((it, idx) => {
                      const qty = Number(it.quantity) || 0;
                      const price = Number(it.unitPrice) || 0;
                      const lineTotal = qty * price;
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
                                {products.map((p) => (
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
                              value={it.unitPrice}
                              onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                              inputProps={{ min: 0, step: '0.01' }}
                            />
                          </TableCell>
                          <TableCell align="right">{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                          <TableCell align="center">
                            <IconButton size="small" onClick={() => removeItem(idx)} disabled={(form.items || []).length === 1}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                <Button startIcon={<Add />} onClick={addItem}>
                  Add Item
                </Button>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 3 }}>
              <Typography variant="body2">Subtotal: {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            onClick={() => handleSubmit('draft')}
            disabled={mutation.isLoading || !allowedFormStatuses.has('draft')}
          >
            Save Draft
          </Button>
          <Button variant="contained" onClick={() => handleSubmit()} disabled={mutation.isLoading}>
            {mutation.isLoading ? 'Saving...' : dialogMode === 'edit' ? 'Update Order' : 'Create Order'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Sales Order Details</DialogTitle>
        <DialogContent dividers sx={{ maxHeight: 640, overflowY: 'auto' }}>
          {detailLoading && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} />
              <Typography variant="body2">Loading...</Typography>
            </Box>
          )}
          {!detailLoading && detail && !detail.error && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
                <Box>
                  <Typography variant="h6">{ownerDetails?.legal_name || ownerCompany?.legal_name || OWNER_COMPANY.name}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {(() => {
                      const a = ownerDetails?.addresses?.[0];
                      if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
                      return ownerCompany?.address_line1 || OWNER_COMPANY.address;
                    })()}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    {(() => {
                      const phoneContact = ownerDetails?.contacts?.find((c) => c.phone);
                      return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || OWNER_COMPANY.contact;
                    })()}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ alignItems: 'flex-end' }}>
                  <Typography variant="body2">SO Number: {detail.so_number}</Typography>
                  <Typography variant="body2">Status: {detail.status}</Typography>
                </Stack>
              </Box>
              <Typography variant="body2">Customer: {detail.customer_name}</Typography>
              <Typography variant="body2">Sales Date: {formatYMD(detail.order_date)}</Typography>
              <Typography variant="body2">Requested Delivery: {formatYMD(detail.requested_delivery_date)}</Typography>
              {/* Currency moved to postfix for amounts */}
              <Typography variant="body2">Notes: {detail.notes || '—'}</Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Product</TableCell>
                    <TableCell align="right">Qty</TableCell>
                    <TableCell align="right">Unit Price</TableCell>
                    <TableCell align="right">Line Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(detail.items || []).map((it) => (
                    <TableRow key={it.id}>
                      <TableCell>{it.sku}</TableCell>
                      <TableCell>{it.product_name}</TableCell>
                      <TableCell align="right">{it.quantity_ordered ?? it.quantity}</TableCell>
                      <TableCell align="right">{it.unit_price}</TableCell>
                      <TableCell align="right">{it.line_total}</TableCell>
                    </TableRow>
                  ))}
                  {(detail.items || []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        <Typography variant="body2" color="textSecondary">No items.</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <Stack direction="row" justifyContent="flex-end" spacing={3}>
                <Typography variant="body2">Subtotal: {detail.subtotal != null ? Number(detail.subtotal).toLocaleString() + (detail.currency_code ? ' ' + detail.currency_code : '') : '—'}</Typography>
                <Typography variant="body2">Total: {detail.total_amount != null ? Number(detail.total_amount).toLocaleString() + (detail.currency_code ? ' ' + detail.currency_code : '') : '—'}</Typography>
              </Stack>
              <Box sx={{ mt: 2, borderTop: 1, borderColor: 'divider', pt: 1, display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    {(() => {
                      const a = ownerDetails?.addresses?.[0];
                      if (a) return `${a.address_line1 || ''}${a.address_line2 ? ', ' + a.address_line2 : ''}${a.city ? ', ' + a.city : ''}${a.state_province ? ', ' + a.state_province : ''}${a.postal_code ? ' ' + a.postal_code : ''}${a.country_name ? ', ' + a.country_name : ''}`;
                      return ownerCompany?.address_line1 || OWNER_COMPANY.address;
                    })()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Phone fontSize="small" color="action" />
                  <Typography variant="body2" color="textSecondary">
                    {(() => {
                      const phoneContact = ownerDetails?.contacts?.find((c) => c.phone);
                      return phoneContact?.phone || ownerDetails?.phone || ownerCompany?.phone || OWNER_COMPANY.contact;
                    })()}
                  </Typography>
                </Box>
              </Box>
            </Box>
          )}
          {!detailLoading && detail && detail.error && (
            <DialogContentText color="error">{detail.error}</DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
          <Button startIcon={<Print />} onClick={() => detail && handlePrint(detail)}>Print / PDF</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// Import List components at the top
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';

export default Orders;