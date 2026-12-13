import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  berechneBohmIntegration,
  type KlientenDaten,
  type PersönlicheSignatur
} from './clientFieldAlgorithms';
import type { HardwareMetrics } from './hardwareAlgorithms';

const klient: KlientenDaten = {
  nachname: 'Muster',
  vornamen: ['Anna'],
  geburtsdatum: new Date(1980, 4, 17, 10, 30, 0),
  geburtsort: 'München'
};

function signatur(nachnameRate: number, vornamenRate = nachnameRate): PersönlicheSignatur {
  return {
    nachnameRate,
    vornamenRates: [vornamenRate],
    vornamenMittel: vornamenRate,
    zeitFaktor: 0.75,
    geoFaktor: 0.6,
    bildBonus: 0,
    copenSequenz: [nachnameRate, vornamenRate],
    gesamtFaktor: 1
  };
}

function hardware(combinedScore: number): HardwareMetrics {
  return {
    cpuQuantumJitter: 0.2,
    ramEntropy: 0.3,
    timeSourceCoherence: 0.8,
    gpuRenderingEntropy: 0.4,
    networkLatency: 0.1,
    combinedScore
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Bohm-inspiriertes Klientenmodell', () => {
  it('bildet unterschiedliche Feldgrößen stetig statt als Sprung zwischen 0,1 und 10 ab', () => {
    const niedrig = berechneBohmIntegration(signatur(1e8), klient, hardware(0.5));
    const mittel = berechneBohmIntegration(signatur(1e9), klient, hardware(0.5));
    const hoch = berechneBohmIntegration(signatur(1e10), klient, hardware(0.5));

    expect(niedrig.gesamtFaktor).toBeGreaterThan(0.1);
    expect(mittel.gesamtFaktor).toBeGreaterThan(niedrig.gesamtFaktor);
    expect(hoch.gesamtFaktor).toBeGreaterThan(mittel.gesamtFaktor);
    expect(hoch.gesamtFaktor).toBeLessThan(10);
  });

  it('liefert bei gleichen Klienten- und Hardware-Werten unabhängig von der Systemzeit dasselbe Ergebnis', () => {
    const zeit = vi.spyOn(Date, 'now');
    zeit.mockReturnValue(0);
    const erste = berechneBohmIntegration(signatur(1e9, 2e8), klient, hardware(0.65));

    zeit.mockReturnValue(1_800_000_000_000);
    const zweite = berechneBohmIntegration(signatur(1e9, 2e8), klient, hardware(0.65));

    expect(zweite).toEqual(erste);
  });

  it('bezieht den Hardware-Score in die Kohärenz ein und bewahrt den Mess-Snapshot', () => {
    const niedrig = berechneBohmIntegration(signatur(1e9, 1e8), klient, hardware(0));
    const hoch = berechneBohmIntegration(signatur(1e9, 1e8), klient, hardware(1));

    expect(hoch.holomovement.basisKohärenz).toBe(niedrig.holomovement.basisKohärenz);
    expect(hoch.holomovement.kohärenz).toBeGreaterThan(niedrig.holomovement.kohärenz);
    expect(hoch.hardware).toEqual(hardware(1));
  });
});
