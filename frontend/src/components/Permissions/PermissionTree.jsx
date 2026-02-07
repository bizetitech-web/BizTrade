import React, { useEffect, useState } from 'react';
import { Box, Checkbox, FormControlLabel, TextField, Typography, Button } from '@mui/material';
import axios from 'axios';

export default function PermissionTree({ onSelect }) {
  const [tree, setTree] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const res = await axios.get('/api/permissions/tree');
      setTree(res.data || {});
    })();
  }, []);

  const toggle = (id) => {
    setSelected(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      onSelect && onSelect(Array.from(n));
      return n;
    });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField size="small" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button onClick={() => { setSelected(new Set()); }}>Clear</Button>
      </Box>
      {Object.keys(tree).map(module => (
        <Box key={module} sx={{ mb: 2 }}>
          <Typography sx={{ color: '#0078D4', fontWeight: 'bold' }}>{module}</Typography>
          {Object.keys(tree[module]).map(action => (
            <Box key={action} sx={{ pl: 2 }}>
              <Typography sx={{ color: '#00BC8C' }}>{action}</Typography>
              {Object.keys(tree[module][action]).map(rt => (
                <Box key={rt} sx={{ pl: 2 }}>
                  {tree[module][action][rt].filter(p => (p.action + p.description).includes(search) || search === '').map(p => (
                    <FormControlLabel key={p.id} control={<Checkbox checked={selected.has(p.id)} onChange={() => toggle(p.id)} />} label={`${p.action} (${p.resource_type}) - ${p.description || ''}`} />
                  ))}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}
