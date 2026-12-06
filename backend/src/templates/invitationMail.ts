import type { Role } from '../models/User';
import type { Mail } from '../services/mail.service';
import { BRAND, C, escapeHtml, FONT, logoAttachment, renderMail } from './layout';

const ROLE_TEXT: Record<Role, string> = {
  user: 'votre compte dans l’application',
  relais: 'votre espace agent communautaire',
  admin: 'votre compte administrateur',
};

/** Où se connecter une fois le mot de passe choisi, selon le rôle. */
function whereToLogin(role: Role, phone: string | null | undefined, email: string): string {
  if (role === 'user') {
    return `Ensuite, connectez-vous dans l’application mobile ${BRAND} avec votre numéro de téléphone${phone ? ` (${phone})` : ''} et ce mot de passe.`;
  }
  return `Ensuite, connectez-vous sur le site d’administration avec votre e-mail (${email}) et ce mot de passe : un code de vérification vous sera envoyé par e-mail à chaque connexion.`;
}

/** Mail d'invitation : compte créé par un admin, lien pour choisir son mot de passe. */
export function invitationMail(input: {
  to: string;
  name: string;
  role: Role;
  phone?: string | null;
  link: string;
  hours: number;
  /** Nom de l'admin qui a créé le compte. */
  invitedBy?: string;
}): Mail {
  const { to, link, hours, role } = input;
  const href = escapeHtml(link);
  const space = ROLE_TEXT[role];
  const by = input.invitedBy ? ` par ${input.invitedBy}` : '';
  const next = whereToLogin(role, input.phone, to);

  const html = renderMail({
    title: 'Créez votre mot de passe',
    preheader: `Votre compte ${BRAND} est prêt : choisissez votre mot de passe (lien valable ${hours} heures).`,
    intro: `Bonjour ${escapeHtml(input.name)}, ${escapeHtml(space)} ${BRAND} vient d’être créé${escapeHtml(by)}. Cliquez sur le bouton pour choisir votre mot de passe.`,
    main: `<tr><td align="center" style="padding:24px 32px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td align="center" style="border-radius:10px;background:${C.pink}">
          <a href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px">Créer mon mot de passe</a>
        </td>
      </tr></table>
    </td></tr>
    <tr><td align="center" style="padding:8px 32px 16px;font-family:${FONT};font-size:14px;color:${C.muted}">
      Lien valable <strong style="color:${C.text}">${hours} heures</strong>, utilisable une seule fois.
    </td></tr>
    <tr><td style="padding:0 32px 16px;font-family:${FONT};font-size:14px;line-height:1.6;color:${C.text}">
      ${escapeHtml(next)}
    </td></tr>
    <tr><td style="padding:0 32px 20px;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted};word-break:break-all">
      Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br>
      <a href="${href}" style="color:${C.pink}">${href}</a>
    </td></tr>`,
    notice:
      '<strong>Ne transférez pas ce mail.</strong> Toute personne qui a ce lien peut choisir le mot de passe de votre compte tant qu’il est valable.',
    footnote:
      'Lien expiré ? Demandez-en un nouveau à l’équipe, ou utilisez « Mot de passe oublié ? » sur la page de connexion.<br>Vous ne vous attendiez pas à ce mail ? Ignorez-le.',
  });

  const text = [
    `Bonjour ${input.name},`,
    '',
    `${space.charAt(0).toUpperCase()}${space.slice(1)} ${BRAND} vient d’être créé${by}.`,
    `Ouvrez ce lien pour choisir votre mot de passe (valable ${hours} heures, une seule fois) :`,
    link,
    '',
    next,
    '',
    'Ne transférez pas ce mail.',
    'Lien expiré ? Demandez-en un nouveau à l’équipe, ou utilisez « Mot de passe oublié ? » sur la page de connexion.',
    '',
    `${BRAND} · E-mail automatique, merci de ne pas y répondre.`,
  ].join('\n');

  return {
    to,
    subject: `Créez votre mot de passe ${BRAND}`,
    text,
    html,
    attachments: [logoAttachment],
  };
}
