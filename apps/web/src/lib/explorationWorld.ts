import type { RouteLocationRaw } from 'vue-router';
import { HAC_LAM_TRIAL_KEY, HAU_SON_DUNGEON_KEY, KIM_SON_TRIAL_KEY, MOC_HUYEN_LAM_TRIAL_KEY } from '@xuantoi/shared';
import { PHUONG_THI_KEY, PHUONG_THI_PATH, VAN_KIM_NUONG_KEY, stallRoute } from './marketStalls';
import {
  COURTYARD_WALKABLE, LANDMARK_POINTS,
  type Point, type WalkableMap,
} from './explorationMovement';

interface MapPoint {
  key: string;
  point: Point;
  approach: Point;
}

type StoryResident = MapPoint & {
  kind: 'story';
  sprite: string;
  npcKey: string;
  offersQuests?: boolean;
};

export type ServiceResident = MapPoint & {
  kind: 'service';
  sprite: string;
  to: RouteLocationRaw;
};

export type StoryMapLandmark = MapPoint & {
  kind: 'story-map';
  action: 'stream' | 'tracks' | 'seed' | 'prepare' | 'trial';
  sprite?: string;
  battlePosition?: Point;
};

export type ExplorationGate = MapPoint & {
  kind: 'gate';
  to: string;
  dungeonKey?: string;
};

export type HomesteadLandmark = MapPoint & {
  kind: 'homestead';
  tab: 'fields' | 'garden';
};

export type SectHallLandmark = MapPoint & {
  kind: 'sect-hall';
  action: 'board' | 'daily';
  sprite?: string;
};

export type ExpeditionLandmark = MapPoint & {
  kind: 'expedition';
  action: 'party' | 'boss';
  sprite?: string;
};

export type ArenaLandmark = MapPoint & {
  kind: 'coop-arena';
  sprite: string;
  battlePosition: Point;
};

export type PartyFieldLandmark = MapPoint & {
  kind: 'party-field';
  station: 'desk' | 'west' | 'east' | 'cache';
  sprite?: string;
};

export type GatherLandmark = MapPoint & { kind: 'gather'; sprite: string };

export type Landmark = StoryResident | ServiceResident | StoryMapLandmark | ExplorationGate | HomesteadLandmark | SectHallLandmark | ExpeditionLandmark | ArenaLandmark | PartyFieldLandmark | GatherLandmark | (MapPoint & {
  kind: 'encounter';
  sprite: string;
  battlePosition: Point;
});

export interface ExplorationMap {
  key: string;
  terrain: string;
  atlasPosition: Point;
  walkable: WalkableMap;
  landmarks: readonly Landmark[];
  dungeonKey?: string;
}

export const SON_COC_DUNGEON = { path: '/dungeon', query: { dungeon: 'son_coc', map: 'son-coc' } };
export const HOA_THIEN_PATH = '/explore';
export const SON_COC_PATH = '/explore/son-coc';
export const SON_COC_CAVE_PATH = '/explore/hang-son-coc';
export const HAU_SON_PATH = '/explore/hau-son';
export const HAC_LAM_PATH = '/explore/hac-lam';
export const MOC_HUYEN_LAM_PATH = '/explore/moc-huyen-lam';
export const KIM_SON_PATH = '/explore/kim-son-thien-lo';
export const HOMESTEAD_PATH = '/explore/dong-phu';
export const HOMESTEAD_FIELDS_ROUTE = { path: HOMESTEAD_PATH, query: { focus: 'homestead-fields' } };
export const SECT_HALL_PATH = '/explore/sanh-tong-mon';
export const SECT_HALL_BOARD_ROUTE = { path: SECT_HALL_PATH, query: { focus: 'sect-board' } };
export const EXPEDITION_CAMP_PATH = '/explore/tram-vien-chinh';
export const EXPEDITION_PARTY_ROUTE = { path: EXPEDITION_CAMP_PATH, query: { focus: 'expedition-party' } };
export const EXPEDITION_BOSS_ROUTE = { path: EXPEDITION_CAMP_PATH, query: { focus: 'expedition-boss' } };
export const COOP_ARENA_PATH = '/explore/san-hop-luc';
export const COOP_ARENA_ROUTE = { path: COOP_ARENA_PATH, query: { focus: 'arena-boss' } };
export const PARTY_FIELD_PATH = '/explore/ai-song-tran';
export const PARTY_FIELD_ROUTE = { path: PARTY_FIELD_PATH, query: { focus: 'field-desk' } };
export const INTERACTION_RANGE = 64;

