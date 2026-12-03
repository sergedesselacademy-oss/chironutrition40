import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { isSupabaseConfigured } from './src/db/supabase.ts';
import { createApiApp } from './src/server/app.ts';
import {
  ensureTesterCodesSeeded,
  syncExpiredTesterCodes,
} from './src/server/testerCodes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = createApiApp();

  if (isSupabaseConfigured()) {
    ensureTesterCodesSeeded()
      .then(() => syncExpiredTesterCodes())
      .catch((err) => {
        const msg = err?.message || String(err || '');
        if (/invalid api key/i.test(msg)) {
          console.info(
            '[Supabase] Configuration requise : SUPABASE_SERVICE_ROLE_KEY ne correspond pas à VITE_SUPABASE_URL.'
          );
        } else if (/schema cache|does not exist/i.test(msg)) {
          console.info(
            '[Supabase] Schéma non initialisé : exécutez supabase/migrations/0001_init.sql dans Supabase.'
          );
        } else {
          console.info('[Supabase] Vérification initiale différée:', msg);
        }
      });

    setInterval(() => {
      syncExpiredTesterCodes().catch(() => {});
    }, 15 * 60 * 1000);
  } else {
    console.info(
      '[Supabase] Variables non définies : configurez VITE_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHIRONUTRITION server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
