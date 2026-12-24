import { body } from 'express-validator';

import { dateField, notInFuture, phoneField } from './common';

const PASSWORD_MIN = 6;

const passwordRule = (field: string) =>
  body(field)
    .isString()
    .isLength({ min: PASSWORD_MIN, max: 128 })
    .withMessage(`Le mot de passe doit contenir au moins ${PASSWORD_MIN} caractères.`);

/** Inscription depuis l'app : nom, téléphone et mot de passe obligatoires ; e-mail et date de naissance facultatifs. */
/**
 * Accord explicite au traitement des données de santé (case à cocher de
 * l'inscription, écran de consentement) : `true` exactement, rien d'autre.
 */
const consentRule = body('consentement')
  .custom((value) => value === true)
  .withMessage('Votre accord est nécessaire pour utiliser l’application.');

export const consentValidator = [consentRule];

export const registerValidator = [
  body('name').isString().trim().notEmpty().withMessage('Le nom est requis.').isLength({ max: 100 }),
  phoneField('phone'),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('E-mail invalide.').trim().toLowerCase(),
  notInFuture(dateField('birthDate', 'Date de naissance').optional({ values: 'falsy' })),
  passwordRule('password'),
  consentRule,
];

/** Connexion par téléphone (app mobile) ou par e-mail (admin-web) : l'un des deux est requis. */
export const loginValidator = [
  phoneField('phone', body('phone').if(body('email').not().exists({ values: 'falsy' }))),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('E-mail invalide.').trim().toLowerCase(),
  body('password').isString().notEmpty().withMessage('Mot de passe requis.'),
];

const challengeTokenRule = body('challengeToken')
  .isString()
  .isLength({ min: 20, max: 100 })
  .withMessage('Connexion en attente introuvable. Reconnectez-vous.');

/** Deuxième étape de la connexion admin : code à 6 chiffres reçu par e-mail. */
export const verifyLoginCodeValidator = [
  challengeTokenRule,
  body('code')
    .isString()
    .withMessage('Le code contient 6 chiffres.')
    .bail()
    .customSanitizer((value: string) => value.replace(/\s/g, ''))
    .matches(/^\d{6}$/)
    .withMessage('Le code contient 6 chiffres.'),
];

export const resendLoginCodeValidator = [challengeTokenRule];

/** Mot de passe oublié : adresse e-mail du compte. */
export const forgotPasswordValidator = [
  body('email').isEmail().withMessage('E-mail invalide.').trim().toLowerCase(),
];

/** Nouveau mot de passe choisi depuis le lien reçu par e-mail. */
export const resetPasswordValidator = [
  body('token')
    .isString()
    .isLength({ min: 20, max: 100 })
    .withMessage('Ce lien n’est plus valable. Demandez-en un nouveau.'),
  passwordRule('newPassword'),
];

export const updateProfileValidator = [
  body('name')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Le nom ne peut pas être vide.')
    .isLength({ max: 100 }),
  // null ou "" efface. Pas de optional({ values: 'null' }) : un null serait
  // alors ignoré par bodyData et l'effacement n'aurait jamais lieu.
  body('email')
    .optional()
    .custom(
      (value) =>
        value === null ||
        value === '' ||
        (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
    )
    .withMessage('E-mail invalide.')
    .customSanitizer((value: string | null) => (value ? value.trim().toLowerCase() : null)),
  body('birthDate')
    .optional()
    .custom((value) => value === null || value === '' || !Number.isNaN(Date.parse(String(value))))
    .withMessage('Date de naissance invalide.')
    .customSanitizer((value: string | null) => (value ? new Date(value) : null)),
  body('partageRelais')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('partageRelais doit valoir true ou false.'),
  body('notificationsActives')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('notificationsActives doit valoir true ou false.'),
  // Exigé seulement pour changer d'e-mail (vérifié par le service).
  body('currentPassword').optional().isString().isLength({ max: 128 }),
];

export const changePasswordValidator = [
  body('currentPassword').isString().notEmpty().withMessage('Mot de passe actuel requis.'),
  passwordRule('newPassword'),
];

export const deleteAccountValidator = [
  body('password').isString().notEmpty().withMessage('Confirmez avec votre mot de passe.'),
];
