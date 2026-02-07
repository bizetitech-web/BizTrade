import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, Dialog, DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem, Stack, Autocomplete, Rating, Slider } from '@mui/material';
import { Add, Search, MoreVert } from '@mui/icons-material';
import { Menu } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import SupplierDetailsDialog from './SupplierDetailsDialog';

const supplierTypes = ['manufacturer', 'distributor', 'wholesaler', 'broker', 'agent'];
const transportModes = ['air', 'sea', 'land', 'multimodal'];
const incotermOptions = ['EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];

function Suppliers() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10, supplierType: '' });
  const [openDialog, setOpenDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [openView, setOpenView] = useState(false);
  const [selectedForView, setSelectedForView] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.supplierType) params.append('supplierType', filters.supplierType);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      const res = await axios.get(`/api/suppliers?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const { data: summary } = useQuery({ queryKey: ['suppliersSummary'], queryFn: async () => { const r = await axios.get('/api/suppliers/summary'); return r.data; }, staleTime: 30000 });

  const rows = Array.isArray(data) ? data : (data || []);

  const deleteMutation = useMutation({ mutationFn: (id) => axios.delete(`/api/suppliers/${id}`), onSuccess: () => { queryClient.invalidateQueries(['suppliers']); queryClient.invalidateQueries(['suppliersSummary']); } });

  const columns = [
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
              <MenuItem onClick={() => { handleClose(); if (window.confirm('Delete this supplier?')) deleteMutation.mutate(p.row.id); }}>{'Delete'}</MenuItem>
            </Menu>
          </>
        );
      };
      return <ActionMenu />;
    }},
    { field: 'company_name', headerName: 'Company', flex: 1, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography variant="body2">{p.row.company_name || p.row.trading_name || '—'}</Typography> },
    { field: 'supplier_type', headerName: 'Type', width: 140, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography sx={{ textTransform: 'capitalize' }}>{p.value || '—'}</Typography> },
    { field: 'quality_rating', headerName: 'Quality', width: 110, headerAlign: 'left', align: 'left' },
    { field: 'reliability_rating', headerName: 'Reliability', width: 120, headerAlign: 'left', align: 'left' },
    { field: 'on_time_delivery_rate', headerName: 'On-Time %', width: 120, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>{p.value != null ? `${Number(p.value).toFixed(1)}%` : '—'}</Typography> },
    { field: 'lead_time_days', headerName: 'Lead Time (days)', width: 150, headerAlign: 'left', align: 'left' },
    { field: 'minimum_order_value', headerName: 'Min Order', width: 140, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>${Number(p.value || 0).toFixed(2)}</Typography> },
    { field: 'preferred_transport_mode', headerName: 'Transport', width: 130, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography sx={{ textTransform: 'capitalize' }}>{p.value || '—'}</Typography> },
    { field: 'accepted_incoterms', headerName: 'Incoterms', width: 180, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>{Array.isArray(p.value) ? p.value.join(', ') : (p.value || '—')}</Typography> },
  ];

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">Supplier Management</Typography>
        <Typography variant="body2" color="text.secondary">Manage supplier details linked to companies</Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.total ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Total Suppliers</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.manufacturers ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Manufacturers</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.distributors ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Distributors</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.wholesalers ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Wholesalers</Typography>
          </Box>
        </Paper>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search companies..." value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))} InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} sx={{ width: 280 }} />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Supplier Type</InputLabel>
            <Select value={filters.supplierType} label="Supplier Type" onChange={(e) => setFilters(prev => ({ ...prev, supplierType: e.target.value, page: 0 }))}>
              <MenuItem value="">All</MenuItem>
              {supplierTypes.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" startIcon={<Add />} onClick={() => { setEditing(null); setOpenDialog(true); }}>Add Supplier</Button>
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

      <SupplierDialog open={openDialog} onClose={() => setOpenDialog(false)} supplier={editing} onSaved={() => { setOpenDialog(false); queryClient.invalidateQueries(['suppliers']); queryClient.invalidateQueries(['suppliersSummary']); }} />
      <SupplierDetailsDialog open={openView} onClose={() => { setOpenView(false); setSelectedForView(null); }} supplierId={selectedForView?.id} />
    </Box>
  );
}

export default Suppliers;

function SupplierDialog({ open, onClose, supplier, onSaved }) {
  const allowedCompanyTypes = ['supplier', 'both'];
  const { data: companyOptions = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['companyOptionsForSuppliers'],
    queryFn: async () => {
      try {
        const res = await axios.get('/api/companies?limit=100&page=1');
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
        console.error('Fetch companies for supplier dialog failed', err);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const [form, setForm] = useState({
    company_id: '',
    supplier_type: 'manufacturer',
    quality_rating: 0,
    reliability_rating: 0,
    on_time_delivery_rate: 0,
    accepted_incoterms: [],
    minimum_order_value: 0,
    lead_time_days: 0,
    preferred_transport_mode: '',
  });

  React.useEffect(() => {
    if (supplier) {
      setForm({
        company_id: supplier.company_id || '',
        supplier_type: supplier.supplier_type || 'manufacturer',
        quality_rating: supplier.quality_rating ?? 0,
        reliability_rating: supplier.reliability_rating ?? 0,
        on_time_delivery_rate: supplier.on_time_delivery_rate ?? 0,
        accepted_incoterms: Array.isArray(supplier.accepted_incoterms) ? supplier.accepted_incoterms : (supplier.accepted_incoterms ? String(supplier.accepted_incoterms).split(',').map((s) => s.trim()).filter(Boolean) : []),
        minimum_order_value: supplier.minimum_order_value ?? 0,
        lead_time_days: supplier.lead_time_days ?? 0,
        preferred_transport_mode: supplier.preferred_transport_mode || '',
      });
    } else {
      setForm({
        company_id: '',
        supplier_type: 'manufacturer',
        quality_rating: 0,
        reliability_rating: 0,
        on_time_delivery_rate: 0,
        accepted_incoterms: [],
        minimum_order_value: 0,
        lead_time_days: 0,
        preferred_transport_mode: '',
      });
    }
  }, [supplier]);

  const save = async () => {
    try {
      const payload = {
        ...form,
        company_id: form.company_id ? Number(form.company_id) : null,
        quality_rating: form.quality_rating === '' ? null : Math.round(Number(form.quality_rating) || 0),
        reliability_rating: form.reliability_rating === '' ? null : Math.round(Number(form.reliability_rating) || 0),
        on_time_delivery_rate: form.on_time_delivery_rate === '' ? null : Number(form.on_time_delivery_rate) || 0,
        accepted_incoterms: Array.isArray(form.accepted_incoterms)
          ? form.accepted_incoterms.map((s) => (s || '').toString().trim()).filter(Boolean)
          : null,
        minimum_order_value: form.minimum_order_value === '' ? null : Number(form.minimum_order_value) || 0,
        lead_time_days: form.lead_time_days === '' ? null : Number(form.lead_time_days) || 0,
        preferred_transport_mode: form.preferred_transport_mode || null,
        supplier_type: form.supplier_type || 'manufacturer',
      };

      if (!payload.company_id) {
        alert('Please select a company');
        return;
      }

      if (!payload.supplier_type) {
        alert('Please choose a supplier type');
        return;
      }

      if (supplier) await axios.put(`/api/suppliers/${supplier.id}`, payload);
      else await axios.post('/api/suppliers', payload);
      onSaved();
    } catch (err) {
      console.error('Save supplier error', err.response?.data || err.message || err);
      alert(err.response?.data?.error || 'Failed to save supplier');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{supplier ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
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
              <InputLabel>Supplier Type</InputLabel>
              <Select value={form.supplier_type} label="Supplier Type" onChange={(e) => setForm(f => ({ ...f, supplier_type: e.target.value }))}>
                {supplierTypes.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
              </Select>
            </FormControl>
          </Box>

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Box sx={{ flex: 1, minWidth: 240 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>Quality Rating</Typography>
              <Rating
                name="quality-rating"
                value={Number(form.quality_rating) || 0}
                precision={0.5}
                max={5}
                onChange={(_, v) => setForm(f => ({ ...f, quality_rating: v ?? 0 }))}
              />
            </Box>
            <Box sx={{ flex: 1, minWidth: 240 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>Reliability Rating</Typography>
              <Rating
                name="reliability-rating"
                value={Number(form.reliability_rating) || 0}
                precision={0.5}
                max={5}
                onChange={(_, v) => setForm(f => ({ ...f, reliability_rating: v ?? 0 }))}
              />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" sx={{ mb: 0.5 }}>On-Time Delivery %</Typography>
            <Slider
              value={Number(form.on_time_delivery_rate) || 0}
              onChange={(_, v) => setForm(f => ({ ...f, on_time_delivery_rate: Array.isArray(v) ? v[0] : v }))}
              step={1}
              min={0}
              max={100}
              valueLabelDisplay="auto"
            />
          </Box>

          <Autocomplete
            multiple
            options={incotermOptions}
            value={form.accepted_incoterms || []}
            onChange={(_, value) => setForm(f => ({ ...f, accepted_incoterms: value }))}
            freeSolo
            renderInput={(params) => <TextField {...params} label="Accepted Incoterms" placeholder="Add incoterms" />}
          />

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField label="Minimum Order Value" type="number" value={form.minimum_order_value} onChange={(e) => setForm(f => ({ ...f, minimum_order_value: e.target.value }))} fullWidth />
            <TextField label="Lead Time (days)" type="number" value={form.lead_time_days} onChange={(e) => setForm(f => ({ ...f, lead_time_days: e.target.value }))} fullWidth />
          </Box>

          <FormControl fullWidth>
            <InputLabel>Preferred Transport</InputLabel>
            <Select value={form.preferred_transport_mode} label="Preferred Transport" onChange={(e) => setForm(f => ({ ...f, preferred_transport_mode: e.target.value }))}>
              <MenuItem value="">None</MenuItem>
              {transportModes.map((m) => <MenuItem key={m} value={m} sx={{ textTransform: 'capitalize' }}>{m}</MenuItem>)}
            </Select>
          </FormControl>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
