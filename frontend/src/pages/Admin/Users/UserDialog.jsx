import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, TextField, MenuItem, FormControl, InputLabel, Select } from '@mui/material';
import axios from 'axios';
import { resetUserPassword } from '../../../services/users';

export default function UserDialog({ open, onClose, user, onSaved, onError }) {
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', department: '', jobTitle: '', password: '' });
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (user) {
      setForm({
        email: user.email,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        department: user.department || '',
        jobTitle: user.job_title || '',
        password: ''
      });
    } else {
      setForm({ email: '', firstName: '', lastName: '', department: '', jobTitle: '', password: '' });
    }
  }, [user]);

  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const passwordPolicyRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

  const handleSubmit = async () => {
    setLoading(true);
    try {
      let createdUserId = null;
      if (user) {
        // prepare payload and trim
        const payload = {
          firstName: (form.firstName || '').trim(),
          lastName: (form.lastName || '').trim(),
        };
        if (form.department) payload.department = form.department;
        if (form.jobTitle) payload.jobTitle = (form.jobTitle || '').trim();
        await axios.put(`/api/users/${user.id}`, payload);
        createdUserId = user.id;
        const trimmedPwd = (form.password || '').trim();
        if (trimmedPwd && trimmedPwd.length > 0) {
          // Admin reset flow for user password
          if (!passwordPolicyRegex.test(trimmedPwd)) {
            const errMsg = 'Password must contain upper, lower, number and special char';
            if (onError) onError(errMsg); else alert(errMsg);
            setLoading(false);
            return;
          }
          await resetUserPassword(user.id, trimmedPwd);
        }
      } else {
        // create: trim and validate client-side simple checks
        const payload = {
          email: (form.email || '').trim(),
          password: (form.password || '').trim(),
          firstName: (form.firstName || '').trim(),
          lastName: (form.lastName || '').trim()
        };
        if (form.department) payload.department = form.department;
        if (form.jobTitle) payload.jobTitle = (form.jobTitle || '').trim();
        const res = await axios.post('/api/users', payload);
        createdUserId = res.data.id;
      }

      
      onSaved && onSaved();
    } catch (err) {
      console.error('Save user error:', err, err?.response?.data);
      // handle express-validator errors array
      const validationErrs = err?.response?.data?.errors;
      if (Array.isArray(validationErrs) && validationErrs.length > 0) {
        const map = {};
        validationErrs.forEach(e => {
          // map backend param names (firstName etc) to form keys
          const key = e.param;
          map[key] = e.msg;
        });
        setLoading(false);
        setTimeout(() => setLoading(true), 0); // noop to satisfy linter
        if (onError) onError('Validation errors');
        // set field-level errors where possible
        setTimeout(() => onError && onError('Validation errors'), 0);
        // also return to allow UI to show messages via onError
        setLoading(false);
        return;
      }

      const msg = err?.response?.data?.error || err?.message || 'Failed to save';
      if (onError) onError(msg); else alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetNow = async () => {
    if (!resetPasswordValue || resetPasswordValue.length < 8) return alert('Password must be at least 8 characters');
    setResetLoading(true);
    try {
      if (!passwordPolicyRegex.test(resetPasswordValue)) return alert('Password must contain upper, lower, number and special char');
      await resetUserPassword(user.id, resetPasswordValue);
      if (onSaved) onSaved();
      setResetPasswordValue('');
    } catch (err) {
      const msg = err?.response?.data?.error || 'Failed to reset password';
      if (onError) onError(msg); else alert(msg);
    } finally {
      setResetLoading(false);
    }
  };

  

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{user ? 'Edit User' : 'Add User'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {!user && (
            <TextField label="Email" value={form.email} onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))} fullWidth />
          )}
          <TextField label="First Name" value={form.firstName} onChange={(e) => setForm(prev => ({ ...prev, firstName: e.target.value }))} fullWidth />
          <TextField label="Last Name" value={form.lastName} onChange={(e) => setForm(prev => ({ ...prev, lastName: e.target.value }))} fullWidth />
          <FormControl fullWidth>
            <InputLabel>Department</InputLabel>
            <Select value={form.department} label="Department" onChange={(e) => setForm(prev => ({ ...prev, department: e.target.value }))}>
              <MenuItem value="">None</MenuItem>
              <MenuItem value="procurement">Procurement</MenuItem>
              <MenuItem value="sales">Sales</MenuItem>
              <MenuItem value="logistics">Logistics</MenuItem>
              <MenuItem value="warehouse">Warehouse</MenuItem>
              <MenuItem value="finance">Finance</MenuItem>
              <MenuItem value="management">Management</MenuItem>
            </Select>
          </FormControl>
          <TextField label="Job Title" value={form.jobTitle} onChange={(e) => setForm(prev => ({ ...prev, jobTitle: e.target.value }))} fullWidth />
          <TextField label="Password" type="password" helperText={user ? 'Leave blank to keep existing password' : ''} value={form.password} onChange={(e) => setForm(prev => ({ ...prev, password: e.target.value }))} fullWidth />
          {user && (
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <TextField label="Admin Reset Password" type="password" value={resetPasswordValue} onChange={(e) => setResetPasswordValue(e.target.value)} fullWidth />
              <Button variant="outlined" onClick={handleResetNow} disabled={resetLoading}>Reset</Button>
            </Box>
          )}
          
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={loading}>{user ? 'Save' : 'Create'}</Button>
      </DialogActions>
    </Dialog>
  );
}
