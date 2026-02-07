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
  Badge,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
} from '@mui/material';
import {
  Add,
  Search,
  FilterList,
  Description,
  CloudUpload,
  Download,
  Visibility,
  Edit,
  Delete,
  Print,
  PictureAsPdf,
  InsertDriveFile,
  Image,
  Folder,
  CheckCircle,
  Pending,
  Error,
  AttachFile,
  Share,
  MoreVert,
  FolderOpen,
  Description as DescriptionIcon,
  PictureAsPdf as PdfIcon,
  InsertDriveFile as FileIcon,
  Image as ImageIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

const documentCategories = [
  { value: 'purchase', label: 'Purchase', color: 'warning' },
  { value: 'sales', label: 'Sales', color: 'success' },
  { value: 'shipping', label: 'Shipping', color: 'info' },
  { value: 'customs', label: 'Customs', color: 'primary' },
  { value: 'financial', label: 'Financial', color: 'secondary' },
  { value: 'compliance', label: 'Compliance', color: 'error' },
];

const documentStatus = [
  { value: 'draft', label: 'Draft', color: 'default' },
  { value: 'issued', label: 'Issued', color: 'info' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'rejected', label: 'Rejected', color: 'error' },
  { value: 'archived', label: 'Archived', color: 'default' },
];

const fileTypeIcons = {
  'application/pdf': <PdfIcon color="error" />,
  'image/jpeg': <ImageIcon color="primary" />,
  'image/png': <ImageIcon color="primary" />,
  'application/msword': <FileIcon color="info" />,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': <FileIcon color="info" />,
  'application/vnd.ms-excel': <FileIcon color="success" />,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': <FileIcon color="success" />,
};

function Documents() {
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    status: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [uploadDialog, setUploadDialog] = useState(false);
  const [tabValue, setTabValue] = useState(0);
  
  const { data, isLoading } = useQuery({
    queryKey: ['documents', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.status) params.append('status', filters.status);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);
      
      const response = await axios.get(`/api/documents?${params}`);
      return response.data;
    },
  });

  const getFileIcon = (mimeType) => {
    return fileTypeIcons[mimeType] || <DescriptionIcon />;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleView = (document) => {
    setSelectedDocument(document);
    setOpenDialog(true);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value, page: 0 }));
  };

  const recentDocuments = [
    { id: 1, name: 'Commercial Invoice - INV-00123.pdf', type: 'application/pdf', size: 245760, date: '2024-01-15', category: 'sales' },
    { id: 2, name: 'Packing List - PL-00123.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 51200, date: '2024-01-15', category: 'shipping' },
    { id: 3, name: 'Bill of Lading.jpg', type: 'image/jpeg', size: 1048576, date: '2024-01-14', category: 'shipping' },
    { id: 4, name: 'Certificate of Origin.pdf', type: 'application/pdf', size: 307200, date: '2024-01-14', category: 'customs' },
    { id: 5, name: 'Purchase Order - PO-00456.pdf', type: 'application/pdf', size: 204800, date: '2024-01-13', category: 'purchase' },
  ];

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Document Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Store, organize, and manage all your import/export documents
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Description color="primary" />
                </Box>
                <Box>
                  <Typography variant="h6">1,245</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Total Documents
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
                  <Typography variant="h6">1,120</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Approved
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
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Pending color="warning" />
                </Box>
                <Box>
                  <Typography variant="h6">85</Typography>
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
                  <CloudUpload color="info" />
                </Box>
                <Box>
                  <Typography variant="h6">2.4 GB</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Storage Used
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="All Documents" />
          <Tab label="Required Documents" />
          <Tab label="My Uploads" />
          <Tab label="Shared with Me" />
        </Tabs>
      </Paper>

      {/* Filters and Actions */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search documents..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              InputProps={{
                startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Category</InputLabel>
              <Select
                value={filters.category}
                label="Category"
                onChange={(e) => handleFilterChange('category', e.target.value)}
              >
                <MenuItem value="">All Categories</MenuItem>
                {documentCategories.map(cat => (
                  <MenuItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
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
                {documentStatus.map(status => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                startIcon={<CloudUpload />}
                onClick={() => setUploadDialog(true)}
                fullWidth
              >
                Upload
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Documents Table */}
      <Paper sx={{ width: '100%', mb: 3 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Document</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Related To</TableCell>
                <TableCell>Size</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentDocuments.map((doc) => (
                <TableRow key={doc.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getFileIcon(doc.type)}
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {doc.name}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          Added by John Doe
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={doc.type.split('/')[1].toUpperCase()}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={documentCategories.find(c => c.value === doc.category)?.label || doc.category}
                      size="small"
                      color={documentCategories.find(c => c.value === doc.category)?.color || 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {doc.category === 'sales' ? 'SO-00123' : 
                       doc.category === 'purchase' ? 'PO-00456' : 
                       doc.category === 'shipping' ? 'SHP-00789' : 'N/A'}
                    </Typography>
                  </TableCell>
                  <TableCell>{formatFileSize(doc.size)}</TableCell>
                  <TableCell>
                    <Chip
                      label="Approved"
                      size="small"
                      color="success"
                      icon={<CheckCircle fontSize="small" />}
                    />
                  </TableCell>
                  <TableCell>{doc.date}</TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(doc)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Download fontSize="small" />
                      </IconButton>
                      <IconButton size="small">
                        <Share fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error">
                        <Delete fontSize="small" />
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
          count={data?.pagination?.total || 100}
          rowsPerPage={filters.pageSize}
          page={filters.page}
          onPageChange={(e, newPage) => setFilters(prev => ({ ...prev, page: newPage }))}
          onRowsPerPageChange={(e) => setFilters(prev => ({ ...prev, pageSize: parseInt(e.target.value, 10), page: 0 }))}
        />
      </Paper>

      {/* Recent Activity & Storage Usage */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity
            </Typography>
            <List>
              {[
                { id: 1, action: 'Commercial Invoice uploaded', user: 'John Doe', time: '10 min ago' },
                { id: 2, action: 'Bill of Lading approved', user: 'Jane Smith', time: '1 hour ago' },
                { id: 3, action: 'Certificate of Origin shared', user: 'Mike Johnson', time: '2 hours ago' },
                { id: 4, action: 'Packing list updated', user: 'Sarah Wilson', time: '3 hours ago' },
                { id: 5, action: 'Insurance certificate uploaded', user: 'Robert Brown', time: '5 hours ago' },
              ].map((activity) => (
                <ListItem key={activity.id} divider>
                  <ListItemIcon>
                    <Description color="action" />
                  </ListItemIcon>
                  <ListItemText
                    primary={activity.action}
                    secondary={`By ${activity.user} • ${activity.time}`}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Storage Usage
            </Typography>
            <Box sx={{ mt: 2 }}>
              {documentCategories.map((cat) => (
                <Box key={cat.value} sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2">{cat.label}</Typography>
                    <Typography variant="body2" fontWeight="medium">
                      {cat.value === 'sales' ? '850 MB' : 
                       cat.value === 'purchase' ? '420 MB' : 
                       cat.value === 'shipping' ? '780 MB' : 
                       cat.value === 'customs' ? '210 MB' : '180 MB'}
                    </Typography>
                  </Box>
                  <Box sx={{ height: 8, bgcolor: 'grey.200', borderRadius: 4, overflow: 'hidden' }}>
                    <Box 
                      sx={{ 
                        height: '100%', 
                        width: `${cat.value === 'sales' ? 68 : 
                                cat.value === 'purchase' ? 34 : 
                                cat.value === 'shipping' ? 62 : 
                                cat.value === 'customs' ? 17 : 14}%`,
                        bgcolor: `${cat.color}.main`,
                        borderRadius: 4
                      }} 
                    />
                  </Box>
                </Box>
              ))}
            </Box>
            
            <Box sx={{ mt: 3, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
              <Typography variant="body2" color="textSecondary">
                Total Storage: 2.4 GB / 10 GB
              </Typography>
              <Box sx={{ height: 8, bgcolor: 'grey.300', borderRadius: 4, mt: 1, overflow: 'hidden' }}>
                <Box 
                  sx={{ 
                    height: '100%', 
                    width: '24%',
                    bgcolor: 'primary.main',
                    borderRadius: 4
                  }} 
                />
              </Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Document Dialog */}
      <DocumentDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedDocument(null);
        }}
        document={selectedDocument}
      />

      {/* Upload Dialog */}
      <UploadDialog
        open={uploadDialog}
        onClose={() => setUploadDialog(false)}
      />
    </Box>
  );
}

// Document Dialog Component
function DocumentDialog({ open, onClose, document }) {
  const [activeTab, setActiveTab] = useState(0);

  if (!document) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {getFileIcon(document.type)}
          <Typography variant="h6">{document.name}</Typography>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)} sx={{ mb: 3 }}>
            <Tab label="Details" />
            <Tab label="Preview" />
            <Tab label="Version History" />
            <Tab label="Sharing" />
          </Tabs>
          
          {activeTab === 0 && (
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  File Name
                </Typography>
                <Typography variant="body1">{document.name}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  File Type
                </Typography>
                <Typography variant="body1">{document.type}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  File Size
                </Typography>
                <Typography variant="body1">{formatFileSize(document.size)}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  Category
                </Typography>
                <Chip
                  label={documentCategories.find(c => c.value === document.category)?.label || document.category}
                  size="small"
                  color={documentCategories.find(c => c.value === document.category)?.color || 'default'}
                />
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  Upload Date
                </Typography>
                <Typography variant="body1">{document.date}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="textSecondary">
                  Status
                </Typography>
                <Chip
                  label="Approved"
                  size="small"
                  color="success"
                  icon={<CheckCircle fontSize="small" />}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="textSecondary">
                  Description
                </Typography>
                <Typography variant="body1">
                  Commercial invoice for sales order SO-00123. Contains details of electronic components shipment.
                </Typography>
              </Grid>
            </Grid>
          )}
          
          {activeTab === 1 && (
            <Box sx={{ 
              height: 400, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              bgcolor: 'grey.100',
              borderRadius: 1,
              p: 3
            }}>
              <Box sx={{ textAlign: 'center' }}>
                {getFileIcon(document.type)}
                <Typography variant="h6" sx={{ mt: 2 }}>
                  Document Preview
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                  PDF preview would be displayed here with PDF.js integration
                </Typography>
                <Button variant="outlined" sx={{ mt: 2 }}>
                  Open Full Preview
                </Button>
              </Box>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button startIcon={<Download />}>Download</Button>
        <Button variant="contained" startIcon={<Share />}>
          Share
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Upload Dialog Component
function UploadDialog({ open, onClose }) {
  const [files, setFiles] = useState([]);
  const [uploadProgress, setUploadProgress] = useState({});
  const [formData, setFormData] = useState({
    documentType: '',
    category: '',
    description: '',
    relatedTo: '',
    relatedId: '',
  });

  const handleFileSelect = (event) => {
    const selectedFiles = Array.from(event.target.files);
    setFiles(selectedFiles.map(file => ({
      file,
      progress: 0,
      status: 'pending'
    })));
  };

  const handleUpload = async () => {
    // Simulate upload progress
    files.forEach((fileObj, index) => {
      let progress = 0;
      const interval = setInterval(() => {
        progress += 10;
        setUploadProgress(prev => ({
          ...prev,
          [index]: progress
        }));
        
        if (progress >= 100) {
          clearInterval(interval);
          // Update file status
          setFiles(prev => prev.map((f, i) => 
            i === index ? { ...f, status: 'completed' } : f
          ));
        }
      }, 200);
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Upload Documents</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {/* File Drop Zone */}
          <Box
            sx={{
              border: '2px dashed',
              borderColor: 'grey.400',
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              mb: 3,
              cursor: 'pointer',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'primary.lightest'
              }
            }}
            onClick={() => document.getElementById('file-input').click()}
          >
            <CloudUpload sx={{ fontSize: 48, color: 'grey.500', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              Drop files here or click to browse
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Supports PDF, DOC, DOCX, XLS, XLSX, JPG, PNG (Max 10MB each)
            </Typography>
            <input
              id="file-input"
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileSelect}
            />
          </Box>

          {/* Selected Files */}
          {files.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle2" gutterBottom>
                Selected Files ({files.length})
              </Typography>
              <List dense>
                {files.map((fileObj, index) => (
                  <ListItem key={index} divider>
                    <ListItemIcon>
                      {getFileIcon(fileObj.file.type)}
                    </ListItemIcon>
                    <ListItemText
                      primary={fileObj.file.name}
                      secondary={`${(fileObj.file.size / 1024 / 1024).toFixed(2)} MB`}
                    />
                    <ListItemSecondaryAction>
                      {fileObj.status === 'completed' ? (
                        <CheckCircle color="success" />
                      ) : (
                        <Typography variant="caption">
                          {uploadProgress[index] || 0}%
                        </Typography>
                      )}
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>
            </Box>
          )}

          {/* Document Details */}
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Document Type</InputLabel>
                <Select
                  value={formData.documentType}
                  label="Document Type"
                  onChange={(e) => setFormData(prev => ({ ...prev, documentType: e.target.value }))}
                >
                  <MenuItem value="commercial_invoice">Commercial Invoice</MenuItem>
                  <MenuItem value="packing_list">Packing List</MenuItem>
                  <MenuItem value="bill_of_lading">Bill of Lading</MenuItem>
                  <MenuItem value="certificate_of_origin">Certificate of Origin</MenuItem>
                  <MenuItem value="insurance_certificate">Insurance Certificate</MenuItem>
                  <MenuItem value="customs_declaration">Customs Declaration</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth size="small">
                <InputLabel>Category</InputLabel>
                <Select
                  value={formData.category}
                  label="Category"
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                >
                  {documentCategories.map(cat => (
                    <MenuItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              />
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleUpload}
          disabled={files.length === 0}
          startIcon={<CloudUpload />}
        >
          Upload {files.length > 0 ? `(${files.length})` : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Helper function to get file icon (defined outside component)
function getFileIcon(mimeType) {
  const fileTypeIcons = {
    'application/pdf': <PdfIcon color="error" />,
    'image/jpeg': <ImageIcon color="primary" />,
    'image/png': <ImageIcon color="primary" />,
    'application/msword': <FileIcon color="info" />,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': <FileIcon color="info" />,
    'application/vnd.ms-excel': <FileIcon color="success" />,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': <FileIcon color="success" />,
  };
  return fileTypeIcons[mimeType] || <DescriptionIcon />;
}

// Helper function to format file size (defined outside component)
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default Documents;