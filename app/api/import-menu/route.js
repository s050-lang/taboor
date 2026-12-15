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
          'User-Agent': 'Mozilla/5.0 (compatible; TaboorMenuBot/1.0)',
        },
      });
      if (!pageRes.ok) {
        return NextResponse.json(
          { error: 'تعذّر قراءة الرابط مباشرة. جرّب نسخ نص المنيو ولصقه في الحقل.' },
          { status: 400 }
        );
      }
      const html = await pageRes.text();
      // تنظيف وسوم HTML لتقليل الحجم والتركيز على النصوص والأسعار
      sourceContent = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .slice(0, 30000);
    }

    if (!sourceContent.trim()) {
      return NextResponse.json({ error: 'يرجى إدخال رابط صحيح أو لصق نص المنيو.' }, { status: 400 });
    }

    const prompt = `
استخرج جميع أصناف الطعام والمشروبات من النص التالي وأعدها بصيغة JSON Array فقط بدون أي نص إضافي أو علامات markdown.
كل عنصر يجب أن يحتوي على الحقول التالية بالضبط:
- "name": اسم الصنف بالعربية (نص)
- "price": السعر كرقم فقط بدون عملة (مثال: 25 أو 18.5)
- "category": التصنيف بالعربية (مثال: وجبات رئيسية، مقبلات، مشروبات، حلويات)
- "description": وصف مختصر للصنف إن وجد أو نص فارغ ""

النص:
${sourceContent}
`;

    const geminiRes = await fetch(
      `https://googleapis.com{apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const geminiData = await geminiRes.json();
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
