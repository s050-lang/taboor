import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/site';

// عنوان ووصف خاصان بكل مطعم (يظهران في جوجل ومشاركات واتساب)
export async function generateMetadata({ params }) {
  const { id } = await params;
  const { data: r } = await supabase
    .from('restaurants')
    .select('name, branch_name, description, city, logo_url')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle();

  if (!r) return { title: 'مطعم غير موجود', robots: { index: false } };

  const title = r.branch_name ? `${r.name} — ${r.branch_name}` : r.name;
  const description =
    r.description || `اطلب مسبقاً من ${r.name}${r.city ? ` في ${r.city}` : ''} وادفع عند الاستلام من الفرع عبر طابور.`;
  const url = `${SITE_URL}/restaurant/${id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'ar_SA', type: 'website', images: r.logo_url ? [r.logo_url] : undefined },
  };
}

export default function RestaurantLayout({ children }) {
  return children;
}
