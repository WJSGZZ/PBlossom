// 给网页引用的本地文件加上按内容算的版本号（?v=内容哈希前 8 位），文件一改，地址就变，
// 浏览器不会再拿旧缓存（GitHub Pages 让浏览器缓存 10 分钟，旧写法的固定版本号从不更新）。
// sync-miniprogram.mjs 最后会自动调用；只改了 app/ 里网页专有的文件时，单独运行一次：
//   node scripts/stamp-assets.mjs
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const hashOf = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(WEB, rel))).digest('hex').slice(0, 8)

// 字体：web.css 里的 url() 和 index.html 里的预加载要带同一个版本号，否则同一个字体会下载两次
const FONT = 'assets/fonts/PBlossomSerif.woff'
const FONT_FULL = 'assets/fonts/PBlossomSerifFull.woff2'
const cssPath = path.join(WEB, 'app/web.css')
let css = fs.readFileSync(cssPath, 'utf8')
for (const font of [FONT, FONT_FULL]) {
  const name = path.basename(font).replace(/\./g, '\\.')
  css = css.replace(new RegExp(`(url\\("\\.\\./assets/fonts/${name})(\\?v=[0-9a-f]+)?"\\)`, 'g'), `$1?v=${hashOf(font)}")`)
}
fs.writeFileSync(cssPath, css)

// index.html、compute.html：本地的 <script src> 和 <link href>（样式表、字体预加载、主屏幕图标）都换成当前内容的版本号；
// 图标换了版本号，手机添加到主屏幕时才不会拿到缓存里的旧图
for (const page of ['index.html', 'compute.html']) {
  const htmlPath = path.join(WEB, page)
  if (!fs.existsSync(htmlPath)) continue
  let html = fs.readFileSync(htmlPath, 'utf8')
  let count = 0
  html = html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")((?:mp|app|vendor|assets\/fonts)\/[^"?]+|assets\/icon-[^"?]+)(\?v=[^"]*)?"/g, (m, head, rel) => {
    if (!fs.existsSync(path.join(WEB, rel))) return m
    count++
    return `${head}${rel}?v=${hashOf(rel)}"`
  })
  fs.writeFileSync(htmlPath, html)
  console.log(`stamped ${count} assets in ${page}`)
}
