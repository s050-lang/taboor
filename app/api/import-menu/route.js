import { NextResponse } from 'next/server';

function makeFoodCardSvg(emoji, startHex, endHex, badgeText) {
  const ns = 'http://' + ['www', 'w3', 'org'].join('.') + '/2000/svg';
  const svg = [
    `<svg xmlns="${ns}" width="400" height="400" viewBox="0 0 400 400">`,
    '<defs>',
    `<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">`,
    `<stop offset="0%" stop-color="${startHex}"/>`,
    `<stop offset="100%" stop-color="${endHex}"/>`,
    '</linearGradient>',
    '</defs>',
    '<rect width="400" height="400" rx="36" fill="url(#bg)"/>',
    '<circle cx="200" cy="185" r="105" fill="#FFFFFF" fill-opacity="0.55"/>',
    `<text x="200" y="198" dominant-baseline="middle" text-anchor="middle" font-size="135">${emoji}</text>`,
    `<text x="200" y="340" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="24" fill="#333333" opacity="0.75">${badgeText}</text>`,
    '</svg>',
  ].join('');
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FOOD_CARDS = {
  broasted: makeFoodCardSvg('🍗', '#FFE0B2', '#FFB74D', 'بروستد مقرمش'),
  burger: makeFoodCardSvg('🍔', '#FFCCBC', '#FF8A65', 'برجر طازج'),
  sandwich: makeFoodCardSvg('🌯', '#FFF9C4', '#FFF176', 'ساندوتش'),
  fries: makeFoodCardSvg('🍟', '#FFF59D', '#FFD54F', 'بطاطس مقلية'),
  sauce: makeFoodCardSvg('🥣', '#E1BEE7', '#CE93D8', 'صوصات'),
  salad: makeFoodCardSvg('🥗', '#C8E6C9', '#81C784', 'سلطات طازجة'),
  bread: makeFoodCardSvg('🫓', '#D7CCC8', '#BCAAA4', 'مخبوزات'),
  pizza: makeFoodCardSvg('🍕', '#FFCDD2', '#E57373', 'بيتزا'),
  grill: makeFoodCardSvg('🍢', '#FFCCBC', '#FF7043', 'مشويات'),
  rice: makeFoodCardSvg('🍛', '#FFE082', '#FFD54F', 'أرز ووجبات'),
  drink: makeFoodCardSvg('🥤', '#B3E5FC', '#4FC3F7', 'مشروبات باردة'),
  dessert: makeFoodCardSvg('🍰', '#F8BBD0', '#F06292', 'حلويات'),
  default: makeFoodCardSvg('🍽️', '#E0F2F1', '#80CBC4', 'وجبة مميزة'),
};

function convertArabicDigits(str) {
  return String(str || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}

export async function POST(req) {
  try {
    const { url, rawText } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'مفتاح GEMINI_API_KEY غير مضاف في إعدادات البيئة (Vercel).' },
        { status: 500 }
      );
    }

    let sourceContent = rawText || '';

    if (url) {
      const pageRes = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      if (!pageRes.ok) {
        return NextResponse.json(
          { error: 'تعذّر فتح الرابط تلقائياً. انسخ نص المنيو من الصفحة والصقه في تبويب "عبر لصق نص المنيو".' },
          { status: 400 }
        );
      }
      const html = await pageRes.text();
      sourceContent = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .slice(0, 40000);
    }

    sourceContent = convertArabicDigits(sourceContent);

    if (!sourceContent.trim()) {
      return NextResponse.json({ error: 'يرجى إدخال رابط صحيح أو لصق نص المنيو.' }, { status: 400 });
    }

    const validKeys = Object.keys(FOOD_CARDS).join(', ');

    const prompt = `
استخرج جميع أصناف الطعام والمشروبات وأسعارها من النص التالي وأعدها بصيغة JSON Array فقط بدون أي نص إضافي.
قواعد مهمة جداً:
1. ابحث بدقة عن الرقم الموجود بجانب أو تحت اسم كل وجبة (سواء كان مكتوباً بجانب ريال، ر.س، SAR، أو رقم منفرد يمثل السعر).
2. تجاهل الروابط، القوائم الجانبية للموقع، حقوق النشر، وأرقام الهواتف. استخرج الوجبات والمشروبات فقط.
3. كل عنصر يجب أن يحتوي على الحقول التالية بالضبط:
- "name": اسم الصنف بالعربية بشكل نظيف ومرتب
- "image_key": اختر الكلمة الأنسب للصنف من القائمة التالية فقط: [${validKeys}]
- "price": السعر كرقم عشري أو صحيح فقط بدون عملة (مثال: 25 أو 18.5)
- "category": التصنيف بالعربية (مثال: وجبات رئيسية، مقبلات، صوصات، مشروبات)
- "description": وصف مختصر وجذاب للصنف بالعربية إن وجد في النص أو نص فارغ ""

النص:
${sourceContent}
`;

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const geminiUrl = `https://${host}/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${apiKey}`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });

    const rawResponse = await geminiRes.text();
    let geminiData;
    try {
      geminiData = JSON.parse(rawResponse);
    } catch {
      return NextResponse.json(
        { error: `خطأ من الخادم (${geminiRes.status}): ${rawResponse.slice(0, 120)}` },
        { status: 500 }
      );
    }

    if (!geminiRes.ok) {
      return NextResponse.json(
        { error: geminiData?.error?.message || 'خطأ من خدمة Gemini API.' },
        { status: 500 }
      );
    }

    const textOutput = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const rawItems = JSON.parse(textOutput);

    const items = (Array.isArray(rawItems) ? rawItems : [])
      .map((item) => {
        const key = String(item.image_key || '').trim();
        const numericPrice = parseFloat(convertArabicDigits(String(item.price || '0')).replace(/[^\d.]/g, '')) || 0;
        return {
          name: String(item.name || '').trim(),
          price: numericPrice,
          category: String(item.category || '').trim() || 'وجبات رئيسية',
          description: String(item.description || '').trim(),
          image_url: FOOD_CARDS[key] || FOOD_CARDS.default,
        };
      })
      .filter((item) => item.name.length > 1);

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: `حدث خطأ أثناء تحليل المنيو: ${err.message}` },
      { status: 500 }
    );
  }
}
