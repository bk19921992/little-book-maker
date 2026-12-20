import React, { useRef, useState } from 'react';
import './setup-form.css';
import type { SetupChapter } from './StoryChoices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Plus, X, BookOpen, Palette, Users, MapPin } from 'lucide-react';
import { StoryConfig, ReadingLevel } from '../types';
import { FormatPicker } from './FormatPicker';
import { CharacterPhotoPicker } from './CharacterPhotoPicker';
import { validateStoryConfig } from '../lib/validation';
import { themePresets, storyTypePresets, characterPresets, settingPresets } from '../lib/presets';
import { CHAPTER_BOOKS_ENABLED, MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_NOTICE } from '../lib/pricing';

const PAGES_PER_CHAPTER = 4;
const SETUP_CHAPTERS = [
  { label: 'The idea', title: 'What story shall we tell?', hint: 'Pick the kind of story and where it happens.' },
  { label: 'The cast', title: 'Who is in the story?', hint: 'Choose at least one character. You can add a child’s name if you like.' },
  { label: 'The look', title: 'Give it a look of its own', hint: 'Choose the colours. You can also adjust how the book reads and looks.' },
] as const;
const STORY_GLYPHS = ['✿', '✦', '☾', '✎', '♡', '✧', '❋'];

interface SetupFormProps {
  config: StoryConfig;
  onConfigChange: (updates: Partial<StoryConfig>) => void;
  onNext: () => void;
  canProceed: boolean;
  userId?: string | null;
  initialChapter?: SetupChapter;
  editingChoice?: boolean;
}

