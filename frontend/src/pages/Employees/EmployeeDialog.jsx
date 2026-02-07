import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Grid, FormControl, InputLabel, Select, MenuItem, Typography, Divider, Box, CircularProgress } from '@mui/material';
import axios from 'axios';

export default function EmployeeDialog({ open, onClose, employee, onSaved, onError }) {
  const [form, setForm] = useState({ employee_id: '', first_name: '', last_name: '', email: '', phone: '', mobile: '', department: '', job_title: '', employment_type: 'full_time', hire_date: '', termination_date: '', manager_id: null, salary: '', currency_id: null, user_id: '', is_active: true, is_deleted: false });
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [currencies, setCurrencies] = useState([]);
  const [employeesList, setEmployeesList] = useState([]);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [errors, setErrors] = useState({});
  const [createUser, setCreateUser] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (open) {
      loadUsers();
      loadExtras();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadExtras = async () => {
    setLoadingExtras(true);
    try {
      // prefer direct backend in dev to avoid Vite proxy 404 noise
      const isViteDev = typeof window !== 'undefined' && window.location && window.location.port === '5173';
      const base = isViteDev ? 'http://localhost:5000' : '';
      const cres = await axios.get(`${base}/api/currencies?limit=100`).catch(() => ({ data: [] }));
      const eres = await axios.get(`${base}/api/employees?limit=100`).catch(() => ({ data: [] }));
      setCurrencies(cres.data || []);
      // map employees for manager select
      setEmployeesList((eres.data || []).map(e => ({ id: e.id, label: `${e.employee_id} — ${e.first_name || ''} ${e.last_name || ''}` })));
    } catch (e) {
      setCurrencies([]);
      setEmployeesList([]);
    } finally {
      setLoadingExtras(false);
    }
  };

  useEffect(() => {
    if (employee) {
      // map employee props into form; identity fields may come from linked user
      setForm(prev => ({ ...prev, ...employee, user_id: employee.user_id || '', is_active: employee.is_active ?? true, is_deleted: employee.is_deleted ?? false }));
    } else {
      setForm({ employee_id: '', first_name: '', last_name: '', email: '', phone: '', mobile: '', department: '', job_title: '', employment_type: 'full_time', hire_date: '', termination_date: '', manager_id: null, salary: '', currency_id: null, user_id: '', is_active: true, is_deleted: false });
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee]);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await axios.get('/api/users?limit=100');
      setUsers(res.data || []);
    } catch (e) {
      setUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleChange = (k) => (e) => setForm(prev => ({ ...prev, [k]: e.target.value }));
  const handleToggle = (k) => (e) => setForm(prev => ({ ...prev, [k]: e.target.checked }));

  const validate = () => {
    const errs = {};
    if (!form.employee_id || !String(form.employee_id).trim()) errs.employee_id = 'Employee ID is required';
    if (!form.job_title || !String(form.job_title).trim()) errs.job_title = 'Job title is required';
    if (!form.department || !String(form.department).trim()) errs.department = 'Department is required';
    if (!form.hire_date || !String(form.hire_date).trim()) errs.hire_date = 'Hire date is required';
    if (!form.currency_id) errs.currency_id = 'Currency is required';
    if (createUser) {
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Valid email is required to create user';
      if (!password || password.length < 8) errs.password = 'Password (min 8 chars) is required to create user';
      if (!form.first_name || !String(form.first_name).trim()) errs.first_name = 'First name is required to create user';
      if (!form.last_name || !String(form.last_name).trim()) errs.last_name = 'Last name is required to create user';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (!employee || !employee.id) {
        // creating new employee
        if (createUser) {
          const payload = { user: { email: form.email, password, first_name: form.first_name, last_name: form.last_name, phone: form.phone }, employee: { employee_id: form.employee_id, department: form.department, job_title: form.job_title, employment_type: form.employment_type, hire_date: form.hire_date, termination_date: form.termination_date, manager_id: form.manager_id, salary: form.salary, currency_id: form.currency_id, work_location: form.work_location, government_id: form.government_id, tax_id: form.tax_id, bank_account_number: form.bank_account_number, bank_name: form.bank_name, is_active: form.is_active, is_deleted: form.is_deleted } };
          await axios.post('/api/employees/with-user', payload);
        } else {
          const payload = { ...form };
          await axios.post('/api/employees', payload);
        }
      } else {
        // updating existing employee: send only employee-specific columns (avoid sending identity fields)
        const allowed = ['user_id','employee_id','department','job_title','employment_type','hire_date','termination_date','manager_id','salary','currency_id','work_location','government_id','tax_id','bank_account_number','bank_name'];
        const payload = {};
        for (const k of allowed) {
          if (form[k] !== undefined) {
            let val = form[k];
            if (val === '') val = null;
            if (['manager_id','currency_id'].includes(k) && typeof val === 'string' && /^\d+$/.test(val)) val = parseInt(val,10);
            if (k === 'salary' && val !== null && val !== undefined) val = Number(val);
            payload[k] = val;
          }
        }
        await axios.put(`/api/employees/${employee.id}`, payload);
      }
      onSaved && onSaved();
    } catch (err) {
      console.error('Save employee error', err);
      onError && onError(err?.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{employee ? 'Edit Employee' : 'Add Employee'}</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 1 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Identity</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}><TextField label="First Name" fullWidth size="small" value={form.first_name} onChange={handleChange('first_name')} sx={{ minWidth: { xs: '100%', sm: 220 } }} /></Grid>
            <Grid item xs={12} sm={6}><TextField label="Last Name" fullWidth size="small" value={form.last_name} onChange={handleChange('last_name')} sx={{ minWidth: { xs: '100%', sm: 220 } }} /></Grid>
            <Grid item xs={12} sm={6}><TextField label="Email" fullWidth size="small" value={form.email} onChange={handleChange('email')} sx={{ minWidth: { xs: '100%', sm: 300 } }} /></Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" sx={{ minWidth: { xs: '100%', sm: 260 } }}>
                <InputLabel id="user-link-label">Link to User</InputLabel>
                <Select labelId="user-link-label" label="Link to User" value={form.user_id || ''} onChange={handleChange('user_id')}> 
                  <MenuItem value="">(none)</MenuItem>
                  {loadingUsers ? <MenuItem disabled>Loading...</MenuItem> : users.map(u => (
                    <MenuItem key={u.id} value={u.id}>{u.email} — {u.first_name} {u.last_name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <FormControl>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={createUser} onChange={(e) => setCreateUser(e.target.checked)} />
                  <span>Create linked user</span>
                </label>
              </FormControl>
              {createUser && (
                <TextField type="password" label="Password" fullWidth size="small" value={password} onChange={(e) => setPassword(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 220 } }} error={!!errors.password} helperText={errors.password} />
              )}
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Job</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}><TextField label="Employee ID" fullWidth size="small" value={form.employee_id} onChange={handleChange('employee_id')} error={!!errors.employee_id} helperText={errors.employee_id} sx={{ minWidth: { xs: '100%', sm: 220 } }} /></Grid>
            <Grid item xs={12} sm={6}><TextField label="Job Title" fullWidth size="small" value={form.job_title} onChange={handleChange('job_title')} error={!!errors.job_title} helperText={errors.job_title} sx={{ minWidth: { xs: '100%', sm: 260 } }} /></Grid>
            <Grid item xs={12} sm={4}><FormControl fullWidth size="small" error={!!errors.department} sx={{ minWidth: { xs: '100%', sm: 220 } }}><InputLabel>Department</InputLabel><Select value={form.department} label="Department" onChange={handleChange('department')}><MenuItem value="">(none)</MenuItem><MenuItem value="procurement">Procurement</MenuItem><MenuItem value="sales">Sales</MenuItem><MenuItem value="logistics">Logistics</MenuItem><MenuItem value="warehouse">Warehouse</MenuItem><MenuItem value="finance">Finance</MenuItem><MenuItem value="management">Management</MenuItem><MenuItem value="operations">Operations</MenuItem></Select></FormControl></Grid>
            <Grid item xs={12} sm={4}><FormControl fullWidth size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}><InputLabel>Employment Type</InputLabel><Select value={form.employment_type} label="Employment Type" onChange={handleChange('employment_type')}><MenuItem value="full_time">Full-time</MenuItem><MenuItem value="part_time">Part-time</MenuItem><MenuItem value="contract">Contract</MenuItem><MenuItem value="temporary">Temporary</MenuItem></Select></FormControl></Grid>
            <Grid item xs={12} sm={4}><TextField type="date" label="Hire Date" InputLabelProps={{ shrink: true }} fullWidth size="small" value={form.hire_date || ''} onChange={handleChange('hire_date')} error={!!errors.hire_date} helperText={errors.hire_date} sx={{ minWidth: { xs: '100%', sm: 220 } }} /></Grid>
            <Grid item xs={12} sm={4}><FormControl fullWidth size="small" error={!!errors.currency_id} sx={{ minWidth: { xs: '100%', sm: 220 } }}><InputLabel>Currency</InputLabel><Select value={form.currency_id || ''} label="Currency" onChange={handleChange('currency_id')}>
              <MenuItem value="">(select)</MenuItem>
              {loadingExtras ? <MenuItem disabled>Loading...</MenuItem> : currencies.map(c => (
                <MenuItem key={c.id} value={c.id}>{c.code} — {c.name}</MenuItem>
              ))}
            </Select></FormControl></Grid>
            <Grid item xs={12} sm={4}><FormControl fullWidth size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}><InputLabel>Work Location</InputLabel><Select value={form.work_location || 'head_office'} label="Work Location" onChange={handleChange('work_location')}><MenuItem value="head_office">Head office</MenuItem><MenuItem value="remote">Remote</MenuItem><MenuItem value="hybrid">Hybrid</MenuItem><MenuItem value="branch">Branch</MenuItem></Select></FormControl></Grid>
            <Grid item xs={12} sm={4}><FormControl fullWidth size="small" sx={{ minWidth: { xs: '100%', sm: 260 } }}><InputLabel>Manager</InputLabel><Select value={form.manager_id || ''} label="Manager" onChange={handleChange('manager_id')}>
              <MenuItem value="">(none)</MenuItem>
              {loadingExtras ? <MenuItem disabled>Loading...</MenuItem> : employeesList.map(m => (
                <MenuItem key={m.id} value={m.id}>{m.label}</MenuItem>
              ))}
            </Select></FormControl></Grid>
            
          </Grid>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Contact & Payroll</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}><TextField label="Phone" fullWidth size="small" value={form.phone} onChange={handleChange('phone')} /></Grid>
            <Grid item xs={12} sm={4}><TextField label="Mobile" fullWidth size="small" value={form.mobile} onChange={handleChange('mobile')} /></Grid>
            <Grid item xs={12} sm={4}><TextField label="Salary" type="number" inputProps={{ step: '0.01' }} fullWidth size="small" value={form.salary} onChange={handleChange('salary')} /></Grid>
            <Grid item xs={12} sm={4}><TextField label="Government ID" fullWidth size="small" value={form.government_id || ''} onChange={handleChange('government_id')} /></Grid>
            <Grid item xs={12} sm={4}><TextField label="Tax ID" fullWidth size="small" value={form.tax_id || ''} onChange={handleChange('tax_id')} /></Grid>
            <Grid item xs={12} sm={4}><TextField label="Bank Account" fullWidth size="small" value={form.bank_account_number || ''} onChange={handleChange('bank_account_number')} /></Grid>
            <Grid item xs={12} sm={6}><TextField label="Bank Name" fullWidth size="small" value={form.bank_name || ''} onChange={handleChange('bank_name')} /></Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>{saving ? <CircularProgress size={18} /> : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  );
}