export function storyDungeonMap(key: string | undefined): ExplorationMap | undefined {
  return key ? EXPLORATION_MAPS.find((area) => area.dungeonKey === key) : undefined;
}

export function storyMapLockMessage(key: string | undefined): string {
  switch (key) {
    case HAU_SON_DUNGEON_KEY: return 'exploration.storyMap.lockedHau';
    case HAC_LAM_TRIAL_KEY: return 'exploration.storyMap.lockedHac';
    case MOC_HUYEN_LAM_TRIAL_KEY: return 'exploration.storyMap.lockedMoc';
    case KIM_SON_TRIAL_KEY: return 'exploration.storyMap.lockedKim';
    default: return 'storyDungeon.errors.DUNGEON_LOCKED';
  }
}

export function storyDungeonDestination(key: string | undefined, claim = false): RouteLocationRaw {
  if (key === HAU_SON_DUNGEON_KEY) {
    return claim ? { path: HAU_SON_PATH, query: { focus: 'hau-seed' } } : HAU_SON_PATH;
  }
  const area = storyDungeonMap(key);
  const arena = area?.landmarks.find((landmark) => landmark.kind === 'story-map' && landmark.action === 'trial');
  if (area && arena) return { path: '/explore/' + area.key, query: { focus: arena.key } };
  return { path: '/story-dungeons', query: { dungeon: key } };
}

const sonCocWalkable: WalkableMap = {
  spawn: { x: 600, y: 671 },
  areas: [
    [{ x: 505, y: 511 }, { x: 681, y: 511 }, { x: 650, y: 792 }, { x: 552, y: 792 }],
    [{ x: 344, y: 376 }, { x: 938, y: 376 }, { x: 797, y: 542 }, { x: 435, y: 542 }],
    [{ x: 487, y: 267 }, { x: 656, y: 267 }, { x: 732, y: 408 }, { x: 439, y: 408 }],
    [{ x: 566, y: 202 }, { x: 683, y: 202 }, { x: 646, y: 302 }, { x: 485, y: 302 }],
    [{ x: 531, y: 109 }, { x: 624, y: 109 }, { x: 684, y: 235 }, { x: 564, y: 235 }],
  ],
  junctions: [{ x: 592, y: 526 }, { x: 577, y: 394 }, { x: 572, y: 281 }, { x: 609, y: 218 }],
};

