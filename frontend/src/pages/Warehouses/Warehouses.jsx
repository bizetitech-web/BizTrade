import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  MenuItem,
  Autocomplete,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  FormControlLabel,
  Switch,
  Alert,
  Stack,
  Snackbar,
} from '@mui/material';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

function Warehouses() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    address: { addressLine1: '', addressLine2: '', city: '', stateProvince: '', postalCode: '', countryId: 1, addressTypeId: 1 },
    manager: null,
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [editing, setEditing] = useState(null);
  const [locations, setLocations] = useState([]);
  const [locDialogOpen, setLocDialogOpen] = useState(false);
  const [locEditing, setLocEditing] = useState(null);
  const [locForm, setLocForm] = useState({ code: '', name: '', isActive: true });
  const [locErrors, setLocErrors] = useState({});
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: 'active' });
  const [pageModel, setPageModel] = useState({ page: 0, pageSize: 20 });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const queryClient = useQueryClient();

  const generateCode = () => `WH-${Math.floor(100000 + Math.random() * 900000)}`;

  const { data, isLoading } = useQuery({
    queryKey: ['warehouses', search, filters, pageModel],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filters.status === 'active') params.append('isActive', 'true');
      if (filters.status === 'inactive') params.append('isActive', 'false');
      if (filters.status === 'deleted') params.append('deleted', 'true');
      if (filters.status === 'all') params.append('includeDeleted', 'true');
      params.append('page', pageModel.page + 1);
      params.append('limit', pageModel.pageSize);
      const r = await axios.get(`/api/warehouses?${params.toString()}`);
      return r.data;
    },
    keepPreviousData: true,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['warehousesSummary'],
    queryFn: async () => {
      const r = await axios.get('/api/warehouses/summary');
      return r.data;
    },
    staleTime: 30_000,
  });

  const rows = (data?.warehouses || []).map((w) => {
    const address = w.address || {};
    const parts = [
      w.address_line1 || address.addressLine1 || address.address_line1,
      w.city || address.city,
      w.state_province || address.stateProvince || address.state_province,
      w.postal_code || address.postalCode || address.postal_code,
    ].filter(Boolean);
    const managerDisplay = w.manager_user_id ? `${w.manager_first_name || ''} ${w.manager_last_name || ''}`.trim() : ((w.meta && w.meta.legacyContact) || '');
    return { ...w, address_display: parts.join(', '), manager_display: managerDisplay };
  });

  const totalCount = summaryData?.total ?? rows.length;
  const activeCount = summaryData?.active ?? rows.filter((w) => w.is_active && !w.is_deleted).length;
  const deletedCount = summaryData?.deleted ?? rows.filter((w) => w.is_deleted).length;

  const { data: countries = [], isLoading: countriesLoading } = useQuery({
    queryKey: ['countries'],
    queryFn: async () => {
      const r = await axios.get('/api/countries');
      return r.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (countries.length && !form.address.countryId) {
      setForm((prev) => ({ ...prev, address: { ...prev.address, countryId: countries[0].id } }));
    }
  }, [countries, form.address.countryId]);

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editing) {
        return axios.put(`/api/warehouses/${editing.id}`, payload);
      }
      return axios.post('/api/warehouses', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['warehouses']);
      handleClose();
      setSnackbar({ open: true, message: 'Warehouse saved', severity: 'success' });
    },
    onError: (err) => {
      setErrors((prev) => ({ ...prev, form: err?.response?.data?.error || 'Save failed' }));
      setSnackbar({ open: true, message: 'Save failed', severity: 'error' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => axios.delete(`/api/warehouses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['warehouses']);
      setSnackbar({ open: true, message: 'Warehouse deleted', severity: 'info' });
    },
    onError: () => setSnackbar({ open: true, message: 'Delete failed', severity: 'error' }),
  });

  const undeleteMutation = useMutation({
    mutationFn: async (id) => axios.put(`/api/warehouses/${id}/undelete`),
    onSuccess: () => {
      queryClient.invalidateQueries(['warehouses']);
      setSnackbar({ open: true, message: 'Warehouse restored', severity: 'success' });
    },
    onError: () => setSnackbar({ open: true, message: 'Restore failed', severity: 'error' }),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }) => axios.put(`/api/warehouses/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries(['warehouses']);
      setSnackbar({ open: true, message: 'Warehouse updated', severity: 'success' });
    },
    onError: () => setSnackbar({ open: true, message: 'Update failed', severity: 'error' }),
  });

  const columns = [
    { field: 'actions', headerName: 'Actions', width: 110, sortable: false, renderCell: (params) => (
      <Stack direction="row" spacing={1} alignItems="center" sx={{ height: '100%' }}>
        <Button size="small" variant="text" onClick={() => handleEdit(params.row)} startIcon={<EditIcon fontSize="small" />}>Edit</Button>
      </Stack>
    )},
    { field: 'code', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Name', flex: 1 },
    { field: 'address_display', headerName: 'Address', flex: 1.2 },
    { field: 'manager_display', headerName: 'Manager / Contact', width: 220, flex: 0.6 },
    {
      field: 'is_active',
      headerName: 'Active',
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Switch
          size="small"
          checked={Boolean(params?.row?.is_active)}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => toggleActiveMutation.mutate({ id: params.row.id, isActive: e.target.checked })}
        />
      ),
    },
  ];

  const handleOpen = () => {
    setEditing(null);
    setForm({
      name: '',
      code: generateCode(),
      address: { addressLine1: '', addressLine2: '', city: '', stateProvince: '', postalCode: '', countryId: countries[0]?.id || 1, addressTypeId: 1 },
      manager: null,
      isActive: true,
    });
    setErrors({});
    setOpen(true);
    // prefetch manager options so the dropdown shows immediately
    fetchUsers('');
    setLocations([]);
  };

  const handleClose = () => {
    setOpen(false);
    setEditing(null);
  };

  const handleEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      code: row.code || '',
      address: {
        addressLine1: row.address_line1 || '',
        addressLine2: row.address_line2 || '',
        city: row.city || '',
        stateProvince: row.state_province || '',
        postalCode: row.postal_code || '',
        countryId: row.country_id || countries[0]?.id || 1,
        addressTypeId: 1,
      },
      manager: row.manager_user_id ? { id: row.manager_user_id, first_name: row.manager_first_name, last_name: row.manager_last_name, email: row.manager_email } : null,
      isActive: row.is_active !== false,
    });
    setErrors({});
    setOpen(true);
    // prefetch manager options when editing
    fetchUsers('');
    // load locations for this warehouse
    if (row && row.id) loadLocations(row.id);
  };

  const loadLocations = async (warehouseId) => {
    try {
      const r = await axios.get(`/api/warehouses/${warehouseId}/locations`);
      setLocations(r.data.locations || []);
    } catch (err) {
      setLocations([]);
    }
  };

  const handleDelete = (id) => {
    deleteMutation.mutate(id);
  };

  const openLocCreate = () => {
    if (!editing || !editing.id) {
      setSnackbar({ open: true, message: 'Save warehouse first before adding locations', severity: 'warning' });
      return;
    }
    setLocEditing(null);
    setLocForm({ code: `LOC-${Math.floor(1000 + Math.random() * 9000)}`, name: '', isActive: true });
    setLocErrors({});
    setLocDialogOpen(true);
  };

  const openLocEdit = (loc) => {
    setLocEditing(loc);
    setLocForm({ code: loc.code || '', name: loc.name || '', isActive: loc.is_active !== false });
    setLocErrors({});
    setLocDialogOpen(true);
  };

  const closeLocDialog = () => {
    setLocDialogOpen(false);
    setLocEditing(null);
  };

  const saveLocation = async () => {
    const next = {};
    if (!locForm.code?.trim()) next.code = 'Code required';
    if (!locForm.name?.trim()) next.name = 'Name required';
    setLocErrors(next);
    if (Object.keys(next).length) return;

    try {
      if (locEditing && locEditing.id) {
        const r = await axios.put(`/api/warehouses/locations/${locEditing.id}`, { code: locForm.code, name: locForm.name, isActive: locForm.isActive });
        const updated = r.data.location || r.data;
        setLocations((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
        setSnackbar({ open: true, message: 'Location updated', severity: 'success' });
      } else {
        const wid = editing?.id;
        if (!wid) {
          setSnackbar({ open: true, message: 'Save warehouse first before adding locations', severity: 'warning' });
          return;
        }
        const r = await axios.post(`/api/warehouses/${wid}/locations`, { code: locForm.code, name: locForm.name, isActive: locForm.isActive });
        const created = r.data.location || r.data;
        setLocations((prev) => [created, ...prev]);
        setSnackbar({ open: true, message: 'Location created', severity: 'success' });
      }
      closeLocDialog();
    } catch (err) {
      setSnackbar({ open: true, message: err?.response?.data?.error || 'Location save failed', severity: 'error' });
    }
  };

  const removeLocation = async (locId) => {
    try {
      await axios.delete(`/api/warehouses/locations/${locId}`);
      setLocations((prev) => prev.filter((l) => l.id !== locId));
      setSnackbar({ open: true, message: 'Location deleted', severity: 'info' });
    } catch (err) {
      setSnackbar({ open: true, message: 'Failed to delete location', severity: 'error' });
    }
  };

  const [userOptions, setUserOptions] = useState([]);
  const [userLoading, setUserLoading] = useState(false);

  const handleSave = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Name is required';
    if (!form.code.trim()) nextErrors.code = 'Code is required';
    if (!form.address.addressLine1.trim()) nextErrors.addressLine1 = 'Address line 1 is required';
    if (!form.address.city.trim()) nextErrors.city = 'City is required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const payload = {
      name: form.name,
      code: form.code,
      address: {
        addressLine1: form.address.addressLine1,
        addressLine2: form.address.addressLine2,
        city: form.address.city,
        stateProvince: form.address.stateProvince,
        postalCode: form.address.postalCode,
        countryId: Number(form.address.countryId) || undefined,
        addressTypeId: form.address.addressTypeId,
      },
      managerUserId: form.manager?.id || null,
      isActive: form.isActive,
    };
    saveMutation.mutate(payload);
  };

  const fetchUsers = async (q) => {
    try {
      setUserLoading(true);
      // Query users by role name pattern 'warehouse' (backend will match role name ILIKE '%warehouse%')
      const r = await axios.get('/api/users/by-role', { params: { role: 'warehouse', search: q, limit: 50 } });
      const opts = (r.data || []).map((u) => ({ id: u.id, first_name: u.first_name, last_name: u.last_name, email: u.email, roles: u.roles || [] }));
      setUserOptions(opts);
    } catch (err) {
      setUserOptions([]);
    } finally {
      setUserLoading(false);
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">Warehouses</Typography>
        <Typography variant="body2" color="textSecondary">
          Manage warehouse master data
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Paper sx={{ p: 2, flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, display: 'flex' }}>
            <WarehouseIcon color="primary" />
          </Box>
          <Box>
            <Typography variant="h6">{totalCount}</Typography>
            <Typography variant="caption" color="textSecondary">Total Warehouses</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, display: 'flex' }}>
            <CheckCircleIcon color="success" />
          </Box>
          <Box>
            <Typography variant="h6">{activeCount}</Typography>
            <Typography variant="caption" color="textSecondary">Active</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1, display: 'flex' }}>
            <DeleteOutlineIcon color="error" />
          </Box>
          <Box>
            <Typography variant="h6">{deletedCount}</Typography>
            <Typography variant="caption" color="textSecondary">Deleted</Typography>
          </Box>
        </Paper>
      </Box>

      <Paper sx={{ p: 2, mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          size="small"
          label="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPageModel((prev) => ({ ...prev, page: 0 }));
          }}
          InputProps={{ startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1 }} /> }}
          sx={{ width: { xs: '100%', sm: 240, md: 320 } }}
        />
        <TextField
          select
          size="small"
          label="Status"
          value={filters.status}
          onChange={(e) => {
            setFilters((prev) => ({ ...prev, status: e.target.value }));
            setPageModel((prev) => ({ ...prev, page: 0 }));
          }}
          sx={{ width: { xs: '100%', sm: 160 } }}
        >
          <MenuItem value="active">Active</MenuItem>
          <MenuItem value="deleted">Deleted</MenuItem>
          <MenuItem value="all">All</MenuItem>
        </TextField>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpen}
          sx={{ ml: 'auto' }}
        >
          Add Warehouse
        </Button>
      </Paper>

      <Paper sx={{ height: 520, width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row.id}
          paginationMode="server"
          rowCount={data?.pagination?.total || 0}
          paginationModel={pageModel}
          onPaginationModelChange={(model) => setPageModel(model)}
        />
      </Paper>

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { mt: 4 } }}
      >
        <DialogTitle>{editing ? 'Edit Warehouse' : 'Add Warehouse'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <TextField
            label="Code"
            value={form.code}
            onChange={(e) => setForm(prev => ({ ...prev, code: e.target.value }))}
            InputProps={{ readOnly: Boolean(editing) }}
            error={Boolean(errors.code)}
            helperText={errors.code || (editing ? 'Code cannot be changed' : 'Auto-generated')}
          />
          <TextField label="Name" value={form.name} onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))} error={Boolean(errors.name)} helperText={errors.name} />

          <Typography variant="subtitle2" sx={{ pt: 1 }}>Address</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address Line 1"
                value={form.address.addressLine1}
                onChange={(e) => setForm(prev => ({ ...prev, address: { ...prev.address, addressLine1: e.target.value } }))}
                error={Boolean(errors.addressLine1)}
                helperText={errors.addressLine1}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address Line 2"
                value={form.address.addressLine2}
                onChange={(e) => setForm(prev => ({ ...prev, address: { ...prev.address, addressLine2: e.target.value } }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="City"
                value={form.address.city}
                onChange={(e) => setForm(prev => ({ ...prev, address: { ...prev.address, city: e.target.value } }))}
                error={Boolean(errors.city)}
                helperText={errors.city}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="State / Province"
                value={form.address.stateProvince}
                onChange={(e) => setForm(prev => ({ ...prev, address: { ...prev.address, stateProvince: e.target.value } }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Postal Code"
                value={form.address.postalCode}
                onChange={(e) => setForm(prev => ({ ...prev, address: { ...prev.address, postalCode: e.target.value } }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Autocomplete
                disablePortal
                fullWidth
                loading={countriesLoading}
                options={countries.length ? countries : [{ id: form.address.countryId || 1, name: 'Default' }]}
                getOptionLabel={(option) => option.name || option.iso_code || option.iso_code_2 || String(option.id || '')}
                value={(countries.length ? countries : [{ id: form.address.countryId || 1, name: 'Default' }]).find((c) => String(c.id) === String(form.address.countryId)) || null}
                onChange={(_, val) => setForm((prev) => ({ ...prev, address: { ...prev.address, countryId: val?.id || '' } }))}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Country"
                    helperText={countriesLoading ? 'Loading countries...' : 'Start typing to search'}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Autocomplete
            fullWidth
            options={userOptions}
            getOptionLabel={(u) => `${u.first_name || ''} ${u.last_name || ''}`.trim() + (u.roles && u.roles.length ? ` — ${u.roles[0]}` : ` (${u.email || ''})`)}
            value={form.manager}
            onChange={(_, val) => setForm(prev => ({ ...prev, manager: val || null }))}
            onInputChange={(_, input) => { fetchUsers(input || ''); }}
            filterOptions={(opts) => opts}
            loading={userLoading}
            renderInput={(params) => <TextField {...params} label="Manager (user)" helperText="Pick a user to be the warehouse manager" />}
          />
          <FormControlLabel control={<Switch checked={form.isActive} onChange={(e) => setForm(prev => ({ ...prev, isActive: e.target.checked }))} />} label="Active" />
          {editing && (
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  color={editing?.is_deleted ? 'primary' : 'error'}
                  checked={Boolean(editing?.is_deleted)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    if (checked) {
                      deleteMutation.mutate(editing.id, { onSuccess: () => setOpen(false) });
                    } else {
                      undeleteMutation.mutate(editing.id, { onSuccess: () => setOpen(false) });
                    }
                  }}
                />
              }
              label="Deleted"
            />
          )}
          {editing && (
            <Alert severity="warning" variant="outlined">Toggle deleted to archive or restore this warehouse.</Alert>
          )}
          {errors.form && <Alert severity="error">{errors.form}</Alert>}

          <Box sx={{ mt: 1 }}>
            <Typography variant="subtitle2">Locations</Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1, mb: 1 }}>
              <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={openLocCreate}>Add Location</Button>
              <Typography variant="caption" color="textSecondary">Manage warehouse locations (create, edit, delete)</Typography>
            </Box>
            <Stack spacing={1}>
              {locations.length === 0 && <Typography variant="body2" color="textSecondary">No locations</Typography>}
              {locations.map((loc) => (
                <Paper key={loc.id} variant="outlined" sx={{ p: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="subtitle2">{loc.code} — {loc.name}</Typography>
                    <Typography variant="caption" color="textSecondary">{loc.is_active ? 'Active' : 'Inactive'}</Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" onClick={() => openLocEdit(loc)} startIcon={<EditIcon />}>Edit</Button>
                    <Button size="small" color="error" onClick={() => removeLocation(loc.id)}>Delete</Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={saveMutation.isLoading}>{editing ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={locDialogOpen} onClose={closeLocDialog} maxWidth="xs" fullWidth>
        <DialogTitle>{locEditing ? 'Edit Location' : 'Add Location'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField label="Code" value={locForm.code} onChange={(e) => setLocForm((p) => ({ ...p, code: e.target.value }))} error={Boolean(locErrors.code)} helperText={locErrors.code} />
          <TextField label="Name" value={locForm.name} onChange={(e) => setLocForm((p) => ({ ...p, name: e.target.value }))} error={Boolean(locErrors.name)} helperText={locErrors.name} />
          <FormControlLabel control={<Switch checked={locForm.isActive} onChange={(e) => setLocForm((p) => ({ ...p, isActive: e.target.checked }))} />} label="Active" />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeLocDialog}>Cancel</Button>
          <Button variant="contained" onClick={saveLocation}>{locEditing ? 'Update' : 'Create'}</Button>
        </DialogActions>
      </Dialog>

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

export default Warehouses;
