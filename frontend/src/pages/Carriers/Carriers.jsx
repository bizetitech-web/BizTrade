import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, Dialog, DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem, Stack, Autocomplete, Rating } from '@mui/material';
import { Add, Search, MoreVert } from '@mui/icons-material';
import { Menu } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import CarrierDetailsDialog from './CarrierDetailsDialog';

const carrierTypes = ['airline', 'shipping_line', 'trucking', 'courier', 'freight_forwarder', 'broker'];

function Carriers() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10, carrierType: '' });
  const [openDialog, setOpenDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [openView, setOpenView] = useState(false);
  const [selectedForView, setSelectedForView] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['carriers', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.carrierType) params.append('carrierType', filters.carrierType);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      const res = await axios.get(`/api/carriers?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const { data: summary } = useQuery({ queryKey: ['carriersSummary'], queryFn: async () => { const r = await axios.get('/api/carriers/summary'); return r.data; }, staleTime: 30000 });

  const rows = Array.isArray(data) ? data : (data || []);

  const deleteMutation = useMutation({ mutationFn: (id) => axios.delete(`/api/carriers/${id}`), onSuccess: () => { queryClient.invalidateQueries(['carriers']); queryClient.invalidateQueries(['carriersSummary']); } });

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
              <MenuItem onClick={() => { handleClose(); if (window.confirm('Delete this carrier?')) deleteMutation.mutate(p.row.id); }}>{'Delete'}</MenuItem>
            </Menu>
          </>
        );
      };
      return <ActionMenu />;
    }},
    { field: 'company_name', headerName: 'Company', flex: 1, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography variant="body2">{p.row.company_name || p.row.trading_name || '—'}</Typography> },
    { field: 'carrier_type', headerName: 'Type', width: 150, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography sx={{ textTransform: 'capitalize' }}>{(p.value || '').replace('_', ' ') || '—'}</Typography> },
    { field: 'services_offered', headerName: 'Services', width: 180, headerAlign: 'left', align: 'left', renderCell: (p) => <Typography>{Array.isArray(p.value) ? p.value.join(', ') : (p.value || '—')}</Typography> },
    { field: 'performance_rating', headerName: 'Performance', width: 130, headerAlign: 'left', align: 'left' },
    { field: 'reliability_rating', headerName: 'Reliability', width: 130, headerAlign: 'left', align: 'left' },
    { field: 'iata_code', headerName: 'IATA', width: 100, headerAlign: 'left', align: 'left' },
    { field: 'fmc_license', headerName: 'FMC License', width: 140, headerAlign: 'left', align: 'left' },
    { field: 'emergency_contact', headerName: 'Emergency Contact', width: 160, headerAlign: 'left', align: 'left' },
    { field: 'emergency_phone', headerName: 'Emergency Phone', width: 150, headerAlign: 'left', align: 'left' },
  ];

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">Carrier Management</Typography>
        <Typography variant="body2" color="text.secondary">Manage carrier details linked to companies</Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.total ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Total Carriers</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.airlines ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Airlines</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.shipping_lines ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Shipping Lines</Typography>
          </Box>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box>
            <Typography variant="h6">{summary?.trucking ?? 0}</Typography>
            <Typography variant="caption" color="text.secondary">Trucking</Typography>
          </Box>
        </Paper>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search carriers..." value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))} InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} sx={{ width: 280 }} />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Carrier Type</InputLabel>
            <Select value={filters.carrierType} label="Carrier Type" onChange={(e) => setFilters(prev => ({ ...prev, carrierType: e.target.value, page: 0 }))}>
              <MenuItem value="">All</MenuItem>
              {carrierTypes.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t.replace('_', ' ')}</MenuItem>)}
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" startIcon={<Add />} onClick={() => { setEditing(null); setOpenDialog(true); }}>Add Carrier</Button>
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

      <CarrierDialog open={openDialog} onClose={() => setOpenDialog(false)} carrier={editing} onSaved={() => { setOpenDialog(false); queryClient.invalidateQueries(['carriers']); queryClient.invalidateQueries(['carriersSummary']); }} />
      <CarrierDetailsDialog open={openView} onClose={() => { setOpenView(false); setSelectedForView(null); }} carrierId={selectedForView?.id} />
    </Box>
  );
}

export default Carriers;

function CarrierDialog({ open, onClose, carrier, onSaved }) {
  const allowedCompanyTypes = ['carrier', 'both'];
  const { data: companyOptions = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['companyOptionsForCarriers'],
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
        console.error('Fetch companies for carrier dialog failed', err);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const [form, setForm] = useState({
    company_id: '',
    carrier_type: 'airline',
    services_offered: [],
    iata_code: '',
    fmc_license: '',
    performance_rating: 0,
    reliability_rating: 0,
    emergency_contact: '',
    emergency_phone: '',
  });

  React.useEffect(() => {
    if (carrier) {
      setForm({
        company_id: carrier.company_id || '',
        carrier_type: carrier.carrier_type || 'airline',
        services_offered: Array.isArray(carrier.services_offered)
          ? carrier.services_offered
          : (carrier.services_offered ? String(carrier.services_offered).split(',').map((s) => s.trim()).filter(Boolean) : []),
        iata_code: carrier.iata_code || '',
        fmc_license: carrier.fmc_license || '',
        performance_rating: carrier.performance_rating ?? 0,
        reliability_rating: carrier.reliability_rating ?? 0,
        emergency_contact: carrier.emergency_contact || '',
        emergency_phone: carrier.emergency_phone || '',
      });
    } else {
      setForm({
        company_id: '',
        carrier_type: 'airline',
        services_offered: [],
        iata_code: '',
        fmc_license: '',
        performance_rating: 0,
        reliability_rating: 0,
        emergency_contact: '',
        emergency_phone: '',
      });
    }
  }, [carrier]);

  const save = async () => {
    try {
      const payload = {
        ...form,
        company_id: form.company_id ? Number(form.company_id) : null,
        carrier_type: form.carrier_type || 'airline',
        services_offered: Array.isArray(form.services_offered)
          ? form.services_offered.map((s) => (s || '').toString().trim()).filter(Boolean)
          : null,
        performance_rating: form.performance_rating === '' ? null : Math.round(Number(form.performance_rating) || 0),
        reliability_rating: form.reliability_rating === '' ? null : Math.round(Number(form.reliability_rating) || 0),
        iata_code: form.iata_code || null,
        fmc_license: form.fmc_license || null,
        emergency_contact: form.emergency_contact || null,
        emergency_phone: form.emergency_phone || null,
      };

      if (!payload.company_id) {
        alert('Please select a company');
        return;
      }

      if (!payload.carrier_type) {
        alert('Please choose a carrier type');
        return;
      }

      if (carrier) await axios.put(`/api/carriers/${carrier.id}`, payload);
      else await axios.post('/api/carriers', payload);
      onSaved();
    } catch (err) {
      console.error('Save carrier error', err.response?.data || err.message || err);
      alert(err.response?.data?.error || 'Failed to save carrier');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{carrier ? 'Edit Carrier' : 'Add Carrier'}</DialogTitle>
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
              <InputLabel>Carrier Type</InputLabel>
              <Select value={form.carrier_type} label="Carrier Type" onChange={(e) => setForm(f => ({ ...f, carrier_type: e.target.value }))}>
                {carrierTypes.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t.replace('_', ' ')}</MenuItem>)}
              </Select>
            </FormControl>
          </Box>

          <Autocomplete
            multiple
            options={[]}
            value={form.services_offered || []}
            onChange={(_, value) => setForm(f => ({ ...f, services_offered: value }))}
            freeSolo
            renderInput={(params) => <TextField {...params} label="Services Offered" placeholder="Add services" />}
          />

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>Performance Rating</Typography>
              <Rating
                name="performance-rating"
                value={Number(form.performance_rating) || 0}
                precision={0.5}
                max={5}
                onChange={(_, v) => setForm(f => ({ ...f, performance_rating: v ?? 0 }))}
              />
            </Box>
            <Box sx={{ flex: 1, minWidth: 220 }}>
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

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField label="IATA Code" value={form.iata_code} onChange={(e) => setForm(f => ({ ...f, iata_code: e.target.value }))} fullWidth />
            <TextField label="FMC License" value={form.fmc_license} onChange={(e) => setForm(f => ({ ...f, fmc_license: e.target.value }))} fullWidth />
          </Box>

          <TextField label="Emergency Contact" value={form.emergency_contact} onChange={(e) => setForm(f => ({ ...f, emergency_contact: e.target.value }))} fullWidth />
          <TextField label="Emergency Phone" value={form.emergency_phone} onChange={(e) => setForm(f => ({ ...f, emergency_phone: e.target.value }))} fullWidth />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
