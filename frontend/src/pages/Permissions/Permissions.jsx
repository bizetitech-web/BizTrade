import React, { useState, useMemo } from 'react';
import { Box, Paper, Tabs, Tab, TextField, Button, IconButton } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import axios from 'axios';
import PermissionTree from '../../components/Permissions/PermissionTree';

export default function Permissions() {
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ rows: [], total: 0 });

  const fetchList = async () => {
    const res = await axios.get(`/api/permissions?search=${encodeURIComponent(search)}`);
    setData(res.data);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data.rows || [], null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'permissions.json'; a.click();
  };

  const columns = [
    { field: 'module', headerName: 'Module', width: 160 },
    { field: 'action', headerName: 'Action', width: 120 },
    { field: 'resource_type', headerName: 'Resource', width: 120 },
    { field: 'description', headerName: 'Description', flex: 1 },
    { field: 'created_at', headerName: 'Created', width: 180 }
  ];

  return (
    <Box>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="List View" />
          <Tab label="Tree View" />
          <Tab label="Modules" />
        </Tabs>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField size="small" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button variant="contained" onClick={fetchList}>Search</Button>
          <Button variant="outlined" onClick={exportJson}>Export JSON</Button>
        </Box>

        {tab === 0 && (
          <div style={{ height: 600, width: '100%' }}>
            <DataGrid
              rows={data.rows || []}
              columns={columns}
              getRowId={(r) => r.id}
              paginationMode="client"
            />
          </div>
        )}

        {tab === 1 && (
          <PermissionTree onSelect={() => {}} />
        )}

        {tab === 2 && (
          <div>Modules view coming soon</div>
        )}
      </Paper>
    </Box>
  );
}
