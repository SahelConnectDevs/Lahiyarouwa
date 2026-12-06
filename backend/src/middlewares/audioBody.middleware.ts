import express from 'express';

import { MAX_VOICE_BYTES, VOICE_MIME_TYPES } from '../services/voice.service';

/** Corps brut audio jusqu'à [limit] octets (voir [audioBody]). */
export const audioBodyUpTo = (limit: number) =>
  express.raw({
    type: (req) =>
      VOICE_MIME_TYPES.includes(
        String(req.headers['content-type'] ?? '')
          .split(';')[0]!
          .trim(),
      ),
    limit,
  });

/**
 * Corps brut d'un message vocal (audio/*), jusqu'à 2 Mo. Le reste de l'API
 * n'accepte que du JSON de 100 Ko : seules les routes des messages vocaux
 * utilisent ce parseur (et nginx doit autoriser cette taille sur ces routes).
 */
export const audioBody = audioBodyUpTo(MAX_VOICE_BYTES);
