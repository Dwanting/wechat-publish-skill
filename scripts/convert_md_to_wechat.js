#!/usr/bin/env node
/**
 * Convert Markdown to WeChat-style HTML with multi-theme support.
 *
 * Themes: default (Claude风) | chengyun (橙韵)
 *
 * Usage:
 *   node convert_md_to_wechat.js <input.md> <output.html> [options]
 *
 * Options:
 *   --title    "Article Title"
 *   --subtitle "Subtitle"
 *   --author   "Author Name"
 *   --tag      "分类标签"
 *   --theme    "chengyun"       Theme: default | chengyun
 *   --color    "#HEX"           Custom primary color (HSL-derived)
 *   --images   img1.jpg,img2.jpg
 *   --anchors  "text1|||text2"
 *   --captions "cap1|||cap2"
 *   --style    style.json
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
function getArg(flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
}
const positional = args.filter((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--')));
const inputFile = positional[0];
const outputFile = positional[1];

const titleOverride    = getArg('--title');
const subtitleOverride = getArg('--subtitle');
const authorOverride  = getArg('--author');
const tagOverride     = getArg('--tag');
const themeArg        = getArg('--theme') || 'default';
const colorArg        = getArg('--color');
const imagesArg       = getArg('--images');
const anchorsArg      = getArg('--anchors');
const captionsArg      = getArg('--captions');
const styleArg        = getArg('--style');
const accountArg      = getArg('--account') || '小豆AI记';
const accountDescArg  = getArg('--account-desc') || '如果你也对AI技术能力、实用技巧、提效工具感兴趣的话欢迎关注我的公众号『小豆AI记』，纯唠嗑式分享一枚不会写代码的产品经理早期驯服AI及各种被技术捶打的经历和感悟～';
const h3styleArg     = getArg('--h3style') || 'pill';

if (!inputFile) {
  console.error('Usage: node convert_md_to_wechat.js <input.md> [output.html] [--theme default|chengyun] [--color #HEX] [--title ...] [--subtitle ...] [--author ...] [--tag ...] [--images ...] [--anchors ...] [--captions ...]');
  process.exit(1);
}

// ---------- Color utils ----------
function hslToHex(h, s, l) {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
function hexToHsl(hex) {
  let r = parseInt(hex.slice(1,3),16)/255, g = parseInt(hex.slice(3,5),16)/255, b = parseInt(hex.slice(5,7),16)/255;
  const max = Math.max(r,g,b), min = Math.min(r,g,b);
  let h, s, l = (max+min)/2;
  if (max === min) { h = s = 0; }
  else { const d = max - min; s = l > 0.5 ? d/(2-max-min) : d/(max+min); switch(max) { case r: h=((g-b)/d+(g<b?6:0))/6; break; case g: h=((b-r)/d+2)/6; break; case b: h=((r-g)/d+4)/6; break; } }
  return [Math.round(h*360), Math.round(s*100), Math.round(l*100)];
}
function derivePalette(hex) {
  const [h,s,l] = hexToHsl(hex);
  return {
    primary:     hex,
    primaryDark: hslToHex(h, s, Math.max(0,l-15)),
    primaryLight:hslToHex(h, s, Math.min(100,l+10)),
    accent:      hslToHex(h, Math.min(100,s+5), Math.max(0,l-10)),
    deepText:    hslToHex(h, s, Math.max(0,l-45)),
    bgPage:      hslToHex(h, Math.max(0,s-60), 97),
    bgQLight:    hslToHex(h, Math.max(0,s-50), 96),
    bgQDark:     hslToHex(h, Math.max(0,s-40), 91),
    textBody:    hslToHex(h, Math.min(100,s+30), Math.max(0,l-25)),
    textTitle:   hslToHex(h, Math.min(100,s+20), Math.max(0,l-40)),
    textMuted:   hslToHex(h, Math.min(100,s+20), Math.max(0,l+30)),
    tagBg:       hslToHex(h, s, 70) + '33',
  };
}
function rgbHex(hex) {
  return `${parseInt(hex.slice(1,3),16)}, ${parseInt(hex.slice(3,5),16)}, ${parseInt(hex.slice(5,7),16)}`;
}

// ---------- Load style config ----------
const themeMap = {
  default:  path.join(__dirname, '..', 'assets', 'default-style.json'),
  chengyun: path.join(__dirname, '..', 'assets', 'chengyun-style.json'),
};
let cfg = {};
const themePath = themeMap[themeArg] || themeMap.default;
if (fs.existsSync(themePath)) cfg = JSON.parse(fs.readFileSync(themePath, 'utf8'));
if (styleArg && fs.existsSync(styleArg)) {
  const c = JSON.parse(fs.readFileSync(styleArg, 'utf8'));
  for (const k of Object.keys(c)) { if (!k.startsWith('_')) cfg[k] = {...(cfg[k]||{}), ...c[k]}; }
}

// Apply color override
if (colorArg && /^#[0-9a-fA-F]{6}$/.test(colorArg)) {
  const p = derivePalette(colorArg);
  cfg.primary= p.primary; cfg.primaryDark=p.primaryDark; cfg.primaryLight=p.primaryLight;
  cfg.accent=p.accent; cfg.deepText=p.deepText; cfg.bgPage=p.bgPage;
  cfg.bgQLight=p.bgQLight; cfg.bgQDark=p.bgQDark;
  cfg.textBody=p.textBody; cfg.textTitle=p.textTitle; cfg.textMuted=p.textMuted;
  cfg.tagBg=p.tagBg;
  if (cfg.blockquote) {
    cfg.blockquote.borderLeft=`5px solid ${p.accent}`;
    cfg.blockquote.textColor=p.deepText;
    cfg.blockquote.bgGradient=`linear-gradient(135deg, ${p.bgQLight} 0%, ${p.bgQDark} 100%)`;
  }
  if (cfg.hr) {
    cfg.hr.lineColor=`rgba(${rgbHex(p.accent)}, 0.6)`;
    cfg.hr.gradient=`linear-gradient(90deg, transparent, rgba(${rgbHex(p.accent)}, 0.6), transparent)`;
  }
  if (cfg.sectionNumber) {
    cfg.sectionNumber.gradient=`linear-gradient(135deg, ${p.accent} 0%, ${p.primaryDark} 100%)`;
  }
  if (cfg.headerGradient !== undefined) {
    cfg.headerGradient=`linear-gradient(135deg, ${p.primary} 0%, ${p.primaryDark} 100%)`;
  }
}

// Style shortcuts
const pc  = cfg.paragraph   || {};
const hc2 = cfg.h2           || {};
const hc3 = cfg.h3           || {};
const bq  = cfg.blockquote  || {};
const li  = cfg.list         || {};
const hrc = cfg.hr           || {};
const ic  = cfg.imageCaption || {};
const sn  = cfg.sectionNumber|| {};

const CN_NUMS = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三'];
const BOLD_OPEN='\u0001', BOLD_CLOSE='\u0002', CODE_OPEN='\u0003', CODE_CLOSE='\u0004';

function buildContent(text, baseStyle) {
  const result = [], remaining = text;
  let i = 0, bIdx, cIdx, nextIdx, nextType;
  while (i < remaining.length) {
    bIdx = remaining.indexOf(BOLD_OPEN); cIdx = remaining.indexOf(CODE_OPEN);
    if (bIdx >= 0 && (cIdx < 0 || bIdx < cIdx)) { nextIdx=bIdx; nextType='bold'; }
    else if (cIdx >= 0) { nextIdx=cIdx; nextType='code'; }
    else { if (remaining.substring(i)) result.push(`<span style="${baseStyle}">${remaining.substring(i)}</span>`); break; }
    if (nextIdx > i) result.push(`<span style="${baseStyle}">${remaining.substring(i, nextIdx)}</span>`);
    if (nextType === 'bold') {
      const end = remaining.indexOf(BOLD_CLOSE, nextIdx);
      if (end===-1) { result.push(`<span style="${baseStyle}">${remaining.substring(nextIdx+1)}</span>`); break; }
      result.push(`<strong style="color:${cfg.accent||'#d97706'};font-weight:bold;">${remaining.substring(nextIdx+1,end)}</strong>`);
      i = end+1;
    } else {
      const end = remaining.indexOf(CODE_CLOSE, nextIdx);
      if (end===-1) { result.push(`<span style="${baseStyle}">${remaining.substring(nextIdx+1)}</span>`); break; }
      result.push(`<code style="background:${cfg.bgQLight||'#fef3c7'};color:${cfg.deepText||'#78350f'};padding:2px 6px;border-radius:4px;font-family:Menlo,Monaco,Consolas,monospace;font-size:13px;">${remaining.substring(nextIdx+1,end)}</code>`);
      i = end+1;
    }
  }
  return result.join('');
}

function processInline(text) {
  return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.+?)\*\*/g, BOLD_OPEN+'$1'+BOLD_CLOSE)
    .replace(/`([^`]+)`/g, CODE_OPEN+'$1'+CODE_CLOSE)
    .replace(/(?:^|(?<=\s))_([^_]+?)_(?:$|(?=[\s，。、；：！？]))/g, '$1');
}

function countWords(text) {
  const plain = text.replace(/^#+\s/gm,'').replace(/\*\*/g,'').replace(/`[^`]+`/g,'').replace(/^[->\s]*/gm,'').replace(/^---$/gm,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1');
  const cjk = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)||[]).length;
  const nonCjk = plain.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g,' ').split(/\s+/).filter(w=>w.length>0).length;
  return cjk + nonCjk;
}

