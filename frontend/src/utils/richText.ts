const ALLOWED = new Set([
  'P', 'BR', 'DIV', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'CODE', 'PRE', 'BLOCKQUOTE',
  'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'A', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD'
]);
const DROPPED = 'script, style, iframe, object, embed, form, template, svg, math';

/** Keeps the styling people typed (bold, lists, tables, links) and removes everything that could run or load. */
export function safeRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(DROPPED).forEach((el) => el.remove());
  Array.from(doc.body.querySelectorAll('*')).forEach((el) => {
    if (!ALLOWED.has(el.tagName)) {
      el.replaceWith(...Array.from(el.childNodes));
      return;
    }
    const href = el.tagName === 'A' ? el.getAttribute('href') || '' : '';
    Array.from(el.attributes).forEach((a) => el.removeAttribute(a.name));
    if (/^(https?:|mailto:)/i.test(href)) {
      el.setAttribute('href', href);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  });
  return doc.body.innerHTML;
}

/** True when there is only empty markup, such as `<p><br></p>`. */
export function isRichTextEmpty(html: string | null | undefined): boolean {
  return !(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim();
}
