import type { StoryConfig } from '../types';
import { characters } from '../lib/homeChoices';
import { previewPageSize } from '../lib/format';

export type SetupChapter = 0 | 1 | 2;

export function StoryChoices({ config, onEdit }: {
  config: StoryConfig;
  onEdit?: (chapter: SetupChapter) => void;
}) {
  const { personal, themePreset, themeCustom, imageStyle } = config;
  const portrait = onEdit && config.characters.length === 1 && !config.children.length
    ? characters.indexOf(config.characters[0]) : -1;
  const details = [
    ['Reading level', config.readingLevel],
    ['Narration', config.narrationStyle],
    ['Learning focus', config.educationalFocus === 'none' ? null : config.educationalFocus],
    ['Page size', previewPageSize(config)],
    ['Town', personal.town],
    ['Favourite toy', personal.favouriteToy],
    ['Favourite colour', personal.favouriteColour],
    ['Pets', personal.pets],
    ['Dedication', personal.dedication],
  ];
  const entries = [
    {
      label: 'The idea',
      main: config.storyType,
      detail: config.setting,
    },
    {
      label: 'The cast',
      main: config.characters.join(', '),
      detail: config.children.join(', '),
    },
    {
      label: 'The look',
      main: themePreset || themeCustom || 'Custom colours',
      detail: typeof imageStyle === 'string' ? imageStyle : imageStyle?.other,
    },
  ] as const;

  return (
    <section className="story-choices" aria-labelledby="choices-heading">
      <div className="choices-heading">
        <h2 id="choices-heading">Your choices</h2>
        <span>{config.lengthPages} pages</span>
      </div>
      {entries.map(({ label, main, detail }, index) => (
        <div key={label} className="choice-row">
          <h3>{label}</h3>
          <div className="choice-value">
            {index === 1 && portrait >= 0 && <img src={'/beginnings/' + portrait + '.jpg'}
              alt="" width="60" height="50" className="choice-portrait" />}
            <div>
              <strong>{main}</strong>
              {detail && <p>{detail}</p>}
              {index === 1 && !detail && onEdit && <p>Names optional</p>}
            </div>
            {index === 2 && config.palette.length > 0 && (
              <div className="choice-inks" aria-hidden="true">
                {config.palette.map((colour, i) => <span key={i} style={{ backgroundColor: colour }} />)}
              </div>
            )}
          </div>
          {onEdit && <button type="button" aria-label={`Edit ${label.toLowerCase()}`}
            onClick={() => onEdit(index as SetupChapter)}>Edit</button>}
        </div>
      ))}
      <details>
        <summary>Book details and personal touches</summary>
        <dl>
          {details.map(([name, value]) => value && (
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </details>
    </section>
  );
}
