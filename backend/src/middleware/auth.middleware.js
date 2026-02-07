const authService = require('../services/auth.service');

const authMiddleware = {
    populate: (req, _res, next) => {
        try {
            const authHeader = req.headers.authorization;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                const token = authHeader.split(' ')[1];
                const decoded = authService.verifyToken(token);
                req.user = decoded;
            }
        } catch (err) {
            // ignore decode errors in populate; use authenticate to enforce
        }
        next();
    },

    authenticate: (req, res, next) => {
        try {
            const authHeader = req.headers.authorization;
            
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return res.status(401).json({ error: 'No token provided' });
            }
            
            const token = authHeader.split(' ')[1];
            const decoded = authService.verifyToken(token);
            
            req.user = decoded;
            next();
        } catch (error) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }
    },
    
    authorize: (requiredPermissions = []) => {
        return (req, res, next) => {
            if (!req.user) {
                return res.status(401).json({ error: 'Not authenticated' });
            }
            
            // System admin bypasses all permissions
            if (req.user.roles.includes('system_admin')) {
                return next();
            }
            
            // Check if user has all required permissions
            const userPermissions = req.user.permissions || [];
            
            const hasPermission = requiredPermissions.every(required => {
                return userPermissions.some(userPerm => 
                    userPerm.module === required.module &&
                    userPerm.action === required.action &&
                    (userPerm.resource_type === 'all' || userPerm.resource_type === required.resource_type)
                );
            });
            
            if (!hasPermission) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            
            next();
        };
    },
    
    checkRole: (requiredRoles = []) => {
        return (req, res, next) => {
            if (!req.user) {
                return res.status(401).json({ error: 'Not authenticated' });
            }
            
            const hasRole = requiredRoles.some(role => 
                req.user.roles.includes(role)
            );
            
            if (!hasRole) {
                return res.status(403).json({ error: 'Insufficient role privileges' });
            }
            
            next();
        };
    }
};

module.exports = authMiddleware;