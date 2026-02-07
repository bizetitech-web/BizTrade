const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const ms = require('ms');

class AuthService {
    constructor() {
        this.jwtSecret = process.env.JWT_SECRET;
        this.jwtExpiresIn = process.env.JWT_EXPIRES_IN;
        this.refreshSecret = process.env.JWT_REFRESH_SECRET;
        this.refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN;
        this.maxLoginAttempts = 5;
        this.lockDuration = 15 * 60 * 1000; // 15 minutes
        if (!this.jwtSecret) console.warn('JWT_SECRET is not set. Access token signing will fail.');
        if (!this.refreshSecret) console.warn('JWT_REFRESH_SECRET is not set. Refresh token signing will fail.');
    }
    
    async login(email, password) {
        const user = await User.findByEmail(email);
        
        if (!user) {
            throw new Error('Invalid credentials');
        }
        
        // Check if account is locked
        if (user.locked_until && new Date(user.locked_until) > new Date()) {
            throw new Error('Account is temporarily locked. Please try again later.');
        }
        
        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!isValidPassword) {
            // Increment login attempts
            const loginAttempts = user.login_attempts + 1;
            let lockedUntil = null;
            
            if (loginAttempts >= this.maxLoginAttempts) {
                lockedUntil = new Date(Date.now() + this.lockDuration);
            }
            
            await User.updateLoginInfo(user.id, {
                lastLoginAt: null,
                loginAttempts,
                lockedUntil
            });
            
            throw new Error('Invalid credentials');
        }
        
        // Reset login attempts on successful login
        await User.updateLoginInfo(user.id, {
            lastLoginAt: new Date(),
            loginAttempts: 0,
            lockedUntil: null
        });
        
        // Check if user must change password
        if (user.must_change_password) {
            return {
                requiresPasswordChange: true,
                userId: user.id
            };
        }
        
        // Get user roles and permissions
        const roles = await User.getRoles(user.id);
        const permissions = await User.getPermissions(user.id);
        
        // Generate tokens
        const accessToken = this.generateAccessToken(user, roles, permissions);
        const refreshToken = this.generateRefreshToken(user.id);

        // Persist refresh token for rotation/revocation
        const expiresInMs = ms(this.refreshExpiresIn || '7d');
        const expiresAt = new Date(Date.now() + (typeof expiresInMs === 'number' ? expiresInMs : 7 * 24 * 60 * 60 * 1000));
        await RefreshToken.create({ token: refreshToken, userId: user.id, expiresAt });

        return {
            user: {
                id: user.id,
                uuid: user.uuid,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                department: user.department,
                jobTitle: user.job_title,
                avatarUrl: user.avatar_url
            },
            roles,
            permissions,
            accessToken,
            refreshToken
        };
    }
    
    generateAccessToken(user, roles, permissions) {
        const payload = {
            userId: user.id,
            email: user.email,
            roles: roles.map(r => r.name),
            permissions
        };
        
        return jwt.sign(payload, this.jwtSecret, {
            expiresIn: this.jwtExpiresIn
        });
    }
    
    generateRefreshToken(userId) {
        return jwt.sign({ userId }, this.refreshSecret, {
            expiresIn: this.refreshExpiresIn
        });
    }
    
    verifyToken(token) {
        try {
            return jwt.verify(token, this.jwtSecret);
        } catch (error) {
            throw new Error('Invalid token');
        }
    }
    
    verifyRefreshToken(token) {
        try {
            return jwt.verify(token, this.refreshSecret);
        } catch (error) {
            throw new Error('Invalid refresh token');
        }
    }
    
    async refreshAccessToken(refreshToken) {
        const decoded = this.verifyRefreshToken(refreshToken);
        const user = await User.findById(decoded.userId);

        if (!user) {
            throw new Error('User not found');
        }

        // Verify refresh token exists and not revoked
        const stored = await RefreshToken.findByToken(refreshToken);
        if (!stored || stored.revoked) {
            throw new Error('Refresh token revoked or not found');
        }
        if (new Date(stored.expires_at) < new Date()) {
            throw new Error('Refresh token expired');
        }

        // Rotate: create new refresh token and revoke old
        const newRefreshToken = this.generateRefreshToken(user.id);
        const expiresInMs = ms(this.refreshExpiresIn || '7d');
        const expiresAt = new Date(Date.now() + (typeof expiresInMs === 'number' ? expiresInMs : 7 * 24 * 60 * 60 * 1000));
        await RefreshToken.create({ token: newRefreshToken, userId: user.id, expiresAt });
        await RefreshToken.revoke(refreshToken, newRefreshToken);

        const roles = await User.getRoles(user.id);
        const permissions = await User.getPermissions(user.id);

        const accessToken = this.generateAccessToken(user, roles, permissions);
        return { accessToken, refreshToken: newRefreshToken };
    }
}

module.exports = new AuthService();