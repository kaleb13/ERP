const isCut = (el: Element) => el.scrollWidth > el.clientWidth + 1;

/** Shows the full text of a table cell on hover when its text is cut short. */
export function installCellTitles(root: Document = document) {
  root.addEventListener('mouseover', (event) => {
    const cell = (event.target as Element | null)?.closest?.('td');
    if (!cell || (cell.title && !cell.dataset.autoTitle)) return;

    const cut = isCut(cell) || Array.from(cell.querySelectorAll('span, div, p')).some((el) => el.clientWidth > 0 && isCut(el));
    if (cut) {
      cell.title = cell.innerText.trim();
      cell.dataset.autoTitle = 'true';
    } else if (cell.dataset.autoTitle) {
      cell.removeAttribute('title');
      delete cell.dataset.autoTitle;
    }
  });
}
