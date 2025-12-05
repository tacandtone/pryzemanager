import prisma from '../config/database';
import { hashPassword } from '../utils/hash';

async function seed() {
  console.log('🌱 Starting database seeding...');

  try {
    // ========== CREATE ROLES ==========
    console.log('Creating roles...');

    const roles = [
      { key: 'ORG_ADMIN', description: 'Organization administrator with full access' },
      { key: 'PRICING_MANAGER', description: 'Manage pricing and price lists' },
      { key: 'APPROVER', description: 'Approve and reject releases' },
      { key: 'VIEWER', description: 'Read-only access to pricing data' },
    ];

    for (const role of roles) {
      await prisma.role.upsert({
        where: { key: role.key },
        update: {},
        create: role,
      });
      console.log(`  ✅ Role: ${role.key}`);
    }

    // ========== CREATE PERMISSIONS ==========
    console.log('\nCreating permissions...');

    const permissions = [
      { key: 'price.read', description: 'Read pricing data' },
      { key: 'price.write', description: 'Create and modify pricing data' },
      { key: 'release.manage', description: 'Manage version releases' },
      { key: 'admin.users', description: 'Manage users and roles' },
      { key: 'audit.view', description: 'View audit logs' },
    ];

    for (const perm of permissions) {
      await prisma.permission.upsert({
        where: { key: perm.key },
        update: {},
        create: perm,
      });
      console.log(`  ✅ Permission: ${perm.key}`);
    }

    // ========== ASSIGN PERMISSIONS TO ROLES ==========
    console.log('\nAssigning permissions to roles...');

    const rolePermissions = {
      ORG_ADMIN: ['price.read', 'price.write', 'release.manage', 'admin.users', 'audit.view'],
      PRICING_MANAGER: ['price.read', 'price.write', 'release.manage', 'audit.view'],
      APPROVER: ['price.read', 'release.manage'],
      VIEWER: ['price.read'],
    };

    for (const [roleKey, permKeys] of Object.entries(rolePermissions)) {
      const role = await prisma.role.findUnique({ where: { key: roleKey } });
      if (!role) continue;

      for (const permKey of permKeys) {
        const permission = await prisma.permission.findUnique({ where: { key: permKey } });
        if (!permission) continue;

        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId: permission.id,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId: permission.id,
          },
        });
      }
      console.log(`  ✅ ${roleKey}: ${permKeys.length} permissions assigned`);
    }

    // ========== CREATE DEMO ORGANIZATION (OPTIONAL) ==========
    if (process.env.SEED_DEMO_DATA === 'true') {
      console.log('\n Creating demo organization...');

      const demoOrg = await prisma.organization.upsert({
        where: { slug: 'acme-corp' },
        update: {},
        create: {
          name: 'ACME Corporation',
          slug: 'acme-corp',
        },
      });
      console.log(`  ✅ Organization: ${demoOrg.name}`);

      // Create root org unit
      const rootOrgUnit = await prisma.orgUnit.upsert({
        where: { id: 'demo-root' },
        update: {},
        create: {
          id: 'demo-root',
          organizationId: demoOrg.id,
          name: 'Root',
          pathLtree: 'root',
        },
      });

      // Create demo user
      const demoPassword = await hashPassword('Demo1234!');
      const demoUser = await prisma.user.upsert({
        where: { email: 'admin@acme-corp.com' },
        update: {},
        create: {
          email: 'admin@acme-corp.com',
          name: 'Demo Admin',
          passwordHash: demoPassword,
          isActive: true,
          memberships: {
            create: {
              organizationId: demoOrg.id,
            },
          },
        },
      });
      console.log(`  ✅ Demo User: ${demoUser.email} (password: Demo1234!)`);

      // Assign admin role
      const adminRole = await prisma.role.findUnique({ where: { key: 'ORG_ADMIN' } });
      if (adminRole) {
        await prisma.userRoleAssignment.upsert({
          where: {
            userId_roleId_orgUnitId: {
              userId: demoUser.id,
              roleId: adminRole.id,
              orgUnitId: rootOrgUnit.id,
            },
          },
          update: {},
          create: {
            userId: demoUser.id,
            roleId: adminRole.id,
            orgUnitId: rootOrgUnit.id,
          },
        });
        console.log(`  ✅ Assigned ORG_ADMIN role to demo user`);
      }

      // Create sample products
      console.log('\n Creating sample products...');
      const products = [
        { sku: 'PROD-001', name: 'Widget A', uom: 'EA' },
        { sku: 'PROD-002', name: 'Widget B', uom: 'EA' },
        { sku: 'PROD-003', name: 'Service Package', uom: 'HR' },
      ];

      for (const prod of products) {
        await prisma.product.upsert({
          where: {
            organizationId_sku: {
              organizationId: demoOrg.id,
              sku: prod.sku,
            },
          },
          update: {},
          create: {
            organizationId: demoOrg.id,
            ...prod,
          },
        });
        console.log(`  ✅ Product: ${prod.name}`);
      }

      // Create sample markets
      console.log('\nCreating sample markets...');
      const markets = [
        { code: 'US', name: 'United States', locale: 'en-US' },
        { code: 'EU', name: 'European Union', locale: 'en-EU' },
        { code: 'SE', name: 'Sweden', locale: 'sv-SE' },
      ];

      for (const market of markets) {
        await prisma.market.upsert({
          where: {
            organizationId_code: {
              organizationId: demoOrg.id,
              code: market.code,
            },
          },
          update: {},
          create: {
            organizationId: demoOrg.id,
            ...market,
          },
        });
        console.log(`  ✅ Market: ${market.name}`);
      }
    }

    console.log('\n✨ Seeding completed successfully!');
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  }
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

