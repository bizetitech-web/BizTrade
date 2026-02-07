import React, { useEffect, useState } from 'react';
import { Box, Paper, Typography, TextField, Button, Avatar, IconButton, CircularProgress, Tabs, Tab, Switch, FormControlLabel, Select, MenuItem, List, ListItem, ListItemText, Pagination, Snackbar, Alert, LinearProgress, Dialog, DialogTitle, DialogContent, DialogActions, Slider } from '@mui/material';
import { PhotoCamera, Delete } from '@mui/icons-material';
import axios from 'axios';
import { useAuth } from '../../contexts/AuthContext';
import Cropper from 'react-easy-crop';
import getCroppedImg from './utils/cropImage';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', department: '', job_title: '' });
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const prevObjectUrlRef = React.useRef(null);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [tab, setTab] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);

  // change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwErrors, setPwErrors] = useState({});

  // preferences
  const [prefs, setPrefs] = useState({ theme: 'system', language: 'en', notifications_enabled: true, email_notifications: true });
  const [prefsLoading, setPrefsLoading] = useState(false);

  // login history
  const [history, setHistory] = useState({ rows: [], page: 1, total: 0 });
  const [historyLoading, setHistoryLoading] = useState(false);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [profileErrors, setProfileErrors] = useState({});

  const openSnack = (m, s = 'success') => setSnackbar({ open: true, message: m, severity: s });
  const closeSnack = () => setSnackbar(s => ({ ...s, open: false }));

  // Removed global initial loading spinner — render page immediately and
  // let individual sections show their own loading states where needed.

  // load full profile (user + preferences) from server when auth state changes
  const loadProfile = async () => {
    setInitialLoading(true);
    try {
      const res = await axios.get('/api/profile');
      const svcUser = res.data.user || {};
      const preferences = res.data.preferences || {};
      setForm({
        first_name: svcUser.first_name || '',
        last_name: svcUser.last_name || '',
        phone: svcUser.phone || '',
        department: svcUser.department || '',
        job_title: svcUser.job_title || ''
      });
      setPrefs(preferences || { theme: 'system', language: 'en', notifications_enabled: true, email_notifications: true });
      setAvatarPreview(svcUser.avatar_url || null);
      try { await refreshUser(); } catch (_) {}
    } catch (err) {
      console.error('Failed to load profile', err);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      // populate immediately from auth `user` so UI is responsive
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
        department: user.department || '',
        job_title: user.job_title || ''
      });
      setAvatarPreview(user.avatar_url || null);
      loadProfile();
    }
    else {
      setForm({ first_name: '', last_name: '', phone: '', department: '', job_title: '' });
      setPrefs({ theme: 'system', language: 'en', notifications_enabled: true, email_notifications: true });
      setAvatarPreview(null);
      setHistory({ rows: [], page: 1, total: 0 });
      setInitialLoading(false);
    }
  }, [user]);

  // revoke object url on unmount
  useEffect(() => {
    return () => {
      if (prevObjectUrlRef.current) {
        try { URL.revokeObjectURL(prevObjectUrlRef.current); } catch (e) {}
        prevObjectUrlRef.current = null;
      }
    };
  }, []);

  // helper: resize image file to a blob
  const resizeImageFile = (file, maxSize = 512) => new Promise((resolve, reject) => {
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const ratio = width > height ? maxSize / width : maxSize / height;
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob); else reject(new Error('Failed to resize image'));
        }, file.type || 'image/jpeg', 0.85);
      };
      img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
      img.src = url;
    } catch (e) { reject(e); }
  });

  useEffect(() => {
    loadHistory(1);
  }, []);

  const loadHistory = async (page = 1) => {
    setHistoryLoading(true);
    try {
      const res = await axios.get('/api/profile/login-history', { params: { page, limit: 20 } });
      setHistory({ rows: res.data.rows || [], page: res.data.page || page, total: res.data.total || (res.data.rows || []).length });
    } catch (e) {
      console.error('Failed to load login history', e);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleChange = (k) => (e) => setForm(prev => ({ ...prev, [k]: e.target.value }));

  const handleSave = async () => {
    setLoading(true);
    try {
      // client-side validation
      const fieldErrors = {};
      if (!form.first_name || form.first_name.trim().length === 0) fieldErrors.first_name = 'First name required';
      if (!form.last_name || form.last_name.trim().length === 0) fieldErrors.last_name = 'Last name required';
      // phone: allow empty or simple international format (+, digits, spaces, -)
      if (form.phone && form.phone.trim().length > 0) {
        const phoneRe = /^[+0-9\s\-()]{6,20}$/;
        if (!phoneRe.test(form.phone.trim())) fieldErrors.phone = 'Invalid phone number';
      }
      if (Object.keys(fieldErrors).length > 0) {
        setProfileErrors(fieldErrors);
        setLoading(false);
        return;
      }

      setProfileErrors({});
      // build payload: include required fields, omit empty optional fields
      const payload = {};
      const allowed = ['first_name', 'last_name', 'phone', 'department', 'job_title'];
      for (const k of allowed) {
        const v = form[k];
        if (v === undefined || v === null) continue;
        const trimmed = typeof v === 'string' ? v.trim() : v;
        // first_name and last_name are required; keep empty check handled above
        if ((k === 'first_name' || k === 'last_name') || (trimmed !== '')) payload[k] = trimmed;
      }
      await axios.put('/api/profile', payload);
      await refreshUser();
      openSnack('Profile saved');
    } catch (err) {
      console.error('Save profile failed', err);
      // surface validation errors from backend (express-validator)
      const errs = err?.response?.data?.errors;
      if (Array.isArray(errs)) {
        const map = {};
        errs.forEach(e => { if (e.param) map[e.param] = e.msg; });
        setProfileErrors(map);
        openSnack('Validation errors', 'error');
      } else {
        openSnack(err?.response?.data?.error || 'Failed to save profile', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarSelect = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    // open crop dialog with selected file
    const obj = URL.createObjectURL(f);
    // revoke previous crop src if any
    if (cropSrc) { try { URL.revokeObjectURL(cropSrc); } catch (e) {} }
    setCropSrc(obj);
    setCropDialogOpen(true);
  };

  const handleUploadAvatar = async () => {
    if (!avatarFile) return alert('Select an image first');
    setAvatarLoading(true);
    setAvatarProgress(0);
    try {
      // if avatarFile is a File/Blob from crop flow, use it; otherwise resize selected file
      let fileToUpload = avatarFile;
      if (avatarFile && avatarFile instanceof File === false && avatarFile instanceof Blob) {
        // keep blob
      } else if (avatarFile && avatarFile instanceof File) {
        const resized = await resizeImageFile(avatarFile, 512);
        fileToUpload = resized;
      }
      const fd = new FormData();
      fd.append('avatar', fileToUpload, avatarFile && avatarFile.name ? avatarFile.name : 'avatar.jpg');
      const res = await axios.post('/api/profile/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) setAvatarProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });
      await refreshUser();
      setAvatarFile(null);
      // revoke object url if created earlier
      if (prevObjectUrlRef.current) { try { URL.revokeObjectURL(prevObjectUrlRef.current); } catch (e) {} prevObjectUrlRef.current = null; }
      setAvatarPreview(res.data.avatar || null);
      openSnack('Avatar updated');
    } catch (err) {
      console.error('Upload avatar failed', err);
      // better error messages
      const serverErr = err?.response?.data?.error || (err?.response?.data?.errors ? err.response.data.errors.map(x=>x.msg).join(', ') : null);
      openSnack(serverErr || 'Failed to upload avatar', 'error');
    } finally {
      setAvatarLoading(false);
      setAvatarProgress(0);
    }
  };

  const handleDeleteAvatar = async () => {
    if (!window.confirm('Delete avatar?')) return;
    setAvatarLoading(true);
    try {
      await axios.delete('/api/profile/avatar');
      await refreshUser();
      setAvatarPreview(null);
      openSnack('Avatar deleted');
    } catch (err) {
      console.error('Delete avatar failed', err);
      alert(err?.response?.data?.error || 'Failed to delete avatar');
    } finally {
      setAvatarLoading(false);
    }
  };

  // crop dialog actions
  const onCropComplete = (croppedArea, croppedAreaPixelsArg) => {
    setCroppedAreaPixels(croppedAreaPixelsArg);
  };

  const applyCrop = async () => {
    if (!cropSrc || !croppedAreaPixels) return;
    try {
      const blob = await getCroppedImg(cropSrc, croppedAreaPixels);
      // revoke previous object url for preview
      if (prevObjectUrlRef.current) { try { URL.revokeObjectURL(prevObjectUrlRef.current); } catch (e) {} prevObjectUrlRef.current = null; }
      const previewUrl = URL.createObjectURL(blob);
      prevObjectUrlRef.current = previewUrl;
      setAvatarPreview(previewUrl);
      setAvatarFile(blob);
      setCropDialogOpen(false);
      // revoke cropSrc URL
      try { URL.revokeObjectURL(cropSrc); } catch (e) {}
      setCropSrc(null);
      setCrop({ x: 0, y: 0 }); setZoom(1);
    } catch (e) {
      console.error('Crop failed', e);
      openSnack('Failed to crop image', 'error');
    }
  };

  const cancelCrop = () => {
    if (cropSrc) { try { URL.revokeObjectURL(cropSrc); } catch (e) {} }
    setCropDialogOpen(false);
    setCropSrc(null);
  };

  // change password handlers
  const pwPolicy = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
  const validatePw = () => {
    const e = {};
    if (!currentPassword) e.currentPassword = 'Current password required';
    if (!newPassword) e.newPassword = 'New password required';
    else if (!pwPolicy.test(newPassword)) e.newPassword = 'Password must be 8+ chars, include upper, lower, number, special';
    if (newPassword !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    setPwErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChangePassword = async () => {
    if (!validatePw()) return;
    setPwLoading(true);
    try {
      await axios.post('/api/profile/change-password', { currentPassword, newPassword });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      openSnack('Password changed');
    } catch (err) {
      console.error('Change password failed', err);
      const msg = err?.response?.data?.error || (err?.response?.data?.errors ? err.response.data.errors.map(x=>x.msg).join(', ') : 'Failed to change password');
      openSnack(msg, 'error');
    } finally {
      setPwLoading(false);
    }
  };

  // preferences save
  const savePreferences = async () => {
    setPrefsLoading(true);
    try {
      await axios.put('/api/profile/preferences', prefs);
      openSnack('Preferences saved');
    } catch (err) {
      console.error('Save prefs failed', err);
      openSnack('Failed to save preferences', 'error');
    } finally {
      setPrefsLoading(false);
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">My Profile</Typography>
        <Typography variant="body2" color="text.secondary">View and update your personal details, preferences and password.</Typography>
      </Box>

      <Paper sx={{ p: 1, mb: 2 }}>
        <Tabs value={tab} onChange={(e, v) => setTab(v)} aria-label="Profile tabs">
          <Tab label="Details" />
          <Tab label="Preferences" />
          <Tab label="Login History" />
          <Tab label="Change Password" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Paper sx={{ p: 3, mb: 3, display: 'flex', gap: 3, alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 220 }}>
            <Avatar src={avatarPreview || ''} sx={{ width: 160, height: 160, mb: 1 }} />
            <input accept="image/*" style={{ display: 'none' }} id="avatar-file" type="file" aria-label="Select avatar file" onChange={handleAvatarSelect} />
            <label htmlFor="avatar-file">
              <IconButton color="primary" component="span" aria-label="Select avatar"><PhotoCamera /></IconButton>
            </label>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button variant="contained" onClick={handleUploadAvatar} disabled={avatarLoading || !avatarFile}>{avatarLoading ? <CircularProgress size={20} /> : 'Upload'}</Button>
              <Button variant="outlined" color="error" onClick={handleDeleteAvatar} disabled={avatarLoading}>{avatarLoading ? <CircularProgress size={20} /> : <Delete />}</Button>
            </Box>
            {avatarProgress > 0 && <Box sx={{ width: '100%', mt: 1 }}><LinearProgress variant="determinate" value={avatarProgress} aria-label="Upload progress" /></Box>}
          </Box>

          <Box sx={{ flex: 1 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="First Name" value={form.first_name} onChange={handleChange('first_name')} fullWidth error={!!profileErrors.first_name} helperText={profileErrors.first_name || ''} />
              <TextField label="Last Name" value={form.last_name} onChange={handleChange('last_name')} fullWidth error={!!profileErrors.last_name} helperText={profileErrors.last_name || ''} />
              <TextField label="Phone" value={form.phone} onChange={handleChange('phone')} fullWidth error={!!profileErrors.phone} helperText={profileErrors.phone || ''} />
              <TextField
                select
                label="Department"
                value={form.department}
                onChange={handleChange('department')}
                fullWidth
                error={!!profileErrors.department}
                helperText={profileErrors.department || ''}
              >
                {['procurement','sales','logistics','warehouse','finance','management','admin'].map(d => (
                  <MenuItem key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</MenuItem>
                ))}
              </TextField>
              <TextField label="Job Title" value={form.job_title} onChange={handleChange('job_title')} fullWidth sx={{ gridColumn: '1 / -1' }} error={!!profileErrors.job_title} helperText={profileErrors.job_title || ''} />
            </Box>

            <Box sx={{ mt: 2, display: 'flex', gap: 2 }}>
              <Button variant="contained" onClick={handleSave} disabled={loading}>{loading ? <CircularProgress size={20} /> : 'Save'}</Button>
              <Button variant="outlined" onClick={() => { setForm({ first_name: user?.first_name || '', last_name: user?.last_name || '', phone: user?.phone || '', department: user?.department || '', job_title: user?.job_title || '' }); }}>Reset</Button>
            </Box>
          </Box>
        </Paper>
      )}

      <Dialog open={cropDialogOpen} onClose={cancelCrop} maxWidth="sm" fullWidth aria-labelledby="crop-dialog-title">
        <DialogTitle id="crop-dialog-title">Crop avatar</DialogTitle>
        <DialogContent sx={{ height: 400, position: 'relative' }}>
          {cropSrc && (
            <Box sx={{ position: 'relative', width: '100%', height: 360, bgcolor: '#333' }}>
              <Cropper
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </Box>
          )}
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption">Zoom</Typography>
            <Slider min={1} max={3} step={0.1} value={zoom} onChange={(e, v) => setZoom(v)} aria-label="zoom" />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelCrop}>Cancel</Button>
          <Button variant="contained" onClick={applyCrop}>Apply</Button>
        </DialogActions>
      </Dialog>

      {tab === 1 && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <FormControlLabel control={<Switch checked={prefs.notifications_enabled} onChange={(e) => setPrefs(p => ({ ...p, notifications_enabled: e.target.checked }))} />} label="Notifications enabled" />
            <FormControlLabel control={<Switch checked={prefs.email_notifications} onChange={(e) => setPrefs(p => ({ ...p, email_notifications: e.target.checked }))} />} label="Email notifications" />
            <Box>
              <Typography variant="caption">Theme</Typography>
              <Select fullWidth value={prefs.theme} onChange={(e) => setPrefs(p => ({ ...p, theme: e.target.value }))}>
                <MenuItem value="light">Light</MenuItem>
                <MenuItem value="dark">Dark</MenuItem>
                <MenuItem value="system">System</MenuItem>
              </Select>
            </Box>
            <Box>
              <Typography variant="caption">Language</Typography>
              <Select fullWidth value={prefs.language} onChange={(e) => setPrefs(p => ({ ...p, language: e.target.value }))}>
                <MenuItem value="en">English</MenuItem>
                <MenuItem value="es">Spanish</MenuItem>
              </Select>
            </Box>
          </Box>
          <Box sx={{ mt: 2 }}>
            <Button variant="contained" onClick={savePreferences} disabled={prefsLoading}>{prefsLoading ? <CircularProgress size={20} /> : 'Save preferences'}</Button>
          </Box>
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Login History</Typography>
          <List>
            {historyLoading ? <CircularProgress /> : history.rows.map((h) => (
              <ListItem key={h.id} divider>
                <ListItemText primary={new Date(h.created_at).toLocaleString()} secondary={`${h.ip} — ${h.user_agent || ''}`} />
              </ListItem>
            ))}
          </List>
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Pagination count={Math.max(1, Math.ceil((history.total || 0) / 20))} page={history.page} onChange={(e, p) => loadHistory(p)} />
          </Box>
        </Paper>
      )}

      {tab === 3 && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6">Change Password</Typography>
          <Box sx={{ display: 'grid', gap: 2, mt: 2, width: 480 }}>
            <TextField label="Current password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} error={!!pwErrors.currentPassword} helperText={pwErrors.currentPassword || ''} fullWidth />
            <TextField label="New password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} error={!!pwErrors.newPassword} helperText={pwErrors.newPassword || ''} fullWidth />
            <TextField label="Confirm new password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} error={!!pwErrors.confirmPassword} helperText={pwErrors.confirmPassword || ''} fullWidth />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button variant="contained" onClick={handleChangePassword} disabled={pwLoading}>{pwLoading ? <CircularProgress size={20} /> : 'Change password'}</Button>
              <Button variant="outlined" onClick={() => { setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPwErrors({}); }}>Reset</Button>
            </Box>
          </Box>
        </Paper>
      )}

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={closeSnack}>
        <Alert onClose={closeSnack} severity={snackbar.severity} sx={{ width: '100%' }}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}
