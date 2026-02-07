import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Paper,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Divider,
  Stack,
  IconButton,
  Grid,
  TextField,
  Checkbox,
  FormControlLabel,
  Tooltip,
  MenuItem,
  Chip,
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import axios from 'axios';

export default function CompanyDetailsDialog({ open, onClose, companyId }) {
  const [company, setCompany] = useState(null);
  const [tab, setTab] = useState(0);
  const printRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState([]);
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [editingAddress, setEditingAddress] = useState(null);
  const [contactForm, setContactForm] = useState({
    salutation: '',
    first_name: '',
    last_name: '',
    position: '',
    email: '',
    phone: '',
    mobile: '',
    department: '',
    notes: '',
    is_primary: false,
  });
  const [addressForm, setAddressForm] = useState({
    address_line1: '',
    address_line2: '',
    city: '',
    state_province: '',
    postal_code: '',
    country_id: undefined,
    is_primary: false,
    is_default_billing: false,
    is_default_shipping: false,
  });

  const formatDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
  };

  const fetchCompany = async () => {
    if (!companyId) {
      setCompany(null);
      return;
    }
    try {
      setLoading(true);
      const r = await axios.get(`/api/companies/${companyId}`);
      setCompany(r.data);
    } catch (err) {
      console.error('Fetch company failed', err);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompany();
    const loadCountries = async () => {
      try {
        const res = await axios.get('/api/countries');
        setCountries(res.data || []);
      } catch (err) {
        console.error('Fetch countries failed', err);
      }
    };
    loadCountries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  if (!open) return null;

  const contacts = company?.contacts || [];
  const addresses = company?.addresses || [];

  const handleSaveContact = async () => {
    const payload = { ...contactForm };
    try {
      if (editingContact?.id) {
        await axios.patch(`/api/companies/${companyId}/contacts/${editingContact.id}`, payload);
      } else {
        await axios.post(`/api/companies/${companyId}/contacts`, payload);
      }
      setContactFormOpen(false);
      await fetchCompany();
    } catch (err) {
      console.error('Save contact failed', err);
      alert('Failed to save contact');
    }
  };

  const handleDeleteContact = async (contact) => {
    if (!window.confirm('Delete this contact?')) return;
    try {
      await axios.delete(`/api/companies/${companyId}/contacts/${contact.id}`);
      await fetchCompany();
    } catch (err) {
      console.error('Delete contact failed', err);
      alert('Failed to delete contact');
    }
  };

  const handleSaveAddress = async () => {
    const payload = { ...addressForm };
    try {
      if (editingAddress?.address_id || editingAddress?.id) {
        const id = editingAddress.address_id || editingAddress.id;
        await axios.patch(`/api/companies/${companyId}/addresses/${id}`, payload);
      } else {
        await axios.post(`/api/companies/${companyId}/addresses`, payload);
      }
      setAddressFormOpen(false);
      await fetchCompany();
    } catch (err) {
      console.error('Save address failed', err);
      alert('Failed to save address');
    }
  };

  const handleDeleteAddress = async (address) => {
    const id = address.address_id || address.id;
    if (!id) return;
    if (!window.confirm('Delete this address?')) return;
    try {
      await axios.delete(`/api/companies/${companyId}/addresses/${id}`);
      await fetchCompany();
    } catch (err) {
      console.error('Delete address failed', err);
      alert('Failed to delete address');
    }
  };

  const loadScript = (url) =>
    new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${url}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve();
      s.onerror = reject;
      document.body.appendChild(s);
    });

  const handleDownload = async () => {
    if (!printRef.current) return;
    try {
      // Load libs for capture and PDF generation
      await loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');

      const source = printRef.current;
      const clone = source.cloneNode(true);
      // Position clone in viewport (invisible) so it lays out correctly for capture
      clone.style.position = 'fixed';
      clone.style.left = '0';
      clone.style.top = '0';
      clone.style.width = `${source.scrollWidth || source.offsetWidth || 900}px`;
      clone.style.maxWidth = '900px';
      clone.style.background = '#fff';
      clone.style.padding = source.style.padding || '24px';
      clone.style.opacity = '0';
      clone.style.visibility = 'hidden';
      clone.style.pointerEvents = 'none';
      document.body.appendChild(clone);

      const canvas = await window.html2canvas(clone, { scale: 2, useCORS: true, scrollY: 0, backgroundColor: '#fff' });
      document.body.removeChild(clone);

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = pdfWidth / imgWidth;
      const pageHeight = pdfHeight / ratio;
      let y = 0;
      let page = 0;
      while (y < imgHeight) {
        const h = Math.min(pageHeight, imgHeight - y);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = imgWidth;
        pageCanvas.height = h;
        const ctx = pageCanvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, y, imgWidth, h, 0, 0, imgWidth, h);
        const imgData = pageCanvas.toDataURL('image/png');
        if (page > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 20, pdfWidth, h * ratio);
        y += h;
        page += 1;
      }
      const name = company?.company_code || company?.legal_name || 'company';
      pdf.save(`${name}.pdf`);
    } catch (err) {
      console.error('PDF generation failed', err);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Company Details</DialogTitle>
      <DialogContent>
        {loading && <Typography sx={{ py: 2 }}>Loading...</Typography>}
        {!loading && !company && <Typography sx={{ py: 2 }}>No data</Typography>}
        {company && (
          <Box sx={{ mt: 1 }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab label="Overview" />
              <Tab label="Contacts" />
              <Tab label="Addresses" />
            </Tabs>
            <Divider sx={{ mb: 2 }} />
            {/* Visible content controlled by tabs */}
            <Box>
              <Paper
                variant="outlined"
                sx={{
                  p: 3,
                  mb: 2,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
                  color: '#e2e8f0',
                  borderColor: 'rgba(255,255,255,0.1)',
                }}
              >
                <Box>
                  <Typography variant="overline" sx={{ color: 'rgba(226,232,240,0.7)' }}>Company</Typography>
                  <Typography variant="h6" sx={{ color: '#f8fafc', mb: 0.5 }}>{company.trading_name || company.legal_name}</Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip label={company.company_code || '-'} size="small" sx={{ bgcolor: '#334155', color: '#e2e8f0' }} />
                    <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.8)' }}>{company.website || 'No website'}</Typography>
                  </Stack>
                </Box>
                <Stack direction="row" spacing={1}>
                  <Chip label={company.company_type || '-'} size="small" color="primary" variant="outlined" sx={{ bgcolor: 'rgba(59,130,246,0.12)', color: '#bfdbfe', borderColor: 'rgba(59,130,246,0.4)' }} />
                  <Chip label={company.status || '-'} size="small" color={company.status === 'active' ? 'success' : 'default'} sx={{ bgcolor: 'rgba(74,222,128,0.14)', color: '#bbf7d0', borderColor: 'rgba(74,222,128,0.3)' }} variant="outlined" />
                </Stack>
              </Paper>

              {tab === 0 && (
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Profile</Typography>
                      <Stack spacing={1.2}>
                        <InfoRow label="Legal Name" value={company.legal_name} />
                        <InfoRow label="Trading Name" value={company.trading_name} />
                        <InfoRow label="Company Code" value={company.company_code} />
                        <InfoRow label="Company Type" value={company.company_type} />
                        <InfoRow label="Status" value={company.status} />
                        <InfoRow label="Active" value={company.is_active ? 'Yes' : 'No'} />
                        <InfoRow label="Approved" value={company.is_approved ? 'Yes' : 'No'} />
                        <InfoRow label="Individual" value={company.is_individual ? 'Yes' : 'No'} />
                        {company.is_individual && (
                          <>
                            <InfoRow label="Date of Birth" value={formatDate(company.date_of_birth)} />
                            <InfoRow label="Gender" value={company.gender} />
                            <InfoRow label="Personal ID Type" value={company.personal_id_type} />
                            <InfoRow label="Personal ID Number" value={company.personal_id_number} />
                            <InfoRow label="Occupation" value={company.occupation} />
                            <InfoRow label="Marital Status" value={company.marital_status} />
                          </>
                        )}
                        <InfoRow label="Year Established" value={company.year_established} />
                        <InfoRow label="Registration No." value={company.business_registration_number} />
                        <InfoRow label="Website" value={company.website} />
                      </Stack>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Finance & Compliance</Typography>
                      <Stack spacing={1.2}>
                        <InfoRow label="Currency" value={company.currency} />
                        <InfoRow label="Tax ID" value={company.tax_id} />
                        <InfoRow label="VAT Number" value={company.vat_number} />
                        <InfoRow label="Tax Registration" value={company.tax_registration} />
                        <InfoRow label="Incoterm" value={company.incoterm_name} />
                        <InfoRow label="Payment Term" value={company.payment_term} />
                      </Stack>
                    </Paper>
                  </Grid>
                </Grid>
              )}
              {tab === 1 && (
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Typography variant="subtitle1">Contacts</Typography>
                    <Button startIcon={<Add />} variant="contained" size="small" onClick={() => {
                      setEditingContact(null);
                      setContactForm({ salutation: '', first_name: '', last_name: '', position: '', email: '', phone: '', mobile: '', department: '', notes: '', is_primary: false });
                      setContactFormOpen(true);
                    }}>Add Contact</Button>
                  </Stack>
                  {contacts.length === 0 && <Typography color="text.secondary">No contacts</Typography>}
                  <TableContainer>
                    <Table size="small">
                      <TableBody>
                        {contacts.map((c) => (
                          <TableRow key={c.id}>
                            <TableCell sx={{ width: '45%' }}>
                              <Typography variant="subtitle2">{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.name || 'Contact'}</Typography>
                              <Typography variant="body2" color="text.secondary">{c.position || c.role || '-'}</Typography>
                              <Typography variant="body2">{c.email || '-'}</Typography>
                              <Typography variant="body2">{c.phone || c.mobile || '-'}</Typography>
                            </TableCell>
                            <TableCell sx={{ width: '35%' }}>
                              <Typography variant="caption" color="text.secondary">Department</Typography>
                              <Typography variant="body2">{c.department || '-'}</Typography>
                              <Typography variant="caption" color="text.secondary">Notes</Typography>
                              <Typography variant="body2">{c.notes || '-'}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Tooltip title="Edit"><IconButton size="small" onClick={() => {
                                setEditingContact(c);
                                setContactForm({
                                  salutation: c.salutation || '',
                                  first_name: c.first_name || '',
                                  last_name: c.last_name || '',
                                  position: c.position || '',
                                  email: c.email || '',
                                  phone: c.phone || '',
                                  mobile: c.mobile || '',
                                  department: c.department || '',
                                  notes: c.notes || '',
                                  is_primary: !!c.is_primary,
                                });
                                setContactFormOpen(true);
                              }}><Edit fontSize="small" /></IconButton></Tooltip>
                              <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => handleDeleteContact(c)}><Delete fontSize="small" /></IconButton></Tooltip>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Paper>
              )}
              {tab === 2 && (
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Typography variant="subtitle1">Addresses</Typography>
                    <Button startIcon={<Add />} variant="contained" size="small" onClick={() => {
                      setEditingAddress(null);
                      setAddressForm({ address_line1: '', address_line2: '', city: '', state_province: '', postal_code: '', country_id: undefined, is_primary: false, is_default_billing: false, is_default_shipping: false });
                      setAddressFormOpen(true);
                    }}>Add Address</Button>
                  </Stack>
                  {addresses.length === 0 && <Typography color="text.secondary">No addresses</Typography>}
                  <TableContainer>
                    <Table size="small">
                      <TableBody>
                        {addresses.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell sx={{ width: '55%' }}>
                              <Typography variant="subtitle2">{a.address_line1}</Typography>
                              <Typography variant="body2">{[a.address_line2, a.city, a.state_province || a.state, a.country_name || a.country].filter(Boolean).join(', ')}</Typography>
                              <Typography variant="body2">{a.postal_code}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" color="text.secondary">Defaults</Typography>
                              <Typography variant="body2">Billing: {a.is_default_billing ? 'Yes' : 'No'} / Shipping: {a.is_default_shipping ? 'Yes' : 'No'}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Tooltip title="Edit"><IconButton size="small" onClick={() => {
                                setEditingAddress(a);
                                setAddressForm({
                                  address_line1: a.address_line1 || '',
                                  address_line2: a.address_line2 || '',
                                  city: a.city || '',
                                  state_province: a.state_province || a.state || '',
                                  postal_code: a.postal_code || '',
                                  country_id: a.country_id || undefined,
                                  is_primary: !!a.is_primary,
                                  is_default_billing: !!a.is_default_billing,
                                  is_default_shipping: !!a.is_default_shipping,
                                });
                                setAddressFormOpen(true);
                              }}><Edit fontSize="small" /></IconButton></Tooltip>
                              <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => handleDeleteAddress(a)}><Delete fontSize="small" /></IconButton></Tooltip>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Paper>
              )}
            </Box>

            {/* Hidden printable area with all sections */}
            <Box
              ref={printRef}
              sx={{ position: 'absolute', left: '-9999px', top: 0, width: '900px', bgcolor: '#fff', p: 3, '& .print-block': { breakInside: 'avoid' } }}
            >
              <Paper
                variant="outlined"
                sx={{
                  p: 3,
                  mb: 3,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
                  color: '#e2e8f0',
                  borderColor: 'rgba(255,255,255,0.1)',
                }}
              >
                <Box>
                  <Typography variant="overline" sx={{ color: 'rgba(226,232,240,0.7)' }}>Company</Typography>
                  <Typography variant="h6" sx={{ color: '#f8fafc', mb: 0.5 }}>{company.trading_name || company.legal_name}</Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip label={company.company_code || '-'} size="small" sx={{ bgcolor: '#334155', color: '#e2e8f0' }} />
                    <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.8)' }}>{company.website || 'No website'}</Typography>
                  </Stack>
                </Box>
                <Stack direction="row" spacing={1}>
                  <Chip label={company.company_type || '-'} size="small" color="primary" variant="outlined" sx={{ bgcolor: 'rgba(59,130,246,0.12)', color: '#bfdbfe', borderColor: 'rgba(59,130,246,0.4)' }} />
                  <Chip label={company.status || '-'} size="small" color={company.status === 'active' ? 'success' : 'default'} sx={{ bgcolor: 'rgba(74,222,128,0.14)', color: '#bbf7d0', borderColor: 'rgba(74,222,128,0.3)' }} variant="outlined" />
                </Stack>
              </Paper>

              <Grid container spacing={2} sx={{ mb: 3 }} className="print-block">
                <Grid item xs={12} md={6}>
                  <Paper variant="outlined" sx={{ p: 2, height: '100%' }} className="print-block">
                    <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Profile</Typography>
                    <Stack spacing={1.2}>
                      <InfoRow label="Legal Name" value={company.legal_name} />
                      <InfoRow label="Trading Name" value={company.trading_name} />
                      <InfoRow label="Company Code" value={company.company_code} />
                      <InfoRow label="Company Type" value={company.company_type} />
                      <InfoRow label="Status" value={company.status} />
                      <InfoRow label="Active" value={company.is_active ? 'Yes' : 'No'} />
                      <InfoRow label="Approved" value={company.is_approved ? 'Yes' : 'No'} />
                      <InfoRow label="Individual" value={company.is_individual ? 'Yes' : 'No'} />
                      {company.is_individual && (
                        <>
                          <InfoRow label="Date of Birth" value={formatDate(company.date_of_birth)} />
                          <InfoRow label="Gender" value={company.gender} />
                          <InfoRow label="Personal ID Type" value={company.personal_id_type} />
                          <InfoRow label="Personal ID Number" value={company.personal_id_number} />
                          <InfoRow label="Occupation" value={company.occupation} />
                          <InfoRow label="Marital Status" value={company.marital_status} />
                        </>
                      )}
                      <InfoRow label="Year Established" value={company.year_established} />
                      <InfoRow label="Registration No." value={company.business_registration_number} />
                      <InfoRow label="Website" value={company.website} />
                    </Stack>
                  </Paper>
                </Grid>
                  <Grid item xs={12} md={6}>
                    <Paper variant="outlined" sx={{ p: 2, height: '100%' }} className="print-block">
                    <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Finance & Compliance</Typography>
                    <Stack spacing={1.2}>
                      <InfoRow label="Currency" value={company.currency} />
                      <InfoRow label="Tax ID" value={company.tax_id} />
                      <InfoRow label="VAT Number" value={company.vat_number} />
                      <InfoRow label="Tax Registration" value={company.tax_registration} />
                      <InfoRow label="Incoterm" value={company.incoterm_name} />
                      <InfoRow label="Payment Term" value={company.payment_term} />
                    </Stack>
                  </Paper>
                </Grid>
              </Grid>

              <Typography variant="h5" gutterBottom className="print-block">Contacts</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3 }} className="print-block">
                {contacts.length === 0 && <Typography color="text.secondary">No contacts</Typography>}
                <TableContainer>
                  <Table size="small">
                    <TableBody>
                      {contacts.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell sx={{ width: '45%' }}>
                            <Typography variant="subtitle2">{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.name || 'Contact'}</Typography>
                            <Typography variant="body2" color="text.secondary">{c.position || c.role || '-'}</Typography>
                            <Typography variant="body2">{c.email || '-'}</Typography>
                            <Typography variant="body2">{c.phone || c.mobile || '-'}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" color="text.secondary">Department</Typography>
                            <Typography variant="body2">{c.department || '-'}</Typography>
                            <Typography variant="caption" color="text.secondary">Notes</Typography>
                            <Typography variant="body2">{c.notes || '-'}</Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>

              <Typography variant="h5" gutterBottom className="print-block">Addresses</Typography>
              <Paper variant="outlined" sx={{ p: 2 }} className="print-block">
                {addresses.length === 0 && <Typography color="text.secondary">No addresses</Typography>}
                <TableContainer>
                  <Table size="small">
                    <TableBody>
                      {addresses.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell sx={{ width: '55%' }}>
                            <Typography variant="subtitle2">{a.address_line1}</Typography>
                            <Typography variant="body2">{[a.address_line2, a.city, a.state_province || a.state, a.country_name || a.country].filter(Boolean).join(', ')}</Typography>
                            <Typography variant="body2">{a.postal_code}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" color="text.secondary">Defaults</Typography>
                            <Typography variant="body2">Billing: {a.is_default_billing ? 'Yes' : 'No'} / Shipping: {a.is_default_shipping ? 'Yes' : 'No'}</Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Stack direction="row" spacing={1} sx={{ mr: 1 }}>
          <Button variant="outlined" onClick={handleDownload} disabled={!company}>Download PDF</Button>
          <Button onClick={onClose}>Close</Button>
        </Stack>
      </DialogActions>

      {/* Contact form dialog */}
      <Dialog open={contactFormOpen} onClose={() => setContactFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingContact ? 'Edit Contact' : 'Add Contact'}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}><TextField fullWidth label="First Name" value={contactForm.first_name} onChange={(e) => setContactForm({ ...contactForm, first_name: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Last Name" value={contactForm.last_name} onChange={(e) => setContactForm({ ...contactForm, last_name: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Phone" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Mobile" value={contactForm.mobile} onChange={(e) => setContactForm({ ...contactForm, mobile: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Position" value={contactForm.position} onChange={(e) => setContactForm({ ...contactForm, position: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Department" value={contactForm.department} onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Notes" value={contactForm.notes} onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })} multiline minRows={2} /></Grid>
            <Grid item xs={12}><FormControlLabel control={<Checkbox checked={contactForm.is_primary} onChange={(e) => setContactForm({ ...contactForm, is_primary: e.target.checked })} />} label="Primary Contact" /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setContactFormOpen(false)}>Cancel</Button>
          <Button onClick={() => handleSaveContact()} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Address form dialog */}
      <Dialog open={addressFormOpen} onClose={() => setAddressFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingAddress ? 'Edit Address' : 'Add Address'}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}><TextField fullWidth label="Address Line 1" value={addressForm.address_line1} onChange={(e) => setAddressForm({ ...addressForm, address_line1: e.target.value })} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Address Line 2" value={addressForm.address_line2} onChange={(e) => setAddressForm({ ...addressForm, address_line2: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="City" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="State/Province" value={addressForm.state_province} onChange={(e) => setAddressForm({ ...addressForm, state_province: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Postal Code" value={addressForm.postal_code} onChange={(e) => setAddressForm({ ...addressForm, postal_code: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                label="Country"
                value={addressForm.country_id ?? 1}
                onChange={(e) => setAddressForm({ ...addressForm, country_id: Number(e.target.value) })}
              >
                {(countries.length ? countries : [{ id: 1, name: 'Default' }]).map((c) => (
                  <MenuItem key={c.id} value={c.id}>{c.name}{c.iso2 ? ` (${c.iso2})` : ''}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <Stack direction="row" spacing={2}>
                <FormControlLabel control={<Checkbox checked={addressForm.is_primary} onChange={(e) => setAddressForm({ ...addressForm, is_primary: e.target.checked })} />} label="Primary" />
                <FormControlLabel control={<Checkbox checked={addressForm.is_default_billing} onChange={(e) => setAddressForm({ ...addressForm, is_default_billing: e.target.checked })} />} label="Default Billing" />
                <FormControlLabel control={<Checkbox checked={addressForm.is_default_shipping} onChange={(e) => setAddressForm({ ...addressForm, is_default_shipping: e.target.checked })} />} label="Default Shipping" />
              </Stack>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddressFormOpen(false)}>Cancel</Button>
          <Button onClick={() => handleSaveAddress()} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}

// Simple labeled row for overview cards
function InfoRow({ label, value }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 0.5 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2" fontWeight={500}>{value || '-'}</Typography>
    </Stack>
  );
}
