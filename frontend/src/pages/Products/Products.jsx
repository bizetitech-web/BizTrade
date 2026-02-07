import React, { useState } from 'react';
import { Add, Edit, Delete, Search, Inventory, Category, MoreVert, CloudUpload, CloudDownload, FileDownload } from '@mui/icons-material';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  TextField,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Switch,
  Autocomplete,
  Alert,
  Menu,
} from '@mui/material';
import Snackbar from '@mui/material/Snackbar';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import ProductDetailsDialog from './ProductDetailsDialog';

function Products() {
  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    hasCategory: false,
    hasHscode: false,
    includeDescendants: true,
    status: 'all',
    showDeleted: false,
    page: 0,
    pageSize: 10,
  });
  const [categorySearch, setCategorySearch] = useState('');
  const [pendingActiveId, setPendingActiveId] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [openView, setOpenView] = useState(false);
  const [viewId, setViewId] = useState(null);
  const [viewInitialEdit, setViewInitialEdit] = useState(false);
  const [selection, setSelection] = useState([]);
  
  const queryClient = useQueryClient();
  const productsImportRef = React.useRef(null);
  // CSV helpers: escape and parse (handles quoted fields)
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

  const exportProductsExcel = async () => {
    // Fetch all pages of filtered products (server limits `limit` to 100)
    const pageSize = 100;
    const all = [];
    let page = 1;
    let totalPages = 1;
    try {
      do {
        const params = new URLSearchParams();
        if (filters.search) params.append('search', filters.search);
        if (filters.categoryId) params.append('categoryId', filters.categoryId);
        if (filters.categoryId && filters.includeDescendants) params.append('includeDescendants', 'true');
        if (filters.hasCategory) params.append('hasCategory', 'true');
        if (filters.hasHscode) params.append('hasHscode', 'true');
        if (!filters.showDeleted) {
          if (filters.status === 'active') params.append('isActive', 'true');
          if (filters.status === 'inactive') params.append('isActive', 'false');
        }
        if (filters.showDeleted) params.append('deleted', 'true');
        params.append('page', page);
        params.append('limit', pageSize);
        const resp = await axios.get(`/api/products?${params}`);
        const pageRows = resp.data?.products || [];
        const pagination = resp.data?.pagination || {};
        totalPages = pagination.pages || (pageRows.length ? 1 : 0);
        all.push(...pageRows);
        page++;
      } while (page <= totalPages);
    } catch (err) {
      setToast({ open: true, message: 'Failed to fetch products for export', severity: 'error' });
      return;
    }
    const list = all;
    if (!list.length) return setToast({ open: true, message: 'No products to export', severity: 'info' });
    const headers = ['sku','name','description','unit_price','default_units_per_carton','category_id','is_active','hs_code'];
    try {
      const XLSX = await import('xlsx');
      const rows = list.map(p => headers.reduce((o,h)=>{ o[h]= p[h] ?? (h==='is_active' ? (p.is_active !== false) : ''); return o; }, {}));
      const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Products');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'products.xlsx'; link.click(); URL.revokeObjectURL(url);
    } catch (err) {
      // fallback to CSV
      const csv = buildCsv(headers, list.map((p) => headers.reduce((o,h)=>{ o[h]= p[h] ?? (h==='is_active' ? (p.is_active !== false) : ''); return o; }, {})));
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'products.csv'; link.click(); URL.revokeObjectURL(url);
    }
  };

  const downloadProductsTemplate = async () => {
    const headers = ['sku','name','description','unit_price','default_units_per_carton','category_id','is_active','hs_code'];
    const rows = [{ sku: '', name: 'Example Product', description: 'Short description', unit_price: '12.50', default_units_per_carton: '24', category_id: '', is_active: 'true', hs_code: 'HS1234' }];
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Template');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'products_template.xlsx'; link.click(); URL.revokeObjectURL(url);
    } catch (err) {
      const csv = buildCsv(headers, rows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'products_template.csv'; link.click(); URL.revokeObjectURL(url);
    }
  };

  const handleProductsImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
              sku: row.sku || undefined,
              name: row.name || undefined,
              description: row.description || undefined,
              // map to backend camelCase field names and provide sensible defaults
              primaryUomId: 1,
              unitPrice: row.unit_price ? Number(row.unit_price) : undefined,
              defaultUnitsPerCarton: row.default_units_per_carton ? Number(row.default_units_per_carton) : undefined,
              categoryId: row.category_id ? Number(row.category_id) : undefined,
              isActive: row.is_active !== undefined && row.is_active !== '' ? (String(row.is_active).toLowerCase() === 'true') : true,
              hscode: row.hs_code || row.hsCode || undefined,
            };
            await axios.post('/api/products', body);
            results.push(row);
          }
          setToast({ open: true, message: `Imported ${results.length} products`, severity: 'success' });
          queryClient.invalidateQueries(['products']);
          queryClient.invalidateQueries(['productsSummary']);
          return;
        } catch (ex) {
          // fallthrough to CSV parse
        }
      }
      // CSV fallback
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) throw new Error('Empty file');
      const headers = rows[0].map(h => h.trim());
      const results = [];
      for (let i=1;i<rows.length;i++){
        const cols = rows[i];
        if (!cols.length || cols.every(c=>c.trim()==='')) continue;
        const row = Object.fromEntries(headers.map((h,idx)=>[h, (cols[idx] ?? '').trim()]));
        const body = {
          sku: row.sku || undefined,
          name: row.name || undefined,
          description: row.description || undefined,
          primaryUomId: 1,
          unitPrice: row.unit_price ? Number(row.unit_price) : undefined,
          defaultUnitsPerCarton: row.default_units_per_carton ? Number(row.default_units_per_carton) : undefined,
          categoryId: row.category_id ? Number(row.category_id) : undefined,
          isActive: row.is_active !== undefined && row.is_active !== '' ? (String(row.is_active).toLowerCase() === 'true') : true,
          hscode: row.hs_code || row.hscode || undefined,
        };
        await axios.post('/api/products', body);
        results.push(row);
      }
      setToast({ open: true, message: `Imported ${results.length} products`, severity: 'success' });
      queryClient.invalidateQueries(['products']);
      queryClient.invalidateQueries(['productsSummary']);
    } catch (err) {
      const serverMsg = err?.response?.data?.error || (err?.response?.data ? JSON.stringify(err.response.data) : null);
      setToast({ open: true, message: serverMsg || err?.message || 'Import failed', severity: 'error' });
    } finally {
      if (productsImportRef.current) productsImportRef.current.value = '';
    }
  };

  // Fetch products
  const { data, isLoading } = useQuery({
    queryKey: ['products', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.categoryId) params.append('categoryId', filters.categoryId);
      if (filters.categoryId && filters.includeDescendants) params.append('includeDescendants', 'true');
      if (filters.hasCategory) params.append('hasCategory', 'true');
      if (filters.hasHscode) params.append('hasHscode', 'true');
      if (!filters.showDeleted) {
        if (filters.status === 'active') params.append('isActive', 'true');
        if (filters.status === 'inactive') params.append('isActive', 'false');
      }
      if (filters.showDeleted) params.append('deleted', 'true');
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/products?${params}`);
      return response.data;
    },
    keepPreviousData: true,
    onError: (err) => {
      setToast({ open: true, message: err?.response?.data?.error || 'Failed to fetch products', severity: 'error' });
    },
  });

  const { data: summary } = useQuery({
    queryKey: ['productsSummary', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.categoryId) params.append('categoryId', filters.categoryId);
      if (filters.categoryId && filters.includeDescendants) params.append('includeDescendants', 'true');
      if (filters.hasCategory) params.append('hasCategory', 'true');
      if (filters.hasHscode) params.append('hasHscode', 'true');
      if (!filters.showDeleted) {
        if (filters.status === 'active') params.append('isActive', 'true');
        if (filters.status === 'inactive') params.append('isActive', 'false');
      }
      if (filters.showDeleted) params.append('deleted', 'true');
      const r = await axios.get(`/api/products/summary?${params}`);
      return r.data;
    },
    staleTime: 30000,
  });
  const { data: filterCategories = [], isFetching: filterCategoriesLoading } = useQuery({
    queryKey: ['productFilterCategories', categorySearch],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: 100, page: 1 });
      if (categorySearch) params.append('search', categorySearch);
      const r = await axios.get(`/api/categories?${params}`);
      return r.data?.categories || r.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const columns = [
    { field: 'actions', headerName: 'Actions', width: 110, sortable: false, renderCell: (p) => {
      const ActionMenu = () => {
        const [anchor, setAnchor] = React.useState(null);
        const open = Boolean(anchor);
        const handleOpen = (ev) => setAnchor(ev.currentTarget);
        const handleClose = () => setAnchor(null);
        return (
          <>
            <IconButton size="small" onClick={handleOpen}><MoreVert fontSize="small" /></IconButton>
            <Menu anchorEl={anchor} open={open} onClose={handleClose}>
                <MenuItem onClick={() => { handleClose(); setViewInitialEdit(false); setViewId(p.row.id); setOpenView(true); }}>{'View'}</MenuItem>
                <MenuItem onClick={() => { handleClose(); setViewInitialEdit(true); setViewId(p.row.id); setOpenView(true); }}>{'Edit Units/Carton'}</MenuItem>
              <MenuItem onClick={() => { handleClose(); handleEdit(p.row); }}>{'Edit'}</MenuItem>
            </Menu>
          </>
        );
      };
      return <ActionMenu />;
    }},
    {
      field: 'sku',
      headerName: 'SKU',
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'Product Name',
      flex: 1,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium">
            {params.value}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            {params.row.description ? `${params.row.description.substring(0, 50)}${params.row.description.length > 50 ? '…' : ''}` : ''}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'unit_price',
      headerName: 'Unit Price',
      width: 130,
      renderCell: (params) => (
        <Typography variant="body2">{params.value != null ? `$${Number(params.value).toFixed(2)}` : '—'}</Typography>
      )
    },
    {
      field: 'default_units_per_carton',
      headerName: 'Units / Carton',
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2">{params.value != null ? Number(params.value).toLocaleString() : '—'}</Typography>
      )
    },
    {
      field: 'category_name',
      headerName: 'Category',
      width: 200,
      valueGetter: (params) => (
        params?.row?.category_name ||
        params?.row?.categoryName ||
        params?.row?.category ||
        params?.row?.category_id ||
        params?.row?.categoryId ||
        '—'
      ),
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" color="textPrimary">
            {params?.row?.category_name || params?.row?.categoryName || params?.row?.category || '—'}
          </Typography>
          {(params?.row?.category_id || params?.row?.categoryId) && (
            <Typography variant="caption" color="textSecondary">
              ID: {params?.row?.category_id || params?.row?.categoryId}
            </Typography>
          )}
        </Box>
      ),
    },
    {
      field: 'is_active',
      headerName: 'Active',
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <Switch
          size="small"
          color="success"
          checked={params.row?.is_active !== false}
          onChange={() => handleToggleActive(params.row)}
          disabled={pendingActiveId === params.row?.id || toggleActiveMutation.isPending}
        />
      ),
    },
  ];

  const handleEdit = (product) => {
    setSelectedProduct(product);
    setOpenDialog(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      axios.delete(`/api/products/${id}`).then(() => {
        queryClient.invalidateQueries(['products']);
        queryClient.invalidateQueries(['productsSummary']);
        setToast({ open: true, message: 'Deleted product', severity: 'success' });
      });
    }
  };

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, next }) => {
      setPendingActiveId(id);
      await axios.put(`/api/products/${id}`, { isActive: next });
      return { id, next };
    },
    onMutate: async ({ id, next }) => {
      await queryClient.cancelQueries({ queryKey: ['products'] });
      const previous = queryClient.getQueriesData({ queryKey: ['products'] });
      previous.forEach(([key, data]) => {
        if (!data?.products) return;
        queryClient.setQueryData(key, {
          ...data,
          products: data.products.map((p) => p.id === id ? { ...p, is_active: next, isActive: next } : p),
        });
      });
      return { previous };
    },
    onError: (error, variables, context) => {
      context?.previous?.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
      setToast({ open: true, message: 'Failed to update active status', severity: 'error' });
    },
    onSettled: () => {
      setPendingActiveId(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['productsSummary'] });
      setToast({ open: true, message: 'Status updated', severity: 'success' });
    },
  });

  const handleToggleActive = (row) => {
    const next = !(row?.is_active !== false);
    toggleActiveMutation.mutate({ id: row.id, next });
  };

  const bulkToggleActive = (next) => {
    if (!selection.length) return;
    selection.forEach((id) => {
      toggleActiveMutation.mutate({ id, next });
    });
  };

  const toggleFilter = (key) => {
    setFilters(prev => ({ ...prev, [key]: !prev[key], page: 0 }));
  };

  const clearFilters = () => {
    setFilters(prev => ({ ...prev, search: '', categoryId: '', hasCategory: false, hasHscode: false, includeDescendants: true, status: 'all', showDeleted: false, page: 0 }));
  };

  const activeFilterLabels = React.useMemo(() => {
    const labels = [];
    if (filters.search) labels.push(`Search: "${filters.search}"`);
    if (filters.categoryId) {
      const name = (filterCategories || []).find((c) => String(c.id) === String(filters.categoryId))?.name;
      labels.push(`Category: ${name || filters.categoryId}`);
      if (filters.includeDescendants) labels.push('Include subcategories');
    }
    if (filters.hasCategory) labels.push('Categorized');
    if (filters.hasHscode) labels.push('Has HS Code');
    if (filters.status === 'active') labels.push('Active only');
    if (filters.status === 'inactive') labels.push('Inactive only');
    if (filters.showDeleted) labels.push('Deleted only');
    return labels;
  }, [filters.search, filters.categoryId, filters.hasCategory, filters.hasHscode, filters.includeDescendants, filterCategories]);

  const hasActiveFilters = activeFilterLabels.length > 0;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Product Catalog
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage your product inventory and categories
        </Typography>
      </Box>

      {/* Quick Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
          <Card onClick={clearFilters} sx={{ cursor: 'pointer', border: (!filters.hasCategory && !filters.hasHscode && !filters.categoryId && !filters.search) ? '2px solid' : '1px solid', borderColor: (!filters.hasCategory && !filters.hasHscode && !filters.categoryId && !filters.search) ? 'primary.main' : 'divider', transition: 'border-color 0.2s, box-shadow 0.2s', boxShadow: (!filters.hasCategory && !filters.hasHscode && !filters.categoryId && !filters.search) ? 4 : 1 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1 }}>
                  <Inventory color="primary" />
                </Box>
                <Box>
                  <Typography variant="h6">{summary?.total ?? 0}</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Total Products
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
          <Card onClick={() => toggleFilter('hasCategory')} sx={{ cursor: 'pointer', border: filters.hasCategory ? '2px solid' : '1px solid', borderColor: filters.hasCategory ? 'success.main' : 'divider', transition: 'border-color 0.2s, box-shadow 0.2s', boxShadow: filters.hasCategory ? 4 : 1 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1 }}>
                    <Category color="success" />
                  </Box>
                  <Box>
                    <Typography variant="h6">{summary?.categorized ?? 0}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      Categorized
                    </Typography>
                  </Box>
                </Box>
                {filters.hasCategory && <Chip label="Filter" color="success" size="small" />}
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
          <Card onClick={() => toggleFilter('hasHscode')} sx={{ cursor: 'pointer', border: filters.hasHscode ? '2px solid' : '1px solid', borderColor: filters.hasHscode ? 'warning.main' : 'divider', transition: 'border-color 0.2s, box-shadow 0.2s', boxShadow: filters.hasHscode ? 4 : 1 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1 }}>
                    <Category color="warning" />
                  </Box>
                  <Box>
                    <Typography variant="h6">{summary?.with_hscode ?? 0}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      With HS Code
                    </Typography>
                  </Box>
                </Box>
                {filters.hasHscode && <Chip label="Filter" color="warning" size="small" />}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search products..."
            value={filters.search}
            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))}
            sx={{ width: { xs: '100%', sm: 240, md: 300 } }}
            InputProps={{
              startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
          <Autocomplete
            size="small"
            sx={{ minWidth: 220, maxWidth: 320, flexGrow: 1, width: { xs: '100%', sm: 240, md: 280 } }}
            options={filterCategories || []}
            getOptionLabel={(option) => option?.name || ''}
            value={(filterCategories || []).find((c) => String(c.id) === String(filters.categoryId)) || null}
            onChange={(event, value) => {
              setFilters(prev => ({ ...prev, categoryId: value?.id || '', page: 0 }));
            }}
            onInputChange={(event, value, reason) => {
              if (reason === 'input') setCategorySearch(value);
            }}
            isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
            loading={filterCategoriesLoading}
            renderInput={(params) => <TextField {...params} label="Filter by category" placeholder="All categories" />}
          />
          <FormControlLabel
            control={<Switch checked={filters.includeDescendants} onChange={(e) => setFilters(prev => ({ ...prev, includeDescendants: e.target.checked, page: 0 }))} disabled={!filters.categoryId} size="small" />}
            label="Include subcategories"
          />
          <Chip
            label="Categorized"
            color={filters.hasCategory ? 'success' : 'default'}
            variant={filters.hasCategory ? 'filled' : 'outlined'}
            onClick={() => toggleFilter('hasCategory')}
            sx={{ cursor: 'pointer' }}
          />
          <Chip
            label="Has HS Code"
            color={filters.hasHscode ? 'warning' : 'default'}
            variant={filters.hasHscode ? 'filled' : 'outlined'}
            onClick={() => toggleFilter('hasHscode')}
            sx={{ cursor: 'pointer' }}
          />
          <Chip
            label="Active"
            color={filters.status === 'active' ? 'success' : 'default'}
            variant={filters.status === 'active' ? 'filled' : 'outlined'}
            onClick={() => setFilters(prev => ({ ...prev, status: prev.status === 'active' ? 'all' : 'active', page: 0 }))}
            sx={{ cursor: 'pointer' }}
          />
          <Chip
            label="Inactive"
            color={filters.status === 'inactive' ? 'error' : 'default'}
            variant={filters.status === 'inactive' ? 'filled' : 'outlined'}
            onClick={() => setFilters(prev => ({ ...prev, status: prev.status === 'inactive' ? 'all' : 'inactive', page: 0 }))}
            sx={{ cursor: 'pointer' }}
          />
          <Chip
            label="Deleted"
            color={filters.showDeleted ? 'default' : 'default'}
            variant={filters.showDeleted ? 'filled' : 'outlined'}
            onClick={() => setFilters(prev => {
              const next = !prev.showDeleted;
              return {
                ...prev,
                showDeleted: next,
                status: next ? 'all' : prev.status,
                page: 0,
              };
            })}
            sx={{ cursor: 'pointer' }}
          />
          <Button variant="text" onClick={clearFilters} sx={{ ml: 'auto' }}>Clear filters</Button>
          <Button variant="contained" startIcon={<CloudDownload />} onClick={exportProductsExcel}>Export</Button>
          <input type="file" ref={productsImportRef} accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleProductsImportFile} />
          <Button variant="outlined" startIcon={<CloudUpload />} onClick={() => productsImportRef.current?.click()}>Import</Button>
          <Button variant="outlined" startIcon={<FileDownload />} onClick={downloadProductsTemplate}>Template</Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setOpenDialog(true)}
          >
            Add Product
          </Button>
        </Box>
      </Paper>

      {/* Data Grid */}
      {hasActiveFilters && (
        <Box sx={{ mb: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <Chip label={`Filters: ${activeFilterLabels.length}`} color="primary" size="small" />
          {activeFilterLabels.map((label) => (
            <Chip key={label} label={label} size="small" variant="outlined" />
          ))}
          <Button size="small" onClick={clearFilters}>Clear</Button>
        </Box>
      )}

      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={data?.products || []}
          columns={columns}
          loading={isLoading}
          slots={{
            noRowsOverlay: () => (
              <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                <Typography variant="body2">No products found. Adjust filters or clear them.</Typography>
              </Box>
            ),
            noResultsOverlay: () => (
              <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                <Typography variant="body2">No products match your filters.</Typography>
              </Box>
            ),
          }}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: filters.pageSize }}
          onPaginationModelChange={(model) => {
            setFilters(prev => ({ ...prev, page: model.page, pageSize: model.pageSize }));
          }}
          rowCount={data?.pagination?.total || 0}
          pageSizeOptions={[10, 25, 50]}
          checkboxSelection
          disableRowSelectionOnClick
          onRowSelectionModelChange={(m) => setSelection(m)}
        />
      </Paper>

      

      {/* Bulk actions */}
      {selection.length > 0 && (
        <Paper sx={{ p: 2, mt: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
          <Typography variant="body2">Selected: {selection.length}</Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => bulkToggleActive(true)}
            disabled={toggleActiveMutation.isPending}
          >
            Activate
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="warning"
            onClick={() => bulkToggleActive(false)}
            disabled={toggleActiveMutation.isPending}
          >
            Deactivate
          </Button>
        </Paper>
      )}

      {/* Product Dialog */}
      <ProductDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedProduct(null);
        }}
        product={selectedProduct}
        onSaved={() => {
          queryClient.invalidateQueries(['products']);
          queryClient.invalidateQueries(['productsSummary']);
          setToast({ open: true, message: 'Saved product', severity: 'success' });
        }}
      />
      <ProductDetailsDialog open={openView} onClose={() => { setOpenView(false); setViewId(null); setViewInitialEdit(false); }} productId={viewId} initialEdit={viewInitialEdit} />
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setToast(prev => ({ ...prev, open: false }))} severity={toast.severity} sx={{ width: '100%' }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

// Product Dialog Component
function ProductDialog({ open, onClose, product, onSaved }) {
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    description: '',
    categoryId: '',
    primaryUomId: 1,
    weightUomId: '',
    volumeUomId: '',
    weightPerUnit: 0,
    volumePerUnit: 0,
    hscode: '',
    countryOfOriginId: '',
    shelfLifeDays: '',
    isActive: true,
    isDeleted: false,
    defaultUnitsPerCarton: 1,
    unitPrice: 0,
    priceChangeReason: '',
  });
  const [showDeleteWarning, setShowDeleteWarning] = useState(false);
  const [errors, setErrors] = useState({});
  const [skuAuto, setSkuAuto] = useState(true);
  const [priceChanged, setPriceChanged] = useState(false);

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({ queryKey: ['productCategories'], queryFn: async () => { const r = await axios.get('/api/categories?limit=100&page=1'); return r.data?.categories || r.data || []; }, staleTime: 5*60*1000 });
  const { data: uoms = [], isLoading: uomsLoading } = useQuery({ queryKey: ['uoms'], queryFn: async () => { const r = await axios.get('/api/units'); return r.data || []; }, staleTime: 5*60*1000 });
  const { data: countries = [], isLoading: countriesLoading } = useQuery({ queryKey: ['countries'], queryFn: async () => { const r = await axios.get('/api/countries'); return r.data || []; }, staleTime: 5*60*1000 });

  const [openCategoryDialog, setOpenCategoryDialog] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', description: '', parentId: '', isActive: true, sortOrder: 0 });
  const queryClient = useQueryClient();

  const handleCreateCategory = async () => {
    try {
      const payload = {
        name: newCategory.name,
        description: newCategory.description || undefined,
        parentId: newCategory.parentId ? Number(newCategory.parentId) : undefined,
        isActive: Boolean(newCategory.isActive),
        sortOrder: Number(newCategory.sortOrder) || 0,
      };
      const res = await axios.post('/api/categories', payload);
      queryClient.invalidateQueries(['productCategories']);
      // if API returns created category id, select it for the product
      const created = res?.data || res?.data?.category || null;
      if (created && created.id) setFormData(prev => ({ ...prev, categoryId: created.id }));
      setNewCategory({ name: '', description: '', parentId: '', isActive: true, sortOrder: 0 });
      setOpenCategoryDialog(false);
    } catch (err) {
      console.error('Create category error:', err);
    }
  };

  React.useEffect(() => {
    if (product) {
      setFormData({
        sku: product.sku,
        name: product.name,
        description: product.description || '',
        categoryId: product.category_id || '',
        primaryUomId: product.primary_uom_id || (uoms[0]?.id || 1),
        weightUomId: product.weight_uom_id || '',
        volumeUomId: product.volume_uom_id || '',
        weightPerUnit: product.weight_per_unit || 0,
        volumePerUnit: product.volume_per_unit || 0,
        hscode: product.hscode || '',
        defaultUnitsPerCarton: product.default_units_per_carton || 1,
        unitPrice: product.unit_price || 0,
        priceChangeReason: '',
        countryOfOriginId: product.country_of_origin_id || '',
        shelfLifeDays: product.shelf_life_days ?? '',
        isActive: product.is_active !== false,
        isDeleted: product.is_deleted === true,
      });
      setShowDeleteWarning(product.is_deleted === true);
      setPriceChanged(false);
      // enable auto only if SKU is empty or matches the generated pattern for current name/category
      const gen = generateSKU(product.name || '', product.category_id || product.categoryId || '');
      setSkuAuto(!product.sku || product.sku === gen);
    } else {
      setFormData({
        sku: '',
        name: '',
        description: '',
        categoryId: '',
        primaryUomId: uoms[0]?.id || 1,
        weightUomId: '',
        volumeUomId: '',
        weightPerUnit: 0,
        volumePerUnit: 0,
        defaultUnitsPerCarton: 1,
        unitPrice: 0,
        priceChangeReason: '',
        hscode: '',
        countryOfOriginId: '',
        shelfLifeDays: '',
        isActive: true,
        isDeleted: false,
      });
      setShowDeleteWarning(false);
      setSkuAuto(true);
      setPriceChanged(false);
    }
  }, [product, open, uoms.length]);

  const generateSKU = (name, categoryId) => {
    // small local slugify implementation to normalize text
    const slugify = (txt) => {
      if (!txt) return '';
      return txt
        .toString()
        .normalize('NFKD')
        .replace(/[^A-Za-z0-9\s-]/g, ' ')
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase();
    };

    if (!name) return '';
    const nameSlug = slugify(name);
    const nameParts = nameSlug.split('-').filter(Boolean);
    const nameAbbrev = (nameParts.length ? nameParts.map(p => p[0].toUpperCase()).slice(0,4).join('') : (name[0] || '').toUpperCase());

    const cat = categories?.find((c) => String(c.id) === String(categoryId ?? formData.categoryId));
    const catSlug = slugify(cat?.name || '');
    const catParts = catSlug.split('-').filter(Boolean);
    const catAbbrev = (catParts.length ? catParts.map(p => p[0].toUpperCase()).slice(0,3).join('') : 'CAT');

    const seq = Math.floor(1000 + Math.random() * 9000);
    return `${catAbbrev}-${nameAbbrev}-${seq}`;
  };

  // keep SKU updated when name or category changes (only for autos)
  React.useEffect(() => {
    if (!skuAuto) return;
    if (!formData.name) return;
    const gen = generateSKU(formData.name || '');
    setFormData((prev) => ({ ...prev, sku: gen }));
  }, [formData.name, formData.categoryId, skuAuto]);

  const handleSubmit = async () => {
    try {
      const nextErrors = {};
      if (!formData.sku?.trim()) nextErrors.sku = 'SKU is required';
      if (!formData.name?.trim()) nextErrors.name = 'Name is required';
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length) return;

      const payload = {
        sku: formData.sku,
        name: formData.name,
        description: formData.description || undefined,
        categoryId: formData.categoryId ? Number(formData.categoryId) : undefined,
        primaryUomId: Number(formData.primaryUomId) || 1,
        weightPerUnit: formData.weightPerUnit === '' ? undefined : Number(formData.weightPerUnit) || 0,
        volumePerUnit: formData.volumePerUnit === '' ? undefined : Number(formData.volumePerUnit) || 0,
        hscode: formData.hscode || undefined,
        countryOfOriginId: formData.countryOfOriginId ? Number(formData.countryOfOriginId) : undefined,
        defaultUnitsPerCarton: formData.defaultUnitsPerCarton === '' ? undefined : Number(formData.defaultUnitsPerCarton) || 1,
        unitPrice: formData.unitPrice === '' ? undefined : Number(formData.unitPrice),
        priceChangeReason: formData.priceChangeReason || undefined,
        isDeleted: product ? Boolean(formData.isDeleted) : undefined,
      };

      if (product) {
        const originalPrice = Number(product.unit_price ?? 0);
        const nextPrice = payload.unitPrice;
        const priceIsChanged = nextPrice !== undefined && Number(nextPrice.toFixed(2)) !== Number(originalPrice.toFixed(2));

        if (!priceIsChanged) {
          delete payload.unitPrice;
          delete payload.priceChangeReason;
        } else {
          if (!payload.priceChangeReason) {
            setErrors((prev) => ({ ...prev, priceChangeReason: 'Required when changing price' }));
            return;
          }
        }
      }

      if (product) {
        await axios.put(`/api/products/${product.id}`, payload);
      } else {
        await axios.post('/api/products', payload);
      }
      onSaved?.();
      onClose();
      setErrors({});
      setPriceChanged(false);
    } catch (error) {
      console.error('Save product error:', error);
      setErrors((prev) => ({ ...prev, form: error?.response?.data?.error || error?.message || 'Failed to save product' }));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {product ? 'Edit Product' : 'Add New Product'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Grid container spacing={2}>
            <Grid item size={{ xs: 12, sm: 8, md: 8 }}>
              <FormControl fullWidth>
                <InputLabel>Category</InputLabel>
                <Select value={formData.categoryId} label="Category" onChange={(e) => setFormData(prev => ({ ...prev, categoryId: e.target.value }))}>
                  <MenuItem value="">None</MenuItem>
                  {(categories || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item size={{ xs: 12, sm: 4, md: 4 }} sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'flex-start', sm: 'flex-end' } }}>
              <Button variant="outlined" onClick={() => setOpenCategoryDialog(true)}>Add Category</Button>
            </Grid>

            <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label="SKU"
                value={formData.sku}
                onChange={(e) => { setSkuAuto(false); setFormData(prev => ({ ...prev, sku: e.target.value })); }}
                required
                error={Boolean(errors.sku)}
                helperText={errors.sku}
              />
            </Grid>
            <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label="Product Name"
                value={formData.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setFormData(prev => ({ ...prev, name }));
                  if (skuAuto) {
                    const auto = generateSKU(name);
                    setFormData((prev) => ({ ...prev, sku: auto }));
                  }
                }}
                required
                error={Boolean(errors.name)}
                helperText={errors.name}
              />
            </Grid>
            <Grid item size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label="HS Code"
                value={formData.hscode}
                onChange={(e) => setFormData(prev => ({ ...prev, hscode: e.target.value }))}
              />
            </Grid>

            <Grid item size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                multiline
                rows={3}
              />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <FormControl fullWidth sx={{ width: '100%' }}>
                <InputLabel>Primary UOM</InputLabel>
                <Select value={formData.primaryUomId} label="Primary UOM" onChange={(e) => setFormData(prev => ({ ...prev, primaryUomId: e.target.value }))}>
                  {(uoms || []).map((u) => <MenuItem key={u.id} value={u.id}>{u.uom_name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <FormControl fullWidth sx={{ width: '100%' }}>
                <InputLabel>Weight UOM</InputLabel>
                <Select value={formData.weightUomId} label="Weight UOM" onChange={(e) => setFormData(prev => ({ ...prev, weightUomId: e.target.value }))}>
                  <MenuItem value="">None</MenuItem>
                  {(uoms || []).map((u) => <MenuItem key={u.id} value={u.id}>{u.uom_name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <FormControl fullWidth sx={{ width: '100%' }}>
                <InputLabel>Volume UOM</InputLabel>
                <Select value={formData.volumeUomId} label="Volume UOM" onChange={(e) => setFormData(prev => ({ ...prev, volumeUomId: e.target.value }))}>
                  <MenuItem value="">None</MenuItem>
                  {(uoms || []).map((u) => <MenuItem key={u.id} value={u.id}>{u.uom_name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <TextField fullWidth label="Weight per Unit" type="number" inputProps={{ step: '0.001' }} value={formData.weightPerUnit} onChange={(e) => setFormData(prev => ({ ...prev, weightPerUnit: e.target.value }))} />
            </Grid>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <TextField fullWidth label="Volume per Unit" type="number" inputProps={{ step: '0.001' }} value={formData.volumePerUnit} onChange={(e) => setFormData(prev => ({ ...prev, volumePerUnit: e.target.value }))} />
            </Grid>
            <Grid  size={{ xs:12, sm: 6, md: 4 }}>
              <TextField fullWidth label="Shelf Life (days)" type="number" value={formData.shelfLifeDays} onChange={(e) => setFormData(prev => ({ ...prev, shelfLifeDays: e.target.value }))} />
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid size={{ xs:12, sm:6, md:4 }}>
              <TextField fullWidth label="Default Units / Carton" type="number" inputProps={{ min: 1 }} value={formData.defaultUnitsPerCarton} onChange={(e) => setFormData(prev => ({ ...prev, defaultUnitsPerCarton: e.target.value }))} />
            </Grid>
            <Grid size={{ xs:12, sm:6, md:4 }}>
              <TextField
                fullWidth
                label="Unit Price"
                type="number"
                inputProps={{ step: '0.01', min: 0 }}
                value={formData.unitPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData(prev => ({ ...prev, unitPrice: val }));
                  if (product) {
                    const original = Number(product.unit_price ?? 0).toFixed(2);
                    const next = val === '' ? original : Number(val).toFixed(2);
                    setPriceChanged(next !== original);
                  }
                }}
              />
            </Grid>
            {product && (
              <Grid size={{ xs:12, sm:12, md:12 }}>
                <TextField
                  fullWidth
                  label="Price Change Reason"
                  value={formData.priceChangeReason}
                  onChange={(e) => setFormData(prev => ({ ...prev, priceChangeReason: e.target.value }))}
                  error={Boolean(errors.priceChangeReason)}
                  helperText={errors.priceChangeReason || (priceChanged ? 'Required when changing Unit Price' : 'Optional if price is unchanged')}
                />
              </Grid>
            )}
          </Grid>

          <Autocomplete
            options={countries || []}
            getOptionLabel={(option) => option?.name || ''}
            value={(countries || []).find((c) => String(c.id) === String(formData.countryOfOriginId)) || null}
            onChange={(event, value) => setFormData(prev => ({ ...prev, countryOfOriginId: value?.id || '' }))}
            isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
            renderInput={(params) => (
              <TextField {...params} label="Country of Origin" placeholder="Search country" />
            )}
            sx={{ mt: 1 }}
          />

          <FormControlLabel control={<Switch checked={formData.isActive} onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))} />} label="Active" />
          {product && (
            <FormControlLabel
              control={<Switch checked={formData.isDeleted} onChange={(e) => {
                const next = e.target.checked;
                setFormData(prev => ({ ...prev, isDeleted: next }));
                setShowDeleteWarning(next);
              }} />}
              label="Deleted"
            />
          )}
          {product && showDeleteWarning && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              Deleted items are hidden by default. Save to soft-delete; use the Deleted filter to view, or toggle off to restore.
            </Alert>
          )}
        </Box>
      </DialogContent>
      <Dialog open={openCategoryDialog} onClose={() => setOpenCategoryDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Category</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField fullWidth label="Name" value={newCategory.name} onChange={(e) => setNewCategory(prev => ({ ...prev, name: e.target.value }))} />
            <TextField fullWidth label="Description" multiline rows={3} value={newCategory.description} onChange={(e) => setNewCategory(prev => ({ ...prev, description: e.target.value }))} />
            <FormControl fullWidth>
              <InputLabel>Parent Category</InputLabel>
              <Select value={newCategory.parentId} label="Parent Category" onChange={(e) => setNewCategory(prev => ({ ...prev, parentId: e.target.value }))}>
                <MenuItem value="">None</MenuItem>
                {(categories || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Grid container spacing={2}>
              <Grid item size={{ xs: 6 }}>
                <TextField fullWidth label="Sort Order" type="number" value={newCategory.sortOrder} onChange={(e) => setNewCategory(prev => ({ ...prev, sortOrder: e.target.value }))} />
              </Grid>
                <Grid item size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center' }}>
                <FormControlLabel control={<Switch checked={newCategory.isActive} onChange={(e) => setNewCategory(prev => ({ ...prev, isActive: e.target.checked }))} />} label="Active" />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCategoryDialog(false)}>Cancel</Button>
          <Button onClick={handleCreateCategory} variant="contained">Create</Button>
        </DialogActions>
      </Dialog>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained">
          {product ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
      {errors.form && (
        <Box sx={{ px: 3, pb: 2 }}>
          <Alert severity="error">{errors.form}</Alert>
        </Box>
      )}
    </Dialog>
  );
}

export default Products;