import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import AccountCircle from '@mui/icons-material/AccountCircle';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardActions,
  Button,
  IconButton,
  LinearProgress,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Inventory,
  LocalShipping,
  AttachMoney,
  People,
  Business,
  Warning,
  CheckCircle,
  Schedule,
  MoreVert,
} from '@mui/icons-material';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// Sample data for charts
const revenueData = [
  { month: 'Jan', revenue: 4000, expenses: 2400 },
  { month: 'Feb', revenue: 3000, expenses: 1398 },
  { month: 'Mar', revenue: 9800, expenses: 2000 },
  { month: 'Apr', revenue: 3908, expenses: 2780 },
  { month: 'May', revenue: 4800, expenses: 1890 },
  { month: 'Jun', revenue: 3800, expenses: 2390 },
];

const orderStatusData = [
  { name: 'Pending', value: 12, color: '#FF6B35' },
  { name: 'Processing', value: 19, color: '#FFC107' },
  { name: 'Shipped', value: 25, color: '#0078D4' },
  { name: 'Delivered', value: 44, color: '#00BC8C' },
];

const topProducts = [
  { id: 1, name: 'Electronic Components', sales: 1245, growth: 12 },
  { id: 2, name: 'Textile Materials', sales: 980, growth: 8 },
  { id: 3, name: 'Agricultural Products', sales: 765, growth: -3 },
  { id: 4, name: 'Machinery Parts', sales: 542, growth: 15 },
  { id: 5, name: 'Plastic Raw Materials', sales: 432, growth: 5 },
];

const recentActivities = [
  { id: 1, activity: 'New order #ORD-00123 received', time: '10 min ago', type: 'order' },
  { id: 2, activity: 'Shipment #SHP-0456 delayed', time: '1 hour ago', type: 'warning' },
  { id: 3, activity: 'Inventory low for SKU: PROD-001', time: '2 hours ago', type: 'alert' },
  { id: 4, activity: 'Payment received for INV-00789', time: '3 hours ago', type: 'payment' },
  { id: 5, activity: 'New customer registered', time: '5 hours ago', type: 'customer' },
];

function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.first_name || user?.firstName || '';
  const primaryRole = (() => {
    if (!user?.roles) return '';
    const r = user.roles[0];
    if (!r) return '';
    return typeof r === 'string' ? r : (r.name || '');
  })();

  return (
    <Box>
      {/* Welcome Header */}
      <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
        <AccountCircle sx={{ fontSize: 56, color: 'primary.main' }} />
        <Box>
          <Typography variant="h4" gutterBottom>
            Welcome back,
            <Box component="span" sx={{ fontWeight: 700, ml: 1 }}>{firstName || 'User'}</Box>
            {primaryRole && (
              <Chip label={primaryRole} size="small" sx={{ ml: 2 }} />
            )}
          </Typography>
          <Typography variant="body1" color="textSecondary">
            Here's what's happening with your business today.
          </Typography>
        </Box>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ bgcolor: 'primary.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <AttachMoney sx={{ color: 'primary.main' }} />
                </Box>
                <Box>
                  <Typography variant="h6">$24,580</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Today's Revenue
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUp sx={{ color: 'success.main', mr: 1 }} fontSize="small" />
                <Typography variant="body2" color="success.main">
                  +12.5% from yesterday
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ bgcolor: 'secondary.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <ShoppingCart sx={{ color: 'secondary.main' }} />
                </Box>
                <Box>
                  <Typography variant="h6">156</Typography>
                  <Typography variant="caption" color="textSecondary">
                    New Orders
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUp sx={{ color: 'success.main', mr: 1 }} fontSize="small" />
                <Typography variant="body2" color="success.main">
                  +8.2% from yesterday
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ bgcolor: 'warning.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <Inventory sx={{ color: 'warning.main' }} />
                </Box>
                <Box>
                  <Typography variant="h6">45</Typography>
                  <Typography variant="caption" color="textSecondary">
                    Low Stock Items
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Warning sx={{ color: 'error.main', mr: 1 }} fontSize="small" />
                <Typography variant="body2" color="error.main">
                  Needs attention
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ bgcolor: 'success.light', p: 1, borderRadius: 1, mr: 2 }}>
                  <LocalShipping sx={{ color: 'success.main' }} />
                </Box>
                <Box>
                  <Typography variant="h6">89%</Typography>
                  <Typography variant="caption" color="textSecondary">
                    On-time Delivery
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUp sx={{ color: 'success.main', mr: 1 }} fontSize="small" />
                <Typography variant="body2" color="success.main">
                  +2.1% from last month
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts Section */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* Revenue Chart */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6">Revenue Overview</Typography>
              <Chip label="Last 6 months" size="small" />
            </Box>
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="#0078D4" strokeWidth={2} />
                  <Line type="monotone" dataKey="expenses" stroke="#FF6B35" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>

        {/* Order Status Chart */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Order Status
            </Typography>
            <Box sx={{ height: 250, mt: 2 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={orderStatusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {orderStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Bottom Section */}
      <Grid container spacing={3}>
        {/* Top Products */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Top Selling Products
            </Typography>
            <List>
              {topProducts.map((product) => (
                <React.Fragment key={product.id}>
                  <ListItem
                    secondaryAction={
                      <Chip
                        label={`${product.growth > 0 ? '+' : ''}${product.growth}%`}
                        size="small"
                        color={product.growth > 0 ? 'success' : 'error'}
                        variant="outlined"
                      />
                    }
                  >
                    <ListItemIcon>
                      {product.growth > 0 ? (
                        <TrendingUp color="success" />
                      ) : (
                        <TrendingDown color="error" />
                      )}
                    </ListItemIcon>
                    <ListItemText
                      primary={product.name}
                      secondary={`${product.sales.toLocaleString()} units sold`}
                    />
                  </ListItem>
                  <Divider component="li" />
                </React.Fragment>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Recent Activities */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Recent Activities</Typography>
              <Button size="small" color="primary">
                View All
              </Button>
            </Box>
            <List>
              {recentActivities.map((activity) => (
                <ListItem key={activity.id}>
                  <ListItemIcon>
                    {activity.type === 'warning' ? (
                      <Warning color="warning" />
                    ) : activity.type === 'alert' ? (
                      <Warning color="error" />
                    ) : activity.type === 'payment' ? (
                      <AttachMoney color="success" />
                    ) : activity.type === 'customer' ? (
                      <People color="info" />
                    ) : (
                      <ShoppingCart color="primary" />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={activity.activity}
                    secondary={activity.time}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Paper sx={{ p: 3, mt: 4 }}>
        <Typography variant="h6" gutterBottom>
          Quick Actions
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={6} sm={3}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<ShoppingCart />}
              sx={{ py: 1.5 }}
            >
              New Order
            </Button>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<Business />}
              sx={{ py: 1.5 }}
            >
              Add Customer
            </Button>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<Inventory />}
              sx={{ py: 1.5 }}
            >
              Check Inventory
            </Button>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<LocalShipping />}
              sx={{ py: 1.5 }}
            >
              Track Shipment
            </Button>
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
}

export default Dashboard;