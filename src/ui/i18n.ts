import { t, type Language, type StringKey } from '../content/strings';

type AttrAction = (el: HTMLElement, value: string) => void;

const TEXT_ATTRS: ReadonlyArray<readonly [string, AttrAction]> = [
  ['data-i18n', (el, value) => (el.textContent = value)],
  ['data-i18n-html', (el, value) => (el.innerHTML = value)],
  ['data-i18n-aria', (el, value) => el.setAttribute('aria-label', value)],
  ['data-i18n-placeholder', (el, value) => el.setAttribute('placeholder', value)],
  ['data-i18n-title', (el, value) => el.setAttribute('title', value)],
  ['data-i18n-content', (el, value) => el.setAttribute('content', value)],
];

/** Applies dictionary entries to static DOM nodes marked with data-i18n* attributes. */
export function applyI18n(root: ParentNode, lang: Language): void {
  for (const [attr, apply] of TEXT_ATTRS) {
    root.querySelectorAll<HTMLElement>(`[${attr}]`).forEach((el) => {
      const key = el.getAttribute(attr);
      if (!key) return;
      apply(el, t(lang, key as StringKey));
    });
  }
}
