# Sécurité — vérification OWASP ASVS niveau 2

Ce document confronte la plateforme Lahiyar Ouwa Da Yaro (API, admin web, application mobile) aux exigences de l'**OWASP Application Security Verification Standard (ASVS) 5.0.0**, niveaux 1 et 2. Il fait partie de l'étape 8 de [NORMES.md](../NORMES.md).

- **Référence** : ASVS 5.0.0, fichier officiel `OWASP_Application_Security_Verification_Standard_5.0.0_en.flat.json` (dépôt GitHub `OWASP/ASVS`, version `v5.0.0_release`). Les numéros et les textes des exigences viennent de ce fichier.
- **Date** : 24 décembre 2026.
- **Méthode** : lecture du code, tests automatisés (`backend/tests/security.test.ts` et les autres suites), contrôles sans authentification sur la production (en-têtes HTTP, versions TLS, méthode TRACE, chemins sensibles). Ce n'est **pas** un test d'intrusion : il reste à faire réaliser par un tiers (voir « Reste à faire »).
- **Légende** : ✅ conforme · 🟡 partiel · ❌ non conforme · — sans objet.

## 1. Résumé

| Chapitre | ✅ | 🟡 | ❌ | — |
|---|---|---|---|---|
| V1 Encoding and Sanitization | 17 | 0 | 0 | 10 |
| V2 Validation and Business Logic | 7 | 3 | 0 | 1 |
| V3 Web Frontend Security | 14 | 0 | 0 | 5 |
| V4 API and Web Service | 3 | 0 | 1 | 6 |
| V5 File Handling | 7 | 0 | 1 | 1 |
| V6 Authentication | 23 | 2 | 5 | 5 |
| V7 Session Management | 8 | 5 | 2 | 3 |
| V8 Authorization | 5 | 1 | 0 | 1 |
| V9 Self-contained Tokens | 6 | 0 | 0 | 1 |
| V10 OAuth and OIDC | 0 | 0 | 0 | 29 |
| V11 Cryptography | 7 | 2 | 1 | 4 |
| V12 Secure Communication | 7 | 0 | 0 | 2 |
| V13 Configuration | 9 | 4 | 0 | 0 |
| V14 Data Protection | 7 | 2 | 0 | 0 |
| V15 Secure Coding and Architecture | 7 | 5 | 0 | 1 |
| V16 Security Logging and Error Handling | 9 | 5 | 2 | 0 |
| V17 WebRTC | 0 | 0 | 0 | 7 |
| **Total (253)** | **136** | **29** | **12** | **76** |

**Corrigé pendant cette vérification (24/12/2026)**
- **Changement d'e-mail sans ré-authentification** (V7.5.1). Avec un simple jeton de session, on pouvait changer ou retirer son e-mail. Un agent pouvait ainsi désactiver sa propre double authentification, et un voleur de jeton pouvait détourner la réinitialisation du mot de passe. Désormais, une bénéficiaire doit redonner son mot de passe pour changer d'e-mail. Un agent ou un admin ne peut plus le changer seul : il passe par un administrateur.
- **Effacement de l'e-mail et de la date de naissance** : le validateur ignorait `null`, donc l'effacement demandé par l'application n'avait jamais lieu. C'est corrigé.
- **Jetons de session** (V9.1.2, V9.2.3) : algorithme imposé (`HS256`), émetteur et destinataire vérifiés.
- **Durée des sessions** (V7.3.2) : 12 heures pour les admins et les agents (au lieu de 7 jours).
- **En-têtes de l'API** (V3.4.3, V3.4.6) : politique de contenu `default-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`.
- **Cache** (V14.3.2) : `Cache-Control: no-store` sur toutes les réponses de l'API, sauf l'audio public des guides.

**Les écarts les plus importants qui restent**
1. **Mots de passe** (V6.2.1, V6.2.4, V6.2.12) : minimum de 6 caractères, sans contrôle contre les mots de passe courants ou divulgués. C'est une décision d'équipe, car les bénéficiaires sont souvent peu alphabétisées. Proposition : 8 caractères minimum et une liste de mots de passe interdits, au moins pour les admins et les agents.
2. **Journalisation** (V16.3.2, V16.4.3) : les refus d'accès ne sont pas journalisés, et les journaux restent sur le serveur.
3. **Sessions** (V7.3.1, V7.5.2) : pas de délai d'inactivité, pas de liste des sessions ouvertes.
4. **Clés** (V11.1.1) : pas de politique écrite de rotation des secrets.
5. **HTTP sur l'API** (V4.1.2) : nginx redirige vers HTTPS au lieu de refuser.
6. **Antivirus** (V5.4.3) : les audios reçus ne sont pas analysés.

## 2. Documentation demandée par l'ASVS

L'ASVS demande que certains choix soient écrits. Ils le sont ici.