export const HOA_THIEN: ExplorationMap = {
  key: 'hoa-thien',
  terrain: 'hoa-thien-courtyard',
  atlasPosition: { x: 51, y: 36 },
  walkable: COURTYARD_WALKABLE,
  landmarks: [
    {
      key: 'lang', kind: 'story', sprite: 'lang-van-sinh', npcKey: 'npc_lang_van_sinh', offersQuests: true,
      point: LANDMARK_POINTS.npc, approach: { x: 600, y: 367 },
    },
    {
      key: 'moc', kind: 'story', sprite: 'moc-thanh-y', npcKey: 'npc_moc_thanh_y', offersQuests: true,
      point: { x: 754, y: 315 }, approach: { x: 754, y: 362 },
    },
    {
      key: 'guide', kind: 'story', sprite: 'a-linh', npcKey: 'npc_a_linh',
      point: { x: 476, y: 570 }, approach: { x: 518, y: 570 },
    },
    {
      key: 'merchant', kind: 'service', sprite: 'merchant', to: '/shop',
      point: { x: 416, y: 328 }, approach: { x: 451, y: 349 },
    },
    {
      key: 'smith', kind: 'service', sprite: 'smith', to: '/equipment',
      point: { x: 391, y: 479 }, approach: { x: 438, y: 479 },
    },
    {
      key: 'alchemist', kind: 'service', sprite: 'alchemist', to: '/alchemy',
      point: { x: 820, y: 465 }, approach: { x: 771, y: 465 },
    },
    {
      key: 'scribe', kind: 'service', sprite: 'scribe', to: '/missions',
      point: { x: 751, y: 571 }, approach: { x: 707, y: 571 },
    },
    {
      key: 'cultivation', kind: 'service', sprite: 'meditator', to: '/cultivation',
      point: { x: 667, y: 658 }, approach: { x: 631, y: 626 },
    },
    {
      key: 'valley', kind: 'gate', to: SON_COC_PATH,
      point: LANDMARK_POINTS.west, approach: { x: 312, y: 410 },
    },
    {
      key: 'mountain', kind: 'gate', to: HAU_SON_PATH, dungeonKey: HAU_SON_DUNGEON_KEY,
      point: LANDMARK_POINTS.east, approach: { x: 884, y: 400 },
    },
    {
      key: 'blackwood', kind: 'gate', to: HAC_LAM_PATH, dungeonKey: HAC_LAM_TRIAL_KEY,
      point: { x: 864, y: 571 }, approach: { x: 813, y: 564 },
    },
    {
      key: 'foothill-market', kind: 'gate', to: PHUONG_THI_PATH,
      point: { x: 604, y: 743 }, approach: { x: 600, y: 697 },
    },
    {
      key: 'sect-hall-gate', kind: 'gate', to: SECT_HALL_PATH,
      point: { x: 627, y: 182 }, approach: { x: 628, y: 228 },
    },
    {
      key: 'scripture-library', kind: 'gate', to: '/skill-book',
      point: { x: 806, y: 264 }, approach: { x: 789, y: 287 },
    },
  ],
};

export const SON_COC: ExplorationMap = {
  key: 'son-coc',
  terrain: 'son-coc-trail',
  atlasPosition: { x: 30, y: 46 },
  walkable: sonCocWalkable,
  landmarks: [
    { key: 'wild-herb', kind: 'gather', sprite: 'wild-herb', point: { x: 454, y: 453 }, approach: { x: 480, y: 455 } },
    { key: 'iron-vein', kind: 'gather', sprite: 'iron-vein', point: { x: 653, y: 292 }, approach: { x: 624, y: 309 } },
    {
      key: 'courtyard', kind: 'gate', to: HOA_THIEN_PATH,
      point: { x: 601, y: 741 }, approach: { x: 601, y: 694 },
    },
    {
      key: 'ranger', kind: 'service', sprite: 'ranger', to: SON_COC_DUNGEON,
      point: { x: 834, y: 396 }, approach: { x: 795, y: 416 },
    },
    {
      key: 'cave', kind: 'gate', to: SON_COC_CAVE_PATH,
      point: { x: 572, y: 134 }, approach: { x: 590, y: 179 },
    },
  ],
};

export const SON_COC_CAVE: ExplorationMap = {
  key: 'hang-son-coc',
  terrain: 'son-coc-cave',
  atlasPosition: { x: 11, y: 58 },
  walkable: {
    spawn: { x: 585, y: 625 },
    areas: [
      [{ x: 326, y: 342 }, { x: 922, y: 342 }, { x: 1004, y: 463 }, { x: 873, y: 592 }, { x: 365, y: 592 }, { x: 228, y: 471 }],
      [{ x: 437, y: 550 }, { x: 739, y: 550 }, { x: 624, y: 713 }, { x: 530, y: 713 }],
    ],
    junctions: [{ x: 585, y: 571 }],
  },
  landmarks: [
    {
      key: 'cave-exit', kind: 'gate', to: SON_COC_PATH,
      point: { x: 577, y: 710 }, approach: { x: 579, y: 665 },
    },
    {
      key: 'son-thu', kind: 'encounter', sprite: 'son-thu',
      point: { x: 621, y: 366 }, approach: { x: 581, y: 411 }, battlePosition: { x: 503, y: 455 },
    },
    { key: 'secret-passage', kind: 'gate', to: HAC_LAM_PATH, dungeonKey: HAC_LAM_TRIAL_KEY,
      point: { x: 887, y: 482 }, approach: { x: 845, y: 490 } },
  ],
};

