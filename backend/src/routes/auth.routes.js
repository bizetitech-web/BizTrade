const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const authService = require('../services/auth.service');
const authMiddleware = require('../middleware/auth.middleware');
const Audit = require('../models/audit.model');
const LoginHistory = require('../models/login.model');
const User = require('../models/user.model');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const RefreshTokenModel = require('../models/refreshToken.model');

// rate limiter for login attempts (per IP)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: process.env.NODE_ENV === 'production' ? 10 : 100, // more generous in dev
    standardHeaders: true,
    legacyHeaders: false,
    // Only count failed attempts (so successful logins don't contribute)
    skipSuccessfulRequests: true,
    // Key by IP + email when available to avoid blocking multiple users behind one IP
    keyGenerator: (req /*, res*/) => {
        const email = req && req.body && req.body.email ? String(req.body.email).toLowerCase() : '';
        return `${req.ip}:${email}`;
    },
    message: { error: 'Too many login attempts, please wait a few minutes.' },
});

// Login validation
const loginValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 })
];

// Register validation
const registerValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
    body('department').isIn(['procurement', 'sales', 'logistics', 'warehouse', 'finance', 'management', 'admin'])
];

// Login endpoint
router.post('/login', loginLimiter, loginValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;
    let userRecord = null;
    try {
        userRecord = await User.findByEmail(email);
    } catch (e) {
        // continue
    }

    try {
        const result = await authService.login(email, password);
        // log successful login
        try {
            await LoginHistory.record({ userId: result.user.id, ip: req.ip, successful: true, userAgent: req.get('User-Agent') });
        } catch (e) {
            console.error('Failed to record login history:', e);
        }
        try {
            await Audit.log({ userId: result.user.id, eventType: 'auth.login', ip: req.ip, userAgent: req.get('User-Agent') });
        } catch (e) {
            console.error('Failed to write audit log for login:', e);
        }
        return res.json(result);
    } catch (error) {
        // log failed login attempt
        const uid = userRecord ? userRecord.id : null;
        try {
            await LoginHistory.record({ userId: uid, ip: req.ip, successful: false, userAgent: req.get('User-Agent') });
        } catch (e) {
            console.error('Failed to record failed login history:', e);
        }
        try {
            await Audit.log({ userId: uid, eventType: 'auth.login_failed', ip: req.ip, userAgent: req.get('User-Agent'), meta: { email } });
        } catch (e) {
            console.error('Failed to write audit log for failed login:', e);
        }
        return res.status(401).json({ error: error.message });
    }
});

// Register endpoint
router.post('/register', registerValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        // TODO: Implement user registration logic
        // This would typically be restricted to admin users
        res.status(201).json({ message: 'Registration endpoint' });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Refresh token endpoint (rotation)
router.post('/refresh', async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({ error: 'Refresh token required' });
        }

        const result = await authService.refreshAccessToken(refreshToken);
        // result: { accessToken, refreshToken }
        await Audit.log({ eventType: 'auth.refresh', ip: req.ip, userAgent: req.get('User-Agent') });
        res.json(result);
    } catch (error) {
        res.status(401).json({ error: error.message });
    }
});

// Change password endpoint
router.post('/change-password', authMiddleware.authenticate, [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.userId;
        const authUser = await User.findForAuthById(userId);
        if (!authUser) return res.status(404).json({ error: 'User not found' });

        const match = await bcrypt.compare(currentPassword, authUser.password_hash);
        if (!match) return res.status(400).json({ error: 'Current password is incorrect' });

        await User.updatePassword(userId, newPassword);
        await Audit.log({ userId, eventType: 'auth.change_password', ip: req.ip, userAgent: req.get('User-Agent') });
        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Logout endpoint
// Logout endpoint - revoke refresh token or all tokens for current user
router.post('/logout', authMiddleware.authenticate, async (req, res) => {
    try {
        const { refreshToken, all } = req.body || {};
        if (all) {
            await RefreshTokenModel.revokeAllForUser(req.user.userId);
            await Audit.log({ userId: req.user.userId, eventType: 'auth.logout_all', ip: req.ip, userAgent: req.get('User-Agent') });
            return res.json({ message: 'All sessions revoked' });
        }

        if (refreshToken) {
            await RefreshTokenModel.revoke(refreshToken);
            await Audit.log({ userId: req.user.userId, eventType: 'auth.logout', ip: req.ip, userAgent: req.get('User-Agent') });
            return res.json({ message: 'Session revoked' });
        }

        // default: revoke all
        await RefreshTokenModel.revokeAllForUser(req.user.userId);
        await Audit.log({ userId: req.user.userId, eventType: 'auth.logout_all', ip: req.ip, userAgent: req.get('User-Agent') });
        res.json({ message: 'Logged out and sessions revoked' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get current user
router.get('/me', authMiddleware.authenticate, async (req, res) => {
    try {
        const User = require('../models/user.model');
        const user = await User.findById(req.user.userId);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        const roles = await User.getRoles(req.user.userId);
        const permissions = await User.getPermissions(req.user.userId);
        
        res.json({
            user,
            roles,
            permissions
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;