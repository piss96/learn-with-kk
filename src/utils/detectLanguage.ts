import type { Language } from '../types/app';

const VI_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const EXPLICIT_EN_RE =
  /\b(in english|write in english|answer in english|respond in english|english version|bang tieng anh|bằng tiếng anh|viết tiếng anh|trả lời tiếng anh|tiếng anh nhé|tieng anh)\b/i;

const EXPLICIT_VI_RE =
  /\b(in vietnamese|write in vietnamese|answer in vietnamese|respond in vietnamese|vietnamese version|bang tieng viet|bằng tiếng việt|viết tiếng việt|trả lời tiếng việt|tiếng việt nhé|tieng viet)\b/i;

const VI_UNACCENTED_WORDS =
  /\b(toi|ban|cua|khong|nhung|trong|cho|voi|lam|tao|thiet ke|thuyet trinh|bai tap|bai hoc|giai thich|chi tieu|bao cao|ke hoach|bang tinh|sinh vien|lich su|toan hoc|vat ly|hoa hoc|van hoc|giup toi|hay viet|hay tao|huong dan|cai thien|hoc tap|tro choi|noi dung|slide ve|ve chu de)\b/gi;

const EN_COMMON_WORDS =
  /\b(the|and|for|with|about|create|make|design|build|slide|slides|presentation|deck|pitch|report|essay|document|guide|table|budget|tracker|schedule|spreadsheet|explain|how|what|why|solve|improve|learn|write|summary|comparison|roadmap|plan|analysis|marketing|project|business|science|history|math|physics|chemistry|biology|english|steps|tips)\b/gi;

/**
 * Detects whether the AI should reply in English or Vietnamese based on the
 * user's actual prompt text, falling back to the UI language only when the
 * prompt is empty (e.g. photo-only) or purely symbolic/numeric.
 */
export function detectPromptLanguage(text: string, fallback: Language): Language {
  const clean = text.trim();
  if (!clean) return fallback;

  if (EXPLICIT_EN_RE.test(clean) && !EXPLICIT_VI_RE.test(clean)) return 'en';
  if (EXPLICIT_VI_RE.test(clean) && !EXPLICIT_EN_RE.test(clean)) return 'vi';

  if (VI_DIACRITIC_RE.test(clean)) return 'vi';

  const viMatches = clean.match(VI_UNACCENTED_WORDS)?.length || 0;
  const enMatches = clean.match(EN_COMMON_WORDS)?.length || 0;

  if (viMatches > enMatches && viMatches >= 2) return 'vi';
  if (enMatches > viMatches && enMatches >= 1) return 'en';
  if (viMatches >= 1 && enMatches === 0) return 'vi';

  return fallback;
}

export function buildLanguageDirective(targetLang: Language, hasImageOnly = false): string {
  if (hasImageOnly) {
    return targetLang === 'vi'
      ? 'LANGUAGE RULE: Match the language shown inside the image (Vietnamese or English). If the image has only numbers/formulas or no clear language, write your entire response in natural Vietnamese (Tiếng Việt).'
      : 'LANGUAGE RULE: Match the language shown inside the image (English or Vietnamese). If the image has only numbers/formulas or no clear language, write your entire response in clear, natural English.';
  }
  return targetLang === 'vi'
    ? 'CRITICAL LANGUAGE RULE: Write your ENTIRE response strictly in natural, accurate Vietnamese (Tiếng Việt).'
    : 'CRITICAL LANGUAGE RULE: Write your ENTIRE response strictly in clear, natural English.';
}
