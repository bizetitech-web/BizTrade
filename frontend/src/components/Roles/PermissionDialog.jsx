import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, TextField, Checkbox, FormControlLabel, List, ListItem, ListItemText, ListItemIcon } from '@mui/material';
import axios from 'axios';

export default function PermissionDialog({ open, onClose, role }) {
  const [tree, setTree] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const [permRes, roleRes] = await Promise.all([axios.get('/api/permissions/tree'), axios.get(`/api/roles/${role?.id}/permissions`)]);
        setTree(permRes.data);
        const ids = roleRes.data.map(p => p.id);
        setSelected(new Set(ids));
      } catch (e) {
        console.error('Load perms error', e);
      }
    })();
  }, [open, role]);

  const toggle = (id) => {
    setSelected(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const save = async () => {
    try {
      await axios.put(`/api/roles/${role.id}/permissions`, { permissionIds: Array.from(selected) });
      onClose();
    } catch (e) { console.error('Save perms', e); alert('Failed to save'); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Manage Permissions for {role?.name}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField size="small" placeholder="Search permissions" value={search} onChange={(e) => setSearch(e.target.value)} fullWidth />
        </Box>
        <Box sx={{ maxHeight: '60vh', overflow: 'auto' }}>
          {Object.keys(tree).map(module => (
            <Box key={module} sx={{ mb: 1 }}>
              <Box sx={{ fontWeight: 'bold', mb: 1 }}>{module}</Box>
              <List dense>
                {(() => {
                  const items = [];
                  const node = tree[module];
                  if (node && typeof node === 'object') {
                    // node is { action: { resource_type: [perm,...] } }
                    Object.keys(node).forEach(action => {
                      const byResource = node[action] || {};
                      Object.keys(byResource).forEach(resource => {
                        const arr = byResource[resource] || [];
                        arr.forEach(p => items.push(p));
                      });
                    });
                  }

                  return items.filter(p => {
                    if (!p) return false;
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (p.action || '').toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q) || (p.resource_type || '').toLowerCase().includes(q);
                  }).map(p => (
                    <ListItem key={p.id} disablePadding>
                      <ListItemIcon>
                        <Checkbox checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                      </ListItemIcon>
                      <ListItemText primary={`${p.action}${p.resource_type && p.resource_type !== 'all' ? ` (${p.resource_type})` : ''}`} secondary={p.description} />
                    </ListItem>
                  ));
                })()}
              </List>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
