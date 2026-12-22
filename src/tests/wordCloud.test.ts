import { describe, it, expect } from 'vitest';
import {
  extractWordFrequencies,
  parseCustomStopWords,
} from '../components/tools/literacy/WordCloud/stopWords';
import {
  extractReadableTextFromHtml,
  getWikipediaExtractUrl,
  normalizeInputUrl,
} from '../components/tools/literacy/WordCloud/urlFetcher';
import {
  CLOUD_HEIGHT,
  CLOUD_WIDTH,
  buildCustomOutlineMask,
  buildShapeMask,
} from '../components/tools/literacy/WordCloud/shapeMask';
import {
  computeCloudViewBox,
  generateWordCloudLayout,
  getWordObb,
  obbsOverlap,
} from '../components/tools/literacy/WordCloud/layout';
import type { OutlineStroke, WordFrequency } from '../components/tools/literacy/WordCloud/types';

describe('WordCloud pure logic', () => {
  describe('extractWordFrequencies & stop words', () => {
    it('strips common words when removeCommonWords is true', () => {
      const result = extractWordFrequencies(
        'I saw a giant whale and an octopus in the deep ocean. The ocean was calm.',
        { removeCommonWords: true }
      );
      const norms = result.words.map((w) => w.normalized);
      expect(norms).toContain('ocean');
      expect(norms).toContain('whale');
      expect(norms).toContain('octopus');
      expect(norms).not.toContain('a');
      expect(norms).not.toContain('an');
      expect(norms).not.toContain('i');
      expect(norms).not.toContain('the');
      expect(norms).not.toContain('and');
      expect(norms).not.toContain('in');
      expect(result.words[0]).toEqual({ word: 'ocean', normalized: 'ocean', count: 2 });
    });

    it('keeps common words when removeCommonWords is false', () => {
      const result = extractWordFrequencies('a an I the the ocean', {
        removeCommonWords: false,
      });
      const norms = result.words.map((w) => w.normalized);
      expect(norms).toEqual(expect.arrayContaining(['a', 'an', 'i', 'the', 'ocean']));
      expect(result.words[0].normalized).toBe('the');
      expect(result.words[0].count).toBe(2);
    });

    it('merges case-insensitively while preserving proper nouns', () => {
      const result = extractWordFrequencies('Planet planet PLANET Mars Mars Earth', {
        removeCommonWords: true,
      });
      expect(result.words.find((w) => w.normalized === 'planet')).toEqual({
        word: 'planet',
        normalized: 'planet',
        count: 3,
      });
      expect(result.words.find((w) => w.normalized === 'mars')).toEqual({
        word: 'Mars',
        normalized: 'mars',
        count: 2,
      });
    });

    it('applies custom stop words and maxWords limit', () => {
      const custom = parseCustomStopWords('said, went; chapter\npage');
      expect(custom.has('said')).toBe(true);
      expect(custom.has('chapter')).toBe(true);

      const result = extractWordFrequencies(
        'alpha beta gamma delta epsilon said chapter',
        { removeCommonWords: true, customStopWords: 'said, chapter', maxWords: 3 }
      );
      expect(result.words.length).toBe(3);
      expect(result.words.map((w) => w.normalized)).not.toContain('said');
      expect(result.words.map((w) => w.normalized)).not.toContain('chapter');
    });
  });

  describe('urlFetcher helpers', () => {
    it('normalizes valid URLs and rejects unsafe schemes', () => {
      expect(normalizeInputUrl('example.com/article')?.href).toBe('https://example.com/article');
      expect(normalizeInputUrl('https://en.wikipedia.org/wiki/Moon')?.hostname).toBe(
        'en.wikipedia.org'
      );
      expect(normalizeInputUrl('javascript:alert(1)')).toBeNull();
      expect(normalizeInputUrl('ftp://example.com/file.txt')).toBeNull();
      expect(normalizeInputUrl('not-a-url')).toBeNull();
    });

    it('converts Wikipedia article URLs to MediaWiki extract API URLs', () => {
      const wiki = normalizeInputUrl('https://en.wikipedia.org/wiki/Solar_System');
      expect(wiki).not.toBeNull();
      const api = getWikipediaExtractUrl(wiki!);
      expect(api).toContain('en.wikipedia.org/w/api.php');
      expect(api).toContain('prop=extracts');
      expect(api).toContain('origin=*');
      expect(api).toContain('titles=Solar_System');

      const special = normalizeInputUrl('https://en.wikipedia.org/wiki/Special:Search');
      expect(getWikipediaExtractUrl(special!)).toBeNull();
    });

    it('strips boilerplate tags and extracts readable text from HTML', () => {
      const html = `
        <html>
          <head><style>body { color: red; }</style></head>
          <body>
            <nav>Home About Contact</nav>
            <article>
              <h1>Volcanoes</h1>
              <p>${'Volcanoes erupt with hot lava and glowing magma from deep beneath Earth. '.repeat(5)}</p>
              <script>console.log('ignored')</script>
            </article>
            <footer>Copyright 2026</footer>
          </body>
        </html>
      `;
      const text = extractReadableTextFromHtml(html);
      expect(text).toContain('Volcanoes');
      expect(text).toContain('lava');
      expect(text).not.toContain('Home About Contact');
      expect(text).not.toContain('console.log');
      expect(text).not.toContain('Copyright 2026');
    });
  });

  describe('shapeMask & custom outline rasterization', () => {
    it('generates valid non-empty masks with interior bestCenter for all presets', () => {
      const presets = ['cloud', 'circle', 'heart', 'star'] as const;
      for (const preset of presets) {
        const mask = buildShapeMask(preset, []);
        expect(mask.filledCount).toBeGreaterThan(1000);
        const centerIdx = mask.bestCenter.gy * mask.width + mask.bestCenter.gx;
        expect(mask.cells[centerIdx]).toBe(1);
        expect(mask.outlinePaths.length).toBeGreaterThan(0);
      }
    });

    it('fills a custom closed polygon in the top-left quadrant only', () => {
      const stroke: OutlineStroke = {
        points: [
          { x: 0.08, y: 0.08 },
          { x: 0.45, y: 0.08 },
          { x: 0.45, y: 0.45 },
          { x: 0.08, y: 0.45 },
        ],
      };
      const mask = buildCustomOutlineMask([stroke]);
      expect(mask.filledCount).toBeGreaterThan(500);

      const insideGx = Math.floor(0.25 * mask.width);
      const insideGy = Math.floor(0.25 * mask.height);
      expect(mask.cells[insideGy * mask.width + insideGx]).toBe(1);

      const outsideGx = Math.floor(0.8 * mask.width);
      const outsideGy = Math.floor(0.8 * mask.height);
      expect(mask.cells[outsideGy * mask.width + outsideGx]).toBe(0);
    });

    it('thickens thin open strokes into a usable mask', () => {
      const openLine: OutlineStroke = {
        points: [
          { x: 0.15, y: 0.5 },
          { x: 0.85, y: 0.5 },
        ],
      };
      const mask = buildCustomOutlineMask([openLine]);
      expect(mask.filledCount).toBeGreaterThan(500);
      expect(mask.cells[mask.bestCenter.gy * mask.width + mask.bestCenter.gx]).toBe(1);
    });
  });

  describe('generateWordCloudLayout', () => {
    const sampleWords: WordFrequency[] = [
      { word: 'galaxy', normalized: 'galaxy', count: 8 },
      { word: 'planet', normalized: 'planet', count: 6 },
      { word: 'orbit', normalized: 'orbit', count: 5 },
      { word: 'comet', normalized: 'comet', count: 4 },
      { word: 'star', normalized: 'star', count: 3 },
      { word: 'moon', normalized: 'moon', count: 3 },
      { word: 'mars', normalized: 'mars', count: 2 },
      { word: 'nova', normalized: 'nova', count: 2 },
    ];

    it('places words inside a custom drawn top-left region without overlaps', () => {
      const stroke: OutlineStroke = {
        points: [
          { x: 0.05, y: 0.05 },
          { x: 0.52, y: 0.05 },
          { x: 0.52, y: 0.55 },
          { x: 0.05, y: 0.55 },
        ],
      };
      const mask = buildCustomOutlineMask([stroke]);
      const placed = generateWordCloudLayout(sampleWords, mask, {
        orientation: 'horizontal',
        palette: 'vibrant',
        isDark: false,
        seed: 42,
      });

      expect(placed.length).toBeGreaterThanOrEqual(5);

      for (const word of placed) {
        expect(word.angle).toBe(0);
        expect(word.x).toBeGreaterThan(0);
        expect(word.x).toBeLessThan(CLOUD_WIDTH * 0.58);
        expect(word.y).toBeGreaterThan(0);
        expect(word.y).toBeLessThan(CLOUD_HEIGHT * 0.6);
      }

      // Check zero exact OBB overlap
      const obbs = placed.map((w) => getWordObb(w.word, w.fontSize, w.x, w.y, w.angle, null));
      for (let i = 0; i < obbs.length; i++) {
        for (let j = i + 1; j < obbs.length; j++) {
          expect(
            obbsOverlap(obbs[i], obbs[j], 0),
            `Expected ${placed[i].word} and ${placed[j].word} not to overlap`
          ).toBe(false);
        }
      }

      // Verify tight auto-fit viewBox crops out unused canvas margins
      const vb = computeCloudViewBox(placed, mask, true);
      expect(vb.width).toBeLessThan(CLOUD_WIDTH * 0.7);
      expect(vb.height).toBeLessThan(CLOUD_HEIGHT * 0.7);
    });

    it('supports tilted multi-angle rotation in mixed mode while keeping horizontal upright', () => {
      const mask = buildShapeMask('cloud', []);
      const manyWords: WordFrequency[] = Array.from({ length: 24 }, (_, i) => ({
        word: `term${i + 1}`,
        normalized: `term${i + 1}`,
        count: Math.max(1, 14 - Math.floor(i / 2)),
      }));
      const mixed = generateWordCloudLayout(manyWords, mask, {
        orientation: 'mixed',
        palette: 'vibrant',
        isDark: false,
        seed: 12,
      });
      const horiz = generateWordCloudLayout(sampleWords, mask, {
        orientation: 'horizontal',
        palette: 'vibrant',
        isDark: false,
        seed: 12,
      });

      expect(mixed.some((w) => w.angle === 0)).toBe(true);
      expect(mixed.some((w) => w.angle !== 0 && w.angle !== -90)).toBe(true);
      expect(horiz.every((w) => w.angle === 0)).toBe(true);
    });

    it('packs both head and narrow handle of a T/hammer-shaped outline with zero OBB overlaps', () => {
      const hammer: OutlineStroke = {
        points: [
          { x: 0.15, y: 0.08 },
          { x: 0.85, y: 0.08 },
          { x: 0.85, y: 0.34 },
          { x: 0.58, y: 0.34 },
          { x: 0.58, y: 0.92 },
          { x: 0.42, y: 0.92 },
          { x: 0.42, y: 0.34 },
          { x: 0.15, y: 0.34 },
        ],
      };
      const mask = buildCustomOutlineMask([hammer]);
      const words: WordFrequency[] = Array.from({ length: 50 }, (_, i) => ({
        word: i < 3 ? ['cloud', 'tools', 'shape'][i] : `w${i}`,
        normalized: i < 3 ? ['cloud', 'tools', 'shape'][i] : `w${i}`,
        count: i < 3 ? 12 - i * 2 : Math.max(1, 6 - Math.floor(i / 9)),
      }));
      const placed = generateWordCloudLayout(words, mask, {
        orientation: 'mixed',
        palette: 'warm',
        isDark: false,
        seed: 21,
      });

      expect(placed.length).toBeGreaterThanOrEqual(47);
      expect(placed.some((w) => w.y < CLOUD_HEIGHT * 0.34)).toBe(true);
      expect(placed.some((w) => w.y > CLOUD_HEIGHT * 0.5)).toBe(true);

      const obbs = placed.map((w) => getWordObb(w.word, w.fontSize, w.x, w.y, w.angle, null));
      for (let i = 0; i < obbs.length; i++) {
        for (let j = i + 1; j < obbs.length; j++) {
          expect(
            obbsOverlap(obbs[i], obbs[j], 0),
            `Expected ${placed[i].word} and ${placed[j].word} not to overlap`
          ).toBe(false);
        }
      }
    });

    it('strictly preserves relative sizes proportional to frequency', () => {
      const mask = buildShapeMask('cloud', []);
      const words: WordFrequency[] = [
        { word: 'cloud', normalized: 'cloud', count: 10 },
        { word: 'data', normalized: 'data', count: 8 },
        { word: 'words', normalized: 'words', count: 5 },
        { word: 'chart', normalized: 'chart', count: 5 },
        { word: 'label', normalized: 'label', count: 2 },
      ];
      const placed = generateWordCloudLayout(words, mask, {
        orientation: 'mixed',
        palette: 'vibrant',
        isDark: false,
        seed: 3,
      });
      expect(placed.length).toBe(words.length);

      const byName = new Map(placed.map((w) => [w.normalized, w]));
      const cloud = byName.get('cloud')!;
      const data = byName.get('data')!;
      const w1 = byName.get('words')!;
      const w2 = byName.get('chart')!;
      const label = byName.get('label')!;

      expect(cloud.fontSize).toBeGreaterThanOrEqual(data.fontSize);
      expect(data.fontSize).toBeGreaterThanOrEqual(w1.fontSize);
      expect(w1.fontSize).toBe(w2.fontSize);
      expect(w1.fontSize).toBeGreaterThanOrEqual(label.fontSize);

      expect(Math.abs(w1.fontSize / cloud.fontSize - 5 / 10)).toBeLessThan(0.05);
      expect(Math.abs(label.fontSize / cloud.fontSize - 2 / 10)).toBeLessThan(0.05);
    });

    it('scales up small word sets to fill space and packs dense clouds without overlap', () => {
      const mask = buildShapeMask('cloud', []);
      const small = generateWordCloudLayout(sampleWords.slice(0, 6), mask, {
        orientation: 'mixed',
        palette: 'vibrant',
        isDark: false,
        seed: 5,
      });
      expect(small.length).toBe(6);
      expect(small[0].fontSize).toBeGreaterThan(100);

      const denseWords: WordFrequency[] = Array.from({ length: 40 }, (_, i) => ({
        word: `word${i + 1}`,
        normalized: `word${i + 1}`,
        count: Math.max(1, 20 - Math.floor(i / 2)),
      }));
      const dense = generateWordCloudLayout(denseWords, mask, {
        orientation: 'mixed',
        palette: 'playful',
        isDark: false,
        seed: 9,
      });
      expect(dense.length).toBeGreaterThanOrEqual(38);

      const obbs = dense.map((w) => getWordObb(w.word, w.fontSize, w.x, w.y, w.angle, null));
      for (let i = 0; i < obbs.length; i++) {
        for (let j = i + 1; j < obbs.length; j++) {
          expect(
            obbsOverlap(obbs[i], obbs[j], 0),
            `Expected ${dense[i].word} and ${dense[j].word} not to overlap`
          ).toBe(false);
        }
      }
    });

    it('produces deterministic output for equal seeds', () => {
      const mask = buildShapeMask('cloud', []);
      const first = generateWordCloudLayout(sampleWords, mask, {
        orientation: 'mixed',
        palette: 'ocean',
        isDark: false,
        seed: 7,
      });
      const second = generateWordCloudLayout(sampleWords, mask, {
        orientation: 'mixed',
        palette: 'ocean',
        isDark: false,
        seed: 7,
      });
      expect(second).toEqual(first);
    });
  });
});
