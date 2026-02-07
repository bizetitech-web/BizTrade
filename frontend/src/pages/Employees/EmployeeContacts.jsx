import React, { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, List, ListItem, ListItemText, IconButton, Typography, MenuItem, Select, FormControl, InputLabel, Snackbar, Alert } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import axios from 'axios';

export default function EmployeeContacts({ employeeId }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [contactId, setContactId] = useState('');
  const [available, setAvailable] = useState([]);
  const [snack, setSnack] = useState({ open: false, severity: 'success', message: '' });

  const load = async () => {
    if (!employeeId) return;
    setLoading(true);
    try {
      const res = await axios.get(`/api/employees/${employeeId}/contacts`);
      setContacts(res.data || []);
    } catch (e) {
      setContacts([]);
    } finally { setLoading(false); }
  };

  const loadAvailable = async () => {
    try {
      const res = await axios.get('/api/contacts');
      setAvailable(res.data || []);
    } catch (e) {
      setAvailable([]);
    }
  };

  useEffect(() => { load(); }, [employeeId]);
  useEffect(() => { if (open) loadAvailable(); }, [open]);

  const handleAdd = async () => {
    try {
      await axios.post(`/api/employees/${employeeId}/contacts`, { contact_id: parseInt(contactId, 10) });
      setSnack({ open: true, severity: 'success', message: 'Contact linked' });
      setOpen(false); setContactId(''); load();
    } catch (e) {
      setSnack({ open: true, severity: 'error', message: e?.response?.data?.error || 'Failed to add' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this contact?')) return;
    try { await axios.delete(`/api/employees/${employeeId}/contacts/${id}`); load(); } catch (e) { alert('Failed'); }
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle1">Contacts</Typography>
        <Button size="small" onClick={() => setOpen(true)}>Link Contact</Button>
      </Box>
      <List dense>
        {contacts.map(c => (
          <ListItem key={c.id} secondaryAction={
            <IconButton edge="end" onClick={() => handleDelete(c.id)}><DeleteIcon/></IconButton>
          }>
            <ListItemText primary={`${c.first_name || ''} ${c.last_name || ''}`} secondary={`${c.phone || ''} • ${c.email || ''}`} />
          </ListItem>
        ))}
      </List>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Link Contact</DialogTitle>
        <DialogContent>
          <FormControl fullWidth size="small">
            <InputLabel id="contact-select-label">Contact</InputLabel>
            <Select labelId="contact-select-label" label="Contact" value={contactId} onChange={(e)=>setContactId(e.target.value)}>
              <MenuItem value="">-- select --</MenuItem>
              {available.map(c => (
                <MenuItem key={c.id} value={String(c.id)}>{(c.first_name||'') + ' ' + (c.last_name||'') + ' — ' + (c.email||c.phone||'')}</MenuItem>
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