### Protection contre le brute force (V6.1.1)
- Limitation **par adresse IP** (`backend/src/middlewares/rateLimit.middleware.ts`) :
  - connexion : 10 essais par 15 minutes ;
  - codes de double authentification : 20 par 15 minutes ;
  - réinitialisation du mot de passe : 5 par heure ;
  - inscription : 10 par heure ;
  - confirmations par mot de passe (changement de mot de passe, suppression du compte, changement d'e-mail) : comme la connexion ;
  - toute l'API : 300 requêtes par 15 minutes.
- Un code de connexion admet **5 erreurs**, puis il faut recommencer la connexion.
- **Pas de verrouillage de compte** : un tiers qui connaît le numéro d'une femme pourrait sinon bloquer son compte exprès.

### Voies d'authentification (V6.1.3)
| Qui | Identifiant | Facteurs |
|---|---|---|
| Bénéficiaire (app) | téléphone | mot de passe |
| Agent avec e-mail (admin web) | e-mail ou téléphone | mot de passe + code envoyé par e-mail |
| Agent ancien, sans e-mail | téléphone | mot de passe (à supprimer : ajouter un e-mail à ces comptes) |
| Administrateur (admin web) | e-mail | mot de passe + code envoyé par e-mail |

### Sessions (V7.1.1, V7.1.2)
- Jeton signé (JWT `HS256`), envoyé dans l'en-tête `Authorization`, jamais en cookie.
- Durée : **7 jours** pour les bénéficiaires, pour ne pas leur redemander trop souvent un mot de passe ; **12 heures** pour les admins et les agents, qui voient les données de plusieurs femmes.
- Plusieurs sessions simultanées sont permises (changement de téléphone, ordinateur et téléphone pour un agent).
- Toutes les sessions d'un compte sont fermées au changement ou à la réinitialisation du mot de passe, à la désactivation et à la suppression du compte (`tokenVersion`).

### Cryptographie (V11.1.2)
| Usage | Algorithme | Clé ou paramètre | Où |
|---|---|---|---|
| Mots de passe | bcrypt | coût 12 | `auth.service.ts`, `utils/password.ts` |
| Jetons de session | HMAC-SHA-256 (JWT HS256) | `JWT_SECRET` (`.env` du VPS) | `utils/jwt.ts` |
| Codes de connexion, liens de réinitialisation et d'invitation | HMAC-SHA-256 (empreinte stockée) | `JWT_SECRET`, avec un préfixe par usage | `twoFactor.service.ts`, `passwordReset.service.ts` |
| URL signées de l'audio (5 min) | HMAC-SHA-256 | `JWT_SECRET`, avec un préfixe par usage | `voice.service.ts` |
| Aléa | CSPRNG (`crypto.randomBytes`, `randomInt`) | 256 bits pour les jetons | services ci-dessus |
| Transport | TLS 1.2 / 1.3 | certificats Let's Encrypt | nginx |

### Communications externes (V13.1.1)
| Service | Usage | Protocole |
|---|---|---|
| MongoDB Atlas | base de données | TLS, accès limité à l'IP du VPS |
| Brevo (relais SMTP) | codes de connexion, liens | SMTP + STARTTLS (port 587) |
| Hugging Face (une fois, au démarrage) | téléchargement du modèle de l'assistant, puis cache local | HTTPS |

Aucun utilisateur ne peut faire appeler une adresse de son choix par le serveur.

### Données sensibles (V14.1.1)
| Niveau | Données | Exigences |
|---|---|---|
| Très sensible | suivi de santé (grossesse, CPN, vaccins, PF, alertes), messages vocaux | visible par la femme et, avec son consentement, son agent ; jamais par un admin ; jamais dans un journal ; suppression avec le compte |
| Sensible | identité (nom, téléphone, e-mail, date de naissance), zone | accès selon le rôle ; export nominatif journalisé |
| Secret | mots de passe, codes, jetons | jamais stockés en clair, jamais journalisés, jamais renvoyés |
| Public | conseils, catalogues, codes FHIR | aucune restriction |

### Envoi de fichiers (V5.1.1)
| Route | Types acceptés | Taille |
|---|---|---|
| `POST /alertes/:id/vocal`, `POST /assistant/vocal` | audio (liste fermée + signature binaire vérifiée) | 2 Mo |
| `PUT /admin/guides/:onglet/:langue/audio` | MP3, AAC, WAV | 5 Mo |

## 3. Détail par exigence

Le texte des exigences est abrégé ; le texte complet est dans le standard officiel, sous le même numéro.

### V1 — Encoding and Sanitization

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V1.1.1** Verify that input is decoded or unescaped into a canonical form only once, it is only decoded when encoded… | 2 | ✅ | Express décode une seule fois (JSON, URL) avant express-validator. |
| **V1.1.2** Verify that the application performs output encoding and escaping either as a final step before being used… | 2 | ✅ | Échappement au dernier moment : narratif FHIR (`narrative.ts`), CSV (`utils/csv.ts`), XML ADX (`dhis2.service.ts`), React côté admin. |
| **V1.2.1** Verify that output encoding for an HTTP response, HTML document, or XML document is relevant for the… | 1 | ✅ | HTML du narratif FHIR et des e-mails échappé ; attributs XML ADX échappés ; en-têtes posés par Express. |
| **V1.2.2** Verify that when dynamically building URLs, untrusted data is encoded according to its context (e.g., URL… | 1 | ✅ | Liens construits avec des identifiants internes ; jeton de réinitialisation dans le fragment `#`, encodé base64url. |
| **V1.2.3** Verify that output encoding or escaping is used when dynamically building JavaScript content (including… | 1 | ✅ | JSON produit par `res.json` / `JSON.stringify`, jamais par concaténation. |
| **V1.2.4** Verify that data selection or database queries (e.g., SQL, HQL, NoSQL, Cypher) use parameterized queries,… | 1 | ✅ | Mongoose ; seuls les champs validés (`bodyData`/`queryData`) atteignent les requêtes ; types vérifiés par express-validator. |
| **V1.2.5** Verify that the application protects against OS command injection and that operating system calls use… | 1 | ✅ | Aucun appel système avec une entrée utilisateur (pas de `child_process` dans `src/`). |
| **V1.2.6** Verify that the application protects against LDAP injection vulnerabilities, or that specific security… | 2 | — | Pas de LDAP. |
| **V1.2.7** Verify that the application is protected against XPath injection attacks by using query parameterization… | 2 | — | Pas de XPath. |
| **V1.2.8** Verify that LaTeX processors are configured securely (such as not using the "--shell-escape" flag) and an… | 2 | — | Pas de LaTeX. |
| **V1.2.9** Verify that the application escapes special characters in regular expressions (typically using a… | 2 | ✅ | Recherches texte via `escapeRegex` (admin, relais, indicateurs, journal, exports). |
| **V1.3.1** Verify that all untrusted HTML input from WYSIWYG editors or similar is sanitized using a well-known and… | 1 | — | Pas d’éditeur HTML : contenus saisis en texte brut, affichés comme texte. |
| **V1.3.2** Verify that the application avoids the use of eval() or other dynamic code execution features such as… | 1 | ✅ | Pas d’`eval` ni d’exécution dynamique. |
| **V1.3.3** Verify that data being passed to a potentially dangerous context is sanitized beforehand to enforce safety… | 2 | ✅ | Longueurs maximales sur tous les champs texte (validators). |
| **V1.3.4** Verify that user-supplied Scalable Vector Graphics (SVG) scriptable content is validated or sanitized to… | 2 | — | Aucun SVG fourni par les utilisateurs. |
| **V1.3.5** Verify that the application sanitizes or disables user-supplied scriptable or expression template language… | 2 | — | Pas de Markdown ni de gabarit fourni par les utilisateurs. |
| **V1.3.6** Verify that the application protects against Server-side Request Forgery (SSRF) attacks, by validating… | 2 | ✅ | L’API n’appelle aucune URL fournie par un utilisateur (SMTP et modèle d’IA configurés côté serveur). |
| **V1.3.7** Verify that the application protects against template injection attacks by not allowing templates to be… | 2 | ✅ | Gabarits d’e-mail fixes (`templates/`), valeurs échappées. |
| **V1.3.8** Verify that the application appropriately sanitizes untrusted input before use in Java Naming and… | 2 | — | Pas de JNDI. |
| **V1.3.9** Verify that the application sanitizes content before it is sent to memcache to prevent injection attacks. | 2 | — | Pas de memcache. |
| **V1.3.10** Verify that format strings which might resolve in an unexpected or malicious way when used are sanitized… | 2 | ✅ | Pas de chaîne de format construite avec une entrée utilisateur. |
| **V1.3.11** Verify that the application sanitizes user input before passing to mail systems to protect against SMTP or… | 2 | ✅ | nodemailer ; adresses validées (`isEmail`), sujets fixes. |
| **V1.4.1** Verify that the application uses memory-safe string, safer memory copy and pointer arithmetic to detect or… | 2 | — | JavaScript / Dart : langages à mémoire gérée. |
| **V1.4.2** Verify that sign, range, and input validation techniques are used to prevent integer overflows. | 2 | ✅ | Bornes numériques vérifiées par les validators (pagination, poids, semaines…). |
| **V1.4.3** Verify that dynamically allocated memory and resources are released, and that references or pointers to… | 2 | — | Mémoire gérée. |
| **V1.5.1** Verify that the application configures XML parsers to use a restrictive configuration and that unsafe… | 1 | ✅ | L’API ne lit aucun XML (elle en produit seulement, pour l’export ADX). |
| **V1.5.2** Verify that deserialization of untrusted data enforces safe input handling, such as using an allowlist of… | 2 | ✅ | Seul `JSON.parse` est utilisé ; aucune désérialisation d’objets. |

### V2 — Validation and Business Logic

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V2.1.1** Verify that the application's documentation defines input validation rules for how to check the validity… | 1 | ✅ | Règles de validation écrites dans `backend/src/validators/` (téléphone `+227`, e-mail, dates, énumérations), reprises dans `API_mobile.md`. |
| **V2.1.2** Verify that the application's documentation defines how to validate the logical and contextual consistency… | 2 | 🟡 | Cohérences codées (DDR sans consentement refusée, date de fin après début, zone parente valide…) mais pas rassemblées dans un document. |
| **V2.1.3** Verify that expectations for business logic limits and validations are documented, including both per-user… | 2 | 🟡 | Limites codées (taille des audios, débits par IP) ; ce document les recense, sans limite par utilisateur documentée. |
| **V2.2.1** Verify that input is validated to enforce business or functional expectations for that input. This should… | 1 | ✅ | Chaque route déclare ses champs ; listes fermées (`isIn`), formats et longueurs. |
| **V2.2.2** Verify that the application is designed to enforce input validation at a trusted service layer. While… | 1 | ✅ | Validation côté API ; celle du téléphone et de l’admin n’est qu’une aide. |
| **V2.2.3** Verify that the application ensures that combinations of related data items are reasonable according to… | 2 | ✅ | Ex. : dates non futures, période cohérente, structure sans compte ni sous-zone. |
| **V2.3.1** Verify that the application will only process business logic flows for the same user in the expected… | 1 | ✅ | Connexion en deux étapes liée à un défi unique ; réinitialisation par jeton à usage unique. |
| **V2.3.2** Verify that business logic limits are implemented per the application's documentation to avoid business… | 2 | ✅ | Limites appliquées : 5 essais de code, jeton de 30 min, un lien toutes les 2 min… |
| **V2.3.3** Verify that transactions are being used at the business logic level such that either a business logic… | 2 | 🟡 | Pas de transactions MongoDB (Atlas M0) ; les suppressions de compte enchaînent des opérations idempotentes, relançables. |
| **V2.3.4** Verify that business logic level locking mechanisms are used to ensure that limited quantity resources… | 2 | — | Pas de ressource en quantité limitée. |
| **V2.4.1** Verify that anti-automation controls are in place to protect against excessive calls to application… | 2 | ✅ | Limiteurs par IP (`rateLimit.middleware.ts`) : global 300/15 min, connexion, codes, inscription, vocaux, assistant. |

### V3 — Web Frontend Security

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V3.2.1** Verify that security controls are in place to prevent browsers from rendering content or functionality in… | 1 | ✅ | CSV, ADX et audio servis en `attachment` ou avec un type précis ; `nosniff` ; CSP `default-src 'none'` sur l’API. |
| **V3.2.2** Verify that content intended to be displayed as text, rather than rendered as HTML, is handled using safe… | 1 | ✅ | admin-web en React (texte échappé par défaut, pas de `dangerouslySetInnerHTML`). |
| **V3.3.1** Verify that cookies have the 'Secure' attribute set, and if the '__Host-' prefix is not used for the… | 1 | — | Aucun cookie : jeton dans l’en-tête `Authorization`. |
| **V3.3.2** Verify that each cookie's 'SameSite' attribute value is set according to the purpose of the cookie, to… | 2 | — | Aucun cookie. |
| **V3.3.3** Verify that cookies have the '__Host-' prefix for the cookie name unless they are explicitly designed to… | 2 | — | Aucun cookie. |
| **V3.3.4** Verify that if the value of a cookie is not meant to be accessible to client-side scripts (such as a… | 2 | — | Aucun cookie. |
| **V3.4.1** Verify that a Strict-Transport-Security header field is included on all responses to enforce an HTTP… | 1 | ✅ | HSTS 1 an avec `includeSubDomains` sur l’API et l’admin (vérifié en production). |
| **V3.4.2** Verify that the Cross-Origin Resource Sharing (CORS) Access-Control-Allow-Origin header field is a fixed… | 1 | ✅ | `CORS_ORIGIN` = l’admin en production, jamais `*` ; l’admin est de toute façon même origine. |
| **V3.4.3** Verify that HTTP responses include a Content-Security-Policy response header field which defines… | 2 | ✅ | Admin : CSP stricte (`object-src 'none'`, `base-uri 'none'`, liste blanche `self`). API : `default-src 'none'` (corrigé le 24/12/2026). |
| **V3.4.4** Verify that all HTTP responses contain an 'X-Content-Type-Options: nosniff' header field. This instructs… | 2 | ✅ | `nosniff` sur l’API et l’admin. |
| **V3.4.5** Verify that the application sets a referrer policy to prevent leakage of technically sensitive data to… | 2 | ✅ | `Referrer-Policy: no-referrer`. |
| **V3.4.6** Verify that the web application uses the frame-ancestors directive of the Content-Security-Policy header… | 2 | ✅ | `frame-ancestors 'none'` sur l’admin et l’API (l’API autorisait `self` avant le 24/12/2026). |
| **V3.5.1** Verify that, if the application does not rely on the CORS preflight mechanism to prevent disallowed… | 1 | ✅ | Pas de cookie : une requête intersite ne porte pas le jeton (CSRF impossible). |
| **V3.5.2** Verify that, if the application relies on the CORS preflight mechanism to prevent disallowed cross-origin… | 1 | ✅ | Idem : l’authentification passe par un en-tête que le navigateur n’ajoute jamais seul. |
| **V3.5.3** Verify that HTTP requests to sensitive functionality use appropriate HTTP methods such as POST, PUT,… | 1 | ✅ | Les actions qui modifient utilisent POST, PUT, PATCH ou DELETE. |
| **V3.5.4** Verify that separate applications are hosted on different hostnames to leverage the restrictions provided… | 2 | ✅ | API, admin et site public sur des noms d’hôte distincts. |
| **V3.5.5** Verify that messages received by the postMessage interface are discarded if the origin of the message is… | 2 | — | Pas de `postMessage`. |
| **V3.7.1** Verify that the application only uses client-side technologies which are still supported and considered… | 2 | ✅ | Aucune technologie obsolète (Flash, applets…). |
| **V3.7.2** Verify that the application will only automatically redirect the user to a different hostname or domain… | 2 | ✅ | Pas de redirection vers un domaine choisi par l’utilisateur. |

### V4 — API and Web Service

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V4.1.1** Verify that every HTTP response with a message body contains a Content-Type header field that matches the… | 1 | ✅ | Types et `charset` posés par Express (`application/json; charset=utf-8`, `application/fhir+json`, `text/csv; charset=utf-8`, `application/adx+xml; charset=utf-8`). |
| **V4.1.2** Verify that only user-facing endpoints (intended for manual web-browser access) automatically redirect… | 2 | ❌ | nginx redirige `http://api…` vers HTTPS (301). L’application mobile n’utilise que HTTPS, mais une API ne devrait pas rediriger : répondre 403 en HTTP sur `api.` (configuration nginx, accès root). |
| **V4.1.3** Verify that any HTTP header field used by the application and set by an intermediary layer, such as a load… | 2 | ✅ | nginx réécrit `X-Real-IP` et `X-Forwarded-For` ; `trust proxy` = 1. |
| **V4.2.1** Verify that all application components (including load balancers, firewalls, and application servers)… | 2 | ✅ | nginx en frontal, HTTP/1.1 vers Node sur 127.0.0.1 ; pas de proxy intermédiaire supplémentaire. |
| **V4.3.1** Verify that a query allowlist, depth limiting, amount limiting, or query cost analysis is used to prevent… | 2 | — | Pas de GraphQL. |
| **V4.3.2** Verify that GraphQL introspection queries are disabled in the production environment unless the GraphQL… | 2 | — | Pas de GraphQL. |
| **V4.4.1** Verify that WebSocket over TLS (WSS) is used for all WebSocket connections. | 1 | — | Pas de WebSocket. |
| **V4.4.2** Verify that, during the initial HTTP WebSocket handshake, the Origin header field is checked against a… | 2 | — | Pas de WebSocket. |
| **V4.4.3** Verify that, if the application's standard session management cannot be used, dedicated tokens are being… | 2 | — | Pas de WebSocket. |
| **V4.4.4** Verify that dedicated WebSocket session management tokens are initially obtained or validated through the… | 2 | — | Pas de WebSocket. |

### V5 — File Handling

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V5.1.1** Verify that the documentation defines the permitted file types, expected file extensions, and maximum size… | 2 | ✅ | Seul envoi de fichiers : l’audio (vocaux 2 Mo, guides 5 Mo, liste de types autorisés), décrit dans `CLAUDE.md` et ce document. |
| **V5.2.1** Verify that the application will only accept files of a size which it can process without causing a loss… | 1 | ✅ | Plafonds : nginx (100 Ko, 3 Mo, 6 Mo selon la route) et `express.raw` côté API. |
| **V5.2.2** Verify that when the application accepts a file, either on its own or within an archive such as a zip… | 1 | ✅ | Type déclaré ET signature binaire (« magic bytes ») vérifiés (`audioBody.middleware.ts`, `voice.service.checkAudio`). |
| **V5.2.3** Verify that the application checks compressed files (e.g., zip, gz, docx, odt) against maximum allowed… | 2 | — | Aucune archive acceptée. |
| **V5.3.1** Verify that files uploaded or generated by untrusted input and stored in a public folder, are not executed… | 1 | ✅ | Fichiers hors de la racine web (`VOICE_DIR`), servis par l’API avec un type audio, jamais exécutés. |
| **V5.3.2** Verify that when the application creates file paths for file operations, instead of user-submitted… | 1 | ✅ | Noms de fichier générés par le serveur ; la base ne garde que le chemin relatif. |
| **V5.4.1** Verify that the application validates or ignores user-submitted filenames, including in a JSON, JSONP, or… | 2 | ✅ | Nom fourni par l’utilisateur ignoré ; `Content-Disposition` fixé par l’API pour les exports. |
| **V5.4.2** Verify that file names served (e.g., in HTTP response header fields or email attachments) are encoded or… | 2 | ✅ | Noms d’export construits à partir de dates et de mois validés (pas de texte libre). |
| **V5.4.3** Verify that files obtained from untrusted sources are scanned by antivirus scanners to prevent serving of… | 2 | ❌ | Pas d’antivirus sur les audios reçus. Risque faible (fichiers audio vérifiés, jamais exécutés), mais l’exigence n’est pas remplie. |

### V6 — Authentication

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V6.1.1** Verify that application documentation defines how controls such as rate limiting, anti-automation, and… | 1 | ✅ | Documenté ici (section « Protection contre le brute force ») et dans `CLAUDE.md`. Pas de verrouillage de compte, pour éviter qu’un tiers bloque une femme : limitation par IP. |
| **V6.1.2** Verify that a list of context-specific words is documented in order to prevent their use in passwords. The… | 2 | ❌ | Pas de liste de mots interdits (nom de l’application, de l’ONG…). |
| **V6.1.3** Verify that, if the application includes multiple authentication pathways, these are all documented… | 2 | ✅ | Trois voies documentées : téléphone + mot de passe (bénéficiaires), e-mail + mot de passe + code (admins, agents), téléphone sans code (anciens agents sans e-mail). |
| **V6.2.1** Verify that user set passwords are at least 8 characters in length although a minimum of 15 characters is… | 1 | ❌ | Minimum 6 caractères (`PASSWORD_MIN`). Choix fait pour des femmes peu alphabétisées ; à décider avec l’équipe (passer à 8 au moins, au moins pour les admins et agents). |
| **V6.2.2** Verify that users can change their password. | 1 | ✅ | Changement dans l’app et l’admin. |
| **V6.2.3** Verify that password change functionality requires the user's current and new password. | 1 | ✅ | `POST /auth/me/password` exige l’ancien mot de passe. |
| **V6.2.4** Verify that passwords submitted during account registration or password change are checked against an… | 1 | ❌ | Pas de contrôle contre une liste de mots de passe courants. |
| **V6.2.5** Verify that passwords of any composition can be used, without rules limiting the type of characters… | 1 | ✅ | Aucune règle de composition. |
| **V6.2.6** Verify that password input fields use type=password to mask the entry. Applications may allow the user to… | 1 | ✅ | Champs masqués (app et admin). |
| **V6.2.7** Verify that "paste" functionality, browser password helpers, and external password managers are permitted. | 1 | ✅ | Collage et gestionnaires de mots de passe non bloqués. |
| **V6.2.8** Verify that the application verifies the user's password exactly as received from the user, without any… | 1 | ✅ | Mot de passe comparé tel quel (pas de `trim`, pas de changement de casse). |
| **V6.2.9** Verify that passwords of at least 64 characters are permitted. | 2 | ✅ | Jusqu’à 128 caractères. |
| **V6.2.10** Verify that a user's password stays valid until it is discovered to be compromised or the user rotates it.… | 2 | ✅ | Pas d’expiration périodique. |
| **V6.2.11** Verify that the documented list of context specific words is used to prevent easy to guess passwords being… | 2 | ❌ | Voir V6.1.2. |
| **V6.2.12** Verify that passwords submitted during account registration or password changes are checked against a set… | 2 | ❌ | Pas de contrôle contre les mots de passe divulgués. |
| **V6.3.1** Verify that controls to prevent attacks such as credential stuffing and password brute force are… | 1 | ✅ | Limitation par IP (10 essais / 15 min) sur la connexion, les codes et les confirmations par mot de passe. |
| **V6.3.2** Verify that default user accounts (e.g., "root", "admin", or "sa") are not present in the application or… | 1 | ✅ | Aucun compte par défaut ; les admins sont créés par le script `create-admin` avec un mot de passe saisi. |
| **V6.3.3** Verify that either a multi-factor authentication mechanism or a combination of single-factor… | 2 | 🟡 | Double authentification par e-mail pour les admins et les agents ; les bénéficiaires n’ont qu’un mot de passe (choix d’accessibilité, données de la seule utilisatrice). |
| **V6.3.4** Verify that, if the application includes multiple authentication pathways, there are no undocumented… | 2 | 🟡 | Pas de voie cachée ; reste la voie « agent sans e-mail, sans code » pour d’anciens comptes : à fermer en ajoutant un e-mail à ces agents. |
| **V6.4.1** Verify that system generated initial passwords or activation codes are securely randomly generated, follow… | 1 | ✅ | Mot de passe provisoire aléatoire (CSPRNG), changement forcé (`mustChangePassword`) ; lien d’invitation à usage unique valable 72 h. |
| **V6.4.2** Verify that password hints or knowledge-based authentication (so-called "secret questions") are not present. | 1 | ✅ | Ni indice ni question secrète. |
| **V6.4.3** Verify that a secure process for resetting a forgotten password is implemented, that does not bypass any… | 2 | ✅ | La réinitialisation ne connecte pas : le code par e-mail reste exigé ensuite. |
| **V6.4.4** Verify that if a multi-factor authentication factor is lost, evidence of identity proofing is performed at… | 2 | ✅ | Facteur perdu (accès à l’e-mail) : seul un admin peut changer l’e-mail d’un agent ou d’un admin, action journalisée. |
| **V6.5.1** Verify that lookup secrets, out-of-band authentication requests or codes, and time-based one-time… | 2 | ✅ | Code de connexion supprimé après usage ; jetons de réinitialisation à usage unique. |
| **V6.5.2** Verify that, when being stored in the application's backend, lookup secrets with less than 112 bits of… | 2 | ✅ | Codes et jetons stockés en HMAC uniquement (`LoginChallenge`, `PasswordReset`). |
| **V6.5.3** Verify that lookup secrets, out-of-band authentication code, and time-based one-time password seeds, are… | 2 | ✅ | `crypto.randomInt` / `randomBytes`. |
| **V6.5.4** Verify that lookup secrets and out-of-band authentication codes have a minimum of 20 bits of entropy… | 2 | ✅ | 6 chiffres (≈ 20 bits). |
| **V6.5.5** Verify that out-of-band authentication requests, codes, or tokens, as well as time-based one-time… | 2 | ✅ | Code valable 10 minutes (index TTL). |
| **V6.6.1** Verify that authentication mechanisms using the Public Switched Telephone Network (PSTN) to deliver… | 2 | — | Pas de code par SMS ou appel. |
| **V6.6.2** Verify that out-of-band authentication requests, codes, or tokens are bound to the original authentication… | 2 | ✅ | Code lié au défi (`challengeToken`) de la connexion en cours. |
| **V6.6.3** Verify that a code based out-of-band authentication mechanism is protected against brute force attacks by… | 2 | ✅ | 5 essais par code et limitation par IP. |
| **V6.8.1** Verify that, if the application supports multiple identity providers (IdPs), the user's identity cannot be… | 2 | — | Pas de fournisseur d’identité externe. |
| **V6.8.2** Verify that the presence and integrity of digital signatures on authentication assertions (for example on… | 2 | — | Pas d’assertion externe (les JWT sont émis par l’API elle-même, voir V9). |
| **V6.8.3** Verify that SAML assertions are uniquely processed and used only once within the validity period to… | 2 | — | Pas de SAML. |
| **V6.8.4** Verify that, if an application uses a separate Identity Provider (IdP) and expects specific authentication… | 2 | — | Pas de fournisseur d’identité externe. |

### V7 — Session Management

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V7.1.1** Verify that the user's session inactivity timeout and absolute maximum session lifetime are documented,… | 2 | 🟡 | Durées documentées ici : 7 jours pour les bénéficiaires, 12 h pour les admins et agents (depuis le 24/12/2026). Pas de délai d’inactivité distinct. |
| **V7.1.2** Verify that the documentation defines how many concurrent (parallel) sessions are allowed for one account… | 2 | 🟡 | Sessions simultanées autorisées sans limite ; choix documenté ici (une femme peut changer de téléphone). |
| **V7.1.3** Verify that all systems that create and manage user sessions as part of a federated identity management… | 2 | — | Pas de SSO. |
| **V7.2.1** Verify that the application performs all session token verification using a trusted, backend service. | 1 | ✅ | Jeton vérifié par l’API à chaque requête (`requireAuth`). |
| **V7.2.2** Verify that the application uses either self-contained or reference tokens that are dynamically generated… | 1 | ✅ | Jetons signés générés à la connexion, aucune clé statique. |
| **V7.2.3** Verify that if reference tokens are used to represent user sessions, they are unique and generated using a… | 1 | — | Pas de jetons de référence (jetons autoporteurs, voir V9). |
| **V7.2.4** Verify that the application generates a new session token on user authentication, including… | 1 | 🟡 | Nouveau jeton à chaque connexion ; les anciens restent valables jusqu’à expiration (sauf changement de mot de passe ou désactivation). |
| **V7.3.1** Verify that there is an inactivity timeout such that re-authentication is enforced according to risk… | 2 | ❌ | Pas de délai d’inactivité : l’admin garde le jeton en `sessionStorage` (effacé à la fermeture de l’onglet), mais l’API ne mesure pas l’inactivité. |
| **V7.3.2** Verify that there is an absolute maximum session lifetime such that re-authentication is enforced… | 2 | ✅ | Durée maximale : 7 jours (bénéficiaires), 12 h (admins et agents). |
| **V7.4.1** Verify that when session termination is triggered (such as logout or expiration), the application… | 1 | 🟡 | La déconnexion efface le jeton côté client ; l’API ne garde pas de liste de jetons révoqués (révocation globale seulement, par `tokenVersion`). |
| **V7.4.2** Verify that the application terminates all active sessions when a user account is disabled or deleted… | 1 | ✅ | Désactivation et suppression : `tokenVersion` incrémenté, tous les jetons refusés. |
| **V7.4.3** Verify that the application gives the option to terminate all other active sessions after a successful… | 2 | ✅ | Changement ou réinitialisation du mot de passe : toutes les autres sessions sont fermées. |
| **V7.4.4** Verify that all pages that require authentication have easy and visible access to logout functionality. | 2 | ✅ | Bouton de déconnexion dans l’app et dans l’admin. |
| **V7.4.5** Verify that application administrators are able to terminate active sessions for an individual user or for… | 2 | 🟡 | Un admin peut fermer toutes les sessions d’un compte en le désactivant ou en réinitialisant son mot de passe ; pas de bouton dédié ni d’action « tous les utilisateurs ». |
| **V7.5.1** Verify that the application requires full re-authentication before allowing modifications to sensitive… | 2 | ✅ | Corrigé le 24/12/2026 : changer d’e-mail exige le mot de passe ; un agent ou un admin ne peut pas changer seul l’e-mail de sa double authentification. Le téléphone ne se change pas par l’utilisatrice. |
| **V7.5.2** Verify that users are able to view and (having authenticated again with at least one factor) terminate any… | 2 | ❌ | Pas de liste des sessions actives. |
| **V7.6.1** Verify that session lifetime and termination between Relying Parties (RPs) and Identity Providers (IdPs)… | 2 | — | Pas de fournisseur d’identité. |
| **V7.6.2** Verify that creation of a session requires either the user's consent or an explicit action, preventing the… | 2 | ✅ | Une session n’est créée que par une connexion explicite. |

### V8 — Authorization

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V8.1.1** Verify that authorization documentation defines rules for restricting function-level and data-specific… | 1 | ✅ | Règles écrites dans `CLAUDE.md` (rôles, rattachement à l’agent, consentement `partageRelais`, admins sans accès au suivi de santé). |
| **V8.1.2** Verify that authorization documentation defines rules for field-level access restrictions (both read and… | 2 | 🟡 | Règles par champ codées (ex. `passwordHash`, `fichier` en `select: false`, admin sans `partageRelais`) mais pas rassemblées dans un tableau. |
| **V8.2.1** Verify that the application ensures that function-level access is restricted to consumers with explicit… | 1 | ✅ | `requireRole` sur chaque routeur. |
| **V8.2.2** Verify that the application ensures that data-specific access is restricted to consumers with explicit… | 1 | ✅ | Filtrage par propriétaire, réponse 404 pour la ressource d’autrui ; agents limités à leurs bénéficiaires consentantes (tests). |
| **V8.2.3** Verify that the application ensures that field-level access is restricted to consumers with explicit… | 2 | ✅ | `bodyData` ne laisse passer que les champs déclarés (pas d’affectation de masse) ; champs sensibles jamais renvoyés. |
| **V8.3.1** Verify that the application enforces authorization rules at a trusted service layer and doesn't rely on… | 1 | ✅ | Contrôles côté API ; ceux de l’admin et de l’app ne servent qu’à l’affichage. |
| **V8.4.1** Verify that multi-tenant applications use cross-tenant controls to ensure consumer operations will never… | 2 | — | Pas de multi-locataire. |

### V9 — Self-contained Tokens

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V9.1.1** Verify that self-contained tokens are validated using their digital signature or MAC to protect against… | 1 | ✅ | Signature HMAC vérifiée avant toute lecture (`jwt.verify`). |
| **V9.1.2** Verify that only algorithms on an allowlist can be used to create and verify self-contained tokens, for a… | 1 | ✅ | Corrigé le 24/12/2026 : algorithme imposé (`HS256`) à la signature et à la vérification ; « none » refusé (testé). |
| **V9.1.3** Verify that key material that is used to validate self-contained tokens is from trusted pre-configured… | 1 | ✅ | Clé unique côté serveur (`JWT_SECRET`) ; en-têtes `jku`/`x5u`/`jwk` ignorés. |
| **V9.2.1** Verify that, if a validity time span is present in the token data, the token and its content are accepted… | 1 | ✅ | `exp` vérifié par la bibliothèque. |
| **V9.2.2** Verify that the service receiving a token validates the token to be the correct type and is meant for the… | 2 | ✅ | Un seul type de JWT (session) ; les autres jetons (défis, liens, audio) sont aléatoires ou HMAC, d’un autre format. |
| **V9.2.3** Verify that the service only accepts tokens which are intended for use with that service (audience). For… | 2 | ✅ | Corrigé le 24/12/2026 : `iss` et `aud` vérifiés (anciens jetons sans `aud` tolérés jusqu’au 01/01/2027, fin de leur durée de vie). |
| **V9.2.4** Verify that, if a token issuer uses the same private key for issuing tokens to different audiences, the… | 2 | — | Une seule audience. |

### V10 — OAuth and OIDC

Sans objet : Pas d’OAuth ni d’OpenID Connect. (29 exigences, V10.1.1 à V10.7.3).


### V11 — Cryptography

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V11.1.1** Verify that there is a documented policy for management of cryptographic keys and a cryptographic key… | 2 | ❌ | Pas de politique écrite de gestion des clés (rotation de `JWT_SECRET`, des clés HMAC, des clés SMTP). |
| **V11.1.2** Verify that a cryptographic inventory is performed, maintained, regularly updated, and includes all… | 2 | 🟡 | Inventaire dans ce document (section « Cryptographie ») ; à tenir à jour. |
| **V11.2.1** Verify that industry-validated implementations (including libraries and hardware-accelerated… | 2 | ✅ | Bibliothèques reconnues : `node:crypto`, `bcryptjs`, `jsonwebtoken`, TLS de nginx/OpenSSL. |
| **V11.2.2** Verify that the application is designed with crypto agility such that random number, authenticated… | 2 | 🟡 | Algorithmes regroupés en peu d’endroits (`jwt.ts`, services HMAC) mais pas paramétrables par configuration. |
| **V11.2.3** Verify that all cryptographic primitives utilize a minimum of 128-bits of security based on the algorithm,… | 2 | ✅ | HMAC-SHA-256, secrets de 256 bits, TLS 1.2/1.3. |
| **V11.3.1** Verify that insecure block modes (e.g., ECB) and weak padding schemes (e.g., PKCS#1 v1.5) are not used. | 1 | — | Pas de chiffrement applicatif. |
| **V11.3.2** Verify that only approved ciphers and modes such as AES with GCM are used. | 1 | — | Pas de chiffrement applicatif (TLS seulement). |
| **V11.3.3** Verify that encrypted data is protected against unauthorized modification preferably by using an approved… | 2 | — | Pas de chiffrement applicatif. |
| **V11.4.1** Verify that only approved hash functions are used for general cryptographic use cases, including digital… | 1 | ✅ | SHA-256 / HMAC-SHA-256 ; pas de MD5 ni SHA-1 à usage cryptographique. |
| **V11.4.2** Verify that passwords are stored using an approved, computationally intensive, key derivation function… | 2 | ✅ | bcrypt (coût 12, `SALT_ROUNDS`). |
| **V11.4.3** Verify that hash functions used in digital signatures, as part of data authentication or data integrity… | 2 | ✅ | SHA-256 (256 bits). |
| **V11.4.4** Verify that the application uses approved key derivation functions with key stretching parameters when… | 2 | — | Aucune clé dérivée d’un mot de passe. |
| **V11.5.1** Verify that all random numbers and strings which are intended to be non-guessable must be generated using… | 2 | ✅ | Jetons de 256 bits (`randomBytes(32)`) ; les identifiants MongoDB ne servent jamais de secret. |
| **V11.6.1** Verify that only approved cryptographic algorithms and modes of operation are used for key generation and… | 2 | ✅ | Pas de génération de clés asymétriques ; certificats Let’s Encrypt. |

### V12 — Secure Communication

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V12.1.1** Verify that only the latest recommended versions of the TLS protocol are enabled, such as TLS 1.2 and TLS… | 1 | ✅ | TLS 1.2 et 1.3 observés en production (certbot / nginx). |
| **V12.1.2** Verify that only recommended cipher suites are enabled, with the strongest cipher suites set as preferred.… | 2 | ✅ | Suites ECDHE + AES-GCM observées (configuration certbot recommandée). |
| **V12.1.3** Verify that the application validates that mTLS client certificates are trusted before using the… | 2 | — | Pas de mTLS. |
| **V12.2.1** Verify that TLS is used for all connectivity between a client and external facing, HTTP-based services,… | 1 | ✅ | HTTPS partout ; l’app pointe vers `https://api…`. |
| **V12.2.2** Verify that external facing services use publicly trusted TLS certificates. | 1 | ✅ | Certificats Let’s Encrypt. |
| **V12.3.1** Verify that an encrypted protocol such as TLS is used for all inbound and outbound connections to and from… | 2 | ✅ | MongoDB Atlas en TLS, SMTP Brevo en STARTTLS, SSH vers le VPS. |
| **V12.3.2** Verify that TLS clients validate certificates received before communicating with a TLS server. | 2 | ✅ | Certificats vérifiés par défaut (driver MongoDB, nodemailer). |
| **V12.3.3** Verify that TLS or another appropriate transport encryption mechanism used for all connectivity between… | 2 | ✅ | Seul échange interne en clair : nginx → Node sur 127.0.0.1 (même machine). |
| **V12.3.4** Verify that TLS connections between internal services use trusted certificates. Where internally generated… | 2 | — | Pas de service interne à certificat propre. |

### V13 — Configuration

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V13.1.1** Verify that all communication needs for the application are documented. This must include external… | 2 | ✅ | Services externes recensés ici (section « Communications ») : MongoDB Atlas, Brevo SMTP, téléchargement unique du modèle d’IA. |
| **V13.2.1** Verify that communications between backend application components that don't support the application's… | 2 | ✅ | Atlas : utilisateur dédié avec mot de passe ; accès limité à l’IP du VPS. |
| **V13.2.2** Verify that communications between backend application components, including local or operating system… | 2 | 🟡 | Utilisateur Atlas à vérifier : il devrait n’avoir que `readWrite` sur la base de l’application. |
| **V13.2.3** Verify that if a credential has to be used for service authentication, the credential being used by the… | 2 | ✅ | Pas d’identifiants par défaut. |
| **V13.2.4** Verify that an allowlist is used to define the external resources or systems with which the application is… | 2 | 🟡 | Sorties limitées par le code (Atlas, Brevo) ; pas de pare-feu sortant sur le VPS. |
| **V13.2.5** Verify that the web or application server is configured with an allowlist of resources or systems to which… | 2 | 🟡 | Idem V13.2.4. |
| **V13.3.1** Verify that a secrets management solution, such as a key vault, is used to securely create, store, control… | 2 | 🟡 | Secrets dans le `.env` du VPS (droits restreints), pas dans le dépôt ; pas de coffre-fort de secrets. |
| **V13.3.2** Verify that access to secret assets adheres to the principle of least privilege. | 2 | ✅ | Seul le compte `deploy` lit le `.env`. |
| **V13.4.1** Verify that the application is deployed either without any source control metadata, including the .git or… | 1 | ✅ | Pas de `.git` sur le serveur (vérifié en production). |
| **V13.4.2** Verify that debug modes are disabled for all components in production environments to prevent exposure of… | 2 | ✅ | `NODE_ENV=production` ; pas de trace d’erreur renvoyée. |
| **V13.4.3** Verify that web servers do not expose directory listings to clients unless explicitly intended. | 2 | ✅ | Pas de liste de répertoire (vérifié). |
| **V13.4.4** Verify that using the HTTP TRACE method is not supported in production environments, to avoid potential… | 2 | ✅ | TRACE refusé (405, vérifié). |
| **V13.4.5** Verify that documentation (such as for internal APIs) and monitoring endpoints are not exposed unless… | 2 | ✅ | Seul `/health` est exposé (état minimal) ; `/admin/systeme` est réservé aux admins. |

### V14 — Data Protection

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V14.1.1** Verify that all sensitive data created and processed by the application has been identified and classified… | 2 | ✅ | Données classées dans ce document (section « Données sensibles ») : santé, identité, voix, codes et secrets. |
| **V14.1.2** Verify that all sensitive data protection levels have a documented set of protection requirements. This… | 2 | 🟡 | Exigences par niveau listées ici ; certaines restent à compléter (chiffrement des sauvegardes). |
| **V14.2.1** Verify that sensitive data is only sent to the server in the HTTP message body or header fields, and that… | 1 | ✅ | Jeton dans l’en-tête ; jetons de lien dans le fragment `#`. Exception : URL signée de 5 minutes pour l’audio (une balise `<audio>` ne peut pas envoyer d’en-tête). |
| **V14.2.2** Verify that the application prevents sensitive data from being cached in server components, such as load… | 2 | ✅ | Pas de cache intermédiaire ; `Cache-Control: no-store` par défaut sur l’API depuis le 24/12/2026. |
| **V14.2.3** Verify that defined sensitive data is not sent to untrusted parties (e.g., user trackers) to prevent… | 2 | ✅ | Aucun traceur, aucune ressource tierce (app, admin, site). |
| **V14.2.4** Verify that controls around sensitive data related to encryption, integrity verification, retention, how… | 2 | 🟡 | Rétention appliquée (TTL : notifications 90 j, questions 1 an, audit 2 ans, vocaux 1 an) ; sauvegardes non chiffrées (voir « Reste à faire »). |
| **V14.3.1** Verify that authenticated data is cleared from client storage, such as the browser DOM, after the client… | 1 | ✅ | Déconnexion : jeton effacé (app : stockage sécurisé ; admin : `sessionStorage`). |
| **V14.3.2** Verify that the application sets sufficient anti-caching HTTP response header fields (i.e., Cache-Control:… | 2 | ✅ | Corrigé le 24/12/2026 : `Cache-Control: no-store` sur toutes les réponses de l’API, sauf l’audio public des guides. |
| **V14.3.3** Verify that data stored in browser storage (such as localStorage, sessionStorage, IndexedDB, or cookies)… | 2 | ✅ | Seul le jeton est stocké côté navigateur. |

### V15 — Secure Coding and Architecture

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V15.1.1** Verify that application documentation defines risk based remediation time frames for 3rd party component… | 1 | 🟡 | Délais de correction des dépendances à fixer ; `npm audit` et `flutter pub outdated` dans la liste avant mise en production. |
| **V15.1.2** Verify that an inventory catalog, such as software bill of materials (SBOM), is maintained of all… | 2 | 🟡 | Fichiers de verrouillage (`package-lock.json`, `pubspec.lock`) ; pas encore de SBOM produit. |
| **V15.1.3** Verify that the application documentation identifies functionality which is time-consuming or… | 2 | 🟡 | Fonctions coûteuses connues (assistant : modèle d’IA ; exports CSV ; indicateurs) limitées, mais pas documentées une à une. |
| **V15.2.1** Verify that the application only contains components which have not breached the documented update and… | 1 | 🟡 | À vérifier à chaque version avec `npm audit`. |
| **V15.2.2** Verify that the application has implemented defenses against loss of availability due to functionality… | 2 | ✅ | Débits limités sur l’assistant et les vocaux ; délais nginx (30 s / 60 s). |
| **V15.2.3** Verify that the production environment only includes functionality that is required for the application to… | 2 | ✅ | La démo en mémoire (`dev/`) et les tests ne sont pas déployés (`dist/` compilé depuis `src/`). |
| **V15.3.1** Verify that the application only returns the required subset of fields from a data object. For example, it… | 1 | ✅ | `toPublicUser`, `select: false` ; les admins ne reçoivent pas les données de santé. |
| **V15.3.2** Verify that where the application backend makes calls to external URLs, it is configured to not follow… | 2 | — | Pas d’appel sortant vers une URL externe pendant le service. |
| **V15.3.3** Verify that the application has countermeasures to protect against mass assignment attacks by limiting… | 2 | ✅ | `bodyData` / `queryData` (champs déclarés seulement). |
| **V15.3.4** Verify that all proxying and middleware components transfer the user's original IP address correctly using… | 2 | ✅ | IP réelle transmise par nginx, `trust proxy` = 1 nœud, utilisée pour la limitation et le journal. |
| **V15.3.5** Verify that the application explicitly ensures that variables are of the correct type and performs strict… | 2 | ✅ | TypeScript strict ; express-validator vérifie les types (`isBoolean({ strict: true })`, `isMongoId`…). |
| **V15.3.6** Verify that JavaScript code is written in a way that prevents prototype pollution, for example, by using… | 2 | 🟡 | Pas de fusion récursive d’objets fournis par l’utilisateur ; quelques objets littéraux indexés par des clés internes (audit à faire). |
| **V15.3.7** Verify that the application has defenses against HTTP parameter pollution attacks, particularly if the… | 2 | ✅ | Corps et requête lus séparément (`locations`) ; un paramètre répété donne un tableau que les validators refusent. |

### V16 — Security Logging and Error Handling

| Exigence | Niv. | État | Constat |
|---|---|---|---|
| **V16.1.1** Verify that an inventory exists documenting the logging performed at each layer of the application's… | 2 | 🟡 | Journaux recensés ici : journal d’audit (MongoDB, 2 ans), journaux PM2 et nginx sur le VPS. Durées des journaux système non fixées. |
| **V16.2.1** Verify that each log entry includes necessary metadata (such as when, where, who, what) that would allow… | 2 | ✅ | Audit : date, acteur, rôle, action, cible, IP. |
| **V16.2.2** Verify that time sources for all logging components are synchronized, and that timestamps in security… | 2 | ✅ | Dates en UTC (MongoDB). |
| **V16.2.3** Verify that the application only stores or broadcasts logs to the files and services that are documented… | 2 | ✅ | Seulement MongoDB et les fichiers du VPS. |
| **V16.2.4** Verify that logs can be read and correlated by the log processor that is in use, preferably by using a… | 2 | ✅ | Documents structurés (MongoDB), consultables dans l’admin. |
| **V16.2.5** Verify that when logging sensitive data, the application enforces logging based on the data's protection… | 2 | ✅ | Ni mot de passe, ni jeton, ni donnée de santé dans le journal (noms de champs seulement). |
| **V16.3.1** Verify that all authentication operations are logged, including successful and unsuccessful attempts.… | 2 | 🟡 | Connexions et échecs des admins et agents journalisés ; pas celles des bénéficiaires. |
| **V16.3.2** Verify that failed authorization attempts are logged. For L3, this must include logging all authorization… | 2 | ❌ | Les refus d’accès (403/404) ne sont pas journalisés. |
| **V16.3.3** Verify that the application logs the security events that are defined in the documentation and also logs… | 2 | 🟡 | Dépassements de débit non journalisés. |
| **V16.3.4** Verify that the application logs unexpected errors and security control failures such as backend TLS failures. | 2 | 🟡 | Erreurs inattendues dans les journaux PM2 ; pas d’alerte. |
| **V16.4.1** Verify that all logging components appropriately encode data to prevent log injection. | 2 | ✅ | Stockage structuré : pas d’injection de lignes. |
| **V16.4.2** Verify that logs are protected from unauthorized access and cannot be modified. | 2 | 🟡 | Journal non modifiable depuis l’API ; un accès direct à la base pourrait le modifier. |
| **V16.4.3** Verify that logs are securely transmitted to a logically separate system for analysis, detection,… | 2 | ❌ | Journaux sur le même serveur (pas de copie vers un système séparé). |
| **V16.5.1** Verify that a generic message is returned to the consumer when an unexpected or security-sensitive error… | 2 | ✅ | Message générique « Erreur interne du serveur. » ; pas de trace renvoyée. |
| **V16.5.2** Verify that the application continues to operate securely when external resource access fails, for… | 2 | ✅ | Sans SMTP : 503 explicite ; sans modèle d’IA : recherche par mots-clés. |
| **V16.5.3** Verify that the application fails gracefully and securely, including when an exception occurs, preventing… | 2 | ✅ | Les erreurs interrompent la requête (pas d’ouverture par défaut) ; échec du journal sans effet sur la sécurité de la requête. |

### V17 — WebRTC

Sans objet : Pas de WebRTC. (7 exigences, V17.1.1 à V17.3.2).


## 4. Reste à faire

Par ordre de priorité :
1. **Décider de la politique de mots de passe** (V6.2.1, V6.2.4, V6.2.12, V6.1.2). Au minimum pour les admins et agents : 8 caractères ou plus, et un refus des mots de passe les plus courants (liste à intégrer au dépôt, sans dépendance externe).
2. **Copie des sauvegardes hors du VPS, chiffrée** (NORMES.md étape 8). Le code est prêt depuis le 24/12/2026 : chiffrement AES-256-GCM, clé de chaque fichier protégée par RSA-OAEP 4096, envoi S3 signé en AWS V4. Il reste à choisir le fournisseur de stockage, puis à configurer le VPS (backend/README.md).
3. **Procédure de gestion des incidents** : [docs/procedure-incident.md](procedure-incident.md), à compléter avec les noms et les contacts.
4. **Journaliser les refus d'accès** (403, 404 sur une ressource d'autrui) et les dépassements de débit, sans donnée personnelle (V16.3.2, V16.3.3). Envoyer une copie des journaux hors du serveur (V16.4.3).
5. **Politique de rotation des secrets** (`JWT_SECRET`, clé SMTP, mot de passe Atlas) : qui, quand, comment (V11.1.1). Aujourd'hui, `JWT_SECRET` sert aussi de clé HMAC aux codes, aux liens et aux URL audio : prévoir une clé par usage, pour qu'une rotation ou une fuite n'en touche qu'un.
6. **API en HTTP** : sur `api.lahiyarouwadayaro.com`, répondre 403 au lieu de rediriger (V4.1.2), dans la configuration nginx (accès root).
7. **Sessions** : délai d'inactivité pour l'admin web (V7.3.1) ; bouton « fermer toutes les sessions » pour un admin (V7.4.5).
8. **Agents sans e-mail** : leur ajouter un e-mail, pour que tous passent par la double authentification (V6.3.4).
9. **Test d'intrusion** par un tiers indépendant, avec un accord écrit, sur un environnement de test et non sur la production.
10. Refaire cette vérification à chaque version majeure, et au moins une fois par an.
