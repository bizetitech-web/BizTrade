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
  Tabs,
  Tab,
  LinearProgress,
  Rating,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  CheckCircle,
  Warning,
  Error,
  Edit,
  Delete,
  Visibility,
  Print,
  Download,
  Science,
  Timeline,
  TrendingUp,
  TrendingDown,
  ExpandMore,
  Inventory,
  LocalShipping,
  Assessment,
  BarChart,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer } from 'recharts';

const qualityStatus = [
  { label: 'Passed', value: 'passed', color: 'success' },
  { label: 'Failed', value: 'failed', color: 'error' },
  { label: 'Conditional', value: 'conditional', color: 'warning' },
];

const checkTypes = [
  { value: 'pre_shipment', label: 'Pre-shipment' },
  { value: 'post_delivery', label: 'Post-delivery' },
  { value: 'random', label: 'Random' },
  { value: 'complaint', label: 'Complaint' },
];

const qualityScoreData = [
  { name: 'Score', value: 92, fill: '#00BC8C' },
];

const supplierRatings = [
  { name: 'Global Manufacturing', rating: 4.8, passRate: 96, checks: 45 },
  { name: 'Tech Components Inc.', rating: 4.5, passRate: 92, checks: 32 },
  { name: 'Quality Materials Ltd.', rating: 4.2, passRate: 88, checks: 28 },
  { name: 'Precision Parts Co.', rating: 3.9, passRate: 82, checks: 18 },
];

