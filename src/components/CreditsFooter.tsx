import { t } from '../i18n/strings';
import type { Language } from '../types/app';

const CREDITS = [
  { name: 'Huỳnh Khang', role: 'Creator' },
  { name: 'Duy Khang', role: 'Contributor' },
  { name: 'Mỹ Hạnh', role: 'Tester' },
  { name: 'Nhật Hoàng', role: 'Tester' },
] as const;

interface CreditsFooterProps {
  lang: Language;
}

export function CreditsFooter({ lang }: CreditsFooterProps) {
  const copy = t(lang);

  return (
    <footer id="site-credits-footer" className="credits-footer">
      <div className="credits-heading">{copy.creditsLabel}</div>
      <ul className="credits-list">
        {CREDITS.map((person) => (
          <li key={person.name} className="credits-row">
            <span className="credits-name">{person.name}</span>
            <span className="credits-sep" aria-hidden="true">|</span>
            <span className="credits-role">{person.role}</span>
            <span className="credits-sep" aria-hidden="true">|</span>
          </li>
        ))}
      </ul>
    </footer>
  );
}
