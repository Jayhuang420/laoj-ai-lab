// 目前以 scripts/generate-og-image.py 為準（同時輸出 og-image.jpg 與 og-image.png）。
// 這支需要另外安裝 puppeteer，而且只會輸出 png；留著當備用。
import puppeteer from 'puppeteer';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(__dirname, 'generate-og-image.html');
const outputPath = path.join(__dirname, '..', 'public', 'og-image.png');

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0' });
await page.screenshot({ path: outputPath, type: 'png' });
await browser.close();
console.log(`✅ og-image.png generated at: ${outputPath}`);
