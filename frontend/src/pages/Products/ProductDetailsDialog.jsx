import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Paper, Stack, Chip, Divider, LinearProgress, Table, TableBody, TableCell, TableHead, TableRow, TextField } from '@mui/material';
import axios from 'axios';

export default function ProductDetailsDialog({ open, onClose, productId, initialEdit = false }) {
  const [product, setProduct] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [unitsPerCarton, setUnitsPerCarton] = useState(1);
  const [saving, setSaving] = useState(false);
  const [priceHistory, setPriceHistory] = useState({ items: [], loading: false });
  const [inventorySummary, setInventorySummary] = useState({ totals: null, byWarehouse: [], loading: false });
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!productId) return setProduct(null);
    axios.get(`/api/products/${productId}`).then((r) => setProduct(r.data)).catch(() => setProduct(null));
  }, [productId]);

  useEffect(() => {
    if (!productId || !open) return;
    setPriceHistory((prev) => ({ ...prev, loading: true }));
    axios.get(`/api/products/${productId}/price-history?limit=10`).then((r) => {
      setPriceHistory({ items: r.data?.items || r.data || [], loading: false });
    }).catch(() => setPriceHistory({ items: [], loading: false }));

    setInventorySummary((prev) => ({ ...prev, loading: true }));
    axios.get(`/api/products/${productId}/inventory-summary`).then((r) => {
      setInventorySummary({ totals: r.data?.totals || null, byWarehouse: r.data?.byWarehouse || [], loading: false });
    }).catch(() => setInventorySummary({ totals: null, byWarehouse: [], loading: false }));
  }, [productId, open]);

  useEffect(() => {
    if (product) setUnitsPerCarton(product.default_units_per_carton ?? 1);
  }, [product]);

  useEffect(() => {
    if (open) setEditMode(Boolean(initialEdit));
  }, [open, initialEdit]);

  if (!product && !open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Product Details</DialogTitle>
      <DialogContent>
        {product ? (
          <Box sx={{ mt: 1 }}>
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="h6">{product.name}</Typography>
              <Typography variant="caption" color="text.secondary">SKU: {product.sku}</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Typography><strong>Category:</strong> {product.category_name || '—'}</Typography>
                <Typography><strong>Description:</strong> {product.description || '—'}</Typography>
                <Typography><strong>Primary UOM:</strong> {product.primary_uom_name || '—'}</Typography>
                <Typography><strong>Weight/Unit:</strong> {product.weight_per_unit != null ? product.weight_per_unit : '—'}</Typography>
                <Typography><strong>Volume/Unit:</strong> {product.volume_per_unit != null ? product.volume_per_unit : '—'}</Typography>
                <Typography>
                  <strong>Default Units / Carton:</strong>{' '}
                  {editMode ? (
                    <TextField
                      type="number"
                      size="small"
                      value={unitsPerCarton}
                      onChange={(e) => setUnitsPerCarton(e.target.value)}
                      inputProps={{ min: 1 }}
                      sx={{ width: 140 }}
                    />
                  ) : (
                    (product.default_units_per_carton != null ? product.default_units_per_carton : '—')
                  )}
                </Typography>
                <Typography><strong>Unit Price:</strong> {product.unit_price != null ? `$${Number(product.unit_price).toFixed(2)}` : '—'}</Typography>
                <Typography><strong>HS Code:</strong> {product.hscode || '—'}</Typography>
                <Typography><strong>Origin:</strong> {product.country_of_origin_name || '—'}</Typography>
              </Stack>
            </Paper>

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle1" sx={{ mb: 1 }}>Price History</Typography>
            {priceHistory.loading && <LinearProgress sx={{ mb: 1 }} />}
            {!priceHistory.loading && priceHistory.items.length === 0 && (
              <Typography variant="body2" color="text.secondary">No price changes recorded.</Typography>
            )}
            {!priceHistory.loading && priceHistory.items.length > 0 && (
              <Stack spacing={1} sx={{ mb: 2 }}>
                {priceHistory.items.map((item) => (
                  <Paper key={item.id} variant="outlined" sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="body2" fontWeight="medium">${Number(item.unit_price).toFixed(2)}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.effective_date} • {item.change_reason || '—'}
                      </Typography>
                    </Box>
                    <Chip size="small" label={item.changed_by_name || item.changed_by || '—'} />
                  </Paper>
                ))}
              </Stack>
            )}

            <Typography variant="subtitle1" sx={{ mb: 1 }}>Inventory Summary</Typography>
            {inventorySummary.loading && <LinearProgress sx={{ mb: 1 }} />}
            {!inventorySummary.loading && inventorySummary.totals && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2">Warehouses: {inventorySummary.totals.warehouse_count || 0}</Typography>
                <Typography variant="body2">On Hand: {Number(inventorySummary.totals.quantity_on_hand || 0).toLocaleString()}</Typography>
                <Typography variant="body2">Available: {Number(inventorySummary.totals.quantity_available || 0).toLocaleString()}</Typography>
                <Typography variant="body2">Committed: {Number(inventorySummary.totals.quantity_committed || 0).toLocaleString()}</Typography>
              </Box>
            )}
            {!inventorySummary.loading && inventorySummary.byWarehouse.length > 0 && (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Warehouse</TableCell>
                    <TableCell align="right">Cartons</TableCell>
                    <TableCell align="right">Units / Carton</TableCell>
                    <TableCell align="right">Available</TableCell>
                    <TableCell align="right">On Hand</TableCell>
                    <TableCell align="right">Committed</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {inventorySummary.byWarehouse.map((row) => (
                    <TableRow key={row.warehouse_id}>
                      <TableCell>{row.warehouse_name}</TableCell>
                      <TableCell align="right">{Number(row.cartons || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                      <TableCell align="right">{Number(row.units_per_carton || 1).toLocaleString()}</TableCell>
                      <TableCell align="right">{Number(row.quantity_available || 0).toLocaleString()}</TableCell>
                      <TableCell align="right">{Number(row.quantity_on_hand || 0).toLocaleString()}</TableCell>
                      <TableCell align="right">{Number(row.quantity_committed || 0).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Box>
        ) : (
          <Typography>Loading...</Typography>
        )}
      </DialogContent>
      <DialogActions>
        {editMode ? (
          <>
            <Button onClick={() => { setEditMode(false); setUnitsPerCarton(product.default_units_per_carton ?? 1); }}>Cancel</Button>
            <Button onClick={async () => {
              try {
                setSaving(true);
                await axios.put(`/api/products/${productId}`, { defaultUnitsPerCarton: Number(unitsPerCarton) });
                const r = await axios.get(`/api/products/${productId}`);
                setProduct(r.data);
                setEditMode(false);
                queryClient.invalidateQueries(['products']);
                queryClient.invalidateQueries(['productsSummary']);
              } catch (err) {
                console.error('Failed to save units per carton', err);
                alert(err?.response?.data?.error || 'Failed to save');
              } finally { setSaving(false); }
            }} variant="contained" disabled={saving}>Save</Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Close</Button>
            <Button onClick={() => setEditMode(true)} variant="outlined">Edit Units/Carton</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
