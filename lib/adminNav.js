export const ADMIN_NAV = [
  {
    label: 'Menu',
    sectionClass: 'menu-section',
    links: [
      { href: '/admin', text: 'Générateur IK', icon: 'chat', featured: true },
      { href: '/admin/historique', text: 'Historique', icon: 'history' },
    ],
  },
  {
    label: 'Paramètres',
    links: [
      { href: '/admin/utilisateurs', text: 'Administrateurs', icon: 'shield', superAdminOnly: true },
    ],
  },
];

export const PAGE_TITLES = {
  '/admin': 'Générateur IK',
  '/admin/historique': 'Historique',
  '/admin/utilisateurs': 'Administrateurs',
};

export function titleForPath(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  for (const [path, title] of Object.entries(PAGE_TITLES)) {
    if (path !== '/admin' && pathname.startsWith(path)) return title;
  }
  return 'Fiches IK';
}
