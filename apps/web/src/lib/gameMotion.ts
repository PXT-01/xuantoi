import { watch, type Ref } from 'vue';

type MotionEngine = typeof import('gsap').gsap;
const motionQuery = '(prefers-reduced-motion: no-preference)';
const detailedMotionQuery = '(min-width: 768px) and (pointer: fine)';
let enginePromise: Promise<MotionEngine> | undefined;
let drawingEnginePromise: Promise<MotionEngine> | undefined;

function loadMotion(): Promise<MotionEngine> {
  enginePromise ??= import('gsap').then(({ gsap }) => gsap).catch((error: unknown) => {
    enginePromise = undefined;
    throw error;
  });
  return enginePromise;
}

function loadDrawingMotion(): Promise<MotionEngine> {
  drawingEnginePromise ??= Promise.all([loadMotion(), import('gsap/DrawSVGPlugin')])
    .then(([gsap, { DrawSVGPlugin }]) => {
      gsap.registerPlugin(DrawSVGPlugin);
      return gsap;
    }).catch((error: unknown) => {
      drawingEnginePromise = undefined;
      throw error;
    });
  return drawingEnginePromise;
}

function canAnimate(): boolean {
  return typeof window !== 'undefined' && !document.hidden &&
    document.documentElement.dataset.motion !== 'off' &&
    Boolean(window.matchMedia?.(motionQuery).matches);
}

export function useGameMotion(
  root: Ref<HTMLElement | null>,
  key: () => string | false,
  animate: (element: HTMLElement, gsap: MotionEngine, drawSvg: boolean) => void,
  options?: { drawSvgOnDesktop: boolean },
): void {
  watch([root, key], ([element, motion], _, onCleanup) => {
    if (!element || !motion || !canAnimate()) return;
    const drawSvg = options?.drawSvgOnDesktop === true && window.matchMedia(detailedMotionQuery).matches;
    let disposed = false;
    let media: ReturnType<MotionEngine['matchMedia']> | undefined;
    onCleanup(() => {
      disposed = true;
      media?.revert();
    });
    const motionEngine = drawSvg ? loadDrawingMotion() : loadMotion();
    void motionEngine.then((gsap) => {
      if (disposed || !canAnimate()) return;
      media = gsap.matchMedia();
      media.add(motionQuery, () => animate(element, gsap, drawSvg), element);
    }).catch(() => undefined);
  }, { immediate: true, flush: 'post' });
}

const entrances = new WeakMap<Element, () => void>();

export function cancelGameEntrance(element: Element): void {
  entrances.get(element)?.();
  entrances.delete(element);
}

export function enterGameSurface(element: Element, done: () => void): void {
  if (!element.isConnected || !canAnimate()) {
    done();
    return;
  }
  cancelGameEntrance(element);
  let tween: ReturnType<MotionEngine['fromTo']> | undefined;
  const cancel = () => { tween?.revert(); };
  const finish = () => {
    if (entrances.get(element) !== cancel) return;
    entrances.delete(element);
    done();
  };
  entrances.set(element, cancel);
  void loadMotion().then((gsap) => {
    if (entrances.get(element) !== cancel) return;
    if (!canAnimate()) {
      finish();
      return;
    }
    tween = gsap.fromTo(element, { opacity: 0.82, y: 7 }, {
      opacity: 1, y: 0, duration: 0.22, ease: 'power2.out',
      clearProps: 'transform,opacity', onComplete: finish,
    });
  }, finish);
}

export function revealGamePanel(element: HTMLElement, gsap: MotionEngine): void {
  gsap.fromTo(element, { opacity: 0.62, y: 12, scale: 0.985 }, {
    opacity: 1, y: 0, scale: 1, duration: 0.28,
    ease: 'power2.out', clearProps: 'transform,opacity',
  });
}

export function revealItemAura(element: HTMLElement, gsap: MotionEngine): void {
  gsap.fromTo(element, { opacity: 0.12, scale: 0.83 }, {
    opacity: 0.85, scale: 1.08, duration: 0.34,
    ease: 'sine.inOut', repeat: 1, yoyo: true, clearProps: 'transform,opacity',
  });
}

export function animateSigil(
  root: HTMLElement,
  gsap: MotionEngine,
  energy: 'idle' | 'charging' | 'success' | 'failure',
  drawSvg: boolean,
): void {
  const wheel = root.querySelector('[data-sigil-wheel]');
  const halo = root.querySelector('[data-sigil-halo]');
  if (!wheel || !halo) return;

  const charging = energy === 'charging' || energy === 'success';
  const wheelDuration = charging ? 1.14 : 1.45;
  const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
  timeline.addLabel('gather')
    .fromTo(wheel, { rotation: -22, scale: charging ? 0.68 : 0.9 }, {
      rotation: energy === 'success' ? 72 : 18,
      scale: 1,
      duration: drawSvg ? wheelDuration : 0.6,
      transformOrigin: '50% 50%',
    }, 'gather')
    .fromTo(halo, { scale: 0.68, opacity: 0.12 }, {
      scale: 1,
      opacity: energy === 'failure' ? 0.28 : 0.72,
      duration: 0.6,
    }, 'gather');

  if (energy === 'success') {
    timeline.addLabel('release', drawSvg ? 0.72 : 0.45)
      .to(halo, { scale: 1.8, opacity: 0, duration: drawSvg ? 0.75 : 0.45 }, 'release');
  }
  if (!drawSvg) return;

  const lines = root.querySelectorAll('[data-sigil-line]');
  const motes = Array.from(root.querySelectorAll('[data-sigil-mote]'));
  timeline
    .fromTo(lines, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.8, stagger: 0.07 }, 'gather')
    .fromTo(motes, { x: 0, y: 0, opacity: 0.14 }, {
      x: (index: number) => Math.cos(index * Math.PI / 3) * (charging ? 35 : 14),
      y: (index: number) => Math.sin(index * Math.PI / 3) * 22 - 10,
      opacity: 0.85,
      duration: 0.72,
      stagger: 0.075,
    }, 'gather+=0.15');
  if (energy === 'success') {
    timeline
      .to(wheel, { scale: 1.1, duration: 0.46, clearProps: 'transform' }, 'release')
      .to(motes, { y: '-=38', opacity: 0.15, duration: 0.58, stagger: 0.04 }, 'release');
  }
}
