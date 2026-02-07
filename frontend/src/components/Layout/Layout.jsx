import React, { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import permissionMenu from '../../config/permissionMenu';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  Snackbar,
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  Toolbar,
  Typography,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Badge,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import { Tooltip } from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard,
  Business,
  Inventory,
  ShoppingCart,
  LocalShipping,
  Description,
  Assessment,
  AttachMoney,
  CheckCircle,
  Settings,
  Security,
  Notifications,
  Logout,
  Person,
  Refresh,
  Warehouse,
} from '@mui/icons-material';
import { ExpandLess, ExpandMore, People, Storefront } from '@mui/icons-material';
import { TextField, Collapse } from '@mui/material';

const COLLAPSED_WIDTH = 72;
const EXPANDED_WIDTH = 240;

const menuItems = [
  { text: 'Company', icon: <Business />, path: '/companies' },
  { text: 'Customs', icon: <Description />, path: '/customs' },
  { text: 'Dashboard', icon: <Dashboard />, path: '/' },
  { text: 'Documents', icon: <Description />, path: '/documents' },
  { text: 'Inventory', icon: <Inventory />, path: '/inventory' },
  { text: 'Warehouses', icon: <Warehouse />, path: '/warehouses' },
  { text: 'Invoices', icon: <AttachMoney />, path: '/invoices' },
  { text: 'Products', icon: <Inventory />, path: '/products' },
  { text: 'Purchase Orders', icon: <ShoppingCart />, path: '/purchase-orders' },
  { text: 'Quality Control', icon: <CheckCircle />, path: '/quality' },
  { text: 'Reports', icon: <Assessment />, path: '/reports' },
  { text: 'Sales Orders', icon: <ShoppingCart />, path: '/orders' },
  { text: 'Settings', icon: <Settings />, path: '/settings' },
  { text: 'Shipping', icon: <LocalShipping />, path: '/shipping' },
  { text: 'User', icon: <Person />, path: '/users' },
    { text: 'Valuation', icon: <Assessment />, path: '/inventory/valuation' },
];