export const SON_COC_ENEMY_SPRITES: Readonly<Record<string, string>> = {
  son_thu_lon: 'son-thu',
  da_quan: 'da-quan',
  huyet_lang: 'huyet-lang',
};

export const HAU_SON: ExplorationMap = {
  key: 'hau-son',
  terrain: 'hau-son-spring',
  atlasPosition: { x: 73, y: 22 },
  dungeonKey: HAU_SON_DUNGEON_KEY,
  walkable: {
    spawn: { x: 597, y: 622 },
    areas: [
      [{ x: 305, y: 549 }, { x: 885, y: 540 }, { x: 852, y: 627 }, { x: 650, y: 686 }, { x: 415, y: 670 }],
      [{ x: 513, y: 641 }, { x: 672, y: 641 }, { x: 656, y: 757 }, { x: 546, y: 757 }],
      [{ x: 269, y: 458 }, { x: 358, y: 444 }, { x: 468, y: 552 }, { x: 329, y: 576 }],
      [{ x: 172, y: 318 }, { x: 274, y: 308 }, { x: 353, y: 462 }, { x: 263, y: 481 }],
      [{ x: 198, y: 299 }, { x: 357, y: 196 }, { x: 464, y: 199 }, { x: 266, y: 343 }, { x: 181, y: 335 }],
      [{ x: 768, y: 500 }, { x: 868, y: 395 }, { x: 991, y: 398 }, { x: 893, y: 556 }, { x: 800, y: 575 }],
      [{ x: 833, y: 239 }, { x: 886, y: 231 }, { x: 1051, y: 327 }, { x: 992, y: 421 }, { x: 891, y: 417 }, { x: 945, y: 341 }],
      [{ x: 682, y: 166 }, { x: 851, y: 201 }, { x: 893, y: 265 }, { x: 837, y: 272 }, { x: 681, y: 215 }],
      [{ x: 407, y: 184 }, { x: 550, y: 149 }, { x: 652, y: 146 }, { x: 750, y: 186 }, { x: 693, y: 216 }, { x: 423, y: 232 }],
    ],
    junctions: [
      { x: 597, y: 659 }, { x: 365, y: 554 }, { x: 301, y: 457 }, { x: 238, y: 325 }, { x: 438, y: 211 },
      { x: 841, y: 547 }, { x: 948, y: 406 }, { x: 997, y: 332 }, { x: 859, y: 251 }, { x: 712, y: 199 },
    ],
  },
  landmarks: [
    { key: 'courtyard', kind: 'gate', to: HOA_THIEN_PATH, point: { x: 604, y: 754 }, approach: { x: 601, y: 711 } },
    { key: 'hau-stream', kind: 'story-map', action: 'stream', point: { x: 291, y: 443 }, approach: { x: 316, y: 476 } },
    { key: 'hau-tracks', kind: 'story-map', action: 'tracks', point: { x: 909, y: 448 }, approach: { x: 871, y: 478 } },
    { key: 'hau-seed', kind: 'story-map', action: 'seed', sprite: 'formation-chest', point: { x: 604, y: 164 }, approach: { x: 599, y: 197 } },
  ],
};

