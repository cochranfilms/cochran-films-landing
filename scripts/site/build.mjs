/**
 * Bundles Flare, the scenes, and Byte and The Operator into public/js. The first two use Three.js, so it goes into one file of its own that they share.
 *   node build.mjs
 */
import { build } from 'esbuild';
import { readdirSync, statSync, unlinkSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gzipSync } from 'node:zlib';

const out = new URL('../../public/js/', import.meta.url);
const { metafile } = await build({
  absWorkingDir: new URL('.', import.meta.url).pathname,
  entryPoints: { cue: 'cue/index.js', scenes: 'scenes/index.js', companions: 'companions/index.ts' },
  bundle: true, minify: true, format: 'esm', target: 'es2020', splitting: true, chunkNames: 'three-[hash]', outdir: out.pathname, metafile: true, legalComments: 'none',
});
const made = Object.keys(metafile.outputs).map((f) => basename(f));
// Last build's Three file is only in the way. Nothing else in the folder starts with three-.
for (const f of readdirSync(out)) if (/^three-[A-Z0-9]{8}\.js$/.test(f) && !made.includes(f)) unlinkSync(new URL(f, out));
for (const f of made) console.log(f.padEnd(20), `${(statSync(new URL(f, out)).size / 1024).toFixed(0)} KB`.padStart(8), `${(gzipSync(readFileSync(new URL(f, out)), { level: 9 }).length / 1024).toFixed(1)} KB gzipped`.padStart(20));
