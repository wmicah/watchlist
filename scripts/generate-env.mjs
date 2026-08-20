/**
 * Generates src/environments/*.ts from environment variables.
 *
 * WHY THIS EXISTS
 * ---------------
 * Angular compiles your app into static JavaScript files. There is no server
 * running at the other end, so there is no `process.env` to read at runtime --
 * by the time the code executes it is sitting in someone's browser. Any config
 * has to be baked in at BUILD time, which is what this script does.
 *
 * Locally it reads `.env`. On Vercel there is no `.env` file, so it reads the
 * environment variables you set in the Vercel dashboard instead. Same script,
 * both places.
 *
 * Runs automatically via the `prestart` / `prebuild` / `pretest` hooks in
 * package.json -- npm runs a script called `preX` before it runs `X`.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// import.meta.url is this file's location as a file:// URL. This pair of calls
// is the ES-module way of getting "the folder above this script", i.e. the
// project root, without caring where npm was invoked from.
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Minimal .env parser. Handles `KEY=value`, blank lines, `#` comments, and
 * optional surrounding quotes. Deliberately not a dependency -- it is 15 lines
 * and pulling in a package for it is not worth the supply chain.
 */
function readEnvFile(path) {
  if (!existsSync(path)) return {};

  const result = {};
  for (const rawLine of readFileSync(path, 'utf8').split('\n')) {
    const line = rawLine.trim();

    // Skip blanks and comments.
    if (!line || line.startsWith('#')) continue;

    // Split on the FIRST '=' only, so values containing '=' survive intact
    // (base64 and JWT strings very often end in '=' padding).
    const eq = line.indexOf('=');
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    // Strip one matching pair of surrounding quotes, if present.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    result[key] = value;
  }
  return result;
}

// .env first, then real environment variables on top. That ordering means
// Vercel's dashboard values win in CI, and your .env works locally where no
// such variables are set.
const fileVars = readEnvFile(join(projectRoot, '.env'));
const env = { ...fileVars, ...process.env };

const REQUIRED = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
const missing = REQUIRED.filter((key) => !env[key]);

if (missing.length > 0) {
  console.error(`
  Missing required environment variable(s): ${missing.join(', ')}

  Locally:  open .env and fill them in (see .env.example).
            Supabase dashboard -> Project Settings -> Data API.

  Vercel:   Project Settings -> Environment Variables.
`);
  // A non-zero exit code stops npm from continuing on to the build. Failing
  // here with a readable message beats building successfully and then getting
  // "supabaseUrl is required" thrown at you from inside a minified bundle.
  process.exit(1);
}

/**
 * Builds the file contents. JSON.stringify is doing real work here: it wraps
 * the value in quotes AND escapes anything that would break out of the string
 * literal. Never hand-roll `'` + value + `'` when generating code.
 */
function environmentFile(isProduction) {
  return `// GENERATED FILE -- DO NOT EDIT.
// Written by scripts/generate-env.mjs from .env (or Vercel's env vars).
// Edit .env instead; your changes here are overwritten on every build.

export const environment = {
  production: ${isProduction},
  supabaseUrl: ${JSON.stringify(env['SUPABASE_URL'])},
  supabaseAnonKey: ${JSON.stringify(env['SUPABASE_ANON_KEY'])},
};
`;
}

const outputDir = join(projectRoot, 'src', 'environments');
mkdirSync(outputDir, { recursive: true });

// environment.ts is used by production builds; angular.json swaps in
// environment.development.ts for `ng serve`. Both get the same credentials --
// only the `production` flag differs. If you ever want a separate throwaway
// database for development, add SUPABASE_URL_DEV to .env and read it here.
writeFileSync(join(outputDir, 'environment.ts'), environmentFile(true));
writeFileSync(join(outputDir, 'environment.development.ts'), environmentFile(false));

console.log('Wrote src/environments/environment{,.development}.ts');
