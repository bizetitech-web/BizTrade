import React, { useState } from 'react';
import { Box, Paper, Typography, Button, IconButton, TextField, Snackbar, Alert, FormControl, InputLabel, Select, MenuItem, Menu, Switch } from '@mui/material';
import { Add, Search, MoreVert, People, PersonOff } from '@mui/icons-material';
import PersonAdd from '@mui/icons-material/PersonAdd';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import EmployeeDialog from './EmployeeDialog';
import EmployeeDetailsDialog from './EmployeeDetailsDialog';
import UnlinkedEmployeesDialog from './UnlinkedEmployeesDialog';

export default function Employees() {
  const [filters, setFilters] = useState({ search: '', page: 0, pageSize: 10, department: '', status: 'active' });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [viewEmployeeId, setViewEmployeeId] = useState(null);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [openUnlinkedDialog, setOpenUnlinkedDialog] = useState(false);
  
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['employees', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      if (filters.department) params.append('department', filters.department);
      if (filters.status) params.append('status', filters.status);
      const res = await axios.get(`/api/employees?${params}`);
      return res.data;
    },
    keepPreviousData: true,
  });
  const rows = Array.isArray(data) ? data : (data?.employees || []);

  const { data: summaryData } = useQuery({
    queryKey: ['employeesSummary'],
    queryFn: async () => {
      const res = await axios.get('/api/employees/summary');
      return res.data;
    },
    staleTime: 30000,
  });

  const total = summaryData ? summaryData.total : rows.length;
  const active = summaryData ? summaryData.active : rows.filter(r => r.is_active).length;
  const deleted = summaryData ? summaryData.deleted : rows.filter(r => r.is_deleted).length;

  const deleteMutation = useMutation({ mutationFn: (id) => axios.delete(`/api/employees/${id}`), onSuccess: () => { queryClient.invalidateQueries(['employees']); queryClient.invalidateQueries(['employeesSummary']); showMessage('Employee deleted', 'info'); } });

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const showMessage = (message, severity = 'success') => setSnackbar({ open: true, message, severity });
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
                <MenuItem onClick={() => { handleClose(); setViewEmployeeId(params.row.id); setOpenViewDialog(true); }}>View</MenuItem>
                <MenuItem onClick={() => { handleClose(); setSelectedEmployee(params.row); setOpenDialog(true); }}>Edit</MenuItem>
              </Menu>
            </>
          );
        };
        return <ActionMenu />;
      }
    },
    { field: 'employee_id', headerName: 'EiD', width: 120 },
    {
      field: 'employee_name',
      headerName: 'Employee Name',
      flex: 1,
      renderCell: (params) => {
        const fullName = [params.row.first_name, params.row.middle_name, params.row.last_name].filter(Boolean).join(' ');
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
            <Typography variant="body2">{fullName || 'N/A'}</Typography>
          </Box>
        );
      },
    },
    { field: 'email', headerName: 'Email', flex: 1 },
    { field: 'department', headerName: 'Department', width: 140 },
    { field: 'job_title', headerName: 'Job Title', width: 160 },
    { field: 'is_active', headerName: 'Active', width: 100, sortable: false, renderCell: (params) => (
      <Switch size="small" checked={!!params.row.is_active} onChange={async (e) => {
        const checked = e.target.checked;
        try {
          await axios.put(`/api/employees/${params.row.id}`, { is_active: checked });
          queryClient.invalidateQueries(['employees']);
          queryClient.invalidateQueries(['employeesSummary']);
          showMessage('Employee updated', 'success');
        } catch (err) {
          showMessage(err?.response?.data?.error || 'Failed to update employee', 'error');
        }
      }} />
    ) },
    { field: 'is_deleted', headerName: 'Deleted', width: 110, sortable: false, renderCell: (params) => (
      <Switch size="small" color={params.row.is_deleted ? 'error' : 'primary'} checked={!!params.row.is_deleted} onChange={async (e) => {
        const checked = e.target.checked;
        try {
          if (checked) {
            await axios.delete(`/api/employees/${params.row.id}`);
          } else {
            await axios.put(`/api/employees/${params.row.id}/undelete`);
          }
          queryClient.invalidateQueries(['employees']);
          queryClient.invalidateQueries(['employeesSummary']);
          showMessage('Employee updated', 'success');
        } catch (err) {
          showMessage(err?.response?.data?.error || 'Failed to update employee', 'error');
        }
      }} />
    ) },
  ];

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">Employee Management</Typography>
        <Typography variant="body2" color="text.secondary">Manage employee records and link to users.</Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1 }}>
            <People color="primary" />
          </Box>
          <Box>
            <Typography variant="h6">{total}</Typography>
            <Typography variant="caption" color="text.secondary">Total Employees</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1 }}>
            <PersonAdd color="success" />
          </Box>
          <Box>
            <Typography variant="h6">{active}</Typography>
            <Typography variant="caption" color="text.secondary">Active Employees</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1 }}>
            <PersonOff color="error" />
          </Box>
          <Box>
            <Typography variant="h6">{deleted}</Typography>
            <Typography variant="caption" color="text.secondary">Deleted Employees</Typography>
          </Box>
        </Paper>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search employees..." value={filters.search}
            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 0 }))}
            InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1 }} /> }} sx={{ width: 280 }} />

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel id="filter-dept-label">Department</InputLabel>
            <Select labelId="filter-dept-label" label="Department" value={filters.department} onChange={(e) => setFilters(prev => ({ ...prev, department: e.target.value, page: 0 }))}>
              <MenuItem value="">All</MenuItem>
              <MenuItem value="procurement">Procurement</MenuItem>
              <MenuItem value="sales">Sales</MenuItem>
              <MenuItem value="logistics">Logistics</MenuItem>
              <MenuItem value="warehouse">Warehouse</MenuItem>
              <MenuItem value="finance">Finance</MenuItem>
              <MenuItem value="management">Management</MenuItem>
              <MenuItem value="operations">Operations</MenuItem>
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
          <Button variant="outlined" size="small" sx={{ mr: 1 }} onClick={() => setOpenUnlinkedDialog(true)}>Unlinked Employees</Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => { setSelectedEmployee(null); setOpenDialog(true); }}>Add Employee</Button>
        </Box>
      </Paper>

      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={isLoading}
          rowCount={Array.isArray(data) ? data.length : (data?.pagination?.total || (data?.employees?.length ?? 0))}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: filters.pageSize }}
          onPaginationModelChange={(model) => setFilters(prev => ({ ...prev, page: model.page, pageSize: model.pageSize }))}
          pageSizeOptions={[10,25,50]}
          getRowId={(r) => r.id}
          disableRowSelectionOnClick
        />
      </Paper>

      <EmployeeDialog open={openDialog} onClose={() => setOpenDialog(false)} employee={selectedEmployee} onSaved={() => { setOpenDialog(false); queryClient.invalidateQueries(['employees']); queryClient.invalidateQueries(['employeesSummary']); showMessage('Employee saved', 'success'); }} onError={(msg) => showMessage(msg || 'Error', 'error')} />

      <EmployeeDetailsDialog open={openViewDialog} employeeId={viewEmployeeId} onClose={() => { setOpenViewDialog(false); setViewEmployeeId(null); }} />

      <UnlinkedEmployeesDialog open={openUnlinkedDialog} onClose={() => setOpenUnlinkedDialog(false)} />

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={handleCloseSnackbar}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}
