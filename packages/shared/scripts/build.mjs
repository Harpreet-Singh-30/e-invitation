import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tscCandidates = [
  path.join(rootDir, 'node_modules/typescript/bin/tsc'),
  path.join(rootDir, '../../node_modules/typescript/bin/tsc'),
  path.join(rootDir, '../../server/node_modules/typescript/bin/tsc'),
  path.join(rootDir, '../../web/node_modules/typescript/bin/tsc'),
];
const tscBin = tscCandidates.find((candidate) => fs.existsSync(candidate));
if (!tscBin) {
  throw new Error('Could not locate TypeScript compiler binary for @invitehub/shared build');
}

for (const cfg of ['tsconfig.cjs.json', 'tsconfig.esm.json', 'tsconfig.types.json']) {
  execFileSync(process.execPath, [tscBin, '-p', cfg], { cwd: rootDir, stdio: 'inherit' });
}

fs.writeFileSync(path.join(rootDir, 'dist/cjs/package.json'), JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
fs.writeFileSync(path.join(rootDir, 'dist/esm/package.json'), JSON.stringify({ type: 'module' }, null, 2) + '\n');

