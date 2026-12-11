import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadHeat, SITE_ROOT } from './harness.js';

const ctx = loadHeat();
const skinsDir = path.join(SITE_ROOT, 'resources/skins');
const preset = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/ui-editor-init.json'), 'utf8')
);

function loadSkin(name) {
    const raw = JSON.parse(fs.readFileSync(path.join(skinsDir, name), 'utf8'));
    const parsed = ctx.skinParseDocument(raw);
    expect(parsed.ok, parsed.status).toBe(true);
    return parsed.doc;
}

function ofType(doc, type) {
    return doc.nodes.filter((node) => node.type === type);
}

describe('skin capture', () => {
    it('parses the menu file with three balls, three rods, and the preset highlight names', () => {
        const doc = loadSkin('MenuScene1skin.json');
        expect(ofType(doc, 'hot-ball')).toHaveLength(3);
        expect(ofType(doc, 'hot-rod')).toHaveLength(3);
        expect(ofType(doc, 'back-highlight').map((node) => node.data.name)).toEqual(
            preset.highlighters.map((item) => item.name)
        );
    });

    it('keeps balls and rods on results and the campaign map, with no highlights', () => {
        ['AdvancedGameResultsScene1skin.json', 'CampaignMapScene1skin.json'].forEach((name) => {
            const doc = loadSkin(name);
            expect(ofType(doc, 'hot-ball')).toHaveLength(3);
            expect(ofType(doc, 'hot-rod')).toHaveLength(3);
            expect(ofType(doc, 'back-highlight')).toHaveLength(0);
        });
    });

    it('parses game select with two rods, three shards, and the three coin types', () => {
        const doc = loadSkin('GameSelectScene1skin.json');
        expect(ofType(doc, 'hot-rod')).toHaveLength(2);
        expect(ofType(doc, 'shard')).toHaveLength(3);
        expect(ofType(doc, 'coin')).toHaveLength(1);
        expect(ofType(doc, 'coin1')).toHaveLength(1);
        expect(ofType(doc, 'coin3')).toHaveLength(1);
    });

    it('parses both outcome files as the same non-empty node list', () => {
        const battle = loadSkin('CampaignBattleResultScene1skin.json');
        const victory = loadSkin('CampaignVictoryScene1skin.json');
        expect(battle.nodes.length).toBeGreaterThan(0);
        expect(victory.nodes).toEqual(battle.nodes);
    });

    it('parses the battle loss skin', () => {
        const loose = loadSkin('CampaignBattleLooseScene1skin.json');
        expect(loose.frame.mode).toBe('scene');
        expect(loose.nodes.length).toBeGreaterThan(0);
    });

    it('parses a window file in window mode with two hot rods', () => {
        const doc = loadSkin('CampaignMapSceneShop1skin.json');
        expect(doc.frame.mode).toBe('window');
        expect(ofType(doc, 'hot-rod')).toHaveLength(2);
    });
});
