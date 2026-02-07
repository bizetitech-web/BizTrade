import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, Dialog, DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem, FormControlLabel, Switch, Stack, Autocomplete } from '@mui/material';
import { Add, Search, Edit, Delete, MoreVert } from '@mui/icons-material';
import { Menu } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import CustomerDetailsDialog from './CustomerDetailsDialog';

export default function Customers() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10, tier: '' });
  const [openDialog, setOpenDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [openView, setOpenView] = useState(false);
  const [selectedForView, setSelectedForView] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['customers', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.tier) params.append('tier', filters.tier);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      const res = await axios.get(`/api/customers?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const { data: summary } = useQuery({ queryKey: ['customersSummary'], queryFn: async () => { const r = await axios.get('/api/customers/summary'); return r.data; }, staleTime: 30000 });

  const rows = Array.isArray(data) ? data : (data || []);

  const deleteMutation = useMutation({ mutationFn: (id) => axios.delete(`/api/customers/${id}`), onSuccess: () => { queryClient.invalidateQueries(['customers']); queryClient.invalidateQueries(['customersSummary']); } });

  const columns = [
    { field: 'company_name', headerName: 'Company', flex: 1, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography variant="body2">{p.row.company_name || p.row.trading_name || '—'}</Typography> },
    { field: 'customer_tier', headerName: 'Tier', width: 120, headerAlign: 'left', align: 'left' },
    { field: 'industry', headerName: 'Industry', width: 140, headerAlign: 'left', align: 'left' },
    { field: 'credit_limit', headerName: 'Credit Limit', width: 140, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>${Number(p.value || 0).toFixed(2)}</Typography> },
    { field: 'account_manager', headerName: 'Account Manager', width: 200, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>{(p.row.manager_first || '') + (p.row.manager_first ? ' ' : '') + (p.row.manager_last || '')}</Typography> },
    { field: 'actions', headerName: 'Actions', width: 100, sortable: false, renderCell: (p) => {
      const ActionMenu = () => {
        const [anchor, setAnchor] = React.useState(null);
        const open = Boolean(anchor);
        const handleOpen = (ev) => setAnchor(ev.currentTarget);
        const handleClose = () => setAnchor(null);
        return (
          <>
            <IconButton size="small" onClick={handleOpen}><MoreVert fontSize="small" /></IconButton>
            <Menu anchorEl={anchor} open={open} onClose={handleClose}>
              <MenuItem onClick={() => { handleClose(); window.scrollTo(0,0); setSelectedForView(p.row); setOpenView(true); }}>{'View'}</MenuItem>
              <MenuItem onClick={() => { handleClose(); setEditing(p.row); setOpenDialog(true); }}>{'Edit'}</MenuItem>
              <MenuItem onClick={() => { handleClose(); if (window.confirm('Delete this customer?')) deleteMutation.mutate(p.row.id); }}>{'Delete'}</MenuItem>
            </Menu>
          </>
        );
      };
      return <ActionMenu />;
    }}
  ];

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">Customer Management</Typography>
        <Typography variant="body2" color="text.secondary">Manage customer details linked to companies</Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.total ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Total Customers</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.gold ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Gold</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.silver ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Silver</Typography>
          </Box>
        </Paper>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search companies..." value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))} InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} sx={{ width: 280 }} />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Tier</InputLabel>
            <Select value={filters.tier} label="Tier" onChange={(e) => setFilters(prev => ({ ...prev, tier: e.target.value, page: 0 }))}>
              <MenuItem value="">All</MenuItem>
              <MenuItem value="gold">Gold</MenuItem>
              <MenuItem value="silver">Silver</MenuItem>
              <MenuItem value="bronze">Bronze</MenuItem>
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" startIcon={<Add />} onClick={() => { setEditing(null); setOpenDialog(true); }}>Add Customer</Button>
        </Box>
      </Paper>

      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={isLoading}
          getRowId={(r) => r.id}
          pageSizeOptions={[10,25,50]}
          paginationMode="server"
          disableRowSelectionOnClick
          sx={{
            '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
            '& .MuiDataGrid-columnHeader': { display: 'flex', alignItems: 'center' },
          }}
        />
      </Paper>

      <CustomerDialog open={openDialog} onClose={() => setOpenDialog(false)} customer={editing} onSaved={() => { setOpenDialog(false); queryClient.invalidateQueries(['customers']); queryClient.invalidateQueries(['customersSummary']); }} />
      <CustomerDetailsDialog open={openView} onClose={() => { setOpenView(false); setSelectedForView(null); }} customerId={selectedForView?.id} />
    </Box>
  );
}

function CustomerDialog({ open, onClose, customer, onSaved }) {
  const allowedCompanyTypes = ['customer', 'supplier', 'both', 'individual', 'operator', 'owner'];
  const allowedShipping = ['sea', 'air', 'land', 'courier'];
  const { data: companyOptions = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['companyOptionsForCustomers'],
    queryFn: async () => {
      try {
        const res = await axios.get('/api/companies?limit=100&page=1'); // backend validator caps limit at 100
        const companies = res.data?.companies || res.data || [];
        return companies
          .filter((c) => allowedCompanyTypes.includes(c.company_type || c.companyType))
          .map((c) => ({
            id: c.id,
            label: `${c.trading_name || c.legal_name || c.company_code || 'Company'} (${c.company_type || c.companyType || '-'})`,
            type: c.company_type || c.companyType,
            legal_name: c.legal_name,
            trading_name: c.trading_name,
          }));
      } catch (err) {
        console.error('Fetch companies for customer dialog failed', err);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });
  const [form, setForm] = useState({
    company_id: '',
    customer_tier: 'bronze',
    industry: 'other',
    credit_limit: 0,
    current_balance: 0,
    total_credit_used: 0,
    account_manager_id: '',
    is_credit_approved: false,
    preferred_shipping_method: '',
  });
  React.useEffect(() => {
    if (customer) {
      setForm({
        company_id: customer.company_id || '',
        customer_tier: customer.customer_tier || 'bronze',
        industry: customer.industry || 'other',
        credit_limit: customer.credit_limit ?? 0,
        current_balance: customer.current_balance ?? 0,
        total_credit_used: customer.total_credit_used ?? 0,
        account_manager_id: customer.account_manager_id || '',
        is_credit_approved: !!customer.is_credit_approved,
        preferred_shipping_method: customer.preferred_shipping_method || '',
      });
    } else {
      setForm({
        company_id: '',
        customer_tier: 'bronze',
        industry: 'other',
        credit_limit: 0,
        current_balance: 0,
        total_credit_used: 0,
        account_manager_id: '',
        is_credit_approved: false,
        preferred_shipping_method: '',
      });
    }
  }, [customer]);
  const save = async () => {
    try {
      const payload = {
        ...form,
        company_id: form.company_id ? Number(form.company_id) : null,
        industry: form.industry || 'other',
        credit_limit: form.credit_limit === '' ? null : Number(form.credit_limit) || 0,
        current_balance: form.current_balance === '' ? null : Number(form.current_balance) || 0,
        total_credit_used: form.total_credit_used === '' ? null : Number(form.total_credit_used) || 0,
        account_manager_id: form.account_manager_id ? Number(form.account_manager_id) : null,
        preferred_shipping_method: allowedShipping.includes(form.preferred_shipping_method) ? form.preferred_shipping_method : null,
      };

      if (!payload.company_id) {
        alert('Please select a company');
        return;
      }

      if (!payload.industry) {
        alert('Please select industry');
        return;
      }

      if (customer) await axios.put(`/api/customers/${customer.id}`, payload);
      else await axios.post('/api/customers', payload);
      onSaved();
    } catch (err) {
      console.error('Save customer error', err.response?.data || err.message || err);
      alert(err.response?.data?.error || 'Failed to save customer');
    }
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{customer ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <Autocomplete
              fullWidth
              options={companyOptions}
              loading={companiesLoading}
              value={companyOptions.find((o) => o.id === form.company_id) || null}
              onChange={(_, value) => setForm((f) => ({ ...f, company_id: value ? value.id : '' }))}
              getOptionLabel={(option) => option?.label || ''}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Company"
                  placeholder="Search company"
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {companiesLoading ? <span style={{ fontSize: 12, marginRight: 8 }}>Loading...</span> : null}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
            <FormControl fullWidth>
              <InputLabel>Tier</InputLabel>
              <Select value={form.customer_tier} label="Tier" onChange={(e) => setForm(f => ({ ...f, customer_tier: e.target.value }))}>
                <MenuItem value="bronze">Bronze</MenuItem>
                <MenuItem value="silver">Silver</MenuItem>
                <MenuItem value="gold">Gold</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <TextField label="Industry" value={form.industry} onChange={(e) => setForm(f => ({ ...f, industry: e.target.value }))} fullWidth />

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Credit Limit" type="number" value={form.credit_limit} onChange={(e) => setForm(f => ({ ...f, credit_limit: e.target.value }))} fullWidth />
            <TextField label="Current Balance" type="number" value={form.current_balance} onChange={(e) => setForm(f => ({ ...f, current_balance: e.target.value }))} fullWidth />
          </Box>

          <TextField label="Total Credit Used" type="number" value={form.total_credit_used} onChange={(e) => setForm(f => ({ ...f, total_credit_used: e.target.value }))} fullWidth />

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Account Manager ID" value={form.account_manager_id} onChange={(e) => setForm(f => ({ ...f, account_manager_id: e.target.value }))} fullWidth />
            <FormControl fullWidth>
              <InputLabel>Preferred Shipping</InputLabel>
              <Select value={form.preferred_shipping_method} label="Preferred Shipping" onChange={(e) => setForm(f => ({ ...f, preferred_shipping_method: e.target.value }))}>
                <MenuItem value="">None</MenuItem>
                <MenuItem value="air">Air</MenuItem>
                <MenuItem value="sea">Sea</MenuItem>
                <MenuItem value="land">Land</MenuItem>
                <MenuItem value="courier">Courier</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <FormControlLabel control={<Switch checked={form.is_credit_approved} onChange={(e) => setForm(f => ({ ...f, is_credit_approved: e.target.checked }))} />} label="Credit Approved" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
