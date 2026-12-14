import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600; // يُحدَّث كل ساعة

export default async function sitemap() {
  const entries = [{ url: SITE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 }];

  try {
    const { data } = await supabase.from('restaurants').select('id, updated_at').eq('is_active', true);
    (data || []).forEach((r) =>
      entries.push({
        url: `${SITE_URL}/restaurant/${r.id}`,
        lastModified: r.updated_at ? new Date(r.updated_at) : new Date(),
        changeFrequency: 'daily',
        priority: 0.8,
      })
    );
  } catch {
    // نُبقي الصفحة الرئيسية على الأقل
  }

  return entries;
}
