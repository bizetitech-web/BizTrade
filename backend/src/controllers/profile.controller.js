const { validationResult } = require('express-validator');
const User = require('../models/user.model');
const UserPreference = require('../models/userPreference.model');
const LoginHistory = require('../models/loginHistory.model');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Simple disk storage for avatars under /uploads/avatars
const uploadDir = path.join(process.cwd(), 'uploads', 'avatars');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar_${req.user.id}_${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) return cb(new Error('Invalid file type'));
    cb(null, true);
  }
});

const profileController = {
  getProfile: async (req, res, next) => {
    try {
      const user = await User.findById(req.user.id);
      const prefs = await UserPreference.getByUserId(req.user.id);
      res.json({ user, preferences: prefs });
    } catch (err) { next(err); }
  },

  updateProfile: async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const fields = {};
      const allowed = ['first_name', 'last_name', 'phone', 'department', 'job_title'];
      for (const key of allowed) if (req.body[key] !== undefined) fields[key] = req.body[key];

      const updated = await User.update(req.user.id, fields);
      res.json({ user: updated });
    } catch (err) { next(err); }
  },

  changePassword: async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { currentPassword, newPassword } = req.body;
      const authUser = await User.findForAuthById(req.user.id);
      const match = await bcrypt.compare(currentPassword, authUser.password_hash);
      if (!match) return res.status(400).json({ error: 'Current password is incorrect' });

      await User.updatePassword(req.user.id, newPassword);
      res.json({ message: 'Password updated' });
    } catch (err) { next(err); }
  },

  uploadAvatar: [upload.single('avatar'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
      const avatarPath = `/uploads/avatars/${req.file.filename}`;
      // remove previous avatar file if present (non-fatal)
      try {
        const existing = await User.findById(req.user.id);
        if (existing && existing.avatar_url && existing.avatar_url.startsWith('/uploads/avatars/')) {
          const prevFile = path.join(process.cwd(), existing.avatar_url.replace('/uploads/', 'uploads/'));
          if (fs.existsSync(prevFile)) {
            try { fs.unlinkSync(prevFile); } catch (e) { console.warn('Failed to remove previous avatar', e); }
          }
        }
      } catch (e) {
        console.warn('Error while removing previous avatar (continuing):', e);
      }

      const updated = await User.updateAvatar(req.user.id, avatarPath);
      res.json({ avatar: updated.avatar_url });
    } catch (err) { next(err); }
  }],

  deleteAvatar: async (req, res, next) => {
    try {
      const user = await User.findById(req.user.id);
      if (user && user.avatar_url) {
        const filePath = path.join(process.cwd(), user.avatar_url.replace('/uploads/', 'uploads/'));
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
      const updated = await User.updateAvatar(req.user.id, null);
      res.json({ avatar: updated.avatar_url });
    } catch (err) { next(err); }
  },

  getLoginHistory: async (req, res, next) => {
    try {
      const { page = 1, limit = 20, from = null, to = null } = req.query;
      const data = await LoginHistory.findByUserId(req.user.id, { limit: parseInt(limit, 10), page: parseInt(page, 10), from, to });
      res.json(data);
    } catch (err) { next(err); }
  },

  getPreferences: async (req, res, next) => {
    try {
      const prefs = await UserPreference.getByUserId(req.user.id);
      res.json(prefs || { theme: 'system', language: 'en', notifications_enabled: true, email_notifications: true });
    } catch (err) { next(err); }
  },

  updatePreferences: async (req, res, next) => {
    try {
      const { theme, language, notifications_enabled, email_notifications } = req.body;
      const prefs = await UserPreference.upsert(req.user.id, { theme, language, notifications_enabled, email_notifications });
      res.json(prefs);
    } catch (err) { next(err); }
  }
};

module.exports = profileController;
