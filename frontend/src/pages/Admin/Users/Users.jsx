import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, Dialog, Snackbar, Alert, Grid, Card, CardContent, Avatar, FormControl, InputLabel, Select, MenuItem, Menu, Switch } from '@mui/material';
import { Add, Edit, Search, Visibility, MoreVert } from '@mui/icons-material';
import PersonAdd from '@mui/icons-material/PersonAdd';
import RoleAssignDialog from './RoleAssignDialog';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import UserDialog from './UserDialog';
import UserDetailsDialog from './UserDetailsDialog';

export default function Users() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10, department: '', status: 'active' });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [openRoleDialog, setOpenRoleDialog] = useState(false);
  const [roleUser, setRoleUser] = useState(null);
  const [viewUserId, setViewUserId] = useState(null);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const queryClient = useQueryClient();

  

  const { data, isLoading } = useQuery({
    queryKey: ['users', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      if (filters.department) params.append('department', filters.department);
      if (filters.status) params.append('status', filters.status);
      const res = await axios.get(`/api/users?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['usersSummary'],
    queryFn: async () => {
      const res = await axios.get('/api/users/summary');
      return res.data;
    },
    staleTime: 30000,
  });
  
  // derive rows and summary stats
  const rows = Array.isArray(data) ? data : (data?.users || []);
  const totalUsers = summaryData ? summaryData.total : rows.length;
  const activeUsers = summaryData ? summaryData.active : rows.filter(u => u.is_active).length;
  const deletedUsers = summaryData ? summaryData.deleted : rows.filter(u => u.is_deleted).length;
  const lockedUsers = rows.filter(u => u.locked_until).length;
  const adminUsers = rows.filter(u => (u.roles || []).some(r => (typeof r === 'string' ? r === 'admin' : (r.name === 'admin')))).length;

  const deleteMutation = useMutation({
    mutationFn: (id) => axios.delete(`/api/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['users']);
      showMessage('User soft-deleted', 'info');
    },
    onError: (err) => {
      const msg = err?.response?.data?.error || 'Failed to delete user';
      showMessage(msg, 'error');
    }
  });

  

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const showMessage = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => setSnackbar(s => ({ ...s, open: false }));

  const columns = [
    {
      field: 'actions', headerName: 'Actions', width: 80, sortable: false, renderCell: (params) => {
        const ActionMenu = () => {
          const [anchor, setAnchor] = React.useState(null);
          const open = Boolean(anchor);
          const handleOpen = (ev) => setAnchor(ev.currentTarget);
          const handleClose = () => setAnchor(null);
          return (
            <>
              <IconButton size="small" onClick={handleOpen}><MoreVert fontSize="small" /></IconButton>
              <Menu anchorEl={anchor} open={open} onClose={handleClose}>
                <MenuItem onClick={() => { handleClose(); setViewUserId(params.row.id); setOpenViewDialog(true); }}>View</MenuItem>
                <MenuItem onClick={() => { handleClose(); handleAssignRoles(params.row); }}>Assign Roles</MenuItem>
                <MenuItem onClick={() => { handleClose(); handleEdit(params.row); }}>Edit</MenuItem>
              </Menu>
            </>
          );
        };
        return <ActionMenu />;
      }
    },
    { field: 'email', headerName: 'Email', flex: 1 },
    { field: 'first_name', headerName: 'First Name', width: 160 },
    { field: 'last_name', headerName: 'Last Name', width: 160 },
    { field: 'department', headerName: 'Department', width: 140 },
    { field: 'job_title', headerName: 'Job Title', width: 160 },
    {
      field: 'is_active', headerName: 'Active', width: 100, sortable: false, renderCell: (params) => (
        <Switch size="small" checked={!!params.row.is_active} onChange={async (e) => {
          const checked = e.target.checked;
          try {
            await axios.put(`/api/users/${params.row.id}`, { isActive: checked });
            queryClient.invalidateQueries(['users']);
            showMessage('User updated', 'success');
          } catch (err) {
            showMessage(err?.response?.data?.error || 'Failed to update user', 'error');
          }
        }} />
      )
    },
    {
      field: 'is_deleted', headerName: 'Deleted', width: 110, sortable: false, renderCell: (params) => (
        <Switch size="small" color={params.row.is_deleted ? 'error' : 'primary'} checked={!!params.row.is_deleted} onChange={async (e) => {
          const checked = e.target.checked;
          try {
            if (checked) {
              // soft-delete via DELETE
              await axios.delete(`/api/users/${params.row.id}`);
            } else {
              // attempt to undelete using update (API accepts is_deleted field)
              await axios.put(`/api/users/${params.row.id}`, { is_deleted: false });
            }
            queryClient.invalidateQueries(['users']);
            queryClient.invalidateQueries(['usersSummary']);
            showMessage('User updated', 'success');
          } catch (err) {
            showMessage(err?.response?.data?.error || 'Failed to update user', 'error');
          }
        }} />
      )
    },
    
  ];

  const handleEdit = (user) => {
    setSelectedUser(user);
    setOpenDialog(true);
  };

  const handleAssignRoles = (user) => {
    setRoleUser(user);
    setOpenRoleDialog(true);
  };

  const handleDelete = (id) => {
    if (!window.confirm('Delete user? This will soft-delete the account (is_deleted=true). Continue?')) return;
    deleteMutation.mutate(id);
  };

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5">User Management</Typography>
        <Typography variant="body2" color="text.secondary">Create, edit, and assign roles to users.</Typography>
      </Box>

      <Paper sx={{ p: 1, mb: 2 }}>
        <Grid container spacing={1}>
          <Grid item xs={12} sm={6} md={3}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ py: 1.25, px: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ bgcolor: '#3b82f6', width: 40, height: 40, fontSize: 16 }}>U</Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700 }}>{totalUsers}</Typography>
                    <Typography variant="caption" color="text.secondary">Total Users</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ py: 1.25, px: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ bgcolor: '#10b981', width: 40, height: 40, fontSize: 16 }}>A</Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700 }}>{activeUsers}</Typography>
                    <Typography variant="caption" color="text.secondary">Active Users</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ py: 1.25, px: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ bgcolor: '#f59e0b', width: 40, height: 40, fontSize: 16 }}>L</Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700 }}>{lockedUsers}</Typography>
                    <Typography variant="caption" color="text.secondary">Locked Accounts</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ py: 1.25, px: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ bgcolor: '#ef4444', width: 40, height: 40, fontSize: 16 }}>D</Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700 }}>{deletedUsers}</Typography>
                    <Typography variant="caption" color="text.secondary">Deleted Users</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search users..." value={filters.search}
            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))}
            InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} sx={{ width: 280 }} />

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel id="filter-dept-label">Department</InputLabel>
            <Select
              labelId="filter-dept-label"
              label="Department"
              value={filters.department}
              onChange={(e) => setFilters(prev => ({ ...prev, department: e.target.value, page: 0 }))}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="procurement">Procurement</MenuItem>
              <MenuItem value="sales">Sales</MenuItem>
              <MenuItem value="logistics">Logistics</MenuItem>
              <MenuItem value="warehouse">Warehouse</MenuItem>
              <MenuItem value="finance">Finance</MenuItem>
              <MenuItem value="management">Management</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel id="filter-status-label">Status</InputLabel>
            <Select
              labelId="filter-status-label"
              label="Status"
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value, page: 0 }))}
            >
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="deleted">Deleted</MenuItem>
              <MenuItem value="all">All</MenuItem>
            </Select>
          </FormControl>

          
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" startIcon={<Add />} onClick={() => { setSelectedUser(null); setOpenDialog(true); }}>
            Add User
          </Button>
        </Box>
      </Paper>

      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={isLoading}
          rowCount={Array.isArray(data) ? data.length : (data?.pagination?.total || (data?.users?.length ?? 0))}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: filters.pageSize }}
          onPaginationModelChange={(model) => setFilters(prev => ({ ...prev, page: model.page, pageSize: model.pageSize }))}
          pageSizeOptions={[10,25,50]}
          getRowId={(r) => r.id}
          disableRowSelectionOnClick
        />
      </Paper>

      <UserDialog open={openDialog} onClose={() => setOpenDialog(false)} user={selectedUser} onSaved={() => { setOpenDialog(false); queryClient.invalidateQueries(['users']); showMessage('User saved', 'success'); }} onError={(msg) => showMessage(msg || 'Error', 'error')} />

      <RoleAssignDialog open={openRoleDialog} onClose={() => setOpenRoleDialog(false)} user={roleUser} onSaved={() => { setOpenRoleDialog(false); queryClient.invalidateQueries(['users']); showMessage('Roles updated', 'success'); }} onError={(msg) => showMessage(msg || 'Error', 'error')} />

      <UserDetailsDialog open={openViewDialog} userId={viewUserId} onClose={() => { setOpenViewDialog(false); setViewUserId(null); }} />

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={handleCloseSnackbar}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