export const SetupForm: React.FC<SetupFormProps> = ({
  config,
  onConfigChange,
  onNext,
  canProceed,
  userId,
  initialChapter = 0,
  editingChoice = false,
}) => {
  const missingChoices = validateStoryConfig(config);
  const choiceTargets: Record<string, { id: string; label: string }> = {
    storyType: { id: 'story-type', label: 'Story type' },
    theme: { id: 'story-theme', label: 'Colour theme' },
    setting: { id: 'story-setting', label: 'Setting' },
    characters: { id: 'story-characters', label: 'A character' },
  };

  const [newChild, setNewChild] = useState('');
  const [newCharacter, setNewCharacter] = useState('');
  const [chapter, setChapter] = useState<number>(initialChapter);
  const [showChapterErrors, setShowChapterErrors] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const chapterError = useRef<HTMLParagraphElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const chapterErrors = missingChoices.filter(({ field }) => chapter === 0
    ? field === 'storyType' || field === 'setting'
    : chapter === 1 && field === 'characters' && !newCharacter.trim());

  // A targeted edit starts from a complete review. Validate any pending
  // character just as Continue does before flushing it back to the form.
  const canReturn = canProceed || (chapter === 1 && !!newCharacter.trim() &&
    missingChoices.every(issue => issue.field === 'characters'));

  const moveChapter = (next: number) => {
    if (next > chapter && chapterErrors.length) {
      setShowChapterErrors(true);
      requestAnimationFrame(() => {
        chapterError.current?.focus({ preventScroll: true });
        chapterError.current?.scrollIntoView({ block: 'start' });
      });
      return;
    }
    if (chapter === 1 && next > chapter) flushPendingCast();
    setShowChapterErrors(false);
    setChapter(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
  };

  const [showCustomTheme, setShowCustomTheme] = useState(() => !!config.themeCustom);
  const [showCustomStoryType, setShowCustomStoryType] = useState(() => !!config.storyType && !storyTypePresets.some(({ name }) => name === config.storyType));
  const [showCustomSetting, setShowCustomSetting] = useState(() => !!config.setting && !settingPresets.some(({ name }) => name === config.setting));

  const addChild = () => {
    if (newChild.trim()) {
      onConfigChange({ children: [...config.children, newChild.trim()] });
      setNewChild('');
    }
  };

  const removeChild = (index: number) => {
    const newChildren = config.children.filter((_, i) => i !== index);
    onConfigChange({ children: newChildren, ...(index === 0 ? { personal: { ...config.personal, leadPronouns: undefined } } : {}) });
  };

  const addCharacter = () => {
    if (newCharacter.trim()) {
      onConfigChange({ characters: [...config.characters, newCharacter.trim()] });
      setNewCharacter('');
    }
  };

  const removeCharacter = (index: number) => {
    const newCharacters = config.characters.filter((_, i) => i !== index);
    onConfigChange({ characters: newCharacters });
  };

  // Keep typed-but-unadded values without duplicating an existing choice.
  const flushPendingCast = () => {
    const pendingChild = newChild.trim();
    const pendingCharacter = newCharacter.trim();
    if (pendingChild || pendingCharacter) {
      onConfigChange({
        ...(pendingChild && !config.children.includes(pendingChild)
          ? { children: [...config.children, pendingChild] }
          : {}),
        ...(pendingCharacter && !config.characters.includes(pendingCharacter)
          ? { characters: [...config.characters, pendingCharacter] }
          : {}),
      });
      setNewChild('');
      setNewCharacter('');
    }
  };

  const handleCreate = () => {
    flushPendingCast();
    onNext();
  };

  const selectPreset = (type: 'theme' | 'storyType' | 'character' | 'setting', value: string) => {
    if (type === 'theme') {
      const theme = themePresets.find(t => t.name === value);
      if (theme) {
        onConfigChange({
          themePreset: value,
          themeCustom: null,
          palette: theme.palette,
        });
        setShowCustomTheme(false);
      }
    } else if (type === 'storyType') {
      onConfigChange({ storyType: value });
      setShowCustomStoryType(false);
    } else if (type === 'character') {
      if (!config.characters.includes(value)) {
        onConfigChange({ characters: [...config.characters, value] });
      }
    } else if (type === 'setting') {
      onConfigChange({ setting: value });
      setShowCustomSetting(false);
    }
  };

  const revealFocusedControl = (event: React.FocusEvent<HTMLElement>) => {
    const control = event.target;
    const bar = actions.current;
    if (!bar || bar.contains(control) || getComputedStyle(bar).position !== 'sticky') return;
    requestAnimationFrame(() => {
      if (document.activeElement !== control) return;
      const overlap = control.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + 8;
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: 'instant' });
    });
  };

  return (
    <section id="make-setup" aria-labelledby="make-setup-title" className="make-setup" onFocus={revealFocusedControl}>
      <header className="make-setup-heading">
        <p className="make-kicker">{editingChoice ? 'Edit your choices' : `Set up your book · ${chapter + 1} of ${SETUP_CHAPTERS.length}`}</p>
        <h2 ref={heading} tabIndex={-1} id="make-setup-title">{SETUP_CHAPTERS[chapter].title}</h2>
        <p>{SETUP_CHAPTERS[chapter].hint}</p>
        {!editingChoice && <ol className="make-setup-progress" aria-label="Setup progress">
          {SETUP_CHAPTERS.map(({ label }, index) => (
            <li key={label} aria-current={index === chapter ? 'step' : undefined} data-done={index < chapter || undefined}>
              {index < chapter ? <Check aria-hidden="true" /> : <span aria-hidden="true">0{index + 1}</span>}
              {label}{index < chapter && <span className="sr-only">, completed</span>}
            </li>
          ))}
        </ol>}
      </header>
      {showChapterErrors && chapterErrors.length > 0 && (
        <p ref={chapterError} tabIndex={-1} role="alert" className="make-setup-error">{chapterErrors.map(({ message }) => message).join('. ')}.</p>
      )}
      <div className="make-chapter" hidden={chapter !== 0}>
        {/* Story Type */}
        <Card id="story-type" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              Story type <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="make-genre-grid" role="group" aria-label="Story type">
              {storyTypePresets.map((preset, index) => (
                <Button
                  key={preset.name}
                  variant={config.storyType === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('storyType', preset.name)}
                  aria-pressed={config.storyType === preset.name}
                  className="make-genre-tile h-auto text-left flex-col items-start justify-start max-w-full whitespace-normal"
                >
                  <span className="make-genre-icon" aria-hidden="true">{STORY_GLYPHS[index % STORY_GLYPHS.length]}</span>
                  {config.storyType === preset.name && <Check className="make-choice-check" aria-hidden="true" />}
                  <span className="make-choice-title w-full text-left break-words">{preset.name}</span>
                  <span className="make-preset-description text-xs leading-snug w-full text-left break-words hyphens-auto">
                    {preset.description}
                  </span>
                </Button>
              ))}
            </div>
            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={() => setShowCustomStoryType(!showCustomStoryType)}
                className="w-full"
              >
                {showCustomStoryType ? 'Use presets' : 'Custom story type'}
              </Button>
              {showCustomStoryType && (
                <Input
                  aria-label="Describe your story type" placeholder="Describe your story type"
                  value={config.storyType}
                  onChange={(e) => onConfigChange({ storyType: e.target.value })}
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Setting */}
        <Card id="story-setting" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Setting <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="make-option-grid" role="group" aria-label="Setting">
              {settingPresets.map((preset) => (
                <Button
                  key={preset.name}
                  variant={config.setting === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('setting', preset.name)}
                  aria-pressed={config.setting === preset.name}
                  className="make-choice-tile h-auto p-3 text-left flex-col items-start justify-start min-h-[80px] max-w-full whitespace-normal text-xs"
                >
                  <span className="font-medium text-xs leading-tight w-full text-left break-words">{preset.name === 'Cozy bedroom' ? 'Cosy bedroom' : preset.name}{config.setting === preset.name && <Check className="make-inline-check" aria-hidden="true" />}</span>
                  <span className="make-preset-description text-xs opacity-70 mt-1 leading-relaxed w-full text-left break-words hyphens-auto">
                    {preset.description.replace('Backyard', 'Garden')}
                  </span>
                </Button>
              ))}
            </div>
            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={() => setShowCustomSetting(!showCustomSetting)}
                className="w-full"
              >
                {showCustomSetting ? 'Use presets' : 'Custom setting'}
              </Button>
              {showCustomSetting && (
                <Input
                  aria-label="Describe your story setting" placeholder="Describe your story setting"
                  value={config.setting}
                  onChange={(e) => onConfigChange({ setting: e.target.value })}
                />
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="make-chapter" hidden={chapter !== 1}>
      {/* Characters Section */}
      <Card id="story-characters" className="story-card scroll-mt-44">
        <CardHeader>
          <CardTitle>Characters <span className="text-xs font-normal text-muted-foreground">Required</span></CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="make-option-grid" role="group" aria-label="Characters">
            {characterPresets.map((preset) => (
              <Button
                key={preset.name}
                variant={config.characters.includes(preset.name) ? "default" : "outline"}
                onClick={() => selectPreset('character', preset.name)}
                  aria-pressed={config.characters.includes(preset.name)}
                className="make-choice-tile h-auto p-3 text-left flex-col items-start justify-start min-h-[80px] whitespace-normal"
                size="sm"
              >
                <span className="font-medium text-sm leading-tight break-words w-full text-left">{preset.name}{config.characters.includes(preset.name) && <Check className="make-inline-check" aria-hidden="true" />}</span>
                <span className="make-preset-description text-xs opacity-70 mt-1 leading-relaxed break-words w-full text-left hyphens-auto">
                  {preset.description}
                </span>
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              aria-label="Custom character" placeholder="Add custom character"
              value={newCharacter}
              onChange={(e) => setNewCharacter(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCharacter()}
            />
            <Button aria-label="Add character" onClick={addCharacter} size="sm" variant="secondary">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {config.characters.map((character, index) => (
              <Badge key={index} variant="secondary" className="flex items-center gap-1">
                {character}
                <button aria-label={`Remove ${character}`} onClick={() => removeCharacter(index)}>
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
          {config.characters.length > 0 && (userId ? (
            <CharacterPhotoPicker
              characters={config.characters}
              photos={config.characterPhotos ?? {}}
              onChange={(characterPhotos) => onConfigChange({ characterPhotos })}
              userId={userId}
            />
          ) : (
            <div className="space-y-1 rounded-lg border border-dashed p-3">
              <p className="text-xs text-muted-foreground">
                Optional character photos can be added after you create an account.
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

        {/* Children Names */}
        <Card className="story-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Children's names <span className="text-xs font-normal text-muted-foreground">Optional</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Names are optional. Reloading clears names, custom text and photos.
            </p>
            <div className="flex gap-2">
              <Input
                aria-label="Child name" placeholder="Enter a child's name"
                value={newChild}
                onChange={(e) => setNewChild(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addChild()}
              />
              <Button aria-label="Add child" onClick={addChild} size="sm" variant="secondary">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {config.children.map((child, index) => (
                <Badge key={index} variant="secondary" className="flex items-center gap-1">
                  {child}
                  <button aria-label={`Remove ${child}`} onClick={() => removeChild(index)}>
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            {config.children.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="lead-pronouns">Main character's pronouns (optional)</Label>
                <Select value={config.personal.leadPronouns || 'they'} onValueChange={(value: 'they' | 'she' | 'he') =>
                  onConfigChange({ personal: { ...config.personal, leadPronouns: value === 'they' ? undefined : value } })}>
                  <SelectTrigger id="lead-pronouns"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="they">They / them</SelectItem>
                    <SelectItem value="she">She / her</SelectItem>
                    <SelectItem value="he">He / him</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Applies only to the first child listed.</p>
              </div>
            )}
          </CardContent>
        </Card>

      </div>
      <div className="make-chapter" hidden={chapter !== 2}>
        {/* Theme */}
        <Card id="story-theme" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-primary" />
              Colour theme <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="make-palette-grid" role="group" aria-label="Colour theme">
              {themePresets.map((preset) => (
                <Button
                  key={preset.name}
                  variant={config.themePreset === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('theme', preset.name)}
                  aria-pressed={config.themePreset === preset.name}
                  className="make-choice-tile make-palette-tile h-auto p-3 text-left justify-start whitespace-normal"
                >
                  <div className="flex flex-col items-start gap-2 w-full min-w-0">
                    <div className="make-swatches" aria-hidden="true">
                      {preset.palette.slice(0, 4).map((color, i) => (
                        <div
                          key={i}
                          className="make-swatch"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="make-choice-title">{preset.name}{config.themePreset === preset.name && <Check className="make-inline-check" aria-hidden="true" />}</div>
                      <div className="make-preset-description text-xs">{preset.description.replace(/\bcolors\b/g, 'colours')}</div>
                    </div>
                  </div>
                </Button>
              ))}
            </div>
            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={() => setShowCustomTheme(!showCustomTheme)}
                className="w-full"
              >
                {showCustomTheme ? 'Use presets' : 'Custom theme'}
              </Button>
              {showCustomTheme && (
                <Textarea
                  aria-label="Describe your colour theme and mood" placeholder="Describe your colour theme and mood"
                  value={config.themeCustom || ''}
                  onChange={(e) => onConfigChange({
                    themeCustom: e.target.value,
                    themePreset: null
                  })}
                />
              )}
            </div>
          </CardContent>
        </Card>

        <details className="make-book-details">
          <summary>Book options and personal touches <ChevronDown aria-hidden="true" size={18} /></summary>
      {/* Settings Grid */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Reading Level & Length */}
        <Card className="story-card">
          <CardHeader>
            <CardTitle>Story Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Reading level</Label>
              <Select
                value={config.readingLevel}
                onValueChange={(value: ReadingLevel) => onConfigChange({ readingLevel: value })}
              >
                <SelectTrigger aria-label="Reading level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Read-aloud 0–2">Read-aloud 0–2 years</SelectItem>
                  <SelectItem value="Toddler 2–3">Toddler 2–3 years</SelectItem>
                  <SelectItem value="Early 4–5">Early reader 4–5 years</SelectItem>
                  <SelectItem value="Primary 6–8">Primary 6–8 years</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {CHAPTER_BOOKS_ENABLED && (
              <div className="space-y-2">
                <Label>Book kind</Label>
                <div className="flex gap-2" role="group" aria-label="Book kind">
                  <Button type="button" size="sm" variant={(config.bookType ?? 'picture') === 'picture' ? 'default' : 'outline'}
                    aria-pressed={(config.bookType ?? 'picture') === 'picture'}
                    onClick={() => onConfigChange({ bookType: 'picture', lengthPages: Math.min(config.lengthPages, 20) })}>
                    Picture book
                  </Button>
                  <Button type="button" size="sm" variant={config.bookType === 'chaptered' ? 'default' : 'outline'}
                    aria-pressed={config.bookType === 'chaptered'}
                    onClick={() => onConfigChange({ bookType: 'chaptered', chapterCount: config.chapterCount ?? 3, lengthPages: (config.chapterCount ?? 3) * PAGES_PER_CHAPTER })}>
                    Chapter book
                  </Button>
                </div>
                {config.bookType === 'chaptered' && (
                  <>
                    <Label>Chapters: {config.chapterCount ?? 3}</Label>
                    <Slider aria-label="Number of chapters"
                      value={[config.chapterCount ?? 3]}
                      onValueChange={([value]) => onConfigChange({ chapterCount: value, lengthPages: value * PAGES_PER_CHAPTER })}
                      min={2} max={6} step={1} className="w-full" />
                    <p className="text-xs text-muted-foreground">
                      A longer story in {config.chapterCount ?? 3} chapters, {PAGES_PER_CHAPTER} pages each ({config.lengthPages} pages).
                    </p>
                  </>
                )}
              </div>
            )}
            <div className="space-y-2" hidden={CHAPTER_BOOKS_ENABLED && config.bookType === 'chaptered'}>
              <Label>Story length: {config.lengthPages} pages</Label>
              <Slider aria-label="Story length in pages"
                value={[config.lengthPages]}
                onValueChange={([value]) => onConfigChange({ lengthPages: value })}
                min={6}
                max={20}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>6 pages</span>
                <span>20 pages</span>
              </div>
              <p className="text-xs text-muted-foreground">
                6–8 pages is a short bedtime read. 12 or more makes a fuller book.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Picture style</Label>
              <Select
                value={typeof config.imageStyle === 'string' ? config.imageStyle : 'Picture-book'}
                onValueChange={(value) => onConfigChange({ imageStyle: value as StoryConfig['imageStyle'] })}
              >
                <SelectTrigger aria-label="Picture style">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Picture-book">Picture-book (classic)</SelectItem>
                  <SelectItem value="Watercolour">Watercolour</SelectItem>
                  <SelectItem value="Crayon">Crayon</SelectItem>
                  <SelectItem value="Paper cut-out">Paper cut-out</SelectItem>
                  <SelectItem value="Cartoon line art">Cartoon line art</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The look of every illustration in the book.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Personal Details */}
        <Card className="story-card">
          <CardHeader>
            <CardTitle>Personal touches</CardTitle>
          </CardHeader>
          <p className="text-sm text-muted-foreground px-6 -mt-2">
            Add details you’d like to include in the book. All optional.
          </p>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="make-town">Your town (appears in the story)</Label>
                <Input
                  id="make-town" placeholder="Brighton"
                  value={config.personal.town || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, town: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="make-toy">Favourite toy</Label>
                <Input
                  id="make-toy" placeholder="teddy bear"
                  maxLength={80}
                  value={config.personal.favouriteToy || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, favouriteToy: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="make-colour">Favourite colour</Label>
                <Input
                  id="make-colour" placeholder="blue"
                  value={config.personal.favouriteColour || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, favouriteColour: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pet-description">Describe your pet (optional)</Label>
                <Input
                  id="pet-description"
                  placeholder="A black Labrador"
                  aria-describedby="pet-description-help"
                  value={config.personal.pets || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, pets: e.target.value }
                  })}
                />
                <p id="pet-description-help" className="text-xs text-muted-foreground">
                  Include the name, kind or breed, and colour.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="make-dedication">Dedication (optional)</Label>
              <Textarea
                id="make-dedication" placeholder="With love, always"
                value={config.personal.dedication || ''}
                onChange={(e) => onConfigChange({
                  personal: { ...config.personal, dedication: e.target.value }
                })}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Book Format */}
      <Card className="story-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Book Format
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormatPicker
            formatMode={config.formatMode}
            pageSize={config.pageSize}
            pageLayout={config.pageLayout}
            formatReason={config.formatReason}
            onConfigChange={onConfigChange}
          />
        </CardContent>
      </Card>

      {/* Advanced Options */}
      <Card className="story-card">
        <CardHeader>
          <CardTitle>Story Style (optional)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Narration style</Label>
              <Select
                value={config.narrationStyle}
                onValueChange={(value: StoryConfig['narrationStyle']) => onConfigChange({ narrationStyle: value })}
              >
                <SelectTrigger aria-label="Narration style">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Simple prose">Simple prose</SelectItem>
                  <SelectItem value="Rhyming couplets">Rhyming couplets</SelectItem>
                  <SelectItem value="Third-person">Third-person</SelectItem>
                  <SelectItem value="First-person">First-person</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Educational focus</Label>
              <Select
                value={config.educationalFocus}
                onValueChange={(value: StoryConfig['educationalFocus']) => onConfigChange({ educationalFocus: value })}
              >
                <SelectTrigger aria-label="Educational focus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="counting">Counting</SelectItem>
                  <SelectItem value="letters">Letters</SelectItem>
                  <SelectItem value="kindness">Kindness</SelectItem>
                  <SelectItem value="sharing">Sharing</SelectItem>
                  <SelectItem value="resilience">Resilience</SelectItem>
                  <SelectItem value="bedtime wind-down">Bedtime wind-down</SelectItem>
                  <SelectItem value="healthy habits">Healthy habits</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

        </details>
      <div id="setup-readiness" role="status" aria-live="polite" aria-atomic="true" className="rounded-xl border bg-background p-4 text-sm">
        {missingChoices.length > 0 ? (
          <>
            <p className="font-medium">Still to choose before you create your story:</p>
            <ul className="mt-2 space-y-1 list-disc pl-5">
              {missingChoices.map(({ field, message }) => (
                <li key={field}>
                  {choiceTargets[field] ? <button type="button" className="underline underline-offset-4" onClick={() => {
                    const targetChapter = field === 'theme' ? 2 : field === 'characters' ? 1 : 0;
                    if (targetChapter === chapter) document.getElementById(choiceTargets[field].id)?.scrollIntoView({ block: 'start' });
                    else moveChapter(targetChapter);
                  }}>{choiceTargets[field].label}</button> : message}
                </li>
              ))}
            </ul>
          </>
        ) : <p>Your choices are ready. You can create your story.</p>}
      </div>

      {/* Next Button */}
      {MAINTENANCE_CREDITS_PAUSED && (
        <p role="status" className="rounded-xl border bg-muted/50 p-4 text-sm text-center">{MAINTENANCE_NOTICE}</p>
      )}
      </div>
      <div ref={actions} className="make-setup-actions">
        {!editingChoice && chapter > 0 && <Button type="button" variant="outline" onClick={() => moveChapter(chapter - 1)}>
          <ArrowLeft aria-hidden="true" /> Back
        </Button>}
        {editingChoice ? (
          <Button type="button" size="lg" className="ml-auto" onClick={handleCreate}
            disabled={!canReturn || MAINTENANCE_CREDITS_PAUSED}>
            Return to review <ArrowRight aria-hidden="true" />
          </Button>
        ) : chapter < 2 ? (
          <Button type="button" onClick={() => moveChapter(chapter + 1)} size="lg" className="ml-auto">
            Continue <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleCreate}
            disabled={!canProceed || MAINTENANCE_CREDITS_PAUSED}
            aria-describedby="setup-readiness"
            size="lg"
            className="ml-auto px-4 sm:px-8 text-base sm:text-lg"
          >
            Create My Story <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </section>
  );
};
