import React, { useMemo, useState } from 'react';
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
  Menu,
  Snackbar,
  Alert,
  Stack,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  Add,
  Search,
  Refresh,
  Description,
  Delete,
  Visibility,
  Edit,
  MoreVert,
  Print,
} from '@mui/icons-material';

const statusColors = {
  draft: 'default',
  sent: 'info',
  accepted: 'success',
  rejected: 'error',
  expired: 'warning',
  converted: 'success',
};

// Helper to use the requested Grid "size" pattern while keeping the stable Grid component
// const Grid = ({ size, ...props }) => (
//   <Grid item {...(size || {})} {...props} />
// );

function Quotations() {
  const generateQuotationNumber = () => {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `QT-${ymd}-${rand}`;
  };

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filters, setFilters] = useState({ search: '', status: '', customer: '' });
  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState('create');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    quotationNumber: '',
    customerId: '',
    currencyId: '',
    quotationDate: '',
    validUntil: '',
    taxRate: '',
    subject: '',
    notes: '',
    termsConditions: '',
    status: 'draft',
    items: [{ productId: '', quantity: '', unitPrice: '', discountPercentage: '' }],
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [statusMenuAnchor, setStatusMenuAnchor] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['quotations', filters, page, rowsPerPage],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', page + 1);
      params.append('limit', rowsPerPage);
      if (filters.search) params.append('search', filters.search);
      if (filters.status) params.append('status', filters.status);
      if (filters.customer) params.append('customerId', filters.customer);
      const r = await axios.get(`/api/quotations?${params.toString()}`);
      return r.data;
    },
    keepPreviousData: true,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['quotationCustomers'],
    queryFn: async () => {
      const r = await axios.get('/api/companies?limit=100');
      return r.data?.companies || r.data?.items || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: currencies = [] } = useQuery({
    queryKey: ['quotationCurrencies'],
    queryFn: async () => {
      const r = await axios.get('/api/currencies?limit=100');
      return r.data?.currencies || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['quotationProducts'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=100');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const rows = data?.items || [];
  const total = data?.pagination?.total || 0;

  const totals = useMemo(() => {
    const statusCounts = rows.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {});
    const totalValue = rows.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0);
    const totalCount = data?.pagination?.total || rows.length || 0;
    return { statusCounts, totalValue, totalCount };
  }, [rows, data?.pagination?.total]);

  const calcItemsTotals = useMemo(() => {
    const items = form.items || [];
    const subtotal = items.reduce((sum, it) => {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unitPrice) || 0;
      const disc = Number(it.discountPercentage) || 0;
      return sum + qty * price * (1 - disc / 100);
    }, 0);
    const taxRate = Number(form.taxRate) || 0;
    const totalAmount = subtotal * (1 + taxRate / 100);
    return { subtotal, totalAmount };
  }, [form.items, form.taxRate]);

  const closeDialog = () => setOpenDialog(false);

  const fetchQuotationDetail = async (id) => {
    const r = await axios.get(`/api/quotations/${id}`);
    return r.data;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.quotationNumber) throw new Error('Quotation number required');
      if (!form.customerId) throw new Error('Customer required');
      if (!form.currencyId) throw new Error('Currency required');
      if (!form.quotationDate) throw new Error('Quotation date required');
      if (!form.validUntil) throw new Error('Valid until required');

      const quotationNumber = form.quotationNumber || generateQuotationNumber();

      const payload = {
        quotationNumber,
        customerId: Number(form.customerId),
        currencyId: Number(form.currencyId),
        quotationDate: form.quotationDate,
        validUntil: form.validUntil,
        taxRate: form.taxRate === '' ? undefined : Number(form.taxRate),
        subject: form.subject,
        notes: form.notes,
        termsConditions: form.termsConditions,
        status: form.status,
        items: (form.items || []).map((it) => ({
          productId: it.productId ? Number(it.productId) : undefined,
          quantity: it.quantity === '' ? undefined : Number(it.quantity),
          unitPrice: it.unitPrice === '' ? undefined : Number(it.unitPrice),
          discountPercentage: it.discountPercentage === '' ? undefined : Number(it.discountPercentage),
          notes: it.notes,
        })),
      };

      if (editingId) {
        return axios.put(`/api/quotations/${editingId}`, payload);
      }

      return axios.post('/api/quotations', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['quotations']);
      setSnackbar({ open: true, message: 'Quotation created', severity: 'success' });
      setOpenDialog(false);
      setEditingId(null);
      setDialogMode('create');
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed', severity: 'error' });
    },
  });

  const handleChangePage = (_event, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const updateItem = (idx, key, value) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [key]: value };
      return { ...prev, items };
    });
  };

  const addItem = () => setForm((prev) => ({ ...prev, items: [...prev.items, { productId: '', quantity: '', unitPrice: '', discountPercentage: '' }] }));
  const removeItem = (idx) => setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));

  const openCreateDialog = () => {
    setForm((prev) => ({
      ...prev,
      quotationNumber: generateQuotationNumber(),
      status: prev.status || 'draft',
    }));
    setDialogMode('create');
    setEditingId(null);
    setOpenDialog(true);
  };

  const handleView = async (row) => {
    try {
      const data = await fetchQuotationDetail(row.id);
      setDetail(data);
      setDetailOpen(true);
    } catch (err) {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed to load quotation', severity: 'error' });
    }
  };

  const handleEdit = async (row) => {
    if (!['draft', 'sent'].includes(row.status)) return;
    try {
      const data = await fetchQuotationDetail(row.id);
      setEditingId(row.id);
      setDialogMode('edit');
      setForm({
        quotationNumber: data.quotation_number,
        customerId: data.customer_id,
        currencyId: data.currency_id,
        quotationDate: data.quotation_date?.slice(0, 10) || '',
        validUntil: data.valid_until?.slice(0, 10) || '',
        taxRate: data.tax_rate ?? '',
        subject: data.subject || '',
        notes: data.notes || '',
        termsConditions: data.terms_conditions || '',
        status: data.status || 'draft',
        items: (data.items || []).map((it) => ({
          productId: it.product_id,
          quantity: it.quantity,
          unitPrice: it.unit_price,
          discountPercentage: it.discount_percentage,
          notes: it.notes || '',
        })) || [{ productId: '', quantity: '', unitPrice: '', discountPercentage: '' }],
      });
      setOpenDialog(true);
    } catch (err) {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed to load quotation', severity: 'error' });
    }
  };

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) => axios.patch(`/api/quotations/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries(['quotations']);
      setStatusMenuAnchor(null);
      setStatusTarget(null);
      setSnackbar({ open: true, message: 'Status updated', severity: 'success' });
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed to update status', severity: 'error' });
    },
  });

  const handleStatusMenu = (event, row) => {
    setStatusAnchor(event.currentTarget);
    setStatusTarget(row);
  };

  const handleStatusChange = (status) => {
    if (!statusTarget) return;
    statusMutation.mutate({ id: statusTarget.id, status });
  };

  const handlePrint = async (row) => {
    try {
      const data = detail && detail.id === row.id ? detail : await fetchQuotationDetail(row.id);
      const itemsRows = (data.items || []).map((it) => `
        <tr>
          <td>${it.sku || ''}</td>
          <td>${it.product_name || ''}</td>
          <td style="text-align:right">${it.quantity}</td>
          <td style="text-align:right">${it.unit_price}</td>
          <td style="text-align:right">${it.discount_percentage || 0}</td>
          <td style="text-align:right">${it.line_total}</td>
        </tr>`).join('');
      const doc = `<!doctype html><html><head><title>${data.quotation_number}</title></head><body>
        <h2>Quotation ${data.quotation_number}</h2>
        <p>Customer: ${data.customer_name || ''}</p>
        <p>Date: ${data.quotation_date || ''} | Valid Until: ${data.valid_until || ''}</p>
        <p>Status: ${data.status}</p>
        <table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse;font-family:Arial;font-size:12px;">
          <thead><tr><th>SKU</th><th>Product</th><th>Qty</th><th>Unit Price</th><th>Disc %</th><th>Line Total</th></tr></thead>
          <tbody>${itemsRows}</tbody>
        </table>
        <p style="text-align:right;margin-top:12px;">Subtotal: ${data.subtotal}</p>
        <p style="text-align:right;">Total: ${data.total_amount}</p>
      </body></html>`;
      const w = window.open('', '_blank');
      w.document.write(doc);
      w.document.close();
      w.focus();
      w.print();
    } catch (err) {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed to print/download', severity: 'error' });
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Typography variant="h5">Quotations</Typography>
          <Typography variant="body2" color="textSecondary">Manage customer quotations</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" startIcon={<Add />} onClick={openCreateDialog}>
            New Quotation
          </Button>
          <IconButton onClick={() => queryClient.invalidateQueries(['quotations'])}><Refresh /></IconButton>
        </Box>
      </Box>

      {(() => {
        const cards = [
          { label: 'Total Quotations', value: totals.totalCount, color: 'primary', bg: 'primary.light' },
          { label: 'Draft', value: totals.statusCounts.draft || 0, color: 'default', bg: 'grey.200' },
          { label: 'Sent', value: totals.statusCounts.sent || 0, color: 'info', bg: 'info.light' },
          { label: 'Accepted', value: totals.statusCounts.accepted || 0, color: 'success', bg: 'success.light' },
          { label: 'Rejected', value: totals.statusCounts.rejected || 0, color: 'error', bg: 'error.light' },
          { label: 'Converted', value: totals.statusCounts.converted || 0, color: 'secondary', bg: 'secondary.light' },
        ];
        return (
          <Box sx={{ display: 'grid', gap: 2, mb: 3, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(6, 1fr)' } }}>
            {cards.map((card) => (
              <Paper key={card.label} sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ bgcolor: card.bg, p: 1, borderRadius: 1 }}>
                  <Description color={card.color} />
                </Box>
                <Box>
                  <Typography variant="h6">{card.value}</Typography>
                  <Typography variant="caption" color="textSecondary">{card.label}</Typography>
                </Box>
              </Paper>
            ))}
          </Box>
        );
      })()}

      <Paper sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField
            size="small"
            placeholder="Search number, subject, customer"
            value={filters.search}
            onChange={(e) => { setFilters((f) => ({ ...f, search: e.target.value })); setPage(0); }}
            InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }}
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
              <MenuItem value="draft">Draft</MenuItem>
              <MenuItem value="sent">Sent</MenuItem>
              <MenuItem value="accepted">Accepted</MenuItem>
              <MenuItem value="rejected">Rejected</MenuItem>
              <MenuItem value="expired">Expired</MenuItem>
              <MenuItem value="converted">Converted</MenuItem>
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
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </Paper>

      <Paper sx={{ width: '100%', mb: 2, overflowX: 'auto' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>No.</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Subject</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Valid Until</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Currency</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.quotation_number}</TableCell>
                  <TableCell>{row.customer_name}</TableCell>
                  <TableCell>{row.subject || '—'}</TableCell>
                  <TableCell>{row.quotation_date ? new Date(row.quotation_date).toLocaleDateString() : '—'}</TableCell>
                  <TableCell>{row.valid_until ? new Date(row.valid_until).toLocaleDateString() : '—'}</TableCell>
                  <TableCell>
                    <Chip size="small" label={row.status} color={statusColors[row.status] || 'default'} />
                  </TableCell>
                  <TableCell align="right">{Number(row.total_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>{row.currency_code || '—'}</TableCell>
                  <TableCell>{row.updated_at ? new Date(row.updated_at).toLocaleDateString() : '—'}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconButton size="small" onClick={() => handleView(row)}><Visibility fontSize="small" /></IconButton>
                      <IconButton size="small" disabled={!['draft', 'sent'].includes(row.status)} onClick={() => handleEdit(row)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={(e) => handleStatusMenu(e, row)}>
                        <MoreVert fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handlePrint(row)}>
                        <Print fontSize="small" />
                      </IconButton>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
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

      <Dialog open={openDialog} onClose={closeDialog} maxWidth="md" fullWidth>
        <DialogTitle>{dialogMode === 'edit' ? 'Edit Quotation' : 'Create Quotation'}</DialogTitle>
        <DialogContent dividers sx={{ maxHeight: 640, overflowY: 'auto' }}>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  size="small"
                  label="Quotation Number"
                  fullWidth
                  value={form.quotationNumber}
                  InputProps={{ readOnly: true }}
                  helperText="Auto-generated"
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
                      <MenuItem key={c.id} value={c.id}>
                        {c.name || c.legal_name || c.trading_name || c.company_code}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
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
                      <MenuItem key={c.id} value={c.id}>{c.currency_code || c.currencyCode || c.code || c.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  size="small"
                  label="Quotation Date"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={form.quotationDate}
                  onChange={(e) => setForm((f) => ({ ...f, quotationDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  size="small"
                  label="Valid Until"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={form.validUntil}
                  onChange={(e) => setForm((f) => ({ ...f, validUntil: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  size="small"
                  label="Tax Rate (%)"
                  type="number"
                  fullWidth
                  value={form.taxRate}
                  onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))}
                  inputProps={{ min: 0 }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    label="Status"
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  >
                    <MenuItem value="draft">Draft</MenuItem>
                    <MenuItem value="sent">Sent</MenuItem>
                    <MenuItem value="accepted">Accepted</MenuItem>
                    <MenuItem value="rejected">Rejected</MenuItem>
                    <MenuItem value="expired">Expired</MenuItem>
                    <MenuItem value="converted">Converted</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  size="small"
                  label="Subject"
                  fullWidth
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  size="small"
                  label="Notes"
                  fullWidth
                  multiline
                  minRows={2}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12}}>
                <TextField
                  size="small"
                  label="Terms & Conditions"
                  fullWidth
                  multiline
                  minRows={2}
                  value={form.termsConditions}
                  onChange={(e) => setForm((f) => ({ ...f, termsConditions: e.target.value }))}
                />
              </Grid>
            </Grid>

            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle1">Items</Typography>
                <Button size="small" startIcon={<Add />} onClick={addItem}>Add Item</Button>
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                <Table size="small" sx={{ minWidth: 700 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Product</TableCell>
                    <TableCell>Qty</TableCell>
                    <TableCell>Unit Price</TableCell>
                    <TableCell>Discount %</TableCell>
                    <TableCell align="right">Line Total</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                  <TableBody>
                    {form.items.map((it, idx) => {
                      const qty = Number(it.quantity) || 0;
                      const price = Number(it.unitPrice) || 0;
                      const disc = Number(it.discountPercentage) || 0;
                      const lineTotal = qty * price * (1 - disc / 100);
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
                          <TableCell>
                            <TextField
                              type="number"
                              size="small"
                              value={it.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                              inputProps={{ min: 0 }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              type="number"
                              size="small"
                              value={it.unitPrice}
                              onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                              inputProps={{ min: 0, step: '0.01' }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              type="number"
                              size="small"
                              value={it.discountPercentage}
                              onChange={(e) => updateItem(idx, 'discountPercentage', e.target.value)}
                              inputProps={{ min: 0, max: 100, step: '0.1' }}
                            />
                          </TableCell>
                          <TableCell align="right">{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                          <TableCell align="center">
                            <IconButton size="small" onClick={() => removeItem(idx)} disabled={form.items.length === 1}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
              <Typography variant="body2">Subtotal: {calcItemsTotals.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>
              <Typography variant="body2">Total: {calcItemsTotals.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button variant="contained" onClick={() => mutation.mutate()} disabled={mutation.isLoading}>
            {mutation.isLoading ? 'Saving...' : dialogMode === 'edit' ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Quotation Details</DialogTitle>
        <DialogContent dividers sx={{ maxHeight: 640, overflowY: 'auto' }}>
          {detail ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Stack direction="row" spacing={2}>
                <Typography variant="body2">Number: {detail.quotation_number}</Typography>
                <Typography variant="body2">Status: {detail.status}</Typography>
              </Stack>
              <Typography variant="body2">Customer: {detail.customer_name}</Typography>
              <Typography variant="body2">Date: {detail.quotation_date}</Typography>
              <Typography variant="body2">Valid Until: {detail.valid_until}</Typography>
              <Typography variant="body2">Subject: {detail.subject || '—'}</Typography>
              <Typography variant="body2">Notes: {detail.notes || '—'}</Typography>
              <Typography variant="body2">Terms: {detail.terms_conditions || '—'}</Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Product</TableCell>
                    <TableCell align="right">Qty</TableCell>
                    <TableCell align="right">Unit Price</TableCell>
                    <TableCell align="right">Discount %</TableCell>
                    <TableCell align="right">Line Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(detail.items || []).map((it) => (
                    <TableRow key={it.id}>
                      <TableCell>{it.sku}</TableCell>
                      <TableCell>{it.product_name}</TableCell>
                      <TableCell align="right">{it.quantity}</TableCell>
                      <TableCell align="right">{it.unit_price}</TableCell>
                      <TableCell align="right">{it.discount_percentage || 0}</TableCell>
                      <TableCell align="right">{it.line_total}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Stack direction="row" justifyContent="flex-end" spacing={3}>
                <Typography variant="body2">Subtotal: {detail.subtotal}</Typography>
                <Typography variant="body2">Total: {detail.total_amount}</Typography>
              </Stack>
            </Box>
          ) : (
            <Typography variant="body2">Loading...</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
          <Button startIcon={<Print />} onClick={() => detail && handlePrint({ id: detail.id })}>Print / PDF</Button>
        </DialogActions>
      </Dialog>

      <Menu
        anchorEl={statusMenuAnchor}
        open={Boolean(statusMenuAnchor)}
        onClose={() => { setStatusMenuAnchor(null); setStatusTarget(null); }}
      >
        {['draft', 'sent', 'accepted', 'rejected', 'expired', 'converted'].map((s) => (
          <MenuItem key={s} onClick={() => handleStatusChange(s)}>{s}</MenuItem>
        ))}
      </Menu>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Quotations;
