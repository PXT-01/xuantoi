import { apiClient } from './client';
import type { DungeonDef, MonsterDef, StoryCombatTrialView } from '@xuantoi/shared';

export type EncounterStatus = 'ACTIVE' | 'WON' | 'LOST' | 'ABANDONED';

export interface EncounterLogLine {
  side: 'player' | 'monster' | 'system';
  text: string;
  ts: number;
}

export type StoryTrialChoice =
  | { skillKey?: string }
  | { guard: true }
  | { itemKey: string };

export interface EncounterView {
  id: string;
  dungeon: DungeonDef;
  status: EncounterStatus;
  monster: MonsterDef | null;
  monsterHp: number;
  monsterIndex: number;
  revision?: number;
  log: EncounterLogLine[];
  reward: { exp: string; linhThach: string; loot?: { itemKey: string; itemName: string; qty: number }[] } | null;
  trial?: StoryCombatTrialView;
}

interface Envelope<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

function unwrap<T>(env: Envelope<T>): T {
  if (!env.ok || !env.data) {
    const err = env.error ?? { code: 'UNKNOWN', message: 'UNKNOWN' };
    throw Object.assign(new Error(err.message), { code: err.code });
  }
  return env.data;
}

export async function listDungeons(): Promise<DungeonDef[]> {
  const { data } = await apiClient.get<Envelope<{ dungeons: DungeonDef[] }>>(
    '/combat/dungeons',
  );
  return unwrap(data).dungeons;
}

export async function getActiveEncounter(): Promise<EncounterView | null> {
  const { data } = await apiClient.get<Envelope<{ encounter: EncounterView | null }>>(
    '/combat/encounter/active',
  );
  return unwrap(data).encounter;
}

export async function startEncounter(dungeonKey: string): Promise<EncounterView> {
  const { data } = await apiClient.post<Envelope<{ encounter: EncounterView }>>(
    '/combat/encounter/start',
    { dungeonKey },
  );
  return unwrap(data).encounter;
}

export async function getLatestEncounter(dungeonKey: string): Promise<EncounterView | null> {
  const { data } = await apiClient.get<Envelope<{ encounter: EncounterView | null }>>(
    `/combat/encounter/latest/${encodeURIComponent(dungeonKey)}`,
  );
  return unwrap(data).encounter;
}

export async function performAction(
  encounterId: string,
  action?: string | (StoryTrialChoice & { expectedTurn: number }) | { skillKey?: string; expectedRevision?: number },
): Promise<EncounterView> {
  const body = typeof action === 'object' ? action : { skillKey: action };
  const { data } = await apiClient.post<Envelope<{ encounter: EncounterView }>>(
    `/combat/encounter/${encodeURIComponent(encounterId)}/action`,
    body,
  );
  return unwrap(data).encounter;
}

export async function abandonEncounter(encounterId: string): Promise<EncounterView> {
  const { data } = await apiClient.post<Envelope<{ encounter: EncounterView }>>(
    `/combat/encounter/${encounterId}/abandon`,
    {},
  );
  return unwrap(data).encounter;
}
