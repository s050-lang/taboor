import { NextResponse } from 'next/server';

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
        .slice(0, 35000);
    }

    if (!sourceContent.trim()) {
      return NextResponse.json({ error: 'يرجى إدخال رابط صحيح أو لصق نص المنيو.' }, { status: 400 });
    }

    const prompt = `
استخرج جميع أصناف الطعام والمشروبات من النص التالي وأعدها بصيغة JSON Array فقط بدون أي نص إضافي.
كل عنصر يجب أن يحتوي على الحقول التالية بالضبط:
- "name": اسم الصنف بالعربية (نص)
- "price": السعر كرقم فقط بدون عملة (مثال: 25 أو 18.5)
- "category": التصنيف بالعربية (مثال: وجبات رئيسية، مقبلات، مشروبات، حلويات)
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
    const items = JSON.parse(textOutput);

    return NextResponse.json({ items: Array.isArray(items) ? items : [] });
  } catch (err) {
    return NextResponse.json(
      { error: `حدث خطأ أثناء تحليل المنيو: ${err.message}` },
      { status: 500 }
    );
  }
}
