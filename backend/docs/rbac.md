# RBAC and User Management API

This document summarizes the new RBAC-related endpoints added to the backend.

## Roles
- GET /api/roles - List all roles (admin only)
- GET /api/roles/:id - Get role details
- POST /api/roles - Create new role (admin only)
- PUT /api/roles/:id - Update role (admin only)
- DELETE /api/roles/:id - Soft delete role (admin only)
- GET /api/roles/:id/permissions - List permissions for a role
- PUT /api/roles/:id/permissions - Replace permissions for a role (admin only)

## Permissions
- GET /api/permissions - List all permissions (admin only)
- GET /api/permissions/modules - List unique modules (admin only)
- POST /api/permissions/bulk-upsert - Bulk upsert permissions (admin only)

## Users
- GET /api/users - List users (admin only)
- GET /api/users/:id - Get user details
- POST /api/users - Create user (admin only)
- PUT /api/users/:id - Update user
- DELETE /api/users/:id - Soft delete user (admin only)
- GET /api/users/:id/roles - Get a user's roles
- PUT /api/users/:id/roles - Update a user's roles (admin only)

## Audit Logs
- GET /api/audit-logs - (TBD) view audit logs (admin only)

## Notes
- Migrations for RBAC are included in `backend/src/database/rbac.sql` and can be applied by running `node scripts/run-rbac-migrations.js` or `npm run migrate:rbac`.
- Permissions can be discovered/registered by preparing a list of permission objects and calling the bulk-upsert endpoint.
- Audit logs are written to `audit_logs` table for important operations; add additional calls to `Audit.log(...)` in other route handlers as needed.
