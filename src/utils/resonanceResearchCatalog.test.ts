import { describe, expect, it } from 'vitest';
import { RESEARCH_SOURCES, RESONANCE_TOPIC_GROUPS } from './resonanceResearchCatalog';

describe('resonanceResearchCatalog', () => {
  it('verwendet eindeutige IDs für alle Themengruppen und Quellen', () => {
    const ids = [...RESEARCH_SOURCES.map((source) => source.id), ...RESONANCE_TOPIC_GROUPS.map((group) => group.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('verknüpft jede Themengruppe nur mit vorhandenen Quellen', () => {
    const sourceIds = new Set(RESEARCH_SOURCES.map((source) => source.id));
    const missingIds = RESONANCE_TOPIC_GROUPS.flatMap((group) =>
      group.sourceIds.filter((sourceId) => !sourceIds.has(sourceId)),
    );

    expect(missingIds).toEqual([]);
  });

  it('verweist ausschließlich auf sichere externe Quellenadressen', () => {
    expect(RESEARCH_SOURCES.every((source) => source.url.startsWith('https://'))).toBe(true);
  });
});