export const HAC_LAM: ExplorationMap = {
  key: 'hac-lam',
  terrain: 'hac-lam-clearing',
  atlasPosition: { x: 86, y: 46 },
  dungeonKey: HAC_LAM_TRIAL_KEY,
  walkable: {
    spawn: { x: 603, y: 635 },
    areas: [
      [{ x: 397, y: 316 }, { x: 846, y: 316 }, { x: 927, y: 451 }, { x: 818, y: 593 }, { x: 389, y: 593 }, { x: 298, y: 461 }],
      [{ x: 486, y: 570 }, { x: 717, y: 570 }, { x: 648, y: 742 }, { x: 548, y: 742 }],
    ],
    junctions: [{ x: 600, y: 579 }],
  },
  landmarks: [
    { key: 'courtyard', kind: 'gate', to: HOA_THIEN_PATH, point: { x: 603, y: 738 }, approach: { x: 600, y: 693 } },
    { key: 'hac-prepare', kind: 'story-map', action: 'prepare', point: { x: 428, y: 526 }, approach: { x: 456, y: 549 } },
    {
      key: 'hac-trial', kind: 'story-map', action: 'trial', sprite: 'tich-linh-anh',
      point: { x: 680, y: 390 }, approach: { x: 638, y: 434 }, battlePosition: { x: 505, y: 466 },
    },
  ],
};

export const PHUONG_THI: ExplorationMap = {
  key: PHUONG_THI_KEY,
  terrain: 'phuong-thi-square',
  atlasPosition: { x: 50, y: 73 },
  walkable: {
    spawn: { x: 595, y: 639 },
    areas: [
      [{ x: 374, y: 236 }, { x: 812, y: 236 }, { x: 897, y: 490 }, { x: 823, y: 588 }, { x: 346, y: 588 }, { x: 287, y: 423 }],
      [{ x: 487, y: 559 }, { x: 704, y: 559 }, { x: 667, y: 765 }, { x: 531, y: 765 }],
    ],
    junctions: [{ x: 598, y: 579 }],
  },
  landmarks: [
    {
      key: 'van-kim-nuong', kind: 'story', sprite: 'van-kim-nuong', npcKey: VAN_KIM_NUONG_KEY, offersQuests: true,
      point: { x: 598, y: 277 }, approach: { x: 598, y: 326 },
    },
    {
      key: 'market-materials', kind: 'service', sprite: 'market-mineral-vendor', to: stallRoute('materials'),
      point: { x: 313, y: 398 }, approach: { x: 365, y: 411 },
    },
    {
      key: 'market-pills', kind: 'service', sprite: 'market-apothecary', to: stallRoute('pills'),
      point: { x: 834, y: 346 }, approach: { x: 788, y: 365 },
    },
    {
      key: 'market-gear', kind: 'service', sprite: 'market-armorer', to: stallRoute('gear'),
      point: { x: 854, y: 521 }, approach: { x: 799, y: 515 },
    },
    {
      key: 'forest-road', kind: 'gate', to: MOC_HUYEN_LAM_PATH, dungeonKey: MOC_HUYEN_LAM_TRIAL_KEY,
      point: { x: 394, y: 260 }, approach: { x: 425, y: 293 },
    },
    {
      key: 'forge-road', kind: 'gate', to: KIM_SON_PATH, dungeonKey: KIM_SON_TRIAL_KEY,
      point: { x: 713, y: 259 }, approach: { x: 716, y: 305 },
    },
    {
      key: 'estate-road', kind: 'gate', to: HOMESTEAD_PATH,
      point: { x: 329, y: 545 }, approach: { x: 380, y: 540 },
    },
    {
      key: 'courtyard', kind: 'gate', to: HOA_THIEN_PATH,
      point: { x: 602, y: 750 }, approach: { x: 599, y: 710 },
    },
  ],
};

