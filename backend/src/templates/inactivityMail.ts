import type { Mail } from '../services/mail.service';
import { BRAND, C, escapeHtml, FONT, formatNiger, logoAttachment, renderMail } from './layout';

/** Mail « compte inactif » : le compte sera supprimé à `deleteAfter` sans nouvelle connexion. */
export function inactivityMail(input: { to: string; name: string; years: number; deleteAfter: Date }): Mail {
  const { to, years } = input;
  const when = formatNiger(input.deleteAfter);

  const html = renderMail({
    title: 'Votre compte va être supprimé',
    preheader: `Aucune connexion depuis ${years} ans : reconnectez-vous pour garder votre compte.`,
    intro: `Bonjour ${escapeHtml(input.name)}, vous ne vous êtes pas connectée à l'application ${BRAND} depuis plus de ${years} ans.`,
    main: `<tr><td style="padding:24px 32px;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.text};text-align:center">
      Comme le prévoit notre politique de confidentialité, votre compte et toutes ses données seront
      <strong>supprimés après le ${escapeHtml(when)}</strong>.<br><br>
      Pour les garder, il suffit de vous connecter une fois à l'application avant cette date.
    </td></tr>`,
    notice:
      'Vous n’utilisez plus l’application ? Vous n’avez rien à faire : tout sera effacé automatiquement.',
    footnote: 'E-mail automatique, merci de ne pas y répondre.',
  });

  const text = [
    `Bonjour ${input.name},`,
    '',
    `Vous ne vous êtes pas connectée à l'application ${BRAND} depuis plus de ${years} ans.`,
    `Votre compte et toutes ses données seront supprimés après le ${when}.`,
    "Pour les garder, connectez-vous une fois à l'application avant cette date.",
    "Vous n'utilisez plus l'application ? Vous n'avez rien à faire : tout sera effacé automatiquement.",
    '',
    `${BRAND} · E-mail automatique, merci de ne pas y répondre.`,
  ].join('\n');

  return {
    to,
    subject: `Votre compte ${BRAND} va être supprimé`,
    text,
    html,
    attachments: [logoAttachment],
  };
}
