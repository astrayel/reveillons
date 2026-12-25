// Avatars : portraits et têtes 3D rendus par tools/render/heads.py ; « av » est un numéro, ou un selfie (data:).
import { CAST, SOLO } from './img/index.js';
export const AVATARS = CAST.flatMap(([cat, ...l]) => l.map(name => ({ cat, name })));
/** head : tête seule, avec une humeur 'ok' | 'blink' | 'ouch' ; sinon portrait en buste. */
export const avatarURL = (av, head) => typeof av === 'string' ? av : `/img/av/${av % AVATARS.length}${head ? '_' + (SOLO.has(av) ? 'ok' : head) : ''}.webp`;
