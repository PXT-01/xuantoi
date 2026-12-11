import Phaser from 'phaser';
import { WORLD_HEIGHT, WORLD_WIDTH, type Point, type WalkableMap } from './explorationMovement';
import { actorArt, WORLD_ART_ROOT, type Facing, type WorldEffect, type WorldViewport } from './worldArt';

export interface WorldSceneOptions {
  area: string;
  background?: string;
  walkable: WalkableMap;
  sprites: Record<string, { art: string; height: number }>;
  reducedMotion: boolean;
}

interface WorldActor {
  id: string;
  point: Point;
  sprite: string;
  roam?: boolean;
}

export interface WorldSnapshot {
  viewport: WorldViewport;
  player?: Point;
  actors: readonly WorldActor[];
  facing: Facing;
  moving: boolean;
  running: boolean;
  battle: { sequence: number; playerAttacked: boolean; monsterReplied: boolean; effect: WorldEffect };
  target?: Point;
}

const facings = ['down', 'right', 'up'] as const;
const effectColor: Record<WorldEffect, number> = {
  blade: 0xf8e8b0, fire: 0xff844f, water: 0x7eddff, wood: 0x88edb0,
  earth: 0xe5af7c, lightning: 0xc1baff, heal: 0x9bffdb,
};

export function createWorldGame(
  parent: HTMLElement, options: WorldSceneOptions, snapshot: () => WorldSnapshot, ready: (painted: boolean) => void,
): Phaser.Game {
  class WorldScene extends Phaser.Scene {
    private player!: Phaser.GameObjects.Image;
    private shadow!: Phaser.GameObjects.Ellipse;
    private impacts!: Phaser.GameObjects.Particles.ParticleEmitter;
    private readonly npcs = new Map<string, Phaser.GameObjects.Image>();
    private lastBattle = 0;
    private attackUntil = 0;
    private previousViewport: WorldViewport | undefined;
    private lastAmbientFrame = -1;
    private castVisible = false;
    private ambient!: Phaser.GameObjects.Graphics;
    private cast!: Phaser.GameObjects.Graphics;

    preload(): void {
      if (options.background) this.load.image('terrain', options.background);
      for (const facing of facings) this.load.image('player-' + facing, WORLD_ART_ROOT + 'player-' + facing + '.png');
      for (const [key, entry] of Object.entries(options.sprites)) this.load.image(key, entry.art);
      this.load.image('ally', actorArt('player-down'));
    }

    create(): void {
      const painted = this.textures.exists('terrain');
      if (painted) {
        this.add.image(0, 0, 'terrain').setOrigin(0).setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT);
      } else {
        const ground = this.add.graphics().fillStyle(0x192b30).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        ground.fillStyle(0x34514d).lineStyle(2, 0x6c8874);
        for (const path of options.walkable.areas) {
          const vertices = path.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
          ground.fillPoints(vertices, true).strokePoints(vertices, true);
        }
      }
      this.ambient = this.add.graphics().setDepth(2);
      this.cast = this.add.graphics().setDepth(WORLD_HEIGHT + 3);
      const spark = this.make.graphics({}, false);
      spark.fillStyle(0xfff4ce).fillRect(0, 0, 4, 4).generateTexture('world-spark', 4, 4);
      spark.destroy();
      this.impacts = this.add.particles(0, 0, 'world-spark', {
        emitting: false,
        angle: { min: 200, max: 340 },
        speed: { min: 40, max: 170 },
        gravityY: 140,
        lifespan: { min: 190, max: 430 },
        scale: { start: 1.5, end: 0 },
        tint: [0xffeaa8, 0xa7ffdb, 0xffffff],
      }).setDepth(WORLD_HEIGHT + 4);
      this.shadow = this.add.ellipse(0, 0, 29, 9, 0x07141b, 0.6);
      this.player = this.add.image(0, 0, 'player-down').setOrigin(0.5, 1);
      this.update(0);
      if (options.reducedMotion) ready(painted);
      else {
        const camera = this.cameras.main;
        camera.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => ready(painted));
        camera.fadeIn(220, 12, 24, 28);
      }
    }

    update(time: number): void {
      const state = snapshot();
      if (this.previousViewport !== state.viewport) {
        this.previousViewport = state.viewport;
        const { width, height, zoom, left, top } = state.viewport;
        if (this.scale.width !== width || this.scale.height !== height) this.scale.resize(width, height);
        this.cameras.main.setZoom(zoom).centerOn(left + width / zoom / 2, top + height / zoom / 2);
      }

      const visible = new Set<string>();
      for (const actor of state.actors) {
        visible.add(actor.id);
        let image = this.npcs.get(actor.id);
        if (!image) {
          image = this.add.image(actor.point.x, actor.point.y, actor.sprite).setOrigin(0.5, 1);
          this.npcs.set(actor.id, image);
        }
        if (image.texture.key !== actor.sprite) image.setTexture(actor.sprite);
        const height = options.sprites[actor.sprite]?.height ?? 59;
        if (image.displayHeight !== height) image.setDisplaySize(image.width / image.height * height, height);
        const wander = actor.roam && !options.reducedMotion ? Math.sin(time / 790) * 11 : 0;
        image.setPosition(actor.point.x + wander, actor.point.y)
          .setFlipX(wander < -2).setDepth(actor.point.y + 10).setVisible(true);
      }
      for (const [id, image] of this.npcs) if (!visible.has(id)) image.setVisible(false);

      this.player.setVisible(Boolean(state.player));
      this.shadow.setVisible(Boolean(state.player));
      if (this.castVisible) {
        this.cast.clear();
        this.castVisible = false;
      }
      if (state.player) {
        const { x, y } = state.player;
        if (state.battle.sequence !== this.lastBattle) {
          this.lastBattle = state.battle.sequence;
          this.attackUntil = 0;
          if (!options.reducedMotion) {
            if (state.battle.playerAttacked) {
              this.attackUntil = time + 290;
              const hit = state.battle.effect === 'heal' ? state.player : state.target;
              if (hit) this.impacts.explode(16, hit.x, hit.y - 22);
            }
            if (state.battle.monsterReplied) this.impacts.explode(8, x, y - 22);
          }
        }
        const action = 1 - (this.attackUntil - time) / 290;
        const effect = state.battle.effect;
        const impact = effect === 'heal' ? state.player : state.target;
        const casting = action >= 0 && action < 1 && impact;
        if (casting) {
          this.castVisible = true;
          this.drawCast(effect, state.player, impact, action);
        }
        const lunge = casting && effect === 'blade' ? Math.sin(action * Math.PI) * 15 : 0;
        const face = state.facing === 'left' ? 'right' : state.facing;
        const step = !options.reducedMotion && state.moving ? Math.floor(time / (state.running ? 65 : 110)) % 2 : 0;
        const breath = !options.reducedMotion && !state.moving ? Math.round((1 + Math.sin(time / 370)) / 2) : 0;
        const dx = (state.target?.x ?? x) - x;
        const frame = 'player-' + face;
        if (this.player.texture.key !== frame) this.player.setTexture(frame);
        this.player.setDisplaySize(this.player.width / this.player.height * (65 + step * 3 + breath), 65 + step * 3 + breath)
          .setFlipX(state.facing === 'left')
          .setPosition(x + Math.sign(dx) * lunge, y - step * 2)
          .setDepth(y + 11);
        this.shadow.setPosition(x, y).setDepth(y + 9);
      }
      const ambientFrame = Math.floor(time / 33);
      if (!options.reducedMotion && this.lastAmbientFrame !== ambientFrame) {
        this.lastAmbientFrame = ambientFrame;
        this.ambient.clear();
        for (let i = 0; i < 18; i += 1) {
          const phase = time * 0.00042 + i * 1.71;
          this.ambient.fillStyle(i % 3 === 0 ? 0xffe3a1 : 0xa3e9ce, (1 + Math.sin(phase)) * 0.17);
          this.ambient.fillRect((i * 197 + Math.cos(phase) * 17 + 43) % WORLD_WIDTH,
            (i * 151 + Math.sin(phase) * 23 + 80) % WORLD_HEIGHT, i % 3 === 0 ? 4 : 2, 2);
        }
        if (options.area === 'son-coc') {
          for (let i = 0; i < 7; i += 1) {
            const flow = ((time * 0.037 + 31 * i) % 157) / 157;
            this.ambient.fillStyle(0xc4ffed, Math.sin(flow * Math.PI) * 0.27);
            this.ambient.fillRect(1034 + i * 8 - flow * 22, 28 + flow * 157, 1.5, 7);
          }
        }
      }
    }

    private drawCast(effect: WorldEffect, start: Point, hit: Point, progress: number): void {
      const color = effectColor[effect];
      const alpha = (1 - progress) * 0.85;
      this.cast.lineStyle(3, color, alpha);
      if (effect === 'blade') {
        const x = Phaser.Math.Linear(start.x, hit.x, progress);
        const y = Phaser.Math.Linear(start.y, hit.y, progress) - 22;
        this.cast.beginPath().arc(x, y, 19 + progress * 15, -2.5, 0.72).strokePath();
      } else if (effect === 'lightning') {
        this.cast.strokePoints([
          new Phaser.Math.Vector2(hit.x + 29, hit.y - 116),
          new Phaser.Math.Vector2(hit.x - 14, hit.y - 70),
          new Phaser.Math.Vector2(hit.x + 9, hit.y - 65),
          new Phaser.Math.Vector2(hit.x, hit.y - 23),
        ]);
      } else {
        const radius = 13 + progress * 29;
        this.cast.strokeEllipse(hit.x, hit.y - 7, radius * 2, radius * 0.82);
        this.cast.fillStyle(color, alpha);
        for (let i = 0; i < 5; i += 1) {
          const angle = i * Phaser.Math.TAU / 5 + progress;
          const x = hit.x + Math.cos(angle) * radius;
          const y = hit.y - 7 + Math.sin(angle) * radius * 0.41;
          this.cast.fillRect(x - 2, y - progress * (effect === 'earth' ? 8 : 30), 4, 5);
        }
      }
    }
  }

  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: snapshot().viewport.width,
    height: snapshot().viewport.height,
    scale: { mode: Phaser.Scale.NONE },
    backgroundColor: '#142327',
    pixelArt: true,
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scene: WorldScene,
    banner: false,
    audio: { noAudio: true },
  });
}
