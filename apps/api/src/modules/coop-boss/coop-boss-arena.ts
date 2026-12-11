import {
  COOP_ARENA_SECONDS_PER_TURN,
  rollDamage,
  type CoopArenaFighter,
  type CoopArenaState,
} from '@xuantoi/shared';

const MAX_TURNS = 40;
// The party fights the arena manifestation on a raid HP scale.
const RAID_HP_SCALE = 1000;
const medianRoll = () => 0.5;

export const emptyArena: CoopArenaState = {
  revision: 0, turns: 0, bossHp: 0, bossMaxHp: 0, fighters: [],
  actorUserId: null, heavy: false, last: null,
};

function bossDefense(fighters: CoopArenaFighter[]): number {
  const attack = fighters.reduce((sum, fighter) => sum + fighter.attack, 0) / fighters.length;
  return Math.floor(attack / 4);
}

export function startArena(fighters: CoopArenaFighter[], revision: number): CoopArenaState {
  const defense = bossDefense(fighters);
  const damage = fighters.reduce((sum, fighter) => sum + rollDamage(fighter.attack, defense, 1, medianRoll), 0);
  const hp = Math.max(6, Math.round(damage * RAID_HP_SCALE * 7 / fighters.length));
  return { ...emptyArena, revision: revision + 1, fighters, bossHp: hp, bossMaxHp: hp, actorUserId: fighters[0].userId };
}

export function playArenaTurn(state: CoopArenaState, action: 'STRIKE' | 'GUARD') {
  const index = state.fighters.findIndex((fighter) => fighter.userId === state.actorUserId);
  const fighter = state.fighters[index];
  const guard = action === 'GUARD';
  const damage = guard ? 0 : Math.min(
    state.bossHp,
    Math.floor(state.bossMaxHp / 6),
    rollDamage(fighter.attack, bossDefense(state.fighters), 1, medianRoll) * RAID_HP_SCALE,
  );
  const bossHp = state.bossHp - damage;
  const turns = state.turns + 1;
  const counter = rollDamage(fighter.maxHp * (state.heavy ? 0.52 : 0.16), fighter.defense, guard ? 0.25 : 1, medianRoll);
  const retaliation = bossHp === 0 ? 0 : Math.min(fighter.hp, counter);
  const fighters = state.fighters.map((member, slot) => slot === index ? { ...member, hp: member.hp - retaliation } : member);
  const rotation = [...fighters.slice(index + 1), ...fighters.slice(0, index + 1)];
  const next = rotation.find((member) => member.hp > 0);
  const result: 'CLEARED' | 'FAILED' | null = bossHp === 0 ? 'CLEARED' : (!next || turns >= MAX_TURNS) ? 'FAILED' : null;
  const stateAfter: CoopArenaState = {
    ...state, revision: state.revision + 1, turns, bossHp, fighters,
    actorUserId: result ? null : next?.userId ?? null,
    heavy: !result && (turns + 1) % 3 === 0,
    last: { userId: fighter.userId, action, damage, retaliation },
  };
  return { state: stateAfter, result, damage, support: guard && state.heavy ? 24 : 0, seconds: turns * COOP_ARENA_SECONDS_PER_TURN };
}
