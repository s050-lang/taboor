import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import Link from 'next/link';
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
      <body className="flex min-h-screen flex-col">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6">{children}</main>
          <footer className="border-t border-line bg-paper">
            <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-ink/65 sm:flex-row">
              <p className="font-medium text-ink/80">طابور TABOOR — اطلب واستلم من الفرع</p>
              <div className="flex items-center gap-3">
                <Link
                  href="/partner"
                  className="rounded-full border border-pine/35 bg-pine/10 px-3.5 py-1.5 font-bold text-pine transition hover:bg-pine/20"
                >
                  انضم كشريك
                </Link>
                <Link
                  href="/login"
                  className="rounded-full bg-pine px-3.5 py-1.5 font-bold text-white transition hover:bg-pine-dark"
                >
                  دخول الشركاء
                </Link>
              </div>
            </div>
          </footer>
          <ActiveOrdersButton />
          <InstallAppBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
