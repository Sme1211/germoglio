// Disegna l'icona di Windows da web/icona.svg: npx electron prova/icone.cjs
const { app, BrowserWindow } = require('electron');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
app.whenReady().then(async () => {
  const svg = readFileSync(join(__dirname, '../../../giochi-server/web/icona.svg'), 'utf8').replace('<svg ', '<svg width="256" height="256" ');
  const w = new BrowserWindow({ show: false });
  await w.loadURL('data:text/html,<p>');
  const images = await w.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(${JSON.stringify(svg)});await i.decode();
    return ${JSON.stringify(SIZES)}.map(s=>{const c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,s,s);return c.toDataURL('image/png').split(',')[1]})})()`);
  const png = images.map((b) => Buffer.from(b, 'base64'));
  const head = Buffer.alloc(6 + 16 * png.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(png.length, 4);
  let at = head.length;
  png.forEach((p, i) => {
    const o = 6 + 16 * i;
    head[o] = head[o + 1] = SIZES[i] % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(p.length, o + 8); head.writeUInt32LE(at, o + 12); at += p.length;
  });
  writeFileSync(join(__dirname, '../risorse/germoglio.ico'), Buffer.concat([head, ...png]));
  app.quit();
});
