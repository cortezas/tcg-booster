/**
 * Expansiones de WWE además de Chrome 2026 (que va aparte, en `wwe-2026-chrome.ts`).
 *
 * Nombres y números: listas públicas de checklistcenter.com (`checklist`), pasadas a
 * `scripts/data/wwe-checklists.json` (sección → cartas). Imágenes: CardSight AI (`cs` = id de su colección), solo
 * el id de cada carta (ver `scripts/cardsight-wwe.ts`).
 *
 * Rareza por sección: `base` = Base, o Legend si la lista la marca como leyenda; el resto, tal cual.
 */
export type WweRarity = 'base' | 'Uncommon' | 'Rare' | 'Insert' | 'Variation';

export interface WweSection {
  /** Nombre de la sección en la lista pública (lo que va tras «– »; sin «Set»). */
  checklist: string;
  rarity: WweRarity;
  /** Colección de CardSight con las mismas cartas (por número). */
  cs?: string;
  /** Prefijo para el número cuando la lista lo numera desde 1 como la base (p. ej. «E-1»). */
  prefix?: string;
}

export interface WweSet {
  id: string;
  name: string;
  series: string;
  releaseDate: string;
  checklist: string;
  /** Carta de portada (número); por defecto, la primera con imagen. */
  cover?: string;
  sections: WweSection[];
}

const CL = 'https://www.checklistcenter.com/';

