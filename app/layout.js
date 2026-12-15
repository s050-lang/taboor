import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';
import ActiveOrdersButton from '@/components/ActiveOrdersButton';
import InstallAppBanner from '@/components/InstallAppBanner';
import { SITE_URL } from '@/lib/site';

const plex = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '700'],
  variable: '--font-plex',
  display: 'swap',
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'طابور | TABOOR — اطلب واستلم من الفرع',
    template: '%s | طابور',
  },
  description: 'اطلب من مطاعمك المفضلة وادفع عند الاستلام من الفرع.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'طابور',
    statusBarStyle: 'default',
  },
  openGraph: {
    siteName: 'طابور | TABOOR',
    locale: 'ar_SA',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" className={plex.variable}>
      <body>
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-5xl px-4 pb-28 pt-6">{children}</main>
          <ActiveOrdersButton />
          <InstallAppBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
