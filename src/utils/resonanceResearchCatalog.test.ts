import { describe, expect, it } from 'vitest';
import { getBuiltInLegalAssessment, getResearchSource, RESEARCH_SOURCES, RESONANCE_TOPIC_GROUPS } from './resonanceResearchCatalog';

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

  it('führt herausgenommene Quellen nicht mehr im Katalog', () => {
    for (const id of ['ema-hmpc', 'who-iuis-allergen', 'oelfibel-ref', 'bach-centre']) {
      expect(getResearchSource(id)).toBeUndefined();
    }
  });

  it('führt Paul Schmidt, Rife und Copen nur als eingeschränkte Referenz', () => {
    for (const id of ['paul-schmidt-ref', 'rife-ref', 'copen-ref']) {
      expect(getResearchSource(id)?.status).toBe('restricted');
    }
    expect(getBuiltInLegalAssessment('frequenz-paulSchmidt')?.id).toBe('paul-schmidt');
    expect(getBuiltInLegalAssessment('frequenz-rife')?.id).toBe('rife');
    expect(getBuiltInLegalAssessment('frequenz-solfeggio')).toBeUndefined();
  });
});
