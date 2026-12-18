import { describe, expect, it } from 'vitest';
import {
  animatesMotion,
  isEndlessMotion,
  isMotionProperty,
  mentionsReducedMotion,
  motionVerdict,
  type AnimationFacts,
} from '../src/content/motion';

/** Keyframes as `getKeyframes()` gives them in Chromium: the timing keys come with every frame. */
function frames(...properties: Record<string, string>[]): Keyframe[] {
  return properties.map((values, index) => ({
    offset: index / Math.max(1, properties.length - 1),
    easing: 'linear',
    composite: 'auto',
    computedOffset: index / Math.max(1, properties.length - 1),
    ...values,
  }));
}

const spin = frames({ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' });
const pulse = frames({ opacity: '0.4' }, { opacity: '1' });

function facts(changes: Partial<AnimationFacts> = {}): AnimationFacts {
  return { css: true, playState: 'running', iterations: Infinity, keyframes: spin, ...changes };
}

describe('motion properties (TASK-41)', () => {
  it('counts properties that move an element or change its size or shape', () => {
    for (const name of [
      'transform',
      'translate',
      'rotate',
      'scale',
      'cssOffset',
      'offsetDistance',
      'offsetPath',
      'top',
      'left',
      'insetInlineStart',
      'marginLeft',
      'width',
      'height',
      'inlineSize',
      'backgroundPositionX',
      'objectPosition',
    ]) {
      expect(isMotionProperty(name), name).toBe(true);
    }
  });

  it('does not count color, opacity, shadow, blur, the cursor or the keys of a keyframe', () => {
    for (const name of [
      'color',
      'backgroundColor',
      'opacity',
      'boxShadow',
      'filter',
      'caretColor',
      'offset',
      'computedOffset',
      'easing',
      'composite',
      'borderTopWidth',
      'transformOrigin',
    ]) {
      expect(isMotionProperty(name), name).toBe(false);
    }
  });

  it('finds motion in any keyframe, also next to properties that are not motion', () => {
    expect(animatesMotion(spin)).toBe(true);
    expect(animatesMotion(pulse)).toBe(false);
    expect(animatesMotion(frames({ opacity: '0' }, { opacity: '1', translate: '10px' }))).toBe(true);
    expect(animatesMotion(frames({ backgroundPositionX: '0%', backgroundPositionY: '0%' }))).toBe(true);
    expect(animatesMotion([])).toBe(false);
  });
});

describe('endless motion (TASK-41)', () => {
  it('is a running CSS animation without end that moves something', () => {
    expect(isEndlessMotion(facts())).toBe(true);
  });

  it('leaves out animations that end, pause, come from a script or do not move', () => {
    expect(isEndlessMotion(facts({ iterations: 3 }))).toBe(false);
    expect(isEndlessMotion(facts({ iterations: 1 }))).toBe(false);
    expect(isEndlessMotion(facts({ playState: 'paused' }))).toBe(false);
    expect(isEndlessMotion(facts({ playState: 'finished' }))).toBe(false);
    expect(isEndlessMotion(facts({ playState: 'idle' }))).toBe(false);
    expect(isEndlessMotion(facts({ css: false }))).toBe(false);
    expect(isEndlessMotion(facts({ keyframes: pulse }))).toBe(false);
  });
});

describe('the reduced motion rule (TASK-41)', () => {
  it('sees the media feature in any direction and in any condition', () => {
    expect(mentionsReducedMotion('(prefers-reduced-motion: reduce)')).toBe(true);
    expect(mentionsReducedMotion('(prefers-reduced-motion: no-preference)')).toBe(true);
    expect(mentionsReducedMotion('(prefers-reduced-motion)')).toBe(true);
    expect(mentionsReducedMotion('screen and (PREFERS-REDUCED-MOTION: REDUCE)')).toBe(true);
    expect(mentionsReducedMotion('not all and (prefers-reduced-motion: reduce)')).toBe(true);
  });

  it('does not take other media features for it', () => {
    expect(mentionsReducedMotion('')).toBe(false);
    expect(mentionsReducedMotion('print')).toBe(false);
    expect(mentionsReducedMotion('(prefers-reduced-transparency: reduce)')).toBe(false);
    expect(mentionsReducedMotion('(prefers-contrast: more)')).toBe(false);
  });

  it('says handled when a readable sheet mentions it, cannot tell when some sheets could not be read', () => {
    expect(motionVerdict(true, 0)).toBe('handled');
    expect(motionVerdict(true, 3)).toBe('handled');
    expect(motionVerdict(false, 1)).toBe('unknown');
    expect(motionVerdict(false, 0)).toBe('missing');
  });
});
