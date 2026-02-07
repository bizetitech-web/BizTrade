import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Paper, Stack } from '@mui/material';
import axios from 'axios';

export default function CarrierDetailsDialog({ open, onClose, carrierId }) {
  const [carrier, setCarrier] = useState(null);

  useEffect(() => {
    if (!carrierId) return setCarrier(null);
    axios.get(`/api/carriers/${carrierId}`).then((r) => setCarrier(r.data)).catch(() => setCarrier(null));
  }, [carrierId]);

  const services = Array.isArray(carrier?.services_offered)
    ? carrier.services_offered.join(', ')
    : (carrier?.services_offered || '—');

  if (!carrier && !open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Carrier Details</DialogTitle>
      <DialogContent>
        {carrier ? (
          <Box sx={{ mt: 1 }}>
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="h6">{carrier.company_name || carrier.trading_name || 'Company'}</Typography>
              <Typography variant="caption" color="text.secondary">{carrier.company_type || 'Company'}</Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Typography><strong>Type:</strong> {carrier.carrier_type || '—'}</Typography>
                <Typography><strong>Services:</strong> {services}</Typography>
                <Typography><strong>Performance Rating:</strong> {carrier.performance_rating ?? '—'}</Typography>
                <Typography><strong>Reliability Rating:</strong> {carrier.reliability_rating ?? '—'}</Typography>
                <Typography><strong>IATA Code:</strong> {carrier.iata_code || '—'}</Typography>
                <Typography><strong>FMC License:</strong> {carrier.fmc_license || '—'}</Typography>
                <Typography><strong>Emergency Contact:</strong> {carrier.emergency_contact || '—'}</Typography>
                <Typography><strong>Emergency Phone:</strong> {carrier.emergency_phone || '—'}</Typography>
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
