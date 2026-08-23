/** Mirror of the API matrix. This hides UI only — the API is the real boundary. */
export type Role = 'OWNER' | 'MANAGER' | 'KITCHEN' | 'CASHIER';

export const ROLE_HINT: Record<Role, string> = {
  OWNER: 'Full access to every screen and setting.',
  MANAGER: 'Runs the shop day to day. No staff or billing settings.',
  KITCHEN: 'Sees the board and stock only. No prices, no customers.',
  CASHIER: 'Takes orders and verifies mobile money. No stock edits.',
};

export const NAV = [
  { group: 'Daily run', items: [
    { href: '/inbox',     label: 'Inbox',     icon: '💬', perm: 'inbox.read' },
    { href: '/orders',    label: 'Orders',    icon: '▦',  perm: 'orders.read' },
    { href: '/kitchen',   label: 'Kitchen display', icon: '🍳', perm: 'orders.write' },
    { href: '/payments',  label: 'Payments',  icon: '₵',  perm: 'payments.read' },
  ]},
  { group: 'Stock & menu', items: [
    { href: '/menu',      label: 'Menu',      icon: '▤',  perm: 'catalog.read' },
    { href: '/inventory', label: 'Inventory', icon: '◫',  perm: 'inventory.read' },
  ]},
  { group: 'Grow', items: [
    { href: '/customers', label: 'Customers', icon: '◍',  perm: 'customers.read' },
    { href: '/dashboard', label: 'Dashboard', icon: '◔',  perm: 'analytics.read' },
  ]},
  { group: 'Setup', items: [
    { href: '/staff',     label: 'Staff & roles', icon: '◉', perm: 'staff.read' },
    { href: '/qr',        label: 'QR codes',      icon: '▣', perm: 'qr.read' },
    { href: '/settings',  label: 'Settings',      icon: '⚙', perm: 'settings.read' },
  ]},
] as const;
