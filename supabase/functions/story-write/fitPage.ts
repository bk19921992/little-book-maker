import { contractViolations, packLines } from '../_shared/textContract.ts'

// Fit without changing words first. Only a complete-sentence boundary is
// eligible for a trim, and the retained page must pass the exact export gate.
// Avoid punctuation in quotes, abbreviations, initials and ellipses as cuts.
export function fitStoryPage(text: string, level: string, size?: string, allowSentenceTrim = false): string | undefined {
  const fit = (candidate: string) => {
    if (!contractViolations(candidate, level, size).length) return candidate
    const packed = packLines(candidate)
    if (!contractViolations(packed, level, size).length) return packed
  }
  const intact = fit(text)
  if (intact || !allowSentenceTrim) return intact
  const cuts = Array.from(text.matchAll(/(?:[?!]|(?<!\.)\.(?!\.))(?=\s+\p{Lu})/gu))
  for (const cut of cuts.reverse()) {
    const end = cut.index + cut[0].length
    const prefix = text.slice(0, end).trim()
    if (/\b(?:\p{Lu}|Mr|Mrs|Ms|Dr|St|Prof|etc)\.$/u.test(prefix) || (prefix.match(/["“”]/g)?.length || 0) % 2) continue
    const result = fit(prefix)
    if (result) return result
  }
}
