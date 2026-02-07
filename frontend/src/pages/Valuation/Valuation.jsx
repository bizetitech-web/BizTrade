import React, { useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Button,
  Chip,
  Card,
  CardContent,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

function Valuation() {
  const [warehouseId, setWarehouseId] = useState('');
  const [method, setMethod] = useState('avg');

  const { data: warehouseOptions = [] } = useQuery({
    queryKey: ['valuationWarehouses'],
    queryFn: async () => {
      const r = await axios.get('/api/warehouses?limit=100&isActive=true');
      return r.data.warehouses || [];
    },
    staleTime: 60_000,
  });

  const { data: valuation, isLoading } = useQuery({
    queryKey: ['valuation', warehouseId, method],
    queryFn: async () => {
      const params = {};
      if (warehouseId) params.warehouseId = warehouseId;
      if (method) params.method = method;
      const r = await axios.get('/api/inventory/valuation', { params });
      return r.data;
    },
  });

  const { data: alerts } = useQuery({
    queryKey: ['valuationAlerts', warehouseId],
    queryFn: async () => {
      const params = {};
      if (warehouseId) params.warehouseId = warehouseId;
      const r = await axios.get('/api/inventory/alerts', { params });
      return r.data?.items || [];
    },
  });

  const totals = valuation?.totals || { total_value_on_hand: 0, total_value_available: 0, total_on_hand: 0, total_available: 0 };

  const exportCsv = () => {
    const items = valuation?.items || [];
    if (!items.length) return;
    const headers = ['sku','product','warehouse','warehouseCode','unitPrice','qtyOnHand','qtyAvailable','valueOnHand','valueAvailable','method'];
    const lines = items.map((r) => [
      r.sku,
      r.product_name,
      r.warehouse_name,
      r.warehouse_code,
      r.unit_price,
      r.quantity_on_hand,
      r.quantity_available,
      r.value_on_hand,
      r.value_available,
      r.method,
    ].map((v) => `${v ?? ''}`).join(','));
    const blob = new Blob([[headers.join(',')], ...lines].join('\n').split('\n'), { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'valuation.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const methodLabel = useMemo(() => {
    if (method === 'fifo') return 'FIFO (approx)';
    if (method === 'lifo') return 'LIFO (approx)';
    return 'Average';
  }, [method]);

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="h5" gutterBottom>Inventory Valuation</Typography>
        <Typography variant="body2" color="textSecondary">Quick valuation by warehouse and method (cost proxy: product unit price).</Typography>
      </Box>

      <Paper sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Warehouse</InputLabel>
          <Select
            label="Warehouse"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
          >
            <MenuItem value="">All Warehouses</MenuItem>
            {warehouseOptions.map((w) => (
              <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Method</InputLabel>
          <Select
            label="Method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <MenuItem value="avg">Average</MenuItem>
            <MenuItem value="fifo">FIFO (approx)</MenuItem>
            <MenuItem value="lifo">LIFO (approx)</MenuItem>
          </Select>
        </FormControl>

        <Button variant="outlined" onClick={exportCsv} disabled={!valuation?.items?.length}>Export CSV</Button>
      </Paper>

      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="subtitle2" color="textSecondary">Total On Hand</Typography>
              <Typography variant="h6">{totals.total_on_hand?.toLocaleString?.() || 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="subtitle2" color="textSecondary">Total Available</Typography>
              <Typography variant="h6">{totals.total_available?.toLocaleString?.() || 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="subtitle2" color="textSecondary">Value (On Hand)</Typography>
              <Typography variant="h6">${totals.total_value_on_hand?.toFixed?.(2) || '0.00'}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="subtitle2" color="textSecondary">Value (Available)</Typography>
              <Typography variant="h6">${totals.total_value_available?.toFixed?.(2) || '0.00'}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, overflowX: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6">Valuation — {methodLabel}</Typography>
          <Typography variant="body2" color="textSecondary">{valuation?.items?.length || 0} rows</Typography>
        </Box>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>SKU</TableCell>
              <TableCell>Product</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell align="right">Unit Price</TableCell>
              <TableCell align="right">On Hand</TableCell>
              <TableCell align="right">Available</TableCell>
              <TableCell align="right">Value (On Hand)</TableCell>
              <TableCell align="right">Value (Available)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(valuation?.items || []).map((r) => (
              <TableRow key={`${r.product_id}-${r.warehouse_id}`}>
                <TableCell>{r.sku}</TableCell>
                <TableCell>{r.product_name}</TableCell>
                <TableCell>{r.warehouse_name} ({r.warehouse_code})</TableCell>
                <TableCell align="right">${Number(r.unit_price || 0).toFixed(2)}</TableCell>
                <TableCell align="right">{Number(r.quantity_on_hand || 0).toLocaleString()}</TableCell>
                <TableCell align="right">{Number(r.quantity_available || 0).toLocaleString()}</TableCell>
                <TableCell align="right">${Number(r.value_on_hand || 0).toFixed(2)}</TableCell>
                <TableCell align="right">${Number(r.value_available || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
            {!valuation?.items?.length && (
              <TableRow>
                <TableCell colSpan={8} align="center">{isLoading ? 'Loading…' : 'No valuation data'}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Paper sx={{ p: 2, overflowX: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6">Low Stock Alerts</Typography>
          <Typography variant="body2" color="textSecondary">{alerts?.length || 0} items</Typography>
        </Box>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>SKU</TableCell>
              <TableCell>Product</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell align="right">Available</TableCell>
              <TableCell align="right">Reorder</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {alerts?.map((a) => (
              <TableRow key={`${a.product_id}-${a.warehouse_id}`}>
                <TableCell>{a.sku}</TableCell>
                <TableCell>{a.product_name}</TableCell>
                <TableCell>{a.warehouse_name} ({a.warehouse_code})</TableCell>
                <TableCell align="right">{Number(a.quantity_available || 0).toLocaleString()}</TableCell>
                <TableCell align="right">{Number(a.reorder_level || 0).toLocaleString()}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={a.severity === 'critical' ? 'error' : 'warning'}
                    label={a.severity === 'critical' ? 'Critical' : 'Low'}
                  />
                </TableCell>
              </TableRow>
            ))}
            {!alerts?.length && (
              <TableRow>
                <TableCell colSpan={6} align="center">No alerts</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}

export default Valuation;
