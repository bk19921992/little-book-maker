const PRONOUNS = { she: 'she/her', he: 'he/him', they: 'they/them' } as const

type Details = { children?: unknown; personal?: { favouriteToy?: unknown; leadPronouns?: unknown } }

export function leadPronounPrompt(config: Details): string {
  const lead = Array.isArray(config.children) && typeof config.children[0] === 'string' ? config.children[0].trim() : ''
  const value = config.personal?.leadPronouns
  const explicit = lead && (value === 'she' || value === 'he' || value === 'they') ? PRONOUNS[value] : null
  return explicit
    ? `- Use ${explicit} for the first named child (${JSON.stringify(lead)}), as selected by the reader. For other personalised children, use names, roles, or singular they/them unless explicitly supplied. Never infer gender from names or copy pronouns from examples.`
    : '- Use names, roles, or singular they/them unless explicitly supplied by the reader. A name alone does not establish gender. Never copy pronouns from an example. Other characters explicitly supplied by role or description may retain those details.'
}

export const normaliseFavouriteToy = (value: unknown): string =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 80) : ''

export function favouriteToyPrompt(value: unknown): string {
  const toy = normaliseFavouriteToy(value)
  return toy
    ? `- Favourite toy supplied by the reader: ${toy}`
    : '- No favourite toy was supplied. Do not invent one or use a generic placeholder for it. Ordinary objects may appear when needed for the plot.'
}

export function storyPlanPersonalRules(config: Details): string {
  return `${favouriteToyPrompt(config.personal?.favouriteToy)}
- If the reader supplied a favourite toy, treat it as one persistent object. Keep its description, colour and form consistent when it matters to the plot. Do not add a backup comfort object.
${leadPronounPrompt(config)}`
}
