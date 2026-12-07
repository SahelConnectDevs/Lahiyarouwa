import { useState } from 'react';

import { applyTheme, readTheme, type ThemeChoice } from '../theme';

const OPTIONS: { value: ThemeChoice; icon: string; label: string }[] = [
  { value: 'light', icon: '☀', label: 'Clair' },
  { value: 'dark', icon: '☾', label: 'Sombre' },
  { value: 'system', icon: '◐', label: 'Système' },
];

/** Choix du thème : clair, sombre ou celui de l'ordinateur. */
export function ThemeSwitcher() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);
  return (
    <div className="theme-switcher" role="group" aria-label="Thème">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`theme-option${choice === o.value ? ' active' : ''}`}
          aria-pressed={choice === o.value}
          title={o.label}
          onClick={() => {
            applyTheme(o.value);
            setChoice(o.value);
          }}
        >
          <span aria-hidden="true">{o.icon}</span> {o.label}
        </button>
      ))}
    </div>
  );
}
