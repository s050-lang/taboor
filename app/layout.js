import { Tajawal, Reem_Kufi } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';

const tajawal = Tajawal({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '700'],
  variable: '--font-tajawal',
});
const kufi = Reem_Kufi({
  subsets: ['arabic', 'latin'],
  variable: '--font-kufi',
});

export const metadata = {
  title: 'طابور | TABOOR — اطلب واستلم من الفرع',
  description: 'اطلب من مطاعمك المفضلة وادفع عند الاستلام من الفرع.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" className={`${tajawal.variable} ${kufi.variable}`}>
      <body>
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-5xl px-4 pb-28 pt-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
