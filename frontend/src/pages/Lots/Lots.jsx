import React, { useState } from 'react';
import { Box, Paper, Typography, FormControl, InputLabel, Select, MenuItem, TextField, Button, Table, TableHead, TableRow, TableCell, TableBody, Snackbar, Alert } from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

function Lots() {
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [form, setForm] = useState({ lotNumber: '', expiresAt: '', manufacturedAt: '' });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const queryClient = useQueryClient();

  const { data: warehouses = [] } = useQuery({
    queryKey: ['lot-warehouses'],
    queryFn: async () => {
      const r = await axios.get('/api/warehouses?limit=200&isActive=true');
      return r.data?.warehouses || [];
    },
    staleTime: 60_000,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['lot-products'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=200');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: lots = [] } = useQuery({
    queryKey: ['lots', productId, warehouseId],
    queryFn: async () => {
      if (!productId || !warehouseId) return [];
      const r = await axios.get(`/api/products/${productId}/lots`, { params: { warehouseId } });
      return r.data?.lots || [];
    },
    enabled: Boolean(productId && warehouseId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!productId || !warehouseId) throw new Error('Select product and warehouse');
      return axios.post(`/api/products/${productId}/lots`, {
        warehouseId,
        lotNumber: form.lotNumber,
        expiresAt: form.expiresAt || undefined,
        manufacturedAt: form.manufacturedAt || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['lots', productId, warehouseId]);
      setForm({ lotNumber: '', expiresAt: '', manufacturedAt: '' });
      setSnackbar({ open: true, message: 'Lot created', severity: 'success' });
    },
    onError: (err) => setSnackbar({ open: true, message: err?.response?.data?.error || 'Failed', severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => axios.delete(`/api/products/lots/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['lots', productId, warehouseId]);
      setSnackbar({ open: true, message: 'Lot deleted', severity: 'info' });
    },
    onError: (err) => setSnackbar({ open: true, message: err?.response?.data?.error || 'Delete failed', severity: 'error' }),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="h5">Inventory Lots</Typography>
        <Typography variant="body2" color="textSecondary">Manage product lots per warehouse</Typography>
      </Box>

      <Paper sx={{ p: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Warehouse</InputLabel>
          <Select label="Warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <MenuItem value="">Select warehouse</MenuItem>
            {warehouses.map((w) => (<MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 220 }}>
          <InputLabel>Product</InputLabel>
          <Select label="Product" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <MenuItem value="">Select product</MenuItem>
            {products.map((p) => (<MenuItem key={p.id} value={p.id}>{p.sku} — {p.name}</MenuItem>))}
          </Select>
        </FormControl>

        <TextField size="small" label="Lot Number" value={form.lotNumber} onChange={(e) => setForm((prev) => ({ ...prev, lotNumber: e.target.value }))} />
        <TextField size="small" label="Expiry" type="date" InputLabelProps={{ shrink: true }} value={form.expiresAt} onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))} />
        <TextField size="small" label="Manufactured" type="date" InputLabelProps={{ shrink: true }} value={form.manufacturedAt} onChange={(e) => setForm((prev) => ({ ...prev, manufacturedAt: e.target.value }))} />
        <Button variant="contained" onClick={() => createMutation.mutate()} disabled={!productId || !warehouseId || !form.lotNumber.trim()}>Add</Button>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Lot Number</TableCell>
              <TableCell>Expires</TableCell>
              <TableCell>Manufactured</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(lots || []).map((lot) => (
              <TableRow key={lot.id}>
                <TableCell>{lot.lot_number}</TableCell>
                <TableCell>{lot.expires_at ? new Date(lot.expires_at).toLocaleDateString() : '—'}</TableCell>
                <TableCell>{lot.manufactured_at ? new Date(lot.manufactured_at).toLocaleDateString() : '—'}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="error" onClick={() => deleteMutation.mutate(lot.id)}>Delete</Button>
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

export default Lots;
