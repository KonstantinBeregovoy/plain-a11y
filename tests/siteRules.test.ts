// @vitest-environment jsdom
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { AXE_REVIEW_RULE_IDS, buildSiteRules } from '../scripts/siteRules';
import { AAA_BLOCK_RULE_IDS } from '../src/content/axeOptions';
import { FOCUS_LOSS_RULE_ID } from '../src/content/focusWatch';
import { OWN_RULE_IDS } from '../src/content/ownRules';
import { dictionary } from '../src/dictionary/dictionary';
import { REVIEW_ONLY_RULES } from '../src/report/violations';

const { version, rules } = buildSiteRules('1.2.3');

function idsOf(group: string): string[] {
  return rules.filter((rule) => rule.group === group).map((rule) => rule.id).sort();
}

describe('the rules for the website (TASK-47)', () => {
  it('has every rule of the dictionary once, with its texts and its role, and the version', () => {
    expect(version).toBe('1.2.3');
    expect(rules).toHaveLength(110);
    expect(
      rules.map(({ id, title, whoIsAffected, howToFix, role }) => ({ id, title, whoIsAffected, howToFix, role })),
    ).toEqual(dictionary);
  });

  it('puts every rule in the part of the result where the extension shows it', () => {
    expect(idsOf('aaa')).toEqual([...AAA_BLOCK_RULE_IDS].sort());
    const ownReview = [...OWN_RULE_IDS, FOCUS_LOSS_RULE_ID].filter((id) => !AAA_BLOCK_RULE_IDS.includes(id));
    expect(ownReview).toHaveLength(14);
    expect(idsOf('review')).toEqual([...ownReview, ...REVIEW_ONLY_RULES, ...AXE_REVIEW_RULE_IDS].sort());
    expect(idsOf('issue')).toHaveLength(80);
  });

  it('marks our own checks, and only them', () => {
    const own = rules.filter((rule) => rule.own).map((rule) => rule.id);
    expect(own).toHaveLength(16);
    expect(own.every((id) => id.startsWith('plain-'))).toBe(true);
    expect(rules.filter((rule) => !rule.own && rule.id.startsWith('plain-'))).toEqual([]);
  });

  it('takes the criteria from the tags of the rule, and gives none where there is no tag', () => {
    const wcag = new Map(rules.map((rule) => [rule.id, rule.wcag]));
    expect(wcag.get('color-contrast')).toEqual(['1.4.3']);
    expect(wcag.get('link-name')).toEqual(['2.4.4', '4.1.2']);
    expect(wcag.get('plain-paste-blocked')).toEqual(['3.3.8']);
    expect(wcag.get('heading-order')).toEqual([]);
    expect(wcag.get(FOCUS_LOSS_RULE_ID)).toEqual([]);
    expect(rules.filter((rule) => rule.wcag.length === 0)).toHaveLength(29);
  });
});

describe('rules of axe that only ask for a review', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('never fail, also when the page has the problem', async () => {
    document.body.innerHTML = `
      <button aria-brailleroledescription="x">Save</button>
      <p id="twice">One</p><p id="twice">Two</p><button aria-describedby="twice">Send</button>
      <label for="field">One</label><label for="field">Two</label><input id="field">
      <iframe title="Same"></iframe><iframe title="Same"></iframe>
      <a href="/map"><img ismap src="map.png" alt="Map"></a>
      <table><tr><th>A</th><th>B</th></tr></table>
      <audio autoplay src="sound.mp3"></audio>
      <video src="film.mp4"></video>`;
    // jsdom does not load media, and axe skips a player that has no source or is muted.
    const audio = document.querySelector('audio');
    if (audio === null) throw new Error('no audio element');
    Object.defineProperty(audio, 'currentSrc', { value: 'https://example.com/sound.mp3' });
    Object.defineProperty(audio, 'duration', { value: 30 });
    const result = await axe.run(document, {
      preload: false,
      // The frames of jsdom have no axe inside, and the test needs only this page.
      iframes: false,
      runOnly: [...AXE_REVIEW_RULE_IDS],
    });
    expect(result.violations.map((rule) => rule.id)).toEqual([]);
    expect(result.incomplete.map((rule) => rule.id).sort()).toEqual([...AXE_REVIEW_RULE_IDS].sort());
  });
});
