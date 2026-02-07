import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Paper } from '@mui/material';
import axios from 'axios';

export default function CustomerDetailsDialog({ open, onClose, customerId }) {
  const [customer, setCustomer] = useState(null);
  useEffect(() => {
    if (!customerId) return setCustomer(null);
    axios.get(`/api/customers/${customerId}`).then(r => setCustomer(r.data)).catch(e => setCustomer(null));
  }, [customerId]);

  if (!customer && !open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Customer Details</DialogTitle>
      <DialogContent>
        {customer ? (
          <Box sx={{ mt: 1 }}>
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="h6">{customer.company_name || customer.trading_name}</Typography>
              <Typography variant="caption" color="text.secondary">{customer.company_name ? 'Company' : ''}</Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography><strong>Tier:</strong> {customer.customer_tier || '—'}</Typography>
              <Typography><strong>Industry:</strong> {customer.industry || '—'}</Typography>
              <Typography><strong>Credit Limit:</strong> {customer.credit_limit != null ? `$${Number(customer.credit_limit).toFixed(2)}` : '—'}</Typography>
              <Typography><strong>Account Manager:</strong> {customer.manager_first || customer.manager_last ? `${customer.manager_first || ''} ${customer.manager_last || ''}`.trim() : '—'}</Typography>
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
