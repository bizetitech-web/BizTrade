const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const RefreshToken = require('../models/refreshToken.model');
const Audit = require('../models/audit.model');
const authService = require('../services/auth.service');

// List active sessions for current user
router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const sessions = await RefreshToken.findByUser(req.user.userId, { includeRevoked: false });
    res.json(sessions);
  } catch (err) {
    console.error('List sessions error:', err);
    res.status(500).json({ error: 'Failed to list sessions' });
  }
});

// Admin: list sessions for a given user
router.get('/user/:id', authMiddleware.authenticate, rbac.requireRole(['system_admin']), async (req, res) => {
  try {
    const sessions = await RefreshToken.findByUser(req.params.id, { includeRevoked: true });
    res.json(sessions);
  } catch (err) {
    console.error('Admin list sessions error:', err);
    res.status(500).json({ error: 'Failed to list user sessions' });
  }
});

// Revoke a session by id (current user or admin)
router.post('/:id/revoke', authMiddleware.authenticate, async (req, res) => {
  try {
    const session = await RefreshToken.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });

    // If not admin, ensure this session belongs to current user
    if (!req.user.roles.includes('system_admin') && session.user_id !== req.user.userId) {
      return res.status(403).json({ error: 'Not allowed to revoke this session' });
    }

    await RefreshToken.revokeById(session.id);
    await Audit.log({ userId: req.user.userId, eventType: 'session.revoke', resourceType: 'session', resourceId: session.id, ip: req.ip, userAgent: req.get('User-Agent') });
    res.json({ message: 'Session revoked' });
  } catch (err) {
    console.error('Revoke session error:', err);
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

// Revoke by refresh token (no access token required) - useful for logout flows
router.post('/revoke-by-token', async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken is required' });

    // Verify refresh token signature to extract user id
    let decoded;
    try {
      decoded = authService.verifyRefreshToken(refreshToken);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid refresh token' });
    }

    const stored = await RefreshToken.findByToken(refreshToken);
    if (!stored) return res.status(404).json({ error: 'Session not found' });

    await RefreshToken.revoke(refreshToken);
    try {
      await Audit.log({ userId: decoded.userId, eventType: 'session.revoke_by_token', resourceType: 'session', resourceId: stored.id, ip: req.ip, userAgent: req.get('User-Agent') });
    } catch (e) {
      console.error('Failed to write audit for revoke-by-token:', e);
    }

    res.json({ message: 'Session revoked' });
  } catch (err) {
    console.error('Revoke by token error:', err);
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

// Revoke current session by refresh token (authenticated) - ensures ownership unless admin
router.post('/current/revoke', authMiddleware.authenticate, async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken is required' });

    let decoded;
    try {
      decoded = authService.verifyRefreshToken(refreshToken);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid refresh token' });
    }

    if (decoded.userId !== req.user.userId && !req.user.roles.includes('system_admin')) {
      return res.status(403).json({ error: 'Not allowed to revoke this session' });
    }

    const stored = await RefreshToken.findByToken(refreshToken);
    if (!stored) return res.status(404).json({ error: 'Session not found' });

    await RefreshToken.revoke(refreshToken);
    await Audit.log({ userId: req.user.userId, eventType: 'session.revoke_current', resourceType: 'session', resourceId: stored.id, ip: req.ip, userAgent: req.get('User-Agent') });
    res.json({ message: 'Current session revoked' });
  } catch (err) {
    console.error('Revoke current session error:', err);
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

module.exports = router;
