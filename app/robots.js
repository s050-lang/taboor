import { SITE_URL } from '@/lib/site';

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // صفحات خاصة لا فائدة من أرشفتها
        disallow: ['/admin', '/restaurant-dashboard', '/order/', '/orders', '/login'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
