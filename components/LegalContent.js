// يعرض نصاً بسيطاً: الأسطر التي تبدأ بـ ## عناوين، والفقرات مفصولة بسطر فارغ
export default function LegalContent({ text }) {
  const blocks = String(text || '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4 text-sm leading-8 text-ink/85">
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        return (
          <div key={i} className="space-y-1.5">
            {lines.map((line, j) =>
              line.startsWith('## ') ? (
                <h2 key={j} className="pt-2 text-base font-black text-pine">
                  {line.slice(3)}
                </h2>
              ) : (
                <p key={j}>{line}</p>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
