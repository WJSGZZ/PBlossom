// 小程序与网页的用词差别（Xik 2026-12-10 起分流，2026-12-11 大部分统一回一份）。
// 2026-12-11 统一后两边共用：开始、开始时间、方法、应期、占时、月将临占时、备注，FAQ 也只有一份（miniprogram/data/faq.js）。
// 这里只剩还没统一的几处：梅花结论与应期只在网页出现（2026-12-11 小程序下架后）、启新提示前的“闭目静思所念”、梅花高级设置的三行排法、六壬导出图的小标题。
// 每条规则至少要命中一次，否则生成失败——小程序那边改了字，这里要跟着改，不能悄悄失效。

// 网页的版本号，显示在常见问题页底部「关于」卡片上（Xik 2026-12-12）；发新版时改这里
export const WEB_VERSION = '3.3.3'

// [范围, 小程序原文, 网页说法]；范围是文件路径，'*' 为所有脚本
const JS_RULES = [
  ['*', "cw, '排盘', 'DETAILS')", "cw, '起课', 'DETAILS')"],
  // 梅花结论卡与应期卡：小程序关，网页开（miniprogram/utils/features.js）
  ['utils/features.js', 'SHOW_VERDICT: false', 'SHOW_VERDICT: true'],
  ['utils/features.js', 'SHOW_WUXIANG: false', 'SHOW_WUXIANG: true'],
  // 导出图里内嵌字形没有的字（备注、物象原文）：小程序只能用系统字体，网页有完整宋体，用它，免得同一张图里混进别的字体
  ['utils/canvas-text.js', 'px serif`', 'px "PBlossomSerif", serif`'],
  ['utils/result-share.js', "family = 'serif'", `family = '"PBlossomSerif", serif'`],
]
const WXML_RULES = [
  ['>*任取三个正整数，或按当前时间<', '>*闭目静思所念，任取三个正整数，或按当前时间<'],
  ['>*任取三个正整数<', '>*闭目静思所念，任取三个正整数<'],
  ['<view class="caption">GitHub 仓库</view>', `<view class="caption">GitHub 仓库 · v${WEB_VERSION}</view>`],
]
const used = new Set()
const swap = (src, from, to, key) => {
  if (!src.includes(from)) return src
  used.add(key)
  return src.split(from).join(to)
}

export function webJs(rel, src) {
  JS_RULES.forEach(([scope, from, to], i) => { if (scope === '*' || scope === rel) src = swap(src, from, to, 'js' + i) })
  return src
}

export function webWxml(src) {
  // 高级设置：小程序（和手机网页）梅花是一行（标题 + 日期、时间两颗按钮），六壬是月将、时辰、贵人一行三格；
  // 电脑网页右栏与数字格齐平的排法是照三行调的，电脑上仍用三行（Xik 2026-12-10 网页保留三行；2026-12-11 手机要和小程序一样）。
  // 两种都写进页面，web.css 按屏幕宽度只显示一种
  const before = src
  src = src.replace(/<view class="row row-tall">\s*<view class="row-text">\s*<text class="row-title">开始时间<\/text>\s*<text class="row-link" bindtap="resetCalcTimeToNow">现在<\/text>\s*<\/view>\s*<view class="chips">[\s\S]*?<\/picker>\s*<picker[\s\S]*?<\/picker>\s*<\/view>\s*<\/view>/,
    (m) => `<view class="web-phone">${m}</view><view class="web-desk">
                <view class="row">
                  <text class="row-title">开始时间</text>
                  <text class="row-link" bindtap="resetCalcTimeToNow">现在</text>
                </view>
                <view class="hairline"></view>
                <picker mode="date" start="1900-01-01" end="2100-12-31" value="{{calcDateStr}}" bindchange="onCalcDateChange">
                  <view class="row">
                    <text class="row-title">日期</text>
                    <text class="row-value {{calcCustomTime ? 'row-value-set' : ''}}">{{u.longDate(calcDateStr)}}</text>
                  </view>
                </picker>
                <view class="hairline"></view>
                <picker mode="time" value="{{u.hm(calcTimeStr)}}" bindchange="onCalcTimeChange">
                  <view class="row">
                    <text class="row-title">时间</text>
                    <text class="row-value {{calcCustomTime ? 'row-value-set' : ''}}">{{u.hm(calcTimeStr)}}</text>
                  </view>
                </picker></view>`)
  if (src !== before) used.add('meihuaTime')
  const beforeTrio = src
  src = src.replace(/<view class="adv-trio">[\s\S]*?<\/picker>\s*<\/view>(?=\s*<\/view>\s*<\/view>)/, (m) => {
    const rows = [...m.matchAll(/<picker class="adv-pick" ([^>]*)>\s*<view class="adv-cell">([\s\S]*?)<\/view>\s*<\/picker>/g)]
      .map(([, attrs, body]) => `<picker ${attrs}><view class="row">${body}</view></picker>`)
    return `<view class="web-phone">${m}</view><view class="web-desk">${rows.join('<view class="hairline"></view>')}</view>`
  })
  if (src !== beforeTrio) used.add('liurenAdv')
  WXML_RULES.forEach(([from, to], i) => { src = swap(src, from, to, 'wxml' + i) })
  return src
}

export function checkAllUsed() {
  const all = [...JS_RULES.map((_, i) => 'js' + i), ...WXML_RULES.map((_, i) => 'wxml' + i), 'meihuaTime', 'liurenAdv']
  const miss = all.filter((k) => !used.has(k))
  if (miss.length) throw new Error('网页用词规则没有命中（小程序文字改了？）：' + miss.map((k) => k.startsWith('js') ? JS_RULES[+k.slice(2)][1] : k.startsWith('wxml') ? WXML_RULES[+k.slice(4)][0] : k).join('、'))
}
