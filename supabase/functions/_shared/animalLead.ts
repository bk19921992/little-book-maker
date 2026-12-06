// A supplied child's name always wins. With one explicitly selected animal
// preset and no named child, use that character instead of inventing a human.
export function animalLead(config?: { children?: unknown; characters?: unknown }): string | undefined {
  if (Array.isArray(config?.children) && config.children.some(x => typeof x === 'string' && x.trim())) return
  const choices = Array.isArray(config?.characters) ? config.characters : []
  if (choices.length !== 1 || typeof choices[0] !== 'string') return
  const preset = /^(?:friendly (dog)|wise (owl)|brave (mouse)|gentle (dragon)|curious (cat)|happy (elephant)|clever (rabbit)|magical (unicorn)|singing (bird)|dancing (bear))$/i.exec(choices[0].trim())
  return preset?.slice(1).find(Boolean)?.toLowerCase()
}