export const MOC_HUYEN_LAM: ExplorationMap = {
  key: 'moc-huyen-lam',
  terrain: 'moc-huyen-lam-grove',
  atlasPosition: { x: 23, y: 77 },
  dungeonKey: MOC_HUYEN_LAM_TRIAL_KEY,
  walkable: {
    spawn: { x: 584, y: 681 },
    areas: [
      [{ x: 254, y: 295 }, { x: 1013, y: 274 }, { x: 1066, y: 361 }, { x: 893, y: 571 }, { x: 410, y: 601 }, { x: 187, y: 477 }],
      [{ x: 395, y: 553 }, { x: 733, y: 553 }, { x: 644, y: 793 }, { x: 531, y: 793 }],
    ],
    junctions: [{ x: 578, y: 578 }],
  },
  landmarks: [
    { key: 'foothill-market', kind: 'gate', to: PHUONG_THI_PATH, point: { x: 580, y: 784 }, approach: { x: 581, y: 735 } },
    {
      key: 'moc-trial', kind: 'story-map', action: 'trial', sprite: 'co-thu-chi-linh',
      point: { x: 715, y: 415 }, approach: { x: 661, y: 441 }, battlePosition: { x: 481, y: 463 },
    },
  ],
};

export const KIM_SON_THIEN_LO: ExplorationMap = {
  key: 'kim-son-thien-lo',
  terrain: 'kim-son-forge',
  atlasPosition: { x: 83, y: 75 },
  dungeonKey: KIM_SON_TRIAL_KEY,
  walkable: {
    spawn: { x: 592, y: 660 },
    areas: [
      [{ x: 276, y: 262 }, { x: 991, y: 270 }, { x: 1132, y: 447 }, { x: 983, y: 556 }, { x: 750, y: 608 }, { x: 424, y: 598 }, { x: 180, y: 469 }, { x: 185, y: 360 }],
      [{ x: 448, y: 577 }, { x: 718, y: 577 }, { x: 676, y: 792 }, { x: 506, y: 792 }],
    ],
    junctions: [{ x: 589, y: 592 }],
  },
  landmarks: [
    { key: 'foothill-market', kind: 'gate', to: PHUONG_THI_PATH, point: { x: 593, y: 781 }, approach: { x: 593, y: 730 } },
    {
      key: 'kim-trial', kind: 'story-map', action: 'trial', sprite: 'tich-thien-sat-thu',
      point: { x: 731, y: 359 }, approach: { x: 694, y: 404 }, battlePosition: { x: 520, y: 467 },
    },
  ],
};

export const HOMESTEAD: ExplorationMap = {
  key: 'dong-phu',
  terrain: 'homestead-courtyard',
  atlasPosition: { x: 36, y: 85 },
  walkable: {
    spawn: { x: 599, y: 676 },
    areas: [
      [{ x: 524, y: 377 }, { x: 680, y: 377 }, { x: 853, y: 446 }, { x: 783, y: 566 }, { x: 428, y: 566 }, { x: 328, y: 479 }, { x: 353, y: 445 }],
      [{ x: 514, y: 551 }, { x: 685, y: 551 }, { x: 668, y: 792 }, { x: 530, y: 792 }],
      [{ x: 553, y: 264 }, { x: 670, y: 264 }, { x: 696, y: 430 }, { x: 511, y: 435 }],
      [{ x: 749, y: 352 }, { x: 1029, y: 348 }, { x: 1074, y: 411 }, { x: 921, y: 437 }, { x: 746, y: 449 }, { x: 693, y: 420 }],
    ],
    junctions: [{ x: 598, y: 558 }, { x: 608, y: 405 }, { x: 760, y: 431 }],
  },
  landmarks: [
    { key: 'foothill-market', kind: 'gate', to: PHUONG_THI_PATH, point: { x: 600, y: 782 }, approach: { x: 602, y: 733 } },
    { key: 'homestead-fields', kind: 'homestead', tab: 'fields', point: { x: 314, y: 448 }, approach: { x: 369, y: 457 } },
    { key: 'homestead-garden', kind: 'homestead', tab: 'garden', point: { x: 882, y: 381 }, approach: { x: 842, y: 412 } },
    {
      key: 'homestead-caretaker', kind: 'service', sprite: 'homestead-caretaker', to: '/homestead',
      point: { x: 620, y: 289 }, approach: { x: 620, y: 336 },
    },
  ],
};