function Quality() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    type: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedCheck, setSelectedCheck] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  
  const { data, isLoading } = useQuery({
    queryKey: ['quality-checks', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('overallStatus', filters.status);
      if (filters.type) params.append('checkType', filters.type);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/quality?${params}`);
      return response.data;
    },
  });

  const getStatusColor = (status) => {
    const step = qualityStatus.find(s => s.value === status);
    return step ? step.color : 'default';
  };

  const handleView = (check) => {
    setSelectedCheck(check);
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
          Quality Control
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Manage quality inspections and monitor supplier performance
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <CheckCircle color="success" />
                </Box>
                <Box>
                  <Typography variant="h6">92%</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Overall Pass Rate
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <TrendingUp sx={{ color: 'success.main', mr: 1 }} fontSize="small" />
                <Typography variant="caption" color="success.main">
                  +2.5% from last month
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Warning color="warning" />
                </Box>
                <Box>
                  <Typography variant="h6">18</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Pending Inspections
                  </Typography>
                </Box>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={60} 
                color="warning" 
                sx={{ mt: 1, height: 6, borderRadius: 3 }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'error.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Error color="error" />
                </Box>
                <Box>
                  <Typography variant="h6">3.2%</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Rejection Rate
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <TrendingDown sx={{ color: 'error.main', mr: 1 }} fontSize="small" />
                <Typography variant="caption" color="error.main">
                  -0.8% from last month
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'info.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Science color="info" />
                </Box>
                <Box>
                  <Typography variant="h6">124</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Inspections This Month
                  </Typography>
                </Box>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={85} 
                color="info" 
                sx={{ mt: 1, height: 6, borderRadius: 3 }}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Quality Score Chart */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Quality Score
            </Typography>
            <Box sx={{ height: 200, position: 'relative' }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  innerRadius="20%"
                  outerRadius="100%"
                  data={qualityScoreData}
                  startAngle={180}
                  endAngle={-180}
                >
                  <PolarAngleAxis
                    type="number"
                    domain={[0, 100]}
                    angleAxisId={0}
                    tick={false}
                  />
                  <RadialBar
                    background
                    dataKey="value"
                    cornerRadius={10}
                    fill="#00BC8C"
                  />
                </RadialBarChart>
              </ResponsiveContainer>
              <Box
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  textAlign: 'center',
                }}
              >
                <Typography variant="h4">92%</Typography>
                <Typography variant="caption" color="textSecondary">
                  Overall Score
                </Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Top Suppliers by Quality
            </Typography>
            <Grid container spacing={2}>
              {supplierRatings.map((supplier, index) => (
                <Grid item xs={12} sm={6} key={index}>
                  <Card variant="outlined">
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="subtitle2" fontWeight="medium">
                          {supplier.name}
                        </Typography>
                        <Rating value={supplier.rating} size="small" readOnly precision={0.1} />
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" color="textSecondary">
                          Pass Rate: {supplier.passRate}%
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {supplier.checks} checks
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={supplier.passRate}
                        color={supplier.passRate > 90 ? 'success' : supplier.passRate > 80 ? 'warning' : 'error'}
                        sx={{ mt: 1, height: 6, borderRadius: 3 }}
                      />
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Inspections" />
          <Tab label="Pre-shipment" />
          <Tab label="Post-delivery" />
          <Tab label="Failed Inspections" />
          <Tab label="Supplier Ratings" />
        </Tabs>
      </Paper>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search inspections..."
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
                {qualityStatus.map(status => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Check Type</InputLabel>
              <Select
                value={filters.type}
                label="Check Type"
                onChange={(e) => handleFilterChange('type', e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                {checkTypes.map(type => (
                  <MenuItem key={type.value} value={type.value}>
                    {type.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => setOpenDialog(true)}
                fullWidth
              >
                New Inspection
              </Button>
              <IconButton>
                <FilterList />
              </IconButton>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Inspections Table */}
      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Check ID</TableCell>
                <TableCell>Entity</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Inspected By</TableCell>
                <TableCell align="right">Items Checked</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.qualityChecks?.slice(
                filters.page * filters.pageSize,
                (filters.page + 1) * filters.pageSize
              ).map((check) => (
                <TableRow key={check.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      QC-{check.id.toString().padStart(4, '0')}
                    </Typography>
                  </TableCell>
                  <TableCell>{check.entity_reference}</TableCell>
                  <TableCell>
                    <Chip
                      label={check.check_type.replace('_', ' ').toUpperCase()}
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{new Date(check.check_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {check.checked_by_first_name} {check.checked_by_last_name}
                  </TableCell>
                  <TableCell align="right">12</TableCell>
                  <TableCell>
                    <Chip
                      label={check.overall_status.toUpperCase()}
                      size="small"
                      color={getStatusColor(check.overall_status)}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(check)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Assessment fontSize="small" />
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

      {/* Recent Defects */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Recent Quality Issues
        </Typography>
        <Grid container spacing={2}>
          {[
            {
              id: 1,
              product: 'Electronic Components',
              issue: 'Damaged packaging',
              severity: 'Low',
              supplier: 'Global Manufacturing',
              date: '2024-01-15',
            },
            {
              id: 2,
              product: 'Textile Materials',
              issue: 'Color variation',
              severity: 'Medium',
              supplier: 'Quality Materials Ltd.',
              date: '2024-01-14',
            },
            {
              id: 3,
              product: 'Plastic Raw Materials',
              issue: 'Incorrect dimensions',
              severity: 'High',
              supplier: 'Precision Parts Co.',
              date: '2024-01-13',
            },
            {
              id: 4,
              product: 'Machinery Parts',
              issue: 'Surface defects',
              severity: 'Medium',
              supplier: 'Tech Components Inc.',
              date: '2024-01-12',
            },
          ].map((issue) => (
            <Grid item xs={12} sm={6} md={3} key={issue.id}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="body2" fontWeight="medium">
                      {issue.product}
                    </Typography>
                    <Chip
                      label={issue.severity}
                      size="small"
                      color={
                        issue.severity === 'High' ? 'error' :
                        issue.severity === 'Medium' ? 'warning' : 'success'
                      }
                    />
                  </Box>
                  <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                    {issue.issue}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" display="block">
                    Supplier: {issue.supplier}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" display="block">
                    Date: {issue.date}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Quality Check Dialog */}
      <QualityCheckDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedCheck(null);
        }}
        check={selectedCheck}
      />
    </Box>
  );
}

// Quality Check Dialog Component
function QualityCheckDialog({ open, onClose, check }) {
  const [expanded, setExpanded] = useState('panel1');

  const handleChange = (panel) => (event, isExpanded) => {
    setExpanded(isExpanded ? panel : false);
  };

  const inspectionResults = [
    { product: 'Electronic Components', batch: 'BATCH-001', checked: 100, passed: 95, failed: 5, status: 'passed' },
    { product: 'Textile Materials', batch: 'BATCH-002', checked: 50, passed: 48, failed: 2, status: 'passed' },
    { product: 'Plastic Raw Materials', batch: 'BATCH-003', checked: 200, passed: 180, failed: 20, status: 'failed' },
    { product: 'Packaging Materials', batch: 'BATCH-004', checked: 150, passed: 150, failed: 0, status: 'passed' },
  ];

  const defects = [
    { type: 'Damaged Packaging', count: 12, severity: 'Low' },
    { type: 'Color Variation', count: 8, severity: 'Medium' },
    { type: 'Incorrect Dimensions', count: 5, severity: 'High' },
    { type: 'Surface Defects', count: 3, severity: 'Medium' },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {check ? `Quality Check: QC-${check.id.toString().padStart(4, '0')}` : 'New Quality Inspection'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {check ? (
            // View mode
            <Box>
              <Paper sx={{ p: 3, mb: 3 }}>
                <Grid container spacing={3}>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Check Type
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {check.check_type.replace('_', ' ').toUpperCase()}
                    </Typography>
                  </Grid>
                  <Grid item xs={6} sx={{ textAlign: 'right' }}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Overall Status
                    </Typography>
                    <Chip
                      label={check.overall_status.toUpperCase()}
                      color={getStatusColor(check.overall_status)}
                      size="medium"
                    />
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Entity
                    </Typography>
                    <Typography variant="body1">{check.entity_reference}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Check Date
                    </Typography>
                    <Typography variant="body1">
                      {new Date(check.check_date).toLocaleDateString()}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Inspected By
                    </Typography>
                    <Typography variant="body1">
                      {check.checked_by_first_name} {check.checked_by_last_name}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Pass Rate
                    </Typography>
                    <Typography variant="h5" color="primary">
                      92%
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>

              <Accordion expanded={expanded === 'panel1'} onChange={handleChange('panel1')}>
                <AccordionSummary expandIcon={<ExpandMore />}>
                  <Typography variant="subtitle1">Inspection Results</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Product</TableCell>
                        <TableCell>Batch</TableCell>
                        <TableCell align="right">Checked</TableCell>
                        <TableCell align="right">Passed</TableCell>
                        <TableCell align="right">Failed</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {inspectionResults.map((result, index) => (
                        <TableRow key={index}>
                          <TableCell>{result.product}</TableCell>
                          <TableCell>{result.batch}</TableCell>
                          <TableCell align="right">{result.checked}</TableCell>
                          <TableCell align="right">{result.passed}</TableCell>
                          <TableCell align="right">{result.failed}</TableCell>
                          <TableCell>
                            <Chip
                              label={result.status.toUpperCase()}
                              size="small"
                              color={result.status === 'passed' ? 'success' : 'error'}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AccordionDetails>
              </Accordion>

              <Accordion expanded={expanded === 'panel2'} onChange={handleChange('panel2')}>
                <AccordionSummary expandIcon={<ExpandMore />}>
                  <Typography variant="subtitle1">Defects Found</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <List dense>
                    {defects.map((defect, index) => (
                      <ListItem key={index}>
                        <ListItemIcon>
                          <Warning
                            color={
                              defect.severity === 'High' ? 'error' :
                              defect.severity === 'Medium' ? 'warning' : 'success'
                            }
                          />
                        </ListItemIcon>
                        <ListItemText
                          primary={defect.type}
                          secondary={`${defect.count} cases • ${defect.severity} severity`}
                        />
                        <Chip
                          label={defect.severity}
                          size="small"
                          color={
                            defect.severity === 'High' ? 'error' :
                            defect.severity === 'Medium' ? 'warning' : 'success'
                          }
                          variant="outlined"
                        />
                      </ListItem>
                    ))}
                  </List>
                </AccordionDetails>
              </Accordion>

              <Accordion expanded={expanded === 'panel3'} onChange={handleChange('panel3')}>
                <AccordionSummary expandIcon={<ExpandMore />}>
                  <Typography variant="subtitle1">Corrective Actions</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography variant="body2" paragraph>
                    <strong>Immediate Actions:</strong>
                  </Typography>
                  <List dense>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Reject defective batch BATCH-003" />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Notify supplier for replacement" />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Update supplier quality rating" />
                    </ListItem>
                  </List>
                  <Typography variant="body2" paragraph sx={{ mt: 2 }}>
                    <strong>Preventive Actions:</strong>
                  </Typography>
                  <List dense>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Increase inspection frequency for Precision Parts Co." />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Review and update quality standards" />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>•</ListItemIcon>
                      <ListItemText primary="Schedule supplier quality audit" />
                    </ListItem>
                  </List>
                </AccordionDetails>
              </Accordion>
            </Box>
          ) : (
            // Create mode
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Inspection Details
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Check Type</InputLabel>
                        <Select label="Check Type">
                          {checkTypes.map(type => (
                            <MenuItem key={type.value} value={type.value}>
                              {type.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Entity Type</InputLabel>
                        <Select label="Entity Type">
                          <MenuItem value="purchase_order">Purchase Order</MenuItem>
                          <MenuItem value="sales_order">Sales Order</MenuItem>
                          <MenuItem value="shipment">Shipment</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Check Date"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Inspector</InputLabel>
                        <Select label="Inspector">
                          <MenuItem value="1">John Smith</MenuItem>
                          <MenuItem value="2">Sarah Johnson</MenuItem>
                          <MenuItem value="3">Mike Wilson</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Purpose/Notes"
                        multiline
                        rows={3}
                      />
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Inspection Summary
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Items to Inspect</Typography>
                      <Typography variant="body2">0</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Expected Pass Rate</Typography>
                      <Typography variant="body2">95%</Typography>
                    </Box>
                    <Divider sx={{ my: 1 }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1">Status</Typography>
                      <Chip label="DRAFT" size="small" color="default" />
                    </Box>
                  </Box>
                </Paper>
              </Grid>
            </Grid>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {check ? 'Close' : 'Cancel'}
        </Button>
        {check ? (
          <>
            <Button variant="outlined" startIcon={<Print />}>
              Print Report
            </Button>
            <Button variant="contained" startIcon={<Assessment />}>
              Generate Report
            </Button>
          </>
        ) : (
          <Button variant="contained" onClick={onClose}>
            Create Inspection
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

// Helper function for status color
function getStatusColor(status) {
  const qualityStatus = [
    { value: 'passed', color: 'success' },
    { value: 'failed', color: 'error' },
    { value: 'conditional', color: 'warning' },
  ];
  const step = qualityStatus.find(s => s.value === status);
  return step ? step.color : 'default';
}

export default Quality;