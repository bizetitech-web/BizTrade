import React, { useEffect, useState, useRef } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Avatar, Tabs, Tab, Grid, Paper, Chip, Stack, Divider, IconButton, Table, TableBody, TableRow, TableCell, TableContainer } from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import WorkIcon from '@mui/icons-material/Work';
import BusinessIcon from '@mui/icons-material/Business';
import GetAppIcon from '@mui/icons-material/GetApp';
import PrintIcon from '@mui/icons-material/Print';
import RefreshIcon from '@mui/icons-material/Refresh';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import axios from 'axios';
import EmployeeAddresses from './EmployeeAddresses';
import EmployeeContacts from './EmployeeContacts';
import EmployeeLeaves from './EmployeeLeaves';

export default function EmployeeDetailsDialog({ open, onClose, employeeId }) {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!employeeId) return setEmployee(null);
    setLoading(true);
    axios.get(`/api/employees/${employeeId}`).then(res => setEmployee(res.data)).catch(() => setEmployee(null)).finally(() => setLoading(false));
  }, [employeeId]);

  const handlePrint = () => {
    const html = renderPrintable(employee || {});
    const w = window.open('', '_blank');
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  if (!employee && !loading) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Employee Details</DialogTitle>
      <DialogContent>
        {employee && (
          <EmployeeTabs employee={employee} setEmployee={setEmployee} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={handlePrint} disabled={!employee}>Print</Button>
      </DialogActions>
    </Dialog>
  );
}

const renderPrintable = (e) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Employee</title><style>body{font-family:Inter,Arial;padding:20px} .header{display:flex;align-items:center;gap:16px} .avatar{width:96px;height:96px;border-radius:50%;background:#eee;display:flex;align-items:center;justify-content:center;font-size:36px;color:#333} .box{margin-top:16px}</style></head><body><div class="header"><div class="avatar">${(e.first_name||'')[0]||''}</div><div><h1>${e.first_name||''} ${e.last_name||''}</h1><div>${e.job_title||''} • ${e.department||''}</div><div>${e.email||''} • ${e.phone||''}</div></div></div><div class="box">ID: ${e.employee_id||''} • Hired: ${e.hire_date||''}</div></body></html>`;

function EmployeeTabs({ employee, setEmployee }) {
  function loadScript(url) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${url}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve();
      s.onerror = (e) => reject(e);
      document.body.appendChild(s);
    });
  }

  const printRef = useRef(null);
  const [manager, setManager] = useState(null);
  const [tab, setTab] = useState(0);

  const handleChange = (e, v) => setTab(v);

  const fmtDate = (v) => {
    if (!v) return '—';
    try { return new Date(v).toLocaleDateString(); } catch (e) { return v; }
  };

  useEffect(() => {
    let mounted = true;
    async function fetchManager() {
      if (!employee || !employee.manager_id) return setManager(null);
      try {
        // try users endpoint first
        const u = await axios.get(`/api/users/${employee.manager_id}`);
        if (mounted && u.data) return setManager({ id: u.data.id, name: `${u.data.first_name || ''} ${u.data.last_name || ''}`.trim(), type: 'user', email: u.data.email });
      } catch (e) {
        try {
          const r = await axios.get(`/api/employees/${employee.manager_id}`);
          if (mounted && r.data) return setManager({ id: r.data.id, name: `${r.data.first_name || ''} ${r.data.last_name || ''}`.trim(), type: 'employee' });
        } catch (err) {
          // ignore
        }
      }
      if (mounted) setManager(null);
    }
    fetchManager();
    return () => { mounted = false; };
  }, [employee]);

  const downloadEmployeePDF = async (emp) => {
    if (!printRef.current) return;
    const html2canvasUrl = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    const jspdfUrl = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
    try {
      await loadScript(html2canvasUrl);
      await loadScript(jspdfUrl);

      const canvas = await window.html2canvas(printRef.current, { scale: 2 });
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = pdfWidth / imgWidth;
      const pageCanvasHeight = Math.floor(pdfHeight / ratio);

      // Slice long canvas into page-sized pieces
      let y = 0;
      let page = 0;
      while (y < imgHeight) {
        const h = Math.min(pageCanvasHeight, imgHeight - y);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = imgWidth;
        pageCanvas.height = h;
        const ctx = pageCanvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, y, imgWidth, h, 0, 0, imgWidth, h);
        const imgData = pageCanvas.toDataURL('image/png');
        const w = pdfWidth;
        const hPts = h * ratio;
        if (page > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 20, w, hPts);
        y += h;
        page++;
      }

      const name = emp.employee_id || emp.uuid || 'employee';
      pdf.save(`${name}.pdf`);
    } catch (err) {
      console.error('PDF generation failed', err);
      alert('Failed to generate PDF. Please try using Print as a fallback.');
    }
  };

  const refreshEmployee = async () => {
    try {
      const r = await axios.get(`/api/employees/${employee.id}`);
      if (r.data && setEmployee) setEmployee(r.data);
    } catch (err) {
      console.error('refresh failed', err);
    }
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tab} onChange={handleChange} aria-label="employee tabs">
          <Tab label="Overview" />
          <Tab label="Addresses" />
          <Tab label="Contacts" />
          <Tab label="Leaves" />
          <Tab label="Attendance" />
        </Tabs>
      </Box>

      {tab === 0 && (
        <Box sx={{ pt: 2 }}>
          <Paper ref={printRef} elevation={6} sx={{ overflow: 'hidden', borderRadius: 2 }}>
            <Box sx={{ background: 'linear-gradient(135deg,#0f172a 0%,#1e3c72 60%,#2a5298 100%)', color: 'white', px: 4, py: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar sx={{ width: 84, height: 84, bgcolor: 'primary.main', fontSize: 32 }}>{(employee.first_name||'')[0]}</Avatar>
                  <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700 }}>{employee.first_name} {employee.last_name}</Typography>
                    <Typography variant="subtitle1" sx={{ opacity: 0.9 }}>{employee.job_title || '—'}</Typography>
                    <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center' }}>
                      <IconButton size="small" sx={{ color: 'white' }} onClick={() => employee.email && (window.location.href = `mailto:${employee.email}`)}>
                        <EmailIcon />
                      </IconButton>
                      <Typography variant="body2" sx={{ color: 'white', opacity: 0.95 }}>{employee.email || '—'}</Typography>

                      <IconButton size="small" sx={{ color: 'white', ml: 1 }} onClick={() => employee.phone && window.open(`tel:${employee.phone}`)}>
                        <PhoneIcon />
                      </IconButton>
                      <Typography variant="body2" sx={{ color: 'white', opacity: 0.95 }}>{employee.phone || '—'}</Typography>

                      <Typography variant="body2" sx={{ ml: 2, opacity: 0.9 }}>{employee.department || ''}</Typography>
                    </Stack>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  {manager && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Avatar sx={{ width: 56, height: 56, bgcolor: 'secondary.main', cursor: 'pointer' }} onClick={() => {
                        const url = manager.type === 'user' ? `/users/${manager.id}` : `/employees/${manager.id}`;
                        window.open(url, '_blank');
                      }}>{(manager.name||'')[0]}</Avatar>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{manager.name}</Typography>
                        <Typography variant="caption" sx={{ opacity: 0.85 }}>{manager.email || ''}</Typography>
                      </Box>
                    </Box>
                  )}

                  <Chip label="EMPLOYEE RECORD - CONFIDENTIAL" sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: 'white', borderRadius: '40px', px: 2 }} />
                </Box>
              </Box>
            </Box>

            <Box sx={{ p: 3 }}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems="flex-start">
                <Box sx={{ width: { xs: '100%', md: '32%' } }}>
                  <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8fafc', mb: 2 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase', fontWeight: 700 }}>Status</Typography>
                    <Box sx={{ mt: 1 }}>
                      <Chip label={employee.is_deleted ? 'Deleted' : (employee.is_active ? 'Active' : 'Inactive')} color={employee.is_deleted ? 'error' : 'default'} />
                    </Box>
                  </Paper>

                  <TableContainer component={Paper} variant="outlined" sx={{ mt: 1, bgcolor: '#f8fafc' }}>
                    <Table size="small">
                      <TableBody>
                        <TableRow>
                          <TableCell sx={{ width: '40%', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Employment</TableCell>
                          <TableCell>{employee.employment_type || '—'}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Location</TableCell>
                          <TableCell>{employee.work_location || '—'}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Manager</TableCell>
                          <TableCell>{manager?.name || employee.manager_id || '—'}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Salary</TableCell>
                          <TableCell>{employee.salary ? `$${Number(employee.salary).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>

                <Box sx={{ width: { xs: '100%', md: '68%' } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">Professional Summary</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button variant="contained" startIcon={<GetAppIcon />} onClick={() => downloadEmployeePDF(employee)}>Download</Button>
                      <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => handlePrint()}>Print</Button>
                      <Button variant="text" startIcon={<RefreshIcon />} onClick={() => refreshEmployee()}>Refresh</Button>
                    </Stack>
                  </Stack>

                  <Paper variant="outlined" sx={{ p: 2, mt: 1, mb: 2 }}>
                    <Typography variant="body2">{employee.bio || `${employee.job_title || ''} at ${employee.department || ''}` || 'No summary available.'}</Typography>
                  </Paper>

                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={12} sm={6}>
                      <TableContainer component={Paper} variant="outlined" sx={{ p: 0, bgcolor: '#f8fafc' }}>
                        <Table size="small">
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ width: '40%', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Hired</TableCell>
                              <TableCell>{fmtDate(employee.hire_date)}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Terminated</TableCell>
                              <TableCell>{fmtDate(employee.termination_date)}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Employee ID</TableCell>
                              <TableCell>{employee.employee_id || employee.uuid || '—'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <TableContainer component={Paper} variant="outlined" sx={{ p: 0, bgcolor: '#f8fafc' }}>
                        <Table size="small">
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ width: '40%', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Department</TableCell>
                              <TableCell>{employee.department || '—'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Job Title</TableCell>
                              <TableCell>{employee.job_title || '—'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>Created</TableCell>
                              <TableCell>{fmtDate(employee.created_at)}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Grid>
                  </Grid>

                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase', fontWeight: 700 }}>Notes</Typography>
                    <Typography sx={{ mt: 1 }} className={!employee.bio ? 'empty-value' : ''}>{employee.notes || employee.bio || '—'}</Typography>
                  </Paper>
                </Box>
              </Stack>
            </Box>
          </Paper>
        </Box>
      )}

      {tab === 1 && (
        <Box sx={{ pt: 2 }}>
          <EmployeeAddresses employeeId={employee.id} />
        </Box>
      )}

      {tab === 2 && (
        <Box sx={{ pt: 2 }}>
          <EmployeeContacts employeeId={employee.id} />
        </Box>
      )}

      {tab === 3 && (
        <Box sx={{ pt: 2 }}>
          <EmployeeLeaves employeeId={employee.id} />
        </Box>
      )}

      {tab === 4 && (
        <Box sx={{ pt: 2 }}>
          <Typography variant="subtitle1">Attendance</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>Attendance management will be available here soon.</Typography>
        </Box>
      )}
    </Box>
  );
}
