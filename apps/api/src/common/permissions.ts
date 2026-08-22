import { Role } from '@prisma/client';

export type Permission =
  | 'inbox.read' | 'inbox.reply'
  | 'orders.read' | 'orders.write' | 'orders.cancel' | 'orders.seePrices'
  | 'payments.read' | 'payments.verify'
  | 'catalog.read' | 'catalog.write'
  | 'inventory.read' | 'inventory.write'
  | 'customers.read' | 'customers.write'
  | 'analytics.read'
  | 'qr.read' | 'qr.write'
  | 'staff.read' | 'staff.write'
  | 'settings.read' | 'settings.write';

/**
 * One matrix. The API enforces it; the web app imports the same shape to hide UI.
 * UI gating is courtesy — this file is the security boundary.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: [
    'inbox.read', 'inbox.reply',
    'orders.read', 'orders.write', 'orders.cancel', 'orders.seePrices',
    'payments.read', 'payments.verify',
    'catalog.read', 'catalog.write',
    'inventory.read', 'inventory.write',
    'customers.read', 'customers.write',
    'analytics.read',
    'qr.read', 'qr.write',
    'staff.read', 'staff.write',
    'settings.read', 'settings.write',
  ],
  MANAGER: [
    'inbox.read', 'inbox.reply',
    'orders.read', 'orders.write', 'orders.cancel', 'orders.seePrices',
    'payments.read', 'payments.verify',
    'catalog.read', 'catalog.write',
    'inventory.read', 'inventory.write',
    'customers.read', 'customers.write',
    'analytics.read',
    'qr.read', 'qr.write',
  ],
  KITCHEN: ['orders.read', 'orders.write', 'inventory.read', 'inventory.write'],
  CASHIER: [
    'inbox.read', 'inbox.reply',
    'orders.read', 'orders.write', 'orders.seePrices',
    'payments.read', 'payments.verify',
    'customers.read',
  ],
};

export const can = (role: Role, permission: Permission) =>
  ROLE_PERMISSIONS[role].includes(permission);
