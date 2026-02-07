import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Switch,
  FormControlLabel,
  Autocomplete,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { Add, Edit, Delete, Category as CategoryIcon, CheckCircle, CloudUpload, CloudDownload, FileDownload } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

function Categories() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10 });
  const [openDialog, setOpenDialog] = useState(false);
  const [selected, setSelected] = useState(null);
  const queryClient = useQueryClient();
  const categoriesImportRef = React.useRef(null);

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

  const exportCategoriesExcel = async () => {
    const list = data?.categories || [];
    if (!list.length) return;
    const headers = ['id','name','description','parent_id','is_active','sort_order'];
    try {
      const XLSX = await import('xlsx');
      const rows = list.map(c => headers.reduce((o,h)=>{ o[h]= c[h] ?? ''; return o; }, {}));
      const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Categories');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'categories.xlsx'; link.click(); URL.revokeObjectURL(url);
    } catch (err) {
      const csv = buildCsv(headers, list.map(c => headers.reduce((o,h)=>{ o[h]= c[h] ?? ''; return o; }, {})));
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'categories.csv'; link.click(); URL.revokeObjectURL(url);
    }
  };

  const downloadCategoriesTemplate = async () => {
    const headers = ['id','name','description','parent_id','is_active','sort_order'];
    const rows = [{ id: '', name: 'Example Category', description: 'Short description', parent_id: '', is_active: 'true', sort_order: 0 }];
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Template');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'categories_template.xlsx'; link.click(); URL.revokeObjectURL(url);
    } catch (err) {
      const csv = buildCsv(headers, rows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'categories_template.csv'; link.click(); URL.revokeObjectURL(url);
    }
  };

  const handleCategoriesImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.name.match(/\.xlsx?$|\.xls$/i)) {
        const arrayBuffer = await file.arrayBuffer();
        try {
          const XLSX = await import('xlsx');
          const wb = XLSX.read(arrayBuffer, { type: 'array' });
          const first = wb.SheetNames[0];
          const dataRows = XLSX.utils.sheet_to_json(wb.Sheets[first], { defval: '' });
          const results = [];
          for (const row of dataRows) {
            const payload = {
              name: row.name || undefined,
              description: row.description || undefined,
              parentId: row.parent_id ? Number(row.parent_id) : undefined,
              isActive: row.is_active ? (String(row.is_active).toLowerCase() === 'true') : true,
              sortOrder: row.sort_order ? Number(row.sort_order) : undefined,
            };
            await axios.post('/api/categories', payload);
            results.push(row);
          }
          queryClient.invalidateQueries(['categories']);
          queryClient.invalidateQueries(['categoriesSummary']);
          return;
        } catch (ex) {
          // fall through to CSV
        }
      }
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) throw new Error('Empty file');
      const headers = rows[0].map(h => h.trim());
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols.length || cols.every(c => c.trim() === '')) continue;
        const row = Object.fromEntries(headers.map((h, idx) => [h, (cols[idx] ?? '').trim()]));
        const payload = {
          name: row.name || undefined,
          description: row.description || undefined,
          parentId: row.parent_id ? Number(row.parent_id) : undefined,
          isActive: row.is_active ? (String(row.is_active).toLowerCase() === 'true') : true,
          sortOrder: row.sort_order ? Number(row.sort_order) : undefined,
        };
        await axios.post('/api/categories', payload);
      }
      queryClient.invalidateQueries(['categories']);
      queryClient.invalidateQueries(['categoriesSummary']);
    } catch (err) {
      console.error(err);
      // show minimal feedback
    } finally {
      if (categoriesImportRef.current) categoriesImportRef.current.value = '';
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['categories', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      const res = await axios.get(`/api/categories?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const { data: summary } = useQuery({ queryKey: ['categoriesSummary'], queryFn: async () => { const r = await axios.get('/api/categories/summary'); return r.data; }, staleTime: 30000 });

  const columns = [
    { field: 'id', headerName: 'ID', width: 90 },
    { field: 'name', headerName: 'Name', flex: 1 },
    { field: 'description', headerName: 'Description', flex: 1 },
    { field: 'parent_name', headerName: 'Parent', width: 160, valueGetter: (p) => (p?.row?.parent_name || '—') },
    {
      field: 'is_active',
      headerName: 'Active',
      width: 100,
      renderCell: (p) => {
        const v = p?.row?.is_active ?? p?.row?.isActive;
        const yes = v === true || v === 'true' || v === 't' || v === 1 || v === '1';
        return <Typography variant="body2">{yes ? 'Yes' : 'No'}</Typography>;
      },
    },
    { field: 'sort_order', headerName: 'Sort Order', width: 120 },
    { field: 'actions', headerName: 'Actions', width: 120, sortable: false, renderCell: (p) => (
      <Box sx={{ display: 'flex', gap: 1 }}>
        <IconButton size="small" onClick={() => { setSelected(p.row); setOpenDialog(true); }}><Edit fontSize="small" /></IconButton>
        <IconButton size="small" color="error" onClick={() => handleDelete(p.row.id)}><Delete fontSize="small" /></IconButton>
      </Box>
    )},
  ];

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    await axios.delete(`/api/categories/${id}`);
    queryClient.invalidateQueries(['categories']);
    queryClient.invalidateQueries(['categoriesSummary']);
  };

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" gutterBottom>Categories</Typography>
          <Typography variant="body2" color="textSecondary">Manage product categories and hierarchy</Typography>
        </Box>
      </Box>

      <Grid container spacing={2} sx={{ mb: 1 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CategoryIcon color="primary" />
              </Box>
              <Box>
                <Typography variant="h6">{summary?.total ?? 0}</Typography>
                <Typography variant="caption" color="textSecondary">Total Categories</Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle color="success" />
              </Box>
              <Box>
                <Typography variant="h6">{summary?.active ?? 0}</Typography>
                <Typography variant="caption" color="textSecondary">Active</Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
          <TextField size="small" label="Search" value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))} sx={{ width: 260 }} />
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" startIcon={<CloudDownload />} onClick={exportCategoriesExcel}>Export</Button>
          <input type="file" ref={categoriesImportRef} accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleCategoriesImportFile} />
          <Button variant="outlined" startIcon={<CloudUpload />} onClick={() => categoriesImportRef.current?.click()}>Import</Button>
          <Button variant="outlined" startIcon={<FileDownload />} onClick={downloadCategoriesTemplate}>Template</Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => { setSelected(null); setOpenDialog(true); }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Add Category
            </Box>
          </Button>
        </Box>
        <DataGrid
          autoHeight
          rows={data?.categories || []}
          columns={columns}
          loading={isLoading}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: filters.pageSize }}
          onPaginationModelChange={(model) => setFilters(prev => ({ ...prev, page: model.page, pageSize: model.pageSize }))}
          rowCount={data?.pagination?.total || 0}
          pageSizeOptions={[10, 25, 50]}
          getRowId={(row) => row.id}
        />
      </Paper>

      <CategoryDialog
        open={openDialog}
        onClose={() => { setOpenDialog(false); setSelected(null); }}
        category={selected}
        onSaved={() => {
          queryClient.invalidateQueries(['categories']);
          queryClient.invalidateQueries(['categoriesSummary']);
        }}
        categories={data?.categories || []}
      />
    </Box>
  );
}

function CategoryDialog({ open, onClose, category, onSaved, categories }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    parentId: '',
    isActive: true,
    sortOrder: 0,
  });

  React.useEffect(() => {
    if (category) {
      setFormData({
        name: category.name || '',
        description: category.description || '',
        parentId: category.parent_id || '',
        isActive: category.is_active !== false,
        sortOrder: category.sort_order ?? 0,
      });
    } else {
      setFormData({ name: '', description: '', parentId: '', isActive: true, sortOrder: 0 });
    }
  }, [category, open]);

  const handleSubmit = async () => {
    const payload = {
      name: formData.name,
      description: formData.description || undefined,
      parentId: formData.parentId ? Number(formData.parentId) : undefined,
      isActive: formData.isActive,
      sortOrder: formData.sortOrder === '' ? undefined : Number(formData.sortOrder),
    };

    if (category?.id) {
      await axios.put(`/api/categories/${category.id}`, payload);
    } else {
      await axios.post('/api/categories', payload);
    }
    onSaved?.();
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{category ? 'Edit Category' : 'Add Category'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Name" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required fullWidth />
          <TextField label="Description" value={formData.description} onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} multiline rows={3} fullWidth />
          <Autocomplete
            fullWidth
            options={[{ id: '', name: 'None' }, ...(categories || []).filter(c => !category || c.id !== category.id)]}
            getOptionLabel={(option) => option?.name || ''}
            value={[{ id: '', name: 'None' }, ...(categories || []).filter(c => !category || c.id !== category.id)].find(o => String(o.id) === String(formData.parentId)) || { id: '', name: 'None' }}
            onChange={(e, newValue) => setFormData(prev => ({ ...prev, parentId: newValue?.id ?? '' }))}
            isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
            renderInput={(params) => <TextField {...params} label="Parent Category" placeholder="Search categories" />}
          />
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <TextField label="Sort Order" type="number" value={formData.sortOrder} onChange={(e) => setFormData(prev => ({ ...prev, sortOrder: e.target.value }))} fullWidth />
            </Grid>
            <Grid item xs={6} sx={{ display: 'flex', alignItems: 'center' }}>
              <FormControlLabel control={<Switch checked={formData.isActive} onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))} />} label="Active" />
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit}>{category ? 'Update' : 'Create'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default Categories;

