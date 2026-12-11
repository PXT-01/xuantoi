type Screen = 'home' | 'cultivation' | 'workshop' | 'expedition' | 'journal' | 'sect' | 'palace';

const SCREENS: ReadonlyArray<readonly [Screen, RegExp]> = [
  ['home', /^\/(home|dashboard)$/],
  ['cultivation', /^\/(character|profile|cultivation|cultivation-method|cultivation-method-v2|body-cultivation|breakthrough|spiritual-root|skill-book|talents)(\/|$)/],
  ['workshop', /^\/(inventory|inventory-auto-sort|equipment|loadouts|alchemy|artifact-v2|homestead|shop|shop-packs|market|market-v2|auction|monetization-shop)(\/|$)/],
  ['expedition', /^\/(combat|encounter|dungeon|dungeon-run|dungeons|story-dungeons|arena|boss|tribulation|secret-realm|roguelike|pvp|party|world|tower|territory|sect-war)(\/|$)/],
  ['journal', /^\/(quests|missions|story|story-v2|onboarding-quest|events|codex|npcs|mail|achievements|titles|reputation|returner)(\/|$)/],
  ['sect', /^\/(sect|social|mentor|leaderboard|seasons)(\/|$)/],
];

export function gameScreen(path: string): Screen {
  return SCREENS.find(([, pattern]) => pattern.test(path))?.[0] ?? 'palace';
}
