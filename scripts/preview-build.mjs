import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guardianPreview } from './guardian-preview.mjs';

const approved = ['agent.css','agent.js','app.js','desk.css','desk.mjs','evidence.mjs','exit-evidence.mjs',
  'exit.html','identity.mjs','index.html','movement.mjs','pnlcard.js','position.js','practice.js','scout.css',
  'scout.js','style.css','text.js','vault.js','wallet.js'];

export function previewFiles(dir) {
  const files = Object.fromEntries(approved.map(f=>[f,fs.readFileSync(path.join(dir,f),'utf8')]));
  for (const f of ['meta','radar','prices','flags','backtest','decisions','config','activity']) {
    const file = 'snapshot/'+f+'.json';
    if (fs.existsSync(path.join(dir,file))) files[file] = JSON.stringify(JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')));
  }
  files['index.html'] = files['index.html'].replace('name="guardian-api" content=""','name="guardian-api" content="same-origin"');
  if (!files['index.html'].includes('name="guardian-api" content="same-origin"')) throw Error('Missing preview bridge');
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const assets = previewFiles(process.argv[2]);
  const api = process.env.GUARDIAN_API_URL;
  guardianPreview(assets,api);
  const source = 'export default (' + guardianPreview.toString() + ')(' + JSON.stringify(assets) + ',' + JSON.stringify(api) + ');\n';
  fs.writeFileSync(process.argv[3],source);
}
