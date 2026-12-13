export function renderFormattedProse(text: string) {
  const cleaned = text
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, '$1');
  const lines = cleaned.split(/\r?\n/);

  return lines.map((line, lineIdx) => {
    const trimmed = line.replace(/^#{1,3}\s+/, '');
    const tokens = trimmed.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={`line-${lineIdx}`}>
        {tokens.map((tok, tokIdx) =>
          tok.startsWith('**') && tok.endsWith('**') && tok.length > 4 ? (
            <strong key={`tok-${tokIdx}`}>{tok.slice(2, -2)}</strong>
          ) : (
            <span key={`tok-${tokIdx}`}>{tok}</span>
          )
        )}
        {lineIdx < lines.length - 1 && '\n'}
      </span>
    );
  });
}