// Parse markdown
const md = fs.readFileSync(inputFile, 'utf8');
const wordCount = countWords(md);
const readingMinutes = Math.max(1, Math.ceil(wordCount / 400));

function xField(key, alt) {
  const m = md.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return m ? m[1].trim() : alt || null;
}

const title    = titleOverride || xField('title') || xField('标题') || '';
const subtitle = xField('subtitle') || xField('副标题') || subtitleOverride || '';
const author   = xField('author') || xField('作者') || authorOverride || '小豆子';
const tag      = xField('tag') || xField('category') || xField('分类') || tagOverride || '';

const lines = md.split('\n');
const blocks = [];
let i = 0;
while (i < lines.length) {
  const line = lines[i].trim();
  if (!line || line === '---') { i++; continue; }
  if (line.startsWith('# ') && !line.startsWith('## ')) { i++; continue; }
  if (line.startsWith('## ') && !line.startsWith('### ')) { blocks.push({t:'h2',text:line.replace(/^## /,'').replace(/\*\*/g,'')}); i++; continue; }
  if (line.startsWith('### ')) { blocks.push({t:'h3',text:line.replace(/^### /,'').replace(/\*\*/g,'')}); i++; continue; }
  if (line.startsWith('> ')) { let qt=line.replace(/^> /,''); while(i+1<lines.length&&lines[i+1].trim().startsWith('> ')){i++;qt+='\n'+lines[i].trim().replace(/^> /,'');} blocks.push({t:'blockquote',text:qt}); i++; continue; }
  if (line.startsWith('- ')) { let lt=line.replace(/^- /,''); while(i+1<lines.length&&lines[i+1].trim()!==''&&!lines[i+1].trim().startsWith('- ')&&!lines[i+1].trim().startsWith('#')&&!lines[i+1].trim().startsWith('>')&&lines[i+1].trim()!=='---'){i++;lt+='\n'+lines[i].trim();} blocks.push({t:'list',text:lt}); i++; continue; }
  let pt = line;
  while (i+1<lines.length&&lines[i+1].trim()!==''&&!lines[i+1].trim().startsWith('#')&&!lines[i+1].trim().startsWith('>')&&!lines[i+1].trim().startsWith('- ')&&lines[i+1].trim()!=='---'){i++;pt+='\n'+lines[i].trim();}
  blocks.push({t:'p',text:pt});
  i++;
}

// ---------- Body builders ----------
let sectionCounter = 0;

// Returns { header, bodyContent, footer }
// Simple clean version: NO gradient header, NO white card
// js_content contains ONLY: p, ul, blockquote, pill-headings
// header: empty
// bodyContent: plain paragraphs + pill headings (p tags with bg)
// footer: follow card only
function buildChengyunParts() {
  sectionCounter = 0;
  const accent=cfg.accent||'#d97706', bgQLight=cfg.bgQLight||'#fff9e6', bgQDark=cfg.bgQDark||'#fef3c7';
  const textBody=cfg.textBody||'#4a4a4a', textTitle=cfg.textTitle||'#1a1a1a';
  const bqGrad=bq.bgGradient||`linear-gradient(135deg,${bgQLight},${bgQDark})`;
  const bqBorderLeft=bq.borderLeft||`5px solid ${accent}`;
  const bqTextColor=bq.textColor||'#78350f', bqPad=bq.padding||'20px 24px', bqRadius=bq.borderRadius||'16px';
  const bqFontSize=bq.fontSize||'14px', bqLH=bq.lineHeight||'2', bqLS=bq.letterSpacing||'0.3px';
  const pFS=pc.fontSize||'15px', pLH=pc.lineHeight||'2', pLS=pc.letterSpacing||'0.3px', pColor=pc.color||textBody;
  const pMargin=pc.margin||'0 0 16px 0', pTA=pc.textAlign||'justify';
  const liFS=li.fontSize||'15px', liLH=li.lineHeight||'2';

  const bodyParts = [];

  for (const blk of blocks) {
    if (blk.t==='h2' || blk.t==='h3') {
      const t = processInline(blk.text);
      if (h3styleArg === 'pill') {
        // Pill style: p with gradient background
        bodyParts.push(`<p style="font-size:${blk.t==='h2'?'17px':'15px'};font-weight:bold;color:${accent};background:linear-gradient(135deg,${bgQLight},${bgQDark});padding:8px 20px;border-radius:20px;margin:24px 0 16px;display:inline-block;">${t}</p>`);
      } else if (h3styleArg === 'underline') {
        bodyParts.push(`<p style="font-size:${blk.t==='h2'?'17px':'15px'};font-weight:bold;color:${textTitle};padding-bottom:4px;border-bottom:2px solid ${accent};margin:24px 0 16px;">${t}</p>`);
      } else {
        // line/dot style
        bodyParts.push(`<p style="font-size:${blk.t==='h2'?'17px':'15px'};font-weight:bold;color:${textTitle};text-align:center;margin:24px 0 8px;">${t}</p><p style="text-align:center;margin:0 0 20px;"><span style="display:inline-block;width:32px;height:3px;background:${accent};border-radius:2px;opacity:0.7;"></span></p>`);
      }
    } else if (blk.t==='blockquote') {
      const t = processInline(blk.text);
      bodyParts.push(`<p style="background:${bqGrad};border-left:${bqBorderLeft};border-radius:${bqRadius};padding:${bqPad};margin:0 0 18px;font-size:${bqFontSize};color:${bqTextColor};line-height:${bqLH};letter-spacing:${bqLS};">${t}</p>`);
    } else if (blk.t==='list') {
      const items = blk.text.split('\n').filter(l=>l.trim());
      bodyParts.push(`<ul style="margin:0 0 16px;padding-left:20px;">`);
      for (const item of items) {
        const t = processInline(item.replace(/^-\s*/,''));
        bodyParts.push(`<li style="margin-bottom:8px;font-size:${liFS};color:${textBody};line-height:${liLH};">${buildContent('\u2022 '+t, `font-size:${liFS};color:${textBody};line-height:${liLH};`)}</li>`);
      }
      bodyParts.push(`</ul>`);
    } else if (blk.t==='p') {
      const t = processInline(blk.text);
      bodyParts.push(`<p style="font-size:${pFS};color:${pColor};line-height:${pLH};letter-spacing:${pLS};text-align:${pTA};margin:${pMargin};">${buildContent(t, `font-size:${pFS};color:${pColor};line-height:${pLH};letter-spacing:${pLS};`)}</p>`);
    }
  }

  return {
    header: '',
    content: bodyParts.join('\n'),
    footer: `<section style="margin:32px 0 0;padding:24px;background:#f5f5f5;border-radius:12px;"><p style="margin:0;font-size:14px;color:#666;line-height:1.8;">${accountDescArg}</p></section>`
  };
}


function defaultBody() {
  const O = [];
  const textBody = cfg.textBody || '#4a4a4a';
  let firstP = true;
  const pFS=pc.fontSize||'15px', pLH=pc.lineHeight||'1.75', pColor=pc.color||textBody;
  const pMargin=firstP?(pc.firstMargin||'0 8px 1em'):(pc.margin||'1em 8px');
  const h2FS=hc2.fontSize||'16px', h2Bold=hc2.fontWeight||'bold', h2Color=hc2.color||'rgba(0,0,0,0.9)', h2Align=hc2.textAlign||'center', h2Margin=(()=>firstP?'0 8px 0.6em;':(hc2.margin||'2em 8px 0.8em'))();
  const h3FS=hc3.fontSize||'15px', h3Bold=hc3.fontWeight||'bold', h3Color=hc3.color||'rgba(0,0,0,0.9)', h3Margin=hc3.margin||'1.6em 8px 0.5em';
  const bqMargin=bq.margin||'1em 8px', bqPL=bq.paddingLeft||'12px', bqBL=bq.borderLeft||'3px solid rgba(0,0,0,0.12)', bqColor=bq.textColor||'rgba(0,0,0,0.5)', bqFS=bq.fontSize||'15px';
  const liFS=li.fontSize||'15px';

  O.push(`<div class="article-header">`);
  O.push(`<h1 class="article-title">${title}</h1>`);
  if (author) O.push(`<div class="meta-info"><span class="original-tag">Original</span><span>${author}</span></div>`);
  O.push(`<p style="margin:0 8px 1em;font-size:14px;color:rgba(0,0,0,0.4);">全文约 ${wordCount} 字，阅读需 ${readingMinutes} 分钟。</p>`);
  O.push(`</div>`);
  O.push(`<div id="js_content" class="rich_media_content">`);

  for (const blk of blocks) {
    if (blk.t==='h2') {
      const t = processInline(blk.text);
      const m = firstP ? '0 8px 0.6em;' : (hc2.margin||'2em 8px 0.8em');
      O.push(`<p style="font-size:${h2FS};font-weight:${h2Bold};text-align:${h2Align};margin:${m}"><span style="font-size:${h2FS};font-weight:${h2Bold};color:${h2Color}">${t}</span></p>`);
      firstP = false;
    } else if (blk.t==='h3') {
      const t = processInline(blk.text);
      O.push(`<p style="font-size:${h3FS};font-weight:${h3Bold};color:${h3Color};line-height:1.75;margin:${h3Margin}">${t}</p>`);
    } else if (blk.t==='blockquote') {
      const t = processInline(blk.text);
      O.push(`<p style="margin:${bqMargin};padding-left:${bqPL};border-left:${bqBL};color:${bqColor};font-size:${bqFS};line-height:1.75;">${t}</p>`);
    } else if (blk.t==='list') {
      const items = blk.text.split('\n').filter(l=>l.trim());
      O.push(`<ul style="margin:1em 8px;padding-left:20px;">`);
      for (const item of items) {
        const t = processInline(item.replace(/^-\s*/,''));
        O.push(`<li style="margin-bottom:8px;font-size:${liFS};color:${textBody};line-height:1.75;">${buildContent('\u2022 '+t, `font-size:${liFS};color:${textBody};line-height:1.75;`)}</li>`);
      }
      O.push(`</ul>`);
    } else if (blk.t==='p') {
      const t = processInline(blk.text);
      const m = firstP ? (pc.firstMargin||'0 8px 1em') : (pc.margin||'1em 8px');
      O.push(`<p style="font-size:${pFS};color:${pColor};line-height:${pLH};margin:${m}">${buildContent(t, `font-size:${pFS};color:${pColor};line-height:${pLH};`)}</p>`);
      firstP = false;
    }
  }
  O.push(`</div>`);
  return O.join('\n');
}

// ---------- Image handling ----------
const imageFiles = imagesArg ? imagesArg.split(',') : [];
const anchors    = anchorsArg ? anchorsArg.split('|||') : [];
const captions   = captionsArg ? captionsArg.split('|||') : [];

function chengyunImgTag(src, caption) {
  const cs = `font-size:${ic.fontSize||'12px'};color:${ic.color||'rgb(136,136,136)'};font-style:${ic.fontStyle||'italic'};text-align:center;line-height:1.4;margin:0 8px;`;
  return `<section style="text-align:center;margin:16px 0;"><img src="${src}" style="width:100%;height:auto!important;border-radius:8px;display:block;" alt="配图">${caption?`<p style="${cs}">${caption}</p>`:''}</section>`;
}

function chengyunImgPlaceholder(num, caption) {
  const cs = `font-size:${ic.fontSize||'12px'};color:${ic.color||'rgb(136,136,136)'};font-style:${ic.fontStyle||'italic'};text-align:center;line-height:1.4;margin:0 8px;`;
  const bdColor = cfg.accent||'#d97706';
  return `<table style="width:100%;margin:16px 0;border-collapse:separate;border-spacing:0;border-radius:8px;overflow:hidden;">
<tr><td style="background-color:${cfg.bgQLight||'#fff9e6'};border:1px solid ${bdColor};color:${bdColor};padding:20px 16px;text-align:center;font-weight:bold;font-size:14px;border-radius:8px;">
&#x2B06; 插入图片 ${num}${caption?`（${caption}）`:''}
</td></tr></table>` + (caption ? `\n<p style="${cs}">${caption}</p>` : '');
}

function insertImages(html) {
  if (!anchors.length) return html;
  let result = html;
  for (let j = 0; j < anchors.length; j++) {
    if (!anchors[j]) continue;
    const imgHtml = (imageFiles[j] && fs.existsSync(imageFiles[j]))
      ? chengyunImgTag(`data:image/${path.extname(imageFiles[j]).slice(1)||'jpeg'};base64,${fs.readFileSync(imageFiles[j]).toString('base64')}`, captions[j]||'')
      : chengyunImgPlaceholder(String(j+1).padStart(2,'0'), captions[j]||'');
    result = result.replace(anchors[j], anchors[j] + '\n' + imgHtml);
  }
  return result;
}

// ---------- Build ----------
const isChengyun = themeArg === 'chengyun';
const { header, content: rawBody, footer } = isChengyun ? buildChengyunParts() : { header: '', content: defaultBody(), footer: '' };
const bodyFull = insertImages(rawBody);
const bodyText = insertImages(rawBody);
const finalTitle = titleOverride || title || 'Untitled';

// ---------- HTML page ----------
function chengyunPage(body) {
  const primary=cfg.primary||'#fb923c', primaryDark=cfg.primaryDark||'#ea580c';
  const pageBg=cfg.bgPage||'#E5E5E5', contentWidth=cfg.contentWidth||'677px';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${finalTitle}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:${pageBg};font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",Arial,sans-serif;-webkit-font-smoothing:antialiased}
.page-wrap{max-width:${contentWidth};margin:0 auto;padding:20px 0}
.copy-bar{position:sticky;top:0;z-index:100;background:rgba(255,255,255,.95);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid rgba(0,0,0,.06);padding:12px 24px;display:flex;align-items:center;justify-content:space-between;border-radius:8px 8px 0 0}
.copy-bar .lbl{font-size:13px;color:rgba(0,0,0,.4)}
.copy-bar .hint{font-size:11px;color:rgba(0,0,0,.25)}
.copy-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 20px;background:linear-gradient(135deg,${primary} 0%,${primaryDark} 100%);color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer;transition:all .2s;font-family:inherit}
.copy-btn:hover{opacity:0.9}
.copy-btn.copied{background:#333}
.copy-btn svg{width:16px;height:16px;fill:currentColor}
.article-card{background:#fff;border-radius:0 0 8px 8px;overflow:hidden}
.toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(.8);background:rgba(0,0,0,.7);color:#fff;padding:14px 24px;border-radius:8px;font-size:14px;opacity:0;transition:all .3s;pointer-events:none;z-index:999}
.toast.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
</style>
</head>
<body>
<div class="page-wrap">
  <div class="copy-bar">
    <div><div class="lbl">\u5fae\u4fe1\u516c\u4f17\u53f7\u6392\u7248</div><div class="hint">\u6d59\u97cb\u98ce\u683c &middot; \u4e00\u952e\u590d\u5236\u540e\u7c98\u8d34\u5230\u7f16\u8f91\u5668</div></div>
    <button class="copy-btn" onclick="copyArticle()">\u300c\u4e00\u952e\u590d\u5236\u300d</button>
  </div>
  <div class="article-card">
${header}
    <div class="rich_media_content" id="js_content">
${body}
    </div>
${footer}
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
async function copyArticle(){var c=document.getElementById("js_content"),b=document.querySelector(".copy-btn");try{var h=c.innerHTML,bl=new Blob([h],{type:"text/html"}),tb=new Blob([c.innerText],{type:"text/plain"});await navigator.clipboard.write([new ClipboardItem({"text/html":bl,"text/plain":tb})]);b.classList.add("copied");b.textContent="\u2713 \u5df2\u590d\u5236";showToast("\u5df2\u590d\u5236\uff01\u8bf7\u6253\u5f00\u5fae\u4fe1\u7f16\u8f91\u5668\u7c98\u8d34");setTimeout(function(){b.classList.remove("copied");b.textContent="\u300c\u4e00\u952e\u590d\u5236\u300d"},3000);}catch(e){try{var r=document.createRange();var d=document.createElement("div");d.style.cssText="position:fixed;left:-9999px";d.appendChild(c.cloneNode(true));document.body.appendChild(d);r.selectNodeContents(d);window.getSelection().removeAllRanges();window.getSelection().addRange(r);document.execCommand("copy");window.getSelection().removeAllRanges();document.body.removeChild(d);b.classList.add("copied");b.textContent="\u2713 \u5df2\u590d\u5236";showToast("\u5df2\u590d\u5236");setTimeout(function(){b.classList.remove("copied");b.textContent="\u300c\u4e00\u952e\u590d\u5236\u300d"},3000);}catch(e2){showToast("\u590d\u5236\u5931\u8d25\uff0c\u8bf7\u624b\u52a8\u590d\u5236")}}}
function showToast(m){var t=document.getElementById("toast");t.textContent=m;t.classList.add("show");setTimeout(function(){t.classList.remove("show")},2800);}
</script>
</body>
</html>`;
}


function defaultPage(body) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${finalTitle}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#ededed;font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",Arial,sans-serif;-webkit-font-smoothing:antialiased}
.page-wrapper{max-width:780px;margin:0 auto;padding:20px 0}
.copy-bar{position:sticky;top:0;z-index:100;background:rgba(255,255,255,.95);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid rgba(0,0,0,.06);padding:12px 24px;display:flex;align-items:center;justify-content:space-between;border-radius:8px 8px 0 0}
.copy-bar .info{display:flex;flex-direction:column;gap:2px}
.copy-bar .label{font-size:13px;color:rgba(0,0,0,.4)}
.copy-bar .hint{font-size:11px;color:rgba(0,0,0,.25)}
.copy-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 20px;background:#07c160;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer;transition:all .2s;font-family:inherit}
.copy-btn:hover{background:#06ad56}
.copy-btn.copied{background:#333}
.copy-btn svg{width:16px;height:16px;fill:currentColor}
.article-card{background:#fff;border-radius:0 0 8px 8px;overflow:hidden}
.article-header{padding:24px 24px 0 24px}
.article-title{font-size:22px;font-weight:500;line-height:1.4;color:rgba(0,0,0,.9);margin-bottom:14px;word-break:break-word}
.meta-info{display:flex;align-items:center;gap:8px;font-size:14px;color:rgba(0,0,0,.3);padding-bottom:22px;flex-wrap:wrap}
.meta-info .original-tag{display:inline-block;font-size:12px;color:rgba(0,0,0,.3);border:1px solid rgba(0,0,0,.12);border-radius:2px;padding:1px 4px;line-height:1.4}
.rich_media_content{padding:0 24px 40px 24px;color:rgba(0,0,0,.9);font-size:17px;line-height:27.2px;word-wrap:break-word;overflow:hidden}
#js_content.rich_media_content{padding:0}
#js_content.rich_media_content p{margin:0 0 16px 0}
#js_content.rich_media_content strong{font-weight:bold}
#js_content.rich_media_content code{font-family:Menlo,Monaco,Consolas,monospace}
#js_content.rich_media_content img{max-width:100%}
.article-footer{padding:28px 24px 36px;text-align:center;border-top:1px solid rgba(0,0,0,.04);background:#fafafa}
.article-footer p{font-size:14px;color:rgba(0,0,0,.6);line-height:1.9}
.toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(.8);background:rgba(0,0,0,.7);color:#fff;padding:14px 24px;border-radius:8px;font-size:14px;opacity:0;transition:all .3s;pointer-events:none;z-index:999}
.toast.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
</style>
</head>
<body>
<div class="page-wrapper">
  <div class="copy-bar">
    <div class="info"><span class="label">\u5fae\u4fe1\u516c\u4f17\u53f7\u6392\u7248\u9884\u89c8</span><span class="hint">\u590d\u5236\u540e\u7c98\u8d34\u5230\u5fae\u4fe1\u7f16\u8f91\u5668\uff0c\u518d\u624b\u52a8\u63d2\u5165\u56fe\u7247</span></div>
    <button class="copy-btn" onclick="copyArticle()"><svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg><span id="btnText">\u4e00\u952e\u590d\u5236</span></button>
  </div>
  <div class="article-card">
    <div id="js_content">
${body}
    </div>
    <div class="article-footer">
      <p style="margin:0 0 10px;font-size:15px;color:rgba(0,0,0,.8);">长按上方二维码关注公众号</p>
      <p style="margin:0 0 0;font-size:12px;color:rgba(0,0,0,.4);">${accountDescArg}</p>
    </div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
async function copyArticle(){var c=document.getElementById("js_content"),b=document.querySelector(".copy-btn"),t=document.getElementById("btnText");try{var h=c.innerHTML,bl=new Blob([h],{type:"text/html"}),tb=new Blob([c.innerText],{type:"text/plain"});await navigator.clipboard.write([new ClipboardItem({"text/html":bl,"text/plain":tb})]);b.classList.add("copied");t.textContent="\u2713 \u5df2\u590d\u5236";showToast("\u5df2\u590d\u5236\uff01\u8bf7\u6253\u5f00\u5fae\u4fe1\u7f16\u8f91\u5668\u7c98\u8d34");setTimeout(function(){b.classList.remove("copied");t.textContent="\u4e00\u952e\u590d\u5236"},3000);}catch(e){try{var r=document.createRange();var d=document.createElement("div");d.style.cssText="position:fixed;left:-9999px";d.appendChild(c.cloneNode(true));document.body.appendChild(d);r.selectNodeContents(d);window.getSelection().removeAllRanges();window.getSelection().addRange(r);document.execCommand("copy");window.getSelection().removeAllRanges();document.body.removeChild(d);b.classList.add("copied");t.textContent="\u2713 \u5df2\u590d\u5236";showToast("\u5df2\u590d\u5236");setTimeout(function(){b.classList.remove("copied");t.textContent="\u4e00\u952e\u590d\u5236"},3000);}catch(e2){showToast("\u590d\u5236\u5931\u8d25")}}}
function showToast(m){var t=document.getElementById("toast");t.textContent=m;t.classList.add("show");setTimeout(function(){t.classList.remove("show")},2800);}
</script>
</body>
</html>`;
}

// Write output
const out = outputFile || inputFile.replace(/\.md$/, '_wechat.html');
const outFull = out.replace(/\.html$/, '_full.html');

const pageHtml = isChengyun ? chengyunPage(bodyText) : defaultPage(bodyText);
fs.writeFileSync(out, pageHtml);
console.log(`Text version: ${out} (${(fs.statSync(out).size/1024).toFixed(0)} KB)`);

if (imageFiles.length > 0 && imageFiles.some(f => fs.existsSync(f))) {
  const pageFull = isChengyun ? chengyunPage(bodyFull) : defaultPage(bodyFull);
  fs.writeFileSync(outFull, pageFull);
  console.log(`Full preview: ${outFull} (${(fs.statSync(outFull).size/1024).toFixed(0)} KB)`);
}

console.log(`Title: ${finalTitle}`);
console.log(`Theme: ${themeArg}`);
console.log(`Images: ${imageFiles.length}`);
