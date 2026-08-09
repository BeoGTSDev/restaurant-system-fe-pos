// Source file: provides ThemeSwitcher code used by this application.
import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from './useTheme';

const options = [
  ['system', 'computer', 'System'],
  ['light', 'light_mode', 'Light'],
  ['dark', 'dark_mode', 'Dark']
];

export default function ThemeSwitcher() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  return <div className="theme-switcher" ref={root}>
    <button className="theme-switcher__button" type="button" aria-label={`Theme: ${theme}. Current appearance: ${resolvedTheme}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <span className="material-symbols-outlined" aria-hidden="true">{resolvedTheme === 'dark' ? 'dark_mode' : 'light_mode'}</span>
    </button>
    {open && <div className="theme-switcher__menu" role="menu" aria-label="Choose appearance">
      {options.map(([value, icon, label]) => <button key={value} type="button" role="menuitemradio" aria-checked={theme === value} onClick={() => { setTheme(value); setOpen(false); }}>
        <span className="material-symbols-outlined" aria-hidden="true">{icon}</span> {label}
      </button>)}
    </div>}
  </div>;
}
