const auth = require('./auth.middleware');

function parsePermissionString(str) {
  if (!str || typeof str !== 'string') return null;
  const parts = str.split('.');
  return {
    module: parts[0] || null,
    action: parts[1] || '*',
    resource_type: parts[2] || '*'
  };
}

function hasPermission(user, required) {
  if (!user) return false;
  // system_admin bypass
  if (Array.isArray(user.roles) && user.roles.includes('system_admin')) return true;
  const perms = user.permissions || [];
  return perms.some(up => {
    if (required.module && up.module !== required.module) return false;
    if (required.action && required.action !== '*' && up.action !== required.action) return false;
    if (required.resource_type && required.resource_type !== '*' && up.resource_type !== 'all' && up.resource_type !== required.resource_type) return false;
    return true;
  });
}

const permission = {
  checkPermission: (permStr) => {
    const required = parsePermissionString(permStr);
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      if (hasPermission(req.user, required)) return next();
      return res.status(403).json({ error: 'Insufficient permissions' });
    };
  },

  checkPermissions: (permList) => {
    const required = permList.map(parsePermissionString);
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      for (const r of required) {
        if (!hasPermission(req.user, r)) return res.status(403).json({ error: 'Insufficient permissions' });
      }
      return next();
    };
  },

  parsePermissionString
};

module.exports = permission;
