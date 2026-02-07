import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  TextField,
  Select,
  MenuItem,
  Menu,
  FormControl,
  InputLabel,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  MoreVert,
  Search,
  FilterList,
  Business,
  LocalShipping,
  People,
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import CompanyDetailsDialog from './CompanyDetailsDialog';

const companyTypeColors = {
  customer: 'success',
  supplier: 'warning',
  carrier: 'info',
  both: 'primary',
  individual: 'secondary',
  operator: 'info',
  owner: 'primary',
  other: 'default',
};

const statusColors = {
  active: 'success',
  prospect: 'info',
  suspended: 'warning',
  inactive: 'error',
};

function Companies() {
  const [filters, setFilters] = useState({
    companyType: '',
    status: '',
    search: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [selectedCompanyForView, setSelectedCompanyForView] = useState(null);
  
  const queryClient = useQueryClient();

  // Fetch companies
  const { data, isLoading, error } = useQuery({
    queryKey: ['companies', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.companyType) params.append('companyType', filters.companyType);
      if (filters.status) params.append('status', filters.status);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/companies?${params}`);
      return response.data;
    },
  });

  // Fetch companies summary for stats cards
  const { data: summary } = useQuery({
    queryKey: ['companiesSummary'],
    queryFn: async () => {
      const res = await axios.get('/api/companies/summary');
      return res.data;
    },
    staleTime: 30000,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id) => axios.delete(`/api/companies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['companies']);
    },
  });
  const columns = [
    {
      field: 'company_code',
      headerName: 'Code',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'legal_name',
      headerName: 'Company Name',
      flex: 1,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium">
            {params.row.trading_name || params.value}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            {params.value}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'company_type',
      headerName: 'Type',
      width: 130,
      valueGetter: (params) => {
        const row = params?.row || {};
        return row.company_type || row.companyType || params?.value || '-';
      },
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          color={companyTypeColors[params.value] || 'default'}
          variant="outlined"
        />
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          color={statusColors[params.value] || 'default'}
          variant="filled"
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params) => {
        const ActionMenu = () => {
          const [anchor, setAnchor] = React.useState(null);
          const open = Boolean(anchor);
          const handleOpen = (ev) => setAnchor(ev.currentTarget);
          const handleClose = () => setAnchor(null);
          return (
            <>
              <IconButton size="small" onClick={handleOpen}><MoreVert fontSize="small" /></IconButton>
              <Menu anchorEl={anchor} open={open} onClose={handleClose}>
                <MenuItem onClick={() => { handleClose(); setSelectedCompanyForView(params.row); setOpenViewDialog(true); }}>View</MenuItem>
                <MenuItem onClick={() => { handleClose(); handleEdit(params.row); }}>Edit</MenuItem>
                <MenuItem onClick={() => { handleClose(); if (window.confirm('Delete this company?')) handleDelete(params.row.id); }}>Delete</MenuItem>
              </Menu>
            </>
          );
        };
        return <ActionMenu />;
      },
    },
  ];

  const handleEdit = (company) => {
    setSelectedCompany(company);
    setOpenDialog(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this company?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value, page: 0 }));
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Company Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage customers, suppliers, and carriers
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1 }}>
            <People color="success" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.active_customers ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">
              Active Customers
            </Typography>
          </Box>
        </Paper>
        
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1 }}>
            <Business color="warning" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.active_suppliers ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">
              Active Suppliers
            </Typography>
          </Box>
        </Paper>
        
        <Paper sx={{ p: 2, flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ bgcolor: 'info.light', p: 1, borderRadius: 1 }}>
            <LocalShipping color="info" />
          </Box>
          <Box>
            <Typography variant="h6">{summary?.carriers ?? 0}</Typography>
            <Typography variant="caption" color="textSecondary">
              Carrier Partners
            </Typography>
          </Box>
        </Paper>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search companies..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            InputProps={{
              startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
            sx={{ width: 250 }}
          />
          
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Type</InputLabel>
            <Select
              value={filters.companyType}
              label="Type"
              onChange={(e) => handleFilterChange('companyType', e.target.value)}
            >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="customer">Customer</MenuItem>
                <MenuItem value="supplier">Supplier</MenuItem>
                <MenuItem value="carrier">Carrier</MenuItem>
                <MenuItem value="both">Both</MenuItem>
                <MenuItem value="individual">Individual</MenuItem>
                <MenuItem value="operator">Operator</MenuItem>
                <MenuItem value="owner">Owner</MenuItem>
                <MenuItem value="other">Other</MenuItem>
            </Select>
          </FormControl>
          
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              label="Status"
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <MenuItem value="">All Status</MenuItem>
              <MenuItem value="prospect">Prospect</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="suspended">Suspended</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </Select>
          </FormControl>
          
          <Box sx={{ flexGrow: 1 }} />
          
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setOpenDialog(true)}
          >
            Add Company
          </Button>
        </Box>
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={data?.companies || []}
          columns={columns}
          loading={isLoading}
          rowCount={data?.pagination?.total || 0}
          paginationMode="server"
          paginationModel={{ page: filters.page, pageSize: filters.pageSize }}
          onPaginationModelChange={(model) => {
            setFilters(prev => ({ ...prev, page: model.page, pageSize: model.pageSize }));
          }}
          pageSizeOptions={[10, 25, 50, 100]}
          disableRowSelectionOnClick
        />
      </Paper>

      {/* Company Dialog */}
      <CompanyDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedCompany(null);
        }}
        company={selectedCompany}
      />
      <CompanyDetailsDialog open={openViewDialog} onClose={() => { setOpenViewDialog(false); setSelectedCompanyForView(null); }} companyId={selectedCompanyForView?.id} />
    </Box>
  );
}

