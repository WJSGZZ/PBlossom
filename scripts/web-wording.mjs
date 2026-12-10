// 小程序与网页的用词分流（Xik 2026-12-10）：小程序因“服务超出类目”被下架后，界面改用中性说法；
// 网页面向懂行的用户，保持原来的专业说法。小程序源码是中性版，这里在生成网页时换回去。
// 每条规则至少要命中一次，否则生成失败——小程序那边改了字，这里要跟着改，不能悄悄失效。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
// 网页的常见问题用原来那份（含算法说明、原使用建议）
export const FAQ_WEB = fs.readFileSync(path.join(HERE, 'faq-web.js'), 'utf8')

// [范围, 小程序原文, 网页说法]；范围是文件路径，'*' 为所有脚本
const JS_RULES = [
  ['*', '备注超过', '问事超过'],
  ['*', "'备注'", "'问事'"],
  ['utils/xiaoliuren.js', '计算时间无效', '起课时间无效'],
  ['*', '计算时间无效', '起卦时间无效'],
  ['*', '计算时间：', '起卦时间：'],
  ['*', '按时间排盘', '按时间起课'],
  ['*', '有效的计算日期', '有效的起卦日期'],
  ['*', "['时辰', `", "['占时', `"],
  ['*', '月将临时辰', '月将临占时'],
  ['utils/liuren.js', '【排盘信息】', '【起课信息】'],
  ['*', '不认识的方法', '不认识的占法'],
  ['*', '这种方法', '这种占法'],
  ['*', '缺少方法', '缺少占法'],
  ['*', '时间偏后。', '应期偏迟。'],
  ['*', '时序只作参考', '应期只作参考'],
  ['*', '时序 · TIMING', '应期 · TIMING'],
  ['*', '备注 · NOTE', '问事 · QUESTION'],
  ['*', "cw, '排盘', 'DETAILS')", "cw, '起课', 'DETAILS')"],
]
const WXML_RULES = [
  ['handleCalcSubmit"><text>开</text><text>始</text>', 'handleCalcSubmit"><text>起</text><text>卦</text>'],
  ['submitLiuren"><text>开</text><text>始</text>', 'submitLiuren"><text>排</text><text>盘</text>'],
  ['submitXlr"><text>开</text><text>始</text>', 'submitXlr"><text>起</text><text>课</text>'],
  ['ghost-question">添加备注', 'ghost-question">所问何事'],
  ['row-title">时辰<', 'row-title">占时<'],
  ['info-key">时辰<', 'info-key">占时<'],
  ['>*任取三个正整数，或按当前时间<', '>*闭目静思所念，任取三个正整数，或按当前时间<'],
  ['>*任取三个正整数<', '>*闭目静思所念，任取三个正整数<'],
  ['时序 · TIMING', '应期 · TIMING'],
  ['备注 · NOTE', '问事 · QUESTION'],
  ['!currentResult.note}}" class="ghost ghost-note">添加备注', '!currentResult.note}}" class="ghost ghost-note">记下所问之事'],
  ['ghost-note">添加备注', 'ghost-note">所问何事'],
  ['月将临时辰', '月将临占时'],
  ['filter-key">方法<', 'filter-key">占法<'],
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
  // 梅花高级设置：小程序展开后是一行（标题 + 日期、时间两颗按钮）；网页保留原来的三行（计算时间 / 日期 / 时间），
  // 电脑上右栏与数字格齐平的排法是照三行调的（Xik 2026-12-10：网页保留之前那样）
  const before = src
  src = src.replace(/<view class="row row-tall">\s*<view class="row-text">\s*<text class="row-title">计算时间<\/text>\s*<text class="row-link" bindtap="resetCalcTimeToNow">现在<\/text>\s*<\/view>\s*<view class="chips">[\s\S]*?<\/picker>\s*<picker[\s\S]*?<\/picker>\s*<\/view>\s*<\/view>/,
    `<view class="row">
                  <text class="row-title">计算时间</text>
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
                </picker>`)
  if (src !== before) used.add('meihuaTime')
  WXML_RULES.forEach(([from, to], i) => { src = swap(src, from, to, 'wxml' + i) })
  // 三处“计算时间”：梅花在前叫起卦时间，六壬、小六壬叫起课时间
  let n = 0
  src = src.replace(/row-title">计算时间</g, () => { used.add('time'); return n++ === 0 ? 'row-title">起卦时间<' : 'row-title">起课时间<' })
  return src
}

export function checkAllUsed() {
  const all = [...JS_RULES.map((_, i) => 'js' + i), ...WXML_RULES.map((_, i) => 'wxml' + i), 'time', 'meihuaTime']
  const miss = all.filter((k) => !used.has(k))
  if (miss.length) throw new Error('网页用词规则没有命中（小程序文字改了？）：' + miss.map((k) => k.startsWith('js') ? JS_RULES[+k.slice(2)][1] : k.startsWith('wxml') ? WXML_RULES[+k.slice(4)][0] : k).join('、'))
}
