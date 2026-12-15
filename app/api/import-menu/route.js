function makeFoodCardSvg(emoji, bgHex) {
  const ns = 'http://' + ['www', 'w3', 'org'].join('.') + '/2000/svg';
  const svg = `<svg xmlns="${ns}" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" rx="24" fill="${bgHex}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="130">${emoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FOOD_CARDS = {
  broasted: makeFoodCardSvg('🍗', '#FFF3E0'),
  burger: makeFoodCardSvg('🍔', '#FBE9E7'),
  sandwich: makeFoodCardSvg('🌯', '#FFF8E1'),
  fries: makeFoodCardSvg('🍟', '#FFFDE7'),
  sauce: makeFoodCardSvg('🥣', '#F3E5F5'),
  salad: makeFoodCardSvg('🥗', '#E8F5E9'),
  bread: makeFoodCardSvg('🫓', '#EFEBE9'),
  pizza: makeFoodCardSvg('🍕', '#FFEBEE'),
  grill: makeFoodCardSvg('🍢', '#FBE9E7'),
  rice: makeFoodCardSvg('🍛', '#FFF8E1'),
  drink: makeFoodCardSvg('🥤', '#E1F5FE'),
  dessert: makeFoodCardSvg('🍰', '#FCE4EC'),
  default: makeFoodCardSvg('🍽️', '#F5F5F5'),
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
2. إذا لم يذكر سعر واضح للوجبة، ضع السعر التقديري المعتاد أو 0.
3. كل عنصر يجب أن يحتوي على الحقول التالية بالضبط:
- "name": اسم الصنف بالعربية (نص)
- "image_key": اختر الكلمة الأنسب للصنف من القائمة التالية فقط: [${validKeys}]
- "price": السعر كرقم عشري أو صحيح فقط بدون عملة (مثال: 25 أو 18.5)
- "category": التصنيف بالعربية (مثال: وجبات رئيسية، مقبلات، صوصات، مشروبات)
- "description": وصف مختصر للصنف إن وجد أو نص فارغ ""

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

    const items = (Array.isArray(rawItems) ? rawItems : []).map((item) => {
      const key = String(item.image_key || '').trim();
      const numericPrice = parseFloat(convertArabicDigits(String(item.price || '0')).replace(/[^\d.]/g, '')) || 0;
      return {
        name: String(item.name || '').trim(),
        price: numericPrice,
        category: String(item.category || '').trim(),
        description: String(item.description || '').trim(),
        image_url: FOOD_CARDS[key] || FOOD_CARDS.default,
      };
    });

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: `حدث خطأ أثناء تحليل المنيو: ${err.message}` },
      { status: 500 }
    );
  }
}
