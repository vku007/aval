import type { CampaignDefinition, DefinitionMastery } from './CampaignDefinition.js';
import { buildChapterDefinition } from './ChapterDefinitionBuilder.js';
import {
  chapterErrors,
  checkChapterSettings,
  parseChapterSettings
} from './ChapterSettingsSchema.js';
import chapterISettings from './chapter-i.json';

const settings = parseChapterSettings(chapterISettings);
const errors = chapterErrors(checkChapterSettings(settings));
const first = errors[0];
if (first) {
  throw new Error('Chapter I settings: ' + first.message);
}

const mastery: DefinitionMastery = {
  time: { silver: 16, gold: 14 },
  score: { silver: 500, gold: 1000 },
  silver: { silver: 3, gold: 5 }
};

export const CHAPTER_I: CampaignDefinition = {
  ...buildChapterDefinition(settings),
  mastery
};
