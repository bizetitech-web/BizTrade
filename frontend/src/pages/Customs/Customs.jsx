import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  TextField,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Card,
  CardContent,
  Stepper,
  Step,
  StepLabel,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Checkbox,
  Badge,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  Description,
  CheckCircle,
  Pending,
  Error,
  Edit,
  Delete,
  Visibility,
  Print,
  Download,
  AttachMoney,
  Upload,
  CloudUpload,
  Gavel,
  Schedule,
  Warning,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const declarationStatus = [
  { label: 'Draft', value: 'draft', color: 'default' },
  { label: 'Filed', value: 'filed', color: 'info' },
  { label: 'Under Review', value: 'under_review', color: 'warning' },
  { label: 'Approved', value: 'approved', color: 'success' },
  { label: 'Rejected', value: 'rejected', color: 'error' },
  { label: 'Paid', value: 'paid', color: 'secondary' },
];

const documentStatusData = [
  { name: 'Uploaded', value: 45, color: '#00BC8C' },
  { name: 'Pending', value: 12, color: '#FF6B35' },
  { name: 'Expired', value: 3, color: '#6C757D' },
];

const requiredDocuments = [
  { id: 1, name: 'Commercial Invoice', required: true, uploaded: true },
  { id: 2, name: 'Packing List', required: true, uploaded: true },
  { id: 3, name: 'Bill of Lading', required: true, uploaded: true },
  { id: 4, name: 'Certificate of Origin', required: true, uploaded: false },
  { id: 5, name: 'Customs Declaration', required: true, uploaded: false },
  { id: 6, name: 'Insurance Certificate', required: false, uploaded: true },
];

