import axe from 'axe-core';
import { AAA_BLOCK_RULE_IDS } from '../src/content/axeOptions';
import { FOCUS_LOSS_RULE_ID } from '../src/content/focusWatch';
import { OWN_RULE_IDS, OWN_RULES_SPEC } from '../src/content/ownRules';
import { dictionary, type DictionaryEntry } from '../src/dictionary/dictionary';
import { REVIEW_ONLY_RULES, wcagCriteria } from '../src/report/violations';

/** The part of the result where the findings of a rule are shown. */
export type RuleGroup = 'issue' | 'review' | 'aaa';

/** One rule on the page `/rules` of the website. */
export interface SiteRule extends DictionaryEntry {
  /** WCAG success criteria, for example `1.4.3`. Empty: the rule is not tied to one. */
  wcag: string[];
  group: RuleGroup;
  /** Our own check, not a rule of axe-core. */
  own: boolean;
}

/** The content of `data/rules.json` in the website repository. */
export interface SiteRules {
  /** The version of the extension the rules come from. */
  version: string;
  rules: SiteRule[];
}

/**
 * Rules of axe that never fail: axe marks everything they find as “needs review”, so it always goes
 * to “Needs manual review”. Axe has no public field for it, so the list is kept here. Source: the
 * column “Issue Type” of `doc/rule-descriptions.md` in axe-core 4.14.1, and for `frame-tested` its
 * option `isViolation: false`. Check it again when axe-core is updated.
 */
export const AXE_REVIEW_RULE_IDS: readonly string[] = [
  'aria-braille-equivalent',
  'bypass',
  'duplicate-id-aria',
  'form-field-multiple-labels',
  'frame-tested',
  'frame-title-unique',
  'no-autoplay-audio',
  'server-side-image-map',
  'th-has-data-cells',
  'video-caption',
];

function isOwn(id: string): boolean {
  return OWN_RULE_IDS.includes(id) || id === FOCUS_LOSS_RULE_ID;
}

/**
 * Where the findings of a rule go. A rule in the group `issue` can also give items to review when
 * axe cannot tell; the page says so once.
 */
function groupOf(id: string): RuleGroup {
  if (AAA_BLOCK_RULE_IDS.includes(id)) return 'aaa';
  if (isOwn(id) || REVIEW_ONLY_RULES.includes(id) || AXE_REVIEW_RULE_IDS.includes(id)) return 'review';
  return 'issue';
}

/** Every rule of the dictionary, with what the code knows about it, in the order of the dictionary. */
export function buildSiteRules(version: string): SiteRules {
  axe.configure(OWN_RULES_SPEC);
  const tags = new Map(axe.getRules().map((rule) => [rule.ruleId, rule.tags]));
  return {
    version,
    rules: dictionary.map(({ id, title, whoIsAffected, howToFix, role }) => {
      const ruleTags = tags.get(id);
      // Lost focus is watched by the content script and is not an axe rule, so it has no tags.
      if (ruleTags === undefined && id !== FOCUS_LOSS_RULE_ID) {
        throw new Error(`The rule ${id} is in the dictionary but not in axe`);
      }
      return {
        id,
        title,
        whoIsAffected,
        howToFix,
        role,
        wcag: wcagCriteria(ruleTags ?? []),
        group: groupOf(id),
        own: isOwn(id),
      };
    }),
  };
}
