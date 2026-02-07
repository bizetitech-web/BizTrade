import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, FormControl, InputLabel, Select, OutlinedInput, MenuItem, Checkbox, ListItemText, Chip } from '@mui/material';
import { fetchRoles, updateUserRoles } from '../../../services/users';
import axios from 'axios';

export default function RoleAssignDialog({ open, onClose, user, onSaved, onError }) {
  const [roles, setRoles] = useState([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    let mounted = true;
    (async () => {
      try {
        const r = await fetchRoles();
        if (!mounted) return;
        setRoles(r || []);
        const resp = await axios.get(`/api/users/${user.id}/roles`);
        const assigned = resp.data || [];
        if (!mounted) return;
        setSelectedRoleIds(assigned.map(a => a.id));
      } catch (e) {
        console.error('Failed to load roles:', e);
        if (onError) onError('Failed to load roles');
      }
    })();
    return () => { mounted = false; };
  }, [open, user]);

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      await updateUserRoles(user.id, selectedRoleIds);
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      console.error('Update roles error', err);
      const msg = err?.response?.data?.error || 'Failed to update roles';
      if (onError) onError(msg); else alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRolesChange = (event) => {
    const value = event.target.value;
    setSelectedRoleIds(typeof value === 'string' ? value.split(',') : value);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Assign Roles{user ? ` — ${user.email}` : ''}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 1 }}>
          <FormControl fullWidth>
            <InputLabel id="roles-label">Roles</InputLabel>
            <Select
              labelId="roles-label"
              multiple
              value={selectedRoleIds}
              onChange={handleRolesChange}
              input={<OutlinedInput label="Roles" />}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  {selected.map((id) => {
                    const r = roles.find(x => x.id === id);
                    return <Chip key={id} label={r ? r.name : id} size="small" />
                  })}
                </Box>
              )}
            >
              {roles.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  <Checkbox checked={selectedRoleIds.indexOf(r.id) > -1} />
                  <ListItemText primary={r.name} secondary={r.description} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>Cancel</Button>
        <Button variant="contained" onClick={handleSave} disabled={loading}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
