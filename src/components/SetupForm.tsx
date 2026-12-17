import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, X, BookOpen, Palette, Users, MapPin } from 'lucide-react';
import { StoryConfig, ReadingLevel } from '../types';
import { FormatPicker } from './FormatPicker';
import { CharacterPhotoPicker } from './CharacterPhotoPicker';
import { validateStoryConfig } from '../lib/validation';
import { themePresets, storyTypePresets, characterPresets, settingPresets } from '../lib/presets';
import { CHAPTER_BOOKS_ENABLED, MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_NOTICE } from '../lib/pricing';

const PAGES_PER_CHAPTER = 4;

interface SetupFormProps {
  config: StoryConfig;
  onConfigChange: (updates: Partial<StoryConfig>) => void;
  onNext: () => void;
  canProceed: boolean;
  userId?: string | null;
}

export const SetupForm: React.FC<SetupFormProps> = ({
  config,
  onConfigChange,
  onNext,
  canProceed,
  userId,
}) => {
  const missingChoices = validateStoryConfig(config);
  const choiceTargets: Record<string, { id: string; label: string }> = {
    storyType: { id: 'story-type', label: 'Story type' },
    theme: { id: 'story-theme', label: 'Colour theme' },
    setting: { id: 'story-setting', label: 'Setting' },
    characters: { id: 'story-characters', label: 'A character' },
  };

  const [showCustomTheme, setShowCustomTheme] = useState(false);
  const [showCustomStoryType, setShowCustomStoryType] = useState(false);
  const [showCustomSetting, setShowCustomSetting] = useState(false);
  const [newChild, setNewChild] = useState('');
  const [newCharacter, setNewCharacter] = useState('');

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

  // A typed-but-unadded name or character must not be silently dropped when
  // the parent presses Create My Story: flush pending text first.
  const handleCreate = () => {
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

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6 sm:space-y-8 animate-fade-in">
      <div className="text-center space-y-3 sm:space-y-4">
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-gradient">
          Create Your Story
        </h1>
        <p className="text-base sm:text-lg text-muted-foreground">
          Let's make their little book
        </p>
      </div>

      <div className="grid gap-6 sm:gap-8 lg:grid-cols-2">
        {/* Children Names */}
        <Card className="story-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Children's Names <span className="text-xs font-normal text-muted-foreground">Optional</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              The first name stars in the story and on the cover. Add a second name for a sibling or friend to join in.
            </p>
            <div className="flex gap-2">
              <Input
                aria-label="Child name" placeholder="Enter a child's name"
                value={newChild}
                onChange={(e) => setNewChild(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addChild()}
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

        {/* Story Type */}
        <Card id="story-type" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              Story Type <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {storyTypePresets.map((preset) => (
                <Button
                  key={preset.name}
                  variant={config.storyType === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('storyType', preset.name)}
                  aria-pressed={config.storyType === preset.name}
                  className="h-auto p-4 text-left flex-col items-start justify-start min-h-[100px] max-w-full whitespace-normal"
                >
                  <span className="font-medium text-sm leading-tight w-full text-left break-words">{preset.name}</span>
                  <span className="text-xs opacity-70 mt-2 leading-relaxed w-full text-left break-words hyphens-auto">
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
                  placeholder="Describe your story type"
                  value={config.storyType}
                  onChange={(e) => onConfigChange({ storyType: e.target.value })}
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card id="story-theme" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-primary" />
              Colour Theme <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              {themePresets.map((preset) => (
                <Button
                  key={preset.name}
                  variant={config.themePreset === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('theme', preset.name)}
                  aria-pressed={config.themePreset === preset.name}
                  className="h-auto p-3 text-left justify-start whitespace-normal"
                >
                  <div className="flex items-center gap-3 w-full min-w-0">
                    <div className="flex gap-1">
                      {preset.palette.slice(0, 4).map((color, i) => (
                        <div
                          key={i}
                          className="w-4 h-4 rounded-full border"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{preset.name}</div>
                      <div className="text-xs opacity-70">{preset.description}</div>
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
                  placeholder="Describe your color theme and mood"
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

        {/* Setting */}
        <Card id="story-setting" className="story-card scroll-mt-44">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Setting <span className="text-xs font-normal text-muted-foreground">Required</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {settingPresets.map((preset) => (
                <Button
                  key={preset.name}
                  variant={config.setting === preset.name ? "default" : "outline"}
                  onClick={() => selectPreset('setting', preset.name)}
                  aria-pressed={config.setting === preset.name}
                  className="h-auto p-3 text-left flex-col items-start justify-start min-h-[80px] max-w-full whitespace-normal text-xs"
                >
                  <span className="font-medium text-xs leading-tight w-full text-left break-words">{preset.name}</span>
                  <span className="text-xs opacity-70 mt-1 leading-relaxed w-full text-left break-words hyphens-auto">
                    {preset.description}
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
                  placeholder="Describe your story setting"
                  value={config.setting}
                  onChange={(e) => onConfigChange({ setting: e.target.value })}
                />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Characters Section */}
      <Card id="story-characters" className="story-card scroll-mt-44">
        <CardHeader>
          <CardTitle>Characters <span className="text-xs font-normal text-muted-foreground">Required</span></CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {characterPresets.map((preset) => (
              <Button
                key={preset.name}
                variant={config.characters.includes(preset.name) ? "default" : "outline"}
                onClick={() => selectPreset('character', preset.name)}
                  aria-pressed={config.characters.includes(preset.name)}
                className="h-auto p-3 text-left flex-col items-start justify-start min-h-[80px] whitespace-normal"
                size="sm"
              >
                <span className="font-medium text-sm leading-tight break-words w-full text-left">{preset.name}</span>
                <span className="text-xs opacity-70 mt-1 leading-relaxed break-words w-full text-left hyphens-auto">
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
              onKeyPress={(e) => e.key === 'Enter' && addCharacter()}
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
                Optional: add a photo of a character (your child, a pet, a family member) and the
                illustrations will take their likeness. Photos are private to your account, are used
                only to illustrate your books, and are never shared or made public.
              </p>
              <p className="text-xs text-muted-foreground">
                You can add photos once your free account is created, before your book is made.
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Settings Grid */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Reading Level & Length */}
        <Card className="story-card">
          <CardHeader>
            <CardTitle>Story Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Reading Level</Label>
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
              <Label>Story Length: {config.lengthPages} pages</Label>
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
                6-8 pages is a short bedtime read. 12 or more makes a fuller book.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Picture Style</Label>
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
            <CardTitle>Personal Touches</CardTitle>
          </CardHeader>
          <p className="text-sm text-muted-foreground px-6 -mt-2">
            We weave these into the story and the pictures. All optional.
          </p>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Your town (appears in the story)</Label>
                <Input
                  placeholder="Brighton"
                  value={config.personal.town || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, town: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Favourite Toy</Label>
                <Input
                  placeholder="teddy bear"
                  maxLength={80}
                  value={config.personal.favouriteToy || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, favouriteToy: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Favourite Colour</Label>
                <Input
                  placeholder="blue"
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
                  placeholder="Milo, a black Labrador"
                  aria-describedby="pet-description-help"
                  value={config.personal.pets || ''}
                  onChange={(e) => onConfigChange({
                    personal: { ...config.personal, pets: e.target.value }
                  })}
                />
                <p id="pet-description-help" className="text-xs text-muted-foreground">
                  Add the name, kind or breed, and colour so your pet looks the same throughout the book.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Dedication (optional)</Label>
              <Textarea
                placeholder="For my wonderful daughter Emma..."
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
              <Label>Narration Style</Label>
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
              <Label>Educational Focus</Label>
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

      {/* Content Safety reassurance */}
      <p className="text-center text-sm text-muted-foreground">
        Every story is gentle and age-appropriate - no violence, scares or upsetting themes.
      </p>

      <div id="setup-readiness" role="status" aria-live="polite" aria-atomic="true" className="rounded-xl border bg-background p-4 text-sm">
        {missingChoices.length > 0 ? (
          <>
            <p className="font-medium">Still to choose before you create your story:</p>
            <ul className="mt-2 space-y-1 list-disc pl-5">
              {missingChoices.map(({ field, message }) => (
                <li key={field}>
                  {choiceTargets[field] ? <a className="underline underline-offset-4" href={`#${choiceTargets[field].id}`}>{choiceTargets[field].label}</a> : message}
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
      <div className="flex justify-center">
        <Button
          onClick={handleCreate}
          disabled={!canProceed || MAINTENANCE_CREDITS_PAUSED}
          aria-describedby="setup-readiness"
          size="lg"
          className="px-4 sm:px-8 py-3 text-base sm:text-lg font-medium w-full sm:w-auto"
        >
          Create My Story
        </Button>
      </div>
    </div>
  );
};
