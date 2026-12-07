import { useState } from 'react';

import { Icon, type IconName } from './Icon';
import { applyTheme, readTheme, type ThemeChoice } from '../theme';

const OPTIONS: { value: ThemeChoice; icon: IconName; label: string }[] = [
  { value: 'light', icon: 'sun', label: 'Clair' },
  { value: 'dark', icon: 'moon', label: 'Sombre' },
  { value: 'system', icon: 'monitor', label: 'Système' },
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
          <Icon name={o.icon} size={14} /> {o.label}
        </button>
      ))}
    </div>
  );
}
