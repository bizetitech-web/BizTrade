import React, { useMemo, useState } from 'react';
import { Box, Paper, Typography, FormControl, InputLabel, Select, MenuItem, TextField, Button, Table, TableBody, TableCell, TableHead, TableRow, Snackbar, Alert } from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

function Locations() {
  const [warehouseId, setWarehouseId] = useState('');
  const [form, setForm] = useState({ code: '', name: '' });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const queryClient = useQueryClient();

  const { data: warehouses = [] } = useQuery({
    queryKey: ['loc-warehouses'],
    queryFn: async () => {
      const r = await axios.get('/api/warehouses?limit=200&isActive=true');
      return r.data?.warehouses || [];
    },
    staleTime: 60_000,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations', warehouseId],
    queryFn: async () => {
      if (!warehouseId) return [];
      const r = await axios.get(`/api/warehouses/${warehouseId}/locations`);
      return r.data?.locations || [];
    },
    enabled: Boolean(warehouseId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!warehouseId) throw new Error('Select a warehouse');
      return axios.post(`/api/warehouses/${warehouseId}/locations`, { code: form.code, name: form.name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['locations', warehouseId]);
      setForm({ code: '', name: '' });
      setSnackbar({ open: true, message: 'Location created', severity: 'success' });
    },
    onError: (err) => setSnackbar({ open: true, message: err?.response?.data?.error || 'Failed', severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => axios.delete(`/api/warehouses/locations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['locations', warehouseId]);
      setSnackbar({ open: true, message: 'Location deleted', severity: 'info' });
    },
    onError: (err) => setSnackbar({ open: true, message: err?.response?.data?.error || 'Delete failed', severity: 'error' }),
  });

  const selectedWarehouse = useMemo(() => warehouses.find((w) => String(w.id) === String(warehouseId)), [warehouses, warehouseId]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="h5">Warehouse Locations</Typography>
        <Typography variant="body2" color="textSecondary">Manage location codes within a warehouse</Typography>
      </Box>

      <Paper sx={{ p: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Warehouse</InputLabel>
          <Select label="Warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <MenuItem value="">Select warehouse</MenuItem>
            {warehouses.map((w) => (<MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>))}
          </Select>
        </FormControl>
        <TextField size="small" label="Code" value={form.code} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))} />
        <TextField size="small" label="Name" value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
        <Button variant="contained" onClick={() => createMutation.mutate()} disabled={!warehouseId || !form.code.trim() || !form.name.trim()}>Add</Button>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" gutterBottom>{selectedWarehouse ? selectedWarehouse.name : 'Select a warehouse'}</Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Active</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(locations || []).map((loc) => (
              <TableRow key={loc.id}>
                <TableCell>{loc.code}</TableCell>
                <TableCell>{loc.name || '—'}</TableCell>
                <TableCell>{loc.is_active ? 'Yes' : 'No'}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="error" onClick={() => deleteMutation.mutate(loc.id)}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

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

export default Locations;
