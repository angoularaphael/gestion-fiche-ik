import AppBoot from './components/AppBoot';
import './globals.css';
import './ik-chat.css';

export const metadata = {
  title: 'Fiches IK — Guillaume CESSAC',
  description: 'Générateur de fiches indemnités kilométriques',
  applicationName: 'Fiches IK',
  icons: {
    icon: [{ url: '/favicon.png', sizes: '32x32', type: 'image/png' }],
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f172a',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <AppBoot>{children}</AppBoot>
      </body>
    </html>
  );
}
