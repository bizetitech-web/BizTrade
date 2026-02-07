import React, { useMemo, useRef, useState } from 'react';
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
  Card,
  CardContent,
  LinearProgress,
  Snackbar,
  Alert,
  Menu,
  Autocomplete,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  Print,
  Inventory as InventoryIcon,
  Warning,
  CheckCircle,
  Refresh,
  ArrowUpward,
  ArrowDownward,
  CloudUpload,
  CloudDownload,
  Checklist,
  MoreVert,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

function Inventory() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filters, setFilters] = useState({ search: '', warehouse: '', status: '' });
  const [openDialog, setOpenDialog] = useState(false);
  const [action, setAction] = useState(null); // receive | issue | transfer | adjust
  const [form, setForm] = useState({
      productId: '',
      warehouseId: '',
      toWarehouseId: '',
      quantity: '',
        cartons: '',
        countedCartons: '',
        countedQuantity: '',
      reorderLevel: '',
      locationCode: '',
      locationId: '',
      toLocationId: '',
      lotId: '',
      lotNumber: '',
      lotExpiry: '',
      lotManufactured: '',
      unitsPerCarton: '',
      notes: '',
    });
  const [stocktakeOpen, setStocktakeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState({ productId: null, warehouseId: null });
  const [stocktakeForm, setStocktakeForm] = useState({
    productId: '',
    warehouseId: '',
    locationId: '',
    countedCartons: '',
    countedQuantity: '',
    notes: '',
  });
  const [stocktakeNotes, setStocktakeNotes] = useState('');
  const [stocktakeLines, setStocktakeLines] = useState([]);
  const [selectedStocktakeId, setSelectedStocktakeId] = useState(null);
  const [importing, setImporting] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const importInputRef = useRef(null);
  const queryClient = useQueryClient();
  const [actionsAnchor, setActionsAnchor] = useState(null);
  const [actionsRow, setActionsRow] = useState(null);

  const getStatusColor = (status) => {
    switch (status) {
      case 'good': return 'success';
      case 'warning': return 'warning';
      case 'low': return 'warning';
      case 'critical': return 'error';
      default: return 'default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'good': return <CheckCircle fontSize="small" />;
      case 'warning':
      case 'low':
      case 'critical': return <Warning fontSize="small" />;
      default: return null;
    }
  };

  const { data: summary } = useQuery({
    queryKey: ['inventorySummary'],
    queryFn: async () => {
      const r = await axios.get('/api/inventory/summary');
      return r.data;
    },
    staleTime: 30_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', filters, page, rowsPerPage],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', page + 1);
      params.append('limit', rowsPerPage);
      if (filters.search) params.append('search', filters.search);
      if (filters.warehouse) params.append('warehouseId', filters.warehouse);
      if (filters.status) params.append('status', filters.status);
      const r = await axios.get(`/api/inventory?${params.toString()}`);
      return r.data;
    },
    keepPreviousData: true,
  });

  const { data: warehouseOptions = [] } = useQuery({
    queryKey: ['inventoryWarehouses'],
    queryFn: async () => {
      const r = await axios.get('/api/warehouses?limit=100&isActive=true');
      return r.data.warehouses || [];
    },
    staleTime: 60_000,
  });

  const { data: productOptions = [] } = useQuery({
    queryKey: ['inventoryProducts'],
    queryFn: async () => {
      const r = await axios.get('/api/products?limit=100');
      return r.data?.products || r.data || [];
    },
    staleTime: 60_000,
  });

  const { data: locationOptions = [] } = useQuery({
    queryKey: ['warehouseLocations', form.warehouseId],
    queryFn: async () => {
      if (!form.warehouseId) return [];
      const r = await axios.get(`/api/warehouses/${form.warehouseId}/locations`);
      return r.data?.locations || [];
    },
    enabled: Boolean(form.warehouseId),
    staleTime: 60_000,
  });

  const { data: stocktakeLocationOptions = [] } = useQuery({
    queryKey: ['warehouseLocations', 'stocktake', stocktakeForm.warehouseId],
    queryFn: async () => {
      if (!stocktakeForm.warehouseId) return [];
      const r = await axios.get(`/api/warehouses/${stocktakeForm.warehouseId}/locations`);
      return r.data?.locations || [];
    },
    enabled: Boolean(stocktakeForm.warehouseId),
    staleTime: 60_000,
  });

  const { data: toLocationOptions = [] } = useQuery({
    queryKey: ['warehouseLocations', form.toWarehouseId],
    queryFn: async () => {
      if (!form.toWarehouseId) return [];
      const r = await axios.get(`/api/warehouses/${form.toWarehouseId}/locations`);
      return r.data?.locations || [];
    },
    enabled: Boolean(form.toWarehouseId),
    staleTime: 60_000,
  });

  const { data: lotOptions = [] } = useQuery({
    queryKey: ['productLots', form.productId, form.warehouseId],
    queryFn: async () => {
      if (!form.productId || !form.warehouseId) return [];
      const r = await axios.get(`/api/products/${form.productId}/lots`, { params: { warehouseId: form.warehouseId } });
      return r.data?.lots || [];
    },
    enabled: Boolean(form.productId && form.warehouseId),
    staleTime: 60_000,
  });

  const { data: stocktakeSessions = [] } = useQuery({
    queryKey: ['stocktakes', filters.warehouse],
    queryFn: async () => {
      const params = {};
      if (filters.warehouse) params.warehouseId = filters.warehouse;
      const r = await axios.get('/api/inventory/stocktakes', { params });
      return r.data?.items || [];
    },
    staleTime: 30_000,
  });

  const { data: stocktakeLinesData = [] } = useQuery({
    queryKey: ['stocktakeLines', selectedStocktakeId],
    queryFn: async () => {
      if (!selectedStocktakeId) return [];
      const r = await axios.get(`/api/inventory/stocktakes/${selectedStocktakeId}`);
      return r.data?.lines || [];
    },
    enabled: Boolean(selectedStocktakeId),
    staleTime: 0,
  });

  const { data: historyData = [], refetch: refetchHistory, isFetching: historyLoading } = useQuery({
    queryKey: ['productHistory', historyProduct.productId, historyProduct.warehouseId],
    queryFn: async () => {
      if (!historyProduct.productId) return [];
      const params = { page: 1, limit: 100 };
      if (historyProduct.warehouseId) params.warehouseId = historyProduct.warehouseId;
      const r = await axios.get(`/api/inventory/${historyProduct.productId}/history`, { params });
      return r.data?.items || [];
    },
    enabled: Boolean(historyProduct.productId),
    staleTime: 0,
  });
  const [historyPage, setHistoryPage] = useState(0);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(10);
  const [historyFilterType, setHistoryFilterType] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');

  const rows = data?.items || [];
  const total = data?.pagination?.total || 0;

  const groupedByWarehouse = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const key = r.warehouse_id;
      if (!map.has(key)) {
        map.set(key, { warehouseId: r.warehouse_id, warehouseName: r.warehouse_name, warehouseCode: r.warehouse_code, items: [] });
      }
      map.get(key).items.push(r);
    });
    return Array.from(map.values());
  }, [rows]);

  const selectedInventory = useMemo(() => {
    const pid = Number(form.productId);
    const wid = Number(form.warehouseId);
    if (!Number.isFinite(pid) || !Number.isFinite(wid)) return null;
    const match = rows.find((r) => Number(r.product_id) === pid && Number(r.warehouse_id) === wid);
    if (!match) return null;
    return {
      available: Number(match.quantity_available || 0),
      onHand: Number(match.quantity_on_hand || 0),
      committed: Number(match.quantity_committed || 0),
      reorderLevel: Number(match.reorder_level || 0),
      location: match.location_code,
      cartons: Number(match.cartons || 0),
      unitsPerCarton: Number(match.units_per_carton || 1),
    };
  }, [rows, form.productId, form.warehouseId]);

  const handleChangePage = (_event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getProductDefaultUnits = (productId) => {
    const pid = Number(productId);
    if (!Number.isFinite(pid)) return '';
    const match = productOptions.find((p) => Number(p.id) === pid);
    return match?.default_units_per_carton || '';
  };

  const openActionDialog = (type, defaults = {}) => {
    setAction(type);
    const defaultUnits = defaults.unitsPerCarton ?? getProductDefaultUnits(defaults.productId);
    setForm({
      productId: defaults.productId || '',
      warehouseId: defaults.warehouseId || '',
      toWarehouseId: defaults.toWarehouseId || '',
      quantity: defaults.quantity || '',
      cartons: defaults.cartons || '',
      countedQuantity: defaults.countedQuantity || '',
      reorderLevel: defaults.reorderLevel ?? '',
      locationCode: defaults.locationCode ?? '',
      locationId: defaults.locationId || '',
      toLocationId: defaults.toLocationId || '',
      lotId: defaults.lotId || '',
      lotNumber: defaults.lotNumber || '',
      lotExpiry: defaults.lotExpiry || '',
      lotManufactured: defaults.lotManufactured || '',
      unitsPerCarton: defaultUnits,
      notes: '',
    });
    setOpenDialog(true);
  };

  const closeDialog = () => {
    setOpenDialog(false);
    setAction(null);
  };

  const isActionValid = React.useMemo(() => {
    const productId = Number(form.productId);
    const warehouseId = Number(form.warehouseId);
    const upc = form.unitsPerCarton !== '' ? Number(form.unitsPerCarton) : (getProductDefaultUnits(form.productId) || 1);
    const qty = form.cartons !== ''
      ? Number(form.cartons) * (Number.isFinite(upc) && upc > 0 ? upc : 1)
      : Number(form.quantity);
    const counted = form.countedCartons !== '' ? Number(form.countedCartons) * (Number.isFinite(upc) && upc > 0 ? upc : 1) : Number(form.countedQuantity);
    if (!action) return false;
    if (!Number.isFinite(productId) || productId <= 0) return false;
    if (!Number.isFinite(warehouseId) || warehouseId <= 0) return false;
    if (action === 'transfer') {
      const toWh = Number(form.toWarehouseId);
      if (!Number.isFinite(toWh) || toWh <= 0 || toWh === warehouseId) return false;
      if (!Number.isFinite(qty) || qty <= 0) return false;
    } else if (action === 'adjust') {
      if (!Number.isFinite(counted)) return false;
    } else {
      if (!Number.isFinite(qty) || qty <= 0) return false;
    }
    return true;
  }, [action, form, productOptions]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!action) return null;
      const productId = Number(form.productId);
      const warehouseId = Number(form.warehouseId);
      const productDefaultUPC = getProductDefaultUnits(productId) || 1;
      const unitsPerCarton = form.unitsPerCarton !== '' ? Number(form.unitsPerCarton) : productDefaultUPC;
      const quantity = form.cartons !== ''
        ? Number(form.cartons) * (Number.isFinite(unitsPerCarton) && unitsPerCarton > 0 ? unitsPerCarton : 1)
        : Number(form.quantity);
      const countedQuantity = Number(form.countedQuantity);
      const toWarehouseId = Number(form.toWarehouseId);
      const reorderLevel = form.reorderLevel === '' ? undefined : Number(form.reorderLevel);
      const locationCode = form.locationCode?.trim() ? form.locationCode.trim() : undefined;
      const locationId = form.locationId ? Number(form.locationId) : undefined;
      const lotId = form.lotId ? Number(form.lotId) : undefined;
      const lotNumber = form.lotNumber?.trim() ? form.lotNumber.trim() : undefined;
      const lotExpiry = form.lotExpiry ? form.lotExpiry : undefined;
      const lotManufactured = form.lotManufactured ? form.lotManufactured : undefined;

      if (!Number.isFinite(productId) || productId <= 0) {
        throw new Error('Select a product');
      }
      if (!Number.isFinite(warehouseId) || warehouseId <= 0) {
        throw new Error('Select a warehouse');
      }
      if (reorderLevel !== undefined && (!Number.isFinite(reorderLevel) || reorderLevel < 0)) {
        throw new Error('Reorder level must be zero or positive');
      }

      if (action === 'receive') {
        return axios.post('/api/inventory/receive', {
          productId,
          warehouseId,
          // prefer cartons when provided
          cartons: form.cartons !== '' ? Number(form.cartons) : undefined,
          quantity: form.cartons === '' ? quantity : undefined,
          reorderLevel,
          locationCode,
          locationId,
          lotId,
          lotNumber,
          lotExpiry,
          lotManufactured,
          unitsPerCarton: Number.isFinite(unitsPerCarton) ? unitsPerCarton : undefined,
          notes: form.notes,
        });
      }
      if (action === 'issue') {
        return axios.post('/api/inventory/issue', {
          productId,
          warehouseId,
          cartons: form.cartons !== '' ? Number(form.cartons) : undefined,
          quantity: form.cartons === '' ? quantity : undefined,
          unitsPerCarton: Number.isFinite(unitsPerCarton) ? unitsPerCarton : undefined,
          locationId,
          lotId,
          lotNumber,
          notes: form.notes,
        });
      }
      if (action === 'transfer') {
        if (!Number.isFinite(toWarehouseId) || toWarehouseId <= 0) {
          throw new Error('Select a destination warehouse');
        }
        if (toWarehouseId === warehouseId) {
          throw new Error('Destination warehouse must differ');
        }
        return axios.post('/api/inventory/transfer', {
          productId,
          fromWarehouseId: warehouseId,
          toWarehouseId,
          cartons: form.cartons !== '' ? Number(form.cartons) : undefined,
          quantity: form.cartons === '' ? quantity : undefined,
          unitsPerCarton: Number.isFinite(unitsPerCarton) ? unitsPerCarton : undefined,
          notes: form.notes,
          fromLocationId: locationId,
          toLocationId: form.toLocationId ? Number(form.toLocationId) : undefined,
          lotId,
          lotNumber,
          lotExpiry,
          lotManufactured,
        });
      }
      if (action === 'adjust') {
        return axios.post('/api/inventory/adjust', {
          productId,
          warehouseId,
          countedCartons: form.countedCartons !== '' ? Number(form.countedCartons) : undefined,
          countedQuantity: form.countedCartons === '' ? countedQuantity : undefined,
          reorderLevel,
          locationCode,
          locationId,
          unitsPerCarton: Number.isFinite(unitsPerCarton) ? unitsPerCarton : undefined,
          notes: form.notes,
        });
      }
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['inventorySummary']);
      setSnackbar({ open: true, message: 'Saved', severity: 'success' });
      closeDialog();
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Failed', severity: 'error' });
    }
  });

  const totalAvailable = summary?.total_available ?? 0;
  const totalOnHand = summary?.total_on_hand ?? summary?.total_available ?? 0;
  // CSV helpers
  const csvEscape = (v) => {
    if (v == null) return '';
    const s = String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const buildCsv = (headers, rows) => {
    const headerLine = headers.join(',');
    const lines = rows.map((r) => headers.map((h) => csvEscape(r[h] ?? '')).join(','));
    return [headerLine, ...lines].join('\n');
  };

  const parseCsv = (text) => {
    const rows = [];
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      if (line.trim() === '') continue;
      const cols = [];
      let i = 0;
      while (i < line.length) {
        if (line[i] === '"') {
          let j = i + 1;
          let field = '';
          while (j < line.length) {
            if (line[j] === '"' && line[j+1] === '"') { field += '"'; j += 2; continue; }
            if (line[j] === '"') { j++; break; }
            field += line[j++];
          }
          if (line[j] === ',') j++;
          cols.push(field);
          i = j;
        } else {
          let j = line.indexOf(',', i);
          if (j === -1) { cols.push(line.substring(i)); break; }
          cols.push(line.substring(i, j));
          i = j + 1;
        }
      }
      rows.push(cols.map((c) => c == null ? '' : c));
    }
    return rows;
  };

  const exportExcel = async () => {
    if (!rows.length) return;
    const headers = [
      'productId','sku','product','warehouseId','warehouse','location','lastLot','lotExpiry','available','onHand','committed','reorder','unitsPerCarton','cartons'
    ];
    const dataRows = rows.map((r) => ({
      productId: r.product_id,
      sku: r.sku,
      product: r.product_name,
      warehouseId: r.warehouse_id,
      warehouse: r.warehouse_name,
      location: r.location_code || '',
      lastLot: r.last_lot_number || '',
      lotExpiry: r.last_lot_expires_at || '',
      available: r.quantity_available,
      onHand: r.quantity_on_hand,
      committed: r.quantity_committed,
      reorder: r.reorder_level,
      unitsPerCarton: r.units_per_carton,
      cartons: r.cartons,
    }));
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.json_to_sheet(dataRows, { header: headers });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'inventory.xlsx'; link.click(); URL.revokeObjectURL(url);
    } catch (err) {
      const csv = buildCsv(headers, dataRows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'inventory.csv'; link.click(); URL.revokeObjectURL(url);
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      // prefer Excel
      if (file.name.match(/\.xlsx?$|\.xls$/i)) {
        const arrayBuffer = await file.arrayBuffer();
        try {
          const XLSX = await import('xlsx');
          const wb = XLSX.read(arrayBuffer, { type: 'array' });
          const first = wb.SheetNames[0];
          const dataRows = XLSX.utils.sheet_to_json(wb.Sheets[first], { defval: '' });
          const results = [];
          for (const row of dataRows) {
            const body = {
              productId: Number(row.productId),
              warehouseId: Number(row.warehouseId),
              countedQuantity: Number(row.countedQuantity),
              locationId: row.locationId ? Number(row.locationId) : undefined,
              lotId: row.lotId ? Number(row.lotId) : undefined,
              notes: row.notes || undefined,
            };
            await axios.post('/api/inventory/adjust', body);
            results.push(row);
          }
          setSnackbar({ open: true, message: `Imported ${results.length} rows`, severity: 'success' });
          queryClient.invalidateQueries(['inventory']);
          queryClient.invalidateQueries(['inventorySummary']);
          return;
        } catch (ex) {
          // fall back to CSV
        }
      }
      // CSV fallback
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) throw new Error('Empty file');
      const headers = rows[0].map((h) => h.trim());
      const required = ['productId', 'warehouseId', 'countedQuantity'];
      if (!required.every((h) => headers.includes(h))) {
        throw new Error('CSV must include productId, warehouseId, countedQuantity');
      }
      const results = [];
      for (let i = 1; i < rows.length; i += 1) {
        const cols = rows[i];
        if (!cols.length || cols.every((c) => c.trim() === '')) continue;
        const row = Object.fromEntries(headers.map((h, idx) => [h, (cols[idx] ?? '').trim()]));
        const body = {
          productId: Number(row.productId),
          warehouseId: Number(row.warehouseId),
          countedQuantity: Number(row.countedQuantity),
          locationId: row.locationId ? Number(row.locationId) : undefined,
          lotId: row.lotId ? Number(row.lotId) : undefined,
          notes: row.notes || undefined,
        };
        await axios.post('/api/inventory/adjust', body);
        results.push(row);
      }
      setSnackbar({ open: true, message: `Imported ${results.length} rows`, severity: 'success' });
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['inventorySummary']);
    } catch (err) {
      setSnackbar({ open: true, message: err?.message || 'Import failed', severity: 'error' });
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const addStocktakeLine = () => {
    const productId = Number(stocktakeForm.productId);
    const warehouseId = Number(stocktakeForm.warehouseId);
    const countedQuantity = stocktakeForm.countedCartons !== ''
      ? Number(stocktakeForm.countedCartons) * 1 // unitsPerCarton not captured here; default to 1
      : Number(stocktakeForm.countedQuantity);
    if (!Number.isFinite(productId) || !Number.isFinite(warehouseId) || !Number.isFinite(countedQuantity)) {
      setSnackbar({ open: true, message: 'Fill product, warehouse, and counted quantity', severity: 'error' });
      return;
    }
    if (!warehouseId) {
      setSnackbar({ open: true, message: 'Select a warehouse first', severity: 'error' });
      return;
    }
    const conflict = stocktakeLines.some((l) => Number(l.warehouseId) !== warehouseId);
    if (conflict) {
      setSnackbar({ open: true, message: 'All stocktake lines must share the same warehouse', severity: 'error' });
      return;
    }
    setStocktakeLines((prev) => ([
      ...prev,
        {
        id: `${productId}-${warehouseId}-${prev.length + 1}-${Date.now()}`,
        productId,
        warehouseId,
        locationId: stocktakeForm.locationId ? Number(stocktakeForm.locationId) : undefined,
        countedQuantity,
        countedCartons: stocktakeForm.countedCartons !== '' ? Number(stocktakeForm.countedCartons) : undefined,
        notes: stocktakeForm.notes || '',
      },
    ]));
    setStocktakeForm((prev) => ({ ...prev, countedQuantity: '', notes: '' }));
  };

  const removeStocktakeLine = (id) => {
    setStocktakeLines((prev) => prev.filter((l) => l.id !== id));
  };

  const submitStocktake = async () => {
    if (!stocktakeLines.length) {
      setSnackbar({ open: true, message: 'Add at least one count', severity: 'error' });
      return;
    }
    try {
      const warehouseId = Number(stocktakeLines[0].warehouseId);
      await axios.post('/api/inventory/stocktakes', {
        warehouseId,
        notes: stocktakeNotes,
        lines: stocktakeLines.map((l) => ({
          productId: l.productId,
          warehouseId: l.warehouseId,
          locationId: l.locationId,
          countedQuantity: l.countedQuantity,
          countedCartons: l.countedCartons,
          notes: l.notes,
        })),
      });
      setSnackbar({ open: true, message: 'Stocktake saved', severity: 'success' });
      setStocktakeLines([]);
      setStocktakeOpen(false);
      setStocktakeNotes('');
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['inventorySummary']);
      queryClient.invalidateQueries(['stocktakes']);
    } catch (err) {
      setSnackbar({ open: true, message: err?.response?.data?.error || err?.message || 'Stocktake failed', severity: 'error' });
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5" gutterBottom>
          Inventory Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Track and manage your stock levels across warehouses
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, mb: 3, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1 }}>
            <InventoryIcon color="primary" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.total_items ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">Total Items</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1 }}>
            <Warning color="warning" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.low_stock ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">Low Stock</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1 }}>
            <Warning color="error" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.out_of_stock ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">Out of Stock</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1 }}>
            <CheckCircle color="success" />
          </Box>
          <Box>
            <Typography variant="h6">{totalAvailable}</Typography>
            <Typography variant="caption" color="textSecondary">Total Available</Typography>
          </Box>
        </Paper>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search inventory..."
            value={filters.search}
            onChange={(e) => { setFilters(prev => ({ ...prev, search: e.target.value })); setPage(0); }}
            InputProps={{
              startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
            sx={{ flex: '1 1 220px', minWidth: 220, maxWidth: 360 }}
          />

          <FormControl size="small" sx={{ flex: '1 1 180px', minWidth: 180, maxWidth: 260 }}>
            <InputLabel>Warehouse</InputLabel>
            <Select
              value={filters.warehouse}
              label="Warehouse"
              onChange={(e) => { setFilters(prev => ({ ...prev, warehouse: e.target.value })); setPage(0); }}
            >
              <MenuItem value="">All Warehouses</MenuItem>
              {warehouseOptions.map((w) => (
                <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ flex: '1 1 160px', minWidth: 160, maxWidth: 220 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              label="Status"
              onChange={(e) => { setFilters(prev => ({ ...prev, status: e.target.value })); setPage(0); }}
            >
              <MenuItem value="">All Status</MenuItem>
              <MenuItem value="good">Good</MenuItem>
              <MenuItem value="warning">Warning</MenuItem>
              <MenuItem value="low">Low</MenuItem>
              <MenuItem value="critical">Critical</MenuItem>
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, flex: '0 0 auto' }}>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => openActionDialog('receive')}
            >
              Receive
            </Button>
            <Button
              variant="outlined"
              startIcon={<Checklist />}
              onClick={() => setStocktakeOpen(true)}
            >
              Stocktake
            </Button>
            <Button
              variant="outlined"
              startIcon={<CloudDownload />}
              onClick={exportExcel}
              disabled={!rows.length}
            >
              Export
            </Button>
            <Button
              variant="outlined"
              startIcon={<CloudUpload />}
              onClick={() => importInputRef.current?.click()}
              disabled={importing}
            >
              {importing ? 'Importing…' : 'Import CSV'}
            </Button>
            <IconButton onClick={() => queryClient.invalidateQueries(['inventory'])}>
              <Refresh />
            </IconButton>
          </Box>
        </Box>
      </Paper>

      <input
        type="file"
        ref={importInputRef}
        accept=".xlsx,.xls,.csv"
        style={{ display: 'none' }}
        onChange={handleImportFile}
      />

      {/* Inventory Table */}
      <Paper sx={{ width: '100%', mb: 2, overflowX: 'auto' }}>
        <TableContainer>
          <Table size="small" sx={{ tableLayout: 'auto', '& .MuiTableCell-root': { py: '6px', px: '8px' }, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
            <TableHead>
              <TableRow>
                <TableCell align="center">&nbsp;</TableCell>
                <TableCell>SKU</TableCell>
                <TableCell>Product</TableCell>
                <TableCell>Warehouse</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Last Lot</TableCell>
                <TableCell>Lot Expiry</TableCell>
                <TableCell align="right">Cartons</TableCell>
                <TableCell align="right">Units / Carton</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="right">On Hand</TableCell>
                <TableCell align="right">Committed</TableCell>
                <TableCell align="right">Reorder</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Last Counted</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="center">&nbsp;</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <IconButton size="small" onClick={(e) => { setActionsAnchor(e.currentTarget); setActionsRow(row); }}>
                      <MoreVert />
                    </IconButton>
                    <Menu anchorEl={actionsAnchor} open={Boolean(actionsAnchor && actionsRow && actionsRow.id === row.id)} onClose={() => { setActionsAnchor(null); setActionsRow(null); }}>
                      <MenuItem onClick={() => { setActionsAnchor(null); openActionDialog('receive', { productId: row.product_id, warehouseId: row.warehouse_id, reorderLevel: row.reorder_level, locationCode: row.location_code, unitsPerCarton: row.units_per_carton }); }}>Receive</MenuItem>
                      <MenuItem onClick={() => { setActionsAnchor(null); openActionDialog('issue', { productId: row.product_id, warehouseId: row.warehouse_id, reorderLevel: row.reorder_level, locationCode: row.location_code, unitsPerCarton: row.units_per_carton }); }}>Issue</MenuItem>
                      <MenuItem onClick={() => { setActionsAnchor(null); openActionDialog('transfer', { productId: row.product_id, warehouseId: row.warehouse_id, reorderLevel: row.reorder_level, locationCode: row.location_code, unitsPerCarton: row.units_per_carton }); }}>Transfer</MenuItem>
                      <MenuItem onClick={() => { setActionsAnchor(null); openActionDialog('adjust', { productId: row.product_id, warehouseId: row.warehouse_id, reorderLevel: row.reorder_level, locationCode: row.location_code, unitsPerCarton: row.units_per_carton }); }}>Adjust</MenuItem>
                      <MenuItem onClick={() => { setActionsAnchor(null); setHistoryProduct({ productId: row.product_id, warehouseId: row.warehouse_id }); setHistoryOpen(true); refetchHistory(); }}>History</MenuItem>
                    </Menu>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {row.sku}
                    </Typography>
                  </TableCell>
                  <TableCell>{row.product_name}</TableCell>
                  <TableCell>{row.warehouse_name}</TableCell>
                  <TableCell>{row.location_code || '-'}</TableCell>
                  <TableCell>{row.last_lot_number || '—'}</TableCell>
                  <TableCell>{row.last_lot_expires_at ? new Date(row.last_lot_expires_at).toLocaleDateString() : '—'}</TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      {Number(row.cartons ?? row.quantity_on_hand ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {Number(row.units_per_carton || 1).toLocaleString()}
                  </TableCell>
                  <TableCell align="right">{Number(row.quantity_available || 0).toLocaleString()}</TableCell>
                  <TableCell align="right">{Number(row.quantity_on_hand || 0).toLocaleString()}</TableCell>
                  <TableCell align="right">{Number(row.quantity_committed || 0).toLocaleString()}</TableCell>
                  <TableCell align="right">{Number(row.reorder_level || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    <Chip
                      icon={getStatusIcon(row.stock_status)}
                      label={row.stock_status ? row.stock_status.charAt(0).toUpperCase() + row.stock_status.slice(1) : '—'}
                      size="small"
                      color={getStatusColor(row.stock_status)}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{row.last_counted_at ? new Date(row.last_counted_at).toLocaleDateString() : '—'}</TableCell>
                  <TableCell>{row.updated_at ? new Date(row.updated_at).toLocaleDateString() : '—'}</TableCell>
                  <TableCell align="center">&nbsp;</TableCell>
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

      {/* Per-warehouse tables */}
      {groupedByWarehouse.map((group) => (
        <Paper key={group.warehouseId} sx={{ p: 2, mb: 2, overflowX: 'auto' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="h6">{group.warehouseName} ({group.warehouseCode})</Typography>
            <Typography variant="body2" color="textSecondary">{group.items.length} items</Typography>
          </Box>
          <Table size="small" sx={{ tableLayout: 'auto', '& .MuiTableCell-root': { py: '6px', px: '8px' }, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Lot</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="right">On Hand</TableCell>
                <TableCell align="right">Committed</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {group.items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>{item.product_name}</TableCell>
                  <TableCell>{item.location_code || '—'}</TableCell>
                  <TableCell>{item.last_lot_number || '—'}</TableCell>
                  <TableCell align="right">{Number(item.quantity_available || 0).toLocaleString()}</TableCell>
                  <TableCell align="right">{Number(item.quantity_on_hand || 0).toLocaleString()}</TableCell>
                  <TableCell align="right">{Number(item.quantity_committed || 0).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      ))}

      <Paper sx={{ p: 2, mb: 2, overflowX: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6">Stocktake History</Typography>
          <Typography variant="body2" color="textSecondary">{stocktakeSessions.length} sessions</Typography>
        </Box>
        <Table size="small" sx={{ tableLayout: 'auto', '& .MuiTableCell-root': { py: '6px', px: '8px' }, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell align="right">Lines</TableCell>
              <TableCell align="right">Total Delta</TableCell>
              <TableCell>Notes</TableCell>
              <TableCell align="center">View</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {stocktakeSessions.map((s) => (
              <TableRow key={s.id} selected={Number(selectedStocktakeId) === Number(s.id)}>
                <TableCell>{s.id}</TableCell>
                <TableCell>{s.created_at ? new Date(s.created_at).toLocaleString() : '—'}</TableCell>
                <TableCell>{s.warehouse_name} ({s.warehouse_code})</TableCell>
                <TableCell align="right">{s.line_count}</TableCell>
                <TableCell align="right">{Number(s.total_delta || 0).toLocaleString()}</TableCell>
                <TableCell>{s.notes || '—'}</TableCell>
                <TableCell align="center">
                  <Button size="small" onClick={() => setSelectedStocktakeId(s.id)}>Lines</Button>
                </TableCell>
              </TableRow>
            ))}
            {!stocktakeSessions.length && (
              <TableRow>
                <TableCell colSpan={7} align="center">No stocktakes yet.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {selectedStocktakeId && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle1" gutterBottom>Lines for session #{selectedStocktakeId}</Typography>
            <Table size="small" sx={{ tableLayout: 'auto', '& .MuiTableCell-root': { py: '6px', px: '8px' }, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell align="right">Counted</TableCell>
                  <TableCell align="right">Prev On Hand</TableCell>
                  <TableCell align="right">Prev Committed</TableCell>
                  <TableCell align="right">Delta</TableCell>
                  <TableCell>Notes</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stocktakeLinesData.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.product_name ? `${l.sku} — ${l.product_name}` : l.product_id}</TableCell>
                    <TableCell>{l.location_code || '—'}</TableCell>
                    <TableCell align="right">{Number(l.counted_quantity || 0).toLocaleString()}</TableCell>
                    <TableCell align="right">{Number(l.previous_on_hand || 0).toLocaleString()}</TableCell>
                    <TableCell align="right">{Number(l.previous_committed || 0).toLocaleString()}</TableCell>
                    <TableCell align="right">{Number(l.delta || 0).toLocaleString()}</TableCell>
                    <TableCell>{l.notes || '—'}</TableCell>
                  </TableRow>
                ))}
                {!stocktakeLinesData.length && (
                  <TableRow>
                    <TableCell colSpan={7} align="center">No lines loaded.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>

      {/* Quick Actions */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Quick Actions
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={6} md={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<ArrowDownward />}
              onClick={() => openActionDialog('receive')}
            >
              Receive Stock
            </Button>
          </Grid>
          <Grid item xs={6} md={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<ArrowUpward />}
              onClick={() => openActionDialog('issue')}
            >
              Issue Stock
            </Button>
          </Grid>
          <Grid item xs={6} md={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<Refresh />}
              onClick={() => openActionDialog('transfer')}
            >
              Stock Transfer
            </Button>
          </Grid>
          <Grid item xs={6} md={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<FilterList />}
              onClick={() => openActionDialog('adjust')}
            >
              Stock Take
            </Button>
          </Grid>
        </Grid>
      </Paper>

      <Dialog open={openDialog} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ textTransform: 'capitalize' }}>{action ? `${action} stock` : 'Stock action'}</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              pt: 2,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2,
            }}
          >
            <Autocomplete
              fullWidth
              size="small"
              options={productOptions}
              getOptionLabel={(p) => p ? `${p.sku} — ${p.name}` : ''}
              value={productOptions.find((p) => String(p.id) === String(form.productId)) || null}
              onChange={(_, val) => setForm((prev) => ({ ...prev, productId: val?.id || '' }))}
              renderInput={(params) => <TextField {...params} label="Product" />} 
            />

            <Autocomplete
              fullWidth
              size="small"
              options={warehouseOptions}
              getOptionLabel={(w) => w?.name || ''}
              value={warehouseOptions.find((w) => String(w.id) === String(form.warehouseId)) || null}
              onChange={(_, val) => setForm((prev) => ({ ...prev, warehouseId: val?.id || '' }))}
              renderInput={(params) => <TextField {...params} label="Warehouse" />}
            />

            {action === 'transfer' && (
              <Autocomplete
                fullWidth
                size="small"
                options={warehouseOptions}
                getOptionLabel={(w) => w?.name || ''}
                value={warehouseOptions.find((w) => String(w.id) === String(form.toWarehouseId)) || null}
                onChange={(_, val) => setForm((prev) => ({ ...prev, toWarehouseId: val?.id || '' }))}
                renderInput={(params) => <TextField {...params} label="To Warehouse" />}
              />
            )}

            {action === 'transfer' && (
              <Autocomplete
                fullWidth
                size="small"
                options={[{ id: '', code: '(none)', name: '' }, ...toLocationOptions]}
                getOptionLabel={(loc) => loc?.code ? `${loc.code}${loc.name ? ` — ${loc.name}` : ''}` : loc?.name || ''}
                value={[{ id: '', code: '(none)', name: '' }, ...toLocationOptions].find((l) => String(l.id) === String(form.toLocationId)) || null}
                onChange={(_, val) => setForm((prev) => ({ ...prev, toLocationId: val?.id || '' }))}
                renderInput={(params) => <TextField {...params} label="To Location" />}
              />
            )}

            {(action === 'receive' || action === 'adjust' || action === 'issue' || action === 'transfer') && (
              <Autocomplete
                fullWidth
                size="small"
                options={[{ id: '', code: '(none)', name: '' }, ...locationOptions]}
                getOptionLabel={(loc) => loc?.code ? `${loc.code}${loc.name ? ` — ${loc.name}` : ''}` : loc?.name || ''}
                value={[{ id: '', code: '(none)', name: '' }, ...locationOptions].find((l) => String(l.id) === String(form.locationId)) || null}
                onChange={(_, val) => setForm((prev) => ({ ...prev, locationId: val?.id || '' }))}
                renderInput={(params) => <TextField {...params} label="Location" />}
              />
            )}

            {(action === 'receive' || action === 'adjust') && (
              <TextField
                label="Location Code (fallback)"
                fullWidth
                value={form.locationCode}
                onChange={(e) => setForm((prev) => ({ ...prev, locationCode: e.target.value }))}
              />
            )}

            {(action === 'receive' || action === 'issue' || action === 'transfer') && (
              <Autocomplete
                fullWidth
                size="small"
                options={[{ id: '', lot_number: '(auto / new)', expires_at: null }, ...lotOptions]}
                getOptionLabel={(lot) => {
                  if (!lot) return '';
                  if (!lot.id) return lot.lot_number || '(auto / new)';
                  const exp = lot.expires_at ? ` (exp ${new Date(lot.expires_at).toLocaleDateString()})` : '';
                  return `${lot.lot_number}${exp}`;
                }}
                value={[{ id: '', lot_number: '(auto / new)', expires_at: null }, ...lotOptions].find((l) => String(l.id) === String(form.lotId)) || null}
                onChange={(_, val) => setForm((prev) => ({ ...prev, lotId: val?.id || '', lotNumber: '' }))}
                renderInput={(params) => <TextField {...params} label="Lot" />}
              />
            )}

            {(action === 'receive' || (!form.lotId && (action === 'issue' || action === 'transfer'))) && (
              <TextField
                label="Lot Number"
                fullWidth
                value={form.lotNumber}
                onChange={(e) => setForm((prev) => ({ ...prev, lotNumber: e.target.value }))}
              />
            )}

            {action === 'receive' && (
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Lot Expiry"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    value={form.lotExpiry}
                    onChange={(e) => setForm((prev) => ({ ...prev, lotExpiry: e.target.value }))}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Lot Manufactured"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    value={form.lotManufactured}
                    onChange={(e) => setForm((prev) => ({ ...prev, lotManufactured: e.target.value }))}
                  />
                </Grid>
              </Grid>
            )}

            {(action === 'receive' || action === 'adjust') && (
              <TextField
                label="Reorder Level"
                type="number"
                fullWidth
                value={form.reorderLevel}
                onChange={(e) => setForm((prev) => ({ ...prev, reorderLevel: e.target.value }))}
                inputProps={{ min: 0 }}
              />
            )}

            {(action === 'receive' || action === 'adjust') && (
              <TextField
                label="Units / Carton"
                type="number"
                fullWidth
                value={form.unitsPerCarton}
                onChange={(e) => setForm((prev) => ({ ...prev, unitsPerCarton: e.target.value }))}
                inputProps={{ min: 1 }}
                helperText={selectedInventory ? `Current: ${selectedInventory.unitsPerCarton}` : ''}
              />
            )}

            {(action === 'receive' || action === 'issue' || action === 'transfer') && (
              <TextField
                label="Cartons (optional)"
                type="number"
                fullWidth
                value={form.cartons}
                onChange={(e) => setForm((prev) => ({ ...prev, cartons: e.target.value }))}
                onBlur={(e) => {
                  const v = e.target.value === '' ? '' : Number(e.target.value).toFixed(2);
                  setForm((prev) => ({ ...prev, cartons: v }));
                }}
                inputProps={{ min: 0, step: 0.01 }}
                helperText="If set, quantity will be derived: cartons × units/carton"
              />
            )}

            {action === 'adjust' ? (
              <>
                <TextField
                  label="Cartons"
                  type="number"
                  fullWidth
                  value={form.countedCartons}
                  onChange={(e) => setForm((prev) => ({ ...prev, countedCartons: e.target.value }))}
                  onBlur={(e) => {
                    const v = e.target.value === '' ? '' : Number(e.target.value).toFixed(2);
                    setForm((prev) => ({ ...prev, countedCartons: v }));
                  }}
                  inputProps={{ min: 0, step: 0.01 }}
                  helperText={selectedInventory ? `Current on hand: ${selectedInventory.onHand.toLocaleString()} | Reorder: ${selectedInventory.reorderLevel.toLocaleString()}` : ' '}
                />
                <TextField
                  label="Counted Quantity"
                  type="number"
                  fullWidth
                  value={(() => {
                    const upc = form.unitsPerCarton !== '' ? Number(form.unitsPerCarton) : (getProductDefaultUnits(form.productId) || 1);
                    return form.countedCartons !== '' ? (Number(form.countedCartons) * upc).toString() : form.countedQuantity;
                  })()}
                  InputProps={{ readOnly: true }}
                  helperText="Quantity is derived from cartons × units/carton"
                />
              </>
            ) : (
              <TextField
                label="Quantity"
                type="number"
                fullWidth
                value={(() => {
                  const upc = form.unitsPerCarton !== '' ? Number(form.unitsPerCarton) : (getProductDefaultUnits(form.productId) || 1);
                  return form.cartons !== '' ? (Number(form.cartons) * upc).toString() : form.quantity;
                })()}
                InputProps={{ readOnly: true }}
                inputProps={{ min: 0 }}
                helperText={selectedInventory ? `Available: ${selectedInventory.available.toLocaleString()} | On hand: ${selectedInventory.onHand.toLocaleString()} | Committed: ${selectedInventory.committed.toLocaleString()} | Cartons: ${Number(selectedInventory.cartons || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Units/Carton: ${selectedInventory.unitsPerCarton})` : ' '}
              />
            )}

            <TextField
              label="Notes"
              fullWidth
              multiline
              minRows={2}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => mutation.mutate()}
            disabled={mutation.isLoading || !isActionValid}
          >
            {mutation.isLoading ? 'Saving...' : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={stocktakeOpen} onClose={() => setStocktakeOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Stocktake</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              pt: 2,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2,
            }}
          >
            <Grid container spacing={2} sx={{ gridColumn: '1 / -1' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, gridColumn: '1 / -1', width: '100%' }}>
                <Autocomplete
                  fullWidth
                  size="small"
                  options={warehouseOptions}
                  getOptionLabel={(w) => w?.name || ''}
                  value={warehouseOptions.find((w) => String(w.id) === String(stocktakeForm.warehouseId)) || null}
                  onChange={(_, val) => setStocktakeForm((prev) => ({ ...prev, warehouseId: val?.id || '' }))}
                  renderInput={(params) => <TextField {...params} label="Warehouse" />}
                />
                <Autocomplete
                  fullWidth
                  size="small"
                  options={productOptions}
                  getOptionLabel={(p) => p ? `${p.sku} — ${p.name}` : ''}
                  value={productOptions.find((p) => String(p.id) === String(stocktakeForm.productId)) || null}
                  onChange={(_, val) => setStocktakeForm((prev) => ({ ...prev, productId: val?.id || '' }))}
                  renderInput={(params) => <TextField {...params} label="Product" />}
                />
                <Autocomplete
                  fullWidth
                  size="small"
                  options={[{ id: '', code: '(none)', name: '' }, ...stocktakeLocationOptions]}
                  getOptionLabel={(loc) => loc?.code ? `${loc.code}${loc.name ? ` — ${loc.name}` : ''}` : loc?.name || ''}
                  value={[{ id: '', code: '(none)', name: '' }, ...stocktakeLocationOptions].find((l) => String(l.id) === String(stocktakeForm.locationId)) || null}
                  onChange={(_, val) => setStocktakeForm((prev) => ({ ...prev, locationId: val?.id || '' }))}
                  renderInput={(params) => <TextField {...params} label="Location" />}
                />
              </Box>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Counted Quantity"
                  type="number"
                  fullWidth
                  value={stocktakeForm.countedCartons}
                  onChange={(e) => setStocktakeForm((prev) => ({ ...prev, countedCartons: e.target.value }))}
                  onBlur={(e) => {
                    const v = e.target.value === '' ? '' : Number(e.target.value).toFixed(2);
                    setStocktakeForm((prev) => ({ ...prev, countedCartons: v }));
                  }}
                  helperText="Enter cartons — quantity will be derived"
                />
                <TextField
                  label="Counted Quantity"
                  type="number"
                  fullWidth
                  value={(() => {
                    const upc = 1; // stocktake lines currently don't supply unitsPerCarton; fallback to 1
                    return stocktakeForm.countedCartons !== '' ? (Number(stocktakeForm.countedCartons) * upc).toString() : stocktakeForm.countedQuantity;
                  })()}
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Box sx={{ gridColumn: '1 / -1', width: '100%' }}>
                <TextField
                  label="Line Notes"
                  fullWidth
                  multiline
                  minRows={3}
                  value={stocktakeForm.notes}
                  onChange={(e) => setStocktakeForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </Box>
              <Box sx={{ gridColumn: '1 / -1', width: '100%' }}>
                <TextField
                  label="Stocktake Notes (session)"
                  fullWidth
                  multiline
                  minRows={3}
                  value={stocktakeNotes}
                  onChange={(e) => setStocktakeNotes(e.target.value)}
                />
              </Box>
              <Grid item xs={12}>
                <Button variant="contained" onClick={addStocktakeLine} startIcon={<Add />}>Add line</Button>
              </Grid>
            </Grid>

            {stocktakeLines.length > 0 && (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Warehouse</TableCell>
                    <TableCell>Product</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell align="right">Counted</TableCell>
                    <TableCell align="center">Remove</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stocktakeLines.map((line) => {
                    const product = productOptions.find((p) => Number(p.id) === Number(line.productId));
                    const warehouse = warehouseOptions.find((w) => Number(w.id) === Number(line.warehouseId));
                    const loc = stocktakeLocationOptions.find((l) => Number(l.id) === Number(line.locationId));
                    return (
                      <TableRow key={line.id}>
                        <TableCell>{warehouse?.name || line.warehouseId}</TableCell>
                        <TableCell>{product ? `${product.sku} — ${product.name}` : line.productId}</TableCell>
                        <TableCell>{loc ? `${loc.code}` : '—'}</TableCell>
                        <TableCell align="right">{line.countedQuantity}</TableCell>
                        <TableCell align="center">
                          <Button size="small" color="error" onClick={() => removeStocktakeLine(line.id)}>Remove</Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStocktakeOpen(false)}>Close</Button>
          <Button variant="contained" onClick={submitStocktake} disabled={!stocktakeLines.length}>Submit Stocktake</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={historyOpen} onClose={() => { setHistoryOpen(false); setHistoryProduct({ productId: null, warehouseId: null }); }} maxWidth="md" fullWidth>
        <DialogTitle>Product History</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 1 }}>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Type</InputLabel>
              <Select label="Type" value={historyFilterType} onChange={(e) => { setHistoryFilterType(e.target.value); setHistoryPage(0); }}>
                <MenuItem value="">All</MenuItem>
                <MenuItem value="receive">Receive</MenuItem>
                <MenuItem value="issue">Issue</MenuItem>
                <MenuItem value="transfer">Transfer</MenuItem>
                <MenuItem value="stock_adjustment">Adjust</MenuItem>
                <MenuItem value="stocktake">Stocktake</MenuItem>
                <MenuItem value="reserve">Reserve</MenuItem>
                <MenuItem value="release">Release</MenuItem>
              </Select>
            </FormControl>
            <TextField label="From" type="date" size="small" InputLabelProps={{ shrink: true }} value={historyFrom} onChange={(e) => { setHistoryFrom(e.target.value); setHistoryPage(0); }} />
            <TextField label="To" type="date" size="small" InputLabelProps={{ shrink: true }} value={historyTo} onChange={(e) => { setHistoryTo(e.target.value); setHistoryPage(0); }} />
            {historyLoading && <LinearProgress sx={{ width: '100%' }} />}
          </Box>
          <Box sx={{ mt: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Type</TableCell>
                  <TableCell>Qty Change</TableCell>
                  <TableCell>On Hand After</TableCell>
                  <TableCell>Committed After</TableCell>
                  <TableCell>Warehouse</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Lot</TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>When</TableCell>
                  <TableCell>Notes</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(() => {
                  // client-side filtering
                  const filtered = historyData.filter((h) => {
                    if (historyFilterType && ((h.transaction_type || h.type || '').toLowerCase() !== historyFilterType.toLowerCase())) return false;
                    if (historyFrom) {
                      const d = new Date(h.created_at || h.when);
                      const fromD = new Date(historyFrom + 'T00:00:00');
                      if (isNaN(d.getTime()) || d < fromD) return false;
                    }
                    if (historyTo) {
                      const d = new Date(h.created_at || h.when);
                      const toD = new Date(historyTo + 'T23:59:59');
                      if (isNaN(d.getTime()) || d > toD) return false;
                    }
                    return true;
                  });
                  const start = historyPage * historyRowsPerPage;
                  const end = start + historyRowsPerPage;
                  const pageSlice = filtered.slice(start, end);
                  return pageSlice.map((h) => (
                    <TableRow key={`${h.id}-${h.created_at}`}>
                    <TableCell>{h.transaction_type || h.type || '—'}</TableCell>
                    <TableCell>{h.qty_change ?? h.qtyChange ?? h.change ?? '—'}</TableCell>
                    <TableCell>{h.qty_after ?? h.qtyAfter ?? h.on_hand_after ?? '—'}</TableCell>
                    <TableCell>{h.qty_committed_after ?? h.qtyCommittedAfter ?? h.committed_after ?? '—'}</TableCell>
                    <TableCell>{h.warehouse_name || h.warehouse_code || '—'}</TableCell>
                    <TableCell>{h.location_code || h.location || '—'}</TableCell>
                    <TableCell>{h.lot_number || h.lotNumber || '—'}</TableCell>
                    <TableCell>{h.performed_by || h.user_name || h.user || '—'}</TableCell>
                    <TableCell>{h.created_at ? new Date(h.created_at).toLocaleString() : (h.when ? new Date(h.when).toLocaleString() : '—')}</TableCell>
                    <TableCell>{h.notes || h.description || '—'}</TableCell>
                    </TableRow>
                  ));
                })()}
                {!historyData.length && (
                  <TableRow>
                    <TableCell colSpan={10} align="center">No history for this product.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={historyData.filter((h) => {
                if (historyFilterType && ((h.transaction_type || h.type || '').toLowerCase() !== historyFilterType.toLowerCase())) return false;
                if (historyFrom) {
                  const d = new Date(h.created_at || h.when);
                  const fromD = new Date(historyFrom + 'T00:00:00');
                  if (isNaN(d.getTime()) || d < fromD) return false;
                }
                if (historyTo) {
                  const d = new Date(h.created_at || h.when);
                  const toD = new Date(historyTo + 'T23:59:59');
                  if (isNaN(d.getTime()) || d > toD) return false;
                }
                return true;
              }).length}
              page={historyPage}
              rowsPerPage={historyRowsPerPage}
              onPageChange={(_e, p) => setHistoryPage(p)}
              onRowsPerPageChange={(e) => { setHistoryRowsPerPage(parseInt(e.target.value, 10)); setHistoryPage(0); }}
              rowsPerPageOptions={[5,10,25]}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setHistoryOpen(false); setHistoryProduct({ productId: null, warehouseId: null }); }}>Close</Button>
          <Button variant="outlined" startIcon={<Print />} onClick={() => {
            // prepare printable document
            const rows = historyData.slice();
            const filtered = rows.filter((h) => {
              if (historyFilterType && ((h.transaction_type || h.type || '').toLowerCase() !== historyFilterType.toLowerCase())) return false;
              if (historyFrom) {
                const d = new Date(h.created_at || h.when);
                const fromD = new Date(historyFrom + 'T00:00:00');
                if (isNaN(d.getTime()) || d < fromD) return false;
              }
              if (historyTo) {
                const d = new Date(h.created_at || h.when);
                const toD = new Date(historyTo + 'T23:59:59');
                if (isNaN(d.getTime()) || d > toD) return false;
              }
              return true;
            });
            const rowsHtml = filtered.map((h) => `
              <tr>
                <td>${h.transaction_type || h.type || ''}</td>
                <td style="text-align:right">${h.qty_change ?? h.qtyChange ?? h.change ?? ''}</td>
                <td style="text-align:right">${h.qty_after ?? h.qtyAfter ?? h.on_hand_after ?? ''}</td>
                <td style="text-align:right">${h.qty_committed_after ?? h.qtyCommittedAfter ?? h.committed_after ?? ''}</td>
                <td>${h.warehouse_name || h.warehouse_code || ''}</td>
                <td>${h.location_code || h.location || ''}</td>
                <td>${h.lot_number || h.lotNumber || ''}</td>
                <td>${h.performed_by || h.user_name || h.user || ''}</td>
                <td>${h.created_at ? new Date(h.created_at).toLocaleString() : (h.when ? new Date(h.when).toLocaleString() : '')}</td>
                <td>${(h.notes || h.description || '').replace(/</g, '&lt;')}</td>
              </tr>`).join('');

            const title = `Product History ${historyProduct.productId || ''}`;
            const doc = `<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>@page{margin:20mm}body{font-family:Arial,Helvetica,sans-serif;color:#111}table{width:100%;border-collapse:collapse}table th,table td{border:1px solid #ccc;padding:6px;font-size:12px}thead{display:table-header-group}tr{page-break-inside:avoid}</style></head><body><h3>${title}</h3><table><thead><tr><th>Type</th><th>Qty Change</th><th>On Hand</th><th>Committed</th><th>Warehouse</th><th>Location</th><th>Lot</th><th>User</th><th>When</th><th>Notes</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
            const win = window.open('', '_blank');
            if (!win) return;
            win.document.open(); win.document.write(doc); win.document.close(); win.focus(); setTimeout(() => win.print(), 300);
          }}>Print / PDF</Button>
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

export default Inventory;