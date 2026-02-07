import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, FormControl, InputLabel, Select, MenuItem, Chip, Snackbar, Alert } from '@mui/material';
import { Add, Edit, Delete, Search } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import RoleDialog from '../../components/Roles/RoleDialog';
import PermissionDialog from '../../components/Roles/PermissionDialog';

export default function Roles() {
  const [filters, setFilters] = useState({ search: '', status: 'all', systemOnly: 'all', page: 0, pageSize: 20 });
  const [openRole, setOpenRole] = useState(false);
  const [openPerms, setOpenPerms] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);
  const queryClient = useQueryClient();
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const { data, isLoading } = useQuery({
    queryKey: ['roles', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.systemOnly !== 'all') params.append('systemOnly', filters.systemOnly);
      params.append('page', filters.page + 1);
      // if user selected 'all', request a large limit from server
      const limit = filters.pageSize === 'all' ? 10000 : filters.pageSize;
      params.append('limit', limit);
      const res = await axios.get(`/api/roles?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const deleteMutation = useMutation({ mutationFn: (id) => axios.delete(`/api/roles/${id}`), onSuccess: () => queryClient.invalidateQueries(['roles']) });

  const columns = [
    { field: 'name', headerName: 'Name', flex: 1 },
    { field: 'description', headerName: 'Description', flex: 2 },
    { field: 'is_system_role', headerName: 'System', width: 100, renderCell: (params) => params.value ? 'Yes' : 'No' },
    { field: 'permission_count', headerName: 'Permissions', width: 140 },
    { field: 'is_active', headerName: 'Status', width: 120, renderCell: (p) => p.value ? 'Active' : 'Inactive' },
    { field: 'actions', headerName: 'Actions', width: 220, sortable: false, renderCell: (params) => (
      <Box>
        <IconButton size="small" onClick={() => { setSelectedRole(params.row); setOpenRole(true); }}><Edit fontSize="small"/></IconButton>
        <IconButton size="small" onClick={() => { setSelectedRole(params.row); setOpenPerms(true); }}><Add fontSize="small"/></IconButton>
        <IconButton size="small" color="error" onClick={() => { if (confirm('Delete role?')) deleteMutation.mutate(params.row.id); }}><Delete fontSize="small"/></IconButton>
      </Box>
    ) }
  ];

  const handleCloseSnackbar = () => setSnackbar(s => ({ ...s, open: false }));

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5">Role Management</Typography>
        <Typography variant="body2" color="text.secondary">Manage roles and permissions</Typography>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <TextField size="small" placeholder="Search roles..." value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))} sx={{ width: 320 }} InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>System</InputLabel>
            <Select value={filters.systemOnly} label="System" onChange={(e) => setFilters(prev => ({ ...prev, systemOnly: e.target.value }))}>
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="true">System</MenuItem>
              <MenuItem value="false">Non-system</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Show</InputLabel>
            <Select value={filters.pageSize} label="Show" onChange={(e) => {
              const v = e.target.value;
              // If selecting All, reset to first page
              setFilters(prev => ({ ...prev, page: 0, pageSize: v }));
            }}>
              <MenuItem value={20}>20</MenuItem>
              <MenuItem value={50}>50</MenuItem>
              <MenuItem value={100}>100</MenuItem>
              <MenuItem value={'all'}>All</MenuItem>
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" color="primary" startIcon={<Add/>} onClick={() => { setSelectedRole(null); setOpenRole(true); }}>Create Role</Button>
        </Box>
      </Paper>

      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={data?.roles || []}
          columns={columns}
          loading={isLoading}
          rowCount={data?.pagination?.total || (data?.roles?.length ?? 0)}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: (filters.pageSize === 'all' ? (data?.roles?.length ?? 10000) : filters.pageSize) }}
          onPaginationModelChange={(m) => setFilters(prev => ({ ...prev, page: m.page, pageSize: prev.pageSize === 'all' ? 'all' : m.pageSize }))}
          pageSizeOptions={[20,50,100]}
          getRowId={(r) => r.id}
          disableRowSelectionOnClick
        />
      </Paper>

      <RoleDialog open={openRole} role={selectedRole} onClose={() => { setOpenRole(false); queryClient.invalidateQueries(['roles']); }} />
      <PermissionDialog open={openPerms} role={selectedRole} onClose={() => { setOpenPerms(false); queryClient.invalidateQueries(['roles']); }} />

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={handleCloseSnackbar}><Alert severity={snackbar.severity}>{snackbar.message}</Alert></Snackbar>
    </Box>
  );
}
