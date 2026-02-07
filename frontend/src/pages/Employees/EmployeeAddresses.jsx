import React, { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, List, ListItem, ListItemText, IconButton, Typography, MenuItem, Select, FormControl, InputLabel, Snackbar, Alert } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import axios from 'axios';

export default function EmployeeAddresses({ employeeId }) {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [addressId, setAddressId] = useState('');
  const [available, setAvailable] = useState([]);
  const [snack, setSnack] = useState({ open: false, severity: 'success', message: '' });

  const load = async () => {
    if (!employeeId) return;
    setLoading(true);
    try {
      const res = await axios.get(`/api/employees/${employeeId}/addresses`);
      setAddresses(res.data || []);
    } catch (e) {
      setAddresses([]);
    } finally { setLoading(false); }
  };

  const loadAvailable = async () => {
    try {
      const res = await axios.get('/api/addresses');
      setAvailable(res.data || []);
    } catch (e) {
      setAvailable([]);
    }
  };

  useEffect(() => { load(); }, [employeeId]);
  useEffect(() => { if (open) loadAvailable(); }, [open]);

  const handleAdd = async () => {
    try {
      await axios.post(`/api/employees/${employeeId}/addresses`, { address_id: parseInt(addressId, 10) });
      setSnack({ open: true, severity: 'success', message: 'Address linked' });
      setOpen(false); setAddressId(''); load();
    } catch (e) {
      setSnack({ open: true, severity: 'error', message: e?.response?.data?.error || 'Failed to add' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this address?')) return;
    try { await axios.delete(`/api/employees/${employeeId}/addresses/${id}`); load(); } catch (e) { alert('Failed'); }
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle1">Addresses</Typography>
        <Button size="small" onClick={() => setOpen(true)}>Link Address</Button>
      </Box>
      <List dense>
        {addresses.map(a => (
          <ListItem key={a.id} secondaryAction={
            <IconButton edge="end" onClick={() => handleDelete(a.id)}><DeleteIcon/></IconButton>
          }>
            <ListItemText primary={`${a.address_1 || a.line1 || ''} ${a.city || ''}`} secondary={`Purpose: ${a.address_purpose || a.address_purpose || ''}`} />
          </ListItem>
        ))}
      </List>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Link Address</DialogTitle>
        <DialogContent>
          <FormControl fullWidth size="small">
            <InputLabel id="addr-select-label">Address</InputLabel>
            <Select labelId="addr-select-label" label="Address" value={addressId} onChange={(e)=>setAddressId(e.target.value)}>
              <MenuItem value="">-- select --</MenuItem>
              {available.map(a => (
                <MenuItem key={a.id} value={String(a.id)}>{(a.address_1||a.line1||'') + ' — ' + (a.city||'')}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleAdd} variant="contained">Link</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={snack.open} autoHideDuration={4000} onClose={() => setSnack(s => ({...s, open:false}))}>
        <Alert onClose={() => setSnack(s => ({...s, open:false}))} severity={snack.severity} sx={{ width: '100%' }}>{snack.message}</Alert>
      </Snackbar>
    </Box>
  );
}
