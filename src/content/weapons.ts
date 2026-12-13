import type { WeaponDef } from './types';

export const WEAPONS: readonly WeaponDef[] = [
  // Yük testi yelpazesi: gerçek silahlar S08/S19'da eklenir.
  { id: 'yelpaze', name: 'Yelpaze', rate: 500, speed: 480, life: 1.2, dmg: 1, radius: 4, maxLevel: 5 },
];
