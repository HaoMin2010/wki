// Alle tekst op de pagina gaat via textContent (append met een string), nooit via innerHTML.
export function el(soort, kenm = {}, ...kinderen) {
  const e = document.createElement(soort);
  for (const [k, w] of Object.entries(kenm)) {
    if (w == null || w === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), w);
    else e.setAttribute(k, w === true ? '' : w);
  }
  e.append(...kinderen.flat().filter(k => k != null && k !== false));
  return e;
}
const SVG = 'http://www.w3.org/2000/svg';
export function sv(soort, kenm, ...k) { const e = document.createElementNS(SVG, soort); for (const a in kenm) e.setAttribute(a, kenm[a]); e.append(...k); return e; }
