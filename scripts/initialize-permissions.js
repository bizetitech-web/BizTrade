#!/usr/bin/env node
const PermissionDiscovery = require('../backend/src/services/permission-discovery.service');

(async () => {
  try {
    console.log('Scanning routes for permissions...');
    const report = await PermissionDiscovery.compareAndReport();
    console.log(`Discovered ${report.discovered.length} permission candidates, missing ${report.missing.length}`);
    if (report.missing.length > 0) {
      console.log('Registering missing permissions...');
      const regs = await PermissionDiscovery.initializeMissing();
      console.log(`Registered ${regs.length} permissions`);
    } else {
      console.log('No missing permissions to register');
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
