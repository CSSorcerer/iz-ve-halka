import { describe, it, expect } from 'vitest';
import { t, missingKeys } from './strings';

describe('metin sistemi', () => {
  it('yer tutucular dolar', () => { expect(t('menu.stats', { runs: 3, wins: 1, best: '2:10' })).toBe('Run 3 · Zafer 1 · En iyi süre 2:10'); });
  it('anahtar eksiği yok', () => { expect(missingKeys()).toEqual([]); });
  it('eksik parametre görünür kalır', () => { expect(t('menu.stats')).toContain('{runs}'); });
});