export const WWE_SETS: WweSet[] = [
  {
    id: 'stadium-club-2026',
    name: 'Stadium Club 2026',
    series: 'Stadium Club',
    releaseDate: '2026-10-23',
    checklist: CL + '2026-topps-stadium-club-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base', rarity: 'base', cs: 'f4bf24c2-1517-427f-8587-fc495c803416' },
      { checklist: 'Beam Team', rarity: 'Insert', cs: '3c260f67-6a13-4368-9cdd-3b96bc90bca9' },
      { checklist: 'Concentration', rarity: 'Insert', cs: 'a0adc9a2-974d-44a8-872d-9fee89333b60' },
      { checklist: 'Main Stage', rarity: 'Insert', cs: '7a770e5c-2031-4c94-8f9d-c279640c3edf' },
      { checklist: 'The Aftermath', rarity: 'Insert', cs: '140d55b6-2c66-4468-a3a9-79237bc1177e' },
    ],
  },
  {
    id: 'universe-2026',
    name: 'Universe 2026',
    series: 'Topps Universe',
    releaseDate: '2026-09-11',
    checklist: CL + '2026-topps-universe-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base', rarity: 'base', cs: 'd99c367c-a9a0-4472-8a55-b2376874bd15' },
      { checklist: 'Base Peak Performance', rarity: 'base', cs: 'd99c367c-a9a0-4472-8a55-b2376874bd15' },
      { checklist: 'Alias', rarity: 'Insert', cs: 'fc80bc1d-5943-4fa5-925d-646444e18575' },
      { checklist: 'Grand Entrances', rarity: 'Insert', cs: '417cdab4-c66b-4d1b-ac28-034450f6e7ca' },
      { checklist: 'Hit My Music', rarity: 'Insert', cs: '98b942b7-ea0e-4612-9ea7-6a392add993f' },
      { checklist: 'Echoes', rarity: 'Insert', cs: '653db69b-374d-4e88-a1d5-bc67d9118f5a' },
      { checklist: 'Flashpoint', rarity: 'Insert', cs: '8987ef63-0624-4239-b89f-eb8290e6ee17' },
      { checklist: 'Namesakes', rarity: 'Variation', cs: '9fded919-f108-427f-b967-d9eff62aedc9' },
      { checklist: 'Dazzling Debuts', rarity: 'Variation', cs: '5703e6fa-e79c-4501-9388-fdeba8d32d3a' },
    ],
  },
  {
    id: 'decades-90s-2026',
    name: 'Decades: los 90',
    series: 'Topps Decades',
    releaseDate: '2026-06-15',
    checklist: CL + '2026-topps-decades-wwe-1990s-edition-wrestling-card-checklist/',
    sections: [
      ...[
        'Base Enter the Warzone',
        'Base In Your House',
        'Base Pioneers',
        'Base Mercurial Talents',
        'Base The Competition',
        'Base Undisputed Champions',
        'Base Greatest Gimmicks',
        'Base Moments in History',
        'Base Superstars',
        'Base Tag Team Dual',
        'Base Champion v Champion',
        'Base Triple Threat',
        'Base Stables',
        'Base Behind the Curtain',
      ].map((checklist) => ({ checklist, rarity: 'base' as const, cs: '45e5a468-d235-41b6-ac2d-8afaf5a06884' })),
      { checklist: 'Hall of Famers', rarity: 'Insert', cs: '273c786c-e6ef-43bb-8a17-42c753eb8c9e' },
      { checklist: 'Memorable Quotes', rarity: 'Insert', cs: 'ca140c5e-00af-45ea-a034-bf215d5d3946' },
    ],
  },
  {
    id: 'cosmic-2026',
    name: 'Cosmic Chrome 2026',
    series: 'Topps Chrome',
    releaseDate: '2026-06-04',
    checklist: CL + '2026-topps-cosmic-chrome-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base', rarity: 'base', cs: '94d3a5b1-ea59-49e8-bd2b-87f536bff25d' },
      { checklist: 'Cosmic Dust', rarity: 'Insert', cs: '6d6c61cf-5d6a-4fb8-988d-3187942e2192' },
      { checklist: 'Extraterrestrial Talent', rarity: 'Insert', cs: 'f10e2109-adfb-40d4-bba4-b9668d5fd451' },
      { checklist: 'Galactic Showdown', rarity: 'Insert', cs: '370245df-9664-4163-9d9c-bc5972b8d976' },
      { checklist: 'Galaxy Greats', rarity: 'Insert', cs: '7915bd41-7802-46c8-ab13-1c55e33b5e4c' },
      { checklist: 'Geocentric', rarity: 'Insert', cs: '13c8a5b2-be74-47a0-b74c-a2c3ce946ab9' },
      { checklist: 'Hyper Nova', rarity: 'Insert', cs: '61295cb3-9760-4d39-a9e8-b79a59e92733' },
      { checklist: 'Light Years', rarity: 'Insert', cs: 'f703c89c-3f55-4d76-88ac-030fabbf198e' },
      { checklist: 'Star Clusters', rarity: 'Insert', cs: 'adcf8957-a135-4a45-9ff4-7ea2a1ee214c' },
      { checklist: 'StarFractor', rarity: 'Variation', cs: '57eafdf8-aa50-47fc-885b-43b88e6858a6' },
    ],
  },
  {
    id: 'sapphire-2026',
    name: 'Chrome Sapphire 2026',
    series: 'Topps Chrome',
    releaseDate: '2026-05-08',
    checklist: CL + '2026-topps-chrome-sapphire-wwe-wrestling-card-checklist/',
    sections: [{ checklist: 'Base', rarity: 'base', cs: 'ccb83978-136e-46e8-8bfd-e7592f116314' }],
  },
  {
    id: 'royalty-2025',
    name: 'Royalty 2025',
    series: 'Topps Royalty',
    releaseDate: '2026-05-01',
    checklist: CL + '2025-topps-royalty-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base', rarity: 'base', cs: '3ae29a8d-b28f-48be-8552-cdba519b097d' },
      { checklist: 'Liquid Silver', rarity: 'Insert', cs: '6f7fb89c-6603-4b65-b28d-4eba18e9f28e' },
    ],
  },
  {
    id: 'finest-2025',
    name: 'Finest 2025',
    series: 'Topps Finest',
    releaseDate: '2025-09-26',
    checklist: CL + '2025-topps-finest-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base Common', rarity: 'base', cs: '47f0822c-5f85-40b0-b348-db22c19f57c5' },
      { checklist: 'Base Uncommon', rarity: 'Uncommon', cs: '47f0822c-5f85-40b0-b348-db22c19f57c5' },
      { checklist: 'Base Rare', rarity: 'Rare', cs: '47f0822c-5f85-40b0-b348-db22c19f57c5' },
    ],
  },
  {
    id: 'sapphire-2025',
    name: 'Chrome Sapphire 2025',
    series: 'Topps Chrome',
    releaseDate: '2025-03-05',
    checklist: CL + '2025-topps-chrome-sapphire-wwe-wrestling-card-checklist/',
    sections: [{ checklist: 'Base', rarity: 'base', cs: 'e91a20eb-c817-425a-9e4b-518902e2b1b1' }],
  },
  {
    id: 'chrome-2025',
    name: 'Chrome 2025',
    series: 'Topps Chrome',
    releaseDate: '2025-01-31',
    checklist: CL + '2025-topps-chrome-wwe-wrestling-card-checklist/',
    sections: [
      { checklist: 'Base', rarity: 'base', cs: '0b355cc9-9339-4184-a671-cd2dddbd1c66' },
      { checklist: 'Image Variations', rarity: 'Variation', cs: '0b355cc9-9339-4184-a671-cd2dddbd1c66' },
      { checklist: 'The Time is Now', rarity: 'Insert', cs: 'da9574f9-271a-4183-ac2b-123078d53dd1' },
    ],
  },
  {
    id: 'prizm-2024',
    name: 'Prizm 2024',
    series: 'Panini Prizm',
    releaseDate: '2024-08-07',
    checklist: CL + '2024-panini-prizm-wwe-wrestling-card-checklist/',
    cover: '101', // las 1-100 son horizontales
    sections: [
      { checklist: 'Base', rarity: 'base', cs: '6714394a-ad60-4ad0-b7bb-9434487251fc' },
      { checklist: 'Emergent', prefix: 'E', rarity: 'Insert', cs: '3938121d-5a08-4484-8008-13a202aac3cf' },
      { checklist: 'Prizmatic Entrances', prefix: 'PE', rarity: 'Insert', cs: 'aea7ac2e-da17-469d-adeb-2f4e4eeae021' },
      { checklist: 'Rumble Performances', prefix: 'RP', rarity: 'Insert', cs: '03dffdd5-f158-44d1-b115-695a6e5dde96' },
      { checklist: 'Color Blast', prefix: 'CB', rarity: 'Variation', cs: 'bf6be7e9-fe29-4693-b70c-4e8a32e23804' },
    ],
  },
];
