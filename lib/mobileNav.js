export const MOBILE_TABS = [
  { href: '/admin', label: 'Générateur', icon: 'chat', exact: true },
  { href: '/admin/historique', label: 'Historique', icon: 'history' },
  { href: '/admin/utilisateurs', label: 'Admin', icon: 'shield', superAdminOnly: true },
];

export function isTabActive(pathname, href, exact = false) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
