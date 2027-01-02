import { Permission } from '@dawood/contracts';

const PREFIXES: Array<{ prefix: string; read: Permission; write: Permission }> = [
  { prefix: '/leads', read: 'leads.read', write: 'leads.write' },
  { prefix: '/customers', read: 'customers.read', write: 'customers.write' },
  { prefix: '/properties', read: 'properties.read', write: 'properties.write' },
  { prefix: '/site-inspections', read: 'inspections.read', write: 'inspections.write' },
  { prefix: '/designs', read: 'designs.read', write: 'designs.write' },
  { prefix: '/quotations', read: 'quotations.read', write: 'quotations.write' },
  { prefix: '/contracts', read: 'contracts.read', write: 'contracts.write' },
  { prefix: '/change-orders', read: 'change_orders.read', write: 'change_orders.write' },
  { prefix: '/projects', read: 'projects.read', write: 'projects.write' },
  { prefix: '/work-items', read: 'work_items.read', write: 'work_items.write' },
  { prefix: '/defects', read: 'work_items.read', write: 'work_items.write' },
  { prefix: '/corrective-tasks', read: 'work_items.read', write: 'work_items.write' },
  { prefix: '/warranties', read: 'handover.read', write: 'handover.write' },
  { prefix: '/daily-reports', read: 'daily_reports.read', write: 'daily_reports.write' },
  { prefix: '/workforce', read: 'workforce.read', write: 'workforce.write' },
  { prefix: '/procurement', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/receipts', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/expenses', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/stock', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/material-usage', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/substitutions', read: 'procurement.read', write: 'procurement.write' },
  { prefix: '/quality-checks', read: 'quality.read', write: 'quality.write' },
  { prefix: '/finance', read: 'finance.read', write: 'finance.write' },
  { prefix: '/handover', read: 'handover.read', write: 'handover.write' },
  { prefix: '/documents', read: 'documents.read', write: 'documents.write' },
  { prefix: '/notifications', read: 'notifications.read', write: 'notifications.read' },
  { prefix: '/reports', read: 'reports.read', write: 'reports.read' },
  { prefix: '/users', read: 'users.manage', write: 'users.manage' },
  { prefix: '/roles', read: 'roles.manage', write: 'roles.manage' },
  { prefix: '/portal', read: 'portal.read', write: 'portal.read' },
];

export function permissionForRequest(method: string, rawPath: string): Permission | null {
  const path = rawPath.replace(/^\/api\/v1/, '').split('?')[0] || '/';
  if (path === '/auth/me' || path === '/auth/switch-company' || path === '/health') return null;
  const match = PREFIXES.find((row) => path === row.prefix || path.startsWith(`${row.prefix}/`));
  if (!match) return null;
  return method.toUpperCase() === 'GET' ? match.read : match.write;
}