export const SECT_HALL: ExplorationMap = {
  key: 'sanh-tong-mon',
  terrain: 'sect-hall-courtyard',
  atlasPosition: { x: 46, y: 15 },
  walkable: {
    spawn: { x: 600, y: 665 },
    areas: [
      [{ x: 325, y: 335 }, { x: 879, y: 335 }, { x: 944, y: 497 }, { x: 806, y: 623 }, { x: 399, y: 623 }, { x: 275, y: 486 }],
      [{ x: 481, y: 587 }, { x: 719, y: 587 }, { x: 684, y: 790 }, { x: 521, y: 790 }],
      [{ x: 508, y: 262 }, { x: 704, y: 262 }, { x: 737, y: 374 }, { x: 467, y: 374 }],
    ],
    junctions: [{ x: 600, y: 604 }, { x: 603, y: 353 }],
  },
  landmarks: [
    { key: 'courtyard', kind: 'gate', to: HOA_THIEN_PATH, point: { x: 598, y: 778 }, approach: { x: 600, y: 732 } },
    { key: 'sect-board', kind: 'sect-hall', action: 'board', point: { x: 299, y: 391 }, approach: { x: 345, y: 422 } },
    {
      key: 'sect-daily', kind: 'sect-hall', action: 'daily', sprite: 'sect-steward',
      point: { x: 961, y: 423 }, approach: { x: 917, y: 451 },
    },
    {
      key: 'sect-keeper', kind: 'service', sprite: 'scribe', to: '/sect',
      point: { x: 609, y: 291 }, approach: { x: 610, y: 337 },
    },
    {
      key: 'sect-expedition', kind: 'service', sprite: 'ranger', to: '/dungeon-run',
      point: { x: 370, y: 612 }, approach: { x: 407, y: 579 },
    },
    {
      key: 'expedition-gate', kind: 'gate', to: EXPEDITION_CAMP_PATH,
      point: { x: 858, y: 590 }, approach: { x: 837, y: 550 },
    },
  ],
};

export const EXPEDITION_CAMP: ExplorationMap = {
  key: 'tram-vien-chinh',
  terrain: 'expedition-camp',
  atlasPosition: { x: 17, y: 18 },
  walkable: {
    spawn: { x: 600, y: 651 },
    areas: [
      [{ x: 306, y: 278 }, { x: 906, y: 278 }, { x: 977, y: 517 }, { x: 900, y: 595 }, { x: 298, y: 595 }, { x: 231, y: 510 }],
      [{ x: 527, y: 555 }, { x: 673, y: 555 }, { x: 673, y: 739 }, { x: 527, y: 739 }],
    ],
    junctions: [{ x: 600, y: 575 }],
  },
  landmarks: [
    {
      key: 'sect-hall-gate', kind: 'gate', to: SECT_HALL_PATH,
      point: { x: 600, y: 733 }, approach: { x: 600, y: 684 },
    },
    {
      key: 'expedition-party', kind: 'expedition', action: 'party', sprite: 'ranger',
      point: { x: 243, y: 426 }, approach: { x: 290, y: 446 },
    },
    {
      key: 'expedition-boss', kind: 'expedition', action: 'boss',
      point: { x: 1009, y: 416 }, approach: { x: 952, y: 437 },
    },
    {
      key: 'coop-arena-gate', kind: 'gate', to: COOP_ARENA_PATH,
      point: { x: 541, y: 230 }, approach: { x: 545, y: 280 },
    },
    {
      key: 'party-field-gate', kind: 'gate', to: PARTY_FIELD_PATH,
      point: { x: 824, y: 263 }, approach: { x: 818, y: 315 },
    },
  ],
};

