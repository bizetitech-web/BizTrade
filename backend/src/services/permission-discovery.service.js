const fs = require('fs');
const path = require('path');
const Permission = require('../models/permission.model');

class PermissionDiscovery {
  static async scanRoutesForPermissions(baseDir = path.join(__dirname, '..', 'routes')) {
    const files = fs.readdirSync(baseDir);
    const found = [];
    for (const f of files) {
      const full = path.join(baseDir, f);
      if (fs.statSync(full).isDirectory()) {
        found.push(...await this.scanRoutesForPermissions(full));
        continue;
      }
      if (!f.endsWith('.js')) continue;
      const content = fs.readFileSync(full, 'utf8');
      const regex = /@permission\s+([A-Za-z0-9_\.]+)/g;
      let m;
      while ((m = regex.exec(content)) !== null) {
        const p = m[1];
        const parts = p.split('.');
        found.push({ module: parts[0] || 'unknown', action: parts[1] || 'view', resource_type: parts[2] || 'all', description: `Discovered from ${f}` });
      }
    }
    return found;
  }

  static async compareAndReport() {
    const discovered = await this.scanRoutesForPermissions();
    const existing = await Permission.findAll({ limit: 10000, page: 1 });
    const existingSet = new Set((existing.rows || []).map(p => `${p.module}.${p.action}.${p.resource_type}`));
    const missing = [];
    for (const p of discovered) {
      const key = `${p.module}.${p.action}.${p.resource_type}`;
      if (!existingSet.has(key)) missing.push(p);
    }
    return { discovered, missing };
  }

  static async initializeMissing() {
    const report = await this.compareAndReport();
    if (!report.missing || report.missing.length === 0) return [];
    return Permission.bulkRegister(report.missing.map(p => ({ module: p.module, action: p.action, resource_type: p.resource_type, description: p.description })));
  }
}

module.exports = PermissionDiscovery;
