import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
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
  LinearProgress,
  Menu,
  Divider,
  InputAdornment,
} from '@mui/material';
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineDot,
  TimelineConnector,
  TimelineContent,
  TimelineOppositeContent,
} from '@mui/lab';
import {
  Add,
  Search,
  LocalShipping,
  CheckCircle,
  Pending,
  Edit,
  Visibility,
  Print,
  Download,
  MoreVert,
  LocationOn,
  Schedule,
  Flight,
  DirectionsBoat,
  LocalShipping as TruckIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

const shippingStatus = [
  { label: 'Booked', value: 'booked', color: 'info', icon: <Pending /> },
  { label: 'In Transit', value: 'in_transit', color: 'warning', icon: <LocalShipping /> },
  { label: 'At Port', value: 'at_port', color: 'primary', icon: <LocationOn /> },
  { label: 'Customs', value: 'customs_clearance', color: 'secondary', icon: <Schedule /> },
  { label: 'Delivered', value: 'delivered', color: 'success', icon: <CheckCircle /> },
];

const shippingMethods = [
  { value: 'sea', label: 'Sea Freight', icon: <DirectionsBoat /> },
  { value: 'air', label: 'Air Freight', icon: <Flight /> },
  { value: 'land', label: 'Land Transport', icon: <TruckIcon /> },
  { value: 'courier', label: 'Courier', icon: <LocalShipping /> },
];

function Shipping() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    method: '',
    page: 0,
    pageSize: 10,
  });
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [statusMenu, setStatusMenu] = useState({ anchorEl: null, shipment: null });
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const roles = currentUser?.roles || [];
  const canChangeStatus = roles.some((r) => ['system_admin', 'logistics_manager', 'procurement_manager'].includes(r));

  const { data, isLoading } = useQuery({
    queryKey: ['shipments', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.method) params.append('method', filters.method);
      if (filters.search) params.append('search', filters.search);
      params.append('page', filters.page + 1);
      params.append('limit', filters.pageSize);

      const response = await axios.get(`/api/shipping?${params}`);
      return response.data;
    },
  });

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['shipments-summary'],
    queryFn: async () => {
      const r = await axios.get('/api/shipping/summary/cards');
      return r.data;
    },
    staleTime: 60_000,
  });

  const getStatusColor = (status) => {
    const step = shippingStatus.find((s) => s.value === status);
    return step ? step.color : 'default';
  };

  const getMethodIcon = (method) => {
    const m = shippingMethods.find((entry) => entry.value === method);
    return m ? m.icon : <LocalShipping />;
  };

  const handleView = async (shipment) => {
    setSelectedShipment({ loading: true });
    setOpenDialog(true);
    try {
      const r = await axios.get(`/api/shipping/${shipment.id}`);
      setSelectedShipment(r.data);
    } catch (err) {
      setSelectedShipment({ error: err?.response?.data?.error || err?.message || 'Failed to load shipment' });
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: 0 }));
  };

  const openStatusMenu = (event, shipment) => setStatusMenu({ anchorEl: event.currentTarget, shipment });
  const closeStatusMenu = () => setStatusMenu({ anchorEl: null, shipment: null });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => axios.put(`/api/shipping/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries(['shipments']);
      queryClient.invalidateQueries(['shipments-summary']);
    },
  });

  const handleStatusChange = (nextStatus) => {
    if (!statusMenu.shipment) return;
    statusMutation.mutate({ id: statusMenu.shipment.id, status: nextStatus }, { onSettled: closeStatusMenu });
  };

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Shipping & Logistics
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Track shipments and manage logistics
        </Typography>
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Total Shipments', value: summaryData?.total ?? '—', color: 'info', Icon: Pending },
          { label: 'Booked', value: summaryData?.booked ?? '—', color: 'info', Icon: Pending },
          { label: 'In Transit', value: summaryData?.in_transit ?? '—', color: 'warning', Icon: LocalShipping },
          { label: 'Customs', value: summaryData?.customs ?? '—', color: 'primary', Icon: Schedule },
          { label: 'Delivered', value: summaryData?.delivered ?? '—', color: 'success', Icon: CheckCircle },
        ].map((card, idx) => (
          <Grid item xs={12} sm={6} md={3} key={card.label + idx}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Box sx={{ bgcolor: `${card.color}.light`, p: 1, borderRadius: 1, mr: 2, width: 40, height: 40, display: 'grid', placeItems: 'center' }}>
                    {isSummaryLoading ? <LinearProgress sx={{ width: '100%' }} /> : <card.Icon color={card.color} />}
                  </Box>
                  <Box>
                    <Typography variant="h6">{isSummaryLoading ? '...' : card.value}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {card.label}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search shipments (reference, carrier, tracking)"
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: 240, flex: '1 1 260px' }}
          />

          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              {shippingStatus.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Method</InputLabel>
            <Select
              label="Method"
              value={filters.method}
              onChange={(e) => handleFilterChange('method', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              {shippingMethods.map((m) => (
                <MenuItem key={m.value} value={m.value}>
                  {m.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<Add />} onClick={() => setOpenDialog(true)}>
              New Shipment
            </Button>
          </Box>
        </Box>
      </Paper>

      <Paper sx={{ width: '100%', mb: 2 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Reference</TableCell>
                <TableCell>Carrier</TableCell>
                <TableCell>Method</TableCell>
                <TableCell>Origin</TableCell>
                <TableCell>Destination</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.shipments?.slice(filters.page * filters.pageSize, (filters.page + 1) * filters.pageSize).map((shipment) => (
                <TableRow key={shipment.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {shipment.shipment_reference}
                    </Typography>
                    {shipment.tracking_number && (
                      <Typography variant="caption" color="text.secondary">
                        Track: {shipment.tracking_number}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{shipment.carrier_name || '-'}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getMethodIcon(shipment.shipping_method)}
                      <Typography variant="body2">
                        {shippingMethods.find((m) => m.value === shipment.shipping_method)?.label}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>{shipment.port_of_loading || '-'}</TableCell>
                  <TableCell>{shipment.port_of_discharge || '-'}</TableCell>
                  <TableCell>
                    <Chip
                      icon={shippingStatus.find((s) => s.value === shipment.status)?.icon}
                      label={shipment.status.replace('_', ' ').toUpperCase()}
                      size="small"
                      color={getStatusColor(shipment.status)}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleView(shipment)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleView(shipment)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      {canChangeStatus && (
                        <IconButton size="small" onClick={(e) => openStatusMenu(e, shipment)} title="Change status">
                          <MoreVert fontSize="small" />
                        </IconButton>
                      )}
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
          onPageChange={(e, newPage) => setFilters((prev) => ({ ...prev, page: newPage }))}
          onRowsPerPageChange={(e) => setFilters((prev) => ({ ...prev, pageSize: parseInt(e.target.value, 10), page: 0 }))}
        />
      </Paper>

      <Menu anchorEl={statusMenu.anchorEl} open={Boolean(statusMenu.anchorEl)} onClose={closeStatusMenu}>
        {shippingStatus.map((s) => (
          <MenuItem
            key={s.value}
            onClick={() => handleStatusChange(s.value)}
            disabled={!statusMenu.shipment || statusMenu.shipment.status === s.value || statusMutation.isLoading}
          >
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Shipment Tracking
        </Typography>
        <Grid container spacing={3}>
          <Grid item xs={12} md={8}>
            <Box sx={{ bgcolor: 'grey.100', borderRadius: 1, p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Shipment Tracking Map
              </Typography>
              <Typography variant="caption" color="text.secondary">
                (Integration with tracking APIs would go here)
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} md={4}>
            <Typography variant="subtitle2" gutterBottom>
              Active Shipments
            </Typography>
            {[1, 2, 3].map((i) => (
              <Card key={i} sx={{ mb: 1 }}>
                <CardContent sx={{ py: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">SHP-00{i}</Typography>
                    <Chip label="In Transit" size="small" color="warning" />
                  </Box>
                  <LinearProgress variant="determinate" value={i * 25} sx={{ mt: 1 }} />
                </CardContent>
              </Card>
            ))}
          </Grid>
        </Grid>
      </Paper>

      <ShipmentDialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setSelectedShipment(null);
        }}
        shipment={selectedShipment}
      />
    </Box>
  );
}

function ShipmentDialog({ open, onClose, shipment }) {
  const timelineEvents = [
    { time: '2024-01-10 10:00', event: 'Shipment Booked', location: 'Shanghai Port' },
    { time: '2024-01-12 14:30', event: 'Loaded onto Vessel', location: 'Shanghai Port' },
    { time: '2024-01-12 18:00', event: 'Departed Origin', location: 'East China Sea' },
    { time: '2024-01-25 08:00', event: 'Arrived at Port', location: 'Los Angeles Port' },
    { time: '2024-01-26 09:30', event: 'Customs Clearance', location: 'LA Customs' },
    { time: '2024-01-27 16:00', event: 'Delivered', location: 'Warehouse' },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>{shipment ? `Shipment: ${shipment.shipment_reference}` : 'New Shipment'}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          {shipment ? (
            shipment.loading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LinearProgress sx={{ flex: 1 }} />
                <Typography variant="body2">Loading shipment...</Typography>
              </Box>
            ) : shipment.error ? (
              <Typography variant="body2" color="error">
                {shipment.error}
              </Typography>
            ) : (
              <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                  <Paper sx={{ p: 3, mb: 3 }}>
                    <Typography variant="h6" gutterBottom>
                      Shipment Timeline
                    </Typography>
                    <Timeline position="alternate">
                      {timelineEvents.map((event, index) => (
                        <TimelineItem key={index}>
                          <TimelineOppositeContent color="text.secondary">{event.time}</TimelineOppositeContent>
                          <TimelineSeparator>
                            <TimelineDot color={index < 4 ? 'primary' : 'success'}>
                              {index === 0 ? <LocalShipping /> : index === 5 ? <CheckCircle /> : <Schedule />}
                            </TimelineDot>
                            {index < timelineEvents.length - 1 && <TimelineConnector />}
                          </TimelineSeparator>
                          <TimelineContent>
                            <Typography variant="body2">{event.event}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {event.location}
                            </Typography>
                          </TimelineContent>
                        </TimelineItem>
                      ))}
                    </Timeline>
                  </Paper>

                  <Paper sx={{ p: 3 }}>
                    <Typography variant="h6" gutterBottom>
                      Shipment Details
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Vessel/Flight
                        </Typography>
                        <Typography variant="body1">{shipment.vessel_flight_number || 'N/A'}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Carrier Reference
                        </Typography>
                        <Typography variant="body1">{shipment.carrier_reference || 'N/A'}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Estimated Departure
                        </Typography>
                        <Typography variant="body1">
                          {shipment.estimated_departure_date ? new Date(shipment.estimated_departure_date).toLocaleDateString() : 'N/A'}
                        </Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Estimated Arrival
                        </Typography>
                        <Typography variant="body1">
                          {shipment.estimated_arrival_date ? new Date(shipment.estimated_arrival_date).toLocaleDateString() : 'N/A'}
                        </Typography>
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>

                <Grid item xs={12} md={4}>
                  <Paper sx={{ p: 3, mb: 3 }}>
                    <Typography variant="h6" gutterBottom>
                      Cost Summary
                    </Typography>
                    <Box sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Freight Charges</Typography>
                        <Typography variant="body2" fontWeight="medium">
                          ${parseFloat(shipment.freight_charges || 0).toFixed(2)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Insurance</Typography>
                        <Typography variant="body2" fontWeight="medium">
                          ${parseFloat(shipment.insurance_charges || 0).toFixed(2)}
                        </Typography>
                      </Box>
                      <Divider sx={{ my: 1 }} />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="subtitle1">Total Charges</Typography>
                        <Typography variant="subtitle1" fontWeight="bold">
                          ${parseFloat(shipment.total_charges || 0).toFixed(2)}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>

                  <Paper sx={{ p: 3 }}>
                    <Typography variant="h6" gutterBottom>
                      Quick Actions
                    </Typography>
                    <Grid container spacing={1}>
                      <Grid item xs={6}>
                        <Button fullWidth variant="outlined" startIcon={<Print />}>
                          Print Docs
                        </Button>
                      </Grid>
                      <Grid item xs={6}>
                        <Button fullWidth variant="outlined" startIcon={<Download />}>
                          Export
                        </Button>
                      </Grid>
                      <Grid item xs={12}>
                        <Button fullWidth variant="contained" startIcon={<Edit />}>
                          Update Status
                        </Button>
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              </Grid>
            )
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                <TextField fullWidth size="small" label="Shipment Reference" placeholder="e.g., SHP-2025-001" required sx={{ flex: '1 1 260px' }} />
                <TextField fullWidth size="small" label="Tracking Number" placeholder="Carrier tracking ID" sx={{ flex: '1 1 260px' }} />

                <FormControl size="small" fullWidth sx={{ flex: '1 1 240px' }}>
                  <InputLabel>Shipping Method</InputLabel>
                  <Select label="Shipping Method">
                    {shippingMethods.map((method) => (
                      <MenuItem key={method.value} value={method.value}>
                        {method.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth sx={{ flex: '1 1 240px' }}>
                  <InputLabel>Carrier</InputLabel>
                  <Select label="Carrier">
                    <MenuItem value="maersk">Maersk Line</MenuItem>
                    <MenuItem value="cma">CMA CGM</MenuItem>
                    <MenuItem value="dhl">DHL</MenuItem>
                  </Select>
                </FormControl>

                <TextField fullWidth size="small" label="Freight Forwarder" placeholder="Forwarder name" sx={{ flex: '1 1 240px' }} />
                <TextField fullWidth size="small" label="Vessel / Flight No." placeholder="e.g., MAEU1234" sx={{ flex: '1 1 240px' }} />

                <TextField fullWidth size="small" label="Port of Loading" placeholder="e.g., Shanghai" sx={{ flex: '1 1 240px' }} />
                <TextField fullWidth size="small" label="Port of Discharge" placeholder="e.g., Los Angeles" sx={{ flex: '1 1 240px' }} />

                <TextField fullWidth size="small" type="date" label="ETD" InputLabelProps={{ shrink: true }} sx={{ flex: '1 1 200px' }} />
                <TextField fullWidth size="small" type="date" label="ETA" InputLabelProps={{ shrink: true }} sx={{ flex: '1 1 200px' }} />
              </Box>

              <Divider />

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                <TextField fullWidth size="small" label="Incoterm" placeholder="FOB, CIF, EXW" sx={{ flex: '1 1 200px' }} />
                <TextField fullWidth size="small" label="Customer Reference" placeholder="PO or SO reference" sx={{ flex: '1 1 240px' }} />
                <TextField fullWidth size="small" label="Freight Charges" type="number" inputProps={{ min: 0, step: 0.01 }} sx={{ flex: '1 1 200px' }} />
                <TextField fullWidth size="small" label="Insurance" type="number" inputProps={{ min: 0, step: 0.01 }} sx={{ flex: '1 1 200px' }} />
                <TextField
                  fullWidth
                  size="small"
                  label="Notes"
                  placeholder="Special handling, documents, customs notes"
                  multiline
                  minRows={3}
                  sx={{ flex: '1 1 100%', minWidth: 320 }}
                />
              </Box>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{shipment ? 'Close' : 'Cancel'}</Button>
        {!shipment && (
          <Button variant="contained" onClick={onClose}>
            Create Shipment
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default Shipping;