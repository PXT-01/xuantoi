import { nextRealm, realmByKey } from '@xuantoi/shared';

export function isBreakthroughReady(character: {
  realmKey: string;
  realmStage: number;
  exp: string;
  expNext: string;
} | null | undefined): boolean {
  if (!character) return false;
  const realm = realmByKey(character.realmKey);
  if (!realm || character.realmStage < realm.stages || !nextRealm(realm.key)) return false;

  try {
    const cost = BigInt(character.expNext);
    return cost > 0n && BigInt(character.exp) >= cost;
  } catch {
    return false;
  }
}
