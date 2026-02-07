const express = require('express');
const { body, check } = require('express-validator');
const router = express.Router();
const profileController = require('../controllers/profile.controller');
const auth = require('../middleware/auth.middleware');

// GET current user's profile
router.get('/', auth.authenticate, profileController.getProfile);

// Update profile
router.put('/', auth.authenticate, [
  body('first_name').optional().isLength({ min: 1 }).withMessage('First name required').matches(/^[\p{L} .'\-]+$/u).withMessage('Invalid characters in first name'),
  body('last_name').optional().isLength({ min: 1 }).withMessage('Last name required').matches(/^[\p{L} .'\-]+$/u).withMessage('Invalid characters in last name'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('department').optional().isIn(['procurement','sales','logistics','warehouse','finance','management','admin']).withMessage('Invalid department'),
  body('job_title').optional().isString().trim().isLength({ max: 100 })
], profileController.updateProfile);

// Change password
router.post('/change-password', auth.authenticate, [
  body('currentPassword').exists().withMessage('Current password required'),
  body('newPassword').isLength({ min: 8 }).withMessage('Password too short').matches(/[A-Z]/).withMessage('Must include uppercase').matches(/[a-z]/).withMessage('Must include lowercase').matches(/[0-9]/).withMessage('Must include number')
], profileController.changePassword);

// Avatar upload
router.post('/avatar', auth.authenticate, profileController.uploadAvatar);
router.delete('/avatar', auth.authenticate, profileController.deleteAvatar);

// Login history
router.get('/login-history', auth.authenticate, profileController.getLoginHistory);

// Preferences
router.get('/preferences', auth.authenticate, profileController.getPreferences);
router.put('/preferences', auth.authenticate, [
  body('theme').optional().isIn(['light','dark','system']),
  body('language').optional().isString(),
  body('notifications_enabled').optional().isBoolean(),
  body('email_notifications').optional().isBoolean()
], profileController.updatePreferences);

module.exports = router;
