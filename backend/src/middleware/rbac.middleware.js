const authMiddleware = require('./auth.middleware');

function parsePermission(input) {
  if (!input) return null;
  if (typeof input === 'string') {
    const parts = input.split(':');
    return { module: parts[0], action: parts[1] || '*' };
  }
  return input;
}

function matchesPermission(userPerm, required) {
  if (!userPerm || !required) return false;
  const moduleMatches = userPerm.module === required.module;
  const actionMatches = required.action === '*' || userPerm.action === required.action;
  const resourceMatches = !required.resource_type || userPerm.resource_type === 'all' || userPerm.resource_type === required.resource_type;
  return moduleMatches && actionMatches && resourceMatches;
}

const rbac = {
  requirePermission: (permission) => {
    const required = parsePermission(permission);
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });

      // System admin bypass
      if (Array.isArray(req.user.roles) && req.user.roles.includes('system_admin')) return next();

      const userPermissions = req.user.permissions || [];
      const allowed = userPermissions.some(up => matchesPermission(up, required));
      if (!allowed) return res.status(403).json({ error: 'Insufficient permissions' });
      next();
    };
  },

  requireRole: (roles) => {
    // Reuse existing checkRole helper
    return authMiddleware.checkRole(roles);
  }
};

module.exports = rbac;
