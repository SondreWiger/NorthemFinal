'use client';
import { useRef, useState } from 'react';

// Highlighting and citing, on a real little text about fjords. The source is
// this very page.
const TEXT = [
  'A fjord is a valley that a glacier dug and the sea moved into.',
  'The ice was heaviest far inland, so that is where it dug deepest.',
  'Near the coast it thinned out and started to float, and left a shallow sill at the mouth.',
  'That is why many fjords are deeper than the sea outside them.',
  'Sognefjorden, the longest in Norway, runs about 205 kilometres inland and is around 1,300 metres deep.',
];
const STARTS = TEXT.map((_, i) => TEXT.slice(0, i).reduce((n, s) => n + s.length + 1, 0));
const ALL = TEXT.join(' ');
type Span = [number, number];

const CITE = {
  APA: <>Northem Development. (2026). <i>Why fjords are so deep</i>. Fjord. https://fjord.northem.group</>,
  MLA: <>Northem Development. “Why Fjords Are So Deep.” <i>Fjord</i>, 2026, fjord.northem.group.</>,
  IEEE: <>Northem Development, “Why fjords are so deep,” <i>Fjord</i>, 2026. [Online]. Available: https://fjord.northem.group</>,
  BibTeX: <>{'@misc{northem2026fjords,\n  author = {{Northem Development}},\n  title = {Why fjords are so deep},\n  year = {2026},\n  url = {https://fjord.northem.group}\n}'}</>,
};
type Style = keyof typeof CITE;

export function Study() {
  const text = useRef<HTMLParagraphElement>(null);
  const dragged = useRef(false);
  const [marks, setMarks] = useState<Span[]>([[STARTS[3]!, STARTS[3]! + TEXT[3]!.length]]);
  const [style, setStyle] = useState<Style>('APA');

  const add = ([a, b]: Span) => setMarks((l) => {
    // Overlapping marks grow into one.
    const near = l.filter(([x, y]) => x <= b && y >= a);
    return [...l.filter((m) => !near.includes(m)), [Math.min(a, ...near.map((m) => m[0])), Math.max(b, ...near.map((m) => m[1]))] as Span].sort((p, q) => p[0] - q[0]);
  });
  const offset = (node: Node, at: number) => { const r = document.createRange(); r.selectNodeContents(text.current!); r.setEnd(node, at); return r.toString().length; };
  /** Marks what is selected. False when nothing is. */
  const marked = () => {
    const s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return false;
    const r = s.getRangeAt(0);
    if (!text.current!.contains(r.startContainer) || !text.current!.contains(r.endContainer)) return false;
    let a = offset(r.startContainer, r.startOffset), b = offset(r.endContainer, r.endOffset);
    while (a < b && ALL[a] === ' ') a++;
    while (b > a && ALL[b - 1] === ' ') b--;
    if (b - a > 1) add([a, b]);
    s.removeAllRanges();
    return true;
  };
  const sentence = (i: number) => {
    const a = STARTS[i]!, b = a + TEXT[i]!.length, on = marks.some(([x, y]) => x < b && y > a);
    if (on) setMarks((l) => l.filter(([x, y]) => x >= b || y <= a)); else add([a, b]);
  };

  return (
    <div className="fj-study">
      <article className="fj-read">
        <h3>Why fjords are so deep</h3>
        <p ref={text} onMouseDown={() => { dragged.current = false; }} onMouseUp={() => { dragged.current = marked(); }}>
          {TEXT.map((s, i) => {
            const a = STARTS[i]!, b = a + s.length;
            const cuts = [...new Set([a, b, ...marks.flat().filter((x) => x > a && x < b)])].sort((x, y) => x - y);
            return (
              <span key={i}>
                <span role="button" tabIndex={0} aria-pressed={marks.some(([x, y]) => x < b && y > a)} className="fj-line"
                  onClick={() => { if (!dragged.current) sentence(i); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sentence(i); } }}>
                  {cuts.slice(0, -1).map((c, k) => {
                    const t = ALL.slice(c, cuts[k + 1]);
                    return marks.some(([x, y]) => x <= c && y >= cuts[k + 1]!) ? <mark key={c}>{t}</mark> : <span key={c}>{t}</span>;
                  })}
                </span>{i < TEXT.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </p>
        <button type="button" className="fj-small" onClick={() => { marked(); }} onPointerDown={(e) => e.preventDefault()}>Highlight selected words</button>
      </article>
      <div className="fj-notebook">
        <h3>Your note</h3>
        <div aria-live="polite">
          {marks.length ? <ul>{marks.map(([a, b]) => <li key={a}>{ALL.slice(a, b)}</li>)}</ul> : <p className="fj-empty">Nothing marked yet.</p>}
        </div>
        <div className="fj-source">
          <div role="group" aria-label="Citation style">{(Object.keys(CITE) as Style[]).map((k) => <button key={k} type="button" aria-pressed={style === k} onClick={() => setStyle(k)}>{k}</button>)}</div>
          <p data-code={style === 'BibTeX' || undefined}>{CITE[style]}</p>
        </div>
      </div>
    </div>
  );
}
