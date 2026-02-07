import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Paper, Stack } from '@mui/material';
import axios from 'axios';

export default function SupplierDetailsDialog({ open, onClose, supplierId }) {
  const [supplier, setSupplier] = useState(null);

  useEffect(() => {
    if (!supplierId) return setSupplier(null);
    axios.get(`/api/suppliers/${supplierId}`).then((r) => setSupplier(r.data)).catch(() => setSupplier(null));
  }, [supplierId]);

  const incoterms = Array.isArray(supplier?.accepted_incoterms)
    ? supplier.accepted_incoterms.join(', ')
    : (supplier?.accepted_incoterms || '—');

  if (!supplier && !open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Supplier Details</DialogTitle>
      <DialogContent>
        {supplier ? (
          <Box sx={{ mt: 1 }}>
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="h6">{supplier.company_name || supplier.trading_name || 'Company'}</Typography>
              <Typography variant="caption" color="text.secondary">{supplier.company_type || 'Company'}</Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Typography><strong>Type:</strong> {supplier.supplier_type || '—'}</Typography>
                <Typography><strong>Quality Rating:</strong> {supplier.quality_rating ?? '—'}</Typography>
                <Typography><strong>Reliability Rating:</strong> {supplier.reliability_rating ?? '—'}</Typography>
                <Typography><strong>On-Time Delivery:</strong> {supplier.on_time_delivery_rate != null ? `${Number(supplier.on_time_delivery_rate).toFixed(1)}%` : '—'}</Typography>
                <Typography><strong>Lead Time:</strong> {supplier.lead_time_days != null ? `${supplier.lead_time_days} days` : '—'}</Typography>
                <Typography><strong>Minimum Order Value:</strong> {supplier.minimum_order_value != null ? `$${Number(supplier.minimum_order_value).toFixed(2)}` : '—'}</Typography>
                <Typography><strong>Preferred Transport:</strong> {supplier.preferred_transport_mode || '—'}</Typography>
                <Typography><strong>Accepted Incoterms:</strong> {incoterms}</Typography>
              </Stack>
            </Paper>
          </Box>
        ) : (
          <Typography>Loading...</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