export const COOP_ARENA: ExplorationMap = {
  key: 'san-hop-luc',
  terrain: 'coop-arena',
  atlasPosition: { x: 7, y: 33 },
  walkable: {
    spawn: { x: 600, y: 657 },
    areas: [
      [{ x: 335, y: 281 }, { x: 873, y: 281 }, { x: 980, y: 490 }, { x: 859, y: 609 }, { x: 340, y: 609 }, { x: 246, y: 480 }],
      [{ x: 522, y: 574 }, { x: 678, y: 574 }, { x: 688, y: 746 }, { x: 512, y: 746 }],
    ],
    junctions: [{ x: 600, y: 590 }],
  },
  landmarks: [
    {
      key: 'expedition-gate', kind: 'gate', to: EXPEDITION_CAMP_PATH,
      point: { x: 600, y: 749 }, approach: { x: 600, y: 702 },
    },
    {
      key: 'arena-boss', kind: 'coop-arena', sprite: 'crimson-earth-king',
      point: { x: 595, y: 351 }, approach: { x: 588, y: 410 }, battlePosition: { x: 565, y: 529 },
    },
  ],
};

export const PARTY_FIELD: ExplorationMap = {
  key: 'ai-song-tran',
  terrain: 'party-field',
  atlasPosition: { x: 28, y: 27 },
  walkable: {
    spawn: { x: 600, y: 652 },
    areas: [
      [{ x: 331, y: 290 }, { x: 869, y: 290 }, { x: 974, y: 495 }, { x: 826, y: 620 }, { x: 372, y: 620 }, { x: 232, y: 493 }],
      [{ x: 510, y: 589 }, { x: 690, y: 589 }, { x: 675, y: 745 }, { x: 529, y: 745 }],
    ],
    junctions: [{ x: 600, y: 604 }],
  },
  landmarks: [
    { key: 'expedition-gate', kind: 'gate', to: EXPEDITION_CAMP_PATH, point: { x: 600, y: 745 }, approach: { x: 600, y: 694 } },
    { key: 'field-desk', kind: 'party-field', station: 'desk', sprite: 'scribe', point: { x: 479, y: 569 }, approach: { x: 517, y: 589 } },
    { key: 'field-west', kind: 'party-field', station: 'west', point: { x: 281, y: 414 }, approach: { x: 326, y: 435 } },
    { key: 'field-east', kind: 'party-field', station: 'east', point: { x: 918, y: 409 }, approach: { x: 875, y: 435 } },
    { key: 'field-cache', kind: 'party-field', station: 'cache', point: { x: 600, y: 250 }, approach: { x: 600, y: 302 } },
  ],
};

export const EXPLORATION_MAPS = [
  HOA_THIEN, SON_COC, SON_COC_CAVE, HAU_SON, HAC_LAM, PHUONG_THI, MOC_HUYEN_LAM, KIM_SON_THIEN_LO, HOMESTEAD, SECT_HALL,
  EXPEDITION_CAMP, COOP_ARENA, PARTY_FIELD,
];

export function explorationMapByPath(path: string): ExplorationMap | undefined {
  return EXPLORATION_MAPS.find((map) => explorationPath(map.key) === path);
}

export function explorationPath(key: string): string {
  return key === HOA_THIEN.key ? HOA_THIEN_PATH : `/explore/${key}`;
}

interface ExplorationRoad {
  from: ExplorationMap;
  to: ExplorationMap;
  gate: ExplorationGate;
}

export const EXPLORATION_ROADS = EXPLORATION_MAPS.flatMap((from) =>
  from.landmarks.flatMap((gate): ExplorationRoad[] => {
    if (gate.kind !== 'gate') return [];
    const to = explorationMapByPath(gate.to);
    return to ? [{ from, to, gate }] : [];
  }),
);

export function explorationRoute(from: string, to: string): ExplorationRoad[] {
  if (from === to) return [];
  const visited = new Set([from]);
  const pending: { key: string; route: ExplorationRoad[] }[] = [{ key: from, route: [] }];
  for (const step of pending) {
    for (const road of EXPLORATION_ROADS) {
      if (road.from.key !== step.key || visited.has(road.to.key)) continue;
      const route = [...step.route, road];
      if (road.to.key === to) return route;
      visited.add(road.to.key);
      pending.push({ key: road.to.key, route });
    }
  }
  return [];
}
