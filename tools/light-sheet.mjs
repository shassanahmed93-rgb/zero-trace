// contact sheet of shots: node tools/light-sheet.mjs out.png a.png b.png ...
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const [out, ...f] = process.argv.slice(2); const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', defaultViewport: { width: 1600, height: Math.ceil(f.length / 2) * 452 } });
const p = await b.newPage(); await p.setContent('<body style="margin:0;font-size:0;background:#000">' + f.map(x => `<img style="width:798px;margin:1px" src="data:image/png;base64,${fs.readFileSync(x).toString('base64')}">`).join('')); await p.screenshot({ path: out }); await b.close();
