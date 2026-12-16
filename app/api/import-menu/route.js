import { NextResponse } from 'next/server';

const ALLOWED_CATEGORIES = [
  'وجبات رئيسية',
  'ساندوتشات وبرجر',
  'مقبلات ومقليات',
  'مشروبات',
  'حلويات',
];

function normalizeDigits(value) {
  return String(value ?? '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function cleanHtmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePrice(rawPrice) {
  const normalized = normalizeDigits(rawPrice).replace(/[^\d.]/g, '');
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
}

async function fetchMenuPageText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    return cleanHtmlToText(html).slice(0, 30000);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildMenuPrompt(sourceContent) {
  return `
أنت مساعد منظم قوائم طعام لمنصة "طابور".
استخرج جميع أصناف الطعام والمشروبات وأسعارها من النص التالي وأعدها بصيغة JSON Array فقط بدون أي نص إضافي.

قواعد الاستخراج:
1. استخرج السعر المرتبط بكل صنف (سواء كان مكتوباً بجانب ريال، ر.س، SAR، أو رقماً واضحاً يمثل السعر).
2. تجاهل الروابط، القوائم الجانبية للموقع، حقوق النشر، وأرقام الهواتف.
3. كل عنصر يجب أن يحتوي على الحقول التالية فقط:
   - "name": اسم الصنف بالعربية بشكل نظيف ومرتب
   - "price": السعر كرقم فقط بدون عملة (مثال: 25 أو 18.5)
   - "category": اختر أقرب تصنيف من القائمة التالية: [${ALLOWED_CATEGORIES.join('، ')}]
   - "description": وصف مختصر وواضح للصنف بالعربية إن وجد، وإلا نص فارغ ""

النص:
${sourceContent}
`.trim();
}

function sanitizeImportedItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];

  return rawItems
    .map((item) => {
      const name = String(item?.name || '').trim();
      const rawCategory = String(item?.category || '').trim();
      const category = ALLOWED_CATEGORIES.includes(rawCategory)
        ? rawCategory
        : rawCategory || 'وجبات رئيسية';
      const description = String(item?.description || '').trim();

      return {
        name,
        price: parsePrice(item?.price),
        category,
        description,
        image_url: null,
      };
    })
    .filter((item) => item.name.length > 1);
}

export async function POST(req) {
  try {
    const body = await req.json();
    const url = String(body?.url || '').trim();
    const rawText = String(body?.rawText || '').trim();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'مفتاح GEMINI_API_KEY غير مضاف في إعدادات البيئة (Vercel).' },
        { status: 500 }
      );
    }

    let sourceContent = rawText;

    if (!sourceContent && url) {
      const fetchedText = await fetchMenuPageText(url);
      if (!fetchedText) {
        return NextResponse.json(
          {
            error:
              'تعذّر فتح الرابط تلقائياً. انسخ نص المنيو من الصفحة والصقه في تبويب "عبر لصق نص المنيو".',
          },
          { status: 400 }
        );
      }
      sourceContent = fetchedText;
    }

    sourceContent = normalizeDigits(sourceContent);

    if (!sourceContent.trim()) {
      return NextResponse.json(
        { error: 'يرجى إدخال رابط صحيح أو لصق نص المنيو.' },
        { status: 400 }
      );
    }

    const geminiEndpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${apiKey}`;

    const geminiRes = await fetch(geminiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildMenuPrompt(sourceContent) }] }],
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
        { error: `استجابة غير متوقعة من الخادم (${geminiRes.status}).` },
        { status: 500 }
      );
    }

    if (!geminiRes.ok) {
      return NextResponse.json(
        { error: geminiData?.error?.message || 'خطأ من خدمة Gemini API.' },
        { status: 500 }
      );
    }

    const jsonOutput = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const parsedItems = JSON.parse(jsonOutput);
    const items = sanitizeImportedItems(parsedItems);

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: `حدث خطأ أثناء تحليل المنيو: ${err.message}` },
      { status: 500 }
    );
  }
}
