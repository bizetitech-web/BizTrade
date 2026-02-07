import React, { useEffect, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, CircularProgress, Chip, Avatar, Grid, Divider, IconButton } from '@mui/material';
import { Person, Print } from '@mui/icons-material';
import axios from 'axios';

export default function UserDetailsDialog({ open, onClose, userId }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState([]);

  useEffect(() => {
    if (open && userId) fetchUser();
    else setUser(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId]);

  const fetchUser = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/users/${userId}`);
      setUser(res.data);
      // fetch roles (if available)
      try {
        const rr = await axios.get(`/api/users/${userId}/roles`);
        setRoles(rr.data || []);
      } catch (e) {
        setRoles([]);
      }
    } catch (err) {
      console.error('Failed to load user details', err);
    } finally {
      setLoading(false);
    }
  };

  const renderPrintableHtml = (u, rlist) => {
    // Build roles HTML
    const rolesHtml = (rlist || []).map(r => `<span style="display:inline-block;background:#eef; color:#036; padding:6px 10px; border-radius:999px; margin:2px; font-size:13px; font-weight:600;">${typeof r==='string'?r:(r.name||'')}</span>`).join(' ');
    const avatarHtml = u.avatar_url ? `<img src="${u.avatar_url}" alt="avatar" style="width:96px;height:96px;border-radius:50%;object-fit:cover"/>` : `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 24 24' fill='none' stroke='#ffffff' stroke-width='1.5'><path d='M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5z'></path><path d='M21 21c0-4.971-4.029-9-9-9s-9 4.029-9 9' /></svg>`;

    const lastLogin = u.last_login_at ? new Date(u.last_login_at).toLocaleString() : '—';
    const createdAt = u.created_at ? new Date(u.created_at).toLocaleString() : '—';
    const updatedAt = u.updated_at ? new Date(u.updated_at).toLocaleString() : '—';
    const deletedAt = u.deleted_at ? new Date(u.deleted_at).toLocaleString() : '—';
    const lockedUntil = u.locked_until ? new Date(u.locked_until).toLocaleString() : '—';
    const createdBy = u.created_by ? (u.created_by_name || `#${u.created_by}`) : 'System';
    const today = new Date();
    const formattedToday = today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    return `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>User Profile - Manager</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Inter', sans-serif; color: #333; line-height: 1.5; background-color: #f8fafc; padding: 30px; }
      .pdf-container { max-width: 800px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08); overflow: hidden; }
      .pdf-header { background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); color: white; padding: 32px 40px; border-bottom: 1px solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; }
      .pdf-title { font-size: 28px; font-weight: 700; margin-bottom: 6px; letter-spacing: -0.5px; }
      .pdf-subtitle { font-size: 16px; font-weight: 400; opacity: 0.9; }
      .pdf-content { padding: 40px; }
      .section { margin-bottom: 32px; border-bottom: 1px solid #e2e8f0; padding-bottom: 24px; }
      .section:last-child { border-bottom: none; margin-bottom: 0; }
      .section-title { font-size: 18px; font-weight: 600; color: #1e40af; margin-bottom: 20px; padding-bottom: 8px; border-bottom: 2px solid #3b82f6; display: inline-block; }
      .info-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
      .info-item { display: flex; flex-direction: column; }
      .info-label { font-size: 13px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
      .info-value { font-size: 15px; font-weight: 500; color: #1f2937; padding: 10px 14px; background: #f8fafc; border-radius: 8px; border-left: 4px solid #3b82f6; }
      .status-container { display: flex; flex-wrap: wrap; gap: 12px; }
      .status-badge { display: inline-flex; align-items: center; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: 500; margin-right: 10px; }
      .status-active { background-color: #d1fae5; color: #065f46; }
      .status-inactive { background-color: #fee2e2; color: #991b1b; }
      .status-neutral { background-color: #e0f2fe; color: #075985; }
      .identifier-box { background: #f1f5f9; border-radius: 8px; padding: 20px; border: 1px solid #cbd5e1; }
      .identifier-label { font-size: 14px; font-weight: 600; color: #475569; margin-bottom: 8px; }
      .identifier-value { font-family: 'Monaco', 'Courier New', monospace; font-size: 14px; color: #1e293b; word-break: break-all; }
      .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 13px; color: #64748b; }
      .timestamp { font-size: 13px; color: #6b7280; margin-top: 4px; }
      @media print { body { background: white; padding: 0; } .pdf-container { box-shadow: none; border-radius: 0; } }
    </style>
  </head>
  <body>
    <div class="pdf-container">
      <div class="pdf-header">
        <div>
          <h1 class="pdf-title">User Profile</h1>
          <p class="pdf-subtitle">Employee Information & Account Details</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div style="text-align:right;color:rgba(255,255,255,0.9);font-weight:600">${(u.first_name||'')+' '+(u.last_name||'')}</div>
          <div style="width:96px;height:96px;border-radius:50%;overflow:hidden;background:rgba(255,255,255,0.12);display:flex;align-items:center;justify-content:center">${avatarHtml}</div>
        </div>
      </div>
      <div class="pdf-content">
        <div class="section">
          <h2 class="section-title">Basic Information</h2>
          <div class="info-grid">
            <div class="info-item"><span class="info-label">Department</span><div class="info-value">${u.department || '—'}</div></div>
            <div class="info-item"><span class="info-label">Job Title</span><div class="info-value">${u.job_title || '—'}</div></div>
            <div class="info-item"><span class="info-label">Phone</span><div class="info-value">${u.phone || 'Not provided'}</div></div>
          </div>
        </div>
        <div class="section">
          <h2 class="section-title">Account Status</h2>
          <div class="status-container">
            <span class="status-badge ${u.is_active ? 'status-active' : 'status-inactive'}">${u.is_active ? '✓ Active' : '✗ Inactive'}</span>
            <span class="status-badge ${!u.locked_until ? 'status-neutral' : 'status-inactive'}">${!u.locked_until ? '✓ Not locked' : '✗ Locked'}</span>
            <span class="status-badge ${u.must_change_password ? 'status-inactive' : 'status-active'}">${u.must_change_password ? '✗ Password change required' : '✓ Password OK'}</span>
            <span class="status-badge ${u.is_deleted ? 'status-inactive' : 'status-active'}">${u.is_deleted ? '✗ Deleted' : '✓ Not deleted'}</span>
          </div>
        </div>
        <div class="section">
          <h2 class="section-title">Login Information</h2>
          <div class="info-grid">
            <div class="info-item"><span class="info-label">Last Login</span><div class="info-value">${lastLogin}<div class="timestamp">Most recent access</div></div></div>
            <div class="info-item"><span class="info-label">Login Attempts</span><div class="info-value">${u.login_attempts || 0}</div></div>
            <div class="info-item"><span class="info-label">Locked Until</span><div class="info-value">${lockedUntil}</div></div>
          </div>
        </div>
        <div class="section">
          <h2 class="section-title">Audit Trail</h2>
          <div class="info-grid">
            <div class="info-item"><span class="info-label">Created</span><div class="info-value">${createdAt}<div class="timestamp">By: ${createdBy}</div></div></div>
            <div class="info-item"><span class="info-label">Last Updated</span><div class="info-value">${updatedAt}</div></div>
            <div class="info-item"><span class="info-label">Deleted</span><div class="info-value">${deletedAt}</div></div>
          </div>
        </div>
        <div class="section">
          <h2 class="section-title">System Identifiers</h2>
          <div class="identifier-box">
            <div class="info-item"><span class="identifier-label">ID</span><div class="identifier-value">${u.id || ''}</div></div>
            <div class="info-item" style="margin-top: 15px;"><span class="identifier-label">UUID</span><div class="identifier-value">${u.uuid || ''}</div></div>
          </div>
        </div>
        <div class="footer">
          <p>Document generated on: <strong>${formattedToday}</strong></p>
          <p>This is an automated user profile report. For any discrepancies, contact your system administrator.</p>
        </div>
      </div>
    </div>
    <script>
      window.addEventListener('beforeprint', function() { document.body.classList.add('printing'); });
    </script>
  </body>
  </html>`;
  };

  const handlePrint = () => {
    if (!user) return;
    const html = renderPrintableHtml(user, roles);
    const w = window.open('', '_blank', 'noopener,noreferrer');
    if (!w) return alert('Unable to open print window');
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); }, 300);
  };

  return (
    <Dialog open={!!open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>User details</DialogTitle>
      <DialogContent>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>
        ) : user ? (
          <PaperLike>
            <Grid container spacing={2} sx={{ alignItems: 'center' }}>
              <Grid item>
                <Avatar sx={{ width: 96, height: 96, bgcolor: 'primary.light' }} src={user.avatar_url || ''}>
                  {!user.avatar_url && <Person sx={{ fontSize: 48, color: 'primary.main' }} />}
                </Avatar>
              </Grid>
              <Grid item xs>
                <Typography variant="h6">{(user.first_name || '') + ' ' + (user.last_name || '')}</Typography>
                <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                <Box sx={{ mt: 1 }}>{roles.map(r => <Chip key={r.id || r.name} label={typeof r === 'string' ? r : (r.name || r)} size="small" sx={{ mr: 1 }} />)}</Box>
              </Grid>
            </Grid>

            <Divider sx={{ my: 2 }} />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}><Typography variant="caption">Department</Typography><Typography>{user.department || '-'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Job Title</Typography><Typography>{user.job_title || '-'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Phone</Typography><Typography>{user.phone || '-'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Active</Typography><Typography>{user.is_active ? 'Yes' : 'No'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Last login</Typography><Typography>{user.last_login_at ? new Date(user.last_login_at).toLocaleString() : '-'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Login attempts</Typography><Typography>{user.login_attempts ?? 0}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Locked until</Typography><Typography>{user.locked_until ? new Date(user.locked_until).toLocaleString() : '-'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Must change password</Typography><Typography>{user.must_change_password ? 'Yes' : 'No'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Deleted</Typography><Typography>{user.is_deleted ? 'Yes' : 'No'}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Deleted at / by</Typography><Typography>{user.deleted_at ? new Date(user.deleted_at).toLocaleString() : '-'} {user.deleted_by ? `(by ${user.deleted_by})` : ''}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Created at / by</Typography><Typography>{user.created_at ? new Date(user.created_at).toLocaleString() : '-'} {user.created_by ? `(by ${user.created_by})` : ''}</Typography></Grid>
              <Grid item xs={12} sm={6}><Typography variant="caption">Updated at</Typography><Typography>{user.updated_at ? new Date(user.updated_at).toLocaleString() : '-'}</Typography></Grid>
            </Grid>
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary">Identifiers</Typography>
              <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>ID: {user.id} — UUID: {user.uuid || '-'}</Typography>
            </Box>
          </PaperLike>
        ) : (
          <Typography>No user data</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <IconButton onClick={handlePrint} aria-label="print"><Print /></IconButton>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

// small helper component so we can style container without importing extra file
function PaperLike({ children }) {
  return (
    <Box sx={{ p: 2, borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
      {children}
    </Box>
  );
}