// Company Dialog Component
function CompanyDialog({ open, onClose, company }) {
  const queryClient = useQueryClient();
  const generateCompanyCode = () => `CMP-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
  const { data: currencies } = useQuery({
    queryKey: ['currencies'],
    queryFn: async () => {
      const res = await axios.get('/api/currencies');
      return res.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
  const [formData, setFormData] = useState({
    companyCode: '',
    legalName: '',
    tradingName: '',
    companyType: 'customer',
    status: 'prospect',
    businessRegistrationNumber: '',
    taxId: '',
    vatNumber: '',
    website: '',
    primaryCurrencyId: 1,
    yearEstablished: '',
    isApproved: false,
    isActive: true,
    isIndividual: false,
    dateOfBirth: '',
    gender: '',
    personalIdType: '',
    personalIdNumber: '',
    occupation: '',
    maritalStatus: '',
  });

  React.useEffect(() => {
    if (company) {
      setFormData({
        companyCode: company.company_code,
        legalName: company.legal_name,
        tradingName: company.trading_name || '',
        companyType: company.company_type,
        status: company.status,
        businessRegistrationNumber: company.business_registration_number || '',
        taxId: company.tax_id || '',
        vatNumber: company.vat_number || '',
        website: company.website || '',
        primaryCurrencyId: company.primary_currency_id,
        yearEstablished: company.year_established || '',
        isApproved: !!company.is_approved,
        isActive: company.is_active !== false,
        isIndividual: !!company.is_individual,
        dateOfBirth: company.date_of_birth ? company.date_of_birth.substring(0, 10) : '',
        gender: company.gender || '',
        personalIdType: company.personal_id_type || '',
        personalIdNumber: company.personal_id_number || '',
        occupation: company.occupation || '',
        maritalStatus: company.marital_status || '',
      });
    } else {
      setFormData({
        companyCode: generateCompanyCode(),
        legalName: '',
        tradingName: '',
        companyType: 'customer',
        status: 'prospect',
        businessRegistrationNumber: '',
        taxId: '',
        vatNumber: '',
        website: '',
        primaryCurrencyId: 1,
        yearEstablished: '',
        isApproved: false,
        isActive: true,
        isIndividual: false,
        dateOfBirth: '',
        gender: '',
        personalIdType: '',
        personalIdNumber: '',
        occupation: '',
        maritalStatus: '',
      });
    }
  }, [company]);

  const handleSubmit = async () => {
    try {
      const payload = {
        companyCode: formData.companyCode,
        legalName: formData.legalName,
        tradingName: formData.tradingName || undefined,
        companyType: formData.companyType,
        status: formData.status,
        businessRegistrationNumber: formData.businessRegistrationNumber || undefined,
        taxId: formData.taxId || undefined,
        vatNumber: formData.vatNumber || undefined,
        website: formData.website || undefined,
        primaryCurrencyId: Number(formData.primaryCurrencyId) || 1,
        yearEstablished: formData.yearEstablished ? Number(formData.yearEstablished) : undefined,
        isApproved: !!formData.isApproved,
        isActive: !!formData.isActive,
        isIndividual: !!formData.isIndividual,
        dateOfBirth: formData.dateOfBirth || undefined,
        gender: formData.gender || undefined,
        personalIdType: formData.personalIdType || undefined,
        personalIdNumber: formData.personalIdNumber || undefined,
        occupation: formData.occupation || undefined,
        maritalStatus: formData.maritalStatus || undefined,
      };
      if (company) {
        await axios.put(`/api/companies/${company.id}`, payload);
      } else {
        await axios.post('/api/companies', payload);
      }
      // refresh companies list and summary cards
      queryClient.invalidateQueries(['companies']);
      queryClient.invalidateQueries(['companiesSummary']);
      onClose();
    } catch (error) {
      console.error('Save company error:', error);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {company ? 'Edit Company' : 'Add New Company'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Company Code"
              value={formData.companyCode}
              onChange={(e) => setFormData(prev => ({ ...prev, companyCode: e.target.value }))}
              InputProps={{ readOnly: !!company }}
              required
            />
            <TextField
              fullWidth
              label="Legal Name"
              value={formData.legalName}
              onChange={(e) => setFormData(prev => ({ ...prev, legalName: e.target.value }))}
              required
            />
          </Box>
          
          <TextField
            fullWidth
            label="Trading Name"
            value={formData.tradingName}
            onChange={(e) => setFormData(prev => ({ ...prev, tradingName: e.target.value }))}
          />
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Company Type</InputLabel>
              <Select
                value={formData.companyType}
                label="Company Type"
                onChange={(e) => setFormData(prev => ({ ...prev, companyType: e.target.value }))}
              >
                <MenuItem value="customer">Customer</MenuItem>
                <MenuItem value="supplier">Supplier</MenuItem>
                <MenuItem value="carrier">Carrier</MenuItem>
                <MenuItem value="both">Both (Customer & Supplier)</MenuItem>
                <MenuItem value="individual">Individual</MenuItem>
                <MenuItem value="operator">Operator</MenuItem>
                <MenuItem value="owner">Owner</MenuItem>
                <MenuItem value="other">Other</MenuItem>
              </Select>
            </FormControl>
            
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={formData.status}
                label="Status"
                onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
              >
                <MenuItem value="prospect">Prospect</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="suspended">Suspended</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </Select>
            </FormControl>
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Business Registration Number"
              value={formData.businessRegistrationNumber}
              onChange={(e) => setFormData(prev => ({ ...prev, businessRegistrationNumber: e.target.value }))}
            />
            <TextField
              fullWidth
              label="Tax ID"
              value={formData.taxId}
              onChange={(e) => setFormData(prev => ({ ...prev, taxId: e.target.value }))}
            />
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="VAT Number"
              value={formData.vatNumber}
              onChange={(e) => setFormData(prev => ({ ...prev, vatNumber: e.target.value }))}
            />
            <TextField
              fullWidth
              label="Website"
              value={formData.website}
              onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Currency</InputLabel>
              <Select
                value={formData.primaryCurrencyId}
                label="Currency"
                onChange={(e) => setFormData(prev => ({ ...prev, primaryCurrencyId: Number(e.target.value) }))}
              >
                {(currencies || []).map((c) => (
                  <MenuItem key={c.id} value={c.id}>{c.code || c.currency_code || c.currency_name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              label="Year Established"
              type="number"
              value={formData.yearEstablished}
              onChange={(e) => setFormData(prev => ({ ...prev, yearEstablished: e.target.value }))}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControlLabel
              control={<Switch checked={formData.isApproved} onChange={(e) => setFormData(prev => ({ ...prev, isApproved: e.target.checked }))} />}
              label="Approved"
            />
            <FormControlLabel
              control={<Switch checked={formData.isActive} onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))} />}
              label="Active"
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControlLabel
              control={<Switch checked={formData.isIndividual} onChange={(e) => setFormData(prev => ({ ...prev, isIndividual: e.target.checked }))} />}
              label="Individual"
            />
            {formData.isIndividual && (
              <>
                <TextField
                  label="Date of Birth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                  InputLabelProps={{ shrink: true }}
                  sx={{ minWidth: 220 }}
                />
                <FormControl sx={{ minWidth: 160 }}>
                  <InputLabel>Gender</InputLabel>
                  <Select
                    value={formData.gender}
                    label="Gender"
                    onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value }))}
                  >
                    <MenuItem value="">Select</MenuItem>
                    <MenuItem value="male">Male</MenuItem>
                    <MenuItem value="female">Female</MenuItem>
                    <MenuItem value="non_binary">Non-binary</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                    <MenuItem value="prefer_not_to_say">Prefer not to say</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  label="Personal ID Type"
                  value={formData.personalIdType}
                  onChange={(e) => setFormData(prev => ({ ...prev, personalIdType: e.target.value }))}
                  sx={{ minWidth: 200 }}
                />
                <TextField
                  label="Personal ID Number"
                  value={formData.personalIdNumber}
                  onChange={(e) => setFormData(prev => ({ ...prev, personalIdNumber: e.target.value }))}
                  sx={{ minWidth: 220 }}
                />
                <TextField
                  label="Occupation"
                  value={formData.occupation}
                  onChange={(e) => setFormData(prev => ({ ...prev, occupation: e.target.value }))}
                  sx={{ minWidth: 200 }}
                />
                <FormControl sx={{ minWidth: 200 }}>
                  <InputLabel>Marital Status</InputLabel>
                  <Select
                    value={formData.maritalStatus}
                    label="Marital Status"
                    onChange={(e) => setFormData(prev => ({ ...prev, maritalStatus: e.target.value }))}
                  >
                    <MenuItem value="">Select</MenuItem>
                    <MenuItem value="single">Single</MenuItem>
                    <MenuItem value="married">Married</MenuItem>
                    <MenuItem value="divorced">Divorced</MenuItem>
                    <MenuItem value="widowed">Widowed</MenuItem>
                    <MenuItem value="separated">Separated</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                    <MenuItem value="prefer_not_to_say">Prefer not to say</MenuItem>
                  </Select>
                </FormControl>
              </>
            )}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained">
          {company ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default Companies;