function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [menuSearch, setMenuSearch] = useState('');
  const [expanded, setExpanded] = useState({});
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isSm = useMediaQuery(theme.breakpoints.down('sm'));

  const handleDrawerToggle = () => {
    // On small screens toggle overlay drawer, on larger toggle collapsed state
    if (isSm) setMobileOpen(!mobileOpen);
    else setCollapsed((s) => !s);
  };

  const handleCollapseToggle = () => {
    setCollapsed((s) => !s);
  };

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleNotificationMenuOpen = (event) => {
    setNotificationAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setNotificationAnchor(null);
  };

  const handleCloseSnackbar = () => setSnackbar(s => ({ ...s, open: false }));

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    window.location.href = '/login';
  };

  // derive menu items based on user permissions
  const { user, refreshUser } = useAuth();

  const hasPermission = (perm) => {
    if (!perm) return true; // public to authenticated users
    if (!user) return false;
    // normalize roles: accept array of strings or objects with `name`
    const roles = Array.isArray(user.roles) ? user.roles.map(r => (typeof r === 'string' ? r : (r.name || r.role || ''))) : [];
    if (roles.includes('system_admin')) return true;

    const userPerms = user.permissions || [];
    const [needModule, needAction, needResource = 'all'] = (perm || '').split('.');

    return userPerms.some(up => {
      if (!up) return false;
      if (typeof up === 'string') {
        const [m, a, r = 'all'] = up.split('.');
        return m === needModule && a === needAction && (r === 'all' || r === needResource || needResource === 'all');
      }
      // object form
      const m = up.module || up.module_name || up.moduleName;
      const a = up.action;
      const r = up.resource_type || up.resource || up.resourceType || 'all';
      return m === needModule && a === needAction && (r === 'all' || r === needResource || needResource === 'all');
    });
  };

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 1 }}>
        {/* Drawer menu search (hidden when collapsed) */}
        {!collapsed && (
          <Box sx={{ px: 1, mb: 1 }}>
            <TextField size="small" placeholder="Filter menu..." value={menuSearch} onChange={(e) => setMenuSearch(e.target.value)} fullWidth />
          </Box>
        )}
        <List>
          {(() => {
            const filtered = permissionMenu.filter(i => hasPermission(i.permission));
            // apply text filter
            const matchesSearch = (item) => {
              if (!menuSearch) return true;
              const q = menuSearch.toLowerCase();
              if ((item.text || '').toLowerCase().includes(q)) return true;
              if (Array.isArray(item.children)) return item.children.some(c => (c.text||'').toLowerCase().includes(q));
              return false;
            };
            const visible = filtered.filter(matchesSearch);

            if (visible.length === 0) {
              const fallback = [
                { text: 'Dashboard', icon: Dashboard, path: '/' },
                { text: 'Profile', icon: Person, path: '/profile' },
                { text: 'Help', icon: Settings, path: '/help' },
              ];
              return fallback.map((item) => (
                <ListItem key={item.text} disablePadding sx={{ display: 'block' }}>
                  <Tooltip title={item.text} placement="right">
                    <ListItemButton
                      component={NavLink}
                      to={item.path}
                      sx={{ px: 2.5, py: 1.25, display: 'flex', alignItems: 'center', '&.active': { bgcolor: 'primary.main', color: 'white', '& .MuiListItemIcon-root': { color: 'white' } } }}
                    >
                      <ListItemIcon sx={{ color: 'primary.main', minWidth: 0, mr: collapsed ? 0 : 2, justifyContent: 'center' }}>
                        {item.icon ? React.createElement(item.icon) : null}
                      </ListItemIcon>
                      <ListItemText primary={item.text} sx={{ opacity: collapsed ? 0 : 1, transition: 'opacity 200ms' }} />
                    </ListItemButton>
                  </Tooltip>
                </ListItem>
              ));
            }

            return visible.map((item) => {
              if (Array.isArray(item.children) && item.children.length > 0) {
                const open = Boolean(expanded[item.text]);
                return (
                  <Box key={item.text}>
                    <ListItem disablePadding sx={{ display: 'block' }}>
                      <Tooltip title={item.text} placement="right">
                        <ListItemButton onClick={() => setExpanded(prev => ({ ...prev, [item.text]: !prev[item.text] }))} sx={{ px: 2.5, py: 1.25 }}>
                          <ListItemIcon sx={{ color: 'primary.main', minWidth: 0, mr: collapsed ? 0 : 2, justifyContent: 'center' }}>
                            {item.icon ? React.createElement(item.icon) : null}
                          </ListItemIcon>
                          <ListItemText primary={item.text} sx={{ opacity: collapsed ? 0 : 1, transition: 'opacity 200ms' }} />
                          {!collapsed && (open ? <ExpandLess /> : <ExpandMore />)}
                        </ListItemButton>
                      </Tooltip>
                    </ListItem>
                    <Collapse in={open && !collapsed} timeout="auto" unmountOnExit>
                      <List component="div" disablePadding>
                        {item.children.map((child) => (
                          hasPermission(child.permission) && (
                            <ListItem key={child.text} disablePadding>
                              <Tooltip title={child.text} placement="right">
                                <ListItemButton component={NavLink} to={child.path} sx={{ pl: 6, py: 1 }}>
                                  <ListItemIcon sx={{ color: 'primary.main', minWidth: 0, mr: 2 }}>{child.icon ? React.createElement(child.icon) : null}</ListItemIcon>
                                  <ListItemText primary={child.text} />
                                </ListItemButton>
                              </Tooltip>
                            </ListItem>
                          )
                        ))}
                      </List>
                    </Collapse>
                  </Box>
                );
              }

              return (
                <ListItem key={item.text} disablePadding sx={{ display: 'block' }}>
                  <Tooltip title={item.text} placement="right">
                    <ListItemButton
                      component={NavLink}
                      to={item.path}
                      sx={{
                        px: 2.5,
                        py: 1.25,
                        display: 'flex',
                        alignItems: 'center',
                        '&.active': {
                          bgcolor: 'primary.main',
                          color: 'white',
                          '& .MuiListItemIcon-root': { color: 'white' },
                        },
                      }}
                    >
                      <ListItemIcon sx={{ color: 'primary.main', minWidth: 0, mr: collapsed ? 0 : 2, justifyContent: 'center' }}>
                        {item.icon ? React.createElement(item.icon) : null}
                      </ListItemIcon>
                      <ListItemText primary={item.text} sx={{ opacity: collapsed ? 0 : 1, transition: 'opacity 200ms' }} />
                    </ListItemButton>
                  </Tooltip>
                </ListItem>
              );
            });
          })()}
        </List>
      </Box>
      {!collapsed && (
        <Box sx={{ p: 2, textAlign: 'center', mt: 'auto' }}>
          <Divider sx={{ mb: 1 }} />
          <Typography variant="body2" color="textSecondary" sx={{ fontSize: 12 }}>
            © 2025 BizTrade Cloud
          </Typography>
          <Typography variant="caption" color="textSecondary">
            V 2.0.0
          </Typography>
        </Box>
      )}
    </Box>
  );

  // determine selected menu item from current location
  const currentPath = location.pathname || '/';
  const selectedItem = menuItems.find((m) => m.path === currentPath) || menuItems.find((m) => currentPath.startsWith(m.path)) || menuItems[0];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
      <CssBaseline />
      {/* Header at top */}
      <AppBar position="fixed" sx={{ width: '100%', left: 0, zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 1 }}
          >
            <MenuIcon />
          </IconButton>

          {/* Logo and app name */}
          <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
            <Box component="img" src="/BizTradeCloud.png" alt="BizTrade Cloud" sx={{ height: 36, width: 36, mr: 1 }} />
            <Typography variant="h6" noWrap sx={{ mr: 2 }}>
              BizTrade Cloud
            </Typography>
          </Box>

          {/* Selected menu item (icon + title) */}
          {selectedItem && (
            <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', color: 'inherit', mr: 1 }}>
                {React.cloneElement(selectedItem.icon, { fontSize: 'small' })}
              </Box>
              <Typography variant="subtitle1" noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>
                {selectedItem.text}
              </Typography>
            </Box>
          )}

          {/* When nav is collapsed show compact menu search and footer in header */}
          {collapsed && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 2 }}>
              <TextField size="small" placeholder="Filter menu..." value={menuSearch} onChange={(e) => setMenuSearch(e.target.value)} sx={{ width: 220 }} />
              <Typography variant="caption" sx={{ display: { xs: 'none', sm: 'block' }, color: 'inherit' }}>© 2025 • V2.0.0</Typography>
            </Box>
          )}

          <Box sx={{ flexGrow: 1 }} />

          {/* Notifications */}
          <IconButton color="inherit" onClick={handleNotificationMenuOpen}>
            <Badge badgeContent={3} color="error">
              <Notifications />
            </Badge>
          </IconButton>
          {/* User Profile */}
          <IconButton onClick={handleProfileMenuOpen}>
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main' }}>
              <Person />
            </Avatar>
          </IconButton>
        </Toolbar>
      </AppBar>

      {/* Notification Menu */}
      <Menu
        anchorEl={notificationAnchor}
        open={Boolean(notificationAnchor)}
        onClose={handleMenuClose}
      >
        <MenuItem>New order received</MenuItem>
        <MenuItem>Shipment delayed</MenuItem>
        <MenuItem>Inventory low alert</MenuItem>
      </Menu>

      {/* Profile Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={() => { navigate('/profile'); handleMenuClose(); }}>
          <ListItemIcon>
            <Person fontSize="small" />
          </ListItemIcon>
          Profile
        </MenuItem>
        <MenuItem onClick={() => { navigate('/settings'); handleMenuClose(); }}>
          <ListItemIcon>
            <Settings fontSize="small" />
          </ListItemIcon>
          Account Settings
        </MenuItem>
        <MenuItem onClick={async () => { 
          try { 
            const res = await refreshUser();
            setSnackbar({ open: true, message: 'Permissions refreshed', severity: 'success' });
          } catch (e) {
            console.error(e);
            setSnackbar({ open: true, message: 'Failed to refresh permissions', severity: 'error' });
          }
          handleMenuClose();
        }}>
          <ListItemIcon>
            <Refresh fontSize="small" />
          </ListItemIcon>
          Refresh Permissions
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <Logout fontSize="small" />
          </ListItemIcon>
          Logout
        </MenuItem>
      </Menu>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Main layout: nav left, content right */}
      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0, mt: '64px' }}>
        {/* Navigation panel */}
        <Box
          component="nav"
          sx={{
            width: { xs: mobileOpen ? EXPANDED_WIDTH : 0, sm: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH },
            flexShrink: 0,
            height: '100%',
            display: { xs: mobileOpen ? 'block' : 'none', sm: 'block' },
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            zIndex: 1200,
            transition: 'width 200ms',
            overflow: 'hidden',
          }}
        >
          {drawer}
        </Box>
        {/* Main content area */}
        <Box
          component="main"
          sx={{ flexGrow: 1, p: 3, overflow: 'auto', minHeight: 0 }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}

export default Layout;