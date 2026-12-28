'use client';
import { useState } from 'react';

// Fjord's eight built-in themes, with the colours from the app (src/themes.rs
// there, light versions). Picking one puts it on this whole page.
const LOOKS = [
  ['fjord', 'Fjord'], ['newsprint', 'Newsprint'], ['boathouse', 'Boathouse'], ['moss', 'Moss'],
  ['terminal', 'Terminal'], ['oilskin', 'Oilskin'], ['polar', 'Polar night'], ['plain', 'Plain and sharp'],
] as const;

export function Looks() {
  const [on, setOn] = useState<string>('fjord');
  const wear = (look: string) => {
    setOn(look);
    document.getElementById('fjord')!.dataset.look = look;
  };
  return (
    <div className="fj-looks" role="group" aria-label="Try a theme on this page">
      {LOOKS.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={on === id} onClick={() => wear(id)}>
          <span className="fj-swatch" data-look={id} aria-hidden><i /><span>Aa</span></span>
          {name}
        </button>
      ))}
    </div>
  );
}
