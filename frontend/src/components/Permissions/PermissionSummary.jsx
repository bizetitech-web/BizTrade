import React from 'react';
import { Box, Typography, Tooltip } from '@mui/material';

export default function PermissionSummary({ selected = [] }) {
  const count = selected.length;
  const byModule = selected.reduce((acc, p) => { acc[p.module] = (acc[p.module] || 0) + 1; return acc; }, {});

  return (
    <Box>
      <Typography variant="body2">Selected: <strong style={{ color: '#FF6B35' }}>{count}</strong></Typography>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {Object.keys(byModule).map(m => (
          <Tooltip key={m} title={`${byModule[m]} permissions`}>
            <Typography variant="caption" sx={{ background: '#0078D4', color: '#fff', px: 1, borderRadius: 1 }}>{m}: {byModule[m]}</Typography>
          </Tooltip>
        ))}
      </Box>
    </Box>
  );
}