function Customs() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    type: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedDeclaration, setSelectedDeclaration] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  
  const { data, isLoading } = useQuery({
    queryKey: ['customs', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.type) params.append('declarationType', filters.type);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/customs?${params}`);
      return response.data;
    },
  });

  const getStatusColor = (status) => {
    const step = declarationStatus.find(s => s.value === status);
    return step ? step.color : 'default';
  };

  const handleView = (declaration) => {
    setSelectedDeclaration(declaration);
    setOpenDialog(true);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value, page: 0 }));
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Customs & Compliance
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage customs declarations and compliance documentation
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Pending color="warning" />
                </Box>
                <Box>
                  <Typography variant="h6">8</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Pending Review
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'info.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Schedule color="info" />
                </Box>
                <Box>
                  <Typography variant="h6">15</Typography>
                  <Typography variant="caption" color="textSecondary">
                    In Progress
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <CheckCircle color="success" />
                </Box>
                <Box>
                  <Typography variant="h6">124</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Approved This Month
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Warning color="error" />
                </Box>
                <Box>
                  <Typography variant="h6">3</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Rejected
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Document Status Chart */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Document Compliance
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Box sx={{ height: 250 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={documentStatusData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {documentStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" gutterBottom>
                  Required Documents
                </Typography>
                <List dense>
                  {requiredDocuments.map((doc) => (
                    <ListItem key={doc.id}>
                      <ListItemIcon>
                        <Checkbox
                          edge="start"
                          checked={doc.uploaded}
                          disabled
                        />
                      </ListItemIcon>
                      <ListItemText
                        primary={doc.name}
                        secondary={doc.required ? 'Required' : 'Optional'}
                      />
                      <Chip
                        label={doc.uploaded ? 'Uploaded' : 'Missing'}
                        size="small"
                        color={doc.uploaded ? 'success' : 'error'}
                        variant="outlined"
                      />
                    </ListItem>
                  ))}
                </List>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => setOpenDialog(true)}
                >
                  New Declaration
                </Button>
              </Grid>
              <Grid item xs={12}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<CloudUpload />}
                >
                  Bulk Upload
                </Button>
              </Grid>
              <Grid item xs={12}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<Description />}
                >
                  Generate Docs
                </Button>
              </Grid>
              <Grid item xs={12}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<Gavel />}
                >
                  Compliance Check
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Declarations" />
          <Tab label="Import" />
          <Tab label="Export" />
          <Tab label="Pending Review" />
        </Tabs>
      </Paper>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search declarations..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              InputProps={{
                startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All Status</MenuItem>
                {declarationStatus.map(status => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Type</InputLabel>
              <Select
                value={filters.type}
                label="Type"
                onChange={(e) => handleFilterChange('type', e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="import">Import</MenuItem>
                <MenuItem value="export">Export</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton>
                <FilterList />
              </IconButton>
              <IconButton>
                <Print />
              </IconButton>
              <IconButton>
                <Download />
              </IconButton>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Declarations Table */}
      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Declaration No</TableCell>
                <TableCell>Shipment</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Value</TableCell>
                <TableCell align="right">Duty/Tax</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.declarations?.slice(
                filters.page * filters.pageSize,
                (filters.page + 1) * filters.pageSize
              ).map((declaration) => (
                <TableRow key={declaration.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {declaration.declaration_number}
                    </Typography>
                  </TableCell>
                  <TableCell>{declaration.shipment_reference}</TableCell>
                  <TableCell>
                    <Chip
                      label={declaration.declaration_type.toUpperCase()}
                      size="small"
                      color={declaration.declaration_type === 'import' ? 'primary' : 'secondary'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{new Date(declaration.declaration_date).toLocaleDateString()}</TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      ${parseFloat(declaration.declared_value).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2">
                      ${parseFloat(declaration.total_payable || 0).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={declaration.status.replace('_', ' ').toUpperCase()}
                      size="small"
                      color={getStatusColor(declaration.status)}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(declaration)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Description fontSize="small" />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={data?.pagination?.total || 0}
          rowsPerPage={filters.pageSize}
          page={filters.page}
          onPageChange={(e, newPage) => setFilters(prev => ({ ...prev, page: newPage }))}
          onRowsPerPageChange={(e) => setFilters(prev => ({ ...prev, pageSize: parseInt(e.target.value, 10), page: 0 }))}
        />
      </Paper>

      {/* Customs Dialog */}
      <CustomsDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedDeclaration(null);
        }}
        declaration={selectedDeclaration}
      />
    </Box>
  );
}

// Customs Dialog Component
function CustomsDialog({ open, onClose, declaration }) {
  const [activeStep, setActiveStep] = useState(0);
  const [uploadedDocs, setUploadedDocs] = useState([1, 2, 6]);

  const steps = [
    'Declaration Details',
    'HS Codes & Values',
    'Upload Documents',
    'Review & Submit',
  ];

  const dutyBreakdown = [
    { type: 'Import Duty', rate: '5%', amount: '$1,250' },
    { type: 'VAT', rate: '10%', amount: '$2,500' },
    { type: 'Excise Tax', rate: '2%', amount: '$500' },
    { type: 'Customs Fee', rate: 'Fixed', amount: '$150' },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        {declaration ? `Customs Declaration: ${declaration.declaration_number}` : 'New Customs Declaration'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {declaration ? (
            // View mode
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Paper sx={{ p: 3, mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Declaration Details
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Customs Office
                      </Typography>
                      <Typography variant="body1">{declaration.customs_office || 'N/A'}</Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Status
                      </Typography>
                      <Chip
                        label={declaration.status.replace('_', ' ').toUpperCase()}
                        color={getStatusColor(declaration.status)}
                        size="small"
                      />
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Declared Value
                      </Typography>
                      <Typography variant="body1" fontWeight="medium">
                        ${parseFloat(declaration.declared_value).toLocaleString()}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Total Payable
                      </Typography>
                      <Typography variant="body1" fontWeight="medium">
                        ${parseFloat(declaration.total_payable || 0).toLocaleString()}
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>

                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Duty & Tax Breakdown
                  </Typography>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Type</TableCell>
                        <TableCell align="right">Rate</TableCell>
                        <TableCell align="right">Amount</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {dutyBreakdown.map((item, index) => (
                        <TableRow key={index}>
                          <TableCell>{item.type}</TableCell>
                          <TableCell align="right">{item.rate}</TableCell>
                          <TableCell align="right">{item.amount}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell colSpan={2}>
                          <Typography variant="subtitle2">Total</Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle1" fontWeight="bold">
                            $4,400
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </Paper>
              </Grid>

              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 3, mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Required Documents
                  </Typography>
                  <List dense>
                    {requiredDocuments.map((doc) => (
                      <ListItem key={doc.id}>
                        <ListItemIcon>
                          {uploadedDocs.includes(doc.id) ? (
                            <CheckCircle color="success" />
                          ) : (
                            <Pending color={doc.required ? 'error' : 'warning'} />
                          )}
                        </ListItemIcon>
                        <ListItemText
                          primary={doc.name}
                          secondary={doc.required ? 'Required' : 'Optional'}
                        />
                        {!uploadedDocs.includes(doc.id) && (
                          <IconButton size="small">
                            <CloudUpload fontSize="small" />
                          </IconButton>
                        )}
                      </ListItem>
                    ))}
                  </List>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Upload />}
                    sx={{ mt: 2 }}
                  >
                    Upload Documents
                  </Button>
                </Paper>

                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Actions
                  </Typography>
                  <Grid container spacing={1}>
                    <Grid item xs={6}>
                      <Button fullWidth variant="outlined" size="small">
                        Print
                      </Button>
                    </Grid>
                    <Grid item xs={6}>
                      <Button fullWidth variant="outlined" size="small">
                        Export
                      </Button>
                    </Grid>
                    <Grid item xs={12}>
                      <Button fullWidth variant="contained" startIcon={<AttachMoney />}>
                        Make Payment
                      </Button>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
            </Grid>
          ) : (
            // Create mode
            <Box>
              <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
              
              {activeStep === 0 && (
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Declaration Number" required />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Declaration Type</InputLabel>
                      <Select label="Declaration Type">
                        <MenuItem value="import">Import</MenuItem>
                        <MenuItem value="export">Export</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Shipment Reference" required />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Declaration Date"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Customs Office" />
                  </Grid>
                </Grid>
              )}
              
              {activeStep === 2 && (
                <Box>
                  <Typography variant="subtitle1" gutterBottom>
                    Upload Required Documents
                  </Typography>
                  <Paper
                    sx={{
                      p: 5,
                      textAlign: 'center',
                      border: '2px dashed',
                      borderColor: 'divider',
                      bgcolor: 'action.hover',
                      cursor: 'pointer',
                      '&:hover': {
                        bgcolor: 'action.selected',
                      },
                    }}
                  >
                    <CloudUpload sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                    <Typography variant="body1" gutterBottom>
                      Drag and drop files here or click to upload
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Supported formats: PDF, JPG, PNG, DOC, XLS
                    </Typography>
                    <Button variant="contained" sx={{ mt: 2 }}>
                      Browse Files
                    </Button>
                  </Paper>
                </Box>
              )}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {declaration ? 'Close' : 'Cancel'}
        </Button>
        {!declaration && activeStep > 0 && (
          <Button onClick={() => setActiveStep(activeStep - 1)}>
            Back
          </Button>
        )}
        {!declaration && activeStep < steps.length - 1 ? (
          <Button variant="contained" onClick={() => setActiveStep(activeStep + 1)}>
            Next
          </Button>
        ) : !declaration && (
          <Button variant="contained" onClick={onClose}>
            Submit Declaration
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

// Helper function for status color
function getStatusColor(status) {
  const declarationStatus = [
    { value: 'draft', color: 'default' },
    { value: 'filed', color: 'info' },
    { value: 'under_review', color: 'warning' },
    { value: 'approved', color: 'success' },
    { value: 'rejected', color: 'error' },
    { value: 'paid', color: 'secondary' },
  ];
  const step = declarationStatus.find(s => s.value === status);
  return step ? step.color : 'default';
}

export default Customs;