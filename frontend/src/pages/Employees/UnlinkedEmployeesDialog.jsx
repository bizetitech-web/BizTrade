import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, CircularProgress } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import axios from 'axios';

export default function UnlinkedEmployeesDialog({ open, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    axios.get('/api/employees/unlinked').then(res => { setRows(res.data || []); setLoading(false); }).catch(() => { setRows([]); setLoading(false); });
  }, [open]);

  const columns = [
    { field: 'id', headerName: 'ID', width: 90 },
    { field: 'uuid', headerName: 'UUID', width: 220 },
    { field: 'employee_id', headerName: 'Employee ID', width: 160 },
    { field: 'first_name', headerName: 'First Name', width: 140 },
    { field: 'last_name', headerName: 'Last Name', width: 140 },
    { field: 'email', headerName: 'Email', width: 220 },
  ];

  const handleExport = () => {
    const csv = [columns.map(c => c.headerName).join(','), ...rows.map(r => [r.id, r.uuid, r.employee_id, r.first_name || '', r.last_name || '', r.email || ''].map(v => `"${String(v).replace(/"/g,'""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'unlinked-employees.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreate = async () => {
    if (!window.confirm('Create user accounts for all listed unlinked employees?')) return;
    setCreating(true);
    try {
      const res = await axios.post('/api/employees/unlinked/bulk-create', { dryRun: false });
      alert(`Created ${res.data.createdCount || 0} users.`);
      setRows([]);
      setCreating(false);
      onClose();
    } catch (e) {
      console.error(e);
      alert('Bulk create failed');
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>Unlinked Employees</DialogTitle>
      <DialogContent>
        <Box sx={{ height: 400, width: '100%' }}>
          {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress/></Box> : (
            <DataGrid rows={rows} columns={columns} getRowId={(r) => r.id} pageSize={10} rowsPerPageOptions={[10,25,50]} />
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleExport} disabled={rows.length === 0}>Export CSV</Button>
        <Button onClick={handleCreate} disabled={rows.length === 0 || creating} variant="contained">{creating ? 'Creating...' : 'Create Users'}</Button>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
