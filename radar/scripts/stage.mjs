// Call with an existing static site release directory, never a source checkout.
import {cp,readFile,writeFile,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const target=process.argv[2];if(!target)throw Error('Anna FastFishingin julkaisuhakemisto.');
const root=resolve(target),home=join(root,'index.html');
const html=await readFile(home,'utf8');
if(!html.includes('id="kelimittari"'))throw Error('Kohde ei ole FastFishingin julkaisuhakemisto.');
const anchor='<h1>Kalakeli nyt</h1>',link='<p><a href="/tutka/">Avaa AI-Syöntitutka ja Kalapäiväkirja 2.0</a></p>';
if(!html.includes(anchor)&&!html.includes(link))throw Error('Etusivun kiinnityskohta muuttui.');
await access('out/sw.js');
await cp('out',join(root,'tutka'),{recursive:true});
if(!html.includes(link))await writeFile(home,html.replace(anchor,anchor+'\n      '+link));
