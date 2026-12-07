import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { useAuth } from '../auth/AuthContext';
import { ThemeSwitcher } from './ThemeSwitcher';

type NavGroup = { section: string; links: { to: string; label: string; icon: string }[] };

const AGENT_NAV: NavGroup[] = [
  {
    section: 'Mon suivi',
    links: [
      { to: '/', label: 'Accueil', icon: '⌂' },
      { to: '/a-relancer', label: 'À relancer', icon: '☎' },
      { to: '/beneficiaires', label: 'Mes bénéficiaires', icon: '♀' },
      { to: '/beneficiaires/nouvelle', label: 'Inscrire une femme', icon: '+' },
      { to: '/alertes', label: 'Mes alertes', icon: '!' },
      { to: '/vocaux', label: 'Messages vocaux', icon: '🎤' },
    ],
  },
];

const NAV: NavGroup[] = [
  {
    section: 'Pilotage',
    links: [
      { to: '/', label: 'Tableau de bord', icon: '▦' },
      { to: '/indicateurs', label: 'Indicateurs et exports', icon: '▤' },
      { to: '/alertes', label: 'Alertes', icon: '!' },
      { to: '/messages', label: 'Messages', icon: '✉' },
      { to: '/vocaux', label: 'Messages vocaux', icon: '🎤' },
    ],
  },
  {
    section: 'Comptes',
    links: [
      { to: '/utilisateurs', label: 'Utilisatrices', icon: '♀' },
      { to: '/agents', label: 'Agents communautaires', icon: '⚑' },
      { to: '/zones', label: 'Zones', icon: '⌖' },
    ],
  },
  {
    section: 'Contenus de l’app',
    links: [
      { to: '/contenus/conseils', label: 'Conseils santé', icon: '✎' },
      { to: '/contenus/methodes-pf', label: 'Méthodes PF', icon: '◎' },
      { to: '/contenus/nutrition', label: 'Fiches nutrition', icon: '❀' },
      { to: '/assistant', label: 'Assistant santé', icon: '?' },
      { to: '/explications', label: 'Explications des écrans', icon: '🔊' },
      { to: '/contenus/vaccins', label: 'Calendrier vaccinal', icon: '✚' },
      { to: '/contenus/cpn-etapes', label: 'Étapes CPN', icon: '◷' },
    ],
  },
  {
    section: 'Supervision',
    links: [
      { to: '/journal', label: 'Journal d’activité', icon: '☰' },
      { to: '/systeme', label: 'État du système', icon: '♥' },
    ],
  },
];

export function Layout() {
  const { user, logout } = useAuth();
  const isAgent = user?.role === 'relais';
  const nav = isAgent ? AGENT_NAV : NAV;
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  // Referme le menu mobile à chaque navigation.
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
  }

  return (
    <div className="shell">
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="brand">
          <img src="/logo.png" alt="" width="40" height="40" />
          <div>
            <strong>Lahiyar Ouwa</strong>
            <span>{isAgent ? 'Espace agent' : 'Administration'}</span>
          </div>
        </div>
        <nav aria-label="Navigation principale">
          {nav.map((group) => (
            <div key={group.section} className="nav-group">
              <span className="nav-section">{group.section}</span>
              {group.links.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.to === '/'} className="nav-link">
                  <span className="nav-icon" aria-hidden="true">
                    {link.icon}
                  </span>
                  {link.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ThemeSwitcher />
          <Link to="/mon-compte" className="me" title="Mon compte">
            <span className="avatar" aria-hidden="true">
              {user?.name.charAt(0).toUpperCase()}
            </span>
            <div>
              <strong>{user?.name}</strong>
              <span>{user?.email ?? user?.phone}</span>
            </div>
          </Link>
          <button type="button" className="btn btn-ghost btn-block" onClick={logout}>
            Se déconnecter
          </button>
        </div>
      </aside>

      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main">
        <div className="topbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Ouvrir le menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            ☰
          </button>
          <strong>Lahiyar Ouwa · {isAgent ? 'Agent' : 'Admin'}</strong>
        </div>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
