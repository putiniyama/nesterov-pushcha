import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const html = readFileSync('dist/index.html','utf8');
const [tag,path] = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)"><\/script>/);
const assets = {};
const bundle = readFileSync('dist/'+path,'utf8');
for(const name of readdirSync('dist/art').filter(n=>/\.(png|jpg)$/.test(n))){
  if(!bundle.includes('"'+name.slice(0,-4)+'"')&&name!=='night-ponds.png')continue;
  assets[name.slice(0,-4)] = [name.endsWith('.jpg')?'image/jpeg':'image/png',readFileSync('dist/art/'+name,'base64')];
}
const font = readFileSync('dist/fonts/Cairopixel.ttf','base64');
const license = readFileSync('dist/fonts/OFL.txt','utf8');
const js = bundle
  .replace('"./art/night-ponds.png"','embeddedArt["night-ponds"]')
  .replace(/"\.\/art\/"\+(\w+)\+"\.(?:png|jpg)"/g,'embeddedArt[$1]')
  .replace(/url\(\.\/fonts\/\$\{\w+\}\)/,'url(data:font/ttf;base64,'+font+')');
if(js.includes('./art/') || js.includes('./fonts/')) throw Error('Unresolved asset');
const source = `const embeddedArt=${JSON.stringify(assets)};
for (const key of Object.keys(embeddedArt)) {
 const [type,data] = embeddedArt[key];
 const bytes = Uint8Array.from(atob(data), c=>c.charCodeAt(0));
 embeddedArt[key]=URL.createObjectURL(new Blob([bytes],{type}));
}
${js}`;
writeFileSync(process.argv[2] || 'dist/game.html',html.replace(tag,()=>`<!-- ${license} -->\n<script type="module">${source.replace(/<\/script/gi,'<\\/script')}</script>`));
