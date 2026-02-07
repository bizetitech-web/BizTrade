import React, { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, List, ListItem, ListItemText, IconButton, Typography, Snackbar, Alert } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ClearIcon from '@mui/icons-material/Clear';
import axios from 'axios';

export default function EmployeeLeaves({ employeeId }) {
  const [leaves, setLeaves] = useState([]);
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [leaveType, setLeaveType] = useState('annual');
  const [reason, setReason] = useState('');
  const [snack, setSnack] = useState({ open: false, severity: 'success', message: '' });

  const load = async () => {
    if (!employeeId) return;
    try { const res = await axios.get(`/api/employees/${employeeId}/leaves`); setLeaves(res.data || []); } catch (e) { setLeaves([]); }
  };

  useEffect(() => { load(); }, [employeeId]);

  const handleRequest = async () => {
    try {
      await axios.post(`/api/employees/${employeeId}/leaves`, { leave_type: leaveType, start_date: startDate, end_date: endDate, total_days: Math.max(1, (new Date(endDate)-new Date(startDate))/(24*60*60*1000)+1), reason });
      setSnack({ open: true, severity: 'success', message: 'Leave requested' });
      setOpen(false); setStartDate(''); setEndDate(''); setReason(''); load();
    } catch (e) { alert(e?.response?.data?.error || 'Failed'); }
  };

  const handleApprove = async (id, status) => {
    try { await axios.put(`/api/employees/${employeeId}/leaves/${id}/status`, { status }); load(); } catch (e) { alert('Failed'); }
  };

  return (
    <>
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle1">Leaves</Typography>
        <Button size="small" onClick={() => setOpen(true)}>Request Leave</Button>
      </Box>
      <List dense>
        {leaves.map(l => (
          <ListItem key={l.id} secondaryAction={
            <Box>
              <IconButton onClick={() => handleApprove(l.id, 'approved')}><CheckIcon/></IconButton>
              <IconButton onClick={() => handleApprove(l.id, 'rejected')}><ClearIcon/></IconButton>
            </Box>
          }>
            <ListItemText primary={`${l.leave_type} ${l.start_date} → ${l.end_date}`} secondary={`${l.status} • ${l.total_days} day(s)`} />
          </ListItem>
        ))}
      </List>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Request Leave</DialogTitle>
        <DialogContent>
          <TextField label="Start Date" type="date" value={startDate} onChange={(e)=>setStartDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} sx={{ mb: 1 }} />
          <TextField label="End Date" type="date" value={endDate} onChange={(e)=>setEndDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} sx={{ mb: 1 }} />
          <TextField label="Reason" value={reason} onChange={(e)=>setReason(e.target.value)} fullWidth multiline rows={3} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleRequest} variant="contained">Request</Button>
        </DialogActions>
      </Dialog>
    </Box>
    <Snackbar open={snack.open} autoHideDuration={4000} onClose={() => setSnack(s => ({...s, open:false}))}>
      <Alert onClose={() => setSnack(s => ({...s, open:false}))} severity={snack.severity} sx={{ width: '100%' }}>{snack.message}</Alert>
    </Snackbar>
    </>
  );
}
