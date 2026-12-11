// 由 scripts/sync-miniprogram.mjs 从小程序生成，不要手改
(function () {
const defs = {}
defs["pages/index/index.js"] = function (module, exports, require) {
const { createPBlossomPage } = require('../common/page-factory.js')

createPBlossomPage({ pageKind: 'calc' })


}
defs["pages/common/page-factory.js"] = function (module, exports, require) {
const shareCode = require('../../utils/share-code.js')
const tagUtils = require('../../utils/tags.js')
const castCode = require('../../utils/cast-code.js')
const STORAGE_KEY = 'pblossom_mini_history'
const HISTORY_STORAGE_VERSION = 2
const HISTORY_BACKUP_KEY = `${STORAGE_KEY}_backup_v1`
const HISTORY_MIGRATION_KEY = `${STORAGE_KEY}_migrated_v2`
// 旧记录只表示进入过帮助页，不能算读过使用建议，因此不沿用旧 key。
const FAQ_SEEN_KEY = 'pblossom_usage_seen'
// 复制文字里的备注行：现在叫「备注：」，2026-12-11 以前的记录写的是「问事：」，两种都认
function swapNoteLine(text, oldNote, line) {
  for (const key of ['备注：', '问事：']) {
    const s = key + oldNote
    if (text.indexOf(s) >= 0) return text.replace(s, line)
  }
  return text
}
const APP_VERSION = '3.3.2'

const NAV_TABS = [
  { key: 'calc', label: '启新' },
  { key: 'history', label: '往昔' },
  { key: 'calendar', label: '时令' },
  { key: 'help', label: '常见问题' },
]
const ACCENT_KEY = 'pblossom_accent'
// 2026-12 换了新键：这次更新后所有人先回到默认的“爻线”，之后各自的选择照常记住（旧键不再读取）
const ELEMENT_STYLE_KEY = 'pblossom_element_style_v2'
const APPEARANCE_KEY = 'pblossom_appearance'
// 与 iOS 版 Appearance.swift 的主题色一致：[浅色, 深色]
const ACCENTS = [
  // 深色模式下墨色反白，名字随之换成 darkName
  { id: 'ink', name: '玄墨', darkName: '素白', light: '#121211', dark: '#F2F1EE' },
  // 四时：不固定颜色，按当月月支（以节为界）的五行取色——寅卯木、巳午火、申酉金、亥子水、辰戌丑未土。
  // 配色是专为四时调的“明润”一套（Xik 2026-12-09 选定）；排在玄墨右边。见下面 SEASON_COLORS
  { id: 'season', name: '四时', seasonal: true },
  { id: 'coral', name: '珊瑚', light: '#D9694A', dark: '#E38A6B' },
  { id: 'celadon', name: '青瓷', light: '#2F6F68', dark: '#74B5AA' },
  { id: 'indigo', name: '靛蓝', light: '#3B4F9A', dark: '#8FA1E3' },
  { id: 'ochre', name: '赭石', light: '#94622B', dark: '#D0A26B' },
  { id: 'wisteria', name: '紫藤', light: '#74497B', dark: '#C395C9' },
]
// 四时的五行色。色板和深色模式用“明润”；浅色模式下按钮是白字，明润太浅（金色白字看不清），
// 主题色取同色相、更沉一点的“清亮”
const SEASON_COLORS = {
  light: { wood: '#45A07A', fire: '#E26A52', gold: '#DDAA3E', water: '#4384CC', earth: '#BD8650' },
  bright: { wood: '#5CB88F', fire: '#F07D66', gold: '#F0BE5A', water: '#5B9BE0', earth: '#D39A64' },
}
// 色板上的四时：本月的五行色铺满大半，其余四色按色相顺序（火→土→金→木→水）在边上各晕一团，位置不对称；
// 整层在原位小幅游动（动画在 wxss）。试过四色规整围住中心，Xik 觉得太刻意（2026-12-09）
const SEASON_ORDER = ['fire', 'earth', 'gold', 'wood', 'water']
const SEASON_SPOTS = [[16, 10, 38], [96, 38, 32], [80, 94, 36], [4, 72, 34]]
function seasonBlend(main) {
  const c = SEASON_COLORS.bright, i = SEASON_ORDER.indexOf(main)
  const spots = [1, 2, 3, 4].map((k, n) => {
    const [x, y, r] = SEASON_SPOTS[n]
    return `radial-gradient(circle at ${x}% ${y}%, ${c[SEASON_ORDER[(i + k) % 5]]} 0 ${Math.round(r * 0.4)}%, transparent ${r}%)`
  })
  return `${spots.join(',')},${c[main]}`
}
const BRANCH_ELEMENT = { 寅: 'wood', 卯: 'wood', 巳: 'fire', 午: 'fire', 申: 'gold', 酉: 'gold', 亥: 'water', 子: 'water', 辰: 'earth', 戌: 'earth', 丑: 'earth', 未: 'earth' }
// 主题色的实际颜色：四时按此刻的月支现算，其余直接取表里的
function accentOption(accentId, date) {
  const a = ACCENTS.find(x => x.id === accentId) || ACCENTS[0]
  if (!a.seasonal) return a
  let el = 'wood'
  try {
    const gz = loadCalendarUtils().getCalendarInfo(date || new Date()).gzMonth
    el = BRANCH_ELEMENT[gz.charAt(1)] || el
  } catch (e) { /* 日历出错时按春天的木色 */ }
  return Object.assign({}, a, { light: SEASON_COLORS.light[el], dark: SEASON_COLORS.bright[el], element: el })
}
// 设置页色板（light/dark 仍是此刻的颜色，开关等原生组件要用）：四时那一格画成以本月五行色为主的晕染
// 反馈只认这三个值；空或别的值不存。
// 原名“应验”，选项是挺准 / 半准 / 不准；微信审核对占卜类字眼敏感，2026-12-10 改成“反馈”和符合 / 部分 / 不符（Xik）。
// 旧记录上的旧值读进来时换成新值
const ACCURACY_VALUES = ['符合', '部分', '不符']
const ACCURACY_ALIASES = { 挺准: '符合', 半准: '部分', 不准: '不符' }
function accuracyField(item) {
  const v = item && (ACCURACY_ALIASES[item.accuracy] || item.accuracy)
  return ACCURACY_VALUES.indexOf(v) >= 0 ? { accuracy: v } : {}
}

// 同一卦再次存入（多半是导入 PBC）时合并可改的信息：新来的覆盖旧的（见 mergeEditable）
function noteOf(item) {
  if (!item) return ''
  if (item.type === 'liuren') return item.question || (item.liurenInput && item.liurenInput.question) || ''
  if (item.type === 'xiaoliuren') return (item.xlrInput && item.xlrInput.question) || (item.xlrResult && item.xlrResult.question) || ''
  return item.note || ''
}
function withNote(item, val, old) {
  if (item.type === 'liuren') {
    const liurenResult = item.liurenResult ? Object.assign({}, item.liurenResult, { question: val }) : item.liurenResult
    if (liurenResult && liurenResult.reportText) liurenResult.reportText = swapNoteLine(liurenResult.reportText, old || '[暂未填写]', `备注：${val}`)
    return Object.assign({}, item, { question: val, liurenInput: Object.assign({}, item.liurenInput, { question: val }), liurenResult })
  }
  if (item.type === 'xiaoliuren') {
    const xlrResult = item.xlrResult ? Object.assign({}, item.xlrResult, { question: val }) : item.xlrResult
    return Object.assign({}, item, { xlrInput: Object.assign({}, item.xlrInput, { question: val }), xlrResult })
  }
  return Object.assign({}, item, { note: val })
}
// 新来的为准（Xik 2026-12-12）：同一卦（开始时间到秒、数字、设置都相同）再次存入时，新的备注、标签、反馈覆盖旧的；
// 新的那边空着的不去清掉旧的（导入不带备注的 PBC 不会把本机写的备注抹掉）
function mergeEditable(existing, incoming) {
  let out = existing
  const note = noteOf(incoming)
  if (note && note !== noteOf(existing)) out = withNote(out, note, noteOf(existing))
  const tags = tagUtils.cleanTags(incoming.tags)
  if (tags.length) out = Object.assign({}, out, { tags })
  const acc = accuracyField(incoming).accuracy
  if (acc) out = Object.assign({}, out, { accuracy: acc })
  return out
}

function accentSwatches() {
  return ACCENTS.map(a => {
    if (!a.seasonal) return a
    const o = accentOption(a.id)
    return Object.assign(o, { blend: seasonBlend(o.element || 'wood') })
  })
}
const ELEMENT_STYLES = [
  // 圆点：阳实心、阴空心；爻线：阳整线、阴断线。默认爻线；原来的“字色”已删去，存着它的旧设置读出来按爻线处理
  { id: 'line', name: '爻线' },
  { id: 'dot', name: '圆点' },
  { id: 'plain', name: '单色' },
]
// 深色模式：默认跟随系统，也可以固定为浅色或深色
const APPEARANCES = [
  { id: 'system', name: '跟随系统' },
  { id: 'light', name: '浅色' },
  { id: 'dark', name: '深色' },
]
const CALC_LABELS = ['上', '下', '动']  // 3.3.3 审核被拒后由上卦、下卦、动爻改短（Xik 2026-12-11）
const features = require('../../utils/features.js')
// webOnly 的条目只在网页出现（如梅花结论与应期的说明，小程序暂不出这两块）
const FAQ_SOURCE = require('../../data/faq.js').filter((item) => features.SHOW_VERDICT || !item.webOnly)
const { buildLiurenDisplayData } = require('../../utils/liuren-display.js')
const { makeGanzhiParts } = require('../../utils/elements.js')
const shareUtils = require('../../utils/share.js')
const { HEXAGRAMS_DATA } = require('../../data/hexagrams.js')
const seasonShare = require('../../utils/season-share.js')
const resultShare = require('../../utils/result-share.js')
const yqPlot = require('../../utils/yq-plot.js')
const canvasText = require('../../utils/canvas-text.js')
const { hexToRgb, ambientGlows } = require('../../utils/ambient.js')
const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六']

const EMPTY_CALENDAR_INFO = { solarDate: '', week: '', lunar: '', gzYear: '', gzMonth: '', gzDay: '' }
const BRANCH_HIDDEN_STEMS = {
  子: '癸',
  丑: '己癸辛',
  寅: '甲丙戊',
  卯: '乙',
  辰: '戊乙癸',
  巳: '丙戊庚',
  午: '丁己',
  未: '己丁乙',
  申: '庚壬戊',
  酉: '辛',
  戌: '戊辛丁',
  亥: '壬甲',
}
const EMPTY_GANZHI_TEXT = '未选'

let calendarUtilsCache = null
let divinationUtilsCache = null
let liurenUtilsCache = null
let xlrUtilsCache = null

function readStorage(key, fallback) {
  try { return wx.getStorageSync(key) || fallback } catch (e) { return fallback }
}
function readAppearance() {
  const id = readStorage(APPEARANCE_KEY, 'system')
  return APPEARANCES.some(a => a.id === id) ? id : 'system'
}
function getIsDark(appearance = readAppearance()) {
  if (appearance !== 'system') return appearance === 'dark'
  try { return wx.getAppBaseInfo().theme === 'dark' } catch (e) { return false }
}
// 状态栏文字和下拉露出的底色也跟着深浅（页面用的是自定义导航栏，app.json 的 theme.json 只管跟随系统）
function applyChromeTheme(isDark) {
  const paper = isDark ? '#0E0E0D' : '#F5F4F1'
  if (wx.setNavigationBarColor) wx.setNavigationBarColor({ frontColor: isDark ? '#ffffff' : '#000000', backgroundColor: paper, fail() {} })
  if (wx.setBackgroundColor) wx.setBackgroundColor({ backgroundColor: paper, backgroundColorTop: paper, backgroundColorBottom: paper, fail() {} })
  if (wx.setBackgroundTextStyle) wx.setBackgroundTextStyle({ textStyle: isDark ? 'light' : 'dark', fail() {} })
}
function buildThemeVars(accentId, isDark) {
  const accent = accentOption(accentId)
  const color = isDark ? accent.dark : accent.light
  const glows = ambientGlows(accent, isDark).map((g, i) => `--glow${i}:${g};`).join('')
  const rgb = hexToRgb(color).join(',')
  return `--accent:${color};--accent-rgb:${rgb};--accent-text:${color};${glows}`
}
function makeCalcCaptions(digits, seeds, trigrams) {
  return [0, 1, 2].map((i) => {
    const raw = digits[i] || seeds[i] || ''
    const n = Number(raw)
    if (!raw || !(n > 0)) return { text: '', seeded: false }
    // 动爻：前面一枚与结果页动爻同样的圆点，对上另外两格的卦符；爻位用传统叫法（初、二、三、四、五、上）
    if (i === 2) return { text: `${['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'][(n - 1) % 6]}动`, dot: true, seeded: !digits[i] }
    const t = trigrams[String(((n - 1) % 8) + 1)]
    return { text: `${t.symbol} ${t.name} · ${t.nature}`, seeded: !digits[i] }
  })
}
// 样式表里的 --ease（cubic-bezier(0.32, 0.72, 0, 1)，iOS 式缓出）在时间 t 处的进度
const MONTH_SLIDE_MS = 360 // 与样式表 .month-in 的时长相同
function easeOut(t) {
  let lo = 0, hi = 1
  for (let i = 0; i < 30; i++) {
    const u = (lo + hi) / 2
    const x = 3 * (1 - u) * (1 - u) * u * 0.32 + u * u * u
    if (x < t) lo = u; else hi = u
  }
  const u = (lo + hi) / 2
  return 3 * (1 - u) * (1 - u) * u * 0.72 + 3 * (1 - u) * u * u + u * u * u
}
// 缓入缓出曲线（与 CSS 的 cubic-bezier(0.42, 0, 0.58, 1) 相同）在时间 t 处的进度
function easeInOut(t) {
  let lo = 0, hi = 1
  for (let i = 0; i < 30; i++) {
    const u = (lo + hi) / 2
    const x = 3 * (1 - u) * (1 - u) * u * 0.42 + 3 * (1 - u) * u * u * 0.58 + u * u * u
    if (x < t) lo = u; else hi = u
  }
  const u = (lo + hi) / 2
  return 3 * (1 - u) * u * u + u * u * u
}
// 缓入缓出曲线在时间 [x0, x1] 之间的那一段，本身也是一条三次贝塞尔曲线（用“开花”公式求出控制点），
// 归一化后写成 CSS 的 cubic-bezier()，这样分段播放时每一段的快慢都与整条曲线完全一致
function easeSlice(x0, x1) {
  const P = [[0, 0], [0.42, 0], [0.58, 1], [1, 1]]
  const xAt = (t) => 3 * (1 - t) * (1 - t) * t * 0.42 + 3 * (1 - t) * t * t * 0.58 + t * t * t
  const paramFor = (x) => {
    let lo = 0, hi = 1
    for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (xAt(t) < x) lo = t; else hi = t }
    return (lo + hi) / 2
  }
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const blossom = (u, v, w) => {
    const a = [lerp(P[0], P[1], u), lerp(P[1], P[2], u), lerp(P[2], P[3], u)]
    const b = [lerp(a[0], a[1], v), lerp(a[1], a[2], v)]
    return lerp(b[0], b[1], w)
  }
  const t0 = paramFor(x0), t1 = paramFor(x1)
  const q = [blossom(t0, t0, t0), blossom(t0, t0, t1), blossom(t0, t1, t1), blossom(t1, t1, t1)]
  const dx = q[3][0] - q[0][0], dy = q[3][1] - q[0][1]
  if (dx <= 1e-9 || Math.abs(dy) <= 1e-9) return 'linear'
  const n = (pt) => [(pt[0] - q[0][0]) / dx, (pt[1] - q[0][1]) / dy]
  const c1 = n(q[1]), c2 = n(q[2])
  const f = (v) => Number(v.toFixed(4))
  return `cubic-bezier(${f(Math.min(1, Math.max(0, c1[0])))}, ${f(c1[1])}, ${f(Math.min(1, Math.max(0, c2[0])))}, ${f(c2[1])})`
}
// 曲线走完 y 比例的路程所需的时间比例
function timeForProgress(y) {
  let lo = 0, hi = 1
  for (let i = 0; i < 30; i++) {
    const t = (lo + hi) / 2
    if (easeInOut(t) < y) lo = t; else hi = t
  }
  return (lo + hi) / 2
}
// “……(WeChatID)：xxx”这样写着微信号的一行：点按复制微信号（小程序不能直接打开别人的微信资料页）
function contactLine(line) {
  const m = /^(.*(?:微信|WeChat).*?)[：:]\s*([A-Za-z][\w-]{4,19})$/.exec(line)
  return m ? { label: m[1].trim(), value: m[2] } : null
}
// 把常见问题的答案整理成块（与 iOS 版 FAQItem.blocks 同一规则）：
// 成对的纯横线之间是提示词，单独成框、可以只复制它；“---……---”是醒目的提醒；单独的纯横线画成分隔线。
function buildFaqBlocks(answer) {
  const lines = Array.isArray(answer) ? answer : [answer]
  const isRule = (l) => /^-+$/.test(l)
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (isRule(l)) {
      let j = i + 1
      while (j < lines.length && !isRule(lines[j])) j++
      if (j < lines.length) {
        // 框里是一条 PBC（「什么是 PBC？」的示例）时，标题和按钮写 PBC，不写提示词
        const text = lines.slice(i + 1, j).join('\n')
        const pbc = /^PB1[0-9A-Z-]+$/.test(text)
        blocks.push({ kind: 'prompt', text, copied: false, eyebrow: pbc ? 'PBC · 示例' : '提示词 · PROMPT', copyLabel: pbc ? '复制 PBC' : '复制提示词' })
        i = j
        continue
      }
      blocks.push({ kind: 'rule' })
    } else if (l.indexOf('---') === 0) {
      blocks.push({ kind: 'notice', text: l.replace(/^-+|-+$/g, '') })
    } else if (contactLine(l)) {
      blocks.push(Object.assign({ kind: 'contact' }, contactLine(l)))
    } else {
      // “· 要点：说明”这样的条目：冒号前的要点加粗（不加新标记，iOS 等读同一份数据的地方照常显示）
      const m = /^(·\s*)([^：:，。]{1,6})([：:])(.*)$/.exec(l)
      blocks.push(m ? { kind: 'text', text: l, lead: m[1] + m[2] + m[3], rest: m[4] } : { kind: 'text', text: l })
    }
  }
  return blocks
}
// 系统时间选择器给的是 "HH:MM"，只到分钟；秒记为 0
function pickedTime(value) {
  if (Array.isArray(value)) return [Number(value[0]) || 0, Number(value[1]) || 0, Number(value[2]) || 0]
  const parts = String(value || '').split(':').map(Number)
  return [parts[0] || 0, parts[1] || 0, 0]
}
function getFaqDotVisible() {
  try { return wx.getStorageSync(FAQ_SEEN_KEY) !== APP_VERSION } catch (e) { return true }
}
function loadCalendarUtils() {
  if (!calendarUtilsCache) calendarUtilsCache = require('../../utils/calendar.js')
  return calendarUtilsCache
}
function loadDivinationUtils() {
  if (!divinationUtilsCache) divinationUtilsCache = require('../../utils/divination.js')
  return divinationUtilsCache
}
function loadLiurenUtils() {
  if (!liurenUtilsCache) liurenUtilsCache = require('../../utils/liuren.js')
  return liurenUtilsCache
}
function loadXlrUtils() {
  if (!xlrUtilsCache) xlrUtilsCache = require('../../utils/xiaoliuren.js')
  return xlrUtilsCache
}
// 启新三种方法的左右次序：切换时表单朝前进方向滑走、新表单从另一边进来
const MODE_ORDER = ['meihua', 'xiaoliuren', 'liuren']

function makeCalendarGanzhiParts(value) {
  if (value === EMPTY_GANZHI_TEXT) {
    return [{ key: 'empty', text: EMPTY_GANZHI_TEXT, className: 'gz-empty' }]
  }
  return makeGanzhiParts(value)
}

function getPillarHiddenStems(value) {
  const text = String(value || '')
  if (!text || text === EMPTY_GANZHI_TEXT) return ''
  return BRANCH_HIDDEN_STEMS[text.charAt(1)] || ''
}

// ── 四柱滚动动画 ──
// 六十甲子按顺序排成一圈；换日期时每一柱从旧干支一格一格滚到新干支，中间经过几个就切几下
const GZ60 = (() => {
  const stems = '甲乙丙丁戊己庚辛壬癸'
  const branches = '子丑寅卯辰巳午未申酉戌亥'
  return Array.from({ length: 60 }, (_, i) => stems[i % 10] + branches[i % 12])
})()
// 每一柱换一格大约要多久，用来在“差 60 的整数倍”里挑出真正滚过的格数
const PILLAR_PERIOD_MS = { year: 365.2422 * 864e5, month: 30.4369 * 864e5, day: 864e5, hour: 72e5 }
const PILLAR_KEYS = ['year', 'month', 'day', 'hour']
const ROLL_MAX_FRAMES = 36     // 格数再多也只画这么多下（均匀抽样，最后一下一定是目标）
const ROLL_FRAME_MS = 20       // 两下之间至少隔这么久，再密就看不出来了
const ROLL_STEP_MAX_MS = 420   // 一下最长的时长
const ROLL_BLUR_MS = 110       // 一下短于这个时长就算“切得快”，加运动模糊
// 节气条没有跨节气时的滑动（与 .fill-rail / .knob-rail 的 CSS 过渡一致）
const TERM_SLIDE = { duration: 650, curve: [0.34, 1.3, 0.64, 1] }
// 十二节：月柱在这些节气换月（立春同时换年）
const JIE_NAMES = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒']

// 节气条这段运动里，月柱或年柱该翻的时刻（毫秒，从运动开始算）；不是逐个节气走时返回 null
function pillarTurns(key, motion) {
  if (!motion.crossings || (key !== 'month' && key !== 'year')) return null
  return motion.crossings
    .filter(c => (key === 'year' ? c.name === '立春' : JIE_NAMES.indexOf(c.name) >= 0))
    .map(c => c.at)
}

// 三次贝塞尔缓动曲线 (x1, y1, x2, y2) 第一次到达进度 y 的时刻（0–1）。曲线可以回弹（y 超过 1），取第一次到达的时刻
function timeForCurve(curve, y) {
  const [x1, y1, x2, y2] = curve
  const at = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t
  for (let i = 1; i <= 200; i++) {
    const t = i / 200
    if (at(y1, y2, t) >= y - 1e-6) return at(x1, x2, t)
  }
  return 1
}

function pillarSteps(key, from, to, dtMs) {
  const a = GZ60.indexOf(from)
  const b = GZ60.indexOf(to)
  if (a < 0 || b < 0) return 0
  const base = ((b - a) % 60 + 60) % 60
  const approx = dtMs / PILLAR_PERIOD_MS[key]
  const k = Math.round((approx - base) / 60)
  return base + 60 * k
}

function pillarView(gz, anim = '', style = '') {
  return { parts: makeCalendarGanzhiParts(gz), hidden: getPillarHiddenStems(gz), anim, style }
}

function makeHiddenStemParts(value, emptyText = '') {
  const chars = String(value || '').split('').filter(Boolean)
  if (!chars.length && emptyText) {
    return [{ key: 'hidden-empty', text: emptyText, className: 'gz-empty' }]
  }
  const parts = []
  chars.forEach((char, index) => {
    if (index > 0) parts.push({ key: `sep-${index}`, text: '·', className: 'gz-sep' })
    const part = makeGanzhiParts(char)[0]
    parts.push(Object.assign({}, part, { key: `hidden-${index}-${char}` }))
  })
  return parts
}

function buildCalendarPillarParts(info, hourGz) {
  const calendarInfo = info || EMPTY_CALENDAR_INFO
  const hourText = hourGz || EMPTY_GANZHI_TEXT
  const yearHidden = getPillarHiddenStems(calendarInfo.gzYear)
  const monthHidden = getPillarHiddenStems(calendarInfo.gzMonth)
  const dayHidden = getPillarHiddenStems(calendarInfo.gzDay)
  const hourHidden = getPillarHiddenStems(hourText)
  return {
    year: makeCalendarGanzhiParts(calendarInfo.gzYear || ''),
    month: makeCalendarGanzhiParts(calendarInfo.gzMonth || ''),
    day: makeCalendarGanzhiParts(calendarInfo.gzDay || ''),
    hour: makeCalendarGanzhiParts(hourText),
    yearHidden,
    monthHidden,
    dayHidden,
    hourHidden,
    yearHiddenParts: makeHiddenStemParts(yearHidden),
    monthHiddenParts: makeHiddenStemParts(monthHidden),
    dayHiddenParts: makeHiddenStemParts(dayHidden),
    hourHiddenParts: makeHiddenStemParts(hourHidden, hourText === EMPTY_GANZHI_TEXT ? '藏干' : ''),
  }
}
function pad(num) { return String(num).padStart(2, '0') }
function formatLongitudeText(value) {
  // 没有定位时经度是 null；Number(null) 会变成 0，不能显示成“东经 0.00°”
  if (value === null || value === undefined || value === '') return ''
  const num = Number(value)
  return Number.isFinite(num) ? num.toFixed(2) : ''
}
function makeValidDate(year, month, day, hour = 0, minute = 0, second = 0) {
  const date = new Date(year, month - 1, day, hour, minute, second)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) return null
  return date
}
function formatDateLite(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
function formatTimeLite(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
function formatTimestampLite(date) {
  return `${formatDateLite(date)} ${formatTimeLite(date)}`
}
function normalizeDateText(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return formatDateLite(value)
  const text = String(value || '').trim()
  if (!text) return ''
  const match = text.match(/(\d{4})\s*(?:[-/.年])\s*(\d{1,2})\s*(?:[-/.月])\s*(\d{1,2})/)
  if (!match) return ''
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = makeValidDate(year, month, day)
  return date ? formatDateLite(date) : ''
}
function normalizeTimeText(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return formatTimeLite(value)
  const text = String(value || '').trim()
  if (!text) return ''
  const match = text.match(/(?:^|\D)(\d{1,2})\s*(?:[:：时])\s*(\d{1,2})(?:\s*(?:[:：分])\s*(\d{1,2}))?/)
  if (!match) return ''
  const hour = Number(match[1])
  const minute = Number(match[2])
  const second = match[3] == null ? 0 : Number(match[3])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return ''
  return `${pad(hour)}:${pad(minute)}:${pad(second)}`
}
function normalizeTimestampText(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return formatTimestampLite(value)
  const text = String(value || '').trim()
  if (!text) return ''
  let match = text.match(/(\d{4})\s*(?:[-/.年])\s*(\d{1,2})\s*(?:[-/.月])\s*(\d{1,2})(?:\D+(\d{1,2})\s*(?:[:：时])\s*(\d{1,2})(?:\s*(?:[:：分])\s*(\d{1,2}))?)?/)
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const hour = Number(match[4] || 0)
    const minute = Number(match[5] || 0)
    const second = Number(match[6] || 0)
    const date = makeValidDate(year, month, day, hour, minute, second)
    return date ? formatTimestampLite(date) : ''
  }
  match = text.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})(?:\D+(\d{1,2})\s*(?:[:：时])\s*(\d{1,2})(?:\s*(?:[:：分])\s*(\d{1,2}))?)?/)
  if (match) {
    const year = Number(match[3])
    const month = Number(match[1])
    const day = Number(match[2])
    const hour = Number(match[4] || 0)
    const minute = Number(match[5] || 0)
    const second = Number(match[6] || 0)
    const date = makeValidDate(year, month, day, hour, minute, second)
    return date ? formatTimestampLite(date) : ''
  }
  const parsed = Date.parse(text)
  return Number.isFinite(parsed) ? formatTimestampLite(new Date(parsed)) : ''
}
function normalizeLiurenInput(input) {
  if (!input || typeof input !== 'object') return input
  const combined = `${input.dateStr || ''} ${input.timeStr || ''}`.trim()
  const normalizedDate = normalizeDateText(input.dateStr) || normalizeDateText(combined)
  const normalizedTime = normalizeTimeText(input.timeStr) || normalizeTimeText(combined)
  return Object.assign({}, input, {
    dateStr: normalizedDate || input.dateStr || '',
    timeStr: normalizedTime || input.timeStr || '',
    question: input.question || '',
    longitude: input.longitude == null ? null : input.longitude,
    locationAttempted: Boolean(input.locationAttempted),
    overrides: Object.assign({}, input.overrides || {}),
  })
}
function timeStrToPickerValue(timeStr) {
  if (!timeStr) return [0, 0, 0]
  const parts = timeStr.split(':')
  return [Number(parts[0]) || 0, Number(parts[1]) || 0, Number(parts[2]) || 0]
}
function formatDateDisplay(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${y}.${m}.${d}`
}
function formatTimeDisplay(timeStr) {
  if (!timeStr) return ''
  const [h, m, s = '00'] = timeStr.split(':')
  return `${h}:${m}:${s}`
}


const ZHI_12 = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']
const ADV_MG_OPTIONS = ['系统'].concat(ZHI_12)
const ADV_HB_OPTIONS = ['系统'].concat(ZHI_12)
const ADV_NM_OPTIONS = ['系统', '昼贵', '夜贵']
const {
  SHARE_FLAG,
  decodeShare,
  buildSharePath,
  parseShareNumbers,
} = shareUtils

function parseShareOverrides(options) {
  return shareUtils.parseShareOverrides(options, ZHI_12)
}

// Convert time string 'HH:MM[:SS]' + gzDay to hour ganzhi
function timeToHourGz(timeStr, gzDay) {
  if (!timeStr || !gzDay) return ''
  const h = Number(timeStr.split(':')[0])
  const hourIdx = h === 23 ? 0 : Math.floor((h + 1) / 2) % 12
  return loadCalendarUtils().getHourGanZhi(gzDay[0], hourIdx)
}

function createPBlossomPage(config = {}) {
const pageKind = config.pageKind || 'calc'
const defaultPage = config.defaultPage || pageKind
Page({
  data: {
    navTabs: NAV_TABS,
    calcLabels: CALC_LABELS,
    calcCaptions: makeCalcCaptions(['', '', ''], ['', '', ''], HEXAGRAMS_DATA.trigrams),
    calcActiveIndex: -1,
    nowPillars: [],
    nowRollStyle: '',
    nowLunar: '',
    // 标签：可选标签（自带 + 自定义）、往昔里用过的标签、往昔当前按哪个标签筛、结果页新标签的输入状态
    accuracyOptions: ACCURACY_VALUES,
    accLast: '',                   // 反馈滑块上次停的位置（取消后原地淡出用）
    accJump: false,                // 这次是从没选到选中：滑块不滑，原地出现
    tagCatalog: tagUtils.BUILTIN_TAGS.slice(), // 只用自带标签，不让用户自定义（Xik 2026-12-09）
    historyTags: [],
    historyTagSel: [],
    historyTypeSel: [],
    historyYears: [],   // 往昔里出现过的年份，新的在前
    historyYearSel: [],
    historyAccSel: [],  // 反馈筛选：符合 / 部分 / 不符，单选
    // 与启新切换同一次序（梅花、小六壬、六壬）
    historyTypes: [{ id: 'meihua', label: '梅花' }, { id: 'xiaoliuren', label: '小六壬' }, { id: 'liuren', label: '六壬' }],
    tagFilterOpen: false,
    filterStyle: 'height:0;',      // 往昔过滤器展开高度，按内容实测
    accentOptions: accentSwatches(),
    elementStyles: ELEMENT_STYLES,
    appearances: APPEARANCES,
    appearance: readAppearance(),
    accentId: readStorage(ACCENT_KEY, 'ink'),
    elementStyle: ELEMENT_STYLES.some(s => s.id === readStorage(ELEMENT_STYLE_KEY, 'line')) ? readStorage(ELEMENT_STYLE_KEY, 'line') : 'line',
    themeVars: buildThemeVars(readStorage(ACCENT_KEY, 'ink'), getIsDark()),
    isDark: getIsDark(),
    pageTopStyle: '',
    resultBarStyle: '',
    activeTab: defaultPage === 'meihua' ? 'calc' : defaultPage === 'liuren-result' ? 'liuren' : defaultPage,
    calcMethod: 'meihua',
    homeDisplayMethod: 'meihua',
    homeModePhase: '',
    homeHideSide: 'left',
    pageEnter: false,
    toastText: '',
    toastOn: false,
    toastStyle: '',
    calendarMonthAnim: '',
    calendarMonthStyle: '',
    calcAdvanced: false,
    calcAdvStyle: 'height:0;',
    calcDateStr: '',
    calcTimeStr: '',
    calcCustomTime: false,
    calcInput: '',
    calcDigits: ['', '', ''],
    calcSeedDigits: ['', '', ''],
    calcSeedFlags: [false, false, false],
    calcFocus0: false,
    calcFocus1: false,
    calcFocus2: false,
    calcTransitioning: false,
    calcTransitionPhase: '',
    canSubmit: false,
    yqPick: null,
    resultMode: false,
    currentResult: null,
    wxFull: null,
    wxAspect: 0,
    wxAspectKey: '',
    historyItems: [],
    historyLoaded: false,
    collapsingId: null,
    faqItems: FAQ_SOURCE.map((item) => ({
      question: item.question,
      isUsage: item.question === '【重要】使用建议说明',
      tag: /^【[^】]+】/.test(item.question) ? item.question.slice(1, item.question.indexOf('】')) : '',
      title: item.question.replace(/^【[^】]+】/, ''),
      blocks: buildFaqBlocks(item.answer),
      open: false,
      answerStyle: 'height:0;',
    })),

    // ── Calendar (时令) ───────────────────────────────────────────────
    calendarReady: false,
    calendarWeekDays: WEEK_DAYS,
    calendarCells: [],
    calendarYear: 0,
    calendarMonth: 0,
    calendarPickerValue: '',
    selectedDate: '',
    calendarInfo: EMPTY_CALENDAR_INFO,
    calendarPreciseTime: '',       // HH:MM:SS (Beijing time, user input)
    calendarTimePickerValue: [0, 0, 0],
    calendarCalibratedTst: null,   // HH:MM:SS (TST after calibration)
    calendarCalibratedDateStr: null, // YYYY-MM-DD (TST date after calibration)
    calendarHourGz: '',            // computed hour ganzhi
    calendarPillarParts: buildCalendarPillarParts(EMPTY_CALENDAR_INFO, EMPTY_GANZHI_TEXT),
    calendarHourCaption: '',       // shown below 时柱
    calendarHourCleared: false,
    calendarHourVeil: { parts: [], hidden: '' },
    calendarLocating: false,
    calendarLongitude: null,
    calendarLongDate: '',
    termProgress: 0,
    termTransition: '',
    termBusy: false,
    motionBusy: false,
    pageScrollable: true,
    termView: { prevName: '', nextName: '', prevShort: '', nextShort: '', daysLeft: 0, anim: '' },
    calendarPillarView: {},

    // ── Liuren (六壬) ─────────────────────────────────────────────────
    liurenCustomTime: false,      // 手动编辑后固定；“现在”恢复跟随时钟
    liurenDateStr: '',             // YYYY-MM-DD
    liurenDateDisplay: '',         // YYYY年MM月DD日
    liurenTimeStr: '',             // HH:MM:SS
    liurenTimeDisplay: '',         // HH时MM分SS秒
    liurenTimePickerValue: [0, 0, 0],
    liurenGanzhiParts: [],
    liurenPlateItems: [],
    liurenLessonsReversed: [],
    liurenThreeTransmissions: [],
    liurenCourseTypesStr: '',
    liurenQuestion: '',
    liurenResult: null,
    liurenMode: false,             // false=form, true=result
    liurenLocating: false,
    liurenLongitude: null,
    liurenLongitudeText: '',
    liurenLocationAttempted: false,
    liurenAutoLocationDone: false,
    liurenAdvanced: false,
    liurenAdvStyle: 'height:0;',
    liurenMgIdx: 0,
    liurenHbIdx: 0,
    liurenNmIdx: 0,
    advMgOptions: ADV_MG_OPTIONS,
    advHbOptions: ADV_HB_OPTIONS,
    advNmOptions: ADV_NM_OPTIONS,

    // ── 小六壬 ─────────────────────────────────────────────────────────
    xlrCustomTime: false,          // 手动编辑后固定；“现在”恢复跟随时钟
    xlrDateStr: '',
    xlrTimeStr: '',
    xlrDigits: ['', '', ''],       // 报的三个数；全空则按开始时间
    xlrActiveIndex: -1,
    xlrFocus0: false,
    xlrFocus1: false,
    xlrFocus2: false,
    xlrResult: null,
    xlrMode: false,                // true=正在看小六壬结果

    // ── UI misc ───────────────────────────────────────────────────────
    showFaqDot: getFaqDotVisible(),
  },

  _scheduleScrollCheck() {
    if (this._scrollCheckTimers) this._scrollCheckTimers.forEach(clearTimeout)
    this._scrollCheckTimers = [60, 450].map(ms => setTimeout(() => this._updateScrollable(), ms))
  },

  _updateScrollable() {
    wx.createSelectorQuery().in(this)
      .select('#content-end').boundingClientRect()
      .select('#tabbar').boundingClientRect()
      .select('.content-scroll').scrollOffset()
      .exec((res) => {
        const [end, tabbar, offset] = res || []
        if (!end || !tabbar) return
        const contentBottom = end.top + ((offset && offset.scrollTop) || 0)
        const pageScrollable = contentBottom > tabbar.top - 8
        // 常见问题正在展开：页面马上会变长，这时量到“放得下”不算数，免得把刚开始的滚动拉回顶部
        if (!pageScrollable && Date.now() < (this._faqGrowingUntil || 0)) return
        if (pageScrollable !== this.data.pageScrollable) {
          this.setData({ pageScrollable })
          if (!pageScrollable) this._scrollToTop()
        }
      })
  },

  onShareAppMessage() {
    const message = this.buildShareMessage()
    // 在时令页点右上角转发：现画一张 5:4 的时令卡片图（转发卡片的图片按 5:4 显示）。微信最多等 3 秒，没画好就用默认截图
    // 在结果页转发：画一张精简的结果卡片图（卦名或课体 + 三卦或三传）
    const base = Object.assign({}, message)
    const withImage = (render) => {
      message.promise = render.then(imageUrl => Object.assign({}, base, { imageUrl }), () => base)
    }
    const params = this.getShareParams()
    if (this.data.activeTab === 'calendar') {
      // 时令转发用专门的 5:4 卡片图（与结果的转发卡片同一版式），不是“分享图片”那张
      const model = this._seasonModel()
      if (model) withImage(this._renderCanvasFile(resultShare.CARD_W, () => resultShare.CARD_H, (ctx) => resultShare.drawCalendarCard(ctx, model)))
    } else if (this.data.resultMode && (params.p === 'meihua' || params.p === 'liuren' || params.p === 'xlr')) {
      const model = this._resultModel()
      if (model) withImage(this._renderCanvasFile(resultShare.CARD_W, () => resultShare.CARD_H, (ctx) => resultShare.drawResultCard(ctx, model)))
    }
    return message
  },

  onLoad(options = {}) {
    // 与 iOS 的 scrollBounceBehavior(.basedOnSize) 一致：内容放得下时页面不能拖动。
    // 任何会改变页面内容的 setData 之后都重新量一次；展开类动画结束后再量一次。
    const setData = this.setData
    this.setData = (data, callback) => {
      if (data && ('calendarPillarParts' in data || 'calendarHourVeil' in data)) this._withPillarAnim(data)
      // 换页（切页签、进出结果页）时给新页面标上 page-enter，样式表让各块依次升起淡入；过一会儿撤掉，
      // 之后页面里再换内容（比如梅花、六壬切换）就不会又播一遍
      if (data && (('activeTab' in data && data.activeTab !== this.data.activeTab) || ('resultMode' in data && data.resultMode !== this.data.resultMode))) {
        data.pageEnter = true
        clearTimeout(this._pageEnterTimer)
        this._pageEnterTimer = setTimeout(() => setData.call(this, { pageEnter: false }), 700)
      }
      setData.call(this, data, callback)
      // 应期的柱子和曲线画在画布上，结果、单位、深浅色、主题色变了都要重画
      if (data && ('currentResult' in data || 'resultMode' in data || 'isDark' in data || 'themeVars' in data)) this._scheduleYqDraw()
      // 四柱滚动的逐帧更新不改变页面高度，不必重新量
      const rollFrame = data && Object.keys(data).every(k => k.indexOf('calendarPillarView.') === 0)
      if (data && !rollFrame && !('pageScrollable' in data) && !('termProgress' in data && Object.keys(data).length <= 4)) this._scheduleScrollCheck()
    }
    wx.showShareMenu({ menus: ['shareAppMessage'] })
    this._themeListener = (res) => this.onThemeChange(res)
    if (wx.onThemeChange) wx.onThemeChange(this._themeListener)
    const today = new Date()
    const selectedDate = formatDateLite(today)
    applyChromeTheme(this.data.isDark)
    const capsule = wx.getMenuButtonBoundingClientRect()
    // 展开常见问题时，这一条滚到胶囊按钮下方这个位置
    this._faqTopInset = capsule.bottom + 16
    const menuTop = capsule.bottom + 10
    this.setData({
      // 页头放在胶囊按钮下方；结果页的返回按钮与胶囊同一行，像系统导航栏
      pageTopStyle: `padding-top:${capsule.bottom + 18}px;`,
      // 提示气泡的上沿对齐胶囊按钮的上沿
      toastStyle: `top:${capsule.top}px;`,
      // 与其他页面页头右侧的“⋯”同一高度：页面顶部留白 + 按钮自身的 8rpx 上边距
      resultBarStyle: `top:calc(${capsule.bottom + 18}px + 8rpx);`,
      // 按钮下沿到第一个模块的距离，与模块之间的间距（.stack 的 36rpx）一样：8rpx 上边距 + 64rpx 按钮 + 36rpx
      resultTopStyle: `padding-top:calc(${capsule.bottom + 18}px + 108rpx);`,
      selectedDate,
      calendarYear: today.getFullYear(),
      calendarMonth: today.getMonth() + 1,
      calendarPickerValue: `${today.getFullYear()}-${pad(today.getMonth() + 1)}`,
    })
    // 扫这一卦的小程序码进来：scene 是 PBC 的紧凑写法（docs/cast-code-spec.md §5.2）；链接里也可以直接带 pbc
    const scene = options && options.scene ? decodeURIComponent(options.scene) : ''
    if (scene || (options && options.pbc)) {
      wx.nextTick(() => {
        let text = options.pbc ? decodeURIComponent(options.pbc) : ''
        if (!text) { try { text = castCode.encode(castCode.fromScene(scene)) } catch (err) { text = '' } }
        if (text) this.openSharedCast(text)
        else { this.showCustomToast('无法识别'); this.enterDefaultPage({}) }
      })
      return
    }
    if (options && options.s === SHARE_FLAG) {
      wx.nextTick(() => this.restoreSharedState(options))
      return
    }
    wx.nextTick(() => this.enterDefaultPage(options || {}))
  },

  enterDefaultPage(options = {}) {
    this.enterCalcHome()
  },

  buildShareMessage() {
    const params = this.getShareParams()
    const titleMap = {
      calc: '启新 · PBlossom',
      meihua: '梅花 · PBlossom',
      liuren: '六壬 · PBlossom',
      'liuren-form': '六壬 · PBlossom',
      xlr: '小六壬 · PBlossom',
      calendar: '时令 · PBlossom',
      history: '往昔 · PBlossom',
      help: '常见问题 · PBlossom',
    }
    return {
      title: this.getShareTitle(params, titleMap),
      path: buildSharePath(params),
    }
  },

  getShareTitle(params, titleMap) {
    if (params.p === 'meihua' && this.data.currentResult) {
      const name = this.data.currentResult.cards && this.data.currentResult.cards[0] && this.data.currentResult.cards[0].name
      return name ? `${name} · PBlossom` : titleMap.meihua
    }
    if (params.p === 'liuren' && this.data.liurenResult) {
      const courseTypes = this.data.liurenResult.liuren && this.data.liurenResult.liuren.courseTypes
      const courseName = courseTypes && courseTypes.length ? courseTypes.join(' / ') : ''
      return courseName ? `${courseName} · PBlossom` : titleMap.liuren
    }
    if (params.p === 'xlr' && this.data.xlrResult) return `小六壬 · ${this.data.xlrResult.palace.name} · PBlossom`
    return titleMap[params.p] || 'PBlossom'
  },

  getShareParams() {
    if (this.data.xlrMode && this.data.xlrResult) {
      const input = this.data.xlrResult
      const [d, tm] = String(input.solar).split(' ')
      return Object.assign({ s: SHARE_FLAG, p: 'xlr', d, tm, q: input.question || '' }, input.nums ? { n: input.nums.join('-') } : {})
    }
    if (this.data.liurenMode && this.data.liurenResult) {
      const input = this.getCurrentLiurenShareInput()
      if (input) {
        return Object.assign({
          s: SHARE_FLAG,
          p: 'liuren',
          d: input.dateStr,
          tm: input.timeStr,
          q: input.question || '',
          lon: input.longitude == null ? '' : input.longitude,
          la: input.locationAttempted ? 1 : '',
        }, this.getOverrideShareParams(input.overrides))
      }
    }

    if (this.data.currentResult) {
      const result = this.data.currentResult
      return {
        s: SHARE_FLAG,
        p: 'meihua',
        n: Array.isArray(result.inputNums) ? result.inputNums.join('.') : '',
        t: result.timestamp || '',
        g: result.ganzhiText || '',
        q: result.note || '',
      }
    }

    if (this.data.activeTab === 'calendar') {
      return {
        s: SHARE_FLAG,
        p: 'calendar',
        d: this.data.selectedDate || '',
        tm: this.data.calendarPreciseTime || '',
        tst: this.data.calendarCalibratedTst || '',
        tstd: this.data.calendarCalibratedDateStr || '',
        clr: this.data.calendarHourCleared ? 1 : '',
      }
    }

    if (this.data.activeTab === 'liuren') {
      const overrides = this.getLiurenOverridesFromForm()
      return Object.assign({
        s: SHARE_FLAG,
        p: 'liuren-form',
        d: this.data.liurenDateStr || '',
        tm: this.data.liurenTimeStr || '',
        q: this.data.liurenQuestion || '',
        lon: this.data.liurenLongitude == null ? '' : this.data.liurenLongitude,
        la: this.data.liurenLocationAttempted ? 1 : '',
      }, this.getOverrideShareParams(overrides))
    }

    return { s: SHARE_FLAG, p: this.data.activeTab || 'calc' }
  },

  getOverrideShareParams(overrides = {}) {
    return {
      mg: overrides.monthGeneral || '',
      hb: overrides.hourBranch || '',
      nm: overrides.nobleMode || '',
    }
  },

  getLiurenOverridesFromForm() {
    const { liurenMgIdx, liurenHbIdx, liurenNmIdx } = this.data
    return {
      monthGeneral: liurenMgIdx > 0 ? ZHI_12[liurenMgIdx - 1] : null,
      hourBranch: liurenHbIdx > 0 ? ZHI_12[liurenHbIdx - 1] : null,
      nobleMode: liurenNmIdx === 1 ? 'day' : liurenNmIdx === 2 ? 'night' : null,
    }
  },

  getCurrentLiurenShareInput() {
    const result = this.data.liurenResult
    if (!result) return null
    const hid = result._historyId
    const record = hid != null ? this.getHistoryItemsForWrite().find(item => item.id === hid) : null
    if (record && record.liurenInput) return record.liurenInput
    if (!this.data.liurenDateStr || !this.data.liurenTimeStr) return null
    return this.buildLiurenInput(
      this.data.liurenDateStr,
      this.data.liurenTimeStr,
      result.question || this.data.liurenQuestion || '',
      this.data.liurenLongitude,
      this.data.liurenLocationAttempted,
      this.getLiurenOverridesFromForm()
    )
  },

  restoreSharedState(options = {}) {
    const page = options.p || 'calc'
    if (page === 'meihua') { this.restoreSharedMeihua(options); return }
    if (page === 'liuren') { this.restoreSharedLiuren(options); return }
    if (page === 'liuren-form') { this.restoreSharedLiurenForm(options); return }
    if (page === 'xlr') { this.restoreSharedXlr(options); return }
    if (page === 'calendar') { this.restoreSharedCalendar(options); return }
    if (page === 'history') { this.switchToSharedTab('history'); return }
    if (page === 'help') { this.switchToSharedTab('help'); return }
    this.enterCalcHome()
  },

  switchToSharedTab(tab) {
    this.setData({
      activeTab: tab,
      resultMode: false,
      liurenMode: false,
      xlrMode: false,
      currentResult: null,
    })
    if (tab === 'history') this.ensureHistoryLoaded()
    this._scrollToTop()
  },

  restoreSharedMeihua(options) {
    const inputNums = parseShareNumbers(options.n)
    if (inputNums.length !== 3) { this.enterCalcHome(); return }
    const storedItem = {
      inputNums,
      timestamp: decodeShare(options.t),
      ganzhiText: decodeShare(options.g),
      note: decodeShare(options.q),
      id: Date.now(),
    }
    const result = loadDivinationUtils().recalculateFromStored(storedItem)
    const historyItems = this.prependHistoryItem(result)
    this.enterPlumResult(result, 'history', {
      historyItems,
      calcInput: inputNums.join(', '),
      canSubmit: true,
    })
  },

  restoreSharedLiuren(options) {
    const rawDateStr = decodeShare(options.d)
    const rawTimeStr = decodeShare(options.tm)
    const normalizedInput = normalizeLiurenInput({ dateStr: rawDateStr, timeStr: rawTimeStr })
    const dateStr = normalizedInput.dateStr
    const timeStr = normalizedInput.timeStr
    if (!dateStr || !timeStr) { this.enterLiurenForm(); return }
    const question = decodeShare(options.q)
    const overrides = parseShareOverrides(options)
    const lonValue = decodeShare(options.lon)
    const longitude = lonValue === '' ? null : Number(lonValue)
    const locationAttempted = options.la === '1'
    const result = loadLiurenUtils().performLiuren({
      dateStr,
      timeStr,
      question,
      longitude: Number.isFinite(longitude) ? longitude : null,
      overrides,
    })
    result.calendar.locationAttempted = locationAttempted
    const input = this.buildLiurenInput(dateStr, timeStr, question, Number.isFinite(longitude) ? longitude : null, locationAttempted, overrides)
    const record = this.buildLiurenHistoryRecord(result, input)
    const historyItems = this.prependHistoryItem(record)
    this.enterLiurenResult(result, 'history', {
      historyItems,
      liurenCustomTime: true,
      liurenDateStr: dateStr,
      liurenDateDisplay: formatDateDisplay(dateStr),
      liurenTimeStr: timeStr,
      liurenTimeDisplay: formatTimeDisplay(timeStr),
      liurenTimePickerValue: timeStrToPickerValue(timeStr),
      liurenQuestion: question,
      liurenLongitude: Number.isFinite(longitude) ? longitude : null,
      liurenLongitudeText: Number.isFinite(longitude) ? formatLongitudeText(longitude) : '',
      liurenLocationAttempted: locationAttempted,
      liurenAutoLocationDone: locationAttempted,
      liurenMgIdx: overrides.monthGeneral ? ZHI_12.indexOf(overrides.monthGeneral) + 1 : 0,
      liurenHbIdx: overrides.hourBranch ? ZHI_12.indexOf(overrides.hourBranch) + 1 : 0,
      liurenNmIdx: overrides.nobleMode === 'day' ? 1 : overrides.nobleMode === 'night' ? 2 : 0,
    })
  },

  // 别人转来的小六壬：按同一时间重新起课，存进往昔
  restoreSharedXlr(options) {
    const dateStr = normalizeDateText(decodeShare(options.d))
    const timeStr = normalizeTimeText(decodeShare(options.tm))
    if (!dateStr || !timeStr) { this.enterCalcHome(); return }
    const nums = loadXlrUtils().cleanNums(String(decodeShare(options.n) || '').split('-'))
    const xlrInput = Object.assign({ dateStr, timeStr, question: decodeShare(options.q) || '' }, nums ? { nums } : {})
    const result = loadXlrUtils().performXiaoliuren(xlrInput)
    result.tags = []
    const historyItems = this.prependHistoryItem(this.buildXlrHistoryRecord(result, xlrInput))
    this.enterXlrResult(result, 'history', { historyItems })
  },

  restoreSharedLiurenForm(options) {
    const normalizedInput = normalizeLiurenInput({ dateStr: decodeShare(options.d), timeStr: decodeShare(options.tm) })
    const dateStr = normalizedInput.dateStr
    const timeStr = normalizedInput.timeStr
    const overrides = parseShareOverrides(options)
    const lonValue = decodeShare(options.lon)
    this.enterLiurenForm({
      liurenCustomTime: Boolean(dateStr && timeStr),
      liurenDateStr: dateStr || this.data.liurenDateStr,
      liurenDateDisplay: dateStr ? formatDateDisplay(dateStr) : this.data.liurenDateDisplay,
      liurenTimeStr: timeStr || this.data.liurenTimeStr,
      liurenTimeDisplay: timeStr ? formatTimeDisplay(timeStr) : this.data.liurenTimeDisplay,
      liurenTimePickerValue: timeStr ? timeStrToPickerValue(timeStr) : this.data.liurenTimePickerValue,
      liurenQuestion: decodeShare(options.q),
      liurenLongitude: lonValue === '' ? null : Number(lonValue),
      liurenLongitudeText: lonValue === '' ? '' : formatLongitudeText(Number(lonValue)),
      liurenLocationAttempted: options.la === '1',
      liurenAutoLocationDone: options.la === '1',
      liurenMgIdx: overrides.monthGeneral ? ZHI_12.indexOf(overrides.monthGeneral) + 1 : 0,
      liurenHbIdx: overrides.hourBranch ? ZHI_12.indexOf(overrides.hourBranch) + 1 : 0,
      liurenNmIdx: overrides.nobleMode === 'day' ? 1 : overrides.nobleMode === 'night' ? 2 : 0,
    })
  },

  restoreSharedCalendar(options) {
    const dateStr = decodeShare(options.d) || formatDateLite(new Date())
    const timeStr = decodeShare(options.tm) || formatTimeLite(new Date())
    const tst = decodeShare(options.tst)
    const tstDate = decodeShare(options.tstd)
    const parts = dateStr.split('-').map(Number)
    if (!parts[0] || !parts[1] || !parts[2]) { this._initCalendarTab(); return }
    const date = new Date(parts[0], parts[1] - 1, parts[2])
    this.setData({
      activeTab: 'calendar',
      resultMode: false,
      currentResult: null,
      liurenMode: false,
      xlrMode: false,
      calendarReady: true,
      selectedDate: dateStr,
      calendarPreciseTime: timeStr,
      calendarTimePickerValue: timeStrToPickerValue(timeStr),
      calendarCalibratedTst: tst || null,
      calendarCalibratedDateStr: tstDate || null,
      calendarHourCleared: options.clr === '1',
    })
    this.setCalendarMonth(date)
    this.setSelectedDate(date)
    this._scrollToTop()
  },

  // 系统深浅色切换。页面本身收不到 onThemeChange（只有 App 有），在 onLoad 里用 wx.onThemeChange 注册。
  // 只在“跟随系统”时生效；颜色变量由 .app.dark 切换，主题色、背景柔光是脚本算好写进来的，在 _applyDark 里重算
  onThemeChange(res) {
    if (this.data.appearance !== 'system') return
    this._applyDark(res.theme === 'dark')
  },

  onUnload() {
    if (wx.offThemeChange && this._themeListener) wx.offThemeChange(this._themeListener)
    clearInterval(this._nowTimer)
  },

  onHide() {
    clearInterval(this._nowTimer)
  },

  onShow() {
    // 小程序在后台时切换了深浅色，回到前台再对一次
    this._applyDark(getIsDark(this.data.appearance))
    // 四时主题：放在后台跨了节（换了月支）也要换色
    if (this.data.accentId === 'season') this.setData({ accentOptions: accentSwatches(), themeVars: buildThemeVars('season', this.data.isDark) })
    this._tickNowStrip()
    // “此刻”跟着时钟走：每几秒对一次，换时辰、换日、交节时变了的那一柱翻上来（与时令的四柱同一种动画）
    clearInterval(this._nowTimer)
    this._nowTimer = setInterval(() => this._tickNowStrip(), 5000)
    // 打开后空闲时先把往昔读好，第一次点「往昔」不用现算
    clearTimeout(this._historyPreload)
    this._historyPreload = setTimeout(() => { if (!this.data.historyLoaded) this.ensureHistoryLoaded() }, 1500)
    if (!this.data.currentResult) return
    const currentResult = loadDivinationUtils().decorateResult(this.data.currentResult)
    this.setData({ currentResult })
  },

  // ── Page state helpers ───────────────────────────────────────────────────

  getLiurenFormState(date = new Date()) {
    const liurenCustomTime = Boolean(this.data && this.data.liurenCustomTime)
    const liurenDateStr = liurenCustomTime ? this.data.liurenDateStr : formatDateLite(date)
    const liurenTimeStr = liurenCustomTime ? this.data.liurenTimeStr : formatTimeLite(date)
    const liurenLongitude = this.data ? this.data.liurenLongitude : null
    const liurenAutoLocationDone = Boolean(this.data && this.data.liurenAutoLocationDone)
    return Object.assign(this.buildNowStrip(date), {
      activeTab: 'liuren',
      calcMethod: 'liuren',
      homeDisplayMethod: 'liuren',
      homeModePhase: '',
      resultMode: false,
      liurenCustomTime,
      liurenDateStr,
      liurenDateDisplay: formatDateDisplay(liurenDateStr),
      liurenTimeStr,
      liurenTimeDisplay: formatTimeDisplay(liurenTimeStr),
      liurenTimePickerValue: timeStrToPickerValue(liurenTimeStr),
      liurenMode: false,
      xlrMode: false,
      liurenQuestion: '',
      liurenResult: null,
      liurenLongitude,
      liurenLongitudeText: formatLongitudeText(liurenLongitude),
      liurenLocationAttempted: liurenAutoLocationDone || Boolean(liurenLongitude),
      liurenAutoLocationDone,
      // 切页、切换梅花/六壬都会经过这里；高级设置属于当前界面状态，不能随表单初始化清空。
      liurenAdvanced: Boolean(this.data && this.data.liurenAdvanced),
      liurenAdvStyle: this.data && this.data.liurenAdvanced ? this.data.liurenAdvStyle : 'height:0;',
      liurenMgIdx: this.data && this.data.liurenMgIdx || 0,
      liurenHbIdx: this.data && this.data.liurenHbIdx || 0,
      liurenNmIdx: this.data && this.data.liurenNmIdx || 0,
    })
  },

  _tickNowStrip() {
    if ((this.data.activeTab !== 'calc' && this.data.activeTab !== 'liuren') || this.data.resultMode) return
    // 梅花、六壬共用时钟：自动模式持续刷新，手动编辑后固定；“现在”恢复自动模式。
    if (this.data.calcAdvanced && !this.data.calcCustomTime && this.data.calcMethod === 'meihua') this.resetCalcTimeToNow()
    if (!this.data.liurenCustomTime && this.data.calcMethod === 'liuren') this.resetLiurenToNow()
    if (!this.data.xlrCustomTime && this.data.calcMethod === 'xiaoliuren') this.resetXlrToNow()
    const strip = this.buildNowStrip()
    const old = this.data.nowPillars || []
    if (strip.nowLunar === this.data.nowLunar && strip.nowPillars.every((p, i) => old[i] && old[i].gz === p.gz)) return
    this.setData(strip)
  },

  // 启新页顶部“此刻”的四柱（23 点起算次日，与起卦一致）。
  // 时间用手机的系统时间和时区，与起卦一致；跟上次显示的比，变了的柱带上翻牌动画
  buildNowStrip(now = new Date()) {
    const calUtils = loadCalendarUtils()
    const hour = now.getHours()
    // 晚子时的日柱由 getCalendarInfo 自己按次日计
    const info = calUtils.getCalendarInfo(now)
    const hourIndex = hour === 23 ? 0 : Math.floor((hour + 1) / 2) % 12
    const hourGz = calUtils.getHourGanZhi(info.gzDay.charAt(0), hourIndex)
    const lunarInfo = calUtils.getCalendarInfo(now)
    return {
      nowLunar: lunarInfo.lunar,
      nowPillars: [info.gzYear, info.gzMonth, info.gzDay, hourGz].map((gz, i) => {
        const old = this.data && this.data.nowPillars && this.data.nowPillars[i]
        if (!old || !old.gz || old.gz === gz) return { key: `now-${i}`, gz, parts: makeGanzhiParts(gz), anim: '' }
        // 时间只会往后走，新字总是从下方升起；a / b 轮流用，下一次变化才会重新播放
        const flip = old.anim && old.anim.slice(-1) === 'a' ? 'b' : 'a'
        return { key: `now-${i}`, gz, parts: makeGanzhiParts(gz), anim: `pillar-roll-up-${flip}` }
      }),
      nowRollStyle: `animation-duration:${ROLL_STEP_MAX_MS}ms;`,
    }
  },

  enterCalcHome(extra = {}) {
    const nextData = Object.assign({
      activeTab: 'calc',
      calcMethod: 'meihua',
      homeDisplayMethod: 'meihua',
      homeModePhase: '',
      resultMode: false,
      currentResult: null,
      liurenMode: false,
      xlrMode: false,
    }, extra)
    if (!nextData.calcInput) {
      nextData.calcSeedDigits = ['', '', '']
      nextData.calcDigits = ['', '', '']
      nextData.calcInput = ''
      nextData.calcSeedFlags = [false, false, false]
      nextData.canSubmit = false
    } else if (Object.prototype.hasOwnProperty.call(nextData, 'calcInput')) {
      nextData.calcDigits = this.getCalcDigits(nextData.calcInput)
      nextData.calcSeedDigits = ['', '', '']
      nextData.calcSeedFlags = [false, false, false]
      nextData.canSubmit = nextData.calcDigits.every(s => /^\d+$/.test(s))
    }
    nextData.calcFocus0 = false
    nextData.calcFocus1 = false
    nextData.calcFocus2 = false
    nextData.calcActiveIndex = -1
    nextData.calcCaptions = makeCalcCaptions(nextData.calcDigits || this.data.calcDigits, nextData.calcSeedDigits || this.data.calcSeedDigits, HEXAGRAMS_DATA.trigrams)
    Object.assign(nextData, this.buildNowStrip())
    this.setData(nextData)
    this._scrollToTop()
  },

  enterPlumResult(currentResult, sourceTab = 'calc', extra = {}) {
    this._pauseAmbient(700)
    this.setData(Object.assign({
      activeTab: sourceTab,
      currentResult,
      resultMode: true,
      liurenMode: false,
      xlrMode: false,
    }, extra))
    this._scrollToTop()
  },

  enterLiurenForm(extra = {}) {
    this.setData(Object.assign(this.getLiurenFormState(new Date()), extra))
    this._scrollToTop()
  },

  enterLiurenResult(liurenResult, sourceTab = 'liuren', extra = {}) {
    this._pauseAmbient(700)
    const displayData = buildLiurenDisplayData(liurenResult)
    // 结果类型只决定当前如何展示，不能修改启新表单独立保留的模式选择。
    this.setData(Object.assign({
      activeTab: sourceTab,
      liurenResult,
      liurenMode: true,
      xlrMode: false,
      resultMode: true,
      currentResult: null,
    }, displayData, extra))
    this._scrollToTop()
  },

  // ── Tab switching ─────────────────────────────────────────────────────────

  // 主内容在 .content-scroll 这个 scroll-view 里滚动；duration 只在 animated 时生效
  _scrollPageTo(top, duration = 0) {
    wx.createSelectorQuery().in(this).select('.content-scroll').node((res) => {
      if (res && res.node) res.node.scrollTo({ top, animated: duration > 0, duration })
    }).exec()
  },

  _scrollToTop(animated = false) {
    wx.nextTick(() => this._scrollPageTo(0, animated ? 300 : 0))
  },

  // 展开 / 收起之类的动画期间暂停背景柔光，把帧留给动画（与节气条动画同一做法）
  _pauseAmbient(ms = 500) {
    if (this._ambientTimer) clearTimeout(this._ambientTimer)
    if (!this.data.motionBusy) this.setData({ motionBusy: true })
    this._ambientTimer = setTimeout(() => {
      this._ambientTimer = null
      this.setData({ motionBusy: false })
    }, ms)
  },

  // Web 将定位与展开合为一次动画；小程序保留原生滚动的高度补偿。
  _scrollFaqTo(target) {
    if (wx.scrollFaqTo) {
      this._faqGrowingUntil = Date.now() + 500
      if (!this.data.pageScrollable) this.setData({ pageScrollable: true })
      wx.nextTick(() => wx.scrollFaqTo(target))
      return
    }
    const scroll = (top, then) => {
      this._scrollPageTo(top, 420)
      if (then) then()
    }
    this._faqGrowingUntil = Date.now() + 430
    if (!this.data.pageScrollable) this.setData({ pageScrollable: true })
    wx.nextTick(() => scroll(target, () => {
      clearTimeout(this._faqScrollTimer)
      this._faqScrollTimer = setTimeout(() => {
        wx.createSelectorQuery().in(this).select('.content-scroll').scrollOffset().exec((r) => {
          const now = r && r[0] ? r[0].scrollTop : target
          if (Math.abs(now - target) > 2) scroll(target)
        })
      }, 460)
    }))
  },

  // 收起全部常见问题，并使尚未返回的测量和定位失效。
  _collapseFaq() {
    this._faqToggleRun = (this._faqToggleRun || 0) + 1
    clearTimeout(this._faqScrollTimer)
    if (wx.cancelFaqScroll) wx.cancelFaqScroll()
    const patch = {}
    this.data.faqItems.forEach((item, i) => {
      if (item.open) {
        patch[`faqItems[${i}].open`] = false
        patch[`faqItems[${i}].answerStyle`] = 'height:0;'
      }
    })
    if (Object.keys(patch).length) { this._pauseAmbient(); this.setData(patch) }
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    // 换页时新页面的卡片会依次升起，这段时间暂停背景柔光，把帧留给进场动画
    this._pauseAmbient(600)
    if (tab === 'help') {
      // 点常见问题页签：收起全部问题并回到最上面；已经在这一页时平滑滚上去
      const already = this.data.activeTab === 'help'
      this._collapseFaq()
      if (already) { this._scrollToTop(true); return }
    }
    if (tab === 'calc') {
      const onHome = (this.data.activeTab === 'calc' || this.data.activeTab === 'liuren') && !this.data.resultMode
      if (onHome) return
      if (this.data.calcMethod === 'liuren') this.enterLiurenCalcForm()
      else if (this.data.calcMethod === 'xiaoliuren') this.enterXlrCalcForm()
      else this.resetCalc()
      return
    }
    if (tab === 'calendar') {
      // 已经在时令页时再点这个页签：回到此刻；从别的页签切过来：保留原来看的日期
      if (this.data.activeTab === 'calendar' && !this.data.resultMode) this.calendarNow()
      else this._initCalendarTab(true)
      return
    }
    if (tab === 'liuren') {
      this.enterLiurenForm()
      return
    }
    // 已经在往昔列表上再点往昔：平滑滚回最上面（Xik 2026-12-11）
    if (tab === 'history' && this.data.activeTab === 'history' && !this.data.resultMode) {
      this._historyScrollTop = 0
      this._scrollHistoryTo(0, true)
      return
    }
    const next = {
      activeTab: tab,
      resultMode: false,
      liurenMode: false,
      xlrMode: false,
      currentResult: null,
      liurenResult: null,
      xlrResult: null,
    }
    // 回到往昔（从别的页签、从结果页返回、在结果页点往昔页签）都接着上次看到的地方，筛选也保留，
    // 不再每次从最上面、从「全部」看起（Xik 2026-12-11）；要回顶部就在往昔上再点一下往昔
    if (tab === 'history') next.historyScrolled = (this._historyScrollTop || 0) > 2
    // 列表渲染出来以后再滚过去（setData 的回调在渲染完成后执行）
    const top = tab === 'history' ? (this._historyScrollTop || 0) : 0
    this.setData(next, top ? () => this._scrollHistoryTo(top, false) : undefined)
    if (tab === 'history') this.ensureHistoryLoaded()
    this._scrollToTop()
  },

  // 往昔列表每次重新出现都是新的滚动区，等它渲染出来再滚到记下的位置
  _scrollHistoryTo(top, animated) {
    wx.nextTick(() => {
      wx.createSelectorQuery().in(this).select('.history-scroll').node((res) => {
        if (res && res.node) res.node.scrollTo({ top, animated, duration: animated ? 300 : 0 })
      }).exec()
    })
  },

  // 结果页左上角的返回：回到来的地方
  goBack() {
    if (this.data.activeTab === 'history') {
      this.switchTab({ currentTarget: { dataset: { tab: 'history', keepFilter: true } } })
      return
    }
    if (this.data.liurenMode) {
      this.enterLiurenCalcForm()
      return
    }
    if (this.data.xlrMode) {
      this.enterXlrCalcForm()
      return
    }
    this.enterCalcHome()
  },

  copyResult() {
    if (this.data.liurenMode) this.copyLiurenResult()
    else if (this.data.xlrMode) this.copyXlrResult()
    else this.copyCurrentResult()
  },

  openResultMenu() {
    // PBC（PBCode，卦码，docs/cast-code-spec.md）：只给一种，就是完整的——卦本身连同问事、标签、应验（Xik 2026-12-10：两种容易混）
    const record = this.getCurrentCastRecord()
    const cast = record ? (() => { try { return castCode.fromRecord(record) } catch (err) { return null } })() : null
    const actions = [['复制文字', () => this.copyResult()]]
    if (cast) actions.push(['复制 PBC', () => this.copyCastCode()])
    actions.push(['导出图片', () => this.exportResultImage()])
    wx.showActionSheet({
      itemList: actions.map(a => a[0]),
      success: (res) => { const a = actions[res.tapIndex]; if (a) a[1]() },
    })
  },

  // 当前结果页对应的往昔记录（存储格式）；还没存进往昔时为 null
  getCurrentCastRecord() {
    let id = null
    if (this.data.xlrMode && this.data.xlrResult) id = this.data.xlrResult._historyId
    else if (this.data.liurenMode && this.data.liurenResult) id = this.data.liurenResult._historyId
    else if (this.data.currentResult) id = this.data.currentResult.id
    const record = id == null ? null : this.getHistoryItemsForWrite().find(r => r.id === id)
    return record ? this.serializeHistoryItem(record) : null
  },

  copyCastCode() {
    let code
    try {
      code = castCode.encode(castCode.fromRecord(this.getCurrentCastRecord()))
    } catch (err) {
      this.showCustomToast('生成失败')
      return
    }
    wx.setClipboardData({ data: castCode.format(code), success: () => this.showCopiedToast('PBC 已复制') })
  },

  // 一条 PBC → 排盘、存进往昔，返回记录 id；不成功时抛出带提示语的错误。PBC 只带起卦参数，结果都在这里现算
  _importCast(text) {
    let decoded
    try { decoded = castCode.decode(text) } catch (err) { throw new Error(err && err.message ? err.message : 'PBC 无法识别') }
    const input = castCode.toInput(decoded.cast)
    const year = decoded.cast.time.y
    // 排盘按北京时间、1900–2100 年的历表算；别的时区、年份先不接
    if (input.offset !== 480) throw new Error('暂不支持东八区以外的 PBC')
    if (year < 1900 || year > 2100) throw new Error('暂时只能排 1900–2100 年的卦')
    const annotate = (obj) => Object.assign(obj, input.tags.length ? { tags: input.tags } : {}, input.accuracy ? { accuracy: input.accuracy } : {})
    let record
    try {
      if (input.method === 'meihua') {
        const divUtils = loadDivinationUtils()
        record = annotate(divUtils.decorateResult(divUtils.performDivination(input.nums, input.wallMs)))
        record.note = input.question
      } else if (input.method === 'liuren') {
        const result = annotate(loadLiurenUtils().performLiuren({
          dateStr: input.dateStr, timeStr: input.timeStr, question: input.question, longitude: input.longitude, overrides: input.overrides,
        }))
        const liurenInput = this.buildLiurenInput(input.dateStr, input.timeStr, input.question, input.longitude, false, input.overrides)
        record = annotate(this.buildLiurenHistoryRecord(result, liurenInput))
      } else {
        const xlrInput = Object.assign({ dateStr: input.dateStr, timeStr: input.timeStr, question: input.question }, input.nums ? { nums: input.nums } : {})
        const result = annotate(loadXlrUtils().performXiaoliuren(xlrInput))
        record = annotate(this.buildXlrHistoryRecord(result, xlrInput))
      }
    } catch (err) {
      console.error('PBC 导入错误:', err)
      throw new Error('PBC 无法排盘')
    }
    // 往昔里已有同一卦时不另存一条，用原来那条的 id
    const identity = this.getHistoryIdentity(record)
    this.prependHistoryItem(record)
    const saved = this.getHistoryItemsForWrite().find(item => this.getHistoryIdentity(item) === identity)
    return saved ? saved.id : null
  },

  // 剪贴板里的一条或多条 PBC（“复制全部 PBC”导出的每行一条）：按原来的先后存回往昔
  importCastCodes(codes) {
    let ok = 0
    codes.slice().reverse().forEach((code) => {
      try { this._importCast(code); ok++ } catch (err) { /* 失败原因不弹出来，顶部通知只说无法识别（Xik 2026-12-11） */ }
    })
    if (codes.length === 1) { this.showCustomToast(ok ? '导入成功' : '无法识别'); return }
    this.showCustomToast(ok ? `已导入 ${ok} 条` : '无法识别')
  },

  // 往昔里的全部记录 → 每行一条完整 PBC（含问事、标签、反馈），复制到剪贴板；可整段贴回“从剪贴板导入”
  copyAllCastCodes() {
    const lines = this._allCastLines()
    if (!lines.length) { this.showCustomToast('暂无记录'); return }
    wx.setClipboardData({
      data: lines.join('\n'),
      success: () => this.showCopiedToast('PBC 已复制'),
    })
  },

  _allCastLines() {
    const lines = []
    this.getHistoryItemsForWrite().forEach((item) => {
      try { lines.push(castCode.format(castCode.encode(castCode.fromRecord(this.serializeHistoryItem(item))))) } catch (err) { /* 备注超长的旧记录生不成 PBC，跳过 */ }
    })
    return lines
  },

  // 往昔全部记录导出成一个 txt 文件，每行一条 PBC，和「复制全部 PBC」内容一样（Xik 2026-12-11）。
  // 文件可以存下来备份；要导回时打开文件全选复制，再「从剪贴板导入」。
  // 网页由 runtime.js 的 wx.saveTextFile 下载或交给系统分享；小程序写进本地文件后用「发送给朋友 / 文件传输助手」带出去
  exportCastFile() {
    const lines = this._allCastLines()
    if (!lines.length) { this.showCustomToast('暂无记录'); return }
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const name = `PBlossom-PBC-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.txt`
    const data = lines.join('\n') + '\n'
    const failed = (err) => { if (!/cancel/i.test(String(err && err.errMsg))) this.showCustomToast('导出失败') }
    if (wx.saveTextFile) {
      wx.saveTextFile({ name, data, success: () => this.showCustomToast('已导出'), fail: failed })
      return
    }
    const filePath = `${wx.env.USER_DATA_PATH}/${name}`
    wx.getFileSystemManager().writeFile({
      filePath,
      data,
      encoding: 'utf8',
      success: () => wx.shareFileMessage({ filePath, fileName: name, success: () => this.showCustomToast('已导出'), fail: failed }),
      fail: failed,
    })
  },

  // 扫小程序码（scene）或带 pbc 参数的链接进来：排盘、存进往昔，直接打开这一卦
  openSharedCast(text) {
    let id
    try { id = this._importCast(text) } catch (err) {
      this.showCustomToast('无法识别')
      this.enterDefaultPage({})
      return
    }
    if (id == null) { this.enterDefaultPage({}); return }
    this.openHistoryItem({ currentTarget: { dataset: { id } } })
  },

  onCalcFocus(e) { this.setData({ calcActiveIndex: Number(e.currentTarget.dataset.index) }) },
  // 失去焦点时把这一格的 focus 标记也清掉：否则标记一直是 true，再点同一格时数据没变，键盘不会再弹出
  onCalcBlur(e) {
    const index = Number(e.currentTarget.dataset.index)
    const patch = { [`calcFocus${index}`]: false }
    if (this.data.calcActiveIndex === index) patch.calcActiveIndex = -1
    this.setData(patch)
  },

  // 点格子任何位置都能输入（输入框本身只占中间一条）
  onCalcTileTap(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (this.data[`calcFocus${index}`]) return
    this.focusCalcDigit(index)
  },


  // 展开时量出内容高度再写进去，收起写 0；连点时以最后一次为准，动画从当前高度接着走
  // 可打断：展开时直接用上次量到的高度，和“展开”同一帧写进去，不等测量；
  // 连点时高度过渡从当前位置掉头。量完若高度变了（标签增减）再补一次
  toggleTagFilter() {
    const run = this._filterRun = (this._filterRun || 0) + 1
    if (this.data.tagFilterOpen) { this.setData({ tagFilterOpen: false, filterStyle: 'height:0;' }); return }
    const known = this._filterH
    this.setData(Object.assign({ tagFilterOpen: true }, known ? { filterStyle: `height:${known}px;` } : {}))
    this.createSelectorQuery().select('#filter-inner').boundingClientRect().exec((res) => {
      if (this._filterRun !== run || !this.data.tagFilterOpen) return
      // 向上取整：小数高度会让最下一行胶囊的下边压在裁切线上，iOS 取消选中后那一行像素不重画，留下一道黑线
      const h = res && res[0] ? Math.ceil(res[0].height) : 60
      this._filterH = h
      if (h !== known) this.setData({ filterStyle: `height:${h}px;` })
    })
  },
  // 往昔按标签筛：和结果页一样单选，点另一个就换成它，再点取消（Xik 2026-12-10：不需要选两个标签）
  setHistoryTag(e) {
    this.setData({ historyTagSel: tagUtils.selectTag(this.data.historyTagSel, e.currentTarget.dataset.tag) })
  },
  // 方法单选：一条记录只有一种方法，和标签一起取交集时不能多选；点已选的取消，点别的换成它
  setHistoryType(e) {
    const t = e.currentTarget.dataset.type
    this.setData({ historyTypeSel: this.data.historyTypeSel[0] === t ? [] : [t] })
  },
  // 年份单选：一条记录只属于一年
  setHistoryYear(e) {
    const y = e.currentTarget.dataset.year
    this.setData({ historyYearSel: this.data.historyYearSel[0] === y ? [] : [y] })
  },
  // 反馈单选：一条记录只有一个评价
  setHistoryAcc(e) {
    const v = e.currentTarget.dataset.v
    this.setData({ historyAccSel: this.data.historyAccSel[0] === v ? [] : [v] })
  },
  clearHistoryTags() { this.setData({ historyTypeSel: [], historyYearSel: [], historyAccSel: [], historyTagSel: [] }) },

  // ── 结果页标签：梅花、六壬共用；改了就存进往昔里对应的那条记录 ──
  // 物象全表：点体用、物象里的卦名，在卦象卡里展开这一卦的万物属类；再点同一卦收起。只在网页有（utils/features.js）
  toggleWuxiang(e) {
    const name = e.currentTarget.dataset.name
    const r = this.data.currentResult
    if (!features.SHOW_WUXIANG || !r || !name) return
    const key = r.id || r.timestamp
    const cur = this.data.wxFull
    if (cur && cur.key === key && cur.name === name) { this.setData({ wxFull: null }); return }
    const rows = require('../../utils/wanxiang.js').fullTable(name)
    if (rows.length) this.setData({ wxFull: { key, name, rows } })
  },

  // 物象“看哪方面”：只在这次看的时候切换，不保存；换标签、换卦都回到第一个（页面按 wxAspectKey 判断）
  setWxAspect(e) {
    const r = this.data.currentResult
    if (!r) return
    // 记下是哪一卦、哪个标签下选的；换了卦或标签，页面上就按第一个显示
    this.setData({ wxAspect: Number(e.currentTarget.dataset.i) || 0, wxAspectKey: String(r.id || r.timestamp) + ((r.tags && r.tags[0]) || '') })
  },

  toggleResultTag(e) {
    // 单选：点另一个就换成它，点已选的就取消（Xik 2026-12-10）
    const tag = e.currentTarget.dataset.tag
    this._setResultTags((tags) => tagUtils.selectTag(tags, tag))
  },

  _resultTags() {
    const r = this.data.xlrMode ? this.data.xlrResult : this.data.liurenMode ? this.data.liurenResult : this.data.currentResult
    return tagUtils.cleanTags(r && r.tags)
  },

  _setResultTags(update) {
    const r = this.data.xlrMode ? this.data.xlrResult : this.data.liurenMode ? this.data.liurenResult : this.data.currentResult
    if (r) this._patchResult({ tags: update(r.tags) })
  },

  // 反馈：卦主事后自己选符合、部分、不符，再点一次取消；只记在这条记录里，不进海报（Xik 2026-12-10）
  setResultAccuracy(e) {
    const v = e.currentTarget.dataset.v
    const r = this.data.xlrMode ? this.data.xlrResult : this.data.liurenMode ? this.data.liurenResult : this.data.currentResult
    if (!r) return
    const next = r.accuracy === v ? '' : v
    // 先写滑块的动画方式：从没选到选中时原地出现（accJump），选中之间切换才滑过去；取消时停在原处淡出
    this.setData({ accJump: !r.accuracy, accLast: next || r.accuracy || '' })
    this._patchResult({ accuracy: next })
  },

  // 改当前结果的几个字段，并写回往昔里对应的那条（三种方法存法不同）
  _patchResult(patch) {
    if (this.data.xlrMode && this.data.xlrResult) {
      const xlrResult = Object.assign({}, this.data.xlrResult, patch)
      const hid = xlrResult._historyId
      if (hid == null) { this.setData({ xlrResult }); return }
      const historyItems = this.getHistoryItemsForWrite().map(r => (r.id === hid ? Object.assign({}, r, patch, { xlrResult }) : r))
      this.saveHistoryItems(historyItems, { xlrResult })
      return
    }
    if (this.data.liurenMode && this.data.liurenResult) {
      const liurenResult = Object.assign({}, this.data.liurenResult, patch)
      const hid = liurenResult._historyId
      if (hid == null) { this.setData({ liurenResult }); return }
      const historyItems = this.getHistoryItemsForWrite().map(r => (r.id === hid ? Object.assign({}, r, patch, { liurenResult }) : r))
      this.saveHistoryItems(historyItems, { liurenResult })
      return
    }
    if (!this.data.currentResult) return
    const currentResult = Object.assign({}, this.data.currentResult, patch)
    const historyItems = this.getHistoryItemsForWrite().map(r => (r.id === currentResult.id ? Object.assign({}, r, patch) : r))
    this.saveHistoryItems(historyItems, { currentResult })
  },

  openHistoryMenu() {
    wx.showActionSheet({
      // 不提供“清空全部记录”：误触的后果太大，记录只能逐条长按删除
      itemList: ['从剪贴板导入', '复制全部 PBC', '导出全部记录'],
      success: (res) => {
        if (res.tapIndex === 0) this.importFromClipboard()
        if (res.tapIndex === 1) this.copyAllCastCodes()
        if (res.tapIndex === 2) this.exportCastFile()
      },
    })
  },

  confirmDeleteHistory(e) {
    const id = Number(e.currentTarget.dataset.id)
    this._deleteJustCompleted = true
    wx.showModal({
      title: '删除这条记录？',
      confirmText: '删除',
      // 危险操作用微信设计规范（WeUI）里的警示红
      confirmColor: '#FA5151',
      success: (res) => { if (res.confirm) this._onDeleteComplete(id) },
      complete: () => { setTimeout(() => { this._deleteJustCompleted = false }, 300) },
    })
  },

  selectAccent(e) {
    const accentId = e.currentTarget.dataset.id
    try { wx.setStorageSync(ACCENT_KEY, accentId) } catch (err) {}
    this.setData({ accentId, themeVars: buildThemeVars(accentId, this.data.isDark) })
  },

  selectElementStyle(e) {
    const elementStyle = e.currentTarget.dataset.id
    try { wx.setStorageSync(ELEMENT_STYLE_KEY, elementStyle) } catch (err) {}
    this.setData({ elementStyle })
  },

  selectAppearance(e) {
    const appearance = e.currentTarget.dataset.id
    if (appearance === this.data.appearance) return
    try { wx.setStorageSync(APPEARANCE_KEY, appearance) } catch (err) {}
    this.setData({ appearance })
    this._applyDark(getIsDark(appearance))
  },

  _applyDark(isDark) {
    applyChromeTheme(isDark)
    if (isDark === this.data.isDark) return
    this.setData({
      isDark,
      themeVars: buildThemeVars(this.data.accentId, isDark),
    })
  },

  onLiurenTrueSolarToggle(e) {
    if (e.detail.value) {
      this.getLiurenLocation()
      return
    }
    this.setData({ liurenLongitude: null, liurenLongitudeText: '', liurenLocationAttempted: false })
  },

  markFaqSeen() {
    if (!this.data.showFaqDot) return
    try { wx.setStorageSync(FAQ_SEEN_KEY, APP_VERSION) } catch (e) {}
    this.setData({ showFaqDot: false })
  },

  selectDivinationMode(e) {
    const mode = e.currentTarget.dataset.mode
    this._applyDivinationMode(mode)
  },

  _applyDivinationMode(mode) {
    if (MODE_ORDER.indexOf(mode) < 0) return
    if (mode === this.data.calcMethod && mode === this.data.homeDisplayMethod) {
      return
    }
    this._switchDivinationMode(mode)
  },

  // 方法切换：按 MODE_ORDER 从左到右（梅花、小六壬、六壬），表单离开时滑向自己那一边，进来也从自己那一边进来。
  // 全部用过渡（transition）而不是一次性动画：中途再点，元素从当时的位置接着往新方向走，连点也不会跳。
  // 阶段：'' 正常显示；'hide' 收在自己那一边（离开中，或刚换上、还没出来）
  _switchDivinationMode(mode) {
    this._pauseAmbient(600)
    if (this._homeModeTimerA) clearTimeout(this._homeModeTimerA)
    if (this._homeModeTimerB) clearTimeout(this._homeModeTimerB)
    this._homeModeTimerA = this._homeModeTimerB = null
    // 要切回的正是还在屏幕上的那张表单（它可能正退到一半）：直接让它回来
    if (mode === this.data.homeDisplayMethod) {
      this.setData({ calcMethod: mode, homeModePhase: '' })
      return
    }
    // 往右边的方法切：旧表单往左退、新表单从右边进来；往左切反过来
    const forward = MODE_ORDER.indexOf(mode) > MODE_ORDER.indexOf(this.data.homeDisplayMethod)
    this.setData({ calcMethod: mode, homeModePhase: 'hide', homeHideSide: forward ? 'left' : 'right' })
    this._homeModeTimerA = setTimeout(() => {
      this._homeModeTimerA = null
      const enterSide = { homeHideSide: forward ? 'right' : 'left' }
      if (mode === 'xiaoliuren') {
        this.setData(Object.assign(this.getXlrFormState(new Date()), { homeModePhase: 'hide' }, enterSide))
        this._scrollToTop()
      } else if (mode === 'liuren') {
        this.setData(Object.assign(this.getLiurenFormState(new Date()), {
          activeTab: 'calc',
          calcMethod: 'liuren',
          homeDisplayMethod: 'liuren',
          homeModePhase: 'hide',
        }, enterSide))
        this._scrollToTop()
      } else {
        this.enterCalcHome(Object.assign({
          calcMethod: 'meihua',
          homeDisplayMethod: 'meihua',
          homeModePhase: 'hide',
        }, enterSide))
      }
      // 新表单先以“收着”的样子出现，下一刻再放出来，过渡才有起点
      this._homeModeTimerB = setTimeout(() => {
        this._homeModeTimerB = null
        if (this.data.homeDisplayMethod === mode) this.setData({ homeModePhase: '' })
      }, 30)
    }, 180)
  },

  enterLiurenCalcForm() {
    const nextData = Object.assign(this.getLiurenFormState(new Date()), {
      activeTab: 'calc',
      calcMethod: 'liuren',
      homeDisplayMethod: 'liuren',
      homeModePhase: '',
    })
    this.setData(nextData)
    this._scrollToTop()
  },

  resetLiurenToNow() {
    const now = new Date()
    const liurenDateStr = formatDateLite(now)
    const liurenTimeStr = formatTimeLite(now)
    this.setData({
      liurenCustomTime: false,
      liurenDateStr,
      liurenDateDisplay: formatDateDisplay(liurenDateStr),
      liurenTimeStr,
      liurenTimeDisplay: formatTimeDisplay(liurenTimeStr),
      liurenTimePickerValue: timeStrToPickerValue(liurenTimeStr),
    })
  },

  // ── 小六壬 ────────────────────────────────────────────────────────────────

  getXlrFormState(date = new Date()) {
    const custom = Boolean(this.data && this.data.xlrCustomTime)
    return Object.assign(this.buildNowStrip(date), {
      activeTab: 'calc',
      calcMethod: 'xiaoliuren',
      homeDisplayMethod: 'xiaoliuren',
      homeModePhase: '',
      resultMode: false,
      liurenMode: false,
      xlrMode: false,
      xlrCustomTime: custom,
      xlrDateStr: custom ? this.data.xlrDateStr : formatDateLite(date),
      xlrTimeStr: custom ? this.data.xlrTimeStr : formatTimeLite(date),
        xlrDigits: ['', '', ''],
      xlrActiveIndex: -1,
      xlrResult: null,
    })
  },

  enterXlrCalcForm() {
    this.setData(this.getXlrFormState(new Date()))
    this._scrollToTop()
  },

  resetXlrToNow() {
    const now = new Date()
    const xlrDateStr = formatDateLite(now)
    const xlrTimeStr = formatTimeLite(now)
    if (!this.data.xlrCustomTime && this.data.xlrDateStr === xlrDateStr && this.data.xlrTimeStr === xlrTimeStr) return
    this.setData({ xlrCustomTime: false, xlrDateStr, xlrTimeStr })
  },

  onXlrDateChange(e) { this.setData({ xlrDateStr: e.detail.value, xlrCustomTime: true }) },
  onXlrTimeChange(e) {
    const [h, m, sec] = pickedTime(e.detail.value)
    this.setData({ xlrTimeStr: `${pad(h)}:${pad(m)}:${pad(sec)}`, xlrCustomTime: true })
  },

  // 报数三格：输入方式与梅花相同（可一次输入“3 5 7”或“357”分到三格）
  onXlrDigitInput(e) {
    const index = Number(e.currentTarget.dataset.index)
    const value = e.detail.value
    const digits = this.data.xlrDigits.slice()
    if (/[\s，,、/|;；.。]/.test(value)) {
      const parsed = this.parseCalcInputParts(value)
      parsed.forEach((part, k) => { if (index + k < 3) digits[index + k] = String(part).replace(/\D/g, '').slice(0, 3) })
      this.setData({ xlrDigits: digits })
      if (index < 2) setTimeout(() => this.focusXlrDigit(Math.min(index + parsed.length, 2)), 120)
      return
    }
    digits[index] = value.replace(/\D/g, '').slice(0, 3)
    this.setData({ xlrDigits: digits })
  },
  onXlrDigitConfirm(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (index < 2) this.focusXlrDigit(index + 1)
    else this.submitXlr()
  },
  focusXlrDigit(index) { this.setData({ xlrFocus0: index === 0, xlrFocus1: index === 1, xlrFocus2: index === 2 }) },
  onXlrFocus(e) { this.setData({ xlrActiveIndex: Number(e.currentTarget.dataset.index) }) },
  onXlrBlur(e) {
    const index = Number(e.currentTarget.dataset.index)
    const patch = { [`xlrFocus${index}`]: false }
    if (this.data.xlrActiveIndex === index) patch.xlrActiveIndex = -1
    this.setData(patch)
  },
  onXlrTileTap(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (!this.data[`xlrFocus${index}`]) this.focusXlrDigit(index)
  },

  buildXlrHistoryRecord(result, xlrInput, id = Date.now()) {
    result._historyId = id
    return {
      type: 'xiaoliuren',
      id,
      title: result.palace.name,
      question: result.question || '',
      solar: result.solar,
      xlrInput,
      xlrResult: result,
    }
  },

  recalculateXlrFromStored(record) {
    if (!record || record.type !== 'xiaoliuren' || !record.xlrInput) return null
    const input = record.xlrInput
    const result = loadXlrUtils().performXiaoliuren({ dateStr: input.dateStr, timeStr: input.timeStr, question: input.question || '', nums: input.nums || null })
    result._historyId = record.id
    result.tags = tagUtils.cleanTags(record.tags)
    Object.assign(result, accuracyField(record))
    return result
  },

  enterXlrResult(xlrResult, sourceTab = 'calc', extra = {}) {
    this._pauseAmbient(700)
    // 结果类型只决定当前如何展示，不改启新表单保留的方法选择
    this.setData(Object.assign({
      activeTab: sourceTab,
      xlrResult,
      xlrMode: true,
      liurenMode: false,
      resultMode: true,
      currentResult: null,
    }, extra))
    this._scrollToTop()
  },

  submitXlr() {
    const { xlrDateStr, xlrTimeStr, xlrDigits } = this.data
    if (!xlrDateStr || !xlrTimeStr) { this.showCustomToast('时间无效'); return }
    // 三格都空：按开始时间；只填了一部分，或有 0：提示
    const filled = xlrDigits.filter(Boolean)
    const nums = filled.length ? loadXlrUtils().cleanNums(xlrDigits) : null
    if (filled.length && !nums) { this.showCustomToast('数字无效'); return }
    try {
      const xlrInput = Object.assign({ dateStr: xlrDateStr, timeStr: xlrTimeStr, question: '' }, nums ? { nums } : {})
      const result = loadXlrUtils().performXiaoliuren(xlrInput)
      result.tags = []
      const historyItems = this.prependHistoryItem(this.buildXlrHistoryRecord(result, xlrInput))
      this.enterXlrResult(result, 'calc', { historyItems })
    } catch (err) {
      console.error('小六壬计算错误:', err)
      this.showCustomToast('计算失败')
    }
  },

  updateXlrQuestion(e) {
    if (!this.data.xlrResult) return
    const val = e.detail.value
    const old = this.data.xlrResult
    const reportText = old.question ? swapNoteLine(old.reportText, old.question, val ? `备注：${val}` : '')
      : val ? old.reportText.replace(/\n起课：/, `\n备注：${val}\n起课：`) : old.reportText
    const xlrResult = Object.assign({}, old, { question: val, reportText: reportText.replace(/\n\n/g, '\n') })
    this.setData({ xlrResult })
    const hid = xlrResult._historyId
    if (hid == null) return
    const historyItems = this.getHistoryItemsForWrite().map(r => (r.id === hid
      ? Object.assign({}, r, { question: val, xlrInput: Object.assign({}, r.xlrInput, { question: val }), xlrResult })
      : r))
    this.saveHistoryItems(historyItems)
  },

  copyXlrResult() {
    if (!this.data.xlrResult) return
    wx.setClipboardData({ data: this.data.xlrResult.reportText || '', success: () => this.showCopiedToast('结果已复制') })
  },

  // ── Calc (启新) ───────────────────────────────────────────────────────────

  toggleCalcAdvanced() {
    this._pauseAmbient(450)
    const closing = this.data.calcAdvanced
    const run = this._calcAdvancedRun = (this._calcAdvancedRun || 0) + 1
    if (closing) {
      this.setData({ calcAdvanced: false, calcAdvStyle: 'height:0;' })
      this._scrollPageTo(0, 350)
      return
    }
    if (!this.data.calcCustomTime) this.resetCalcTimeToNow()
    this.setData({ calcAdvanced: true })
    this.createSelectorQuery().select('#calc-adv-inner').boundingClientRect().exec((res) => {
      if (this._calcAdvancedRun !== run || !this.data.calcAdvanced) return
      const height = res && res[0] ? res[0].height : 160
      this.setData({ calcAdvStyle: `height:${height}px;` })
    })
  },

  resetCalcTimeToNow() {
    const now = new Date()
    this.setData({ calcDateStr: formatDateLite(now), calcTimeStr: formatTimeLite(now), calcCustomTime: false })
  },

  onCalcDateChange(e) {
    this.setData({ calcDateStr: e.detail.value, calcCustomTime: true })
  },

  onCalcTimeChange(e) {
    const [hour, minute, second] = pickedTime(e.detail.value)
    this.setData({ calcTimeStr: `${pad(hour)}:${pad(minute)}:${pad(second)}`, calcCustomTime: true })
  },

  onCalcDigitInput(e) {
    const index = Number(e.currentTarget.dataset.index)
    const value = e.detail.value
    const hasSeparator = /[\s，,、/|;；.。]/.test(value)
    if (hasSeparator) {
      const parsed = this.parseCalcInputParts(value)
      const parts = this.data.calcDigits.slice()
      const seedFlags = this.data.calcSeedFlags.slice()
      parsed.forEach((part, offset) => {
        const targetIndex = index + offset
        if (targetIndex < 3) {
          parts[targetIndex] = part
          seedFlags[targetIndex] = false
        }
      })
      this.updateCalcParts(parts, seedFlags)
      if (index < 2) this.scheduleCalcFocus(Math.min(index + parsed.length, 2))
      return
    }
    const parts = this.data.calcDigits.slice()
    const seedFlags = this.data.calcSeedFlags.slice()
    parts[index] = value.replace(/\D/g, '')
    seedFlags[index] = false
    this.updateCalcParts(parts, seedFlags)
  },

  onCalcDigitConfirm(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (index < 2) {
      this.focusCalcDigit(index + 1)
      return
    }
    this.handleCalcSubmit()
  },

  focusCalcDigit(index) {
    this.setData({
      calcFocus0: index === 0,
      calcFocus1: index === 1,
      calcFocus2: index === 2,
    })
  },

  scheduleCalcFocus(index) {
    if (this._calcFocusTimer) clearTimeout(this._calcFocusTimer)
    this._calcFocusTimer = setTimeout(() => {
      this.focusCalcDigit(index)
      this._calcFocusTimer = null
    }, 120)
  },

  parseCalcInputParts(value) {
    const raw = String(value || '').trim()
    if (!raw) return []
    const normalized = raw.replace(/[，,、/|;；.。]+/g, ' ')
    const parts = normalized.split(/\s+/).map(s => s.trim()).filter(Boolean)
    if (parts.length === 1 && /^\d{3}$/.test(parts[0])) {
      return parts[0].split('')
    }
    return parts
  },

  updateCalcParts(parts, seedFlags) {
    // 每格最多三位数
    const calcDigits = parts.slice(0, 3).map(part => String(part || '').replace(/\D/g, '').slice(0, 3))
    while (calcDigits.length < 3) calcDigits.push('')
    const nextSeedFlags = Array.isArray(seedFlags) ? seedFlags.slice(0, 3) : [false, false, false]
    while (nextSeedFlags.length < 3) nextSeedFlags.push(false)
    const validParts = calcDigits.filter(Boolean)
    this.setData({
      calcInput: validParts.join(' '),
      calcDigits,
      calcSeedFlags: nextSeedFlags,
      calcCaptions: makeCalcCaptions(calcDigits, this.data.calcSeedDigits, HEXAGRAMS_DATA.trigrams),
      canSubmit: calcDigits.every((s, index) => /^\d+$/.test(s || this.data.calcSeedDigits[index] || '')),
    })
    return calcDigits
  },

  getEffectiveCalcDigits() {
    return this.data.calcDigits.map((digit, index) => digit || this.data.calcSeedDigits[index] || '')
  },

  getCalcDigits(value) {
    const parts = this.parseCalcInputParts(value).slice(0, 3)
    while (parts.length < 3) parts.push('')
    return parts
  },

  handleCalcSubmit() {
    if (this.data.calcTransitioning) return
    const inputParts = this.getEffectiveCalcDigits()
    if (inputParts.length !== 3 || inputParts.some(s => !/^\d+$/.test(s))) {
      this.showCustomToast('数字无效'); return
    }
    const nums = inputParts.map(Number)
    const divinationUtils = loadDivinationUtils()
    let at
    if (this.data.calcCustomTime) {
      const dateParts = this.data.calcDateStr.split('-').map(Number)
      const timeParts = this.data.calcTimeStr.split(':').map(Number)
      at = makeValidDate(dateParts[0], dateParts[1], dateParts[2], timeParts[0], timeParts[1], timeParts[2] || 0)
      if (!at || dateParts[0] < 1900 || dateParts[0] > 2100) {
        this.showCustomToast('时间无效'); return
      }
    }
    const result = divinationUtils.decorateResult(divinationUtils.performDivination(nums, at))
    const historyItems = this.prependHistoryItem(result)
    this.setData({ calcTransitioning: true, calcTransitionPhase: 'launch' })
    if (this._calcTransitionTimer) clearTimeout(this._calcTransitionTimer)
    this._calcTransitionTimer = setTimeout(() => {
      this._calcTransitionTimer = null
      this.enterPlumResult(result, 'calc', {
        historyItems,
        calcInput: nums.join(', '),
        canSubmit: true,
        calcTransitioning: false,
        calcTransitionPhase: '',
      })
    }, 140)
  },

  updateResultNote(e) {
    if (!this.data.currentResult) return
    const note = e.detail.value
    const currentResult = Object.assign({}, this.data.currentResult, { note })
    const historyItems = this.getHistoryItemsForWrite().map(r => r.id === currentResult.id ? currentResult : r)
    this.saveHistoryItems(historyItems, { currentResult })
  },

  // 应期单位：日 / 月 / 年。只重算这一次看的应期，不存进往昔——每次打开都从“日”开始（Xik 2026-12-11）
  setYqUnit(e) {
    const unit = e.currentTarget.dataset.unit
    const cur = this.data.currentResult
    if (!cur || (cur.yqUnit || 'day') === unit) return
    this.setData({ currentResult: loadDivinationUtils().decorateResult(Object.assign({}, cur, { yqUnit: unit })) })
  },

  // 查看应期图上的某一格：f 是横向位置（0–1）。只在换了一格时更新；不震动（Xik 2026-12-11）
  _yqPickAt(f) {
    const r = this.data.currentResult
    const st = r && r.conclusion && r.conclusion.yingqi && r.conclusion.yingqi.strip
    if (!st || !st.points || !st.points.length) return
    const n = st.points.length
    const i = Math.max(0, Math.min(n - 1, Math.floor(f * n)))
    if (this.data.yqPick && this.data.yqPick.i === i) return
    const p = st.points[i]
    // 曲线画在图里 40–160rpx 这一段（见 _drawYq：画布上移 12rpx、再留 12rpx 边）
    this.setData({ yqPick: Object.assign({}, p, { i, at: Math.round((i + 0.5) / n * 10000) / 100, top: Math.round((40 + 1.2 * p.y) * 10) / 10 }) })
  },

  _yqClear() {
    if (this.data.yqPick) this.setData({ yqPick: null })
  },

  // 横向位置 f（0–1）落在第几格
  _yqIndexAt(f) {
    const r = this.data.currentResult
    const st = r && r.conclusion && r.conclusion.yingqi && r.conclusion.yingqi.strip
    const n = st && st.points ? st.points.length : 0
    return n ? Math.max(0, Math.min(n - 1, Math.floor(f * n))) : -1
  },

  // 取应期图在屏幕上的位置（页面可能滚过，每次手势开始时重取）
  _yqWithRect(cb) {
    wx.createSelectorQuery().in(this).select('#yq-plot').boundingClientRect((rect) => {
      if (rect && rect.width) { this._yqRect = rect; cb(rect) }
    }).exec()
  },

  // 手机：方向由 ui.wxs 判断。横着滑：逐格看（页面不跟着上下滚）
  onYqScrub(d) {
    if (!this._yqScrubbing) {
      this._yqScrubbing = true
      this._yqWithRect((rect) => { if (this._yqScrubbing) this._yqPickAt((d.x - rect.left) / rect.width) })
      return
    }
    const rect = this._yqRect
    if (rect) this._yqPickAt((d.x - rect.left) / rect.width)
  },

  onYqScrubEnd() {
    this._yqScrubbing = false
  },

  // 点一下：选中那一格；点的正是已选中的那格就收起
  onYqTap(d) {
    this._yqWithRect((rect) => {
      const f = (d.x - rect.left) / rect.width
      if (this.data.yqPick && this.data.yqPick.i === this._yqIndexAt(f)) this._yqClear()
      else this._yqPickAt(f)
    })
  },

  // 页面上任何一处按下：按点不在应期图里就收起选中的那一格
  onPageTouchStart(e) {
    const t = e.touches && e.touches[0]
    if (!this.data.yqPick || !t) return
    wx.createSelectorQuery().in(this).select('#yq-plot').boundingClientRect((r) => {
      if (!r || t.clientX < r.left || t.clientX > r.right || t.clientY < r.top || t.clientY > r.bottom) this._yqClear()
    }).exec()
  },

  _scheduleYqDraw() {
    // 图重画（换了日月年、换了一卦）时，原先指着的那一格作废
    this._yqClear()
    clearTimeout(this._yqDrawTimer)
    this._yqDrawTimer = setTimeout(() => this._drawYq(), 16)
  },

  // 应期时间条：按屏幕像素密度画在 #yq-canvas 上（与导出图同一份画法，见 utils/yq-plot.js）
  _drawYq(tries = 0) {
    const r = this.data.currentResult
    const st = r && r.conclusion && r.conclusion.yingqi && r.conclusion.yingqi.strip
    if (!this.data.resultMode || !st) return
    wx.createSelectorQuery().in(this).select('#yq-canvas').fields({ node: true, size: true }).exec((res) => {
      const node = res && res[0] && res[0].node
      // 刚进结果页时画布可能还没排好版：稍后再试几次
      if (!node || !res[0].width) { if (tries < 5) setTimeout(() => this._drawYq(tries + 1), 120); return }
      const { width, height } = res[0]
      let dpr = 3
      try { dpr = (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()).pixelRatio || 3 } catch (e) { /* 用默认 */ }
      node.width = Math.round(width * dpr)
      node.height = Math.round(height * dpr)
      const ctx = node.getContext('2d')
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, node.width, node.height)
      ctx.scale(dpr, dpr)
      const P = this.data.isDark ? seasonShare.PALETTES.dark : seasonShare.PALETTES.light
      const option = accentOption(this.data.accentId)
      const accent = this.data.isDark ? option.dark : option.light
      const rpx = width / 574 // 图宽 550rpx，画布左右各多 12rpx
      const pad = 12 * rpx
      yqPlot.drawPlot(ctx, st, {
        x: pad, top: pad, w: width - pad * 2, h: height - pad * 2,
        colors: { ink: P.ink, subtle: P.subtle, hairline: P.hairline, accent },
        // 与原先的页面样式同尺寸：柱距 3rpx、圆角 3rpx、线 2px、缝 2px、圆点直径 14rpx、虚线 2rpx
        m: { barGap: 3 * rpx, barR: 3 * rpx, line: 2, gap: 2, dotR: 7 * rpx, hair: Math.max(0.5, rpx), dashW: 2 * rpx, dash: [3, 3] },
      })
    })
  },

  copyCurrentResult() {
    if (!this.data.currentResult) return
    const currentResult = loadDivinationUtils().decorateResult(this.data.currentResult)
    wx.setClipboardData({
      data: currentResult.reportText,
      success: () => this.showCopiedToast('结果已复制'),
    })
  },

  resetCalc() {
    this.enterCalcHome()
  },

  // ── History (往昔) ────────────────────────────────────────────────────────

  buildLiurenInput(dateStr, timeStr, question, longitude, locationAttempted, overrides) {
    return normalizeLiurenInput({
      dateStr,
      timeStr,
      question: question || '',
      longitude: longitude == null ? null : longitude,
      locationAttempted: Boolean(locationAttempted),
      overrides: Object.assign({}, overrides || {}),
    })
  },

  buildLiurenHistoryRecord(result, liurenInput, id = Date.now()) {
    const gzStr = result.calendar.ganzhi
    const pillars = gzStr.replace(/[年月日时]/g, '').split(' ').filter(Boolean)
    result._historyId = id
    return {
      type: 'liuren',
      id,
      title: result.liuren.courseTypes[0] || '六壬',
      question: result.question || '',
      solar: result.calendar.solar,
      ganzhi: gzStr,
      historyPillars: pillars,
      liurenInput,
      liurenResult: result,
    }
  },

  serializeHistoryItem(item) {
    if (!item) return null
    if (item.type === 'xiaoliuren') {
      const input = item.xlrInput
      if (!input || !input.dateStr || !input.timeStr) return null
      const tags = tagUtils.cleanTags(item.tags)
      return Object.assign({
        type: 'xiaoliuren',
        id: item.id,
        xlrInput: Object.assign({ dateStr: input.dateStr, timeStr: input.timeStr, question: input.question || '' }, input.nums ? { nums: input.nums } : {}),
      }, tags.length ? { tags } : {}, accuracyField(item))
    }
    if (item.type === 'liuren') {
      const input = normalizeLiurenInput(item.liurenInput)
      if (!input || !input.dateStr || !input.timeStr) return null
      const tags = tagUtils.cleanTags(item.tags)
      return Object.assign({
        type: 'liuren',
        id: item.id,
        liurenInput: input,
      }, tags.length ? { tags } : {}, accuracyField(item))
    }
    const inputNums = Array.isArray(item.inputNums) ? item.inputNums.map(Number) : []
    if (inputNums.length !== 3 || inputNums.some(n => !Number.isFinite(n))) return null
    return {
      type: 'meihua',
      id: item.id,
      inputNums,
      timestamp: normalizeTimestampText(item.timestamp) || item.timestamp || '',
      ganzhiText: item.ganzhiText || '',
      note: item.note || '',
      tags: tagUtils.cleanTags(item.tags),
      ...accuracyField(item),
    }
  },

  recalculateLiurenFromStored(record) {
    if (!record || record.type !== 'liuren') return null
    const input = normalizeLiurenInput(record.liurenInput)
    if (!input || !input.dateStr || !input.timeStr) {
      if (record.liurenResult && record.liurenResult._historyId == null) record.liurenResult._historyId = record.id
      return record.liurenResult || null
    }
    const result = loadLiurenUtils().performLiuren({
      dateStr: input.dateStr,
      timeStr: input.timeStr,
      question: input.question || record.question || '',
      longitude: input.longitude,
      overrides: input.overrides || {},
    })
    result.calendar.locationAttempted = Boolean(input.locationAttempted)
    result._historyId = record.id
    return result
  },

  getStoredHistoryPayload() {
    const stored = wx.getStorageSync(STORAGE_KEY)
    if (stored && typeof stored === 'object' && !Array.isArray(stored) && stored.version === HISTORY_STORAGE_VERSION) {
      return { raw: stored, items: Array.isArray(stored.items) ? stored.items : [], needsMigration: false }
    }
    return { raw: stored, items: Array.isArray(stored) ? stored : [], needsMigration: Array.isArray(stored) }
  },

  // 读回存储的记录时，反馈（符合 / 部分 / 不符；旧值挺准 / 半准 / 不准换成新值）带回：记录本身和它里面的六壬、小六壬结果都要有
  normalizeStoredHistoryItem(item, divUtils, index = 0) {
    const record = this._normalizeStoredHistoryItem(item, divUtils, index)
    const acc = accuracyField(item).accuracy
    if (record && acc) {
      record.accuracy = acc
      if (record.liurenResult) record.liurenResult.accuracy = acc
      if (record.xlrResult) record.xlrResult.accuracy = acc
    }
    return record
  },

  _normalizeStoredHistoryItem(item, divUtils, index = 0) {
    if (!item || typeof item !== 'object') return null
    const fallbackId = item.id || (Date.now() + index)
    if (item.type === 'xiaoliuren') {
      try {
        const result = this.recalculateXlrFromStored(Object.assign({}, item, { id: fallbackId }))
        if (!result) return null
        const record = this.buildXlrHistoryRecord(result, item.xlrInput, fallbackId)
        if (result.tags.length) record.tags = result.tags
        return record
      } catch (err) {
        console.error('小六壬历史迁移失败:', err)
        return null
      }
    }
    if (item.type === 'liuren') {
      try {
        const liurenInput = normalizeLiurenInput(item.liurenInput)
        const result = this.recalculateLiurenFromStored(Object.assign({}, item, { liurenInput }))
        if (!result || !liurenInput || !liurenInput.dateStr || !liurenInput.timeStr) return null
        const record = this.buildLiurenHistoryRecord(result, liurenInput, fallbackId)
        const tags = tagUtils.cleanTags(item.tags)
        if (tags.length) { record.tags = tags; result.tags = tags }
        return record
      } catch (err) {
        console.error('六壬历史迁移失败:', err)
        return null
      }
    }
    try {
      const normalizedItem = Object.assign({}, item, {
        timestamp: normalizeTimestampText(item.timestamp) || item.timestamp || '',
      })
      const result = divUtils.recalculateFromStored(normalizedItem)
      if (result && result.id == null) result.id = fallbackId
      // 标签也走 cleanTags：旧名（财运）读进来就换成新名（钱财），往昔列表第一次打开就显示新名
      if (result) result.tags = tagUtils.cleanTags(result.tags || item.tags)
      return this.serializeHistoryItem(result) ? result : null
    } catch (err) {
      console.error('梅花历史迁移失败:', err)
      return null
    }
  },

  // 存回往昔时，把这一版读不懂的旧记录原样带上：更新只能新增读法，不能因为算不出来就把用户的记录丢掉（Xik 2026-12-11）。
  // 以后的版本修好了读法，这些记录会重新出现在列表里
  persistSerializedHistory(serializedItems) {
    if (!this._unreadableHistory) this.readStoredHistoryItems()
    // 记下这次写入的时间：存储里还是这个时间，说明没人改过，进往昔不必重读
    const updatedAt = Math.max(Date.now(), (this._historyStamp || 0) + 1)
    wx.setStorageSync(STORAGE_KEY, {
      version: HISTORY_STORAGE_VERSION,
      updatedAt,
      items: serializedItems.filter(Boolean).concat(this._unreadableHistory || []),
    })
    this._historyStamp = updatedAt
  },

  backupLegacyHistory(raw) {
    if (!Array.isArray(raw) || wx.getStorageSync(HISTORY_MIGRATION_KEY)) return
    try {
      wx.setStorageSync(HISTORY_BACKUP_KEY, {
        backedUpAt: Date.now(),
        items: raw,
      })
      wx.setStorageSync(HISTORY_MIGRATION_KEY, true)
    } catch (err) {
      console.error('历史备份失败:', err)
    }
  },

  readStoredHistoryItems(options = {}) {
    const divUtils = loadDivinationUtils()
    const payload = this.getStoredHistoryPayload()
    const unreadable = []
    const historyItems = this.sortHistoryItems(payload.items.map((item, index) => {
      const record = this.normalizeStoredHistoryItem(item, divUtils, index)
      if (!record && item && typeof item === 'object') unreadable.push(item)
      return record
    }).filter(Boolean))
    this._unreadableHistory = unreadable
    if (payload.needsMigration || options.persistClean) {
      this.backupLegacyHistory(payload.raw)
      this.persistSerializedHistory(historyItems.map(item => this.serializeHistoryItem(item)))
    }
    return historyItems
  },

  getHistoryItemsForWrite() {
    if (this.data.historyLoaded || this.data.historyItems.length) {
      return this.data.historyItems
    }
    return this.readStoredHistoryItems()
  },

  saveHistoryItems(historyItems, extra = {}) {
    const cleanItems = historyItems.filter(item => this.serializeHistoryItem(item))
    const sorted = this.sortHistoryItems(cleanItems)
    this.persistSerializedHistory(sorted.map(item => this.serializeHistoryItem(item)))
    const historyTags = tagUtils.usedTags(sorted, this.data.tagCatalog)
    // 所选标签里已经没有记录用的（删了记录或去掉了标签）就去掉
    const historyTagSel = (this.data.historyTagSel || []).filter(t => historyTags.indexOf(t) >= 0)
    const stampOf = (r) => String((r.type === 'liuren' || r.type === 'xiaoliuren' ? r.solar : r.timestamp) || '')
    const historyYears = Array.from(new Set(sorted.map(r => stampOf(r).slice(0, 4)).filter(y => /^\d{4}$/.test(y)))).sort().reverse()
    const historyYearSel = (this.data.historyYearSel || []).filter(y => historyYears.indexOf(y) >= 0)
    this.setData(Object.assign({ historyItems: sorted, historyLoaded: true, historyTags, historyTagSel, historyYears, historyYearSel }, extra))
    return sorted
  },

  prependHistoryItem(historyItem, extra = {}) {
    const baseItems = this.getHistoryItemsForWrite()
    const targetIdentity = this.getHistoryIdentity(historyItem)
    const existingItem = targetIdentity
      ? baseItems.find(item => this.getHistoryIdentity(item) === targetIdentity)
      : null

    if (existingItem) {
      // 已有同一卦：新来的备注、标签、反馈覆盖旧的；新来的空着的项保留旧的
      const merged = mergeEditable(existingItem, historyItem)
      if (merged !== existingItem) baseItems.splice(baseItems.indexOf(existingItem), 1, merged)
      if (historyItem.type === 'liuren' && historyItem.liurenResult) {
        historyItem.liurenResult._historyId = existingItem.id
      } else if (historyItem.type === 'xiaoliuren' && historyItem.xlrResult) {
        historyItem.xlrResult._historyId = existingItem.id
      } else if (historyItem.id != null) {
        historyItem.id = existingItem.id
      }
      return this.saveHistoryItems(baseItems, extra)
    }

    const historyItems = [historyItem].concat(baseItems.filter(r => r.id !== historyItem.id)).slice(0, 50)
    return this.saveHistoryItems(historyItems, extra)
  },

  getHistoryIdentity(item) {
    const serialized = this.serializeHistoryItem(item)
    if (!serialized) return ''
    const identity = Object.assign({}, serialized)
    delete identity.id
    // 备注、标签、反馈、应期单位都是起卦后能再改的，不影响“是不是同一卦”（Xik 2026-12-11）：
    // 同一方法、同一开始时间（到秒）、同样的数字与设置就是同一卦，改过备注再导入旧 PBC 也不会多出一条
    delete identity.tags
    delete identity.note
    delete identity.accuracy
    if (identity.liurenInput) identity.liurenInput = Object.assign({}, identity.liurenInput, { question: '' })
    if (identity.xlrInput) identity.xlrInput = Object.assign({}, identity.xlrInput, { question: '' })
    return this.stableHistoryStringify(identity)
  },

  stableHistoryStringify(value) {
    if (Array.isArray(value)) {
      return '[' + value.map(item => this.stableHistoryStringify(item)).join(',') + ']'
    }
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(key => {
        return JSON.stringify(key) + ':' + this.stableHistoryStringify(value[key])
      }).join(',') + '}'
    }
    return JSON.stringify(value)
  },

  sortHistoryItems(historyItems) {
    return historyItems.slice().sort((a, b) => {
      const ta = this.getHistorySortTime(a)
      const tb = this.getHistorySortTime(b)
      if (tb !== ta) return tb - ta
      return (b.id || 0) - (a.id || 0)
    })
  },

  getHistorySortTime(item) {
    const text = item && (item.solar || item.timestamp || '')
    if (!text) return Number(item && item.id) || 0
    const normalized = normalizeTimestampText(text) || String(text).trim()
    const isoLike = normalized.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/)
    if (isoLike) {
      return new Date(
        Number(isoLike[1]),
        Number(isoLike[2]) - 1,
        Number(isoLike[3]),
        Number(isoLike[4]) || 0,
        Number(isoLike[5]) || 0,
        Number(isoLike[6]) || 0
      ).getTime()
    }
    const slash = normalized.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/)
    if (slash) {
      return new Date(
        Number(slash[3]),
        Number(slash[1]) - 1,
        Number(slash[2]),
        Number(slash[4]) || 0,
        Number(slash[5]) || 0,
        Number(slash[6]) || 0
      ).getTime()
    }
    const parsed = Date.parse(normalized)
    return Number.isFinite(parsed) ? parsed : (Number(item && item.id) || 0)
  },

  // 进往昔时只在存储里的记录变过（别的页面、别的标签页改过）才重读：每次都把全部记录重新排一遍盘，
  // 50 条在手机上要半秒多，点「往昔」明显发钝（Xik 2026-12-11）
  ensureHistoryLoaded() {
    if (this.data.historyLoaded && this._historyStamp && this._storedHistoryStamp() === this._historyStamp) return
    this.loadHistory()
  },

  _storedHistoryStamp() {
    try {
      const stored = wx.getStorageSync(STORAGE_KEY)
      return stored && stored.updatedAt ? stored.updatedAt : 0
    } catch (e) { return 0 }
  },

  loadHistory() {
    const historyItems = this.readStoredHistoryItems({ persistClean: true })
    this.saveHistoryItems(historyItems)
  },

  openHistoryItem(e) {
    if (this._deleteJustCompleted) return
    const id = Number(e.currentTarget.dataset.id)
    const record = this.data.historyItems.find(r => r.id === id)
    if (!record) return

    if (record.type === 'xiaoliuren') {
      const xlrResult = this.recalculateXlrFromStored(record)
      if (!xlrResult) return
      this.enterXlrResult(xlrResult, 'history', { historyItems: this.data.historyItems, historyLoaded: true })
      return
    }

    if (record.type === 'liuren') {
      const liurenResult = this.recalculateLiurenFromStored(record)
      if (!liurenResult) return
      liurenResult.tags = tagUtils.cleanTags(record.tags)
      Object.assign(liurenResult, accuracyField(record))
      this.enterLiurenResult(liurenResult, 'history', {
        historyItems: this.data.historyItems,
        historyLoaded: true,
      })
      return
    }

    const currentResult = loadDivinationUtils().recalculateFromStored(record)
    if (!currentResult) return
    // 重算只带回问事、标签等字段，反馈要从记录上补回来（漏了它，从往昔点开时评价像没存上，2026-12-10）
    Object.assign(currentResult, accuracyField(record))
    this.enterPlumResult(currentResult, 'history', {
      historyItems: this.data.historyItems,
      historyLoaded: true,
      calcInput: currentResult.inputNums.join(', '),
      canSubmit: true,
    })
  },

  importFromClipboard() {
    const self = this
    wx.getClipboardData({
      success(res) {
        const text = res.data || ''
        // PBC 优先：剪贴板里有 PB 开头的串，就按 PBC 导入；每行一条，可一次导入多条（全角、小写、混着空格都认）
        const flat = typeof text.normalize === 'function' ? text.normalize('NFKC') : text
        const castMatches = flat.match(/PB[0-9A-Za-z \t\-\u2010-\u2015]{10,}/gi)
        if (castMatches) { self.importCastCodes(castMatches.map(m => m.trim())); return }
        const liurenMarker = text.indexOf('【六壬排盘】') >= 0
          || text.indexOf('【排盘信息】') >= 0 || text.indexOf('【起课信息】') >= 0
          || text.indexOf('【三传】') >= 0
          || (/阳历时[：:]/.test(text) && /月将[：:]/.test(text) && /干支[：:]/.test(text))
        if (liurenMarker) {
          const timeMatch = text.match(/(?:北京时间|阳历时)[：:]\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s+(\d{1,2})[：:](\d{1,2})/)
          if (!timeMatch) { self.showCustomToast('无法识别'); return }
          const questionMatch = text.match(/(?:备注|问事)[：:]\s*(.+)/)
          const monthGeneralMatch = text.match(/月将[：:]\s*([子丑寅卯辰巳午未申酉戌亥])\s*将?/)
          const hourBranchMatch = text.match(/(?:时辰|占时)[：:]\s*([子丑寅卯辰巳午未申酉戌亥])\s*时?/)
          const nobleLineMatch = text.match(/(?:贵人[：:]\s*)?(昼贵|夜贵)/)
          const dateStr = `${timeMatch[1]}-${pad(Number(timeMatch[2]))}-${pad(Number(timeMatch[3]))}`
          const timeStr = `${pad(Number(timeMatch[4]))}:${pad(Number(timeMatch[5]))}`
          const overrides = {
            monthGeneral: monthGeneralMatch ? monthGeneralMatch[1] : null,
            hourBranch: hourBranchMatch ? hourBranchMatch[1] : null,
            nobleMode: nobleLineMatch ? (nobleLineMatch[1] === '昼贵' ? 'day' : 'night') : null,
          }
          try {
            const liurenUtils = loadLiurenUtils()
            const _q = questionMatch ? questionMatch[1].trim() : ''
            const question = _q === '[暂未填写]' ? '' : _q
            const lonMatch = text.match(/东经([\d.]+)°/)
            const importLon = lonMatch ? parseFloat(lonMatch[1]) : null
            const result = liurenUtils.performLiuren({
              dateStr,
              timeStr,
              question,
              longitude: importLon,
              overrides,
            })
            const liurenInput = self.buildLiurenInput(dateStr, timeStr, question, importLon, false, overrides)
            const record = self.buildLiurenHistoryRecord(result, liurenInput)
            self.prependHistoryItem(record)
            self.showCustomToast('导入成功')
          } catch (err) {
            console.error('六壬导入错误:', err)
            self.showCustomToast('无法识别')
          }
          return
        }
        const numsMatch = text.match(/数字[：:]\s*(\d+)\s+(\d+)\s+(\d+)/)
        const timeMatch = text.match(/(?:开始|计算|排盘|起卦)时间[：:]\s*(.+)/)
        const ganzhiMatch = text.match(/四柱八字[：:]\s*(.+)/)
        const noteMatch = text.match(/【备注】[：:]\s*(.+)/)
        if (!numsMatch || !timeMatch || !ganzhiMatch) { self.showCustomToast('无法识别'); return }
        const inputNums = [Number(numsMatch[1]), Number(numsMatch[2]), Number(numsMatch[3])]
        const timestamp = timeMatch[1].trim()
        const ganzhiRaw = ganzhiMatch[1].trim()
        const ganzhiText = ganzhiRaw.replace(/[年月日时]/g, ' ').replace(/\s+/g, ' ').trim()
        const note = noteMatch ? noteMatch[1].trim() : ''
        const divUtils = loadDivinationUtils()
        const storedItem = { inputNums, timestamp, ganzhiText, note, id: Date.now() }
        const result = divUtils.recalculateFromStored(storedItem)
        self.prependHistoryItem(result)
        self.showCustomToast('导入成功')
      },
      // 读剪贴板本身失败（没给权限、隐私设置没勾剪贴板）和内容认不出分开提示，出问题时知道坏在哪一步
      fail() { self.showCustomToast('读不到剪贴板') },
    })
  },

  // ── Delete animation ──────────────────────────────────────────────────────

  // 提示：画在屏幕最上方、与胶囊按钮同一行的玻璃气泡（与网页一样），不用微信自带的提示框。
  // 同一句话还在（或正在淡出）时再触发：不重新计时，等它消失后才会重新出现；换了一句话就就地换字、重新计时
  showCustomToast(text, duration = 1500) {
    if (text === this.data.toastText && (this.data.toastOn || Date.now() - (this._toastHideAt || 0) < 300)) return
    clearTimeout(this._toastTimer)
    this.setData({ toastText: text, toastOn: true })
    this._toastTimer = setTimeout(() => {
      this._toastHideAt = Date.now()
      this.setData({ toastOn: false })
    }, duration)
  },

  // 复制成功：微信自己会弹“内容已复制”（关不掉），小程序里不再另弹；网页没有这个系统提示，由网页补上
  showCopiedToast() {},

  _onDeleteComplete(id) {
    this._deleteJustCompleted = true
    setTimeout(() => { this._deleteJustCompleted = false }, 600)
    this.setData({ collapsingId: id })
    setTimeout(() => {
      const historyItems = this.data.historyItems.filter(r => r.id !== id)
      const currentResult = this.data.currentResult && this.data.currentResult.id === id ? null : this.data.currentResult
      // Also clear liuren result if deleted
      const liurenResult = this.data.liurenResult && this.data.liurenResult._historyId === id ? null : this.data.liurenResult
      const liurenMode = liurenResult ? this.data.liurenMode : false
      const xlrResult = this.data.xlrResult && this.data.xlrResult._historyId === id ? null : this.data.xlrResult
      const xlrMode = xlrResult ? this.data.xlrMode : false
      const stillViewingResult = Boolean(currentResult)
      this.saveHistoryItems(historyItems, {
        currentResult, liurenResult, liurenMode, xlrResult, xlrMode,
        resultMode: stillViewingResult, collapsingId: null,
      })
    }, 350)
  },

  noop() {},

  // ── Calendar (时令) ───────────────────────────────────────────────────────

  // keepDate：从别的页签切过来时保留上次看的日期和时间（与 iOS 一致）；只有第一次进入才定位到此刻
  _initCalendarTab(keepDate = false) {
    const now = new Date()
    const preciseTime = formatTimeLite(now)
    const keep = keepDate && this.data.calendarReady && Boolean(this.data.selectedDate)
    // 时令页切走时整块被移除，切回来重新生成；上次滚动、换节气留下的动画样式若还在，会被当成新动画再播一遍。
    // 所以进来时先把它们清掉（正在滚的也停下，直接显示结果）
    this._rollPlans = {}
    const targets = this._pillarTargets
    const still = {}
    Object.keys(this.data.calendarPillarView || {}).forEach((k) => {
      still[k] = targets ? pillarView(targets[k]) : Object.assign({}, this.data.calendarPillarView[k], { anim: '', style: '' })
    })
    this.setData(Object.assign({
      activeTab: 'calendar',
      resultMode: false,
      currentResult: null,
      liurenMode: false,
      xlrMode: false,
      calendarPillarView: still,
      termView: Object.assign({}, this.data.termView, { anim: '' }),
    }, keep ? {} : {
      calendarPreciseTime: preciseTime,
      calendarTimePickerValue: timeStrToPickerValue(preciseTime),
      calendarHourCleared: false,
    }))
    this._scrollToTop()
    if (keep) return
    if (!this.data.calendarReady) {
      this.setData({ calendarReady: true })
      const self = this
      setTimeout(function () {
        self.setCalendarMonth(now)
        self.setSelectedDate(now)
      }, 30)
    } else {
      this.setSelectedDate(now)
    }
  },

  onCalTimeChange(e) {
    const [hIdx, mIdx, sIdx] = pickedTime(e.detail.value)
    const val = `${pad(hIdx)}:${pad(mIdx)}:${pad(sIdx)}`
    this.setData(Object.assign({
      calendarPreciseTime: val,
      calendarTimePickerValue: [hIdx, mIdx, sIdx],
      calendarHourCleared: false,
    }, this._computeTst(this.data.calendarLongitude, this.data.selectedDate, val)))
    this._updateCalendarInfo()
    this._updateCalendarHourGz()
  },

  onCalDateChange(e) {
    const dateStr = e.detail.value
    const parts = String(dateStr || '').split('-').map(Number)
    const date = makeValidDate(parts[0], parts[1], parts[2])
    if (!date) return
    if (date.getFullYear() !== this.data.calendarYear || date.getMonth() + 1 !== this.data.calendarMonth) {
      this.setCalendarMonth(date)
    }
    this.setSelectedDate(date)
  },

  // 按经度把所选的北京时间换算成真太阳时
  _computeTst(lon, dateText, timeText) {
    if (lon == null || !timeText || !dateText) return { calendarCalibratedTst: null, calendarCalibratedDateStr: null }
    const [yr, mo, dy] = dateText.split('-').map(Number)
    const [hr, mi, se = 0] = timeText.split(':').map(Number)
    // 按钟面时间算（UTC 编码），不经过设备时区的夏令时，与 utils/liuren.js 一致
    const base = Date.UTC(yr, mo - 1, dy, hr, mi, se)
    const start = Date.UTC(yr, 0, 0)
    const doy = Math.floor((base - start) / 86400000)
    const B = Math.PI / 180 * (360 / 365) * (doy - 81)
    const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)
    const corrMin = (lon - 120.0) * 4.0 + eot
    const tst = new Date(Math.trunc(base + corrMin * 60000))
    return {
      calendarCalibratedTst: `${pad(tst.getUTCHours())}:${pad(tst.getUTCMinutes())}:${pad(tst.getUTCSeconds())}`,
      calendarCalibratedDateStr: `${tst.getUTCFullYear()}-${pad(tst.getUTCMonth() + 1)}-${pad(tst.getUTCDate())}`,
    }
  },

  calibrateCalendar() {
    if (this.data.calendarLocating) return
    this.setData({ calendarLocating: true })
    const self = this
    wx.getLocation({
      type: 'wgs84',
      success(res) {
        const lon = res.longitude
        self.setData(Object.assign({
          calendarLongitude: lon,
          calendarLocating: false,
          calendarHourCleared: false,
        }, self._computeTst(lon, self.data.selectedDate, self.data.calendarPreciseTime)))
        self._updateCalendarInfo()
        self._updateCalendarHourGz()
      },
      fail() {
        self.setData({ calendarLocating: false })
        self.showCustomToast('定位失败')
      },
    })
  },

  onCalTrueSolarToggle(e) {
    if (e.detail.value) {
      this.calibrateCalendar()
      return
    }
    this.setData({ calendarLongitude: null, calendarCalibratedTst: null, calendarCalibratedDateStr: null })
    this._updateCalendarInfo()
    this._updateCalendarHourGz()
  },

  calendarNow() {
    const now = new Date()
    const preciseTime = formatTimeLite(now)
    this.setData({
      calendarPreciseTime: preciseTime,
      calendarTimePickerValue: timeStrToPickerValue(preciseTime),
      calendarHourCleared: false,
    })
    this.setSelectedDate(now)
  },

  // 节气进度：上一个节气到下一个节气之间走了多少、还剩几天。
  // 这里只算目标状态并暂存，真正的显示交给 _showTerm 去安排动画。
  _buildTermState(info, when) {
    const parse = (text) => {
      const m = String(text || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN
    }
    const a = parse(info.jieqiPrev), b = parse(info.jieqiNext), t = when.getTime()
    const ok = Number.isFinite(a) && Number.isFinite(b) && b > a
    this._nextTerm = {
      prevAt: a,
      progress: ok ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0.5,
      view: {
        prevName: info.jieqiPrevName || '',
        nextName: info.jieqiNextName || '',
        prevShort: info.jieqiPrevShort || '',
        nextShort: info.jieqiNextShort || '',
        // 右上角“距某节气 N 天”只在动画结束时更新，中途闪过的节气不改它
        captionName: info.jieqiNextName || '',
        prevAt: a,
        daysLeft: Number.isFinite(b) ? Math.max(0, Math.ceil((b - t) / 86400000)) : 0,
      },
    }
    const parts = String(info.solarDate || '').split('-').map(Number)
    return { calendarLongDate: parts.length === 3 ? `${parts[0]}年${parts[1]}月${parts[2]}日` : '' }
  },

  // 节气进度条的动画（与 iOS 版一致）：
  // · 同一节气内：圆点平滑滑到新位置。
  // · 跨节气：一次连续的缓入缓出运动——圆点走到线的一端、从另一端穿出，节气名在圆点穿过端点的
  //   那一刻换位；跨得越多绕得越久（最多三圈），不会为每个节气各演一遍。
  // 跨越端点的瞬移写在同一组关键帧里，圆点和已走过的那段线条由同一组时间点驱动，始终对齐。
  _showTerm() {
    const next = this._nextTerm
    if (!next) return
    // 以屏幕上正显示的节气为准：上一段动画若在穿过端点前被打断，名字还没换，圈数也要从这里算
    const shownAt = this._termShownAt
    const crossing = Number.isFinite(shownAt) && Number.isFinite(next.prevAt)
      && Math.abs(next.prevAt - shownAt) > 3 * 86400000
    const view = Object.assign({ anim: this.data.termView.anim }, next.view)
    if (!crossing) {
      // 四柱滚动按这段运动的时长和快慢走，与圆点同时起步、同时落定
      this._termMotion = Object.assign({ at: Date.now() }, TERM_SLIDE)
      this._termShownAt = next.prevAt
      const slide = () => this.setData({ termTransition: '', termBusy: false, termView: view, termProgress: next.progress * 100 })
      if (!this._termRun) { slide(); return }
      // 上一段动画还没走完就被打断：先停在圆点此刻真正的位置，再从这里滑向新位置
      const here = this._termVisual()
      this._cancelTermRun()
      this.setData({ termTransition: 'transition:none;', termProgress: here * 100 }, slide)
      return
    }

    const forward = next.prevAt > shownAt
    // 从屏幕上的节气一路数到目标节气，每穿过一次端点，左右两个标签就换成下一对节气
    const steps = this._termSteps(shownAt, next.prevAt, forward)
    const laps = Math.min(3, Math.max(1, steps.length))
    const stepView = (j) => {
      if (j >= laps) return next.view
      const pick = steps[Math.max(0, Math.round(j * steps.length / laps) - 1)]
      const cur = this.data.termView
      return Object.assign({}, pick, { captionName: cur.captionName, daysLeft: cur.daysLeft })
    }
    const p0 = this._termRun ? this._termVisual() : this.data.termProgress / 100
    const p1 = next.progress
    const target = forward ? laps + p1 : p1 - laps
    const span = target - p0
    const duration = 950 + 350 * (laps - 1)

    // 整段运动是一条缓入缓出曲线；在圆点穿过端点的时刻把它切开，每一段本身仍是一条三次贝塞尔曲线，
    // 交给原生 CSS 过渡播放（帧率由渲染层保证），段与段之间速度连续，只在端点处瞬移到另一头。
    const stops = [p0]
    if (forward) for (let k = Math.floor(p0) + 1; k < target; k++) stops.push(k)
    else for (let k = Math.ceil(p0) - 1; k > target; k--) stops.push(k)
    stops.push(target)
    const segments = []
    for (let i = 0; i + 1 < stops.length; i++) {
      segments.push({
        u0: i === 0 ? 0 : timeForProgress((stops[i] - p0) / span),
        u1: i + 2 === stops.length ? 1 : timeForProgress((stops[i + 1] - p0) / span),
        to: i + 2 === stops.length ? p1 * 100 : (forward ? 100 : 0),
      })
    }
    // 圆点每穿过一次端点就是跨过一个节气。逐个节气走（没有抽样）时记下穿过的时刻和跨过的节气，
    // 月柱（逢“节”换月）、年柱（逢立春换年）就在那一刻翻，与节气名同时换
    const crossings = laps === steps.length
      ? segments.slice(0, -1).map((seg, i) => ({
        at: seg.u1 * duration,
        name: forward ? stepView(i + 1).prevName : (i === 0 ? this.data.termView.prevName : stepView(i).prevName),
      }))
      : null
    this._termMotion = { at: Date.now(), duration, curve: [0.42, 0, 0.58, 1], crossings }

    this._cancelTermRun()
    const token = this._termToken
    const run = { start: 0, duration, p0, span, forward }
    this._termRun = run
    const alive = () => this._termToken === token
    const play = (i) => {
      if (!alive()) return
      const seg = segments[i]
      const u = Math.min(seg.u1, Math.max(seg.u0, (Date.now() - run.start) / duration))
      const ms = Math.max(16, Math.round((seg.u1 - u) * duration))
      this.setData({
        termTransition: `transition:transform ${ms}ms ${easeSlice(u, seg.u1)};`,
        termProgress: seg.to,
      })
      this._termTimer = setTimeout(() => {
        if (!alive()) return
        if (i + 1 >= segments.length) {
          this._termRun = null
          this.setData({ termTransition: '', termBusy: false })
          return
        }
        // 穿过端点：关掉过渡，瞬移到另一头此刻应在的位置；同时节气名换成下一对，最后一次换成目标节气
        // 计时器可能早一两毫秒触发，位置要按刚穿过的端点归到另一头，不能落回原来那一侧
        const edge = stops[i + 1]
        const elapsed = Math.min(1, (Date.now() - run.start) / duration)
        const pos = p0 + span * easeInOut(elapsed)
        const past = Math.min(0.999, Math.abs(pos - edge))
        const crossed = forward ? pos >= edge : pos <= edge
        const at = crossed ? past : 0
        const jump = { termTransition: 'transition:none;', termProgress: forward ? at * 100 : 100 - at * 100 }
        const anim = forward ? (this._termFlip ? 'term-in-fwd-a' : 'term-in-fwd-b') : (this._termFlip ? 'term-in-back-a' : 'term-in-back-b')
        this._termFlip = !this._termFlip
        const shown = stepView(i + 1)
        jump.termView = Object.assign({ anim }, shown)
        this._termShownAt = shown.prevAt
        this.setData(jump, () => play(i + 1))
      }, ms)
    }
    // 先把圆点定在起点（被打断时就是它此刻的位置），渲染完再开始；动画期间背景柔光暂停，把帧留给进度条
    this.setData({ termBusy: true, termTransition: 'transition:none;', termProgress: p0 * 100 }, () => {
      run.start = Date.now()
      play(0)
    })
  },

  // 从 fromAt 所在的节气起，按方向逐个列出之后（或之前）的节气，直到 toAt 那一个为止
  _termSteps(fromAt, toAt, forward) {
    const cal = loadCalendarUtils()
    const parse = (text) => {
      const m = String(text || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN
    }
    const steps = []
    let at = fromAt
    for (let n = 0; n < 72; n++) {
      let info
      if (forward) {
        const following = parse(cal.getSolarTermInfo(new Date(at + 60000)).nextTime)
        if (!Number.isFinite(following)) break
        info = cal.getSolarTermInfo(new Date(following + 60000))
      } else {
        info = cal.getSolarTermInfo(new Date(at - 60000))
      }
      const prevAt = parse(info.prevTime)
      if (!Number.isFinite(prevAt) || prevAt === at) break
      at = prevAt
      steps.push({ prevAt, prevName: info.prevName, nextName: info.nextName, prevShort: info.prevShort, nextShort: info.nextShort })
      if (forward ? at >= toAt : at <= toAt) break
    }
    return steps
  },

  // 正在跨节气时，圆点此刻在线上的位置（0～1）
  _termVisual() {
    const run = this._termRun
    if (!run || !run.start) return run ? run.p0 - Math.floor(run.p0) : this.data.termProgress / 100
    const u = Math.min(1, (Date.now() - run.start) / run.duration)
    const pos = run.p0 + run.span * easeInOut(u)
    const f = pos - Math.floor(pos)
    // 往回走时刚穿过端点，应在线的最右端而不是最左端
    return !run.forward && f === 0 && u < 1 ? 1 : f
  },

  _cancelTermRun() {
    if (this._termTimer) { clearTimeout(this._termTimer); this._termTimer = null }
    this._termToken = (this._termToken || 0) + 1
    this._termRun = null
  },

  _updateCalendarHourGz() {
    const tst = this.data.calendarCalibratedTst
    const bjt = this.data.calendarPreciseTime
    const activeTime = tst || bjt
    const gzDay = this.data.calendarInfo.gzDay
    const realHz = activeTime && gzDay ? timeToHourGz(activeTime, gzDay) : ''
    // 隐去时柱时仍按当前时间算出真实的时柱，模糊着垫在原位（与 iOS 一致）
    const calendarHourVeil = { parts: makeGanzhiParts(realHz), hidden: getPillarHiddenStems(realHz) }
    if (this.data.calendarHourCleared) {
      this.setData({
        calendarHourGz: EMPTY_GANZHI_TEXT,
        calendarPillarParts: buildCalendarPillarParts(this.data.calendarInfo, EMPTY_GANZHI_TEXT),
        calendarHourCaption: '',
        calendarHourVeil,
      })
      return
    }
    if (!realHz) return
    const hz = realHz
    const tstDate = this.data.calendarCalibratedDateStr
    const datePrefix = tst && tstDate && tstDate !== this.data.selectedDate ? `${tstDate} ` : ''
    const hourCaption = tst ? `真 ${datePrefix}${tst}` : `时 ${bjt}`
    this.setData({
      calendarHourGz: hz,
      calendarPillarParts: buildCalendarPillarParts(this.data.calendarInfo, hz),
      calendarHourCaption: hourCaption,
      calendarHourVeil,
    })
  },

  clearCalendarHour() {
    this.setData({ calendarHourCleared: !this.data.calendarHourCleared })
    this._updateCalendarHourGz()
  },

  openCalendarMenu() {
    wx.showActionSheet({
      itemList: ['复制文字', '分享图片'],
      success: (res) => {
        if (res.tapIndex === 0) this.copyCalendarInfo()
        if (res.tapIndex === 1) this.shareCalendarImage()
      },
    })
  },

  // 生成时令分享图（版式同 iOS），交给微信自带的图片菜单：发送给朋友、保存、收藏
  shareCalendarImage() {
    const model = this._seasonModel()
    if (!model) return
    this._shareCanvasImage(seasonShare.WIDTH, () => seasonShare.measureHeight(model), (ctx) => seasonShare.drawSeasonCard(ctx, model), model)
  },

  // 时令分享图的内容（菜单里的“分享图片”和右上角转发的卡片图共用）
  _seasonModel() {
    const d = this.data
    if (!d.calendarReady || !d.calendarInfo.solarDate) return null
    const info = d.calendarInfo
    const parts = d.calendarPillarParts
    const term = (this._nextTerm && this._nextTerm.view) || d.termView
    const option = accentOption(d.accentId)
    // 分享图跟随系统外观：深色模式下出深色图，主题色也取深色版本
    const accent = d.isDark ? option.dark : option.light
    const lon = d.calendarLongitude
    const model = {
      accent,
      // 背景游光与页面同一组颜色、同一浓度，导出图的底色和页面看起来一样
      glows: ambientGlows(option, d.isDark),
      dark: d.isDark,
      elementStyle: d.elementStyle,
      dateText: d.calendarLongDate,
      subtitle: `${info.week}　农历${info.lunar}`,
      termLine: `${term.prevName} → ${term.nextName}　距${term.nextName} ${term.daysLeft} 天`,
      // 隐去时柱时不写真太阳时，否则具体时间仍然露出来
      trueSolar: d.calendarCalibratedTst && !d.calendarHourCleared
        ? `真太阳时 ${d.calendarCalibratedTst}${lon != null ? ` · 东经 ${Number(lon).toFixed(2)}°` : ''}`
        : '',
      pillars: [
        { label: '年', parts: parts.year, stems: parts.yearHidden },
        { label: '月', parts: parts.month, stems: parts.monthHidden },
        { label: '日', parts: parts.day, stems: parts.dayHidden },
        // 时柱被隐去时，图里仍留着这一格，换成和页面上一样的模糊 + 眼睛图标
        d.calendarHourCleared
          ? { label: '时', parts: d.calendarHourVeil.parts, hidden: true }
          : { label: '时', parts: parts.hour, stems: parts.hourHidden },
      ],
    }
    return model
  },

  // 起卦结果的绘图数据：导出图和转发卡片图共用
  _resultModel() {
    const d = this.data
    const option = accentOption(d.accentId)
    // 分享图跟随系统外观：深色模式下出深色图，主题色也取深色版本
    const accent = d.isDark ? option.dark : option.light
    let model
    if (d.liurenMode && d.liurenResult) {
      const r = d.liurenResult
      const lr = r.liuren
      const cal = r.calendar
      model = {
        kind: 'liuren',
        stamp: cal.solar,
        // 大标题用第一个课体，副标题写月将临时辰、贵人与旬空
        title: (lr.courseTypes && lr.courseTypes[0]) || '六壬',
        subtitle: `${lr.monthGeneral}临${lr.hourBranch}　${lr.nobleMode} ${lr.nobleBranch}　${lr.xun}旬 · ${lr.emptyBranches}空`,
        pillars: d.liurenPillars,
        // 完整日期已在图片顶行，这里只写时刻，免得一行太长
        timeLines: [
          `北京时间 ${String(cal.solar).split(' ')[1] || cal.solar}`,
          cal.trueSolarTime ? `真太阳时 ${String(cal.trueSolarTime).split(' ').pop()} · 东经 ${cal.longitude}°` : '',
          `农历 ${cal.lunar}`,
        ].filter(Boolean),
        plate: d.liurenPlateItems.filter(g => !g.isCenter),
        center: `${lr.monthGeneral}临${lr.hourBranch}`,
        lessons: d.liurenLessonsReversed,
        transmissions: d.liurenThreeTransmissions,
        info: [
          ['课体', d.liurenCourseTypesStr],
          ['月将', `${lr.monthGeneral}将${lr.monthGeneralOverridden ? '（覆写）' : ''}`],
          ['时辰', `${lr.hourBranch}时${lr.hourBranchOverridden ? '（覆写）' : ''}`],
          ['贵人', `${lr.nobleMode} ${lr.nobleBranch}，落地盘${lr.nobleEarth}`],
          ['旬空', `${lr.xun}旬 · ${lr.emptyBranches}空`],
          ['中气', cal.jieqiPrev],
          ['', cal.jieqiNext],
        ],
        note: r.question || '',
        tags: r.tags || [],
      }
    } else if (d.xlrMode && d.xlrResult) {
      const r = d.xlrResult
      model = { kind: 'xiaoliuren', stamp: r.solar, castText: r.castText, palace: r.palace, note: r.question || '', tags: r.tags || [] }
    } else if (d.currentResult) {
      const r = d.currentResult
      model = { kind: 'meihua', timestamp: r.timestamp, pillars: r.pillarParts, cards: r.cards, conclusion: r.conclusion || null, note: r.note || '', tags: r.tags || [] }
      // 物象（只在网页有）：导出图上放页面当前看的那一方面，与页面一致
      const tag = r.tags && r.tags[0]
      const aspects = tag && r.wuxiang && r.wuxiang[tag]
      if (aspects && aspects.length) {
        const k = d.wxAspectKey === String(r.id || r.timestamp) + tag && d.wxAspect < aspects.length ? d.wxAspect : 0
        model.wuxiang = { tag, aspect: aspects.length > 1 ? aspects[k].name : '', groups: aspects[k].groups }
      }
    } else {
      return null
    }
    model.accent = accent
    model.glows = ambientGlows(option, d.isDark)
    model.dark = d.isDark
    model.elementStyle = d.elementStyle
    return model
  },

  // 导出起卦结果图（版式同 iOS 的导出图）：结果内容 + 备注 / 问事 + 落款
  exportResultImage() {
    const model = this._resultModel()
    if (!model) return
    this._shareCanvasImage(resultShare.widthFor(model), (ctx) => resultShare.measureHeight(ctx, model), (ctx, height) => {
      model.height = height
      resultShare.drawResult(ctx, model, false)
    }, model)
  },

  // 在屏幕外的画布上按 3 倍分辨率画一张图，交给微信自带的图片菜单
  // 图片消息带小程序入口（基础库 3.2.0 起）：别人从图片打开时，走与转发卡片相同的路径，
  // 直接进入这一卦或这一天的时令，卦也会存进对方的往昔（见 restoreSharedState）
  _shareCanvasImage(width, measure, draw, model) {
    const entrancePath = buildSharePath(this.getShareParams())
    // 生成很快，生成好微信自己的图片菜单就弹出来，不另加提示；正在生成时再点不重复开始
    if (this._renderingImage) return
    this._renderingImage = true
    this._renderCanvasFile(width, measure, draw, model).then((path) => {
      this._renderingImage = false
      if (wx.showShareImageMenu) wx.showShareImageMenu({ path, needShowEntrance: true, entrancePath, fail() {} })
      else wx.previewImage({ urls: [path] })
    }, () => {
      this._renderingImage = false
      this.showCustomToast('生成失败')
    })
  },

  // 在屏幕外的画布上按 3 倍分辨率画一张图，得到临时图片路径
  _renderCanvasFile(width, measure, draw, model) {
    // 字形数据在分包里，先等它加载好；加载失败就退回系统字体照常画
    return canvasText.ready().catch(() => {}).then(() => this._paintCanvasFile(width, measure, draw, model))
  },

  _paintCanvasFile(width, measure, draw, model) {
    return new Promise((resolve, reject) => {
      wx.createSelectorQuery().in(this).select('#share-canvas').fields({ node: true, size: true }).exec(async (res) => {
        const canvas = res && res[0] && res[0].node
        if (!canvas) { reject(new Error('no canvas')); return }
        try {
          if (model) {
            const image = await shareCode.loadCode(canvas, this._shareCodePath || '/assets/miniprogram-code.jpg')
            model.shareCode = shareCode.prepareCode(image, model.dark)
          }
          const scale = 3
          const ctx = canvas.getContext('2d')
          const height = measure(ctx)
          canvas.width = width * scale
          canvas.height = height * scale
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.scale(scale, scale)
          draw(ctx, height)
          wx.canvasToTempFilePath({
            canvas,
            fileType: 'png',
            success: ({ tempFilePath }) => resolve(tempFilePath),
            fail: reject,
          })
        } catch (err) { reject(err) } // 画的过程中出错也要结束，否则顶部提示一直挂着
      })
    })
  },

  copyCalendarInfo() {
    if (!this.data.calendarReady || !this.data.calendarInfo.solarDate) return
    const info = this.data.calendarInfo
    const hz = this.data.calendarHourGz
    const cap = this.data.calendarHourCaption
    const text = `时令 ${info.solarDate} ${info.week} ${info.lunar}\n${info.gzYear} ${info.gzMonth} ${info.gzDay}${hz ? ' ' + hz : ''}\n${cap || ''}`
    wx.setClipboardData({ data: text.trim(), success: () => this.showCopiedToast('时令已复制') })
  },

  changeMonth(e) {
    const offset = Number(e.currentTarget.dataset.offset)
    const nextMonthDate = new Date(this.data.calendarYear, this.data.calendarMonth - 1 + offset, 1)
    if (nextMonthDate.getFullYear() < 1900 || nextMonthDate.getFullYear() > 2100) return
    this.setCalendarMonth(nextMonthDate)
  },

  selectCalendarMonth(e) {
    const parts = e.detail.value.split('-').map(Number)
    if (!parts[0] || !parts[1]) return
    this.setCalendarMonth(new Date(parts[0], parts[1] - 1, 1))
  },

  setCalendarMonth(date) {
    const year = date.getFullYear(), month = date.getMonth() + 1
    const firstDay = new Date(year, month - 1, 1).getDay()
    const daysInMonth = new Date(year, month, 0).getDate()
    const todayStr = formatDateLite(new Date())
    const cells = []
    for (let i = 0; i < firstDay; i++) cells.push({ key: `empty-${i}`, day: '', date: '', isCurrentMonth: false, isToday: false, isSelected: false })
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = formatDateLite(new Date(year, month - 1, day))
      cells.push({ key: dateStr, day: String(day), date: dateStr, isCurrentMonth: true, isToday: dateStr === todayStr, isSelected: dateStr === this.data.selectedDate })
    }
    // 翻月份：往后翻日期从右边滑入，往前翻从左边（起点写在 --mx、--mo 里，见样式表 .month-in）。
    // 上一段还没走完又翻（连按同一个键、或反方向）：从日期此刻的位置再往来的方向推一整段（最多推到起点），
    // 连按多快每一下都有完整的滑入；透明度压到 0.4 以下再淡回来，看得出换了一页
    const prev = this.data.calendarYear ? this.data.calendarYear * 12 + this.data.calendarMonth : 0
    const next = year * 12 + month
    let calendarMonthAnim = this.data.calendarMonthAnim || ''
    let calendarMonthStyle = this.data.calendarMonthStyle || ''
    if (prev && next !== prev) {
      const dir = next > prev ? 1 : -1
      const elapsed = Date.now() - (this._monthAnimAt || 0)
      let from = { x: 56 * dir, o: 0 }
      if (elapsed < MONTH_SLIDE_MS && this._monthFrom) {
        const e = easeOut(elapsed / MONTH_SLIDE_MS)
        const o = this._monthFrom.o + (1 - this._monthFrom.o) * e
        const x = Math.max(-56, Math.min(56, this._monthFrom.x * (1 - e) + 56 * dir))
        from = { x, o: Math.min(o, 0.4) }
      }
      this._monthFrom = from
      this._monthAnimAt = Date.now()
      this._monthFlip = !this._monthFlip
      calendarMonthAnim = this._monthFlip ? 'month-in-a' : 'month-in-b'
      calendarMonthStyle = `--mx:${from.x.toFixed(1)}rpx;--mo:${from.o.toFixed(2)};`
    }
    this.setData({ calendarYear: year, calendarMonth: month, calendarPickerValue: `${year}-${pad(month)}`, calendarCells: cells, calendarMonthAnim, calendarMonthStyle })
  },

  selectDate(e) {
    const dateStr = e.currentTarget.dataset.date
    if (!dateStr) return
    const parts = dateStr.split('-').map(Number)
    this.setSelectedDate(new Date(parts[0], parts[1] - 1, parts[2]))
  },

  setSelectedDate(date) {
    const calUtils = loadCalendarUtils()
    const selectedDate = calUtils.formatDate(date)
    const calendarCells = this.data.calendarCells.map(cell => Object.assign({}, cell, { isSelected: cell.date === selectedDate }))
    // 日期变了，真太阳时也要按新日期重新换算
    if (this.data.calendarLongitude != null) {
      this.setData(this._computeTst(this.data.calendarLongitude, selectedDate, this.data.calendarPreciseTime))
    } else if (selectedDate !== this.data.selectedDate) {
      this.setData({ calendarCalibratedTst: null, calendarCalibratedDateStr: null })
    }
    const effective = this._getCalendarEffectiveDateTime(selectedDate)
    const calendarInfo = calUtils.getCalendarInfo(effective)
    this.setData(Object.assign({
      selectedDate,
      calendarInfo,
      calendarCells,
      calendarPillarParts: buildCalendarPillarParts(calendarInfo, this.data.calendarHourGz || EMPTY_GANZHI_TEXT),
    }, this._buildTermState(calendarInfo, effective)))
    this._showTerm()
    if (date.getFullYear() !== this.data.calendarYear || date.getMonth() + 1 !== this.data.calendarMonth) {
      this.setCalendarMonth(date)
    }
    // Recompute hour gz with current time
    this._updateCalendarHourGz()
  },

  _calendarDateTime(date, timeText) {
    const parts = (timeText || '00:00:00').split(':').map(Number)
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), parts[0] || 0, parts[1] || 0, parts[2] || 0)
  },

  _calendarDateTimeFromText(dateText, timeText) {
    const parts = (dateText || '').split('-').map(Number)
    if (!parts[0] || !parts[1] || !parts[2]) return this._calendarDateTime(new Date(), timeText)
    return this._calendarDateTime(new Date(parts[0], parts[1] - 1, parts[2]), timeText)
  },

  _getCalendarEffectiveDateTime(selectedDateOverride, source) {
    const d = source || this.data
    const hasTst = !!d.calendarCalibratedTst
    const dateText = hasTst
      ? (d.calendarCalibratedDateStr || selectedDateOverride || d.selectedDate)
      : (selectedDateOverride || d.selectedDate)
    const timeText = hasTst ? d.calendarCalibratedTst : d.calendarPreciseTime
    return this._calendarDateTimeFromText(dateText, timeText)
  },

  // 四柱切换动画：变了的柱像老式翻牌一样上下滚动，从旧干支一格一格滚到新干支，
  // 中间经过几个就切几下（太多时均匀抽样）。往后翻向上滚，往前翻向下滚。
  // 与节气条的圆点同步：同时起步、同时落定，快慢曲线也一样；切得多就切得快
  _withPillarAnim(data) {
    const next = Object.assign({}, this.data, data)
    const targets = {
      year: (next.calendarInfo && next.calendarInfo.gzYear) || '',
      month: (next.calendarInfo && next.calendarInfo.gzMonth) || '',
      day: (next.calendarInfo && next.calendarInfo.gzDay) || '',
      hour: (next.calendarHourVeil.parts || []).map(x => x.text).join(''),
    }
    const time = next.selectedDate ? this._getCalendarEffectiveDateTime(null, next).getTime() : 0
    const prev = this._pillarTargets
    // 每一柱记下自己上次换字时的时刻：换日期时年月日先更新、时柱稍后单独更新，时柱要和自己的上一次比
    const times = this._pillarTimes || (this._pillarTimes = {})
    this._pillarTargets = targets
    const view = Object.assign({}, this.data.calendarPillarView)
    let immediate = false
    PILLAR_KEYS.forEach((k) => {
      // 干支相同不一定没变：时柱每 5 天、日柱每 60 天回到同一个干支，这时按经过的时间转整圈
      const steps = prev ? pillarSteps(k, prev[k], targets[k], time - times[k]) : 0
      if (!prev || (prev[k] === targets[k] && !steps)) {
        if (!prev) times[k] = time
        if (!view[k] || !prev) { view[k] = pillarView(targets[k]); immediate = true }
        return
      }
      times[k] = time
      if (!steps) { view[k] = pillarView(targets[k]); immediate = true; return }
      this._queueRoll(k, prev[k], steps)
    })
    // 年月日三柱的干支在 calendarPillarParts 里，时柱在 calendarHourVeil 里；没有动画的柱直接换上
    if (immediate) data.calendarPillarView = view
  },

  // 节气条的动画在同一次更新里稍后才定下来（_showTerm），所以先排队，等这一轮同步代码跑完再一起开始
  _queueRoll(key, from, steps) {
    const queue = this._rollQueue || (this._rollQueue = {})
    queue[key] = { from, steps }
    if (this._rollQueued) return
    this._rollQueued = true
    setTimeout(() => {
      this._rollQueued = false
      const q = this._rollQueue
      this._rollQueue = {}
      // 用刚刚开始的那段节气条运动；没有（或已过去很久）就按普通滑动
      const m = this._termMotion && Date.now() - this._termMotion.at < 200 ? this._termMotion : TERM_SLIDE
      const plans = this._rollPlans || (this._rollPlans = {})
      Object.keys(q).forEach((k) => { plans[k] = this._planRoll(k, q[k].from, q[k].steps, m) })
      this._startRollTicker()
    }, 0)
  },

  // 排出一柱的每一下：何时开始、显示哪个干支、滑多久、是否模糊
  _planRoll(key, from, steps, motion) {
    const start = GZ60.indexOf(from)
    const dir = steps > 0 ? 1 : -1
    const way = dir > 0 ? 'up' : 'down'
    const total = Math.abs(steps)
    // 月柱、年柱只在跨过节气时才换：对准节气条穿过端点的时刻各翻一下
    const turns = pillarTurns(key, motion)
    if (turns && turns.length === total) {
      const frames = turns.map((at, i) => ({
        at,
        gz: GZ60[(((start + dir * (i + 1)) % 60) + 60) % 60],
        ms: ROLL_STEP_MAX_MS,
        last: i === total - 1,
        fast: false,
      }))
      return { start: Date.now(), way, blurred: false, frames, shown: -1 }
    }
    const duration = motion.duration
    const frames = Math.max(1, Math.min(total, ROLL_MAX_FRAMES, Math.floor(duration / ROLL_FRAME_MS)))
    // 与节气条同步：第 f 下以圆点走完 (f-0.5)/frames 的时刻为中心，快慢与圆点一致；
    // 每一下的时长等于这一格分到的时间，但不超过 ROLL_STEP_MAX_MS——格数少时也是干脆地翻一下，不会慢慢挪
    const timeAt = (y) => duration * timeForCurve(motion.curve, y)
    const stepOf = (f) => Math.max(40, Math.min(ROLL_STEP_MAX_MS, timeAt(f / frames) - timeAt((f - 1) / frames)))
    // 只要中间有切得快的几下，最后一下就从模糊滑入、落定时变清楚
    let blurred = false
    for (let f = 1; f < frames; f++) if (stepOf(f) < ROLL_BLUR_MS) blurred = true
    const list = []
    for (let f = 1; f <= frames; f++) {
      // 第 f 下落在第几格：均匀抽样，最后一下正好是目标
      const cell = Math.round((f * total) / frames)
      const stepMs = stepOf(f)
      list.push({
        at: Math.max(0, timeAt((f - 0.5) / frames) - stepMs / 2),
        gz: GZ60[(((start + dir * cell) % 60) + 60) % 60],
        ms: stepMs,
        last: f === frames,
        // 运动模糊：切得快的几下整体带一点模糊，免得眼花
        fast: stepMs < ROLL_BLUR_MS,
      })
    }
    return { start: Date.now(), way, blurred, frames: list, shown: -1 }
  },

  // 四柱共用一个节拍：每一拍把所有该换字的柱合成一次 setData。
  // 等上一拍渲染完成才排下一拍——手机忙不过来时自然少画几下，中间来不及画的直接跳过，
  // 跳到此刻应在的那一格；动画仍与节气条同时结束，模糊效果不变
  _startRollTicker() {
    // 正在等上一拍渲染：渲染完会按最新的安排排下一拍（等太久就当回调丢了，重新开始）
    if (this._rollRendering && Date.now() - this._rollRenderAt < 500) return
    clearTimeout(this._rollTimer)
    const flip = this._rollFlip || (this._rollFlip = {})
    const plans = () => this._rollPlans || {}
    const schedule = () => {
      this._rollRendering = false
      let nextAt = Infinity
      Object.keys(plans()).forEach((k) => {
        const plan = plans()[k]
        if (plan.shown + 1 < plan.frames.length) nextAt = Math.min(nextAt, plan.start + plan.frames[plan.shown + 1].at)
        else delete plans()[k]
      })
      if (nextAt !== Infinity) this._rollTimer = setTimeout(tick, Math.max(0, nextAt - Date.now()))
    }
    const tick = () => {
      const now = Date.now()
      const update = {}
      Object.keys(plans()).forEach((k) => {
        const plan = plans()[k]
        const t = now - plan.start
        let i = plan.shown
        while (i + 1 < plan.frames.length && plan.frames[i + 1].at <= t) i++
        if (i === plan.shown) return
        const fr = plan.frames[i]
        plan.shown = i
        flip[k] = flip[k] === 'a' ? 'b' : 'a'
        // 跳过了几下时，这一下要在下一下开始前滑完
        const next = plan.frames[i + 1]
        const ms = next ? Math.max(40, Math.min(fr.ms, next.at - t)) : fr.ms
        const anim = fr.last
          ? `pillar-roll-${plan.way}${plan.blurred ? '-end' : ''}-${flip[k]}`
          : `pillar-roll-${plan.way}-${flip[k]}${fr.fast ? ' pillar-fast' : ''}`
        update[`calendarPillarView.${k}`] = pillarView(fr.gz, anim, `animation-duration:${Math.round(ms)}ms;`)
      })
      if (!Object.keys(update).length) { schedule(); return }
      this._rollRendering = true
      this._rollRenderAt = now
      this.setData(update, schedule)
    }
    tick()
  },

  _updateCalendarInfo() {
    if (!this.data.selectedDate) return
    const calUtils = loadCalendarUtils()
    const effective = this._getCalendarEffectiveDateTime()
    const calendarInfo = calUtils.getCalendarInfo(effective)
    this.setData(Object.assign({
      calendarInfo,
      calendarPillarParts: buildCalendarPillarParts(calendarInfo, this.data.calendarHourGz || EMPTY_GANZHI_TEXT),
    }, this._buildTermState(calendarInfo, effective)))
    this._showTerm()
  },

  // ── Liuren (六壬) ─────────────────────────────────────────────────────────

  onLiurenDateChange(e) {
    const liurenDateStr = e.detail.value
    this.setData({ liurenDateStr, liurenDateDisplay: formatDateDisplay(liurenDateStr), liurenCustomTime: true })
  },

  onLiurenTimeChange(e) {
    const [hIdx, mIdx, sIdx] = pickedTime(e.detail.value)
    const liurenTimeStr = `${pad(hIdx)}:${pad(mIdx)}:${pad(sIdx)}`
    this.setData({ liurenTimeStr, liurenTimeDisplay: formatTimeDisplay(liurenTimeStr), liurenTimePickerValue: [hIdx, mIdx, sIdx], liurenCustomTime: true })
  },

  onLiurenQuestionInput(e) {
    this.setData({ liurenQuestion: e.detail.value })
  },

  getLiurenLocation(options = {}) {
    if (this.data.liurenLocating) return
    const silent = Boolean(options && options.silent)
    this.setData({ liurenLocating: true, liurenLocationAttempted: true, liurenAutoLocationDone: true })
    const self = this
    wx.getLocation({
      type: 'wgs84',
      success(res) {
        const longitude = parseFloat(res.longitude.toFixed(2))
        self.setData({ liurenLongitude: longitude, liurenLongitudeText: formatLongitudeText(longitude), liurenLocating: false, liurenLocationAttempted: true, liurenAutoLocationDone: true })
        if (!silent) self.showCustomToast('定位成功')
      },
      fail() {
        self.setData({ liurenLocating: false, liurenLocationAttempted: true, liurenAutoLocationDone: true })
        self.showCustomToast('定位失败')
      },
    })
  },

  toggleLiurenAdvanced() {
    this._pauseAmbient(450)
    const closing = this.data.liurenAdvanced
    const run = this._liurenAdvancedRun = (this._liurenAdvancedRun || 0) + 1
    if (closing) {
      this.setData({ liurenAdvanced: false, liurenAdvStyle: 'height:0;' })
    } else {
      // 先记录目标状态，让连点可以立即反向；测量回调只应用于本次展开。
      this.setData({ liurenAdvanced: true })
      this.createSelectorQuery().select('#adv-inner').boundingClientRect().exec((res) => {
        if (this._liurenAdvancedRun !== run || !this.data.liurenAdvanced) return
        const h = res && res[0] ? res[0].height : 160
        this.setData({ liurenAdvStyle: `height:${h}px;` })
      })
    }
    // 收起时页面变短：若此前往下滚过，和收起动画同时平滑滚回顶部。
    // 否则要等收起结束、量出“放得下”后才被一下拉回顶部，看起来像卡了一下
    if (closing) {
      this._scrollPageTo(0, 350)
    }
  },

  onLiurenMgChange(e) { this.setData({ liurenMgIdx: Number(e.detail.value) }) },
  onLiurenHbChange(e) { this.setData({ liurenHbIdx: Number(e.detail.value) }) },
  onLiurenNmChange(e) { this.setData({ liurenNmIdx: Number(e.detail.value) }) },

  submitLiuren() {
    if (!this.data.liurenCustomTime) this.resetLiurenToNow()
    const { liurenDateStr, liurenTimeStr, liurenQuestion, liurenLongitude, liurenLocationAttempted,
            liurenMgIdx, liurenHbIdx, liurenNmIdx } = this.data
    if (!liurenDateStr || !liurenTimeStr) {
      this.showCustomToast('时间无效'); return
    }
    const overrides = {
      monthGeneral: liurenMgIdx > 0 ? ZHI_12[liurenMgIdx - 1] : null,
      hourBranch:   liurenHbIdx > 0 ? ZHI_12[liurenHbIdx - 1] : null,
      nobleMode:    liurenNmIdx === 1 ? 'day' : liurenNmIdx === 2 ? 'night' : null,
    }
    try {
      const result = loadLiurenUtils().performLiuren({
        dateStr: liurenDateStr,
        timeStr: liurenTimeStr,
        question: liurenQuestion,
        longitude: liurenLongitude,
        overrides,
      })
      result.calendar.locationAttempted = liurenLocationAttempted
      // Save to history
      const liurenInput = this.buildLiurenInput(liurenDateStr, liurenTimeStr, liurenQuestion, liurenLongitude, liurenLocationAttempted, overrides)
      const record = this.buildLiurenHistoryRecord(result, liurenInput)
      const historyItems = this.prependHistoryItem(record)
      const sourceTab = this.data.activeTab === 'calc' ? 'calc' : 'liuren'
      this.enterLiurenResult(result, sourceTab, {
        historyItems,
      })
    } catch (err) {
      console.error('六壬计算错误:', err)
      this.showCustomToast('计算失败')
    }
  },

  updateLiurenQuestion(e) {
    if (!this.data.liurenResult) return
    const val = e.detail.value
    const liurenResult = Object.assign({}, this.data.liurenResult, { question: val })
    // Update report text
    if (liurenResult.reportText) {
      const old = this.data.liurenResult.question || '[暂未填写]'
      liurenResult.reportText = swapNoteLine(liurenResult.reportText, old, `备注：${val || '[暂未填写]'}`)
    }
    this.setData({ liurenResult })
    // Sync to history
    const hid = liurenResult._historyId
    if (hid != null) {
      const historyItems = this.getHistoryItemsForWrite().map(r => {
        if (r.id === hid) {
          const liurenInput = r.liurenInput ? Object.assign({}, r.liurenInput, { question: val }) : r.liurenInput
          return Object.assign({}, r, { question: val, liurenInput, liurenResult })
        }
        return r
      })
      this.saveHistoryItems(historyItems)
    }
  },

  copyLiurenResult() {
    if (!this.data.liurenResult) return
    const text = this.data.liurenResult.reportText || ''
    wx.setClipboardData({ data: text, success: () => this.showCopiedToast('结果已复制') })
  },

  // ── FAQ ───────────────────────────────────────────────────────────────────

  // 小程序不能打开外部浏览器，也不能直接打开别人的微信资料页：复制后用系统弹窗说明下一步
  // 复制成功后微信自己会弹“内容已复制”（关不掉），不再另弹说明，免得两个提示叠在一起
  openGithubRepo() {
    wx.setClipboardData({ data: 'https://github.com/WJSGZZ/PBlossom' })
  },

  copyContact(e) {
    const value = e.currentTarget.dataset.value
    if (!value) return
    // 小程序复制后微信自己会弹「内容已复制」，不另加提示；网页没有系统提示，runtime.js 里自己弹（Xik 2026-12-11）
    wx.setClipboardData({ data: value })
  },

  copyFaqPrompt(e) {
    const { faq, block } = e.currentTarget.dataset
    const item = this.data.faqItems[faq]
    const target = item && item.blocks[block]
    if (!target || target.kind !== 'prompt') return
    const key = `faqItems[${faq}].blocks[${block}].copied`
    wx.setClipboardData({
      data: target.text,
      success: () => {
        this.setData({ [key]: true })
        setTimeout(() => this.setData({ [key]: false }), 1400)
      },
    })
  },

  // 往昔列表滚离顶部时页头下沿显出细线；只在状态变化时 setData
  onHistoryScroll(e) {
    // 记下滚到哪里（不 setData，不触发渲染），回到往昔时接着看
    this._historyScrollTop = e.detail.scrollTop
    const scrolled = e.detail.scrollTop > 2
    if (scrolled !== !!this.data.historyScrolled) this.setData({ historyScrolled: scrolled })
  },

  // 一次只展开一个问题（与 iOS 一致）：展开这一个时收起其他的
  toggleFaq(e) {
    const run = this._faqToggleRun = (this._faqToggleRun || 0) + 1
    clearTimeout(this._faqScrollTimer)
    if (wx.cancelFaqScroll) wx.cancelFaqScroll()
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.faqItems[index]
    const willOpen = !item.open
    const patch = {}
    this.data.faqItems.forEach((other, i) => {
      if (i !== index && other.open) {
        patch[`faqItems[${i}].open`] = false
        patch[`faqItems[${i}].answerStyle`] = 'height:0;'
      }
    })
    this._pauseAmbient()
    if (willOpen) {
      this.createSelectorQuery()
        .select('#faq-inner-' + index).boundingClientRect()
        .select('#faq-' + index).boundingClientRect()
        .select('.content-scroll').scrollOffset()
        .select('.content-scroll').boundingClientRect()
        .select('.tabbar').boundingClientRect()
        .exec((res) => {
          if (this._faqToggleRun !== run) return
          const h = res[0] ? res[0].height : 200
          patch[`faqItems[${index}].open`] = true
          patch[`faqItems[${index}].answerStyle`] = `height:${h}px;`
          // 点开的问题原地不动，只在答案露不全时往下滚到刚好看全为止，问题本身最多滚到页面上方（胶囊按钮下面）。
          // 原来每次都把问题滚到最上面，整页跟着动，看着累（Xik 2026-12-11）。
          // 上方若有一条正在收起，它收起的高度会把这一条往上带，同时往回滚同样多，问题看上去不动
          const row = res[1]
          const offset = res[2]
          const box = res[3]
          const bar = res[4]
          let target = null
          if (row && offset && box) {
            let shift = 0
            this.data.faqItems.forEach((other, i) => {
              if (i < index && other.open) shift += parseFloat(String(other.answerStyle).replace('height:', '')) || 0
            })
            const bottom = (bar && bar.height ? bar.top : box.bottom) - 16
            const room = row.top - this._faqTopInset
            const need = row.top + row.height + h - bottom
            const delta = room < 0 ? room : Math.min(Math.max(need, 0), room)
            target = Math.max(0, offset.scrollTop - shift + delta)
            if (Math.abs(target - offset.scrollTop) < 1) target = null
          }
          this.setData(patch, () => {
            if (item.isUsage) this.markFaqSeen()
            if (target != null) this._scrollFaqTo(target)
          })
        })
    } else {
      patch[`faqItems[${index}].open`] = false
      patch[`faqItems[${index}].answerStyle`] = 'height:0;'
      this.setData(patch)
    }
  },
})
}

module.exports = { createPBlossomPage }





}
defs["utils/share-code.js"] = function (module, exports, require) {
// 导出图底部统一落款；二维码原图完整绘制，不裁切、不重绘码点。
const { setFont, fillText } = require('./canvas-text.js')
const HEIGHT = 132

function loadCode(canvas, source) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage()
    const timer = setTimeout(() => reject(new Error('小程序码加载超时')), 8000)
    image.onload = () => { clearTimeout(timer); resolve(image) }
    image.onerror = () => { clearTimeout(timer); reject(new Error('小程序码加载失败')) }
    image.src = source
  })
}

// 只处理黑白码点和底色；中心 Logo、微信标识保持原色。
function prepareCode(image, dark) {
  const surface = wx.createOffscreenCanvas({ type: '2d', width: image.width, height: image.height })
  const ctx = surface.getContext('2d')
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, surface.width, surface.height)
  recolorDarkPixels(pixels.data, surface.width, surface.height, dark)
  ctx.putImageData(pixels, 0, 0)
  return surface
}

// 原图为白底 JPEG。用品牌色估计边缘覆盖率，恢复原色与透明度，去除白色预混合。
function removeWhiteMatte(data, offset, palette) {
  const pixel = [data[offset], data[offset + 1], data[offset + 2]]
  let best
  for (const color of palette) {
    const v = color.map(c => 255 - c)
    const alpha = Math.max(0, Math.min(1, v.reduce((sum, c, k) => sum + c * (255 - pixel[k]), 0) / v.reduce((sum, c) => sum + c * c, 0)))
    const error = Math.sqrt(v.reduce((sum, c, k) => sum + (pixel[k] - (255 - c * alpha)) ** 2, 0) / 3)
    if (!best || error < best.error) best = { color, alpha, error }
  }
  if (best.error > 9 || best.alpha >= 0.98) return
  data[offset + 3] = Math.round(data[offset + 3] * (best.alpha < 0.025 ? 0 : best.alpha))
  for (let k = 0; k < 3; k++) data[offset + k] = best.color[k]
}

function recolorDarkPixels(data, width = 0, height = 0, dark = true) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const x = width ? ((i / 4) % width + 0.5) / width : -1
    const y = width && height ? (Math.floor(i / 4 / width) + 0.5) / height : -1
    // 此码原图的两个品牌区域：不能凭色差猜 Logo，灰色图形和微信白色纹样也须保留。
    const centerLogo = x >= 0.365 && x <= 0.635 && y >= 0.365 && y <= 0.635
    const wechatLogo = (x - 0.801) ** 2 + (y - 0.801) ** 2 <= 0.093 ** 2
    if (wechatLogo) {
      // 只处理绿色徽标外沿，内部白色纹样不是背景。
      if ((x - 0.801) ** 2 + (y - 0.801) ** 2 > 0.08 ** 2) removeWhiteMatte(data, i, [[7, 193, 96]])
      continue
    }
    if (centerLogo) {
      // 中央只做去白边，不反色；实体区域保留原始像素。
      removeWhiteMatte(data, i, [[218, 119, 87], [177, 173, 161]])
      continue
    }
    if (Math.max(r, g, b) - Math.min(r, g, b) < 8) {
      // 深色图使用纯白并增强覆盖率，让实心码点不透底；不扩大码点或改变间隙。
      const alpha = 1 - (r + g + b) / (3 * 255)
      const coverage = dark ? Math.min(1, alpha * 1.35) : alpha
      data[i] = data[i + 1] = data[i + 2] = dark ? 255 : 0
      data[i + 3] = Math.round(data[i + 3] * coverage)
    }
  }
}

function drawFooter(ctx, width, y, image, dark) {
  const size = 86
  const center = width / 2
  ctx.save()
  // 延续原有细线字标，码与落款同轴，保持轻、静的收尾。
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = dark ? '#8D8C87' : '#7C7B76'
  setFont(ctx, 10, 500)
  fillText(ctx, 'PBLOSSOM', center, y)
  ctx.fillStyle = dark ? '#2B2B29' : '#E3E1DB'
  ctx.fillRect(24, y + 6, center - 76, 0.5)
  ctx.fillRect(center + 52, y + 6, center - 76, 0.5)
  if (image) {
    ctx.globalCompositeOperation = dark ? 'source-over' : 'multiply'
    ctx.drawImage(image, center - size / 2, y + 28, size, size)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
  return y + HEIGHT
}

module.exports = { HEIGHT, loadCode, prepareCode, recolorDarkPixels, drawFooter }

}
defs["utils/canvas-text.js"] = function (module, exports, require) {
// 分享图上的宋体字：按字形轮廓直接画路径，不依赖 wx.loadFontFace。
// iOS 实测画布用不上注册到 native 的字体，所以把要用的字的轮廓预先导出（scripts/build_miniprogram_font.py），
// 这里解码后用 moveTo / lineTo / quadraticCurveTo 画出来。数据里没有的字退回系统字体。
//
// 用法与画布自带的接口对应：setFont 代替 ctx.font，fillText / measureText 代替同名方法，
// 对齐与基线仍读 ctx.textAlign、ctx.textBaseline。画之前先 await ready()。

// 字形数据随主包一起打包（放进分包后，微信打包时会把只被异步引用的文件当作无用文件去掉，手机上就加载不到）。
// ready() 保留成异步接口，调用方不用关心数据从哪里来
const SOURCES = {
  400: () => require('../assets/fonts/PBlossomGlyphs.js'),
  700: () => require('../assets/fonts/PBlossomGlyphsBold.js'),
}
const fonts = {}
const fontState = new WeakMap()

function ready() {
  try {
    Object.keys(SOURCES).forEach((w) => { if (!fonts[w]) fonts[w] = { data: SOURCES[w](), paths: {} } })
    return Promise.resolve()
  } catch (err) {
    return Promise.reject(err)
  }
}

function glyphFont(weight) {
  return fonts[weight] || null
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_INDEX = {}
for (let i = 0; i < B64.length; i++) B64_INDEX[B64[i]] = i

function decodeBase64(str) {
  const bytes = []
  let buffer = 0
  let bits = 0
  for (let i = 0; i < str.length; i++) {
    const v = B64_INDEX[str[i]]
    if (v === undefined) continue
    buffer = (buffer << 6) | v
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 255)
    }
  }
  return bytes
}

// 解成若干条轮廓，每条是 [x, y, 在曲线上] 的点序列
function decodeContours(b64) {
  const bytes = decodeBase64(b64)
  let pos = 0
  const next = () => {
    let value = 0
    let shift = 0
    let byte
    do {
      byte = bytes[pos++]
      value += (byte & 127) * Math.pow(2, shift)
      shift += 7
    } while (byte & 128)
    return value
  }
  const unzig = (v) => (v % 2 ? -(v + 1) / 2 : v / 2)
  const count = next()
  const sizes = []
  for (let i = 0; i < count; i++) sizes.push(next())
  let x = 0
  let y = 0
  return sizes.map((size) => {
    const points = []
    for (let i = 0; i < size; i++) {
      const vx = next()
      x += unzig(Math.floor(vx / 2))
      y += unzig(next())
      points.push([x, y, vx % 2 === 1])
    }
    return points
  })
}

function glyphPath(font, ch) {
  if (!(ch in font.paths)) {
    const entry = font.data.glyphs[ch]
    // 全角空格字体里没有字形，按一个字宽的空白处理（2026-12-10：带全角空格的整句因此整句落到了系统字体）
    if (!entry && ch === '\u3000') font.paths[ch] = { advance: font.data.upm, contours: [] }
    else font.paths[ch] = entry ? { advance: entry[0], contours: decodeContours(entry[1]) } : null
  }
  return font.paths[ch]
}

// TrueType 轮廓：相邻两个曲线外的控制点之间隐含一个曲线上的点。坐标 y 向上，这里翻成画布的 y 向下
function traceGlyph(ctx, contours, ox, oy, s) {
  contours.forEach((pts) => {
    const n = pts.length
    if (!n) return
    const X = (p) => ox + p[0] * s
    const Y = (p) => oy - p[1] * s
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true]
    let startIndex = pts.findIndex((p) => p[2])
    let start
    if (startIndex < 0) {
      start = mid(pts[0], pts[1 % n])
      startIndex = 1
    } else {
      start = pts[startIndex]
      startIndex += 1
    }
    ctx.moveTo(X(start), Y(start))
    let control = null
    for (let k = 0; k < n; k++) {
      const p = pts[(startIndex + k) % n]
      if (p === start) continue
      if (p[2]) {
        if (control) ctx.quadraticCurveTo(X(control), Y(control), X(p), Y(p))
        else ctx.lineTo(X(p), Y(p))
        control = null
      } else {
        if (control) {
          const m = mid(control, p)
          ctx.quadraticCurveTo(X(control), Y(control), X(m), Y(m))
        }
        control = p
      }
    }
    if (control) ctx.quadraticCurveTo(X(control), Y(control), X(start), Y(start))
    else ctx.lineTo(X(start), Y(start))
    ctx.closePath()
  })
}

// family 不传时用宋体字形；传了（如 'sans-serif'）就是普通的系统字体
function setFont(ctx, size, weight = 400, family) {
  if (family) {
    ctx.font = `${weight >= 600 ? 'bold' : 'normal'} ${size}px ${family}`
    fontState.delete(ctx)
    return
  }
  const w = weight >= 600 ? 700 : 400
  // 数据里没有的字（或字形数据没能加载）退回系统衬线字体
  ctx.font = `${w === 700 ? 'bold' : 'normal'} ${size}px "PBlossomSerif", serif`
  const font = glyphFont(w)
  if (font) fontState.set(ctx, { size, font })
  else fontState.delete(ctx)
}

// 一段字里只要有一个字没有字形（多半是用户自己写的问事、备注、标签），整段都交给系统衬线字体：
// 逐字混用两种字体，同一行里字形、粗细、基线都对不上，看起来像缺字（2026-12-10）
function covered(state, str) {
  for (const ch of str) if (ch !== '\n' && !glyphPath(state.font, ch)) return false
  return true
}

function measureText(ctx, text) {
  const state = fontState.get(ctx)
  const str = String(text)
  if (!state || !covered(state, str)) return ctx.measureText(str).width
  const scale = state.size / state.font.data.upm
  let width = 0
  for (const ch of str) width += glyphPath(state.font, ch).advance * scale
  return width
}

function fillText(ctx, text, x, y) {
  const state = fontState.get(ctx)
  const str = String(text)
  if (!state || !covered(state, str)) { ctx.fillText(str, x, y); return }
  const data = state.font.data
  const s = state.size / data.upm
  const width = measureText(ctx, str)
  const align = ctx.textAlign
  // 居中按墨迹（字宽两边留白不对称，按字宽居中会偏一两个像素）
  const ink = align === 'center' ? inkBox(ctx, str) : null
  const cx0 = align === 'right' || align === 'end' ? x - width : align === 'center' ? (ink ? x - (ink.l + ink.r) / 2 : x - width / 2) : x
  // 文字顶端到基线取一个字高：与此前用字体绘制、已经定稿的版式位置一致
  const ascent = state.size
  const baseline = ctx.textBaseline
  let by = y
  if (baseline === 'top' || baseline === 'hanging') by = y + ascent
  // 居中：让字身框（基线上 ascent、下 descent）的中线落在 y 上，和画布自带的 middle 一致。
  // 以前取 size/2，字比框的中线低了约 0.12 个字高，胶囊、圆圈里的字都偏下（2026-12-10）
  else if (baseline === 'middle') by = y + ((data.ascent - data.descent) / 2) * s
  else if (baseline === 'bottom' || baseline === 'ideographic') by = y - (state.size - ascent)

  let cx = cx0
  ctx.beginPath()
  for (const ch of str) {
    const g = glyphPath(state.font, ch)
    traceGlyph(ctx, g.contours, cx, by, s)
    cx += g.advance * s
  }
  ctx.fill()
}


// 一段字的墨迹外框（按字形轮廓算，二次曲线取真实极值），相对画字的起点：左对齐的 x、textBaseline 为 top 的 y。
// 排版用它来居中——字宽两边带留白，宋体字的墨迹又整体偏下，按字宽、字号估的中心常差一两个像素（Xik 2026-12-11）。
// 有字不在字形数据里（走系统字体）时返回 null，调用方退回原来的估算
function glyphInk(g) {
  if (g.ink !== undefined) return g.ink
  let box = null
  const grow = (x, y) => {
    if (!box) box = [x, y, x, y]
    else { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y }
  }
  g.contours.forEach((pts) => {
    const n = pts.length
    if (!n) return
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true]
    // 与 traceGlyph 同样展开成首尾相接的二次曲线段
    const on = []
    for (let k = 0; k < n; k++) {
      const p = pts[k], q = pts[(k + 1) % n]
      on.push(p)
      if (!p[2] && !q[2]) on.push(mid(p, q))
    }
    let s0 = on.findIndex((p) => p[2])
    if (s0 < 0) return
    const m = on.length
    let prev = on[s0], control = null
    grow(prev[0], prev[1])
    for (let k = 1; k <= m; k++) {
      const p = on[(s0 + k) % m]
      if (!p[2]) { control = p; continue }
      if (control) {
        for (const a of [0, 1]) {
          const d = prev[a] - 2 * control[a] + p[a]
          if (Math.abs(d) > 1e-9) {
            const t = (prev[a] - control[a]) / d
            if (t > 0 && t < 1) {
              const x = (1 - t) * (1 - t) * prev[0] + 2 * (1 - t) * t * control[0] + t * t * p[0]
              const y = (1 - t) * (1 - t) * prev[1] + 2 * (1 - t) * t * control[1] + t * t * p[1]
              grow(x, y)
            }
          }
        }
      }
      grow(p[0], p[1])
      prev = p
      control = null
    }
  })
  g.ink = box
  return box
}

function inkBox(ctx, text) {
  const state = fontState.get(ctx)
  const str = String(text)
  if (!state || !str || !covered(state, str)) return null
  const s = state.size / state.font.data.upm
  let x = 0, out = null
  for (const ch of str) {
    const g = glyphPath(state.font, ch)
    const b = glyphInk(g)
    if (b) {
      // 字形坐标 y 向上，画布 y 向下；textBaseline 为 top 时基线在 y + 字号
      const l = x + b[0] * s, r = x + b[2] * s, t = state.size - b[3] * s, bt = state.size - b[1] * s
      out = out ? { l: Math.min(out.l, l), r: Math.max(out.r, r), t: Math.min(out.t, t), b: Math.max(out.b, bt) } : { l, r, t, b: bt }
    }
    x += g.advance * s
  }
  return out
}

// 这段字在某个字重下是否每个字都有字形（字形数据没加载时算没有）
function coversText(weight, text) {
  const font = glyphFont(weight >= 600 ? 700 : 400)
  return !!font && covered({ font }, String(text))
}

module.exports = { ready, setFont, measureText, fillText, coversText, inkBox }

}
defs["assets/fonts/PBlossomGlyphs.js"] = function (module, exports, require) {
module.exports = {"upm":1000,"ascent":880,"descent":120,"glyphs":{" ":[257,"AA=="],"!":[309,"AgwP6QQZZgCCAUYBMgAwhAFCaQBoAIwBQQEvADGKAUVn8AtkAHA5ATkATTqFAi/VATOFA2cAL4YDLtYBNoYCAU4AOmw6"],"\"":[376,"AhERiQPKDFQAYDUBOQAjFm8ecQs3O90BawA73gEGOCJyFnABJAA6ZDalBgBUAGQ1ATkAIxZvHnELNzvdAWsAO94BCjgichJwASQAOmA2"],"#":[574,"BAQEBASdAwCpA4QLkQEAqwODC8MDngSpDwABgQGnDwC5EOIDpw8AAYYBqQ8AgweDCLUDhAuNAQCrA4ML"],"$":[550,"AzoEBLUIG+4CALYDoAErjgEYIlQeOQBIAGgnETNdywHPAWCUATmcAi3BAQCUAgDMApgBAX4ASGJq7gFc1wEsnwEgxgJEzgLCAQGSAQBy2AGkAYADWvUBALwCALQDnQExjQEKI1YhOwA+AHIsGzxbygHhAWGSATr2ASaTAQCCAgDKAokBAX8AaYQCiQGRAjV1FagCO8ACgwGAAZUBAVcAde4BqQGSA1uTAt8BAcQHjQEAAcMHgwHEBwGcB4kBAAGbBw=="],"%":[923,"BRAQEBAEhQbIBJYBAI4CWqoBxAEBngEAoAGsAcYBkAJamQEAmAEAkAJZpAHFAQGfAQCdAaIBwwGOAlmXATJYAJgBRGCsAQGaAQCcAV6sAZYBRFcAUgCaAUNaqwEBmwEAmQFcqwGcAUO9EY0FmgEAigJapgHIAQGeAQCeAagBxgGMAlqdAQCcAQCMAlmkAcUBAZ0BAJ0BogHHAYoCWZsBNFgAmAFEYKwBAZwBAJoBXqwBlgFEVwBSAJoBQ16rAQGZAQCbAWCrAZwBQ6cPV2cm8Q/CC2kl"],"&":[778,"BBkLBjOpCBuSAgCSA2rSAbQBAWoAkgHwAuYBjQNaAQotLYoCUe4BwQEBZwBZrAGZAbwCXdUBAPQBAPgCWJkBWG0hJwBeQY4CceICQb0GpgJjHhUAhAFapAG0AWzQASWGAbkBADaNAYIB1QHGAbcB8QHYA6cDGAE44QYAATf7AhdJ3QaaAQDaASRbLuoBgAGOA+ABwwFuckaqAWaeAWBzQJIBVoIBmgEBUgCSAZADogGpAgC4AgDIApsBAXUAe/ICswHLAlMBCSsy5AFSkAKgAQFuAGLWAXCzAQCuAQD6AXUBXwA7UG+BAU1cNaQBXbgBaYEBRYQBR/QBgwGIAokBrAKdAbkBX8MBJuUDGQM1VgeOAQs="],"'":[196,"ARGJA8oMVABgNQE5ACMWbx5xCzc73QFrADveAQY4InIWcAEkADpkNg=="],"(":[364,"ARCJBd4EALsBgAG9AqwCuQKJArUBTyHCA+gBtgP2AwGuAgCsArgD9APFA+oBUSGGArcBrgK5Anq7Ag=="],")":[364,"ARCpBt4EALoBfrwCqgK8AoMCtgFNIsgD6QG4A/MDAasCAK0CtgP1A8cD5wFLIowCtgGoAroCfL4C"],"*":[478,"BQ8PDw8PoQeWCS+SARZSIngBIAAkTChBAEAATCcBIwAfJncXUTORASMNowIYogEM6gEUQww6CDYyER4YIGQURQk8CdwBN40BJY0CQw0Tf4UBRkVyaycbJhtuCy8UMhIOOCkcKBywAVZ1ONEBaC0A1QFneDWkAVkpGSgbCjczETITagorHh4abm5LSIMBhgENEokCSJQBJNgBNkEKQApoFRUdEB02MUMJNgnuARGjAQ2jAhU="],"+":[580,"AgQErQi8AQGcCLkBAAGbCJUH6gPbDwABVN0PAA=="],",":[327,"ARWxAt8CKzbYATbYAXohbjFDwwE6ThhOPAEiAC58RGkAQABoETEXFB0QMwElAI8BvgLHAQ=="],"-":[345,"AQStAeIDAWiNCAABZw=="],".":[327,"AQyNBRtqAIYBSAEwADaIAUZtAGgAjAFFATUAL4oBRw=="],"/":[353,"AQQh2wKRCeQOtQEAiwnjDg=="],"0":[557,"AhAU2Qgb6gEApgOYAYYC0AIBjgIAjgKIAswCqAOaAe0BAPABAKgDmQGEAssCAY0CAI0CggLPAqYDlwHvATxwANQBRqwBoAFkjgIBxgEAxgFiigKqAZ4B0gFGbwBuAM4BRaoBnQFeiQIBxQEAxQFgjQKsAZ8B0AFF"],"1":[471,"AgYNrQIAATjFBB6lAgCZBB8BNdsGAAzmAQHmAQH+BsMEMQE+4QZuPRUPuwIBpQUAbwjpAQVx"],"2":[559,"ASr9AQABaswBePwC4gGVAVbUAYABiALAAXymAQFWAJYBqgKkAY8CAGoA2gEdfyWlATxrwwEaOV4tQwA6AFIiExwgZvwBiAHwAkbNAQCUAwCYA8kBAbEBAFuuAa0B7gLZAbMCnQE+H8YBbYICiwGDAUklPgEduQwAAYsB"],"3":[557,"ATyBCBvSAgCyA44BP4wBGB5YIDkASABYLR03dbsBnwFAaBnMAR+FAQDMAgDsAr4BAaABAKYB7gK2AecCALMBAAFEoQEAoAIA/AKqAQGgAQCMAZoCnAGDAgBuANYBF3cfrQE6a7EBGjNaJUsAMgBOGBMaJGTsAXrUAjjBAQCAAwCoA8EBAZ0BAF22AaEB5gJrkwIPARa4AgeMA2XIAa8BAXEAefIBtQGqA2M="],"4":[555,"ARHJCiMBzAMBGgGOBysAkQEgxwTJA98E1wMdQAEZtQ4AAXPLDwABXpUK6AfdAQAB6Qs="],"5":[559,"ASnZBxvCAgCqA5IBN4oBFBxYHj0ASABYKxk1cbcBhwE4aBnEAR2JAQDYAgD0AtABAcABALoB7gKwAbcCAIIBAOYBFWcXYxRdsAWZCwABiwHXCgBNXFPxBHcUnAEosAIirQEArAMAgATdAQHVAQCNAfoB0QHGA3M="],"6":[559,"ASeFCRueAgCiA5AB3gGGAgGwAQCuAewBvALEA/4B+ASkAY0DGBErygMv5gT5AbYC5wIB1QEA+wG8Ap0ClQIAnAEA9AFckAGyAQGAAQCyAaICvgH7AQCqAQCuAkmbAVdLGB0AuALcAd0DAPQBANgCa7QBxQEBhQEAhQHiAdUBigN3"],"7":[549,"AQrpBAAbDtEJzgonVwEgkwwAAYwBwQ0AAVuTCNMK"],"8":[559,"ATrJCBuiAwC+A8ABAZwBAIoB9ALCAekCTAEKYRuaAk/6AasBAXcAjQG8AqMBlQIAmAIAuAKYAQF8AEqGAYQBugJ6kwI83gJKsgLeAQGGAQBu2AGiAfACWOUBAPQBANQCV7QBkwEBYQBrpgLJAfMCTwEHSxr4AU7cAbABAXoAbP4BngHzAQCCAQDmAT2SAXEBTQBFcIEBkAJz/QE1nANZ6ALTAQGPAQBz4gGrAZoDWw=="],"9":[562,"ASilAx8bNLgDUMAE/gGUAtQCAdIBALABkgHmAYoCcqMBAJYBAPoBV5oBqQEBfQCzAeQCwwGRAgCsAQCcAkx5TlEJHwBiZfoCd4MCAPIBAPoCatoBxAEBiAEAkAHwAc4BlANw/QEAmAIAnAONAeQBhQIBtwEA2QHuAvMCygWPAg=="],":":[327,"AgwMjQUbagCGAUgBMAA2iAFGbQBoAIwBRQE1AC+KAUdnlgZqAIYBSgEwADSIAUhtAGgAjAFHATMAL4oBSQ=="],";":[327,"AhUMsQLfAis22AE22AF6IW4xQ8MBOk4YTjwBIgAufERpAEAAaBExFxQdEDMBJQCPAb4CxwFNoghqAIYBSgEwADSIAUhtAGgAjAFHATMAL4oBSQ=="],"<":[580,"AQj1AbIFAUDBDe4DVUeHDdkDASSJDdcDU0k="],"=":[580,"AgQE+RDKA9sPAAFW3Q8AAeAC2w8AAVbdDwA="],">":[580,"AQidEPAFAT+/De8DU0qNDdgDASOLDdgDVUo="],"?":[432,"AgwkgQUZYgCGAUYBMgAwiAFCZQBsAIgBQQEvADGGAUXtBawIAHHCAYsBzwEvowElkgEjWjEFMQmLAWsAJ1IWNiJCARoANJQBTrEBKMUBKLQBMIgBXgFKAFrWAYgB6wFCvQN/6wU2igEKZjgBJAAsXCxRCqwBEeACR6gCb7ABmQE="],"@":[913,"Ah815QtuygEAjgKMAQGUAQBwpAHiAZgCuAHkAnDBAQB8ALwBO01FSz02Pp4BNGcAjgEA9gFbxgGXAW65AQFbAG2wAXONAQBsAPABRLUBaiUXBwCSAXnSAnu5BgDOAQDWAWwJZA8S5QHUBOkBWjkT7wH1BCZnbFudAQCoAQDYAoAB6AH8AQG0AQDEAcICngK+BJwB7wIA7gIA8gSTAdIDgQL+AdECAb0BAOMB9AK/AvgEpwGBAwDwAQCEAy6tASwxK8IBMboDOe8BALYDALIFsAGOA9YCAfYBANIBoALuAoQElgLABZ4BoQMApAMA8ASzAdgCvwIB1QEAlQGqAeUBogKbAcoCTQ=="],"A":[718,"BAYJBAYtAAE8jQMWSQCxAxUBO9sEANEHvAvdAQDhB7sL5wIA7wbGClEADxvPBqkKiQLyAxFAwQkAET/TAvEDAT6VBBR1AIkEEwE9"],"B":[670,"BAUQJwXVAQABPKkEGC0AAVO7AQAIqgEA0gIBrAEBagCmAQDSAgemAfUCAAalAQLPAgGzAQEjANMBBOMCCakBtwEAAUKZBAD4AgCoA6oBAZ4BAKQBogOoAccDAMsDAAFApQMAhAMAiAOoAQGYAQCEAcYClAGDAwDjAwABQskEAMwCAKQDVcwBmwEBZwBTsgGXAYoDZ8cCDxkS8AIFyANl1AGjAQFpAEt6jwGKAmuqA0G3AgCHCfQKATzVBAABUSsA"],"C":[691,"ASiZDR/CAgCSBGiKA8QB0gGYAgGwAQCwAdwBmgKQA8oBlARquQIA+AEAhAM1xQE5Cb8CswEAhwHcAs0BIwFDpgE+ugI2vwEAxgIA/gOfAaYCswIB3wEA2wGkArcC+AOdAcUCAMABAOACNqkBPgFBvwEbhQHUArkBAAe9AsoBPZ4DMQ=="],"D":[770,"BAUQFAXVAQABPKkEGC0AAVO7AQAIpgEA3AIByAEBOACyAQDWAgemAfUCAAKlAQLVAgGxAQE3AMcBBNkCBacBtwEAAUL9AwC8BADQBOQCAbACAMYCwgTSApsEAKcEAAFC2QQAxAMAhAWpAdwCxQIB5wEA3wHqAscCmgWvAdMDAPMI9AoBPNUEAAFRKwA="],"E":[652,"BwUQBwQGBQfVAQABPKkEGC0AAVO7AQAIpgEA0AIBrAEBbACqAQDSAgemAfUCAAKlAQLXAgG5AQEtAMcBBNkCBacBtwEAAUbZCwCvATOFAdwCrQEAF+0CvwzABQFGxQcAAUUbyQE33gEBKjnYAY0BAAHfA4cN/gYBPNUEAAFRKwCVC5UCgwHaArEBN5MLAAFG+QsAHecC"],"F":[629,"BgYQBAYFB9UBAAE8qQQYbQC9BBcBO7cGAAimAQDQAgGsAQFsAKoBANICB6YB9QIAAqUBAtcCAbkBAS0AxwEE2QIFpwG3AcAFAUbRBwABRR/TATfcAQE2OdgBkQEAAekDkw2IBwE81QQAAVErAKELlQKHAdwCtQE5nwsAAUaFDAAZ5wI="],"G":[741,"AisGmQ0ftgMAkgW+AeoC2AIB5AEA5AH0AtQCoAXAAbUDAIwCAJgDO7kBNw2/ArcBAIcB2gLRASUBS64BRsYCPtcBAMoCAP4DoQGmArUCAdsBANEBnAK1AvgDpwHNAgDEAQDIAiypAS6HATcBggEAfgb0AQd+8QIAAnMG7QEBkQEBY+YBQ7IDPZsBngUBPOEIAAE7swMXewA="],"H":[853,"BwYQBAYQBgbVAQABPKUEGFEArQQXATuHBgAIpgEA0AIBrAEBbACqAQDSAgemAfUCAAKlAQLRAgGpAQEtANcBBN8CBacBtwHSBQFEjQ4AAUPTBNEFATytBBhVAKEEFwE7iwYACKYBBOICAdgBAS4AqgEC0gIHpgH1AgACpQEC0QIBqQEBawCpAQTPAgWnAZMU9AoBPKEJAAE7qwQVTwDpCRYBPKEJAAE7nwQVUwA="],"I":[405,"AwYQBtUBAAE8qQQYVQCtBBcBO48GAAimAQTQAgGsAQFsAKoBAtICB6YB+QIABqUBAtECAakBAWsAqQEEzwIJpwGPBvQKATypCQABO6sEFVMA"],"J":[403,"AiEGlQKbAoYBALoBKgsyECp4JFUAVAB4GVUlZTMBC0cAAQ58SGj4AQHWAQBmANIBAoACAtgCB+4B7QIABqMBAs8CAasBAacDAJUBLr0BanlLMXJHjgI7xwGQDQE82QkAATuvBBVfAA=="],"K":[732,"BxAGBgYGBgTtBAAIpgEA0AIBrAEBbACqAQDSAgemAekCAAKlAQLRAgGpAQHTAQBrBKUCBacB/wUAATypBBhVAJ0EFwE7lwn0CgE8oQkAATujBBVTALkI3QoBPIUEGE0A7QMXATvTCPQKATzhBwABO58DFVMD6wvPBwtuKQBJLNELjAe5AQCTAq8L/waiBuEBhAGhCKUH"],"L":[625,"BAUQBwbVAQABPKkEGC0AAVO7AQAIpgEAzgIBnAEBfgCqAQDSAgemAfUCAAKlAQLXAgG9AQFzAI8BBMcCBacBtwEAAUb1CgCjATGNAfICrQEAG4UDvxD0CgE8tQkAATuvBBVbAA=="],"M":[976,"BwYFBQ4GDQWlAQABPL0DGE0AyQMXATvHB/QKATylBAABUSMAd90KBbALfQAdqQUBhQaVCADvCPAKEwABQMkCAIkI+QlXABkY6QfiCZkBAAE/LwArNasIuQrlBAABPKUEGFEAsQQXATuPBgAIqAEAygIBmAERpgbZAgACpQEC0QIBqQEBawCrAQTPAgWlAbcB3goBUtEEAAE7pwQV"],"N":[796,"BAYFBg21AQABPKkDGFUAhQQXATuDBQABgguNAQAVgwYB/QSFCvQKATz9BwABO6MDFU8AO+kKgw6oCgcEX0iHAwwBPMEFAJ0N4QlHCwfUBAGaBZUBAAG7Cw=="],"O":[766,"AhQU/QsfhgIA2gNk5gLGAc4BmAIBtAEAtAHQAZoC6ALGAdwDaIkCAIwCANQDZewCwwHQAZsCAbUBALEBzgGZAuoCwwHSA2WLAkTkAQDcAm7oAb4BePoBAYwBAI4BdvoB5gHAAdoCbOMBAOIBANYCa+4BvwF2+QEBjQEAiwF4+QHwAb0B2AJt"],"P":[641,"BAYQFAXVAQABPKkEGG0AvQQXATu3BgAIpgEA0AIBrAEBbACqAQDSAgemAfUCAAKlAQLRAgGpAQGLAQCVAQTDAgWnAbcB1AQBQpkDALACAPgCXrABqAEBbACwAeoCtgGHAwD7AwABQpkEAKQEAIwE4wEBwwEAefIBxQGOBHOjAwDzB6AGATzVBAABUSsA"],"Q":[766,"AxAUFOkQuQOWAgDiAnimAcQBAW4BGtECABatAbwCyQGZAgBkALABEmEQIS1qIYoCHe8FmgOGAgDaA2TmAsYBzgGYAgG0AQC0AdABmgLoAsYB3ANoiQIAjAIA1ANl7ALDAdABmwIBtQEAsQHOAZkC6gLDAdIDZYsCROQBANwCbugBvgF4+gEBjAEAjgF2+gHmAcAB2gJs4wEA4gEA1gJr7gG/AXb5AQGNAQCLAXj5AfABvQHYAm0="],"R":[716,"BAYQKAXVAQABPKkEGFkAqQQXATuPBgAIpgEA0AIBrAEBbACqAQDSAgemAfUCAAalAQLbAgHRAQEpALUBBNMCCacBvQsTygEAugE+H0jHAdYCKlJ2ZM4BLLMBANcDAAFAwQQA4AEAwAJYqAGYAQFcAJIB2gKmAe8CAL8EAAFC8QQA5AMAjATBAQG1AQBhygGlAZIDa68CCQEU2AEH/AE7jAFzNVf9AZkDpwEqkQQRATtCB6IBC7MSiAsBPNUEAAFRKwA="],"S":[567,"ATShCB/2AQC+A0SPATAVqgKlAQCBAccCtwEsE0DAAUe0AjHRAQDEAgCQA5IBAZABAEpqavoBWNcBLqsBIuICTO4CyAEBmgEAgAH4AagBqANWgQIA6AEA2AI5lQEzD5kCqwEAd7wCuQEtDT+aAT6CAjKrAQCWAgDqAoUBAYEBAHGMAocB6QExuQElsAI93AJ9kAGVAQFlAHv6AbcBygNh"],"T":[660,"AwYQCqkFAAE8zQQYYQDVBBcBO7sGAAimAQTQAgGsAQFsAKoBAtICB6YB9QIAAqUBAtECAakBAWsAqQEEzwIFpwGHC7QIIfwC3RIAJfsCqwEAjwH8AqUBRfMQAKkBRo8B+wI="],"U":[797,"AxoGBsUMH7ICANIDdoICgAIB0gEB5gEAqgEA0gIHpgHxAgACpQECzwIBqwEBxwEAtwG4Ad8B1AJh7QEAmAMAjAP6AQGcAgfOBqEBAAf1BgKxAoYEpwL/DpQLATyZCQABO6sEFVMA+QkWATyNCAABO7cDF08A"],"V":[714,"AwkGBr0KC4MIvAv5AgDxBqEKSwARHsEGhAqxAQDbB7sL4wuACwE8lQkAATuvBBVTAJEKFgE81QcAATmvAxdDAA=="],"W":[1053,"BBMGBgahCQu3BrwL7QIAtQWHCkcAER7tBeoJsQEAgQaNCkMADSCVBe4JrQEAowa7C7sBAIMG/glJABMd4wXfCa8KgAsBPOkIAAE7hwQVXwDJCBYBPN0IAAE7+wMVewCtCBYBPNEHAAE7vwMVTwA="],"X":[701,"BwYGBgYEBgY9AAE8tQMYTQDRAxcBO78FANkH/AVpKxcAIyHHBq0FoQgAATypBBhpAPkDFwE73wnwBWMqFQAlHvkF+AS1AQCnAq8Lww2wC4UDAMENrwu7EvQKATyBCQABO5sEFW8AwQgWATzJBwABO7MDFUsA"],"Y":[687,"BQYMCQYG4QUAATzNBBhpANUEFwE7vwYABEwEgAEEiAEAsgEBgAHdAgAAfwCxAQSFAQSBAQVLpwKCBKsHrgeJAwCtBssGYwAVGo0GsgatAQCjB60H0wryBgE86QgAATuTBBVnAOkIFgE8vQcAATuPAxVPAA=="],"Z":[605,"ARZxAAFC+Q3OCh8/ARrvBQDrBQB5LosB4wKvAQAl/ALtDwABQfMNzwolSAEfrQYAoQYAdyudAegCrQEAJ4ED"],"[":[343,"AxAFBbED2QIMqAEE3AIBrgEBigQArAEC2AILrgGpAgAKqQEC2QIBrQEBiQQAqwEE2QINqwGXAQABVk0AsQQVAT/7BJYOAVj9BAABP68EFw=="],"\\":[353,"AQThCtsCswEAiwnkDrUBAA=="],"]":[343,"AxAFBbEHlAwGqQEC2QIBrQEBiQQAqwEE2QIJqwGnAgAIqAEE3AIBrgEBigQArAEC2AIHrgGVAQABV0sAqwQYAUD5BJcOAVX3BAABQK0EFg=="],"^":[580,"AQj1Au4DxQW+BKEBAN0FvQSLAS3fBb4EfQDLBb0E"],"_":[563,"AQQTiwEBYvkRAAFh"],"`":[435,"ARDhCOAJRxt6OvIBdIMBNlomTjgBGgAgVCQ1ADgAZCdBMWBNyAGTAQ=="],"a":[557,"Ah4k9QUb5gEAvgKGAQF8AE6MAXq8AmCJAiaoARrwAjChARIBMZ4BE8YCLYsBGfoBLdIBfwFTAFvQAV+lAQBYALQBJOABWpkBSiFdWwB+Q9YBV+YBLZkHArIBAK4Bdg9sAQgB/gMAcF54xgEwnwEAbgDqAR+DASOtATQ/mwEKNWYrSwCOAQAbRjh8sAOMAdECAOACANACpQEBuwEB6wMAXVhDUQA0AFAYMRpBHT41sgEt"],"b":[638,"AhIgqQEAATjRAg4EOACMAQSIAQE2AYgI3wIIATbxBDxBEQu1AgGXAwUTAbMFAQEvswGxBQe2AQDyAlyTAW4rADEwnAFTnAJHoQEAqAEAnAJasAHIAQGoAQDiAdoC2gGLAgBiAMYBG9YBS4MBSSc6MQCkAXCUA2bJAQD4AQD4AoEB2AHxAQGjAQChAdoB+QGKA40B"],"c":[538,"ASSlCRuiAgC+A37+AfABAaYBALIBqAL6AdwDggGVAgC0AQCwAkHYAXUpTSJHgwEAUgBiLhM0X7AByQFPeizWASBvAMoBAMYCc7oB0wEBkQEA1wGoA+0B0QIAtAEAuAJGhQFKQRmGAWX2AnE="],"d":[629,"AiAOrQgb+gEAigOGAeIB8AEBngEArAH4AfoBqAOIAYUCALABAMgCVZUBYykAMzOOAUyCAkSTAQC2AQCuAluuAcsBAaMBAJcBpAHDAaQCXbkBAKQBAIgCSJEBUjE1IwCGAWPiAl3BAwoPxAEBBAGoBQkSAeAE5wIIATb5BDw9EQutAgHFCfECCwE3"],"e":[547,"ASa9CRumAgDOA3iCAvIBAbQBAKgBlAL2AcADhgGJAgCEAgD0Am3AAbsBAXUARxcv3wwAAT6NCQBoAEg4ATwAggGOAqQB8wEArgEAngJtpgHNAQGPAQChAcQBzwHYAmHhAQDUAQC8Akp5SD0bfmWOA3E="],"f":[388,"AwYoBJEBAAE40QMUoQEA7QMTATf3BQAIcAToAQFwAfYD+wIAATz1Axh3HwEMFL4BrAHqAZ0BSoABOpgCNpUBAJABAOQBMyEzAiNmLVcATgCKASpTLGs4ARKlAQABD24FygFBOzE+MU57ErEBCYMBAY8EAG8I5wEFb68BvgcBSo0GAAFJ"],"g":[567,"BC8RDAbhB4cEpgIA6gJEpgF4AUwAXIwCiAGFAjIZD5oBO44BYwFJAGuwAm+hAgCcAwCsA5IBAWwARLoBYv8BAOsDAFoAjgEGPwgBBLICKAGKAQBAnAF0tQFEARJdE2Y3YksBMQAzkAE/pQEAzQQA8AEAvAI9mAF1AVUAW4ICqwH6A2m/AuQG7gEA3gJaugGeAQFsAKIBqAPEAekCALgBAKgCM2ExDQPAAVsBnwEAa74BnQHeAlnvATzcAQCEAqQBAYYBAIgBggKgAdcBANYBAIICoQEBhwEAhQH8AaEBqQWOBAEiGQCtBFZFFQFr"],"h":[662,"BAYSBhmpAQABOLUDFIEBAKEDEwE3hwUABDAEpgEEsAEBQgGICN8CCAE28QQ8QRELtQIByQMFFwHXAgBBBK8BBKUBBS+tBQABOK0DFIUBAKUDEwE3jwUABDAEpAEEsAEBRAHqAQCSAcIBdq8BAIYBAPICVdcBeU9EXQDQAYQBrAN02QEAiAIAqAKtAQHNAQHhAQBDBK8BCKMBBS8="],"i":[332,"AwYTDK0BAAE4uQMUfQCtAxMBN5MFAAQwCKYBBLABAUIBegBkBqYBB0rfAggBNJEFTjEPB5cCAa8CAEEErwEEpQEFL88BngpeAIIBPgEyADCEAUBhAGAAjAE/AS8AMYoBPQ=="],"j":[311,"AiQMIZ0EogEApgE2DyYoUrUBAEgAgAEbQSOJATsBDW8AARQ4EHAuISQ4NCymAQjiAQGIAQGAAwBkAqgBB0rfAggBNIUFTj0PD5cCAaUEALcBIu8Bcp0BeztuOfoBM8kDvA5aAI4BPgEyADCQAUBdAFwAjAE/AS8AMYoBPQ=="],"k":[608,"BQYSBgYGoQEAATi5AxSBAQC9AxMBN58FAAQoBHIEgAEAegE0AYgI3wIIATb5BDw9EQu1AgGzBgAzAH8EfwRxBSerAd4CAVYNAM0EqgLVBKoCxQEA9wGHCLsF1gTpAXDxBYEFtQILATe7CM4HATrZBwABOdMDE0sF"],"l":[335,"AgYQjQEAATjVAxR9ANUDEwE3uwUABEAEnAEEpgEBRgGICN8CCAE2+QQ8PRELtQIBuQYARQSlAQSbAQU/"],"m":[974,"BgYUBhkGGakBAAE4sQMUhQEAnQMTATeHBQAEMASmAQSwAQFCAX4AZAKeAQdK3wIMATLpBFA1DxnjAQEFAd0CAEEErwEEpQEFL/0EAAE4rQMUhQEAnQMTATeHBQAEMASkAQSwAQFEAeYBAJIBugF4mwEAlgEA2gJdywFzJ0YxAMABepQDgAHZAQCIAgCcAq0BAcsBAeMBAEMErwEIowEFL/0EAAE4qQMUhQEAoQMTATeLBQAIMASkAQSwAQFEAeYBAJYBwgF0pwEAkgEA1gJVxwFxJ0otAMABepADctkBAJQCAKQCrQEByQEB5QEAQwSvAQSjAQUv"],"n":[660,"BAYUBhmpAQABOLEDFIUBAJ0DEwE3hwUABDAEpgEEsAEBQgF8AGYCngEHSt8CDAEy6QRQNQ8Z6QEBAwHZAgBBBK8BBKUBBS+pBQABOK0DFIkBAKEDEwE3iwUABDAEpAEEsAEBRAHqAQCSAcIBdq8BAIIBAPYCV9cBeSdELQDcAYQBqAN22QEAhAIAqAKtAQHLAQHjAQBDBK8BBKMBBS8="],"o":[596,"AhAMpQkbhgIAxgN4kgL0AQG0AQC0AaAC8gHIA3z9AQCEAgDIA3mgAvMBAbMBALMBmgLzAcIDd4sCPKwCANgC+AEB6gEA6gHWAvoBqwIApgIA1gL5AQHpAQDpAdgC9wE="],"p":[637,"AwYWH6EBhwQBNsEDFpkBANkDFQE12wUABEYEoAEEpgEBRgH0BABoAqIBB0rfAgwBMuUEUDUPGacBCQsBvwUDEQG/AQBDBKUBBKEBBUXlBOwDrgEA5gJOkwFoMwA1OJgBUZQCPakBAKwBAJwCWqwBygEBpAEA5AHOAtoBkwIAlgEApgJFswFlKzYxAJgBcowDYs0BAPgBAPQCgQHYAfEBAaMBAKsB4gH5AY4DgwE="],"q":[607,"AwYgD7EKhwQBNtkDFp0BALUDFQE1swrsA/4BAP4ChAHiAe4BAaABAK4B+AH4AagDigGJAgCsAQDYAleNAWMhADMxigFMigJElwEAtgEAqgJfqgHLAQGjAQCXAaQBwQGkAlu5AQCkAQCMAkiNAVItMxsAkgFn6gJbwQPrAwhyBOYBAXIB2gEHFAHABQEEkQKmAUkLD6cCAaMGAHEI5QEJcQ=="],"r":[462,"AwYUFKkBAAE4tQMWqQEAxQMVATfXBQAEMASmAQSwAQFCAXwAZgKeAQdK3wIMATLpBFA1DxmZAgEBAasCAEEErwEEpQEFLwv8BFtqSQBAYtgBkAGMAk6NAQB0ALABLR0rAjNiPWcARgB6JkMmWyy5AQPSARuiAp8B"],"s":[474,"ATH1Bhu+AQC2AiajASgB7gGxAQBh+wGTAQQBSHQj9AEnsQEAiAIAkAJqAVYASLYBXvMBJs8BJvIBLJoCigEBcAB+hAOsAekCALQBAJwCKZkBLRPVAZsBAF/oAX0LAT92KtoBJn8A4gEA5gFjAU8AR8ABWdkBI80BI7ACNYACjwEBaQBTugGNAeYCTw=="],"t":[368,"AgQa7QS+BwFK5QUAAUmfA9kH+gEA7gGCAQGGAQAwBEwBNgGgBI8DAAE85QMUTxt1zgLhAQAP1wIBFQHnBQBbjAFThQEAXACEARpRGD0hUjHmATM="],"u":[653,"AhYMlQgbmgIAtgKwAQXgAQ3UBFkhowMcATT1BCApFw+DAgGHAwCfAcwBf8kBALgBANgCbJEBXl1NZwCaAWeOA4EBlQQIC/gBAQIFyAXDAhIBNO0EIi0XD4MCAbMFrQIPATU="],"v":[548,"AwkGBvUHCb8GkgjxAgClBYkHQwAVGu0E8AadAQCLBpEIswnYBwE64QcAATmzAxOjAQCFCBQBOpUGAAE5wwITQwA="],"w":[838,"BBMGBgaZBwnXBZII3QIAxQSFB0cAFR7lBOgGmQEA+QSFB0cAERqVBOwGpQEAuwWRCIsBAPsEmAdlABcd+wT5Br8I2AcBOsUHAAE52wMTYwCxBxQBOoEHAAE5kwMTUwCtBhQBOp0GAAE5twITNwA="],"x":[564,"BwYGBgYGBgYtAAE43QIUUQDlAhMBN9sEANkGuARVJwcA9wKHAusChwKxBgABOOUDFFUAoQMTATeLCOQDSyoJAOEC/gHpAvwBuQEA3wKHCIMF2AP/BbAE8QIA+QTFA50GwQSvD84HATq1BwABOZcDE4sBAKUHFAE6/QUAATnHAhNLAA=="],"y":[553,"BBkFBgbBAp0EggEA1gE6CzIMKIgBKlUAUACQASlBH3U3fx9LIsQBHLACvgF1kgFxkgEVGukC7APNAuQDoQEAywbjCHadAf4BxwGeAlvdBLYDjwfwCO0CAKUFkQcZGfcJ9AYBOOEHAAE3qwMTpwEAjQgUATilBgABN8MCETcA"],"z":[498,"ARapAQABOLUKuAcBNx8ShwQAzwQAeSaLAZkCmwEGIawCuQwAATenCrcHGU4FJ50EAOUEAGMhkQGuAqEBACfJAg=="],"{":[374,"ATatAb4EATzIAQ7oATZkVgE2ACw+ZFJwPnoBQACGAeQCigHpAgChAQABP48BBYICCcoBXQFjAE9IlQFIgQEBNwBHanWWAkfzAQUBDvQBA5gCSWx1AUcAN0aDAUaVAQFPAGPMAVuFAguRAQMBP58BAOYCAOICiAEBhgEAQkB4VHJAZAEqADhiVuYBOA=="],"|":[316,"AQSVBJ8EAf4QxQEAAf0Q"],"}":[374,"ATatCvoEATvGAQnmATdiVQE3AClAY1RxQHcBQQCFAeIChwHjAgCjAQABQJEBBIgCDMgBXAFkAFBGlgFGhAEBOABIcHaYAkr1AQQBDfIBBpYCSG52AUgAOEiCAUiWAQFQAGTGAV6HAgqPAQYBQKUBAOQCAOQCiQEBhQEAPz55Um8+YwErADVkVegBNQ=="],"~":[580,"ARvRCYwGZC+0AS1tAIABAKwBXBlwmQELCoUBhgKNAd8BAIoBAN4BOns6ajSqASpjAIYBAK4BWxdxmwEMCF6AAXrcAUCVAQCMAQDkAT8="],"°":[342,"AgwQsQX4B6ABANgBcgFaAF7WAXKfAQCiAQDaAXEBXQBZ3AFxpQE/igEA8gFCjgF6AVAAUpABePQBRI0BAIwBAPABQ5QBdwFRAE+SAXnuAUE="],"·":[327,"AQyNBdgEagCGAUgBMgA0iAFGbQBoAIwBRQEzADGKAUc="],"–":[563,"AQStAeIDAWjxDgABZw=="],"—":[890,"AQStAeIDAWiNGQABZw=="],"‘":[1000,"ARLFGYoLDDiwAYYByQEyOzLGASnmAYUBXo8BAT8AU5gBXYEBAHQAiAFCATIALE4+mgEm"],"’":[1000,"ARLdBZoLCjWuAYUBxwExPTHIASroAYYBYJIBATwAVpYBXn8AcgCGAUEBMQArUD2cASU="],"“":[1000,"AhIS7RmKCww4sAGGAckBMjsyxgEp5gGFAWKPAQE/AFOcAV2BAQB0AIgBQgEyACxSPpYBJpsHDBA4sAGGAc0BMkMyxgEp4gGFAV6PAQE/AFOUAV2JAQB0AIgBQgEyACxWPpIBJg=="],"”":[1000,"AhIStQWaCwo1rgGFAccBMT0xzAEq5AGGAWSSAQE8AFaaAV5/AHIAhgFBATEAK1Q9mAElnQcNDjWuAYUBywExRTHIASrkAYYBYJIBATwAVpIBXocBAHIAhgFBATEAK1g9lAEl"],"→":[1000,"ARH1GqQGugFIngPKAZsBaokBOMwBiwG4BPsBkQJXjgJVtgT9AcsBiwGHATicAWqgA8oBvQFI0xkAAVg="],"●":[1000,"ARTxAfgFALYBkALAAuQD8gGABYgB7QIA7AIAgAWHAeQD8QGQAr8CAbUBALUBjgK/AuID8QH+BIcB6wIA6gIA/gSIAeID8gGOAsAC"],"、":[1000,"ARHpB5kBPgBWKCswPkKiAXzuAX6zAT4tIOwCNZADkQFpRzQlKD0BIQArVi8="],"。":[1000,"AhAM3QWhAZYBAP4BTJYBgAEBTABOmAF+gAJKmQEAnAEA/AFJlAF9AU0AS5IBf/oBS5sBQLABAPwBgAEBWABY+gF+rwEAsgEA+gF9AVcAV/wBfw=="],"《":[1000,"AgYG0RmHAXMjrwikB7EIpAd1I4MI/wa9DP8GcyOrCKQHrQikB3Uj/wf/Bg=="],"》":[1000,"AgYG0QWHAYUIgAeDCIAHdSSxCKMHrwijB6sFJIEIgAf/B4AHdSStCKMHqwijBw=="],"「":[1000,"AQbFFJYNyQkAAUWzCAABzQmTAQA="],"」":[1000,"AQbdCqUBxwkAAUa1CAABzgmVAQA="],"【":[1000,"AQ2NHqUB2woAAbwO3QoAASG6AkfWA/kBhgLdAgHbAQDZAYgC3wLYA/kBvQJH"],"】":[1000,"AQ2xCfgFANwBhgLeAtYD+gG7AkgBIt0KAAG7DtsKAAEivAJI2AP6AYgC4AI="],"一":[1000,"AQylGoQIAABgJZABP6QBRUUdBg9CDS8AlxsAJ0DpFgA="],"丁":[1000,"AgsX0QGwC60XANUBigEAAFQfeDGMATc5GQ4fWwD/GgCBDSSNAgAB3woANT5XzgE32wEJBiA6NCsQQhLOARy3AQoBHgAAdAO0AQW8AQOcAQMlAEQANBYBGg=="],"七":[1000,"AiIMhQv0DJUDFwITPh1HBQGHCwAvcCe9AQDFBADQAQCgAgRBBCwCMA4VEBwcUKoBMXI1AA3DAlQNOBsBEwAdViPeAROWAwnDAgDLBADKAQDuASBiUgFI4wm2BZEYjgKlAZYBAABYFYABJ5ABKT0RAA8yFScDxxu1Ag=="],"万":[1000,"BAQLIA7dC7gHkQwAATmPDACjCqYE9RcAyQF+AABMHXQtgAEzORcOH1sAoxsAgRWxAysAnQFStQJ/KhV3BxapAUKtAl71AXqpAUslWiXyASmbAQAAICIyKw42FJoCIo8BCgUkbAWgAgv4AQsxAEAASAwlEDwYZKABUPIBQKoCmwuMBbECAAqnAS7VApoB0wK+AsMCpgSpAqMDgQE7IvACjAHUA7ICjALCAnjEAiTCAg=="],"三":[1000,"AwsLC8kZpAwAAEwdfDGMATU1GQofXwC7GAAjPO0UAJ8BiQQAAEwdeC+EATU1GQIfXwCfEwAfPNUPAIkGwQQAAFQfgAEzjAE7PRcOH1sA7xsAHzqBGAA="],"上":[1000,"AwcLC9EN+AyhAxUGEzodRwUBwQyTAgCVAboHlQgA0QGAAQAATB10L4ABNTkVDh9bAO8LAL8N3waRGADNAYABAABMHXwtfDU9GQ4fXwDHGwA="],"下":[1000,"Aw4IC8EPmAjoAi2EBG/UAm3IAWtEVx47bhFPEFZCqgKMAe4ChgHyAnajASpd6QgABToTYhM/AC8AAfQMkQIAgQuGAQAAUB94L4wBOTkXDh9bANMbACM8gRgA"],"不":[1000,"BA0LDAuhEqIIlAM/pASNAdACiwGMAXUCT24dWxRSQqICkgHiApAB8gKCAZ8BLqMQ1gOtFwDVAYQBAABQHXgvhAE3ORcKH18A9xoA2QzHAlEytQI3Cg06ETMDAaMJAANCE2IPLwAvAJkC6AyBAwDmAdcB0gWHA/4GyQLzA3cfHLgCYOAE7gGYBI4CoAOcAg=="],"与":[1000,"BRcLBAsitQvcDAoRThlbBikiCkM2xQFC3wFGzwEfTyEAf0OnAmwsDoABHDUMW0sYODygATy6ATi8ASimAQk87RHzAQAATB10LYABMzkZDh9bAPMTAAE8nRAA0QGTAwE75xIAATzFC6UCAABMG3AvgAExORcOH18AoxMAHzqBEADtBqIDoQFUtQKDARIJTg0/AxafAU6pAmrxAYYBqQFTJVon+gEnmwEAACAqMi8QIg6eARjGARRjCAUidAWoAg2AAgk1AEQASAwpDkAacKABWOwBSKQCFZwB"],"丑":[1000,"BQQOBAkLiRfABgE70xIAIzz1CaYFEns6rQJGzQJKyQJKqQIjdYcCACR2UKwCTMwCSMwCOK4CFXrtCwABOYcUAB866RIAkQFYsQKFARYJPg0/A6MBkwuTAgC1Ad4L4QS9CgAATB10L3g1NRkKH1cA9xsAIzzRGAA="],"专":[1000,"BhAYDQQLC+UV4AS1AVa1ApMBGglOBUMBcj/mAqMBigObAacBNSsSYDDsAYIB5AGMAcgBhAE9Mo8F9gcOD1YXVwgxIh5Las8BigHtAZIB8wGKAd0BO1UpAIsBRacCdDAOhAEeOQhrSTxOkAHaAZgB/gGQAf4BcOYBIVCrBtMKwAMp+ARtkAN3zAFxKFVeKVsMckDuAowBtgOAAcIDar8BItUPugIBOb8MACM6+RDiAwAATBtsLXwzMRkOH1cAvxsAIzylGACPAZYEAABEG2wpeDExFw4fVwD3FgAjPPETAA=="],"且":[1000,"BAsPBAShAQ29GADJAYQBAABMH3QvgAE1NRkOHVsA5xsAuQayDAFAsQI/1QoAjQFa4QKFARIPWhFDAwG7C4sCAAHUC6cLAAHTC4cCAF2iCOkNAAE55w0AAb0D6Q0AATnnDQA="],"丙":[1000,"BQ0bDQwPjQ/KBrwCRZQDjQHoAYUBUG8iR2oTTxoqProBigHuAYYBggJ6dy61CqoCJwCJAVLVAn8SCVoXOwUB5QcAMTpNxgExzwEJCh4mLi8QNhDCARqjAQgBHgAAnAED2AEHyAEDKQBAACwWARinFa4IAUIBAKECQaETAAE5uxMAAY0JAAk2E2ITOwArAL8C+gyJGADNAX4AAEwdeCt8NzkXAg82DysAvxsA4Qw8hQIAAb0CAFkuwQGCAcMB+gG9AaIDqQGzAkcnHKwCZPQC2AHEAeQBSOYBAW4="],"业":[1000,"BQ4NBwcLkR3wCBINVg03CGptugKZAvYCoQK3AX1TAHBm5AHuAeAB/AHIAfIBTWqjFhOAAosBwAL/AaQB1wEgpQE2YXoVSyYCYm7gAaoB5AHCAdIBW1iZEpYDAhM2G0MDAaMM/wEAAewMqwQRAhM2G0MDAaUMgwIAAe4MqRDTCwAAUB10L4ABNzEZDh9TAOsbACM8uRgA"],"东":[1000,"BhkNDAwLGMUSyAgCEz4ZRwMB9wcAMTJPsgEtvwEJBh4mLicOKhCiARiHAQgBHgAAgAEDtAEFnAEDIQA4ACgSARYBtgi1Ba8E0AJLtAOZAfABjQFcdyJLdhNTGjJCxgGUAf4BkgGWAoQBezS/CEMODU4POwj2Aa0B5gSNArsCUS8csAFC7ALCAdQC8AGBAYIBgRCqAgAATB14LYABMzUZBg8yDysAzxQAHzqVEQCxA8AFAABMG3gvjAE3NRcOH1sA/xoAHzq1FwDzCZgCCg9eF08OMR4uP6IBrwHCAc0B1gHRAcYBvQFPRSkAhwE5lwJ4MAqMAR49Bn9FUEDIAbwB2AHWAdAB2gGoAcIBNUQ="],"两":[1000,"BwwbDQsMDQ2pC5wHyAFB7AGBAXB3CFs6N2oFOxwCRnaaAa4BlgFPNtEO6gEjAIUBVtUCgQESCV4XNwMBiQgAMTpNwgExzwEJDh4qLisQNhDCARqjAQgBHgAAnAED3AEHxAEDKQBAACwWARiPFs4IAUQBAKECQ8kUAAE34xQAAa0JAAU6F2IROwAnAPcBlg3xFwDVAX4AAEgdeCuAATU5GQ4fXwCnGwCFEacE+AFLsAKbAaABiQEgbTJFbgs/HBJUugG+Ae4BsgF3QpcI2gT1AQAByQIAayr7AYYBgwKeAvcB8wFlNxbsAZgB4AHGAkDGAgGQAcUHwAL5AQAB9wIAaSr3AYYB9wGaAukB7wFjNxjoAYwB2AG4AkC8AgGQAQ=="],"个":[1000,"AhoL9Q+SDIYBb4YD7QHiA+MBpgTJAa8CTx8ijAJWhATmAcAD/AHYAoQCYXbJAzcGEUYRTwPEAYsBlASDApAF2QHxAk8HG1oLcj8XKYoEmgGyBqYDA9MBAhM+HU8DAYUJAAk+E2YPNwAzAAGACg=="],"中":[1000,"BAQNDQvFGp4FATuXFgABPIEVygSZAVTNAn8SC1oTOwUBrwUAB04RZg8rACsAAawGoxSVBgAFOhdiDzsAKwABxAYBRAEAqQJD4RQAATv/FACtDMgDBhM6G0sFAaUNAAc+G2IPNwAzAAGoDg=="],"丰":[1000,"BAsLCwupAbADwRgA0QGEAQAATB14L4ABNzkZDh9bAPsbAIkBugfxFQDFAX4AAEwbdC18NTUZCh9fAJcZAKUB8QKNEwC9AXoAAEwbbC18MzEVDh9XAKMWAIkKxgadAxUCEzodTwUBow0ABz4bYhEzADMA"],"临":[1000,"CQQNDQQLCwwMC+kV3AUBuQXvAQABugXTBMUGAAU6FVoPNwAnAAGUBwE+AQCNAj2tCwABO78LAOEKPIkBSJkCbw4HRhErAwGLBgAFRhNeESsAJwAB/gY5sQUBO58MAAE8nwOkDAYTOhtLBQGVDQAJOhleES8AKwABmA7DApcCAhM+HU8DAfcIAAc2F1oPLwAvAAH0CaEQoQHgASOQAlmIAV8UUT43cglHGhI4jgF6ugFuWyi5Af4CCg1GF0MCqgHbAdYDgwOPAoEBNxSIAWSQAogC8AGsAk2cAfUKtQEAAEQbZC14MzEXCh9fAL8NAAE8pQoA"],"为":[1000,"BQwSDAQikRHEBugBPZgCf3h5DGNKOXoFRx4KRoIBngGyAZQBWzYVigYGlQEisQJutQLmAa8CogOhApIFiQLbA3UzJIAEmAGIBc4C5ALoApQB9AIk/AIBvAG1AxUCFTod5wsA6AEpnAJniAFnFFdCN3YJRxwSPpIBggG+AXxfLNkVywMBOdMYACM64RcApQFYuQKFARYJTg9DAw7HATbrAlanAnbLAVMpWjH+ASmjAQAAHCYyLxAmDqoBGMoBFGMIBSJwA6wCDYQCCTUASABICikQQB5kxgFMqAI07gIRwAE="],"主":[1000,"BQsMCwQMtQO4CdEUAM0BggEAAFAdcC2IATc1Fw4fVwCLGACFAYEEiRIAyQF8AABMHXArfDM5GQINOg8rALMVANMDzQSRGADNAYABAABMHXgtiAE1NRcOHVsAyxsA+Qz8CZECAAHhCY8CAMMDtA2gAhuAA1XUAWNMWSZDchVTFDpA+gGEAbICeIsBKA=="],"久":[1000,"BA0PEATlDc4MChFKF0MCigHdAZID9wLyA6kCowJpMxbwAXiwA9AC1AKUA2ngAf0I+wQkmwGwAasCwAKRAoQE7wH5Al8DFWYFhgEvGzfSAmjCA5QCjgK6AoIBzAIfpAFPrgKxAVaxAo0BFg1KB0MDcukB7gKpA7YE6wLCBqMCwwRhJyCcBZABiAe2A6AErgR9xAJ5AAE57wkAITo="],"之":[1000,"BCgMEATlBqwCNAA4CSERuAFdrANhtAQh9QIA0AIA0AQA3QIKARlaB2pBCymGAQCSAgCWAgCqAgCjAQCaAgC6AxreAkaiAnaLAVgmGDoDHxMqHZYBaaYBbz8vEA0OFxMH7wGcAVwg4AFa2AFaqAE66QTcCvABKaQCbYwBaRxdPjt6DUccEkCaAY4BzgGCAWMuyQzJA8EBVqkCiQEaDUoJTwCKAqcB9gXBApIHlQLzA2UrIMACUogF0gHUBPQB9AP+AaUBfHUAATnjFQAjOg=="],"乖":[1000,"CAsPHwcLBAsLpR2cBhYJQgEzDM4BR9YDd8sBHx8euAE2tAOwAbkBYBPkBB4LZgJPDooCFY4FKd4FH/IFDfMCAAco5AII/AUq4AU6/ARC5QEi3wHzBAYpbwUBjwUAEywPVQCRAgBkAIgBAB0CLAIVEhgUPIgBFUY5AA3nAUAHJBkBEwAbXieGAg/3AQC/AgCGAQCGARgyOgEuAfQFywOtCQIHdhtfACsAAYANiQIA0wTFAwITQhtLAwHZBgAHOhNeDS8ALwABzgeJAYECATvfBwAjPEPtA2QQ1AI4rANO4QEoFRmKAS2mA4UBnwJTBiU/C7UYkgkAAEwddC2EATMxGQofWwDnGwAjPLUYAA=="],"乙":[1000,"AgQqyQPKC7ETAAE5ixMAuRI6JwCVAUi1ApEBIglaC2MB/gT9AZYH/wK+BJUC/gG7ARU3GDfAAUGIAx3FAgC9CADQAQD8AQiAAQ44EBEMTDJstgE5iAExAxP1AmQNUBkBEwAp6gEx9gMTjwMA9wcA6gQA3gRwK5IBGlqcAuIB7ASqAsAHkAM="],"九":[1000,"AyQRBKUUpAknAJkBVLkChwESCU4NQwMB9wcAFzAVXQCVAgBcAIwBAB0CHAIcCg0OEA4oXCx2GT41AA2pAkQJJBcBEwAdYiGOAgv7AQDDAgCKAQCSARo2PAEy+wjADLEDFQYTOh9HAwbJAR6JA4IB8wK6AtUCwgStAssDfzMikAOIAfQDuAKIAtwCbPgCEJIDwwiNAuUSAAE5vxIA"],"也":[1000,"BAsFIx+pD4gNmQMVBhM6HUsFAeMJAAdCF1oPMwAzAPkI7AdpEik36xeHBEcwhQbaBZUDFwITRh1DBQGdCgAnPC+4AROxAQDpBgC4AgCkAwRZBEgEQBQRECQkWKABPYgBMQAN1wJcDUQZARcAHWologITogQHswMA1wYA9gEAsgIgggFaAVbdEaoJKwCVAVClAnkSCUoROwMGtQEmlQI2xQFWdTMdRiO+ARlvAAAcFi4bCiIOogEaUwQBIkABoAEDlAEFJQA4ADQIGQxIJFj+Ag=="],"买":[1000,"BwwMDRMLDwT1BOoHoAIZhANP3AFXVFMWO2YXSxBKNJICesICcocBJukC0gKMAhnsAknMAVFMTRY3ZhVLDEYwggJyngJsfyThCe8GnAM5vAR9+AJ9zAFxQFcmOWoPRxReSo4DugG6BMAB6wJU0QO+BwYVOhtHAwK5ARrDAmqbAoYC6wHWA8cB9gWhAbMEPxsmgARGsAWqAawDzAHkAfIBUJ4CDMwCAbwBlQqTBQAATB10L4ABMzUZDh9XAK8bACM8+RcAF5YHqQFSrQKLARYJRgM7ATohogFbqgFbRx9DACwwZHhgdh0mkQEAATnrFgAjOg=="],"乾":[1000,"DAQlCwsHBAQNDQcLDNkQxAelCAABOf8HANEHOh8AfUStAnkaCVINQwG6BNkCogT7AhFJCCe8ARvFAQDJBACAAQCEAQY4Dg0MIChEjAEhVjUBC5ECUAkwEwETACmyAi+7AgDfBAC6AgCqAkwPYAo+nAGYAbQC0AG0A5oCkxWCBaEKALkBdgAARBtsK3QxMRUOH1sAnw0AL4kI5QoArQFsAABAGWQnbDExEw4fVwDHDQDhBYILhQMRAhM2G0MFAeMDgwIAvwP1A50JAAE5mwkAC8oCrQkAATmrCQCJCMYCJwCNAVC9AncSC1YVNwUBqQQCBUYTXg8rACMA4wikBQFAAQCNAj+ZCAABOasIAAHVBAADOhVeDTMAJwClBH6FAgABwwUABXIfZwAnAJ0LxgvBBwC5AXYAAEQbaCt4MTEXDh9bAN8KAFWiA7UDOQYRQhdDAH7HAZIDuwL/AWkzFnxU1AHcAagBggI="],"了":[1000,"AxoPBM0OyAiZAxMGFT4ZQwUBzwcAMz5T0gE11wEJDiIyMDcQNhLWARizAQwBHgAAdAO4AQXAAQWgAQMhAEAANBgBGKUKtAsvAMEBWsECkwEqEYcBAaoBPdYDlQH6A4sB7wExTwCcAS7UAnzIAogBkAJ82xQy6RYAATnDFgA="],"争":[1000,"CA4LDRYEBAQNkRK8Cy8AsQFYuQKPASYNewVSKdoBafoBaXMlSwBYMLgBigGcAYgBwxD1BPUYAL0BeAAASBtoK3QzNRUOHVsA9xsA3RWGAycAkQFOxQJ5EgtWFTcFAfUFAAVOFWIRKwAnAI8J9AaJAgABuQgAMT5RzgE30wEHAhw2MjMOMhLWARqvAQoBHgAAqAED7AEH0AEFLQBIADAWARbnB7gIlRIAATvvEQCbAukEhRQAATvfEwCFBbgIhQoAATnHCgCpAZACmQM7Bg8+DUsGigFxogPrAf4DyQGXAkMrGOgBTrQD3gHsAoAC"],"事":[1000,"CQoLBAQZDQ0NBKkB/AP1GAC5AXYAAHAvnAFBPR8KHVsA5xsAG/wHgRgAzQF8AABMHXQrfDU5FQofWwC3GwCxA5cFvRMAATebEwA3rQPREwABOasTALkJwAuZAxUCE0IdRwUBmQwAMz5RvgExzwEJCh4uLisOMhLCARiXAQoBHgAAmAEF2AEFvAEFJQA8ADQWARrnCLoJAT4BAJ0CPakQAAE7uxAAAcECAAVCEWYPMwAnANURpgMnAJEBTMkCdxILXhU3BQGHAgAFShNiDysAJwANcycAkQFQwQJ3EgtaFTcFAY8EAAdKFV4RLwAjAM8QiAfBEQABO78RAA=="],"二":[1000,"AgsLxQHAAZkXAOUBlAEAAFghhAEzkAE9QRkOH1sAlxsA1QKUCakRAOEBjgEAAFAfhAEzkAE7ORkOHVsAlxUA"],"互":[1000,"BhQLCwkEBJ0MzAsSTz7PAUrpAVLtAVLVASNVJQCDAUerAm4oEIABGjUKX0ckSFTSAVjuAVDuATjSAQ1K9Q+YAQAATB14LYQBNTUZDh9bAMcZACM8jRYA6QLhCgAAUB94LYABNTkZDh9XANsbACM8nRgAvwTKCI0BVKkCgwESCT4LPwPrAaMInwIAkQLuCBHnBAE7lw0AATyRDugEATunDAABPA=="],"五":[1000,"BQsLDgQJlQOmC8kUAM0BggEAAEwddC2AATcxGQodWwD3FwCfAs0KrRgA0QGGAQAAUB1wMYgBOTUXDh9fAOMbAPELxAuRAgAqc3anAoYBvQKKAbkChgGdAjdviwIAPHKIAaACjAG6AogBvgJ0pAK/CNsDnRIAATv3EQC5EDwnAJUBUMUCexILVhU/BQGBBoMCAA=="],"井":[1000,"BA8LDAvdCYANkQMTAhM6HUcFAZcGAM0BvgHjAs4DnwKnA2snHNACbvACmAKYAdYCAcYB+QnoBpkDFQYTOh1PBQGbDQAHPhteDy8AMwCjEq4GrRgAzQF+AABMHXQtfDMxGQYPMg0rANcbAGHoBMEWAMUBeAAASBloLXwzNRUOH1sA0xkA"],"些":[1000,"CAshDQcHCgsLjQHCBawBDOgEMJAGRKEDJhEfsgIv1gZ/xwRJGiM/CZEP6gj9AhUCETYbPwMBgwYAGTwTdQCNAwCEAQDIAQApAiACJAoRDBgWOI4BJU41AA35AUQJLBcBFQAdciPGAg+3AgCvAwCeAQCiARo+PAE01QiQBc0CcxoNVgNHCoIBIe4CRZYDO8sBFRsguAEi/AJgyAJohxCEAo0DEwIVQhtHBQG/BvsBFZsFtgX1AhMCEzoXQwMBjwXvARONBroE9QIAqQF2AABsL5ABQT0bDh9bAOcFAJcE7QX9DwDBAXgAAEgbcCt0MTUZCh9fAI8TAJsEswOBFwDJAX4AAEgbdC2AATM1GQ4fWwCrGgA="],"亡":[1000,"BAsLDAvhB7YJQREBtQkhAHNPywJqIBKAASA1CjtFAbgJrRONCAAATBt0L3gzORkOH1sAnxQAATzVEADXC+gM+AErtAJrlAFtIFtCO3oNSxwePqIBkAHSAYQBZy6ZD7ECAABUHXgvjAE5NRUOH1sA+xsAIzqxGAA="],"交":[1000,"BgsMDQ4NDZEbsAsAAEgfcDF4OTEXCh9bAJcbAB86/RcAqw3qAuQBGZQCT4QBWRhRPjV2DU8YFjaGAXK2AWZXJKEH2QPMAjW0A3n0AX1caRpNehVXGDI6xgF+ggJ+jgJwdyrzCLkCmAG1AYQEnwKoBdcBrAaTAb0DJwcXWgWKATkfMb4ESq4HggKqBYYDwwGIArEDngIODT4NQwRuS9oCpQGqA5UB7wE1Ix7EAUToArYBnALEAVVa1Q2bAw4PRg1LBsYB2QHKBfUCkgiRArsFQRcggAVW0AeoApgFjAOtAeYB"],"亥":[1000,"BwwMCRkNDQ2RG7QLAABMIWwvfDkxFwYPNg8nALsbACM6oRgAtwzmAtwBIYwCW4ABWRRNPjN2CUcYGjKOAXaqAW5PKI8HwQaIAQDgAwjYBAzBAggFIeoBFYIGP7sDHfEIyAMOD3oPYxR9DlIp5gFjlgJlngJbhwEjAxJ5AA5BYjkrB3OcAQAAOARMCg0EYB7gAWbQAXasAXQ5KrkGgwfwAjnoA4UBpAKBAXRvEktqGVsWRjz6AYgBrgKEAboCeIsBLNkI3gIWDVIFQwyWA+EBxge7ArII2QHDBE0bJKAEXogI+AGkB9wCgQPyATPwARYNSgdDCMoCxQGWBqkCggfbAesDTx8iyANe1Ab4AfQFyAK1AtYB"],"亨":[1000,"CAsRGg0NBAQMpQ2eDbgBD+gBPXBHCEM+LXIHPxQePsIBhgFrKIkL7Qe5AVSpAo0BFglWB0cAdh3GAj3yAjnqAi+bARMnGoABGMACQMQCTJACSFkgzwb3AQYTPhc/AwHRAgA1Pk/CATHPAQkOHi4wLxA2Er4BGKMBDAEcAABsA6QBA7ABBZABAx0AOAAsEgEYAZADnQf2BZUBTskCexILWhU7BQGtAgAHShFiESsAKwABsAOPDZMDAAU+E2IPNwAjAAG+AwE+AQCZAj3hDQABO/cNAKEO5QEBOZcPAAE6kRHvAQE5/xUAIzr1F+IGAABIHXArfDUxFwIPNg8rANcaACM8vRcA"],"享":[1000,"CQwLERkNDQQEDOUaggwAAEgdcCt8NTUXBg8yDysA5xoAIzzJFwCTDJoCwAEV4AFDbEkEQT4rcgU/FB4+wgGKAV8uiQu1B7kBUqECiQEWCVYFRwF2GdICN/YCL+4CKZsBDScWgAEUyAI8zAJAnAJCWRzHBtcBBhM+FzsDAakDADU+T8IBMcsBCQogLjArEjIOugEYnwEKASAAAJwBBdgBBbwBBSUAOAAsFAEWAegDuQeqBZEBTtECexILXhU3BQGVAgAFThFiESsAKwABlgOvDfsCAAdCEWIPNwAjAAGmAwE+AQCdAj2lDgABO7sOAK0O1wEBO6MPAAE8hRHTAQE5txQAIzqFF+kBAABIHWwpfDU1FwYPNg8nANsbACM6wRgA"],"京":[1000,"CAwNDRYNDQsEpQyeDewBD6gCP5wBUSBNNjdyE08WHjCmAWjOAV5fHg+zCg4NQglDCHpF9gKZAcIDiQHrATUrHMwBQogDrgHIAroBZVCtCxe8AjmcA33oAXVUYx5FbhNLFDY2xgF89gF4+gFwbyqnA+sCADM6T74BM8sBBwIeLjArDi4QugEanwEKAR4AAJQBBdABBbgBAyUAPAAwEgEUAeIEiQIAqQXIA5kBUtECfxILXhU/BQHXAwAHShNmDy8AJwAB2gS7DcEEAAVCE2IRNwArAAHuBAFCAQClAkHBDgABOdcOAPUR1AMAAFAbfDGEATU5GQ4fWwCjGwAjOtkXAO8B3QUBO9sPAAE8"],"人":[1000,"Ag8S8Q+UDCCTAsAB1wOUA4cDrAW5AoUEeQcVagWOAS8nN9oDhAHeBN4C0gKsA54B+gMTngJNBgaPARqtAmKtAuIBqwKGA5sC4gSFArsDczci4AOUAdQEygLQAuICkAHuAhz2AgG2AakDFQIVOh0="],"仅":[1000,"BQ0RBA0MhQ+0C1j9AvADwQSgBpUDpQR3BxVWBYoBLxcrhgSIAdYFtgO2A+oES5ID+QoOpQFYmQKLARYPQgdHA17xAb4CvwOCBI0DggbFAqcEcysc1AN8vAXSAuwDlgOwAtIDUfgBhQEAATmzDgAjOmWKAQ4NShVDApoBuwGKA9UCwgOZAvcBaTcUxAF4hAPAAtAC9gJ1wgEFrwQGDToRNwMBpQkCAzoVXhM3ADMAAd4JeUw="],"今":[1000,"BAweEgTdDMwI7AErqAJlmAFlIFU6NXIJRxgiOq4BggHOAX5bLO0D8AOOAXumA4ECggT1AboE1QGfAk0fHtABQrADuAGgA9YB6ALmAYwC3gFFYtEDOQYTUg9HA4QBb/gCzQHIA70BiAShAZUCQwsdNgNeHUIpDxfSAmTmBIoC5gO4As0FnwapAVKtAo0BFgluDUMBUj/qAasBjgK9AYYCuwF7TTYBfhBPGrABdoQDjgLYAoACdV59AAE58xIAIzo="],"从":[1000,"BA8REQ2dFYwMGP8BgAHJA4ACiQO8A8UC0QJ/CxVeBYIBNyM3ogKEAfYC7gLSAboDWuwDD4gCTQYCwwEa+wJy6QKSAs0C+gOrApMDfzci2AKGAawDsgLsAdQCXPACEIYDAcwBpQMTAhM+H+cNQqEDFQIVPh1LAwaXARrXAl7jAt4B4wKWA80CwwKTAT8gjAKaAdQC1gK4AeoCTOwCDN4CXZsEjAJb0AK1AagBnwEofUJLegtPIg5GeqABqgGgAb4BmAFbPA=="],"仔":[1000,"BgQMGQ8MDdUL8guZDgABO/cNAJMDiwWpEQDBAXoAAEgbbC14MTEZBg8yDycAvxQArQmYA5kDFQYTPhlHAwGTCAA1MlO2ATHDAQsGIiYyLxAuEqYBGpMBCgEeAACMAQO8AQWsAQUhADgAKBIBGN0GvgsvALkBVLECjwESCU4FQwFuLboCe9YCeZsBK0MAfDaUApwB+AGaAfcSkQN5TokCLQYNOhEzBQGVCQIDPhVeEzMALwDdAqgOpQNBDhFKF0MChgG5Ad4C1wKeA6MC4wFtOxS0AXrgAsgCqAL2Ag=="],"付":[1000,"BQsaDAwN3QmKCbUQAL0BegAARB1kK3QzNRcOHVsAsxMAuQykBKEDFwYVPhtLAwHrCwA1OlXaATnfAQsOIjY0NxI6EOIBHLsBDAEgAAB8A7wBBcwBB6QBAyUATAAwGAEcqwq6BvwBQ7gChwGcAX8kZTY9dg1HHCJMsgGoAeYBogFnPpcGwAFxSJECMwYNOhEzAwGPCQIFPhVeETMALwDlAqgOnQNBChFGF0MChgG5AeIC1wKaA6MC5wFtNxS0AXrcAsgCrAL2Ag=="],"代":[1000,"BQwLHgwN0RXCDNQBEYwCQ4QBSRxHMi9yDUMUIiqWAWCuAVhTINsL4wSZEHSpAYABAABME3gnhAEpNREGIVcDsxONAdUG3gWtAxkCEz4fSwUA3wFcvwPsAZEDnAO/ArUCYzgVOAIZHCgkaIQBKTw1A0etAlw3KDcbESYXdgeSARaeASxHHNYCesoD5AKOAr4DdoIExwqhAn1QjQIvCg06ETMDAacJAANCFV4RMwAzAMkCqA6pA0UGD0oXQwKOAbsB7gLXAqYDnwLrAW83ErgBfOQCxgK0AvoC"],"令":[1000,"BQ0RDB4E7QnaAvgCNfwDe7QCe4gBawJPbhtbEEo+igKCAcYCggHSAnSTASihDfwCxQFauQKXARoLUgVHAW41sgKJAdoCkQHSAocBiwEzLxJwOqACnAGkAqgB+AGYAVU48wnQA9QBJ/QBW3RbCE0+L3IHPxoSNHp2mgFsSyaxA6IDkgFrsgPnAYoE2wG2BLkBlwJDIxzIATysA6YBnAPEAeACzgGMAsYBQVb5Az0GD04RSwOMAV2AA68ByAOdAfwDhQGFAjUHGz4HaiNKMQ8ZvgJW2gTmAd4DlAK1Bs8FATnzEgAjOg=="],"以":[1000,"BggLDhINDNEIhAwCFUYbSwUBR4cCAAF2ASJL9QpgGMgCWqQDetgDjAHxAUolG5YBOb4DsQGaBMsBrwJvgQGmCz0TAZEK5wEteTQcLSJJRi0fB7MBsgFgGDAgARwByAnpFV4GFUIdRwMS1wEy8QKGAb0CmgKNAt4D5QHOBcMBgwRTKyiwBHDQBf4BoAOqAsQB5gJAtgMJiAKbAcEIvAJTjAOzAdQBowE4hwE6V4IBE1MiHk6SAaYB1gGoAfIBmAFvPNMKsgiUAlnQArEBrAGdASh5Pkl+C08gIl7GAdQB+gHMAXNO"],"件":[1000,"BgsMCwsMDf0ImgWJEQDBAXoAAEQdcCt4MTEZDh9XAJsUAIEExAeZAz0KEUYVPwB+0wGCA+0C9wF9NxR4YNwB/AGoAaAC4QXqAZ0DFwYTOh1PBQGNDQAJPhVaETMANwCDBtYK2QwAvQF4AABIG2QreDMxFQofWwD/DwCTB0N9ToUCLQYNOhMzAwGnCQADQhNeETMALwDNAqQOmQNFCg9GFUMCggGzAc4CzwKKA58C2wFrNxSoAXjMAsICnALwAg=="],"任":[1000,"BgwMDgwNB4EJlAb1EADFAXoAAEQbbC18MTEZAg86DScAixQAOecFuQ8AxQF+AABIHWwtfDM1FwYNNg8rANMSAMEPpA3FAo8BGgtmAE8MggIjqgVL7gU96wITEySAAhqsBEaUBFTQA1TnEvkDeVCFAi0GDTYTNwMBqQkAAz4TYhMvAC8A2QKoDp0DQQoPRhdDAoYBtQHSAtMCkgOhAt8BaTcSrAF61ALCAqAC8gLZCi2RAgABzQsCAHIAZwAvAA=="],"份":[1000,"Bw0MER4MBAvBC8gMCg1KF0MCggG5Ad4C1wKSA6MC3wFvNxSsAXrQAsgCqAL4AmXAASW1BAYLOhEzBQGjCQIDPhVaETcALwAB2gl5TokR0AMWEUovKxsLPFCBAagC/QGgA8sBiQI7BxNKBYYBNxsnggOIAb4DmgNvpgItCr0CowaVAVCtAnkSC04NPwUKwwEqqwJC1wFahwFDH0YlygEfcwAAHBYwIw4mELIBGl8GBSJEAbgBB6ABAyUAZAApFFgobLADGfYCjwYADn9OjQLmAY0CsgP3Ae8CazseuAJ06AL6AbABhAI0/AEJdJUJAAE51w0AIzrJBp4FCg1GF0MCngHrAfoD6wLDAm8zFoQCiAGwA5gDbfYB"],"伏":[1000,"BgwPDBEMDbEJrAixEAC9AXgAAEgbcCt4MzUVBg82DysAwxMAlQo4PL8B5AHPAtgCmwK4A90BjQJLCxFOAYoBLycr9gFe/gLyAZYCsAK2AeQCL9ABkQOABMwBH4ACT4ABUxhJOi9qCUcWHi6KAWymAWRPJLcEcKUDFQYVPh9HAwb/ASaxA4YB7wKmArMCggSBApcDbTsi3AJ2vAOKAoACvAJs9AIcvAP3C70CeVKBAjEGDTYRMwMBmwkAA0IVXhMzACsA2QKoDqEDQQoRRhdDAoYBuQHiAtcCmgOjAucBbTcUsAF65ALIAqgC9gI="],"休":[1000,"BgsLCgsNDMEJkgmFEADFAXgAAEQbcCt8MzEVDh9XAJ8TALEImASZAxcGEzodSwUB/wwACT4ZYg8vADMAhwGmCp0CAAEfpgGtAp4FhQT3A70BNxqUAoQBsAPIArgC8ALDCnBNMLkCOxYbYwcBgwkAA0ITWhE3AC8AtQKkDqUDQQoRShdDAoYBuQHeAtcCngOjAucBbTcUtAF63ALIAqwC9gKRDb8CZLUBiAPHAvwDhQKVAlcLFaoBHS9ZggJsugO0AsIC8gJbxAE="],"会":[1000,"BhwYCgoLDZ0QogyKAWeiA9UB/gPLAaYErQGTAj0fHPwBRJAEygHkA+oB7ALuAVVmyQMzBhFOD0cBhAFZ+AKlAcQDlwH0A32JAjMHG1IFggE5EyPCAlDWBNgB4gP+AUvHBw4Rdg1fFnkIXjGiAn3eAoEB7gJ1pwErBxaVAQAOQVpJMwmLAa4BAABYChUGlAEotAKAAagCmAH0AZABRTbTCJ8EoAECjAQIlAUO+AUSjQMKASOOAx3eCU/zBSfVDsAJAAB8L6QBQUUhCh9XANcOAB88tQsAxQbjAQAATBt0LYABNTkXDh9bAOsYACM8vRUA7wT3AcACRZgDjwHkAYUBTG0mR3oRTxo2Or4BhgHqAYgB7gF+azI="],"传":[1000,"CA0MDxgNBAsLhQvGDA4NRhdDAoYBuQHSAtcCigOjAtsBcTcUpAF8xALKApwC+AJlvgFFtQQKDToRMwMBmQkAB0IVXg83ADMAAdIJfU6FErcEsQFWuQKTARoJSgk/AVY5jgKRAaYCjwF7MzMOXD7YAa4BwAGuAT08nwOKCA4RUhdXCC0iGk9q0QGCAfEBjgH3AYYB4QE3VSUAhwFFnwJyLAyIAR41BmtFPEyMAd4BkAGCAogBggJw5gEdVPsEzQqcAynABG3oAnO0AWscT1IjWwxeQMYCgAGOA3qaA2avASK5DKgCATvfCgAjPJEN1gMAAEQbcC90MTUXDh9bAOcUAB861REACYgEAABEG2gneDEtFw4fVwC/EQAfPMEOAA=="],"伤":[1000,"Bw0LEAsMHwTBC8gMCg1GF0MChgG5AdIC1QKSA6UC2wFtNxCoAX7UAsYCnAL6AmW+ATG1BBIbZwcBmwkABT4VXhEzAC8AAc4JeVLlDggCEz4ZRwMKnwE+swKaAZsCsgL3AYIEyQGDA0UrIKADXuQDlALsAdoCSIYDCdABjQmQAgAASBtwLXwxNRkKH1sA1w4AATyRCwCjB4wCChFGF0MCrgHrAYIEgQO3Ans3GKQBXrQChAKAArICUaQB8QrDBpkBULECfRILTg0/AQ7pAULbAnLZAVMnRiXeASF7AAQcHjInDioQ0gEecwgFIlQD1AEJvAEFKQA8AEAKHQw4HFjQATjWAhHiAU0AATu7DwAjPA=="],"但":[1000,"Bw0LDQQECw25DNILAUABAJUCP40LAAE7nwsAAaMJAAk2E14RPwAnAKsDsQHxEADFAX4AAEgdcC18MzEZCh9bAI8UALEP/gsnAJUBVMUCfw4LXhU7BQHfCAIFRhViEysAJwCbC7YBkQwAATuPDAAN0gSFDAABO4MMAJcIvAF5UIECLxIdXwUBpQkAA0ITXhEzACsAyQKmDqUDQQoPRhdHAoIBtQHSAtcCigOnAtsBbTcSqAF8zALIApwC+AI="],"位":[1000,"Bw0MDA4NCwytC8gMCg9GF0MCigG7AeYC1QKiA6EC3wFvNxSwAXrYAsYCtAL6Am3AASWtBAYNNhE3BQGlCQIDOhViEy8ALwAB4Al1SoUK+gPYAS38AWt4aQhZRjl2BUMcCj5yigGiAX5XLp0LiwUGE0YXQwFKiQHiAdEClgLVApMBlwFLAEh4lAGOAoQBnAJ0kgIpdqcLHeQBiwGIAvsBeNUBAJ8BSl92DzsqCkgyzgFe5AGSAdwBb17BD98GAABIHXAtfDM1Fw4fWwC/FAAfOp0RAGmqCgAASBtwK3gzNRcGDzYPKwDfEgAfOskPAA=="],"住":[1000,"BwsLCwwEDA3JCcQJ1Q8AxQF6AABIG3AtfDE1GQ4fWwD3EgBZ+QOhDgC1AXYAAEgbbCt4LzEZCh1bAKcRAPMB3QT5EADRAYIBAABMH3QtgAE1ORcOHVsAsxQAoQa8DYACIcACWbABXTRXKjtuEU8UKjzOAYAB8gF0cyr9Aq0DkQIAAeUJjwIAwwzMCC0c2QJBCgs6ES8DAckIAgNCE1oRNwAvAPkCqA6hA0EOEUYXQwKKAbkB4gLXAqIDowLrAWs3ErgBfOACxgK0AvYC"],"体":[1000,"Bw0MDQoLCwrpCswMCg9GF0MAdrcBvgLXAvICowLTAW87EKABgAGwAsgCgAL2Al2+AV2xBAoNOhEzAwGnCQADPhViETMALwAB3Al5UKkOXIABwQGQA+cC8AOdAokCUwsTUgV+MyMv8gFungO2AsIChgNv4gF/DaoBtQKiBZUE9wPFAS8akAKIAbgD1ALIAvwCYcABiQIAnQKCAwYTPh1LBQGlDQAJOhNiDysANwABpA71CKMCAABEG3ArcDE1Fw4fVwDDEwAfPL0QAO8ByQYAAGQpjAE/PRsOH1cAowwAHzzdCQA="],"何":[1000,"BwsWBA0NDA2hCq4L5Q8AyQF8AABEG3AteDM1Fw4fVwCDEwDBDjCJAgAB+woAMzpRwgE1ywEHBhwqMC8ONhK+ARijAQgBHgAAmAED1AEFxAEFJQBEACwYARbXDM4DmQcAATmXBwBv+AQBPAEAjQI7oQYAATuzBgABwQUABT4VWg0zACcApQeoBisAkQFSzQJ/EgtiFT8FAYsFAgNCEV4JKwAjAMcNiAZxSI0CMQYNNhE3BQGdCQADPhNiEzMAKwDxAqgOoQNBDg9KF0MChgG3Ad4C0wKaA58C4wFpMxKwAXrYAsACrALyAg=="],"作":[1000,"BwsLBwwLDA3lEtwGhQYAtQFyAABEG2QreC8tFQ4fVwCbCQAB8QK1BgC9AXgAAEQbbCl8MzUZDh9bAOMJAG+IB40CAAHrCgAFeiNjACsAzwGmDpUDSQoPRhU/AtIB8QGyBKUDxwKLAS8WpAFo0AKeAqgCygJ34wGtCwDFAXoAAEgbbC14MTUVDh9TAOsOAOcIeU0ytQI3Bg06ETcDAY8JAAM+E14RMwAvAI0DqA6ZA0UOD0YVRwKOAbsB9gLTArYDnwLrAWs3FLwBePQCwgLIAvYC"],"你":[1000,"CA0MDAQODA0Z0Rf4BoQCa8gCxwGwAakBKH0yS3YNSyAWSoIBqgG2Aa4BugGkAVNC7wgaiQM7ChNGFT8AjgHDAaoDzQL7AWs7FIQBVvQB5AHEAYgCmQGQB5kDQQoRRhVDAKIB6QHeA4kDpwKBAS8UlAFklAKOAugBtgJj0QGFDgABOYMOAJkNOisApQFUqQKPARILRgc7AT493gGhAWs3Lw4kMECCATx+mxWnAX1QhQIvBg06ETMDAaUJAAVCE14RMwAvANUCpg6hA0EKD0YXQwKGAbUB1gLTAo4DoQLfAWk3EqwBetQCwgKcAvIC4QuTApUDFQYTPhtHAwHHCAA1Mk+6ATG/AQkGHiY0Kw4uFKoBFo8BCgEeAACIAQPAAQWoAQMhADwAKBIBGA=="],"使":[1000,"CAwEDQ0OEAwN7QnyCvUPAMUBfAAARBt0L3gxNRcGDzIPKwCTEwCdAoEFxQ4AATvDDgDRDeIDJwCRAVDFAnsOC14VNwUBxwMABUoVYg8rACcA9w7IBAE+AQCVAj3FDQABOdcNAAHrAwAFQhVeDzMAJwCRAgGEAXm0A7kBtASDAagFSYUDCQEVUgl+QxMxggQkkgagAaoEiAKrAcQB8QWSCZEDEwITOh1LBQG3BgKrAZoBnwLmAuMB2gSxAccDPR8igARazAT6AfwBzgIB2gGPDbwCeU6FAi0GDToRMwUBpwkAA0ITWhM3ACsA1QKoDqEDPw4RRhdDAoIBtQHSAtMCigOfAt8BazsSrAF60ALCAqAC8gI="],"例":[1000,"CQsLCgwZBBEMDN0I7AupCAC9AXYAAEAbbCt0MTUXCh9bAK8LAPkLIYUDEwYTOhtHAwGPCAAHPhVWDSsAMwDPCOAJiQIAAR9WnwKaA+kD9wLJATccxAGIAYgCvAKkAd4CtwHVA9QBH4QCT3hPFEU2LWoFQxYaLI4BZqoBXkciqRCuBo0DFQYTQh1HAwGJDAA1Mk2yATO7AQkGHiYwKxIuEKYBGI8BCAEiAACIAQXAAQWkAQUhADwAKBQBGI8O0gixBQABOdcFAPkEOiMAlQFQoQJ/Fg0+CT8DMq8BsgHXArICvwLiA5EC4wJrLxykAnCkA6AClALKApwB5AK3DHZ1TIECLQYNOhE3AwGpCQAFPhFaESsALwDxAagOlQM5Eil/AGKrAYYCywK+AqMCtwFvNxKEAX78AcAC1AHsAg=="],"供":[1000,"CAsLBwcNDQsNvQmaCaEQAL0BdgAARBtkKXQxMRcKHVsAoxMAgwGTBN0RALkBdgAARBtsLXQvLRcKH1sA2xQA+QTmCJUDEwYVPh1HBQH7B4MCAI0IyAiVAxMCEz4dSwUB/QeDAgDHBn+RA2EODT4LQwZuUdYCqwGmA5sB7wE5JxrEAUjkAsABlALOAc0GQMgCQ6ADkQHoAYkBTHMmTYIBEVMaLj62AY4B6gGMAf4BfnMyww++BUkwtQI5Dh1nBQH/CAADPhVeETMALwDZAqgOoQNBCg9KF0MChgG7Ad4C2wKWA6kC3wFvNxKwAX7QAsoCrAL+Ag=="],"依":[1000,"Cg0MDAQKDQoNEAuhC8oMDhFGFUcCggG7AdoC2QKSA6EC4wFrNxKwAXzUAsYCqAL4AmHAATGpBAYNOhE3AwGtCQADPhVaETcALwAB4gl5TtkJjATYASeIAmN8YwxTPjdyBUcaCjqCAYABrgF2UypHtwYBjQH/AQABTjeTBmAQ1AJEtANe5QEyHRtmIb4Caf4Ce88BP4kB8gZBEQHhBfsBNU02ODlCTycNvwF8aCQ8IgEWAbQFoQeUBI4BoQHaA60CygT5AcMCXSsYiAJk4AOEAvACoAJdiAHFDPUCDgk+BTsIainCAm3SAnGTASsjFnw6oAKaAZQCnAFhONcH2AEkrwGgAd0CtALHAvQDnwL5AnULFWYFggEvFzeOAmT+Av4BggKaAqIBrgJSsAIXkAGVCKQBAABIG3AtgAEzMRcOH1sAoxQAHzyJEQA="],"侵":[1000,"DA4EDQ4EBAQEDQ8MDekatAYrAKUBVK0CkQESC0YFNwM6HboBU0MZNwwQHChMJFK7Dxq5EAABObcQAJUMuQEnAK0BUJ0CgQEWC0YJQwGaAokCigjFArMGQxci3AVazAfWAtMHjAJwhwH8As0BhASNAYAFV/0CFQcVUgd2OxMv5gMy1gWsAfIDmgKTAdIBiwIS4QwAATm/DAATlgj9DQABOdsNABu5A/UNAAE5zw0AObgCqQ0AATeDDQDxC64CJwCVAVLFAn0SCVYVPwUB/QMABUoVYg8rACcA0w0fSQA0a0KdAUslHgteDV4MFxYaHjg8PRQoElQ8PEzTBd4BeVCJAi0GDToTMwMBqQkCAz4TXhMzAC8A2QKmDqEDQQoPShdDAoIBtQHWAs8CigObAtsBbTcWqAF40ALAApwC7gI="],"便":[1000,"CQwEBA0NDw4MDZkK5AvZDwDBAXoAAEgbbC18MzEXAg82DysA7xIAyQGtBr0PAAE5uw8AAeQCvQ8AATm7DwCVDuACJwCRAU7JAnkSC1oVOwUB9wQABUoRYhErACcAow/2BQE+AQCZAj2ZDgABO6sOAAGXBQAFQhVeDTMAKwDFB5gIgQIAAfsFAIUBRucBvgHDAdoCoQGmBH+PAy0nHqADRpAEpgGkAswBcIQCAaQBtwWXApABbbwDpwHEBG+sBT/9AgUBFVYLfkUTL/YDHpoGjAG+BPIBswG0AZMHhgWBAVCBAi0GDToTLwMBqQkAA0ITXhMzADMA2QKoDqEDQQ4PRhdDAoIBtQHWAtMCkgOhAt8BaTMSqAF61ALCAqQC8gI="],"保":[1000,"CQgNDQ0MBA0KC70UdQADNhViDz8AKwABjAmJAgCJBKIElQFSyQJ9EgtaFT8FAZEEAAVGFWYPJwAnAAGSBdMK/wQABT4VYg83ACcAAawFAUABAJkCP+ELAAE78wsAlwN4Cg9GF0cCfrcB0gLTAooDnwLfAWk3EKgBfNACwgKcAvICYb4BKakECg02ETcDAa0JAAM+FV4RLwAvAAHiCXlO6RN/ATvPDAABPJ0H7QKIAXmkA90B7AOrAeUBMwcTSgV2NR8x2gFIngPMAdoCggJzlAEXC9IB2QHWBeEC5wN7Jx6IAljAA+AB3AL+AXGEAakCAMUHjgEAAEgbbCl4MTEXDh9XAKMUAB88kREA"],"信":[1000,"CQwNDA0NBAsLC6ERog3QASP8AVd4XQxPPjNyCUMYDjp6dqIBbE8mzwVHChFKF0cCfrkB2gLZApIDqQLfAW03EqgBfNQCzAKgAvoCZcABMa8EBgs6ETMDAakJAANCFVoRMwAvAAHgCXVOyRKbBZEBUsECew4LVhM7AwGBBAADShVeDy8AJwAB+gTbCucEAAU+FWIPNwAnAAGUBQFAAQCZAj/dCwABOe8LAPULhQMBOfMMAAE6rQy6BgAARBlgKXAvLRcOH1MArw8AHzzJDACxAYADAABAGWAndDEtFQ4fVwC3DwAfOtUMAJEDkAMAAEQbbC18MS0VDh9XAL8TAB86tRAA"],"借":[1000,"CgsLBwcEBA0NDA35CN4HqREAuQF4AABEG2QrcDMxFQ4fVwCfFAB5rgOVDwCxAXYAAEQbZCtwMTUXCh9fAIMSAIkE6gKFAxMCEzoZQwUB+wT/AQC1B8QFhQMTAhM6GT8FAfsEgwIA1witBMUMAAE5wwwAAbkCxQwAATnDDACpC4QGJwCVAVDFAnkSC1YXOwUB7wUAB0oTZhErACcAlwzyBgFAAQChAj/5CgABOY8LAAGXBgADPhdiDzcAKwCDB9oJeVCJAi8GDToRMwMBqwkCAz4TXhEzAC8A3QKkDp0DQQoPRhdDAoIBtQHSAs8CigObAt8BbTcWqAF4zALAAqAC7gI="],"偏":[1000,"DQ0MCQsQGgcHDQQEBAS1Cs4MCg9GGUMCdrUBrgLVAuYCpwLHAW8/EJgBgAGoAsoC/AH0AlG8AVmnBAoNNhM3AwGrCQADPhVaETMALwAB4gl1TOUJ+QkAB2ohUwAnAAHWBwECmQI7LwCRApYHuAEb0AFJXE8CQUopZgU/GA5CqgGSAVssqwaTAgEuqQJBLwABjQQAdx6LAnKLAu4B+wHPAWc7FLwBkAGsAcgCMNwCAaoBAZAEsQ/dBHlKsQJxDglOEzMDAcUFACcuO44BH5MBBQISFh4bCB4MahBjBAEiAACIAQWcAQUdACwAIBIBFAGGBtMCzwUABVobUwAfAAHwBdEBAIsEjwYABVodUwAbAAG0Bs0BAPEF4ASBAUahAm0OCUoRKwEB2wIABUYTXg0rACMAAcoDyQG1BwE78wwAATzpDNgCATnXDAABOpUMjAIBO8cOAAE8yQ7SAgE7xw4AATw="],"做":[1000,"Cw0MDAQHCw0MDAsMkRWECUD/AYgCwwPgA+cC9QJzCxNWBYIBMR8vxgKKAYoDggPKAdYDM4ICkQWOAZkCACbpAaYBmQPOAtkCmgShApcDcSca1AJ+0AOoApwC1AKQAYQD/wOKBaEDJwYTQhdDA2LzAdYCpQP3AY8BOxJ4cMABmgKIAcACywufCrUHAAE5swcA1QLyC4EDEwITNhtHAwH3BvsBAPsEhAT1CACxAXAAAGgtlAE/ORsGDy4PKwDXCwC9AaUDAToBAIECOZkGAAE5qwYAAbEFAAU6E1YPLwAnAOcE9Ah1TIECLQYNOhE3AwGpCQAFPhFaESsALwDxAagOlQM5Eil/AGKrAYYCywK+AqMCtwFvNxKEAX78AcAC1AHsAvUP+wH1BAC1AXQAAEAbZClwMy0VDh9XAP8HAM8FvwMRAHlE/QFvKhljCQHRBAIFOhFSES8ALwA="],"停":[1000,"DAsNCw0WCgwNBAQOD9URng2sARPAAT1IQwI9RiVqBTsYCjqGAXhXJosGRwoNShdDAoIBtQHWAs8CigObAt8BbTcUrAF4zALCAqAC7gJlvAEVqQQSHWMHAakJAAM+E14RMwArAAHYCXlSxQitAgADPhNiDTcAIwABmgMBPgEAmQI9tQoAATvLCgCNBvUIADM6U7IBM7cBBwYeJjInECoSqgEYkwEKAR4AAIgBA7wBB6QBAyUANAAoEgESAcADhQIA8QRwAABsJZwBOUEZDh9bAO8PAB86iQ0A+QKUCAAARBtsK3gxMRcGDzIPKwDfEgAfPNEPALcBvQGRAUq5AnMOCVYTMwUBhQIABUYTYg8vACcAAf4CXYsCATvDCwABPMUO3QEBObMRAAE6lRAApQFQoQKLARYJRgU3ATobsgFJRxUzDBAWLEooSAkWhxBmRHdGqwFTIx4NZgtaChcYHhw8Oj0UNBJYRjRWCyg="],"健":[1000,"DxIHEBgEBAoKCg0LBAQNDNENlgsmNXKdAZIBrQGGAaEBNz0hAGsz8wFiJAx4FjEEazM4NowBpAGQAbYBeKoBKT4zAJEBSKkCgwEqEcYBDWcEJ1gN3QSVAUqVAnkSC0IJNwEWiwFijQLGAfkB2gLXAY8CUyMerAJ6tALAAnTuAhHCAfMDyQGAAc8B5AKFAugDiwGIBTOpAwA8AMABAMwBAMgBAE0AARtKA045Byc6AOYBAOYBAEcArgMAmgVC7gOoAeICsgJ77gG9BLYGATuHBAAjPJEF3QQBO6sEADE8hRLtAgAAaC2IAT05HQofVwDfDgAfPKEMAMkCkAcAAEwrbDklGQofUwDnDwAfOpEOANMBvwMAAGApfD05GQofVwCTDAAfPOkJAAWyBoEBRpUCaw4HShMrAQGjBAAFQhNWDycAJwABkgWvArABAhM6G0sFAc0LAAc2FVYRLwAvAAHIDK0G4wUBO6cKACM8wQqgBAE5swoAIzrnBYgBDg9GGUMCZrEBjgLTAsoCqQK3AXM/EpABgAGEAsoC4AHyAkm6AYUBrwQKDToRMwMBqQkABT4RVhEvAC8AAdoJeU4="],"元":[1000,"BAsLIgy1AfAH9RcA0QGEAQAAUB10L4QBNzkVDh9fAK8bAIkDpATNEQDJAX4AAEgbeC2AATU1Fw4fVwD/FADxDM8DjQIAABMAIwELAcMGABs8E3UAhQMAhAEAwAECMQIgACAODRAQFCxiNIQBFUY5AAnNAkQJLBsBFQAddifCAg2/AgCrAwCeAQCqARo+PgE0xwemB60CABLZAY4B3wK+ApECngTVAa8DTxce6AJexAPeAYACjgJoxAI="],"兄":[1000,"BQQNDSEM6QbkBt0RAAE72xEA2RDUBScAlQFUxQJ9EgtaFTcFAcUFAAVKFWYRLwAjAN8RxgYBQgEAnQJB3RAAATnvEAAB6QUAAz4XYg8zAC8A+QueAYUCAAATAB8BCwHNBQAZPBNxAJEDAIgBAMQBAikCKAIgDA0QGBxEqgElZDUADbUCRAsoGQEVAB1uI8oCD78CAK8DAKIBAKYBGjo6ATbTBqoGqQIAGsUBpgG7AtIC7wGuBLEBnwNBFx7kAlDQA7wBmALoAYABogI="],"先":[1000,"BgsHCwsiDK0Bsgb9FwDNAYABAABQHXAthAE1ORcOH18ArxsA+QyIB50DFQYTQh1HBQGfBocCAL8H9APVDwDFAXoAAEwXcC18MzkZCh9jANcTALkBhAOdAzkaJ3sCggHJAaIDxwL/AWc3FIQBVugB4AG0AYYCqQqZBYkCAAAPACMBCwGzBQAZOBNxAIEDAIgBAMABAikCJAIgDg0QEBQoXjCCARlIOQAJxwJECywdARMAHXIlwgIRuwIAowMAogEAqgEYNj4BNIcHlAatAgAWwwGqAbMCzgLrAa4EqwGbAz8XINwCTNADugGMAuIBgAGaAg=="],"克":[1000,"BwcLDQQNIQrBDo4NnQMRAhNGHUcFAYcEhwIAswzOAvkWAMUBfAAATB1sK4ABMTEXDh9XAJcaALUUgQInAJUBUsECew4LVhc7BQHxAwAFThViDysAJwCnD54BqRAAATenEACLAYwEAUABAJ0CP5EPAAE5pw8AAZkEAAVCFWIPMwAnAIELoAGBAgAADwAfAQsBhQQAFzQPeQClAwCQAQDQAQIxAiQCJAoJDhgaQJIBJVgxAA2LAkgLKBkBEwAbciXOAg/HAgDHAwCeAQCmARg6OgEy+wXSBK0CAC7fAc4CrwKCBb8BjwQ3EyDEA0qYBMQBgAKYAg=="],"兑":[1000,"BwwMDSANDQSJGM4MDg1OET8Cak3KAsUBowFNYwBQQKgBogGcAagBPUSDDRHkASmQAmWIAWMcVT4zdglHGBo6kgGCAbYBeFcu5QXDBxJxQs0BogG3AcYCmwGSBIUBlwM1JyC0A074A7YB+AHKAVjkAQ1+nQgFAA8AIQELAasEABc4EXkAmQMAiAEA0AEEKQJAAhUYGBpAmAEpWjEACZUCRAksGQETAB1yI8oCEcMCAL8DAJ4BAKYBGDY8ATIBhAWFBbwEjQFOtQJ3DglOEzcDAa0EAAVKEV4RLwAnAAGkBY8PmwUABT4VYg8zACcAAcgFAUIBAJUCQfkPAAE5ixAAqRDxAwE5kxEAATo="],"入":[1000,"AgsbsRDwCHaBAo4E4QP+BZcD4wOTATcazAJ8vATAAswDhgPIAr4DUfYBHwQGFn4qvgEs3gEoaxAQDjwwOC4ZDJgBJ5wCWcQBYR0zUOsBuAKzA+AD8wLsBJ0C/QJXDxtyALYBPx8t0gJmpgS8AqYDlgOiAtgD"],"全":[1000,"BQsLDAQdxQaEB9EOALUBbAAARBlsJ3AvNRUKHVsAzxEAX/kCjRAAvQFwAABEG3ApeC01Fw4fVwCfEwCbBKsDgRcAyQF+AABIHXgrgAE3NRcGDTYPKwCrGgCVDNYHiQIAAbMHhwIA8QHQDI4Bb6ID6QH+A9kBsgS9AZsCRR8e/AFMmATcAeADgALsAv4BVW7ZAzsCD0YPTwWIAV/4ArMBxAOhAfgDiwGFAjkHGzYFZh9CKw8ZwgJW2gTqAdoDmAI="],"八":[1000,"Ag4UyQ2yCwYTPg9bAiq9AqICxQS6BO0D3wO9ATMasAKQAawD5gKUAqYDjAHQAxH2AfkKJioVei9PGxVUPO0B0AHJA9ACnQPwA9MC2QJ1ExNSBZoBLysnugKGAbID6AKiAsADqgGUBDeyAjEI"],"六":[1000,"BA4PDQvJE+gGyAKBAcwD7wGoAtEBmAGpASh9MkdyCUseMmjqAfABtgL2AdYC5gGXAVyXBS8ODT4JTwZmc6YC9QHqAvEBlgPXAdcBUTMWsAFY1ALoAbQCigL8AY4CVXylAYYG7AElvAJhvAFjUF8GS0YtdgNDGB5GvgGcAfYBjgF3MpkP3wIAAFAhhAE1kAE7ORkOH1sA/xoAIzyNFwA="],"关":[1000,"Bg0NDwsLDL0YxgwKDUYVQwJSO94BiQH+AYUBfzlTAFhEuAGsAaQBsgE5Ss8EzQeMAbUB9AObArAFvwGpAykDE1YJggFBGzWaA0TiBOABngPGAnvYAUG2AQBzUuMB4gHdAbIDzQGyBa8B+wNFFyKYBGagBeQB5AL2AYgBiAIBjAEB2gKRAgC9CHwAAEgbcCuAATM1FwofXwCPFwAfOukTALED+wIAAFAddCuAATM5GQ4fWwCDGwAjPNEXAMcRvgf8ASm0AmegAWkkWz45eg1HGiJAsgGKAdoBfmcu"],"其":[1000,"CAwMDQsHBwQEqQGQA6EYAMkBgAEAAEwdeC98MzUXBg82DysAyxsAlRFT/AIn9ANZqAJdgAFTBENOI34COxyGAVSWBLgBhwNQwwdA/QJjDg9aCU8GlgE5tgN7/gNrgwIjHxzoATLUA5ABhAOeAYsI/giFFwDFAXYAAEwZaCt8MTEZCh9bAJsaAK0G6gKZAxUCE0IdRwUBxwmHAgD9C5YKmQMVAhNCHUcFAccJhwIA5wquBeULAAE54wsAAY0C5QsAATnjCwA="],"养":[1000,"CRELDQoLCwsLC4kN3gQCETYZRwMBmwECT1ajAfYBkwHKA3/vAisnHqgCMvgCeMwBjgFMlgEBTAHeAekLGQIRNhU/AwGhBQAHOhNeDy8AMwABjgZT0gGUAVnsA4sB1ARdnQIbAxVOB247Ey+aAiyGBIYBqgO0AYMBcIMBigRy7QHmA4MDhgalAq8EZSMizAWiAaQGhASZAdYCsQIAiQf2ARonewY2IaIBUbYBT1chUwBURKwBvAE9TP8LAMQBF+QBQ2hNBEVGL3IHRxgaQrYBkgFnLOUPvwMAAEAVaCl0LzEXCh9bAMsUAB880REAiQOAAwAASBtsJ3gxNRUOH1cA6xcAHzrdFADxAp0DAABEG2wpeDMxEw4fVwDfGgAjOtUXAA=="],"内":[1000,"BA0bDRCVD+oHzAJJrAOdAfABlwFQeyJPehVPHCZGvgGcAfYBmAGWAogBezSRC8gCJwCNAVTRAoEBEglaFzsDAZ0JADU2Ub4BNcsBCQogKjQvEDYQsgEcmwEKASAAAJQBBcwBBbwBBSkAPAAsFAEasxbkCQFEAQClAkOJFQABOaMVAAHNCgAFPhdeEzsAKwCZC6IOmQMTAhNCHUcDCqEBKqECggGFAoYC5QG6A80B0wJZLyTgAniYA5ACwAG6AjzqAg=="],"再":[1000,"BxsKCgQEBAzNF6YJKwCRAVz1AokBFg1uGUMHAZ8IADE6UcIBM88BCwoiKjQrEDISwgEanwEIASIAAJgBBdgBB8ABBSUARAAoFgEagxLqCAFEuQJDLwABkwoABTYVYhFDACcAuwTkBKUZALEBdAAAcC+YAT85HQofVwCPHADJBbADtREAATuzEQABpAO1EQABObMRAMEH+AKJAgABsQiHAgCzDLYIgRcAxQF6AABMG3ArgAEzORkGDzoPKwCjGgA="],"写":[1000,"CBYfDAsEDxAEpQy4Cg4RThlbBi0iDjU2owFGtwFGqwEfPSUAiwFLowJyLA6EAR41CF9JIDxQsAFMxgE4tAERQMEN+wSdAVKtAn8SCU4PPwEWwQFuuwKWAdUBYytWIeYBJYcBAgAeIi4vEC4S+gEghwEKBSJkA4QCDeABBzEARABECiEOSB58zAFctgIZuAEpwAMAAEQZbCl0MzUVBg82DysA1w8AATqxDADDA6EEAABIHXQteDU5Fw4fWwC7EgAfPJkPAJ0H1AIBOcsPAAE6zRH4BbUBVr0ClQESCUoHNwMyI5oBXaIBVUchMw4gLFB4RHQRKocVYlBzFrEBdnNPGy4Peg1iEBcaHiJEPEESVBiEAV5EfA9G2RZfATuvFgABPA=="],"军":[1000,"CAsMFwsLDw8EvRK+BwITPhtPAwH5BwAHOhViDzMAMwAB9AjNCKsBAABIG2gpdC8xFwYPMg8rAN8SAB884Q8AqwakBRIRVhFXDD0cOj3mAb0BhgLTAYICxwFjSSkAkwFBkwKAATQMoAEaOQSPAT9QNswBmAHYAawB1AGyAawBnAE5PJ0OwwcAAEwbcC14NTUXDh9XAL8bACM6oRgArwKMBwAATBtsKXgxNRkOH1cAkxUAHzz1EQCpBIoDsQFUuQKTARYJRgk7ASYhelmCAVk7HzcOGCwwdCx2DSj/FVxQawKpAWZvTxsqEXILXg4bGBYiRDo9EnAkiAGoARtexRdZATubFwABPA=="],"农":[1000,"CQ4IDQkODwwPBJ0S1AwKEUoZRwKGAYUChgOzA+oD5QLWBJUC0wJlMxiUA54BsAW6A4AEugSNAdICpwLNBwITRhtDAwFLgwIAAXYBIqESSiITVxJiH9oCV4YDVb8BHxMWdCT4AVz4AWTQAVpFHtcQtQdsEPgCQtADWPkBLhkbngExsgSrAccCW3myBj0TAZkF1wErZTYgKwpFOi0fCdMBlgFYHjQgARgB4gTtBtAERPMBnAKTA7gDvQLcBOkBgQNLCxFeAZoBNSsv4gJckgSCAvYC1ALiAawDN4YC2wmAASxxGp8BYl+KAS1+A1oiBjo5InQkwAGWAR1uyRRVrQFSpQKNARYLSgM/ATofwgFZzgFXRx83ECwmhAFygAF0JSSdAQABOY8WAAE6"],"冬":[1000,"BgQODgwNDb0KkguNDAABOd8MAPkLOisAyQFYsQKRARYNTglPAZYDyQKeC9MD/wdvHyDcBFyICJwCiAbwAs8JsAGcAZ0BkAT7AawFuQGgBn2pAyEHFVYFhgE/HzGiBECmB+YBwgXWAscB7gH1AfkFwAINqAM59AFHYEkONV4ZQwxKIo4CXOoCXNMBJqcEwQLkAxG0BUHQA0+QAlNwSwo5YhVLCpYBOqYEhAHWBX6fAy7hBMgLtQM9Dg86DU8EmgGHAdIDkwK2BO8BtwJPKxiEAlzsA4YCjAOqAg=="],"况":[1000,"BhUEKgwiDP0L8gsBQK0CP6kLAIEBTqkCbRINQhE7AwGzBQAFggEfWwAnAAHkBd8LAAHNBQAHdh1fACcAecgBkQ4AATePDgD/Cc8CJAAoCh0cFBYwKFxUrAGsAbACpgLxAegBSQs6RZ4BuQGmAcEBlgGvAW6BARMbGisqVwUhBCEgQShNHF0HPQI9ZkNnADIAOjIHMBxmAJwBKmYrECYOXgo/AgEsAABIAFwAK7AI6AEdnAJVlAFbGFE6N3YJRxYeNpoBeMIBalsm7RKhBf0BAAATAB8BCwGDBgAVKBFRAPEBAFAAeAIdAhwAGAoJEBAQJGIsggEZQDUADb8CQAkgGwETABlaJfYBEecBAKcCAH4AhgEcLjYBMOcE5AaRAgASzQGKAcMCrgL/AYoEvwGPA0sXHtACVrgDzgH4AfYBaK4C"],"准":[1000,"CgwOCQQLCwsLDCuFE54NwAEr3AFhWF0GUU4xegE7HgA4Tnh6bkMmkwFBDg86FU8CUocBlgLHAoIDwwL7AYEBMxKQAWz8Af4BxAGMApABggItbiX9DQAFbiNfACcAAeAKdW61ASUvALkHAQH9CfsBAAH+CdUH2wgAAEgdaCt4MTEZCh9fAPcPAAE80QwAFaIEAABEG2wrcDE1Fw4fWwC7DgABPKELALUBiAQAAEQbbCtwMTUXDh9bALsOAAE8oQsAmQKQBAAARBtoK3gxMRcOH1cAuw8AATyRDACPF6wC5AEflAJbjAFbFFM6NXILSxgaOJIBeroBblsmlQH1CCQAIAwdIBQSHCI0QmR4nAHMAfgBugK5AeIBSQUyVY4B1QGKAeEBggHLAVqVARMfFjEiXwElBB8cRTBPHF0HOwI7aklnADIAPjYDLBhkBKABKmYrDiYOWgw7AgEsAABAAFgA"],"凡":[1000,"BAQRJAzFCOwL7QwAATvrDABrPAESAS61Aj8vAAGvBABzKvEBcu0B6gHfAfYCzQGXAlUzGuQClAHoAtoCgAH+AgHOAaEMtAQrAKEBVsUCjQEWC1IPQwMBzwoAHzQZYQCNAgBcAIwBACECGAIkCgkODBAsXDB+FTw1AA2xAkQLMBcBFwAbaiWWAhH7AQC/AgCKAQCeAR42QgE0ywiACJwCMeACebgBdyxlMkF+D1MeIkjOAaABigKSAXs0"],"凶":[1000,"BgsIDwsED9UE/Ak5EQHHCSkAb0nLAmIkEngiNQg7RwHOCZkDTAIVQhtPBQFH/wEAAXYBItUUsgEOD0oPTwR+pQH+AucC+gPnAvIExQL7AoEBMxbMAo4BtATaAtAD+gLYAv4CcbAB+QiXAgITPh1LBQH1CgAJOhViETMAMwAB+AuBAYEKATn3FgABOp0DjAvwA68BxAW9AtgDlQKMAuMBZKkBGmV6FV8iPnaiAoQChgOQAroDggLKA+wBzwFe"],"出":[1000,"CQsLCwsHCwsEBJkFtgQ9EQGPBB0AY0+rAmogDmwmLQZDPwGOBKkDagIRRhdbBQGpAQYALgBmAF8AAXYBdokDqgU5EQHzAx0AY02nAmQgEmwiLQZDOwHyA6UDZAIRQhdfBQGnAQYAKgBqAFsAAXYBdr0MlgECEz4bSwUB/QuDAgABzAzZDMUBAhNCGUcFAfEEAAU+E1oNMwAzAAHmBdkEwQYCET4bSwMBvQUABzoTXg0vADMAAbIGkQHZBAE7/xUAATy1FMAGATnXEgABOg=="],"分":[1000,"BRENDR4EkRXsDBIVSjEvGxM+aJcB/AKbApgE4wHZAkELFVIHigE3HyXqA44B0gTEA5cBygIpDOsEWw4NPg9LBH6PAaYDtwK+BJcC6wJjJxi0AnT4A7QC7ALQAmWaAe0DnwYSZU7TAa4B2QHGAtMBigTFAYMDWS8gqAN2/AOCAvQBiAJU+gENbp0JAJ0BUrUCfxIJSg8/ARLlAVLrAnrtAVsrTifmASGLAQAAHCIyKxAuEvoBIHsIBSJgA/gBCdwBBS0AaAA1FEQeYOQBROgCEdwBjQEAATuvEQAjPA=="],"切":[1000,"BwgKDgshDgTRCN4MAhM6FzsDAVGPAgABdgEiP5cLZBj0AmjQA4YB9QFIJRlqK8ICiQGKA58B2wFVZa4LRREBjwrnATdZQjQrAEsuMxsJ/wGSAWQmNCYBGAHYCfkF7wIAAIABI6wBMUUbAA0uEx8DqwyVAS8wuQl0hRCgA6EBWr0ChQEWC04PQwMG+wEinwMyyQJC9QFenwE7JVY18gExkwEABCAaNCsQJhLaASB7CAkkWAHYAQvAAQctAEAAQAwlFFQqdO4CQN4EEZQDrwYAEv0BWrEDvgHlAt4CnwKqBNUBnwNLLyToAkzkA+ABqAKmAqQB4gJInAMN5AHhCQABO98PACM8"],"刑":[1000,"BgsLBw0LGdUB7guhDQC1AXIAAEQZaCt4MzETDh9bAJsQAGfJBNUOALEBegAAPBtoLWwxKRcGH1sAuxEAtQvABYECAAHRDAAFciNjACcAlwf8DIECAAG/BQCFAS6JApYB+wGyAt8BiwJXMxaAAoAB8AGsAkzQAgGwAdkOsgWNAxUGEz4dSwMB6wgABzYTWg8zAC8AkQbuCpkDFwYTQh1HAwHvCwAzNlGyATO/AQsKIiYyKxIuEqoBGI8BCAEgAACIAQXAAQWoAQUdADwALBYBGA=="],"则":[1000,"BRkLEQwVoR3oDAYTQhtHAwGLDAA1MlGuATG3AQcGHiIyLxAqEqIBGoMBCAEgAACAAQOwAQecAQMhADgAKBIBGAHKDPsC3wECEzobSwMBlQgABzoVVg8rADMAAYwJpwjfAQoRRhlDAgbNAR7ZAmqdAu4B6QGqA70B1wJNMySgAlLwAsIBzAHsAVyoAhTsAgHgAe0B3QaQAjvUAoUBsAF/MGcyQ3oPSxoiTsoBrAGGAqABfzrfBowJpQI/oQgAhQFSpQJ1EglKDz8FAdEHAAV2IVcAJwABhAjfCAAB9QcAB24hXwAjAAHaCA=="],"初":[1000,"CQ0gBAsMCAwQBJ0VnAsW7wFWnQOmAdkCogKdAsID3QHLAlE3INwCZqwDtALgAZADaNwDFZAC0QcKoQFYuQKDASoXfwcG9QEelwMqwwI+8QFWnQE/I1I16gEviwEAACIWMCcSLhLSASB3CgUmVAPYAQ28AQUtADwAQAolElAqZOYCPNQEDYoDjQEAATnfDgAjOukBxwQOC1IJMwpiM/oBYXcfMxxkLtgBkgFdUOsHxgXQAR2AAlN4VxBJPjNuCUcWFjR6bqIBZk8k+QPrDQAHNhVeEUMAKwABigeJAnQnb/wBHcACU7QBVzRNKjVqDUcSLjTSAXL2AWxrJLkCrAS1AVKpAo0BGgtOBUcDigGRAcoDqwK6BI0CrwJfMxjMAVKIA9AB2ALqAYwC7gFJbIkBAAE7twoAIzw="],"删":[1000,"CRkLGhoQBBAECuEd8gwGFUIbRwMBowwAMS5LmgEvqwEJBhwiMCcQJhKSARZ3CAEiAAB0A6ABB4wBAx0ANAAkEgEUAeQMwwGRAgYTPhtLAwH9BwAHNhVSDSsAKwAB9AiXDoYBgQFMuQJ3Lhl/CwHxCgAvLkWGASmXAQcCGB4qHw4iDnYSZwYBIAAAXAOEAQNwAxkAMAAgEgEWAboLsQgAfUy9AncSCV4VPwUBqQsALyZFhgEnlwEHAhgWKhsKJhByFGMGASAAAFgDfAFwAxkASAABJAHyC7cNFAEqlQI9LwAB/QQAfxaZAl6dAsoBiQK3AXFDFKgBmAGUAd4CIPICAbgBAf4E/QUAATmPBQABOvUHFAEqjQI9LwABpQYAfRr7AWbtAdIB0wG/AVU/FLABdKABmgIswgIBrAEBqAb1BQABOYsFAAE65QahBAAAVCV0OS0bCh9TANMTAB883REA"],"判":[1000,"BxkLDwwMCwvJHe4MBhU+G0sDAZUMADUyUbIBM78BCQYeJjQrEC4SogEckwEIASAAAIgBA7wBBaQBBSEAOAAoFAEUAdgMmwPTAQYTPh1LBQHJCAAHOhVaDS8AMwABwgnvB6wBBhM2HUsDAbUGAtMB0gHbAvoDjQLPA18rGvQCaKgDhgK0AcwCAcoBAYIHvQnhAQ4NShM/AnJjngLPAYcBSzsSODx8nAGAAbABOVS/DAXIAUHsAYMBZHUEWT43bgM7GgpGcpoBlgGSAUs6nQ6xBgAARBtsJ3QzLRUOH1MAixEAHzqRDgAx/gMAAEAZZCtsLy0VCh9TAIMPAB86mQwA"],"利":[1000,"BwsOCgwICxnpAaAI5QwAtQF6AABIG2wrdDMxFw4fWwDjDwCRDaQF0QKRARoLagFLDtoBIdoER5YFNcsCCw8g6AEW6ANE0ANMjANSmwXDBKECAAEfsgH5AY4FtQOzA6EBMxrsAXKMA5gCsAK0ApkDLfwBNbwCc6QBbyxbMjduC0cYIkDCAZQB7gGMAXMyPZwFAdMMAAM2FV4PQwAnAAHYDKUKJI0DFQYTPh1HAwHvCAAHPhVaDzMAKwDhBvAKkQMVBhVCHUcDAe8LADEyUbIBM78BCQYeKjIrEi4SpgEYjwEIASAAAIgBBbwBBagBBR0AQAAsFgEY"],"别":[1000,"CRkLDQoEBAQdD8Ud0AwGFUIbRwMB7wsAMzZTsgExvwELCiAmMisSLhKqARiPAQoBHgAAiAEFwAEFqAEFHQA8ACwWARgBsAyTA6UBBhM+G0sDAesIAAc+FVoRLwAvAAHoCccGKI0BTLkCdQ4JVhU3AwH3AwAFShFeDysAJwAB7gSjCkCtAj83AAHTBAAFKhVeET8AJwABggWRC9sDATuHCgABPI0K3AMBO/8JAAE86QrDBgE72w0AIzytDACVAU6pAnsSC0oLOwMOzwFGpQJutQFTI0YfygEfbwAAHhYuJxAiELYBGl8GBSJEA7wBB6QBBSUAZAApFkwiaN4CGagCzwPwAQIROhtDAQ6PAVapAtIBmQKGA/MBvwJbNyCMAlzIAvwBpAGkAkC2AgmYAQ=="],"到":[1000,"CRcJGQsMDAcLC8UL1AoOE3ITYxJ1Dlo9qgKZAdoCkQGfATUDGJ0BAApBUk8vC6cBtAEAAFQKEQRkIsgBcsABgAGcAXgtLrMF1wOUAQKQBBKgBRzpAhAJI5oCG+IGVesDKfUZiAYGFUIbRwMB+wsAMzJPqgExtwEJBiAmMCcSJhCiARp/BgEgAAB8A7ABB5QBAyEANAAoFAEaAbgM3wKxAQYTPhtLAwHJCAAHNhNaDzMALwABwgmjE5ULlAEK1AMm3AQ2rAVA6QIiER/iAjnaB5UBowVZHiU/CfUJggvsATOoAnWUAXMcXTY9bg1DHBJEpgGaAdoBjAFvMBejAwYVOhtLAwGpBf8BGwGOBtUGpQEAAEAbcCl0MSkZCh9XAO8OAB888QsAsQKGCAAASBtoK3gxMRcKH18AuxAAHzy5DQA="],"制":[1000,"CAsKDAoZDQsZlQmEDYkDFQITOh1LBQGbDQALPhdaDysAMwCPCIwJyQ4AuQF0AABwLaABQUEdDh9XAMsRAMUDkgWBAzkKET4VPwJqhQGqAusBqwFPOxBURJQBqAF4xAEzqwHNCgCxAXIAAHQtoAFBPR0OH1sA3w0AtQu3BCcAhQFOzQJ7DgliFzcDAc0DADMmS4oBK5MBBwIcDjIfEhoOXhZPBgEgAAB0A4QBAxkAPAABIL8MlAQBOgEAjQI50QsAATvjCwAB+wQABToTXg0zACcA/RH6C4UDFwYTPhtHAwHtCAAHPhdWDSsALwDNBewKjQMVBhNCHUcDAfcLADMuT6IBMa8BBwYeJjAnEiYOlgEaewYBIgAAdAOoAQeMAQMdADgAJBQBFg=="],"前":[1000,"CQsLGxkMDA0EBKEBlAqtGADFAX4AAEwbcC2AATU5Fw4dWwDTGwDxELMBjQMVAhNCHUsDAZ8GAAc6FV4LLwArAJ8G+gYnAIUBUtECfRIJXhc7AwGjBwAvLkuWASujAQcCHBouHxAiDnYUZwgBHgAAWAOAAQN0AR0ALAAgEgEU9Qy0CI0DFQIVPhtHAwHrBwAzMk2uAS27AQkGHCYuJxAuDp4BGIcBBgEiAACAAQOwAQekAQMhADQAKBQBFpcE5AyhAz0SJYMBAkIv0gFv5gFray1PAEw4oAGSAZQBlAHbDDjcASGUAlmAAWEQU0I3cgtHGhI4hgF8sgFyWyifA+sEAUIBAI0CQfkGAAE5iwcAAb0IAAc2FV4PNwAnAHn6BpUIAAE5kwgAAf8BlQgAATuTCAA="],"剥":[1000,"CxkLDQsMFgkMDAQEyR3wDAYTQh1HAwGVDAAzLk+mAS+zAQcCHCYwJxImEJYBGHsKAR4AAHgDpAEFjAEDHQA4ACQSARYB1gy3AsMBBhM6GUsFAecIAAc6FVYPLwAzAAHgCZMCgwYKCU4POwhGI+IBX4ICY38rKxJkOswBkAG0AY4BNTDvDv0EaBbkAlK8A27tAToZGZIBObYDrQGjAmcGJTcRnQ/+BwAAPBtkJ2gzLRUCDzYPKwCPEgAfPL0PAKsFqQcALypNlgEzlwEHAhwSMh8OHhByGGMGARwAAFQBdAFsAxkAKAAgDgEUAaAH+QEAwQLSBIUBSJkCcxILOgkvAzejBIMCAEnqBOMK1wXAASnoAVdsWwxJPi9mBT8YDjRucpYBbEsk6QfDArACI5gDW+gBX2BZEj1mFVMSSjqqAogB1gJ6kwEqsQSgBgE5jwsAIzrVC6ICATmbDAAjOg=="],"剪":[1000,"DAQECRwEDQsLGRoLC/kN1gYBOZsIAAE6mQjGAQE7mwgAATzxCeMEYrMBygPrAc4FjQHnAyUPIPAETMQFiAJx4AHRCwCZAUypAnkSCUoPPwEmrQHCAfcBfy1OG9oBHXsAABweNC8OKhLaARpzBgEiVAPwAQfUAQctAGQANRJUHpQB6AEpogGNAQABOcsXACM6tQR4AAM+E1oPMwAnAAHUBQE+AQCNAj2tBwABOb8HAOkC5gO4AQ3gATlkQwRDRiluC0MYGjiuAYABYybZDicODUYVQwJKK+IBXXMnZwBIOIwBoAExPq0HmQMGFT4XQwMBmwQAMS5HogEppwEHBhgeKiMMJg6KARZzBgEeAABwA5gBA4QBAxkANAAcEAEWAd4E2wsvhQFOyQJ5DgleFzsDAdMDAC0qR5IBJ58BBwIaFiofDh4OchRfCAEcAACMAQOkAQUhACwAHBIBEgGaBKkIBgYTPhtLAwGzAwAHNhNaDy8AKwABqATZCIoCAABEG3ApcDM1FQofVwC7GwAjPLEYAA=="],"力":[1000,"AwQhEoUDjAm5FwABN5cXAL0VOCsApQFavQKDARYLThFDAwrZAS77Ak6rAm7HAUsnUi32AS2bAQAAICY2KxA6FJICIosBCgUkcAOQAg3wAQc1AEAARAwhDjwcVL4BQKoCMPgCowvQBbUDFQYTPh9DAwavARbTAlrBAs4BpwKCA48C3gTxAbsDZS8k2AOGAcwEsgLAAtgCfPwCFJoD"],"办":[1000,"BRASIQQM2QbIByyJAVbVAaoBkQFTJzIZhgEXagQfFiYeND49GmgizAGEAZwBtgEZZOEJqAUGFTobRwMGpQEaxwJWvQLCAa0C5gKVAroE/QGbA2szILgDjgGgBMACqALiAnj8AhSOAwHOAdEIwQOhAVi9AoUBFgtKD0MBDukBQpEDVrkCftEBUyleMfYBK58BAAAiHjAvEjISjgIghwEMASRsBYwCC+gBCTEARABIDCUSRBxozAFYugI4jgMR5AGRAQABO/sTACM8wRaRAugBR5QCmQF8jQEIcUpDfgdDIgBWergBvgGuAWdE"],"功":[1000,"Bh8LEgQLBK0amAmhAVaxAn8qGXcFEu0BNokDUqcCdr0BRylSLeoBLY8BAgAgGjIvECoS6gEedwgFJlwD6AELzAEHLQBAAEQMJRBQJnSsAkzkAxWyAsMZuwaYARSkBFa8BXTtAkAZHYICQ+IFtwH3A28OJT8N3RKoCwITPhtHBQKzARLZAk6/ArIBpwLOAocCkgTpAYsDYS8inAOAAYQEpgKUAtQCbPoCEKADAeIB3wmNAgG3B4cCJwHgB70FdAAARBtsJ3AxMRkOH1sA4wsAHzztCACJEdUBATmHDwAjOg=="],"加":[1000,"BgQNBBAfDakTkgGBCAABO/8HAPUG4gknAJkBWNUChQESDWIVQwcB/QkAB0YVZhMvACcAzxisCtEMAAE5qwwA9QTkA6EDEQYVNhtLBQKnARbrAlbvAsYB6QLqAtECowKRAT8eqALAAbgCugOEAdQDFNQDwQbNAScAnQFYtQKBASYZewkK/wEmlwNGqwJiuwFDKVIr5gEtgwEAACAaNCMQKhDWAR5zCgUkVAPQAQm8AQcpAEQAPAwhEEgkYKwCOPADpQWqAwFCAQCVAkH9BgABO48HAAG1CgAHNhdeETcALwA="],"动":[1000,"CBgJIBEEDAsLgQrgBg4TahlnDm0SPkWyAaEB2gGrAeIBnwFnOwsYsQEADkVeVz8LmwHCAQAAWA4RCFQ2qAGgAZwBuAGEAa4BHULXBKUFiAEG2AMcyAQqsQIWCR/aASPWBW+vAzm1F8YImQFStQJ/FgtKDUMDCo0CJpkDOqUCXrUBQyVKLdoBK3sAACAWMCcSJg62ARxrCAUmTAPAAQmgAQUpADgAPAwhDkQkXJ4CNPIDDdwCiwS6AwYTOhtLBQLhARadA2r5Ao4CzwLyA6UCjwN1Nx7cAoABsAOsAuQB2AJUgAMIqgMB5gHVCM8DATvvDQAjPMsDhwTIAVHoAZ0BZI0BAm1KQXoDQyAIVFq6AZYBtAFTRLkDtAMAAEQbbCt0MTEXDh9XAO8NAB888QoAG64EAABIG2QpeDExFQofWwDfCgAfOtkHAA=="],"助":[1000,"CQQRCQkEBAQgDIEOhgndDQABObcNAPkEpgSZAxUCEz4dRwUC2QEWlQN+8wKeAskClgSZAq8DdTci/AJ80AOkAvQB0gJk9gIMngPDD1wBRKUCQy8AAb0KAAlyI1sAIwC9B+wKJwCVAVC5AnkOC14XOwUB7wj3AR3jBuIJ7QcAATnrBwAB2QLtBwABO+sHAAHhAu0HAAE56wcArRaIBCsAnQFUsQJ9FgtODz8DCu0BLoEDSqECZrkBRydOL+oBKYMBAAAeGjQrDi4Q3gEgcwoBJFgD5AELyAEFLQA4AEAKJRBMImCmAkTcA98ZowV8CIwDIoQENMgEPK0CIBEfrgI1wgaRAa8EVRolQwk="],"势":[1000,"CgoXDAwdBBAOHATVDOALAABsK5ABPz0dDh9bAKsMAB861QkAN4QCDil/BwG7BgAzLkmWASubAQcCGhouHw4eEHYUYwgBIAAAWAN8A3ADGQBEAAEkAfwGxQf1A5gCGfgCU+QBV1hVDjlaF0cMRjyeAnzCAnCPASafDV2QAQj4AzL8BD7RAiQRH+oBK6YFdcsDRQYTLhUbA/UU8AOVAUyhAncOB0oPNwMCXyzTAWipAVUlFAccBA0OHCA4ThkmMQUrxQE0ISArGxMeFXIDigEcLxaSAT6aAd4BOpQCA5QBrQEAATmnCgAjOvEGgAICEzYbQwMGeR7pAW7TAfIBvQGyA6UB0wJBMyDsAlyEA9wBoAGCAiSmAgWkAaMBkwgaK38AMnvqAd8BlgO9AYYFlwHTAzUfHqwDPrwEqgHkAswBuAHsASmAAYUKvwGZAU6pAnsqF3MDLr8BzgGLAocBMVIb0gEZfwAAHB4uJw4qENIBGnMKASJUA+gBCcgBBy0AZAA1FEAWdIABYMYBHXaZAQABOdcWACM6"],"勾":[1000,"BgoaDCIEDN0EwAKMAQakAxaMBCDIBCitAhQJIcICKcIHc8MEN9EJ0gYOE3YTXxRxFFJP+gHHAaYCzwG+AsEBmwFJBxCBAQAOP1JBLwunAaoBAAAwBDwGOAwNBmxA+AHGAewB4AHAAdYBOVIh0AMOEUoVRwLKAfkBzgSZA9sChQEvFLABaNwCmAKwAsgCaa4B/RDRAqEBWLkCgwESC1IPQwMO8QE+sQNa3wJ68QFTLV41ggIzqwECACAiNDMSIg6qARbKARhjBgkkdAWsAg2AAgk1AEgASAwpFEQgcOgBUOYCPLIDEeoBcQABO7MTADU84QfDBPwBT7QCnwGYAZMBHHU+SXYLSyAGWKoByAHiAbwBf0Q="],"勿":[1000,"BQQhDAoL+QeSCo0TAAE3vxMAgRM4KwChAVq5AoUBFglOET8DFvMBRqsDas8CigHfAU8tXjX+AS2fAQAAICI0KxA2FIoCIosBCgUmbAWMAg3sAQktAEQATA4pEkwgeNoBYNICQKoD7xDqBLEDPwoRRhdDAuIBoQKeBbUDiwOFATMS2AFskAOmAtQC4ALZBLsBnQIAAR+6Ad0CqgbLBP8EywE3GuwCjgGwBPACgAOkA60H2gGlAgABH1atAroDjQT6Ba0DvwSfATMa7AOmAaAFvAOMA44E"],"化":[1000,"BCEPDA2xD+wMmQMVAhNCH0cFAa8LAClgI5kBAN0DAKgBAPABAjUCKAQoDBEMHBpMoAEpZjEAEacCUA00GwETACGOASeCAw/zAgDvAwC2AQDSAR5WTgFCpQrgCdkChwEWDUYBQwyyAWvqA+cB1gTlAZ4FywHnAk8nGsgCXPgE7AG8BIIC1AOGAssSlwF1TJECMwoNOhEzAwGBCQADQhNeDy8AMwDRA6IOrQNLDg9KFUMCogHFAaID4wLiA6MCgwJtOxLUAXygA84C6AKEAw=="],"北":[1000,"BQQLCyIMkQKmCOEJAAE5uwkAsQjgBJEDFQITOh1LBQHjDAAHPhdeDy8AMwDPCYIDcAygA0KQBFyVAjIRG74BOZ4EowHnAmEOJz8JoQ+SDJEDFwITPh1HBQGRCwAjSB+BAQDtAgCMAQC8AQIpAiACJAoRDgwQLFgwdhk+NQARpQJICywXARUAHXohygINtwIAkwMAngEAtgEcRkgBOrEJsAnZAnkyIWsWfjn6AosBtgOHAecBNycWvAFG/AKwAdgCtgE="],"匣":[1000,"CQgLCwsHDQQEDa0Dsgy1AkMvAAF1AAB+AIMBAAF2xQExQREB4QshAGNLrwJkIBBsJC0IRz8B4AvhF7sKAABIG3AvfDExGQ4fVwDbGAABPJ0VAFXaDAAAQBdkKXQxMRUOH1sAvxcAATq1FADvBusKAAVuH2MAKwABhgmBAgDdBACVAVDFAnsSC1oVOwUBtwUABUYTZg0rACcAAbQGlQGLBQE7tw4AATy5DsICATm3DgABOn3jAwAFOhVeETMAKwAB3AYBPgEAkQI9qQ0AATu7DQA="],"区":[1000,"BggLCwsPDa0Dsgy5AkMvAAF1AAB+AIcBAAF2yQExQREB4QshAGdLrwJkIBBsJi0GRz8B4AvhF7sKAABIG3AvfDExGQ4fVwDbGAABPJ0VAFXaDAAAQBdkKXQxMRUOH1sAvxcAATq1FACPD7cCyAOBAZAF6wGwA8kBgAKlAWB3FkV2DVMYWk6mArgB7gLEAY4DvgGKA64BpwFGqQ88Dg9SE0cG6gHnAd4EgwO+BacC8wJpKxzAAnKIBdgCuASoA80B7gE="],"十":[1000,"AgsLwQ6EDakDFQYTOiFTBQGTDQAHQhtiETMAMwCPDcoI8RcA2QGIAQAATCF4L4QBNzkZDh9XALsbAA=="],"升":[1000,"BAsLDQ+VFPwMmQMXBhM6HUsFAZENAAk6GV4RNwAzAPMS7Ae1GADNAYABAABIH3ArfDc5FQofXwDbGwCdDtwGvQKBAS4XlwEW3gEn1gRTkgVDwwIVFyToARjkA0rUA1SMA1iLBaEBhQIAAbcEAHEu5wGCAd0B9gHRAY4DtQGrAksrGqgCauQC6gHAAf4BRJICAY4B"],"午":[1000,"BAcMCwzJDsAKjQIAAa8LAAd2I2cAKwCnB9wLgRAAyQGAAQAATB10LYQBNTUXBg82DysA0xMA8wWhBP0XANUBhAEAAEwdeC+AATU5GQofXwC7GwDRBvQHsQNBChFGF0MCqgHpAfYDgQOnAn03FJgBYpgCigLsAbQC"],"半":[1000,"BQwMCwsMnQW4DPABP6wChwGMAX8YZ0I/eglLHg5MmgGoAc4BngFjPMsDiwiJGADVAYQBAABMHYABL4gBNTUbAg86DysA0xsA2QGKBLkUANEBfgAASB14K4ABNTUXCh9fAOsXAP0K2AWdAxUGEzodSwUBow0AB0IbXhEvADcAnQnuDZ0DWQ4PUhM7BJoBef4C3wG7AU07FFxAvAGqAbgBwgE="],"单":[1000,"CAQEDQ0LBwsM9RikBwE7yxIAATzNEscCATvLEgABPPkQhgWVAVLFAn0SC1YTOwUBkQUAB0oVYhEvACcAAZQGixD3BQAFOhVeDzcAKwABpAYBQgEAnQJBlREAATuvEQDlEIYDDg1KEUMGlgFd7gKxAacBOTcWeEycAugBcXrLBIEOAAd2I2cAJwAB+AqJAgDBCqUGAABQHXQthAE3ORcOH1cA9xsAIzy1GADDEcYK5AEllAJhjAFjFFU6N3oNSxoSOpYBggG2AXhbKg=="],"卖":[1000,"CQ8MDA0PCwQHC+kZ2gi1AVa5ApUBFglCBz8BOim6AWXKAVtXITMMNDB0fmh8ISyrFfUCiAIF5AIx0AFFVEcSN2IXSwxGKPoBXqYCVHsYuQKSAoQCBdgCL9ABQUxFEjdaF08MQij2AViaAlJ7FpULjQWQAyWgBGvMAm+UAWUES2ohWw5aNqoCeN4CduYCZJsBKLUCpgUGEToNTwIm/wGCAvsCggSFAsIGnwHfBCMTIrAELvQFqgHMA4gCyAGEAwGKAsUKuQMAAFAdeC+EATU1GQ4fVwDfGwAjPJ0YAM0BpgUBO/cYACM84Q+gBAITPhtHAwGPBI8CAAHYBOkKewAATB14LYQBNTUXDh9bALMXAB88/RMA"],"南":[1000,"CQ0bCwwHCwcKCrUGbQAFOhdiETcAKwAB2gkBRAEAoQJD6RMAATmDFAC9EjqNAVLRAn8SC1oVOwMBxQcAMzZPtgExxwEJBiAmMisQMg6mARqXAQgBIgAAjAEFvAEFrAEFKQA4ACwWARgBigjRAbwDAABMHXgtgAE1ORcOH1sA+xoAIzzFFwDDA9cDCg1KFT8CTjniAY0BbzlTADAwZHxcgAElNn+eBQITRh1HAwGlBIcCAAHyBIsEvQWsASHEAVNQTwpFQiduATcYCkaWAZoBTzLBBpsIAgVyH2MAIwABiAaBAgDZBMcBAABwK6ABPT0bDh9XAI8PAB86nQwAiQGWAwAAZCWQATk5GwofVwDfDQAfOpELAA=="],"占":[1000,"BQcLDQ0E+Q2KDaUDFQITQh1LBQGJB48CAIkBtATFCQDZAYoBAABMH3wxjAE5NRUOH18Asw0AywnZAwFAAQCpAj/dEAABOfMQAAGDBgAHPhNmETsAKwCFEuwGIwCVAVLRAn0SDVoVOwcB4wUABVIVZg0vACcA9xDYAY0SAAE5ixIA"],"卦":[1000,"CAoKBwcKDAsMlQLWCrELALEBbgAAbCuUAT9BGwofWwCXDgCHAckC9QwAsQFyAABwLZwBPz0dCh9bAOMPAOUG8AWNAxECEzoZQwUBiQWHAgABP4kDEQITOhc/AwHLBYcCHb8G3AP9CwCxAXAAAGwrmAFBQR0OH1MA6w4AW9EDiAEMsAMqrAQ++ARGxQIkER22Ajn2BpcB4wRbFiU7C6URkg6ZAxUGEzofSwUBow0ABz4ZXhMzADMAiQKMCbACLZADbeQBc1BhIkNuE08UPkqSApwBygKMAZMBLg=="],"卯":[1000,"CAQKGwwRCg0J/RvGCwE77wgAATyXAU6xAk0vAAGxDAAFNhNeET8AJwAB3gydCACFAVLVAn8SC1oVOwMB2QcAMzJNogEvswEJAiAiMicQHg6SARp3CgEeAABsA5wBBYwBAx0ANAAgFAEUAZ4IpwpEMh+TARqKAR2GA0GyAzXTAREXILwBIJQDYOQCaG0q6QH/AgYTOhtHBQHrAwCNAW6JAp4C6QGKBL8BmwNFIx7YAky4A74B9AHgAVz6AQGIAQG2BOsEcAoNRhFHAQF/BgBiAHcAGwAB5AHFAYUBPRMB+QbjAStZMCA9WkkvB4cBigFUGCwcARoBwgZTjwdsEoADQuQDXPkBMB0drgEv1gSrAdsCWQ=="],"却":[1000,"CRgJDAcKChsKBJ0L3gUOD2oZZxJxEEY52gGLAf4BkQGSAoEBfzEDFK0BAA5FXlc/CZsBwAEAAFgOGQZkLNgBiAHEAZ4BpAGYAS049wXDBJgBBvwDHvgELMkCFgkf8gEljgZx0wM5wQjqA+wBSaAClwGEAYsBEHFGQ3oLSx4AVooBvAHKAbABa0ARtAgCFUYbRwUBhwb/AQAB1gaRB7MFAAB0L6ABQUEdDh9bAN8PAB863QwATaAEAABwK6ABQUEfDh9bAIMOAB86jQsAlQ3CAYkBUtECfRILXhM7BQGBCAAzKk2qAS+vAQkGICYyIxAiDpYBGncKARwAAHADoAEDjAEDHQA0ACQUARIBxgiPCE6tAk0vAAGxDAADMhVeEz8AJwAB4AytCQABO6MIAAE8"],"历":[1000,"BRMeBBALqRPICgYTNhlLAwGnAQKJATKjAqIBnQLCAokCogTdAZ8DUysg5AJc1APkAZACggKIAZICLJQCAYYBAewBgQmTA5kBUrkCfRYNSg1DARKHAkqJA37zAVstTifeASd/AAAgGjIrDi4S0gEcbwgFIlAB2AEJwAEFLQBoADEWQCBo8AFEggMRgAJtAAE73xEAIzyrA6YEATS9AkczAAGVBACDASKnAooBpQKeApMC9wFzOxTkAZ4B2AHqAkD+AgG+AQGYBJkWeAAASBtwLXQxNRUOH1sAsxcAATqFFAA="],"厉":[1000,"BhAMBAsfDKkE/gsBFAE2sQJJLwABiQQAhQEirQJuswLuAaUC0wF9PxS8AaoBqAH8AjSQAwHAAWWMBMEUAMkBfgAASB1wLYABMTkZBg82DysAixgA1QmhBcEKAAE5vwoApwfwA70RAMkBfAAASB10K3w1ORUOH1sA6xQA7RD7AisAnQFSrQJ9Jhd7BRq/AV7FApIB4QFjKVIl7gEjjwEAABwiMisQMhCSAiCPAQwFJGwFmAIN8AEHMQBAAEgKJQw0FlyIAUjKATz8AcMJrgSlAgAq+wGaAaUDqgLXAvoDiQKLA1kvHswCXKgDkAL0AdwCgAGYAw=="],"压":[1000,"BgwHDAsQDP0U5gT0ASmwAmmYAWckVzY7cgtLFh4+qgGKAd4BgAFjLoMBzgUCEz4bSwUB/wmDAgABzgr9CqcJAABEG2greDM1GQYPLg8rALcXAB88pRQAT4IHAABEG2grdC8xGQ4fVwCrEgAfPK0PAI8T0AUBNrkCSTMAAfUDAIcBHqsCggG1AooCoQLrAXk3FNABpgHEAfoCPI4DAcIBAfgDtRZ2AABEG2greDE1FwIPNg8rAPsWAAE8yRMA"],"原":[1000,"ChALCwwNFg0NBAS5BJoMATSxAkcvAAHvAwCFAR63Ana/AvoBsQLbAX87EsQBsAG0AY4DNJoDAcQBAfID6RZ2AABIG2greC81GQ4fWwCvFwABPIUUAKcGeQoPQhc7AEI3ogFtVyc7EiQ0SJoBFUr1BK0IrAIxhAN12AFxSGUmQXYTTxY2SIYCngG6ApIBiwEy9wUlEg0+DUMGZkW+ApUBigOFAdsBMSsavAFA0AKmAYgCtAFRTu0GiwMAMTZRugEzwwEJAh4mMCcSMg6yARqXAQoBHgAAkAEFwAEDtAEFJQA8ACgSARQBygSBAgCDB3UABT4RXg83ACsAAeIFAUABAJkCP4ENAAE5kw0A7Qs6mQFSwQJ9EgtaFTsFAc0EAAVKE14PLwAnAAHMBYkBwwQBO6MOAAE8pQ6oAgE7ow4AATw="],"去":[1000,"BhgKBwsLDukQkAUSEXYRWxRxEGZDsgKjAe4CqwGCA50BtwE9Bxa1AQAKP1JXNwm7Ab4BAABkChUImAE2zAKiAcACvAGAArIBVUSjCaEFtAEAtAQQyAUWqAYgoQMQCSO2AymeCmevBjGdDL4NBhM+HUsFAbsGjwIAAYoHtQqHAgAATB14L3wzORkOH1sA+xYAHzzFEwDhA+ECAABMHXwvgAE1ORcOH1cAwxsAIzqBGADbBaMCqAJLmAOVAYQCkQGAAXsYXzo5cglHGi5KwgGoAYYCpgGWApYBfzo="],"叁":[1000,"CQoLCxgKDQ0LDOkT8gUAAGwrnAE/OR0OH1cAvwwAHzzZCQCNCIcEAABIG2wreDMxGQ4fUwCTGQAjPIEWAJcCwgMAAEAZaCdwMzUVCh9fAOMRAB888Q4AnwTWCQ4Pdg9fGHkIZim2AmHuAmX+AlezASEDFJEBAAI5OkUvDbcBpgEAAFQIFQScASLQAmTAAniIAnRRLP8IqQOkAQKABAiMBRLcBRr9AgoFIY4DI7YJVdsFJ7kNmwGQAVfIA5UBkARr9QEfAxVKBXI3Ey3uAS7KA5IB/gK6AX9ujwOwAQ4NQg9HBpIBgwHuA4UCkgXVAZcDQR8c5AJS0AT0AbgDngJ1kAGRDnEAAEQbcCl0MTUVDh9bAJ8bACM6nRgAgwaUBJgCJfgCY9gBZ0xZHj1mFU8SOkKGAowBtgKCAYsBLA=="],"参":[1000,"CRgKDg4ODQ0LDLUQrAwODXYRXxR9DGYpqgJd2gJh8gJVpwEfAxaVAQAGOTpFKw23AaQBAABQCBkEkAEeuAJgsAJy9AFuTSi3CI0DqAEAiAQElAUM6AUQhQMIBSWaAx3KCUXrBSHtFPkGLhdnGtoBT+IEjQHSBWv+BUfvAgsPItwCHNgFYrgFhAHQBKAB0QFa4wFyJhljFqoBP+IDe64EbcoEU5cCGRsihAImsARqkASCAcgDkAGdAUq7AYoBHhtrFIYBP/ICf7oDcdoDWesBHRsi1AEotANulAOGAdgCkgF5SPkCfJABWdgDlwGcBG/9AR8DFU4FdjcXLeoBMNYDlAGKA8ABhwFuuwKuARIPQgtHBp4BfZIEgQKqBd0BjwNHIxzgAlrsBPoB4AOeApEBigHRDXcAAEgbbCl4MTUZCh9fAJ8bACM8lRgAjwaOBJACI+QCWcwBX0hVFj1mE0cSOjz6AYQBqgJ4gwEo"],"又":[1000,"AwQQDu0Crgu5FQABOZMVAJUUOicAtQFawQKVARYNTglHA6IB/QHyA80D1gWLA+YHtwKbBWcnIIAGmgHkCNwD5AXeBNcN3AKQAZUCkATTA9wF9wKIB5cC/QNVDxVeAKoBNSsthgWGAYoIvAPGBeoEpwGGAw=="],"及":[1000,"BxIIDQ8OBAShF9oLIi16iQGKAZcBggGLATs1IQBvMf8BZCgMeBotBG85NDCIAZABkAGgAXyWASUyMwCRAUqpAoEBHg1uD4IBAUcEJ1SHCgAK2wE+jwOSAeUCkgK/ArYDmwLDAnkzFMwCqAGYA/QC2AGiA0zUAwWCAukBwQFYpQKYA8kD9ATVAtAG6QGVBEMLE2IBngE3JzH2A1SKBoICqgTsAt4C5gNPuALtDbcCtQFUqQKLARYNSgdHAboBkQKKBbUDggi1AvsFUx8i+AeSAYgJyATlAaYDkQEAATunBwApPIEEjgQBO/sTACM8"],"双":[1000,"BhAMERIEBN0DpgnYAn+EBJMC5AKJAmlzSFEgeSpJUhVqKCs0LmTSAfwBtgKOAo4D/AHjAWTVDsQCTOEClAPNBJgFvwPRA5EBCxNaAYoBMxMn/gTwAb4FxgZbsgTnBRKhAVapAokBEg1CBz8FOtUBygGzA94CnwOmBO8CjwORATsYyAKYAdwD+gLAAqwDxAHGAy3gAaUOAK0BWrUCjwEWDUYJQwM+vwHSAfMCugLZAsYDsQL2BIcCpwNnLxy4A4YBiAXmAsQDqgOQAtgDSfgBvw0AATn7CgAjOt0ZAAE58wsAIzo="],"反":[1000,"BQ0EDhIPwRzmCzoTUxq+Ahu+BS3GBR2GBQ2HAgIHIuACEuAGQpQHWq0DOJcC9QQBOdMRAAE6qRAAwQFcuQKTARYNSglHAdIBhQKuBbMDigi/At8FWx8gwAegAbQJ2AT9AZADyxGaAwEwuQJDLwABnQMAaRrtAVb5AaoB9wGqAuUB2wFjNxTEAYIB8AGYAnyoAiiqAgGSAQGgA60FhQN03wG4A90C+ASBApwGqwHhAzEHFWIFkgE3HzPCA0DiBcYBsgSaAoID/AJn9gE="],"取":[1000,"CQwMEQQEBAgEC5ESkApQswKsA/0DjAX9ArEDewsVVgN+MRslzgTQAc4F2AV36AOfEIcIkAEMyAMwyAREmAVQ4QIoER/aAj/CB6kBgwVlGic/Cc0XxgmpAVSpAocBFgtCC0MDTsUB/gH/ApID4wLOBLMClwN1MxzYAnqABMAC9ALyAuwBkANBzAF5AAE7+wsAIzzbAbcEATn/BwABOoEIhAMBOf8HAAE69QjPCQAFMhdeEUMAJwABgg2BAgDjBwAB6wn3ARUBggrBC3IAAEQXaC14MTUVDh9bAJ8QAB88mQ0A"],"受":[1000,"CgQODwwMDQQODg/RBI4IsRcAATevFwAbmAFFAkxtDqUBdm1TGUYVqgECIyIaIkg6PRJ0IJwBoAGxFgErAKkBWL0ClQESCUYHOwE2H54BTaoBR08ZLxAoJlhkUGSjFIADvAEj4AFVYFUAR0ItcgM/GgowXmp+ZEcktQc0sAErzAFfUF0GS0orcgM/HgA0RnRubDsmqQoopQNDDg9GE0MCRjXWAXXuAXN3L1cAWDy0AZoBmAGcAdcRlwX5EQABOdcRAOUS9gelAo0BPhmTASCOAheWBSnaBSXuBRfjAgcPKtwCDvQFNOAFQIAFRFubBysAxQFUqQKLARYNTglLAYoDvwLyCosDiwhLFyLsBEb8B+gB5AXGAtsK1AGcAZ8BjAT1AbAFrwGkBnO5Ax0HFV4HhgE/FzWqAy7mBYwB5gTOAdYDmAKTAbQB"],"变":[1000,"CQ4OBAcHDAsLDJUJigWsAZEBpATfAcQFowG0Bme5AxsDF1oFdjsbL7oENM4HxAHiBbYC2wHeAd0MGM0BVKECiwEaC04HTwGyA50CugvzAs8HTRsizARGiAjeAaAGsALpAbgBgQEAATnPEQAjOrUIYgAFdh9fACcAAZ4FgQIA5QbxBAAHch1jACcAAZoFgQIA/wa4AtABFfgBRXhLEEU+L3IJQxQeKn5gmgFaQyC7Ap0EDg9SDzsGvgGFAe4DzQH3ATszGswBULADiAKdAZwBoROgAgAASB10K3wzNRcKH1sA4xoAIzrBFwDDA8MBqAIn+AJl1AFvRGEmQXITTxQ2SPYBlAGyAoQBiwEu"],"口":[1000,"AwQNDakZ3gEBObsTAAE6jRL+CKUBYvUCkQEaDW4bSwUBhQoCB0oTZg0vACcAAZALoxH5CgAFOhdiEzsAMwABrAsBSAEArQJHqRIAATnDEgA="],"只":[1000,"BQ0EDQ0NkRPcA/QCS/ADnwGcApcBeHsWU24ZWxg+SPIBnAGyAp4BxgKMAZMBNOsL+gGxEQABOa8RAJcB2AYBQAEApQI/vRAAATvPEAABgwcABT4VZhE7ACsA9RHuBycAlQFUzQJ/EgtaFTcHAdEGAAVSF2YRLwAjAMcMF/ECYxYNPglDBpIBV8YDxQGqBLMBpwJBIxiAAlLsA9gBlAPkAQ=="],"可":[1000,"BQsXDQ0EpQHyC5EYAM0BgAEAAEwdeC2AATc5FQofXwDHGwC5FTKJAgABtwsAMT5VzgE71wEJAiA2NDMOOhTKARqzAQoBHgAAdAOoAQXAAQWcAQMdAEgAMBgBGoMSpAgBPAEAkQI7zQgAATvfCAABiQYAAzoVWg87ACcA0QnwBicAjQFOxQJ5DgtaFTsFAaMFAAVKE2YRIwAnANMI1AHVCQABOdMJAA=="],"史":[1000,"BQ8NDQQRuQjqBKQBmwGUBOEBxAWTAdwGUekDDwMVVgd+PxMx3gMeogZshgWuAd4DhAKfAbQBowPQBQFCAQChAkH1EgABOY8TAAGFBQAFPhViDzMAKwCNFOwFJwCVAVTFAn8OC1oTOwUB2wQABUoTZg8rACcAhxPKAZEUAAE5jxQA/QimB5kDEwYTOh1LBQH3BQC9AboBuQKyA/cB7gW1Ab8EORMm7ANAmAW0AYAD7gGoAaQCAbIB"],"吃":[1000,"BwsEDCYNDQSJD5gK1QoAxQF8AABMHXQtfDExFw4fVwCbDgCrAZsC9QoAATvPCgDxAogGmQNHCg9KF0MCogHBAdIDxwKHAm03FIgBVogC5AHcAYwC6Qe/BCcAgQFEqQJ7GglOD0cB2gPbAe4EswKqAsEBDTEMK+gBI/kBAP0FAKQBAKABBkQSDQwsJkSIASFWOQELiQJQCzgRARcAKeYCL+cCAJcGAOoCAOYCThNmDkDMAZoBhAPKAaQEkAKDE5AFAUIBAJUCQbEFAAE5xwUAAY8JAAU6F1oRNwArAL0G+gknAJUBVMECfxIJVhU7BQGfCAAFShVeDy8AJwCfBfwBgQYAATn/BQA="],"合":[1000,"BQ0NBAsd2QbMBAFAAQClAj/xDgABO4cPAAH9BAAFPhNmETcAKwDlD+YFJwCVAVDNAn0SC1oVPwcB0wQABUoRZhErACcA+w6+AZ0QAAE5mxAAYcQH6QoAvQF0AABEG2wpeDExFQ4fVwDzDQDZB54FhgFrogPfAfoD0wGqBLMBnwI/Gxz8AUiYBNIB3APyAeQC+AFVbNUDNwYRSg9LA4QBX/QCqwHEA5sB+AOBAYUCNQMbOgViHz4rCxfGAlLeBOAB2gOIAg=="],"吉":[1000,"Bg0NBAwLB7UGxAQBQAEAoQI/nQ8AATuzDwAB9wQABT4VZg8zACsA2RDgBSsAlQFSyQJ9DgtaFzsFAc0EAAVOFWYPJwAnAN8PtgHVEAABOdMQAM8FwgrJFwDNAXwAAEgddCuEATM1GQYPNg8rAPcaAMUB6wKxFADJAX4AAEgdeC18MzkXDh1bAN8XAOEKugalAxMCE0YdTwUBzwWHAgA="],"同":[1000,"Bg0NCwQNG70D8AsBQgEAnQJBiRUAATmfFQABnQwABzYXXhM7AC8AtQaiCAE8AQCRAju5CAABOccIAAHpBAADPhNiDTMAJwCTAvwH/QsAvQFyAABEF2greC8tGQ4fUwCHDwDpArUFwQkAATm/CQC1CPoDIwCJAUy1AnMOCVIVMwUBpwQABUoVYhEnACcAyQaOCiMAiQFWzQKBARIJVhc/BQH3CgAxNk/KATHTAQsOHiouKw4+EsYBGKsBCgEeAACkAQXkAQfMAQMpAEQAMBgBHA=="],"后":[1000,"BQ8PCxUEpQXUC90COxIPQwUB5wMAfyaXAo4BmQKmAocC+wFtOxjsAZoB4AHYAkjqAgG0AfkS9AWxAo0BHgtiAEsQ6gEXugQx9gQrhgUfuwIHCySsAhaIBTr0BEakBEy3EK8EnRMA0QF+AABIHXQtgAE1ORcOH1sA8xYA3QPXAgFArQI/5QsAhQFOpQJvDgtGETsDAckFAAeCAR9bACcAAfwFmwwAAeUFAAd2H18AJwCVAeQBgQ4AATn/DQA="],"向":[1000,"BgwbDQQNDYUOig21AzcOEUIXQwJWRY4CqwGLAUVnADw6dI4BaJQBsQyxAicAjQFW0QKDARIHXhc7AwGfCQA1Nk26ATPLAQsGICoyMxAuEroBGJMBCgEgAACQAQXQAQW4AQUpADwAKBYBGPMW5AkBRAEAnQJDzRUAATnjFQABywoABToXYhE3ACsA6QfiBJkJAAE7lwkAkwGoBAE+AQCNAj2VCAABOacIAAGZBQADOhNeDy8AKwC5CfwFJwCRAU69AncSC1YVOwUBxQQAB0oVXg8vAB8A"],"君":[1000,"CQ0EBAkEBA0LC5kYkAQrAJkBUs0CfxILYhM7BQGfBAAFShNiDy8AIwCPDrgBvQ8AATu7DwADogTJDwABOccPAIUBOgGBBQAJciNjACMAAegFCQapAj2bBvwHkRMAATnrEgBL2wS1EwABOZMTANkR0AUnAJEBVtUCgQEWDVoXQwUBxQUCA0oNXgsrACcAixX2A4kYALUBdgAARBtoK3QvMRkOH1cA/xoA/QqCA6ECAAEfOq0C+gL7A9IFlwPDBJcBLx7wA5wB9ASgA8wC+gM="],"吝":[1000,"BwsKDgsEDQ2tDZ4NxAER9AE/cEMMQz4rbglDFC440gGIAWMsjQuTAuoB5wHGBsMC+gjLAbsFNRcg/ARG+AfUAcwFsAK5AcQBxwwItAGPAcAE3QHkBaMBxAZruQMdAxdaBX47GzGyBDjuB8gBiga2AucB2AHpEp4BAABMG3AtgAEzORcOH1sA6xoAIzy9FwC7Ac0KATvvDwABPLkOjASRAVC9AnsOCVYTNwMB3wQABUYRZg8vACcAAdYF4w25BQAHOhFiETsAJwAB5gUBQgEAmQJBwQ4AATnTDgA="],"吟":[1000,"CAwSBAwLDQQNuRK8CMQBL+gBZ2RhBE1CL3IBQxgKOGZ8jgF2RyrpBrMDlQFOsQKDARYLag1DAzY/ogGvAboBwwG+AcEBV08yB3oGUxKAAX6YAp4C+AGMAlFibQABO/MMACM8vQnSBw4NRhVDAs4BmQKKBZEDmwNzMxjsAVqsA4gC0ALIAnHAAckBT3STAfgChwLMA8kB/QE7BxOWAQs7U+ICdJ4EjgOTAYQCkxDjCgAJNhNWETcAKwABpgoBPgEAiQI9sQUAATvDBQCtBbUHATmbBgABOv0E8geRAU69AnkSC1YTOwUBxwgCB0YVXhEnACcAAcoJ"],"否":[1000,"BwwMDQ0EDguBAvwL5RYAzQF6AABIG3grhAEzORcGDzoPKwCXGgChDNkBdUyNAjEKDToPMwMBnQQABT4VXhEzAC8A/wc7AUIBAJkCQc0PAAE33w8AAYsFAAVCE14RMwArALEQ8AUrAJUBVM0CfRILWhc/BwHnBAAFShNmDysAIwDPD8oB/RAAATn7EADNC8YJjAMx4ASLAbUBT1QlUE0COzofcgZLHlpI0gKYAbYDjgHvAS7/AsACmQMA6gGzAcYFvwLSBoMCxwNZHxykAkq0BLwB8APaAZQD5AE="],"启":[1000,"CA0NBAsEEgQN9QtpAAM+F2YPNwArAAGUBgFCAQChAkHZDQABO+sNAMEMPJUBUL0CeQ4JUhMzAwGVBQAFThNmES8AKwABjgaRAcUEATvfDgABPIUD5gzAAQ/sATtsQQw/OilmB0cUKjTSAYABYyipDKEFATubEwABPI8BxgMBLrkCQTMAAZEDAGka8QFO+wGqAfsBngLrAdcBZTcWwAGEAeABngJ4rAIssAIBkgEBkgOpFAABO5MTAAE87REAjQFOvQJ3DgtSFTcDAcsDAAVKFWIRKwArAAHKBA=="],"和":[1000,"CAwIDQ0ECg0LuQneBuwBL6gCY5QBXyRNKjNqBz8WKjSyAXzeAXpbLEG7BwADNhVeET8AKwAB2AyFAjCRCe8LAAk2FV4POwArAAGGCwFEAQCVAkOhCAABO7MIAN0GPJkBVtUCgwESDWIVQwUB5wkCA0YRYg0rACcAAeQKnQHfCAE7uwkAATyzCP4FfvMB5gOnA+cCpwE3GrgBdKgCkgLQAa4CRZYBlQIApQbqAxYNagJDDM4BH5YEQcoEN58CDw8iiAIiwARchARopQEsSf0DAABEG2grdDExFw4fVwDjDQAfPOkKAA=="],"咎":[1000,"CQsNFgwPBAQNDcUW7AwCEz4bTwMB4QUABzYTXg0zAC8AAdYGtwgnCg82DU8CXneuAvMB9gLXAd8BSzMUrAFWtALsAeQBiAJFfJ8B5QKgAasBxAPbAewEd6wGK4UEADQAmAEAqAEATQABHUoFUjUDJTYAygEANwCOBACuBjjmBJIBygOEAqcBzAHdDkacAhv4AlfYAWFMWx5DahVLFDZAggKIAbYCdI8BJrMGbLEBUqEChwEWC0oJQwCSAcEB7gPLAtoFgwL/A1MjHrgDYJgFlgLEA9oCdcQBbQABO48IAD08iRDxCgE73w8AATy1DuoDkQFOuQJ3DglWFTMFAbsEAAVKE2IRLwAnAAG4BeMNkQUABzoTZhEzACsAAcAFAUIBAJ0CQckOAAE73w4A"],"咒":[1000,"CQQSIgQNDAQNDeEJlAaFCwABOYMLAG86ARQBMMECQy8AAe8BAEUqlwGCAZcB9gGPAZoDgwGrAjMnHJwCSOQCngHAAa4BSLIBAVzVCvABJwCVAVC1AoEBKhVnBwGXBQAVLA9dALECAGAAmAEAJQIcAiAICQwYFECEAR1MMQAN6QFICygXARcAGWYllgIPiwIA2wIAjgEAkgEaNjoBMLMOzAjdBwABOdsHAIMB4AMBPgEAjQI93QYAATfvBgABkwQAAzoVWg83ACcA2Qf2BCcAkQFQvQJ3Lht3CwHHAwADShNeDysAIwDVBpoBkQgAATmPCACDAeADAUABAJECP4UHAAE3lwcAAf8DAAM6FV4POwAjAP0H4gQjAI0BUMUCeRILWhU7BQHNAwAFRhNiDysAJwA="],"咸":[1000,"CR4MDBAKDQwED80Rhg2ZAxUCEz4fRwMC7wFQzQPIAZcD9ALBAqUCYTQTMAIdHCQmXIIBJTo1Az+rAlg3IDUbDx4VcgOKARiSASpDHL4CdKID4ALqAcQDYo4E7QPqAcgBC/gBN4QBQSA9LitiDTsQJiiSAVCmAUxTGP8PmQKtFAC9AXYAAEgZcCt4MTUXBg82DysA3xcAhwE6ARQBMLUCQy8AAckDAHEaiQJqjQLiAYMCxwFrOxSsAZQBmAHQAijaAgGoAaEDpAHJBgCdAWIAAGAniAE5ORkOH1MAgwkANd0BATwBAIUCO7EFAAE5vwUAAZEEAAU+E1oPMwAjALUG9gQfAIEBRJkCaSIVYwkB2wMABUITXhEnACMAswW0AcEGAAE7vwYA9Q+ABpUDMwoTQhFTAlqdAaYCuwKuA6MC0gT1AYcDUyca4AJglASCAogDsAKIAswC"],"商":[1000,"CwsLDA0bCwQNDQsMzQ2eDbgBE9wBO2BBAD9CKWoDPxQiOK4BflcmvQGhBg4LVhE3CrIBXY4DqwG3ATkvHIwBSNwC4gGVAXj9BRf0ASewAl+oAVswTyo1Zg1DFC42xgF87gF2ZyrLC5EIAAc6FWIPMwAvAAHQCQFCAQChAkHlEwABOf8TAN0SOpEBUs0CfxIJWhc7AwHFBwAzNk2yATG3AQkGHh4yKxAqEJ4BGIcBCAEgAAB8A6wBB6ABAyEAPAAgFAEYAYwIgQLkAwAATB10L4QBMzUXDh9bANcbAB86nRgAvwXFCQE72wgAATyxB4YDiQFEmQJpDglKEysBAbcDAANGEV4NJwAjAAGiBM8GnQQAAz4VWg8zACcAAcgEATwBAI0CO7UHAAE5xwcArQv+BQ4NRhdDAE4x5gF5czFjAEhEmAGwATVG2wsAwAEb5AFFaEsIQUIrbgU/FhIqal6GAVY/Hg=="],"喜":[1000,"DAsLCw0NBA0NBAcLC+UC3AvJFQDBAXQAAEgbbCt8MTEVCh9bAN8YAL8BpQfdFwDBAXYAAEQbcCt4LzUZDh1bAOsaAKkDsAaZEQCxAW4AAEQZbCd0LzETDh9TAJsUAJkB+QYBPgEAnQI9lQ8AATurDwAB8wIAB0IRYhE3ACMAnRDcAyMAiQFKuQJzDglOFTMDAdMCAAVOE2IPKwAnAKMPkgGpEAABOacQAD/iCAFAAQCdAj+FDgABO5sOAAG/AgAFPhNmDTcAIwCRD6QDIwCNAUq1AnMOCU4VMwMBmwIABU4TYg8rACcAjw6AAZEPAAE5jw8AyQauB50DEwITRh1HAwHrAocCAKcE/QOkARG8ATtIOxI3RiFuADsYBi5+bj8k9QgMiQMtChFGFUMAPiW+AVdfI0sAMDJsjAE="],"嗑":[1000,"DRYJDAcOBAQLCwoNBA3VFO4HDg9uE2MWdQpmLcoCZ/oCZa8BIQMWhQEADj1SQS8Ff54BAABMBhEElAEeuAJ4iAJ+SS6jBtkCrAEA3AQI+AUOlQMIBSW2AhHSBzu/BBetCt4C+AEvxAJrsAFpNFcmOWINRxQuPtIBjgH+AYYBdy5jrAUCE0YbRwMB5QP7AQABsATrBtkImQI/vQsAiQFY0QJ7KhuLAQUB6QPrAQAB9gObDAAB9QPrAQABsASNCwABrwTTAQABsATvAgABrwTTAQABsASFCZQIAABAG2QrbC8tFwofVwDnDgAfOoEMAL0DqQEAAEAbZCtwMTEXDh9bAM8SAB885Q8AvQKdCAAAWCuAATsxHQ4fTwDHFQAfPK0TAPsWhgIABTIVVg0zACsAAc4JAUABAP0BP/kEAAE5hwUA5QT/BgE5zwUAATqJBLoHkQFOuQJ3EgtaFTsFAfsHAAVCF14RJwAnAAH+CA=="],"噬":[1000,"EAQNDQoKCwwLCwwLCwQLCgvFCJoEATmjBQABOoUE/gaNAUyxAnMSC1YTOwUByQcABUIVWg8rAB8AAcQIqwOXCQAHMhNSDzcAJwABxAkBPgEA+QE9pQQAATuzBADFF3oAAGwrlAE9QR0OH1cA5wcAATrhBACjCGoAAGwplAE7OR0OH1MA7wYAATr1AwDFCucEBhE+GUMBUrEBngK1AsMBZzcSjAF8yAHcAi28AUH1AbwBJ9gBXWhZAE06LWoHNxoGNmJ0kgFoSyj7B9wBBhFCF0MAZtEB5gLLAv8BZzcWyAGAAaAC7gI91gG1ArQGBhNCFUMDWqsBqgK1Ar8BZz8QhAGAAdAB4AIxuAGVAeUIrAEpzAFhUFkGS0IrZgMzGAQ2SnR+bEMmLcYGqAErvAFfSFsOSVIragE3HAhQfq4BWzjFC4gCChFCFz8AYq0BsgKtAscBaT8UhAF82AHcAjm2AaMB7wUB2Qf7AQAB2geZBMIDuAElzAFZWFkKSUovcgE7HARMngGoAWM24QO7AgAAdCukAT89HwofVwCzEQAfPK0OALUCxwYAAEQZcCl0LzEXDh9XAN8UAB860REA"],"囚":[1000,"BQ0NBA0QpQVpAAU2F14TOwAvAAGiDQFEAQChAkOxFQABO8sVAKUUPJkBVMUCfxILWhM/BwGRDAAFRhViEy8AJwABlg2JAdsLATu/FgABPN0K8AbgAnHIA88BgAKxAWSFARpRchNPHjZO2gG2AZ4CugGqAq4Bf0TZAZQDCmMq4QGCAfEB/gHzAb4D6QHbAmU3IOwCiAGcA7ACwAG4AjSuAgWEAZkDEQITPhs="],"四":[1000,"BSEMBA0N2RPYCwATACEBCwH7BQATLBFRAIkCAFQAjAEAHQIUACAADQIUAigEFQIlABUBPAk0FQEVABleH/oBD+sBAKsCAH4AhgEaKjgBLAHcBrcEAAa7ASbFAp4BlQLaAuUBuwJdOyCAAmKQAugBeJACFLICBbAB9Q+nCgE7hxcAATyBAZECAAc2GVoROwAvAAHuDAFCAQCdAkHNFQABO+cVAL0UPJkBUsECfRILWhU7BQHBCwAFShVeEy8AJwABxgw="],"回":[1000,"BgQEDQ0NDakaYAE57xUAATr9D84DATnDCQABOqEI1gSRAU69AncSC1oTNwUBmwUAB0oTWg8rACcAAZgGyweBBgAFOhNWDzMAJwABrAYBPgEAgQI9zQgAATvbCAC5Db4DmQFUxQJ/EgteFTsFAf8LAAVGF2YRLwAjAAGEDZcU5QwABzIXXhE7AC8AAZgNAUIBAJ0CQeUUAAE7/xQA"],"困":[1000,"Bw0NBAoLDQupBWcABzYXXhE7AC8AAaINAUQBAJ0CQ7UVAAE5yxUAoRQ6mQFUxQJ9Eg1aEz8HAZMMAAVGFWITLwAnAAGYDYkB3QsBO78WAAE88QrAB5oB5QGyBIUDjwORATMe2AFm2AL4AYgClAJRjgGNAgCVB34AADwXWClgLSkVDh9PAIMRAB880Q4A+wSzAbACSYgDkQHcAYMBSGcmQWoNSxguOLoBhAHmAYYB6gF6ZzLNAZgEAhM6G0sDAY0JAAc6FVoPMwAvAAGECg=="],"围":[1000,"CA0NBAsEGwoKmQVlAAcyGV4ROwAvAAGwDQFGAQCdAkW1FQABOc8VALUUOpUBVskCgQESC14TOwUBmwwABUYXZhMvACMAAaANhQHtCwE53xYAATrdDO4KBhM+HUsDAbMJAAc6FVoPLwAvAAGuCqkI9QUBOZ8PACM6pQ4AiQFInQJxIhFvCQJrIo8BQlU3FToXmgEPWwEAFhIqHwwaDn4SRwYBIFAB0AEFMQBEAB0MKBAonAEJlgE3gAMAAGwpjAE7QRsOH1cAkw4AHzq9CwDtAfwCAABoKZABOzkbDh9XAOcPAB86mQ0A"],"图":[1000,"CQ0NDAsMDA4EBL0FZQAHNhleETsALwABsA0BRgEAnQJF/RQAATuTFQD1EzyZAVbJAoEBEg1eETsFAaMMAANKF2ITLwAnAAGmDYMLlQESG28ISlXyAbsBvgKxAbMBRycalAFS9AHMAbwB1AE1XpkBwwb4AQLQAiG4ATVMOQ4vUhc/CFIq8gJm7wEghwPfAawDB8QEN9wCS6QBTQg/Wh9PCG4sngNklgRiswIgxQHWBpwBgwGgBMcBtAWBAfUCIQEXUgNqORstngROzgaqAtcB6AHtCE6xAVCZAoEBFgtGB0sBngLbAd4H0wKbBVsjHoQDSKQF1gGQBIYClQGSAW0AATvLCQB1PMUOywkBO48WAAE8"],"圆":[1000,"Cg8MDQQLDQ0NDQSxEb4FAg82GzsDClFCnQHWAY8BygN7lwMxLx7cAjiIA4IBrAGUASyoAQVc2QTyBIEBRqkCbSYXbwsBhwIABUITXg0nAB8AAfwC4wflAgADOhFaDS8AHwABigMBOgEA/QE5xQgAATnXCAD5CM8BATnTCQABOo0FtwXUAhekA0nQAUkwQTotcgM7Fmo+kgN6owIwvwUEAAM+EVYPMwAjAAGgBAE8AQCFAjvxCgABOYMLAP0JOoEBRpkCaw4HRhMvAQGBAwAFQhFaDysAIwAB7gOXD8UHAAU2G1oTOwAvAAHADQFGAQCdAkXVFAABO+8UAPUTPJkBVMUCfxINWhE7BwGlDAAHShdmEysAJwABrg1V9QsBO/sVAAE8"],"圜":[1000,"Eg0NBA0ECg0KBAQLCQ0NBAQNDIkFZwAHNhlaETsALwABsg0BRgEAnQJF7RUAATuHFgDlFDyVAVbJAoEBEg1eETsFAaMMAANGF2YTLwAjAAGmDXnpCwE78xYAATy1C8wDuAIrqANn+AFhcFMCO1YVQw4+LOYBZJICaJYCXncg/wEEAXvnAQABTk+DAkwKiAIqyAI4qQEeFRtGFe4BRZ4CUZcBJZ0B0AIxDwHZAc8BIVEmGDVWPScFc3ZQFigWARYBqAHtC4wFAABcIYgBMTUZCh9XAKMSAB88/Q8AxwOIAwGVAs8BAAGWArsCAAGVAssBAAGWAsELgQcWEUsMWhe2AkGTARcXFkgcpAFEnAFILRiHBgziAWueBZkB9wIvJyLAAjisBKABuQFcgQIAvwVRAAM6EVYNMwAjAAHQAgE4AQCBAjf5CQABOYsKAPUIOn1AlQJlDgdGEysBAc0BAAVCEVoPIwAnAAG6AnHZAQE5+woAATr9C4gEATnbDAABOm1ZAAM2D1INKwAjAAHsAgE4AQDxATfdCwABO+8LAPEKPHlAhQJjIhdbBQHvAQAFQg9SDSMAHwAB1gI="],"土":[1000,"AwcLDMUOiA2hAxMGFT4dRwUB0QyPAgCfDRqRGADNAYABAABMHXwtfDU9GQ4fXwDHGwDNAY4IwRQAzQF+AABMHXQthAEzNRcGDzYPKwD3FwA="],"在":[1000,"BgsHDwsMC+0JvAYOGWcJAYcHAAM+FV4RMwAzAAG6B31SsQ3wAQITNhlDAwHHCIcCAAGOCdsB3gMOEUITTwJelQG2ArkCrgOxAq4EiwLfAmUrGKwCcOwDoAKAA8ICjALMAlGeAZEOiQwAAEgbcCt4MzUXDh9TAIcTAB866Q8AP5AGAABEG2gneDMtEwIPMg8rAJMPAB86kQwA9QLeBQAASBtwLXwxNRkKH18AoxoAIzyJFwA="],"地":[1000,"BwshCwcLBR65E4gNhQMVAhM+HUcFAcUKAAc+FVoRMwAnAJsGrgqNAxcCE0IdQwUBqwoAK2wnvQEA0QQA1AEAqAIEQQRQBh0YHBxQpAEtbjkACbUCUA04GQETABtWI9oBEZYDCb8CAN8EAMoBAOIBIGJMAUb3C9QH/QYApQF0AABEG2ApaDMpEwofVwDPCQDVA/AElQMXBhM+HUcDAd8JgwInkwQvdBK0A1ioBHadAkAdGdIBQ8oEwwH7AnMOIz8PrReqCWkSLTWrEaEDTzCxEZwDJwCVAU6tAnkSC0oNOwMCxQESlQIutQFGay8ZPh+uAR1bAAAcCi4fEBoOchQ/CAEiRAG0AQUxAEgAJRAoFjCkARy+Ag=="],"场":[1000,"CggSBBwKCQQLBwv1F4AMkQFOuQKDARoPdg+SAQFHAidW0QFLcjPqAp0BngOrAYoDmQGTATkpAJ8BM+MBjAE4DMQBFE0A0wE1lAE2lAOcAaADrAH0AqIBfTxFAAE5owwAIzqZDuEEmQFSsQJ9Jhd7BRaJAmL9Ao4B6wFfLVIn1gEjfwAAHhoyJxAiDroBHGcGBSJMAcABBbABBykAYAA5GnAsmAHQAyWAA6cCH17pAZ4D/wKuBakCgwRtJyCYBawBwAWEBH3SAokCAMsEH64B+QGqBYMDjwSJAScevAOQAdAEkAORAeoB+QEA5QcAATvrDQBVPJ8N8QR8DMgDRsAEWrUCMA0ZygE31gSfAY8DXxInOw2NBtALBhM+HUsDAasJ/wEpAaIK2QSXAwAAQBtgK2wxLRUOH1cAtwoAHzrhBwA="],"坎":[1000,"CBEPDA4ECwcMlRaWCAoRRhlLAhKPAUqJAqoB9QHWAuEBrgTHAasDVy8k9AJg9APSAbAC6AGcAf4BPJoCCZwB/QFZHKEBlAGlApQCgwLAA9sByQJTBxVqBYIBNxc7ogJg+gKAAt4BsAJuzAIbqAGPAegECg1CGUMAkgH/Ab4DvwOXApkBNxCIAXb4Aa4CzAHYAkGwAckKkQO1AVjBApkBJg93ATYrpgFztgF1Qyk3DiQ0YJIBVJIBFS59AAE7ywwAHTyTDs0HkAEK+AM6/ARO0QIqERvuATWmBZMBxwNXGiU7CcEG5AsGEzodTwMB1wn/AScBzArNBKkDAABAG2ArbDEpFwIPNg8rAL8KAB887QcA"],"坤":[1000,"CAQECwwHCw0NpQ2aB5UOAAE3kw4AC/ECtQ4AATezDgCNBtAJjQMTBhM2H0sFAZ8NAAk+GV4RLwAvAPcR8gn9BgCtAXQAADwbYClsMSkVBg8uDysA0wkA1QPIBJUDFQYTPh1HBQGrCYMCJacENXQStANIsARipQI0FRfKAT3GBKkB/wJlDic/C+kJ3gkBPAEAkQI79QwAATuHDQABuwcABToVWhE3ACsAoQ6mCCcAlQFQwQJ7EgtaFTsFAZUHAAVGFWIRKwAnAA=="],"填":[1000,"DA0MDwoMBAQEDAsHCskSjAESDVYLSwiOAS+GA2vCA13fASEfHsgBLpQDggHYAowBbTaVBhG8AiegA1fkAVVcSxI5Th1uBjMcakiaA6YBpwJKqwjOCKkCP/EIAI0BWN0CfxINVg9HBQHPBoMCAAHgBssJAAHfBvsBAAGcB+EOmQYAAGQnjAE9NRsOH1cAxxQAHzyJEgC3BK4KCi1/BQpBJpkBKpEBDzffAQAQPBisARy2AQlQqQbdCAE78woAATz1Ct4BATuDCwABPIkL1gEBOY8LAAE6lQ3ABAAARBtwKXQxMRcGDzYPKwDPEgAfPMkPAOsY+Qh4EKwDRKAEXJkCMhkZugE3rgSfAfcCYxInOwvRBbwLBhM+HUsDAZ0J/wEnAZIKxQSXAwAAaCuQAUE5HwofWwDfCQAfPJUHAA=="],"境":[1000,"DgsMIA0NBAsLCgsECwcK9RGgDagBFbQBP0hDBjtOI2oBOxYGOH56QyaFAc0JElVqpwGWApsB/gOJAaMDOTMi7AI+sAOMAdwBkAFMlgENTMUGAAAPAB0BCQHbAgARJAlFAPUBAEwAfAAZAjAAERIUFjh2GUQxAA3TAUAJIBkBDwAZUiHyAQ/fAQCnAgB6AHoYKjABKgGuA9sGUQAFPhNaDzcAJwABugQBPgEAlQI9xQsAATvbCwDBCjyJAUqxAnMOCVITNwMBtQMABUYRWg8rACcAAaoEbc8BATujDAABPF2mBbABGdABQVxHAj9CJ24DNxYSPKYBhgFbKK0MLR4lewhOMeoBf3MzVwA0MGx0ZHohMp0EvQEAAGgrmAE7PR8OH1cAxxIAHzzlDwBF4gMAAEAZYCd0MS0TCh9bAOMQAB86/Q0ATdMHATufDAABPK8MrwFwFJwDVIQEcJUCPhUbrgE9igS1Ad8CbwYlNw2dBeALBhM+HUsDAasJ/wEnAZ4KrQTxAgAAZCuIAT81HQ4fUwCrCQAfPPUGAA=="],"墨":[1000,"DwoNCgoNDQQMCwsLEAsLB8EQlAwBwwMnATEBAa0D8wEAAa4DMQInAgHEA9UIlQEKDToJRwQ+HboBTcYBUU8fJxI8LowBcIQBcC0mmQanBQAAbCmYAT1BHQ4fWwC3GgAjOtkXAH/CAgAAbCmUATs9HwYfWwCnFQAfPMESAMMPbAADOhNeDzMAJwAB1gQBPgEAkQI9zRAAATvjEADdDzx5PvUBYQYHMgsfAwHPAwAFRhNeESsAJwABuARhuQMBOdMRAAE6oRGFBNwBGZACS5ABTShLKjFmDUMQJjKmAWrGAWJbIOcO5gbgASv4AWFUVx4/Yg9DFhYsigFkogFeSyKJCcUGqAEdyAFJXEkEOz4nYgU3FBY+sgGOAVMsgwcKlAEloAFRPEkKOUIfXgIzFgY8eowBOzKzAwgUT1J/ggFVQxUqDWYLXg4XEhYePDY9EkQSmAFAfFQZLrkVgwQAAEgbdC14MzUXDh9TANsbACM6uRgAowGUAwAASBlwK3gxMRkOH1cA0xUAHzzBEgCPBbABAhNCG0cDAcMDgwIAAZAE"],"壬":[1000,"BAsLDwSZAwvFFADRAYABAABQHXQthAE1NRcKH18A/xcAnwLQBpUYANEBggEAAEgdfC2AATc5GQ4dVwDTGwCNFqYHwQKPARoJagBLDIICH4IFR8oFP+IFMeMCDw8m2AIY4AVSyAVa5ARgrwepAZUCAAG/C5MCAA=="],"壮":[1000,"BgsLBwwMC8kKgAjZDwC9AXgAAEQbbC14MS0VCh9bAN8SAD27B60OAL0BegAASBtoLXQzMRcOH1cAsxEArQekDZ0DFwITPh1LBQG3DIsCAOcQ3grQATH4AW9wawBXRjdyA0McBkBqiAGeAYABUy5bmwdMGJgCVNwCdLUBPiEXajm+ArcB1wFtBBMaHxsJ1QT+CpEDEwYTOh1HBQGXDQAJPhdeEy8AMwA="],"壹":[1000,"DQsEDQ0LCgsLCgcEEA/1AS2NFwDJAYIBAABIH3AtgAEzNRkKH18ArxoAhQbGA4EPAAE5/w4Ae8YCAT4BAJkCPaEOAAE3tw4AAccCAAE+E2oPMwAfAOUOpgMnAI0BUMkCeRIJWhc3BQGVAgAFShNiDSsAJwDfCyqwAR/IAU9MTw5DSiluAT8aBkSKAZIBTzT5CBKVAzsaJ3sCTjfqAYMBezVPAEhGmAG+AccPmgq5FQDFAXoAAEgbdC18MTEZDh9XANsYAMECrwG9EADFAXoAAEQbbC18MzEVDh9XANMTALEB6QKpDQCpAWQAAGgnmAE5PR0KH1cAhxAA9QaGB6EDEQITRh1HBQGFA4sCAMMJqQHFFgABN8MWAAuSAUkCNGUmlwF6Y0sZMg1uCWISExgaHkQ6PRJQEogBSlhozRUfKwClAVSlAo0BFgtCBzsBLhuGAUWSATs/GTMQICJIWkRc"],"处":[1000,"BgsPGQ0QBMEW9gwGFTobTwUBkwsABzoVXg0vADMAAYwM9wgfAhM+D1cBSn/WAaMChgKhAp4CiQKbAWU/EnRq5AGWAswBsgKoAbICOYgBf5EEeJUCzAKHA7QD/QG4BI0BzAU5vQMANAC4AQDEAQBJAAEZTgdWOQcnIgCOAQCSAQAjAMoDAOYFQsIEogG6A5oCugKwA2ewAskPDsQCMawDc/QBc2RjGkNqE1MUNjbSAXT+AXSOAmp3JpsHhAGhAVKhAoUBEg9GBUMDRs8BhgKFA5oD3QL6BKECxwNrKxyEBJgBmAWyA/gCigRNoAKtAQABO+sIAEE8"],"备":[1000,"CQ0NBAQEDQ8PBOEWngWRAVC9AnkOC1YVNwMBswUABUoTYg8vACcAAa4G0w6NBgADPhdeDzsAKwABugYBLikM+QE5uQ8AATnPDwDVD8kEATu3EAABPJUJ7AQBjQXzAQABjgWJCacCATmvEAABOrkG8gkODToLSwSOAXGqA/kB8gPdAYMCSysY2AFWqAP0AeQCjgJxetsBowLAAXXYBLcB6AWLAbAGW5UDFwMXWgV6PxMvkgMk8gV0pgWqAaIE2AG3AYgB4Q1Y1QFWqQKRARYNUgVPAboCtwGKB5sC5gjBAY8FMR8izARErAjcAdgGpgKBArIBcQABOecOAFk6"],"复":[1000,"CgwLDg8EDQ0NBATJC7YMDg9KEz8GxgG/AaYEpQKvAlkzHKQBSMgCzAGcAvoBYYgB0RBvAABIG3AreDE5Fw4fVwC3EwABOoEQAL8NxQekAXnwA60BjAVx/AU9qQMLAxdaCXI9EzGmBCKCB4wBlgX0AdMBwAHJCzjBAVCdAokBGglKCU8AkgKvAaIG8wGKCI0B9wQdFyTIBDDYB6IB6AX6AdUBrgF5AAE59wwAdTqRC8AFjQFKrQJzDglKETMBAcsDAAVGFWYPKwAnAAHABLcMoQQAB0ITYhEzACsAAdAEAUABAJ0CP70NAAE7zw0AoQSVBA4NPg1DBm5TzgKxAaoDnQHzATknHMwBRvACugGgAswBUVyFDDoBO6sOAAE8rQ7kAQE5qw4AATo="],"夏":[1000,"CwkJDg8EDQsNBAQEnQ38BNoBvQHGBa8CvwNrKx7oAnTQBL4CrQGqAa0CAKED7gYiI2Zdal0vIZsBABw4OJgBETLzA8sI/AGVAbgFvwHUB2WdBQkHF04Jbj0PLeIDGOIFVrYEhgG6A74BvwGAAdULQsUBUKECiQEaC04HTwGiAqMBygbnAZ4IhQHvBB0XIrgELuwHngGYBu4B5QGkAWkAATvvDACNATyfAl4ABToVXg83ACsAAZgGAUIBAJ0CQYEPAAE5mw8AsRKSAwAASBt0K4ABLzkZDh9fAKsaACM8hRcA9wLhAZUBUMUCexILVhM7BQH7BAAFThVeDy8AJwAB+gWFAfkEATmrEAABOq0Q2AEBOasQAAE6rRDUAQE7qxAAATw="],"外":[1000,"BgwQDAQNC6UL1AwKE0YXQwCaAb0CogTzA/MCnwE7EswBfNgCyAKAAoYDRdQBnQbXAqkBVKUCiwEmE3cDRtcB/gGXA64D6wKaBa0C4wNrKxyYA3TQBLgCjAP2AvABpAM95AHfCNcC+AEhuAJdoAFfJFMyO3IJSxgiOLYBgAHeAXBvKJEK6gIBO4MIAB088Q2bAswCM6wDe/QBf1RnIkt2E1cYNjq+AYAB9gF6igJwdyj5Ad4EAhM6HU8FAZUNAAc+F14PMwAvAAGUDg=="],"多":[1000,"CA0MDwQNDA8ExRO2Bt4BZ+4E2wHmBbsBowM/IyD8AkysBdYBrATqAakBarkDNQYPVhHPCKkC7AETrAJFqAFTME8qOWYRRxIiOLYBbuYBXnMg6Q7CAbEBUK0CiwEWC14HTwHaAucBoge1AtYJtQGnBi8XKNwFQpAJxgH8BrgCvQLuAaEBAAE57wwAiQE6TfIGsgFdigTHAe4ErwHXAjknHLACSrgEygHMA9oBiQFeqQM3Cg9OD+cHpwLcARWgAkOYAUkwRSIxXg9HECYwtgFi1gFYYxypDqQBqQFMqQKFARYJYgdHA8ICwQHWBqECvgjLAbMFPxsi7ARQhAjcAaQGqAKtAsoBaQABOYsNAHk6"],"夜":[1000,"CQwNEAwEDAwLC+EMoA3MARf8AUN4TxBJNjFyC0MYFi52ZqIBWFMegQLRBqwByQGcBMcCoAbtAbEEQQcXXgd6PRMxjgRaygWQAtID5AKfAdoBxQr6AbEBUqUChwEWC0oJQwN+uwH2AtMCmgShAuYF4wHrA08nILwEdLwG4AKUBL4DhQGEAvcFzgEKDUYXQwKeAecB0gOPA5sChwE3FowBZpACjgLoAbgCTaABhQqLAgE51woAOTqtAY8BwAEj7AFRbFEIQzIpagU3FhYuemaWAWBHINsE4AIOD0YRQwTaAd0B1gTtAsMCdzcasAFY6AL6AcACqAJ9ngEZuQMSG2cJAa0HAAU+EV4PLwAvAAHwB2VAgRTSBAAATB10K4ABNzEXDh9XAK8bACM6hRgA"],"够":[1000,"Dw0JBAQEDB8EDQsEDgwNDZEIlggjAIUBSqkCcw4JVhM7BQG9BAAFPg9aESMAIwDzBLQFAT6VAj0vAAHRBQAHah9XAB8AiQH6BYEFAAE5/wQAAdsDgQUAATn/BABVvgfxCAABOZsJAE3CAoUDMQYRQhk/AnbLAfoC4QLrAXU7FHRc1AHwAaQBkgLtB3krAJkBVrECfSobfwcGvwIe4wM20wJSzQFDKU4z2gEtdwAAIBYwJxImDrYBHGcICSRIA7gBB6ABAykAPAA4CiESSCRUzAIsxgTZB8YD3QYAATm3BwDJBjoXAI0BRp0Cdy4VdwOmAaEBwgONAtIE1wGLA08vHvgDiAG8BfYCowZOtAEP6AE1cD8MPzYpXgtDEh460gF6byT9A4kE4QYAATnPBwDNBjobAJUBSJ0CeSYXgwEBugHHAfYDrQK+Bd0B2wNNKyCcA1yABeYB1AO6AosHHLwBFdwBQWRJCD86J2oHOxgOKGZYhgFQQxqFAoAJmQMpBg06D0sCXmGiAssB5gKxAcsBPTMYqAFGmALCAeAB3AGlAuUEiQM3Cg86C0sGdmfmAtEBugOzAfMBPy8azAFI9ALGAbAC5gE="],"大":[1000,"AwwSD+0axgkAAFAdgAEviAE5ORsCDToPJwCvGwAbPMkXAL8HsAQGEz4fRwMGqwEazwJivwLiAakCngORAooF8wHbA2kvJPwDiAH8BLgC3ALcAowB+gIclAMB2AGpAtMEMJEB3AGtApgDoQL8BIEC0QNnCxdmBZIBLxc5rgN2tgSqAtYCxgKuAc4CJ5gB"],"天":[1000,"BAwMDw/1GpIIAABMG3gtgAE5ORkGDTIPJwD7GgAbOrEXABu+BQAASBt8L3w1ORsCDToPJwCTFwAbPNETAIcHyQQwfeQB/wGUA/EB/ATXAc0DVwMVagWKAS0XNa4DYrYE/AHaApYCsgGeAiuEAU3CBAK5AR7TAmKvAuYBjwKeA+sBigXNAdcDVS8k+ANw+ASEAuACqgKQAdACHPwCBdAB"],"太":[1000,"BBIPCwzREfAMAhM+HUcDBp0BIr8CYrsC5gGtApYDnwKGBYMC1wNxMyL4A5QB/ATKAtgC6AKUAfoCHIYDAcQBnQKTBDCRAdwBtQKQA7EC+ASZAskDcQcXagWGAS0fN6YDgAGyBL4CzgLYAq4B1AIrmAHBCpIBAABQHXgthAE1ORkOH18AvxoAIzqBFwDPDM0F9AE1sAJ1lAFxGF1CN3oJSx4WQKYBkgHOAYwBXzI="],"夫":[1000,"BAwTCw/ZA/4JtRMAyQGAAQAASB10LYQBNTkVBg86DysA4xYApQq+A6kDFQYTOh1HBQLTARL3AlbNAtoBnwKaA/cBlgXNAecDUysmuANazATYAewC/AG8AaYCRNACCIID3wyNBf0XANEBfAAASBt8LXwzORkOH1sAsxsA4Q48NGfoAdkBkAPXAewExQG5A08DGWoFigErFzmaA16mBOYB1gL+AbYB/AEvbA=="],"夬":[1000,"BQsECRIPuQHsBb0YAL0BfAAARBtwL3gzMRUOH1sAwxsA7QHkBN0TAAE5txMA0RI6JwCdAVLFAn0SCV4VOwcB7wOHAgDnCLQHqQMTBhU+HUcDAt8BCocDUs8CzgGfAooD7QH2BMMB2wNNJyb8A2ToBP4BwAK6AniAAwjQA+kChwU0YfABzQGYA8sB7AS/AbUDSwMZZgOCASsXOZ4DXKoE4AHaAvABvgHwATNm"],"失":[1000,"BRMLCw8M2Q6CDaUDFQITOh1LBQLXAQ6BA17PAuIBmwKmA/EBrgXFAf8DTyckzANY7ATOAfQC+AHIAaICSNICBIgDhw2hBfUXAM0BfAAASBt4LXwzORkOHVcApxsAlQWgBNUPAM0BfAAASB1wK4ABMzUZCh9bAKMTAOUJtQMwZ+QB0wGMA80B5AS3AbEDSQcXZgWOAS8TOZIDVpoE3AHSAvQBsgH2AS9uwwjuBqUDNQoTQhdDAIIB2QGiA98CiwJvNxKIAVzwAe4BsAGaAg=="],"夷":[1000,"CRMNBB0EBBELD6EI/gZvACUMDi02fTZ/Fy0lAIsBSZ8CdCwOiAEaNQRbQxAgMGQocCRuDSjpEcgBjQFQxQJ5EgtaEzcFAZ0CAAVKE14PLwAjAAGYA2EAATn7EwAjOsEVqwSRAUadAm8OC04PNwMWgwF2mwFjIToTrgERXwAAGBYqGwwiDo4BFEsGASI4AZgBBYwBBSEALAA4BhUIKBJYkAEVeG0AATuvFQABPJUTlgIBOZsSAAE69Qr0BQITOh1LAwHlBQK7Aa4BvwKmA4EC5gW9AbMEOxsk8ANEiAW+AfwC8gGgAa4CAbIBAbIGlQx/AABIG3gvgAExNRkOH1sApxoAHzz1FgDrCKkGNGnYAb0BmAOhAYAFgwHZAzEHFWIHhgEpEzO6AzrCBKIB2gLGAbIB3AEndg=="],"好":[1000,"CA8ZCwQOEhAEwRnUC7UBVrUCjwEWCU4DPwFiL44CdaICdYcBKUsAbDToAZgBzAGUAT0wywL/AgYTPhlHAwH9BwA1MlGuATG/AQcGHCYyKxAqEp4BGo8BCgEeAACAAQO8AQWkAQUhADQAKBQBFAHACNUH1QEAAEAZaCt0MS0VDh9XAMMQAB860Q0ACbIFATm/DAAjOt8K/QboAkf4A4sBvAJ/qAFrJFEuL2oLPxRWQpoCmAHaApIB4gKCAZ8BMgEAOEyIAd4BjAGAAnyAAmDiAR1OlQMrDhNKG2cCMRweSWLLAXrpAY4B8wGOAecBR1+9BqQFnQFSpQKDASITdwUuxQGmAfUCugLNApoElQKjA2krHOACcNQDpAKYAtgClAGCAyHMAZEBAAE5wwoAIzo="],"如":[1000,"Bw0NBA4SEQTNEicABzYXWhE/ACsAAbALAUIBAJUCQd0HAAE57wcA0QY6nQFY1QKFARINYhVDBQH1CQAFShdiES8AJwAB/gqBAesIATv3CAABPOcO3gL8AkmQBIkB0AKDAawBayxTLjNuC0cSUkiuApYB6gKWAfoChgGfATABADhOhAHgAYwBggJ8ggJY4gEdUJkDJwYTTh1rAjUeGklizwF67QGKAfUBkgHnAUdfoQfSBaEBUqECgwEODUYHPwMi1QGaAYcDxgLVAsoElQLTA2MnHJADbIAEoAKkAt4ChAGWAxneAZkBAAE7rwsAIzw="],"妄":[1000,"CA4QDgsLDAsL2QfEAvAEJZQHWfQEWYQDV8ABTSQ5QiOGAQFHEI4CTpYGlgHaB4wBuwQ6AQBcNOABogHkAbIBxAGgATE2kQNREg9eE28OVRY2LbIBhQHSAZUB2gGTAWM7lQ++Ao4BjwHyAt8B2gOjAeoEcZIGTe8DFQ8ijAQoxAZ0hAWqAcwD+AGRAaoBsQIAoQOAAQAATBdwLXwxNRkOH1cA6xsAIzzNGACDEvwFPRMBuwMhAGtHxwJiJBJ4IDUKO0cBwgOZEp8CAABEGWwtfC81FwYPMg8rAJMTAAE83Q8AlQSeBAAASBtwLYABMTUZDh9bAMMbAB88oRgAqwyaAsQBFewBQXBHDENCK24JQxgmPNIBigFfLA=="],"妇":[1000,"CA4REAQNBAQEnQPkBNgCV9wDowGwAosBlAF1IFcuMWoHPxRKSooCqAHCAqIB0gKWAZcBOAEAOE543AGAAfwBbPwBWOABFUyZAycKE0obbwI5HCJbdokCmgGtAqYBpQJTdckGlAWdAVClAoMBIhN3BSrBAaoB9QK6As0CkgSZApsDaSsc2AJyzAOkApgC2AKUAYADIc4BeQABO7MKACM87RjKAZUBVMECfRILWhMzBQGNCwAFShdmEy8AIwABkAxFjwoBOesMACM6kQ2WBQE5qwwAIzrtDPoEATmfDQAjOg=="],"妨":[1000,"CQwMHgQLDhIRBLkSiA3UAR/4AVd0WxBRRjNuCUMaCjh2dKIBaFMmzQGXAw7pAV6VA+oB3QKyA6cC5wJ7KxqgAooB5AKuArwB1gJAggMF2AH9B+MCnQFUuQJ/FgtKD0MDCsUBLq8CStcBXocBQx1KJ9IBIXcAAB4WNCMQJhKqARpbBgUiQAG0AQWcAQUlAGQALRRcLHCoAx36AoEBAAE5qwgAGTqBCeIDAABAG2QpdDEtFw4fWwD7DwAfPJUNANMXkwXQAj3QA32kAnGUAWMkSTIrZgk/Ek4+/gGCAb4ChAHCAnaLASwBADhMhAHeAYwBgAJ4gAJk4gEVTpkDKw4TShtrAjUcHkleywF66QGOAfMBjgHnAUdfoQakBZ0BUqECgwEWDT4HOwMmvQGWAe8CpgLNAvYDmwL/AmsvGsgCdKwDpgKAAtoCgAH6Ah3IAY0BAAE58wkAIzo="],"妹":[1000,"CQwKCwsMDREQBN0V3gZsowHgAq0CtAPxAe0BRwcTVgV6Nx8tvgKMAeoD0AOHAaQCGQ/KAZMC6gXZA/sDqQE3HJwCeOADrAL0As4CcaoBjQIAvQGKBgYTOhtLBQGjDQAJPhdaDzMALwABog7ZBosCAABEG2gpeDE1GQofVwDPDgAfPLkLANkCpQIAAEQdcCl4MzEVAg86DycAjxEAHzqBDgC7F4EC9AI/1AN/hAJ1WF8ePXIPQxJGOO4BdqICdqoCaoMBKAEANEyAAdwBgAH+AXT+AWDgARFOlQMrChNKGWsCNRwiW36LApoBrwKuAaUCU3eVBp4FmQFQoQKBASIVcwUuvQGSAe8CqgLRAvIDnQKHA20nHMACdLADqgKEAtoCiAH+Ah3IAX0AATvLCQAjPA=="],"妻":[1000,"Cg4PDQsNBAQHCwq1B9wB4AQV+AY56ARD/AJHuAE/JDVGH4YBBUcOjgI+ggZ2tgdmpwQmAQBYMOQBjgHsAZwBvAGQATUujQNVEg9eEXMOYRZKM4ICpQGeAq0Bdz+FDpwCZoEBvgLBAcIDiQHaBFeKBjXrAwsLIrgFKOwHhAH4BPIBiQHIAakCALUEdgAASBtsK3gxNRUOH1cA0xsAIzrBGACXA/gFlQFQuQJ7DgtaEzsFAe8DAAdGEV4RKwAnAAHuBIEB2QMBOf8SACM6mRPaAwE70xIAIzzRDJgDBhM+G0sFAdMGgwIAAaAH/QtTAABIGWgreDExFQofVwCrGQAjPKEWAP0C3QIAAGgtnAFBOR0OH1cA9xsAIzqZGQA="],"始":[1000,"CRUEGAkMDhIRBLUPyAWlAj2hCACBAUyhAm0ODUYRPwMBnwUABXYfWwAnAAHQBdsIAAG7BQAJah9fACcAAaIGsQvBBAE5mwoAATqFB/ILDhNyGV8UbRBKReIBrwGGArUBngKjAYcBPwMWkQEABjtORy8LmwGoAQAAVAwRDGw22AGsAdABwgGoAboBMUb7BbkFoAEAsAQKsAUW7QIKBSGSAhvuBk+HBCPRCPADiAJBzAKNAagBhQEkazJFehFLIBZQugG0AYICqAF7PMMUzwXcAknsA48BsAKBAaABbSRRMi9qB0MSTkaKApYBzgKWAdYChAGXATIBADhMhAHeAYgBgAJ8gAJk4gEVTpUDKwoTThtrAjUcGkleywF66QGOAfMBjgHnAUdfwQakBZ0BUp0CgwEWDT4HPwMmwwGmAfcCtgLPApIEmQKbA2krHNwCcswDpAKQAtoCkAGEAyHMAX0AATmnCgAjOg=="],"姤":[1000,"Cg0NDw0KBA0REATtGbAFlQFQvQJ5EgteFTsFAc0FAAVGFVoRKwAnAAHOBtcHnwYAAzoVVg0zACcAAcgGAT4BAIUCPYEIAAE5kwgAgwKUBg4NSwUB2wMAfR6ZAoYBnQKOAo0C7wFzOxbcAaAB0AHeAkDwAgG0AQGyBMEPCBoLZgBHDs4BGZoEM84EIaMCBw8ijAIYxAROgARYqQEqkQHTAwAAZCeUAT01HQofVwCnDgABOrkLACXPBwE79wgAATzrDooE5AJLwAOLAfQBfVRhIj1uD0cUQjzeAX6SAn6aAnJ7LAEALE5k3AFo/AFg/AFE4AENTpUDJwoTShtnADEgGl1miwJ+rwKSAaUCR3fVBawFmQFQnQKBASIVdwUmvQGaAfMCpgLTAu4DpQL7Am8rGsACeKgDsAKAAuACjAGAAyHIAV0CATu7CQAjPA=="],"子":[1000,"BAsaDgS5AaIG5RcA1QGEAQAAUB14L4gBNzUXCh9bALMbAIENhAOhAxUGEz4bRwMB8wcANUJR0gE13wELCiI6MDMQQhLaARq3AQoBIAAAeAPAAQXIAQegAQMlAEwALBgBHOUIqAsrAMEBWsECjwEqE4MBA5oBN5oDf8IDedsBKUsAtAE2kAOaAdQCngGHEjyZFAABO/MTAA=="],"字":[1000,"CA4QBAsOGAsEjRrSCrUBWL0CmQESB0YHPwFSM5YCf3MrNxAsKGBqUGwVJpMVZkhtHqkBfm1PGzIPegtmEhcaFiJEPEUUTBaQAVZUdAtArRZlATuTFgABPN0IvgLIARfsAUVkUQBHSi96B0MaEkS2AZYBZyyxB88EtQFawQKPARYLTgU7AbYBPd4DgwHzASdHAIABJowCcOgBckEsqwOPAg4pfwcBxwUANTpPvgExywEJCiAmLjMSMhC2ARibAQgBIAAAmAEF0AEFvAEFKQA4ACwUARgBhga5DH0AAEQbdCt8NTUVDh9bAJsbACM6/RcAowP0AwE5kw8AIzo="],"存":[1000,"BwwYDwQPCwv1CfAGBgs6EzMDAaEHAAc6H14bOwArAAH2B3FIhQ69ARIpewcBkQUANTJPsgEvvwEHBh4mMC8QKhCmARiLAQgBIAAAhAEDvAEHqAEDHQA8ACQSARYB0gWhBZ4CrQFUrQKPARYJTgM/AV4rlgJhrgJZex8zEGAs7AF01AF4OSxNAAE5hwwAIzqZA7QEDhFCD08AXo0BogKtApIDqQKCBIsCwwJlKxaUAnLIA6AC4AK6AoACxAJNlAGBDuEHAABMG2wtfC8tGQofXwCzEQAfPKUOAMEBkgcAAFAbdC2EATUxFQ4fVwCPGgAjOuEWAA=="],"孙":[1000,"Bw0ZDA8LGQSVGIAJ+AGXAbACjwKcAeUBJK0BPmd+D1MoCmZm6gGeAfABsgHmAUtca/oDBhNCG0cDAY8MADUyUboBM8cBCQYgJjIzEC4UrgEakwEKASAAAJABBcQBBawBBSUAOAAsFAEYAc4MqwGvBA4RRhdDAGL/Af4CvQOTApkBQxaMAXTcAa4CpAHSAim0AbME4gKxAVSxAo0BFglGAz8BUi3aAX3mAXlvK0MATDaoAZ4BmAGYATEw2wn7BnwUzANgyAR+tQJEGRnSAUXiBM0BlwN3CiU7EeUGpgUGEz4ZRwMBiwgANTZRtgExvwEJBh4qMisQLhKuARqPAQgBIgAAjAEFwAEFrAEFIQA8ACgUARQBzAi1BegCATnHCQAjOg=="],"孚":[1000,"CAQOGAsMDA8NvRfCBwE5gxIAIzqNEQC5AVa1Ao0BKhGDAQCGASXqAlOGA027ARtPAKQBJtQCcKwCcFko8wSfAgopdwcBzwQAMzpRsgExuwEJCh4qMisSMhCmARqTAQoBHAAAjAEDxAEHsAEDHQA8ACQUARYBjAXFDE8AAEgbcCt4MzEZDh9XALcbACM8pRgAsw2SB8wBJ/ABYWxhAlNOM3YFQxwCOGJ8jgFySyjHBhnIASf0AV1wXQxNPjFuBz8aEjR2eJoBbk8oyRasAR4LbgJLEqICE7oFH/4FG5YGDfcCAAck7AIOmAYshAY6pAU+9QEeab0CDg0+DUMGWjn6AYcBqgKFAaMBNSsafELsAawBxAGsATlE"],"学":[1000,"CgQLGQQODwwMDA/ZBswH+Q4AATvTDgDDBZUDgRgAzQGAAQAATB1wL4ABMzUZDh1XAK8bAIENkAKVAxcKJ3sJAd0EADM6U8YBM9cBCQogLjIzEDYUwgEYowEKASAAAGgDrAEFtAEFkAEDIQA8ACwUARjjCbIJ5RYAATnjFgA/ugFNAkx5FrkBfnlPHU4drgEDIyAeIDw8QRJ8KLgBwAHxFQkrALUBWsUCmQESC0oHOwE+IbYBU84BS1cfMxI4JmxsZG7vE7ADzAEl+AFfcF8MTT41cgc/GhI4dnieAXBPKK0HMMgBK+QBaWBjBlFOM3YDPx4AOl5+ggF2QyqVCgiZA0cOD0YTQwR2U/oCwwHDAUlbAFw+yAGgAbQBpgHnAfUELwCxAVKlAosBEgtKB0MBZiWuAlnKAlGDARsvEmgmgAJs7AFw"],"宅":[1000,"Bw4QBAsiCw6NGtIKtQFYvQKZARIHRgc/AVIzlgJ/cys3ECwoYGpQbBUmkxVmSG0eqQF+bU8bMg96C2YSFxoWIkQ8RRRMFpABVlR0C0CtFmUBO5MWAAE83Qi+AsgBF+wBRWRRAEdKL3oHQxoSRLYBlgFnLPEBnQUAEwAhAQ0BzwYAIVgZpQEAxQQAyAEAmAIEQQIsAiwMDRAcHEyiAS1qMQANswJQCzAXARcAGUofzgEVhgMHtwIA0wQAwgEA0gEaUkQBPAGyB+EM0QEAAEwVgAEliAEpNREGI1cDjxrnAS829RbMAXeYAxYNYgFLEJYCJ9IFT6IGPYcDDxMmnAIW0AREwARQ6ANWrQEm"],"守":[1000,"Bw4QBAsMDBmNGtAKtQFYvQKZARIHRgU/AVI1lgJ/cys3ECwoYGpQbBUmkxVoSG0eqQF+bU8bMg96C2YSFxoWIkQ8RRRMFpABVlR0C0CtFmcBO5MWAAE83QjAAsgBF+wBRWRRAEdKL3oHQxoSRLYBlgFnLP0MqwUAAEwdcCt8MzUZAg86DysAnxkAIzyBFgDDEZkBhAIxwAJznAF1HGNCQX4LUxoaSKYBnAHaAYwBbzSdD+4DBhM+GUcDAb0IADc6U84BNdcBCwogMjQvEDYS1gEcpwEKASAAAKwBBewBB9ABBSkARAAwFgEYAf4I"],"安":[1000,"CA8QBAwOEQ4LjRrSCrUBWL0CmQESB0oHOwE2I6YBUboBT08bNw4sKmRqVG4ZJosVbEBvFqcBfm9TGzIRegtiEhsaFiJEPkESVBiQAVRMdgdAqRZpATuTFgABPL0IxALMARn0AUtwVQRLRjF+B0caCjBiao4BYEsgjwXpCcAEN8gGccQEa+QCZagBVRw9QiOCAQBDFO4BWMIFsAGKB6gBmwRMAQBMPLwBsgHEAcoBuAHIAZABsgEpPKEDOw4TUhdzCEkYOkO+Ac8B5gHlAfIB3wFrV4UO2ANutwGmAp0CrgPbAdIEnwGiBmuPBCETIrQENsQGogHQBOgBhAPEAmnaAbECAO0DfgAATBtsLXwzNRcOH1cAmxsAIzr9FwA="],"完":[1000,"CA4QBAshDQoLjRrQCrUBWL0CmQESB0YFPwFSNZYCf3MrNxAsKGBqUGwVJpMVaEhtHqkBfm1PGzIPegtmEhcaFiJEPEUUTBaQAVZUdAtArRZnATuTFgABPN0IwALIARfsAUVkUQBHSi96B0MaEkS2AZYBZyydBtMHAA8AHwELAbMEABU8EXUAoQMAjAEA0AECLQIkAiAMDQ4YGkCYASlaMQAJlQJICywZARMAHXIjzgIRwwIAxwMAngEApgEYPjoBNgGIBa8EAhZvTscBqgG3AboCnQH+A4cB+wI3Jx6IA1DcA7oB9AHOAWDiARV29QrKAwAAdCugAT1FHQofWwDPEAAfOsUNAIEG2wEAAEgbdCl4LzUZCh9bAK8ZAB88kRYA"],"官":[1000,"Cg4QBAsNDQ0EBASNGuQKtQFYvQKZARYHRgc7AUox/gF3bykvECQmTGhEZhEkkxVoRG0apwF+bU8ZMhF6CWISGxoWIkQ+RRJUFowBVlBwCz6tFmUBO5MWAAE83Qi8AsgBF+wBRWRRAEdKL3oHQxoSRLYBlgFnLIEKzQmRAVDFAnsSC1YTOwUBzwMAB0oVXg8vACcAAdAEowKcBY0BSrUCcw4JThMzBQGBAwADShVmDScAKwAB+AP/C8cJAAc2FWITOwArAAH6CQFEAQCdAkP9DAABO5MNAPUO+QcBO+sPAAE87Q+aAwE76w8AATz5DbACATv3DQABPA=="],"定":[1000,"CQ4QBAsNGQsEC40a0gq1AVi9ApkBFgdGBTsDRi+CAm9rJS8QICJIYkhkESKTFWZEbRqnAX5tUxkuE34JZhQXGhYiSD5FEkwWkAFUVHILQK0WZQE7kxYAATzdCL4CyAEX7AFFZFEAR0ovegdDGhJEtgGWAWcsqwKxBwoTRhc/AT6RAfoBtwKqA48CywJhKxaQAmzcAqwCwAHKAi2eATGTAnSXAbwCuQG0A2G0BCHtAgBYAIgCAKQCAJQCAmECAR1OBU47AylKAOIBAP4BAOoBAEsA9gIAwgQysgN+vgLmAXu2AfEP7gEAAEQbbCt4MTUXDh9bAOMJAAE6tQYAtwWuAwGXCIcCJAH0B5EJbgAASBlsJ3gxNRMOH1sArxQAHzqhEQA="],"宜":[1000,"CA4QBAsPCwQEkRrSCrEBWMECmQEWB0oFNwNKL/oBb2slMxAkIkhiRGQRIpcVZkRtGqcBfm1TGS4TfglmFBcaFiJIPkUSTBaQAVRUcgtArRZlATuTFgABPN0IvgLIARfsAUVkUQBHSi96B0MaEkS2AZYBZyyjBY0EsQJBuQoAiQFa3QKDARYNUg1HBQGbCIMCAAGsCJMLAAGrCP8BAAHoCJkTwwcAAEgdcDF8NTUZDh9bAMsbACM8rRgAnwP2AgE51w0AATrZDewCATvXDQABPA=="],"实":[1000,"CQ4QBAsMDA0TC40a0Aq1AVi9ApkBFgdCBT8BRjX+AYEBbysvDiAsSGpMbg0kkxVoRG0apwF+bVMZLhN+CWYUFxoWIkg+RRJMFpABVFRyC0CtFmcBO5MWAAE83QjAAsgBF+wBRWRRAEdKL3oHQxoSRLYBlgFnLM8H9wX4ARewAkukAVMsSzI1chFLFCoyugFs2gFmXyThArgC5AEVoAJFkAFNKEc2L2YNSxAqLKoBZMYBXFci3Qe3BowDJ6gEY+gCacwBZUBTHjlmD0sSXkKKA6IBogSkAdcCQtkD8AYCEzobRwUCpwEaoQJq/QH6AdkBzgOzAdoFkQGXBDkfJugDPpQFnAGcA7gB2AHaAViCAgysAgGsAeEKzwQAAEgdeC98NTUXCh9fAKcaACM6gRcA"],"审":[1000,"CQ0NCwQECw0QBLUXogiVAVDFAnsSC1oVOwUBwwUABUoVXhEvACcAAcYG+w+9BgAFOhVeDzcAKwAB6gYBQAEAlQI/0RAAATvjEACVCqQCAhM+G0sFAb8KAAc+FV4RMwAzAAG+C+kJnQcBO+sRAAE86RHSAgE56xEAATqRB8wHsAEXxAFFSEsOQU4ndgE/HAI8foYBRyyBDZECsQFWtQKTASIPcwNGNeIBgwFnLy8QIChAcjxsCSaHFmBEZxahAXZtSxkqEXYLXhIXFBYiPDZBFEwWhAFWSHIPPqUXXQE7hxcAATw="],"宫":[1000,"Cg0NDQ0EBAsODwS9F+oDmQFS0QJ/Eg1eFUMDAf8DAAVKE14RLwAnAAGCBbMC/gSRAVDFAnsOC2ITNwcBgQMABUoTXg8vACMAAYAE+w3dCQADPhVeDzcAJwABigUBQgEAmQJBiREAATufEQCZAsYBAAVCE14PNwAjAAGeBAE8AQCVAjvVDAABO+cMAPUOkwgBO/8RAAE8+Q/kBQE75w0AATzFBJgHxAEP6AFDZEkARUotdgVDGBI+tgGKAWMqjQ2TAq0BWLkClQEWCUIJOwFGM+IBgwFjLTMQIChAbjRuESbDFWJAaRqjAXZpTxsuEXILZhATGBYgQDw9EHggsAGcARNgoRdfATnzFgABOg=="],"害":[1000,"CwsODwQLCgoKDQ0EtQ2UDcABDeQBN2hFBD9CL24HQxQaPLYBfmcm/Qz9AaUBVLUCkQESCUoFNwE+K9IBY1sfLxAYHjhaLFoRHqMVXjxnHpkBemVPFyoPdgteEhcYEh5AOD0QeB6wAZIBB1rlFlsBO9MWAAE89QxtAhM+G0cDAekFAAc+FVoPNwAvAAHgBtEMpwQAAGwroAE7QR8OH1sA+xoAIzyNGADfAtoCAABsJ5QBOz0bDh9bAMMSAB886Q8A2QHWAgAAaCmYATc9Gw4fVwC3EwAfOt0QACXZBZUBUMUCexILXhU7BQG9AwAFRg9iESsAJwABugT7DZMEAAdCE14NNwAjAAG+BAE+AQCVAj3pDgABOfsOAOUOyQIBO98PAAE8"],"家":[1000,"CwsOEAQNDAoKHQsMtQ2UDcABDeQBN2hFBD9CL24HQxQaPLYBfmcm/Qz9AaUBVLUCkQESCUYFOwE+LdIBa1sjLxAYIjheLF4RIKMVXjxpHp0BemtLGS4Ncg1aEBcYGiBAOD0QVBaEAVRQcAc+5RZbATvTFgABPOEWqwQaDToDOwySAS2iA2XaA1vjASMnHMgBNKwDggH8AogBfTrzBZUCcJMBqAPrAawEpQG5Ai8DFa4BCztjpgJI4gPIAd4CkAJjqgGnAecB2gFr7gTHAcoFnwHzAjMbJNQCPqwFwAG8BOwBuQGAATdywgFNkgSZAdIEgwGjAi8XIowCOKgEoAHoA74BnQFc0wF8hAJbyALlAaQB9QEY5wFetwFfLzoj1gEjqwECAjhPHiIMvgEcawgDIFQB2AEHyAEDMQAsADQGEQxEKECYARLGAXLaAeoB1AGzAVrtBK4BxgFlqgSrAYIFiQHTAjEjIJwCOpgElAHQA6gBrQFYwQIAvQZwAABAGWwpdC8tFwIPNg8rAP8SAB88hRAA"],"容":[1000,"CgsOEAQdDA0NDQS1DZQNwAEN5AE3aEUEP0IvbgdDFBo8tgF+Zyb9DP0BpQFUtQKRARIJRgU7Az4t2gFxWyc3EBwiPGQ0ZBEgoxVeQG0apQF6a0sZLhN2DVoQGxYaIEA6PRJUFogBWkx4B0DlFlsBO9MWAAE8uQu1A4YBXZoDvwH2A7EBsgSTAaMCMxceiAI6lASuAdgD0AHgAtIBUWDVAzEGEUoPSwOAAVP8ApUBwAODAfgDaf0BJwMdNgNmIz4rCxfKAkLWBMIB2gPuAYkBkAOoAhuQA1foAWFgXRJBbhlPEEpAmgKIAc4CepsBKr8EHRINOg1DCGo/0gKNAZYDe9sBKycauAE65AKaAZgCqAFZSH/zCgAFPhNeETcAJwABggUBQAEAmQI/9QwAATmLDQCtCzqNAUytAnMOCUoTMwMB/wMABUoTXhEvACcAAfYEjQHBAwE55w0AATo="],"寅":[1000,"DAsOEAQMDQQKDQ0EBLUNng3AAQ3kATdoRQRBQi9uB0MUGjy2AYIBZyT9DP0BpQFWtQKTARIJRgc3AUIv0gF3WyUvDhgmOGQsZBEkoxVeQG0apQF6bUsZLhF2C1oQGxQaIkA4PRBUFogBWkx4B0LlFlsBOdMWAAE6oQ3zCYwDE5QEO8ACRZABRQg3TiF+ADsYpgFAwgSGAZMDNKMDKRYNZgVDCqIBK8IDV4IEQ4cCFRsi+AEk5ANqnAN4gQE23QTABwHXBv8BAAHYBtkHaAAAcCmUATs9Gw4fVwCvEQAfOs0OAM0BiQKVAVDFAnsSC1oTOwUBvQQABUYVZhEnACsAAb4F2w6tBQAFQhNaDzcAJwAB2AUBQgEAlQJBuQ8AATvLDwDpD+8DATvvEAABPPEQngIBO+8QAAE8"],"寇":[1000,"DQsOEAQMCgsKBwQjDA21DZ4NwAEN5AE3aEUEQUIvbgdDFBo8tgGCAWck/Qz9AaUBVLUCkQESCUYHNwFCLdIBc1snLxAYJDhkLGIRIqsVXjxrJp0BfmVPGS4PcgleDhcYFh5AOkEOTBaQAVBQcgM+8RZbATnTFgABOrEThwWlAUyVAnkqF3cBxgHnAYIG0wL/BFsbIKwEarwF6gKVAewBoQHkAgAAcCeUATk9Hw4fUwCXBwABPJkEAJcLkwEAAEAZZCd0MSkTDh9TAPMMAB86jQoAD8YDAAB0K5gBPTkdDh9TAJ8JAB88tQYA8QuOAQIRNhlDAwHTA/MBAAGYBJEG9wMBOY8JACM6hwQDABMAHwENAYUFABUoG4gBC40BAJEGAIgCAIADBFEEPAIsDBUOHBZIdCVWNQAN5wFUCTgXARMAGVYf9gET1gMFhwMAhwYA3gEA7gEYWkIBPgHcBesCAAaVASaLAoIB6wGiAsMB/wFPOyLMAVTcAcQBYOIBEPoBBYwBrQutAdQCOdQDe5QCd3hlAkViGUsSQjjyAX6qAny6AnKHASY="],"寒":[1000,"DQsOEAQNDAcHCg0KCgq1DaANwAEJ3AExaEEIP0IpbgtDFho2sgF2ZyChDeMBqQFWsQKTARIHRgc3AT4r1gFrVyUzEBgiNF40Xg0g5xVcQGUWoQFyaUsXKg9uC2IOFxgaHkQ8QRBMFnxUSHAPOrEXWQE5lxcAATqVBKkK6AMFkAUrkANBxAFDJDtOJYYBAUsYkgEurgNSrgRI3wIYwQP0ApwCDfQCMdQBP1g7BjNKHWICMxZeOuoCcJcCLLUJ9gYCDyoXMwMBkwX7AQAB0AWnBQ8CDyoVNwUBkwX7AQAB1AWJArsFkgF/ygPXAaoEsQGfAjsjHPABRMQDtgHoAsoBaWb9CQJ8W7gDnwGQBHX5ASEDF0oFbjMTK+4BNM4DmgH2AsIBb2zxBOYCAABgIYABLzkbDh9TAKMUACM8gRIAnQHOAgAAYCGMATc5Fw4fUwCLFQAjPNESAIkElwMAAGwjlAE3PRsKH1sA8xoAHzyZGAA="],"对":[1000,"BgwZCxARBJ0PjAfkAS+UAneEAXUYYzo/cg0/HCI8cpQBrgGYAYMBOrEL8AUGE0IbRwUBhwwANTpRvgE1ywEHBiAyMisQNhS2ARifAQoBHgAAmAED2AEFuAEFJQBAADAUARoByAypBOkCAABEHWgrbDUpFwofVwCTDwAfPKkMALsWG8ACe+gDjQLgAv8BZW9MTyB3JklWEWomLzYyYNIB9AGqAoYC6gL0AdMBZLUIpgKhAVKlAocBEg1CB0cDSrsBhgKFA/YC9wKSBNUC2wKLATcamAKOAcwD4gLgAogD8AGYA0HCAZkBAAE5mwsAIzo="],"寻":[1000,"BwQNGAwEBAvtGNgJATu/EgAjPMERugKVAVDFAnsSCVYTOwUB+QQABUoTYhEvACcAAfYFAfsFCil/BwG3BQA1OlG+ATPLAQkKHioyLxIyELYBGpsBCgEeAACYAQPQAQW4AQUlAEAAKBQBFgH4Ba8NswKEAiHMAl+sAWUwWS5Beg9LGCZAwgGIAfYBenso7RHAAwE5hxQAIzq9FOwEATv3EwAjPPUWsQYAAEwbdC18MzUXDh9fAOcbACM6zRgA"],"导":[1000,"ByMEDQQLDBjtBeIMAQS1AkMvAAHJBAAVKBucAQmlAQClBwC8AgDQAwZZAjwEOBAZDhwaTHotXDUACfcBVAtIFQETAB1eH54CE54EA8MDAI8HAPoBAJICFmZCAUIB1gTtEQABO9MQACM86Q8AlQFQxQJ7EgtaEzcFAesCAAVKEWYPJwArAAHmA3XPAgE5jxEAATrVFJkEAABIHXArfDM1Fw4fWwC/GwAjPKkYAP8RVfABI6wCXZgBYSBXOjt2C08YHjqeAYIB0gF2ZyjtD6YCEil7BQGbBQA1Pk/KATPbAQkKHi4uMxA2DtIBHK8BCgEeAACsAQX4AQfQAQUpAEAAMBYBGAHgBQ=="],"射":[1000,"CwkECwwZCxsGBAQEtQyoBNIBywHOBcMC2wNxJyKIA3jUBNACsQG4AZ0CAJkBEgE57wsAIzqRCpAIDit/BR4bUkdSRyMdgwEAGDQ0qgENPoUJ7QXAAUPgAYMBXHsKYU43dgM/HghKUp4BhgGUAUc8jQrKBQITQhtLAwH9CwA1NlGyATPDAQkGICoyJxAuEqoBGo8BCgEeAACIAQXAAQOoAQUhADgALBQBGAG+DJUE9wIAAEAZZC1wMS0XDh9XAJsOAB88tQsAuw6AAokBUMkCfRIJXhU/AwGXCgAxLk2qAS+vAQkGHCYwJw4qEp4BGIcBCAEiAACAAQWoAQWgAQUhADQAKBQBGAHcCrcIQqUCPy8AAeEG8wEAAeIGrQmFBAE7uwgAATy9CIQCATm7CAABOr0IggIBObsIAAE6"],"将":[1000,"CgsMDA0OBAwMGQzlCuwMBhM6G0sFAZkNAAk6F14TMwAzAAGcDrMG4wl4IqwCdNACkAGZAUwtF3JZ1gLdAcsBdQQPEiMXCXu8CNABM/wBb2htDFlGNXIFPxwKQG6MAZoBggFbLvESngIKDToJSwJ2YdYCzwGWA7cB4wE/KxqwAUbUAswBmALiAVFqqQjdAaEBTrECgwESCVoJRwPqAa0B6gSPAq4GzQGPBEUnILAFftwH8AK5ApICYQABOZ8KAF06xwKlAcABE+wBPXRHFD82LWYLPxYSKHZcogFOTxgV7wXUASeIAlmEAV0UTz4zagtHGBI4hgF4tgFwVyaRDJ4DBhM+GUMDAbkGADU6T8IBM88BCQoeLjAvEDIOxgEeowEIASAAAKABA9wBB8wBBSUAQAAwFAEYAfoGwQS7AQAAPBtoK3AxLRcCDzYPKwD7EQAfOpUPAA=="],"小":[1000,"Aw0OGu0U/AjgAm3AA90B9AHHAUyfATZlhgEVVyQaXq4BzgH+Ac4BogK4AYsBTMsMGrEDSw4RPg9LAl53tgKPAqIDgQKLAmErGKQBVJACzgHcAeABoAHcAZkHzAStAxkGEz4bSwMB5wsAOUJXzgE32wELCiQ2NC8SPhTOAR6rAQoBIAAAdAOsAQW8AQeYAQMhAEAANBgBGg=="],"少":[1000,"BA8ODQuFGrAFEg9GB0sGigLVAeIEnwK6BbUBogZtywMhEyisAzL0BYIBmAXIAbgEsALtAd4BowuABA4NPg9LBGZ1wgKVAqoDiwKDAmkrFpwBWpgC2AHoAeQBuAHgATlgkQwJzAJXtAOrAfQBmQFYfSJNdhNPHDJGygGeAYICogGOApABfzqzAqQCBhM+G0sDAacIAAtCG2YXMwAnAAGyCQ=="],"尚":[1000,"CAwHCxsNDQ0EiQXODPgBLbQCbZABbyBfPj9+DUsaFkaaAZIB1gGIAW8w3QlUnQMTAhNGHUcDAZcEhwIAgQmwBI0DYw4NRg8/BpoBY/YCuQGvAT0vFnhOmAL2AaEDhQMnAIkBVNUCgQESCV4XNwMB6QcAMTZPsgExvwEJBiAiMi8QKhCiARaLAQoBIAAAhAEFtAEFpAEDJQA0ACgWARa7Fq4IAUIBAKECQYkVAAE7oxUAAY8JAAc+FVoROwArAMEGxgcBPgEAiQI9hQgAATmTCAABtwQABT4RWg83ACMAsQmaBSMAkQFOvQJ3EgtaFTsFAfEDAANGFV4RLwAjAK8IqgGdCQABO5sJAA=="],"就":[1000,"DCILCwwNEQwWCwsNBIkYyAgAEwAhAQsB1QcAFyARRQC9AQBAAGACGQIUABwKDQ4MEihkKIYBGUAxAA3FAjwLKBsBDwAZViPeARPPAQD3AQByAIIBGiY6ASwBugi/D8IEuAEZ2AFHaEsEQ0Ipagk/GBo+vgGSAVsuaaUJDg1CFz8CYnmaAssBqwFFNxJ0WNQB+AE9igGxBwO8AS3UAWNkXQJNRi1qATsYBjhedn5wRyrrBXwABT4RXg8zACMAAY4EATwBAI0CO40IAAE7nwgApRHMBAYTPhtHBQbfAQqbA1r3AuoBzQKmA58C3wJ1MyCkAn7kAqgCvAHSAkT+AgioAwHmAbEEY7wBH9wBT2hPCENCKWYFPxgOLGpkhgFcQyK/DfULAC8yTZoBM6cBCQIaFjQjECIQhgEYcwgBHAAAaAOIAQOEAQMZACwAIBIBEgHEBYECAL0R5AMAAEgZcC1wLzEXCh9XAJcNAB88kQoAmwvsAgAASBtwK3QzNRUOH1cAmw8AHzqFDAB/6wGJAUqxAnMOCVYVMwUB/wIABUYRXg8rACMAAfgDkQHzAgE7owkAATw="],"尾":[1000,"CAQEDRANCgsh7QWYDMEUAAE5vxQAAZMCwRQAATm/FAC9E4gDIwCRAU7FAncSC1YVOwUB1wIAA04TYg0rACcAtxTQAwEUATC5AkMzAAGTBACJAR6zAn65Ao4CqQLrAXs7FNQBrAHIAYADOJYDAcYB1RFuqQJ/OhuLARr6ASGGBUnGBTnbAhEPJPgBFJAEQvwDTrgDTtMNgwT9D5IBmQF+AAB8JagBNUEXBh9TBe8SrQGjAf8B1RKkAaUBhgEAAHwnuAE7TRUCDzYVIwHnFb8BwQjyBYECAAARACMBCwHVBgAfRBWNAQDdAwCgAQDoAQI1AigCKAoRDBgWRIoBIVIxAA33AUwJMBkBFQAdfiPyAg3nAgDvAwCqAQC6ARpGQAE2"],"居":[1000,"CRENBAQLDQ0EB5UFrAwBNLkCRy8AAc8DAG0S/wFKiwKWAYkC/gH5AcMBazsU3AG6AdQBoANAsAMBzAEB0AOtEwCRAVLJAn0SC1oVOwUBlwMCBUYRYhEvACMAAZYEjQHtAgE52xMAATrVE+4CATnTEwABOu0U2QQAAEgbcC18MzUXDh9fAL8VAB88qRIA2wHHApUBUsUCfRILWhU7BQGDBAAFShNeES8AJwABhAXXDOkEAAM6FWIPNwAjAAGUBQE+AQCVAj3RDQABOecNAPENpQMBO+8OAAE8zQmcCAITNhlHBQGpBIMCAAHyBA=="],"属":[1000,"DQQEDRELDQQNBA0LDhuZBpwM0RMAATnPEwAB5wHZEwABOdcTAJUT3AInAJEBTsECdxILWhU3BQGzAgAFShNiDycAJwDDFLADARQBMLUCQzMAAYkEAG0W8wFK/QGaAfUB/gHpAccBYzsW5AGqAdwBggNEmAMByAH1D80F0AEh4AFZSFMiO2IRPxgOKG5ejgFUSx7HDHIBPgEAkQI9uRAAATvTEAAB2wMABToTXg0zACMAzQjICfkBAAGFB/cBAJ0HxAUjAIUBRq0CbQ4JShUzAwH1AQAFShFeDSsAIwCHDXjZDQABN9cNAJsBqAIBPAEAjQI75QwAATn3DAABnQIABz4RXg0zACMArQGrAowBAOgDBtgEDMECCAUj5gEVjgUxtwMfIh87BckL8Aj1AXcaC14EPw7yAQ/2BBmmBQ+/AgIPJuwBCPwDHPADJrQDJskD3QUnAH1MzQJ5DglaFzsDAckCAC0uRZ4BLasBBwYaGiwnDh4OigEWbwYBIAAAZAOQAQWIAQEdADAAJBIBEg=="],"履":[1000,"ERANBAQMCwwMCg0MBAwNDAQEuQSuDAEwuQJDLwAB1wMAhwEivQJ6zQKCAr0C3wGHATsUyAG4AbwBnAM0qAMBygEB2APpFACRAVDJAnsSC1oVOwUBgwIABUoRXg8vACcAAYADiQGBAgE78xQAATzhFIICATnrFAABOo0IoQUODUYTOwSKAXmaA/EB7wFNMxZ8PvQBqAHcAcQBSWCpAsABDg1ODzsGdk3SApcBuwEzMxyMAT6sAsgBWWj5BzkKDUYXNwBib8YC4QG/AUk7FFw6sAGgAZQBtAEtWOkDnwYODzYJQwR6XZoDxQHjAT8vGHgy4AGGAcABmAE9RsEJqgUAAGQnkAE5PR0KH1cA5wwASTqtCQCjCOMFlAFt/AORAZQFT/0CEQMXSglmNxMr7gIk1gR0vgO2AZMBiAHdBzqlAUqBAnkeE4cBAIoCvwGmB90BiwUtFyLIBEDsBvIB0QG8AWkAATvzCABpPJsFtgIGDT4RLwMB8wUABz4VVhEzACsAAaQGgQFS/QaBAgAFOhFaDS8AIwAB2AMBPAEAgQI7tQgAATnHCAChBzqBAUSZAmkmF1sFAdsCAAVGEVoPKwAjAAHIA4EB1QIBO7MJAAE8tQmyAQE7swkAATw="],"屯":[1000,"BggLCyELBJEIwAgCEz4bSwMBS/8BAAF2ASLJAT85EwG/BCEAY0G/Al4gDnQkMQY/RwHIBNUV9AIAAEgbcC18MzEZCh9bAO8aACM81RcA1wfiAgITQhtLBQHhCwAtZCepAQCBBAC8AQD8AQQ1BCwCMAwVDhweVMABKXgxAA3dAlQNNBkBEwAjlgEjlgMLiwMAkwQAvgEA2gEgXlABQgHIDNkM0wQCE0IbSwMBjwUABToVYg8zADMAAYgGhQHNBAE72xIAATw="],"山":[1000,"BQsICwcEmQWACT0RAcUIIQBvScsCZCAQfCIxCDtFAcoIpQMwBhVCG0sFAUeLAgABdgEinRkRBhM+G0sFAesJAAdCFWIRMwAzAAHqCucH+AIGEzobTwUB1QuLAgABpAyFDPsLATn/FQABOg=="],"己":[1000,"BQ0cBAYE5Rb2CysAlQFW3QKDARYNXhdDBwG/BQAFThVmDSsAIwCvEsUDiQIAAWkAN9gBI70BAJkNANwBAMgBGC0sGBxEdjyOARU8OQAF8wJoDUwVARUAIY4BMe4CGdMCAJsNAOIBAK4CJpoBYgFYL+4KqRQAATuDFAANpwQBRL0CQzMAAc0FhwIAcc4FzRIAATnLEgA="],"已":[1000,"BQcNHAQE5QS2CY0DEwYTNhlDBQG1B4cCAKkSpgorAJUBVN0CgwEWDV4XQwUBpwUABU4VZhEnACcApxLDA4kCAAFhAD3cASXNAQClDADgAQDIARopLiAcRHhAjAERPjUABfcCaA1MFQEVABdKJ74BHc4CEYcCAJcMAN4CAOYCYAGCAe8B1grxFAABO8sUAOkCmwT1EQABN/MRAA=="],"巳":[1000,"BQ0dBAYEoRfSCysAmQFW3QKDARYLYhlDBQG3BQAFShNmES8AIwC/EqkDiQIAAWEAPdgBJdUBANkMAOQBAMwBGDEwGBpEdkCOARU6MQAF8wJsDVAVARMAGU4nwgEd0gIPgwIA1wwA6gEAugIongFgAVpp2gXVEgABO9MSAGeqBQFCuQJBLwABiQqHAgBpigrVEgABOdMSAA=="],"巽":[1000,"DgcHDQwKCyEEDQQgBA0E3RXgBgIRNhc3AwGHBIcCAAHMBNsFFQIRNhc7AwGHBP8BAAHMBJUE7wUSDVoHRwiaATO+A2n+A1v7ARsfHugBLNgDepQDiAF9Os0GE/QCH/QDTagCU4gBSwg9RiN2AjcYkgFMogSkAYcDRLEH2gQAAHQrnAFBPRsOH1cAjxcAIzqdFACxA8sBAABEG3AveDExFw4fWwCbGwAjOpEYAI8JiAoBBKUCPy8AAf0DABM4D20AjQMAhAEAxAECKQAgAiAIDQoYEDhgHTwxAA2vAUQLMBMBFQAZciG6Ag2vAgCrAwCWAQCeARg2NAEwAZQEkQmFAgE7+wcAATzJBoYChQFGpQJvDgdKES8DAZUCAAVGE14NKwAnAAGGA4kBAAE78wcAIzzjDTwBBKUCPy8AAf8DABU4D20A+QIAgAEAxAECKQI4ABUSGBA0YB04LQANqwFECTAVARMAG2oftgINrwIAowMAkgEAlgEWNjYBLgGYBPkIhwIBOecHAAE6zQaIAoUBRKECbQ4HShEvAwGRAgAFRhFeDysAIwABggOJAQABO/MHACM8"],"师":[1000,"BwsPGgcLCQT9BfwKBhM+G0cDAcsHAAc6FVYNLwArAAHCCPkH3gECEzodSwMB+QUAywGaAesChgOvAusCczcYoAJ6uAKqAnjcAgHEAQHGBtERjQSFAVDFAnkSC1YTOwUBiQYAMypHigEtmwEHAhwSMhsMIhBmFlsIASAAAIQBBZQBAxkALAAcEAEUAcoGwwTpCQAHciFfACcAAYYN/QEAmQZyAABAGWQrdC8tFw4fVwCnEQAfPLkOAJMNrwKpAkEzAAHpBwAFbiVbACcAAZYI7Q0AATnXDAABOg=="],"带":[1000,"CgsEDw0LGw0LCwrVEfYMAhVCG0sDAYMEAAc2E14LMwArAAH2BPEMswUBOesWAAE6vRUArQFauQKXARIJRgc7ASobdkWGAT87Fy8MECQwXixeDSC/FYIBOF8CoQFib2cbUhmGARA6NCxCXR5MFqABhgEFaJUNiwICEzoZQwMBhwcABzoVXg8zAC8AAfwH4QfdAY0BUtkCfxILXhU/BQH/AgAtMkOmASuvAQcGGh4qIw4mDJIBGHsKARwAAGwDoAEDjAEDIQAwACQUARIBxgOzDscEAAM+FWIPNwAjAAHyBAFAAQCZAj+xDwABOccPAOEQqggGFT4bTwUB8QMABToRXg0zAC8AAeQEowsRAhVCG0sFAYMEAAc6EV4PLwAzAAH6BKUUqwEAAHAvnAFBOR0KH1cA8xsAIzqFGQA="],"帮":[1000,"Cg0bCwoLCgQJJQ/lBZQEAUIBAJ0CQfEQAAE7hxEAAYEEAAU+E2IPNwAnAMkR6AQjAIUBVN0CfxILXhc7BQHjAgAtMkemAS+rAQkGHh4uJxAiDoYBGHMIASAAAGgDkAEFjAEDHQA0ABgSARTnCNYEhQMTAhM2GUcDAe8FAAU+E14RKwAzAOcM6gzNCwC5AXQAAHArnAFBRR8KH18Axw4AS5kD/QsAvQF4AABIF2gteDMxFw4fWwCDDwB9qgL5CQCtAW4AAGwtoAE/ORsOH1MA4wwAmRGOA+UHAAE74wcAowE8AT6lAj0vAAGjBwAHbiFfACMA4QfOBy8ApQFKkQKRASoPjwEAOiemAWeuAWdTIbwCRZgCnQEBUQRh7gFjnwIHABoWLBcKOhSjAQgBIEwAzAEAOQAoADwEHQYsCiwmASAASNoBiAHnAUg8MJABigGMAYwB4xGCAYkDEwYTNhlHBQGxAwCDAZ4B2wGmA7UBjwNBJxy4AkLEArABhAHQAQF6"],"常":[1000,"DAQNDQ0EDg4HDAwbCPkI+AWlDQABN6MNAH/wAgE+AQCVAj2FDAABO5cMAAHtAgAFQhNeDTcAIwC5DdIDIwCJAUq1AnMOCVITMwUBxQIABUoTYg8rACMA7w+DAQFCAQChAkGJEQABOaMRAAHPAwAFPhNiDTcAJwAz4ArlFgABOeMWABOYAUUAPG0mqQF6c0sZThuqAQMjJBogQDo9EngkvAGsAckVCCsArQFWuQKTARILSgc3AUotggJzayMzECQkVGBEZOcLjgOVAxMCEz4bRwUBuQKHAgDLB+4CzAEb7AFRcFUES0IxbglDGgo0ZmqaAWJPIsUPFpEDUQ4PShM/BmY7ugKTAZsBOVMARDScAYQBjAGIAYECzwgnAIUBUNUCew4JXhc3AwGnAgAvNk2yAS+7AQcCHCYwJxAmEKIBGIMBCgEcAAB4A7ABA6QBASEANAAkEgEQmwnkBIECAAHJBgADMhdiFT8AJwA="],"干":[1000,"AwsLCKUB4gaFGADZAYoBAABMH3wviAE5ORkOH18AzxsAwQGwBc0UANkBhgEAAEwfeC+EATc1FwofWwCXGACZCzqRAgABywwABTYVZhE/AC8A"],"平":[1000,"BQwLCwgMkQa8CuABT4gCnwF8jwEIbUZBegVLIAJUggG6Aa4BtgFXRrMEpwWJGADNAX4AAFAddC2EATM1GQodXwC/GwCxAagHgRUA1QF8AABMG3QtgAE1ORcOH1cAwxgArQs4iQIAAeMMAAMyFWIRQwArAPEI3guRA08KDUYTPwKSAYMB9gL9AbsBVzMUUEa4AbgBsAHSAQ=="],"年":[1000,"BgsHCwYMDK0BrAOFGADRAYIBAABMHXgvfDU9Fw4fWwDDGwCdDvYHlQIAAdcLAAV6I2cALwD7B9II2Q8AwQF2AABEG2wrfC8xGQ4fWwCHEwCDATwBRMECQy8AAa0EjwIArQKkCp0DUw4PRhNDAuoB6wH+BPcC4wJ1LxjAAVr4AoQC1AKyAiOdAaUQAMkBfAAASBt4K3w1ORkGDzIPJwCzFAA="],"并":[1000,"BgsMBw8MDLEBvgWRGADNAX4AAEgbeC98MzUXCh9fALsbAHnSBP0VAMUBfAAASB10LYABMTEZBg8yDycAoxkAzRA4kQIAAcMKAAV6I2cAKwDzCe4KkQIAAe0DAGc2zQGSAcMBmgKxAcYDmwHTAj0nHNACWKADxgHcAdoBUO4BAYABwwGkB+gBK5gCbYwBaRRZNjt2C0MaEkKWAYwBygGCAWMurQ0cqQM5DhFCF0MCalXWAs0BrwFPWwBQQqgBpAGYAagB"],"幸":[1000,"CA0HBwsMDAsLhRjWBwoPRhdDAjotqgFpwgFlXylTADw2eIYBaIwBJTrzAu4EAhM6GUMDAZcEiwIAAd4EjQKBDgAFdh9nACsAAcQGjQIAvQfsBgAATB10LYABMTUZDh9bAMsVAB88oRIA6QPrBwAATB1wK4ABNTkXBg82DysAjxoAHzrdFgAV9gMAAEgbeC2AATU1FQYPNg8rAOcWACM6vRMA2QOkBAAAUB10LYABMzkZDh9bAN8bACM8qRgA8xBFxAEl5AFdWFcGTVYtegE/Hg5MngGoAV86"],"庆":[1000,"BgwPCwwQC7UStAZs0wHAA8MC5ATfAd0CPQcXXg2OATkTL+oDfqYF3gOXAdYCpQK0AwYbUhc3AxLjAZIBlQPuAtcCogWLApMEWSMa3ANqzASgArQC5AJwmgMH5AG1CaECAABQG3gviAE1PRcOH1sAixQAHzy5EAD/CdAG2AEViAJHfE8YRzozdglHFBouigFkqgFgSyCvCZcCAS61AkEvAAGRBAB3JosCdosCigL3AeMBZzsW0AGOAcABxAI42gIBrAEBlATlFngAAEwZbC14MzUXDh9XAOcXAAE8sRQA"],"序":[1000,"CQwQCwwWDg8EBO0NlA3cARmIAkuEAVEQSToxdgtHGCIuhgFopgFgTyKnCZ0CATC1AkMzAAHhAwB5Ho0CcpUC+gGDAtcBbTcUvAGWAawB1AI44gIBrgEB5AOFF3wAAEgdcCt8NTEVCh9XAOMXAAE6oRQAiw3vAogCC+gCOeABSVhJAjtWGUsMRjKOAma6AliLARq1BqsHAC8+T7IBL7sBBwIcKi4rDi4OqgEakwEGAR4AAIgBA7wBB6gBAyUAPAAoFAEUAZgFiQIApQcAqQFSrQKPASYPdwM+I8YBX9YBV1cfNxA4KIwBdoABdiUqrwPQA7UBVLECkQEWCU4FQwFmK8oCYd4CW48BIS8ScCqYAnaAAnxFLt0DzwMBO8sTACM8/RDQAwE75w4AIzw="],"应":[1000,"BwsMDA4MEAztGowBAABAG3AtdDM1Fw4fVwDDFgAjPLUTALMKyAjIAWnwAckBbLEBBIcBSk9yDUckCGpm8gGmAegBW1qPBVfQAXP8AdUBbLcBCI0BSlN2C0cmDGxq/gGuAfQBY2D9EjQOHYMBBEZlugGFAvIBmQKKApkCiwF7MxRogAHEAa4CrAG0ApQBnAItcv8JrgTUARmIAkuIAVEYRTozcgtHFBowjgFmrgFiTyKHCaECATC1AkMvAAH/AwB5IosCfo0ChgL3AeMBZzsW0AGOAcQBxAI03AIBrgEBggSpFoABAABIHXQtfDU1FwIPOg8rAJMXAAE6zRMA"],"底":[1000,"CgsQCwwKCg4aDQuFDqgNzAET8AE7eEkMQTovcglHFCo82gGKAWcskwn7AQEwuQJDMwAB9QMAfR6ZAnadAvoBjQLXAXE7FsABmgGwAd4CNPQCAbQBAfYD2RZ8AABIHXArfDMxFwofVwDjFwABOqEUANMJ5wnEAR34AU10TQxFOi1qBTsUEjB6ZJ4BXFMi0wK8BwoNRhNHAwGDAQYAagCLAQABdgF2M/sIWBaoAlT8AnDFATwhGU4jhgJ7vgKVAa8BSWGcCT0TAf8H3wEzWUA0KwZNOjEbCesBngFoIjgiARgBxAfJCkICmQFcwwLQAasC0ALrAfEBQywNNAYVGBweUGYhNDUDM/cBSCskMRsTKhuWAQCyASRTHJYCWvYCggLmAb4CcuQCA74B+QgIOhmPASDyARX2BCWqBRfDAgUPJugBDIAELPADMrADNpkBGLUB2wMAAEQbbCt4MTEXDh9bAMsRAAE6qQ4A"],"庚":[1000,"CQwQCwoSDQ0EBP0NlA3QARX8AUd8SxBJPi1uCUcWHiyCAWCaAVxHHq8JjQIBMLUCQy8AAekDAHsikQJylwL6AYcC1wFvNxa8AZgBsAHWAjTqAgGuAQHsA/0WegAASBtwLXwzMRUKH1cA4xcAATqhFACRAtMDAABgKYwBOTUbDh9TAPMVACM6wRMAxwfSAwITPhtHAwK7AQq/AkqNAsIB3QHiArUBygSPAasDNyskzANKsAS+AaAC8gFwrgII/gIB5gH9AZcGfJEByAPVAfQEgwGFAxcDF0oHbj0XL/4CLK4EpgGCA4ACc7IB+QXgBJEBUMUCexILWhM7BQHjBAAFRhFiDysAJwAB3gWRAcMEATv7DwAjPKkQxAQBO4MQACM8"],"度":[1000,"CgsQCwQODgoECwuFDqgNzAET8AE7eEkMQTovcglHFCo82gGKAWcsqwn7AQEwuQJDMwAB9QMAfSKZAnKdAv4BjQLTAXE7FrwBmgG0Ad4CNPQCAbQBAfYD2RZ8AABEHXQrfDMxFwofWwDjFwABOqUUAK8C5wYBO5MOACM8tQ0AwQFSmQKHARoLSgdPAOoChwL6Ca0C9wY5GyKgBDaIB7QBpAWCAr0BrAHfCgCQAYkB0APBAdwEgQHkBU2hAw8BFVYHdj0PMaIEKtoGnAHmBI4CtwHQAbEPpAUAAHArlAFFPR0KH1sA8xQAHzqJEgDPA6sCATvLCAABPOUK9AMCE0IbSwMBqwQABToTXg0vAC8AAZwFywUTAhM+G0sDAcEEAAc+EVoPMwArAAG0BQ=="],"康":[1000,"DAsQCwsODQsZDQoEBIUOqA3MARPwATt4SQxBOi9yCUcUKjzaAYoBZyy3CfsBATC5AkMvAAH1AwB9IpkCcp0C/gGNAtcBcTsWwAGaAbQB3gIw9AIBtAEB9gP9FnwAAEgdcCt8MzEXCh9XAOMXAAE6oRQAgxHRBsABD9wBN2w/DDs6J2oHPxYmMs4BdlsmhQpuVJMBxALNAZwDjQHMA1fpARsDFUYHZjkXK7oCPpYEsgGGA5YCb9YBkQrJAQ4JOgMzCFYZ9gFBhgJBbxkjFlgk4AFszAFqSSjHE+kDdBagA2CEBH6NAkQdF74BR5oEvQHjAnMGIzcPtQv6CgYTQhtHAwHhCQAzLlGuAS23AQkGHiYwJw4mEpoBFoMBCgEgAAB8BagBBZQBAx0APAAkEgEUAaYKgQe3AYUBSJ0Cbw4JQhErAQH5AwAHRhViEysAJwAB8gSZBJkBAABYJ3w5LRsKH1MAuxUAHzytEwCTAv0BATu3DwAjPM0P+gMBO4cPACM8"],"延":[1000,"DAgLCwsOBxIIGQ8EBIkR2AgCFUYbRwUBSfMBAAF2ASK9AUc5EQHVBR0AY0mbAmIcDmwkLQhDPwHWBZ0MKAAASBloL3AzMRUKH1sAjwcAATr1AwCxAt0DAABEHXAreDU1GQ4fWwCPDgAfPP0KAIUD/AgeC2IBRxDuASPyBEG2BTPTAgkTJPQBFIAEPOwDSKgDSpUBJLsEowoAAHIAYwAnAAHmCIECGI8MOyozkgGTAaYBpQGiAZkBQzklAHcx7wFiKA58Gi0CczdANKQBngGwAawBlAGgATE4LwCVAUyxAocBFgt2DY4BA0cGJ1SfBYkGmAHdAbADiwLcBIsBoAYvjQQAVACIAgCcAgCMAgJlAAEbVgdaNwMpRgDaAQD2AQDeAQBTAJYEAKoGPtoEpgGuA7oCmwH8Aa0G3gGZAUyZAnsiF3MBKpMBngGdAoYCgQKmA9cBtwJTJxzcAnqYA8YC0AH+AiXQAYUBAAE77wUAOTzJBLwEATmjBwAjOg=="],"建":[1000,"DQ0LCwwKBAQSCBgPBAT9F7YLkQFQvQJ5EgteFTcFAY0EAAdGE14PKwAjAAGMBbcDvgEGEzodTwUBvwsABzoXWg8zAC8AAb4MzQeBBwAAQBdoK2gtMRUOH1cApw8AHzzJDADxApkBAABEG2wpeDExFwYPLg8rAOMSAB880Q8A3QKSBwAAaC2MAT85HQ4fWwCHFAAfPMkRANsBiwIBO/sMACM8qQ2SBAE5gw0AIzrPAhsuM4oBkwGqAaUBmgGZAUM3IQBvMfMBYiQOfBgtBHM3QDSkAZwBqAGuAZQBoAEtOCsAlQFMtQKHARoNdg2OAQFLBCdW2wSLBpgB3QGsA48C0ASNAaAGL4kEAFwA/AEAnAIAkAICZQABGVoHVjkHJ1oAvgIAvgIAYwCWBACuBj7SBKgBrgO6ApcB/gH1Bd4BnQFOmQJ9HhdzASqTAZYBmwKGAoECngPbAbMCUx8e0AJ6kAPGAsQBgAMlzgGRAQABO5MGADk8sQS+BAE55wYAIzo="],"廿":[1000,"BAsLCwS5CIQNmQMVBhM6HU8FAZsNAAk6GV4PMwAzALEMng6ZAxUGEzodSwUBhQ0ACUIZXg8vADMAuxOQCrUYAMUBgAEAAEgbcC94NTUXDh1XAM8bALEHwQehDQABO58NAA=="],"开":[1000,"BAgPCwvFFWkAAzIXYhFHACcAAe4MiQIA7wntBAB5NusBmgHdAZoCxwHKA60BywJFKxzUAmKkA+AB3AH4AVCQAgGWAQHsBJECAIUQkwQAAEQfbCt0MzUXDh9bAIccACM6iRkAH5gGAABEG2gpeDExFQofWwCPGQAjOokWAA=="],"引":[1000,"BxQLBB8NBASNB8YIbwAlBgovJnsmgwEqfxMtIQB/RZ8CbiwMgAEcNQhXRxQqLIIBLJQBKIwBCTSBF+IDBhM6HUsFAY0NAAc+G14PMwAzAAGQDvsIzwcBOfsKABU6xQkAoQFSsQJ9EgtODz8BHq8Bep0CpgHBAWcnViHmASOLAQAAHho0MxAmEu4BGnsMASJkA/QBCdgBBzEAOABMCiEOTBqAAbQBcJQCHagBd+QGlQFQwQJ7EgtaEzsFAdMDAAVGE2IPKwAnAAHQBHHBAwE7qwkAATyxCcIDATv3CwAjPA=="],"弗":[1000,"CBMRCwQEHA0EzQfSB2sAJQgSN0adAU6dAR85JQCDAUObAm4sDoQBGjEGW0cYKjh4PIYBMIABETCdCeAEAhM6HUsDAasFAqsBdrkCmgKTAo4E4wGTA1MnHtQCWrgD4AH0AYoCYKwCAaYBAfQF+QkXAhM6G08FAaENAAc6GV4PLwAzAAGgDrUJnwgBO/8WAB088RTsAgE7zxMAHTyJFOsCkQFMpQJ3EgtKDTsDDosBSrsBanNHG0IZpgEXXwAAGhIwHxAeCm4WRwYFIEQB0AEFLQBMAC0OOBps0gEZwgGHAt4FkQFQwQJ5DgteFTcFAfcCAAVKFWINKwAjAAH0A6EBAAE5mxYAIzo="],"弟":[1000,"Cg0MCgcEBBwNBBPxF9wMCg9KF0MCPiuuAWe+AWVfK1MAQDZ8iAF8igEpOpMMB9gBH4QCU3xXEE06MXYHQxgSMoYBcKoBZk8kxQepCJYC2QGeB9sCvwRzKyLEAlS8BNgB0AP6AZ0BggG5AgBt3wUCCW4hZwAnAAHGC4UCAJUKuQUBO88VAB086RPSAgE74xIAHTz5EtEClQFOrQJ5DgtODTsDGskBkgH/AXctQhnOARtvAAAcGi4nECoQugEYawoFIkwBxAEJtAEFKQBgACkSSBpw9AEZvAH3AboFkQFQwQJ7DgteEzcFAYMDAAdGE2IPKwAnAAGCBGkAATnrFAAjOo0E6QJrACUKDjFGlQFGkwEbNyEAgwFBnwJwLAyIARwxBltFGCQ4dDiAASx8DSw="],"张":[1000,"DBMEHQ0EBA0NCwsKDvEFyAhrACEEBjsisQEuqwEXQSkAe0GXAmosDHQcNQRPRRAoJIQBIJYBHIwBATa9B9cDATmvBwAVOuEFAJkBTqkCexIJSg0/AQ7HAUqlAnazAU8jRh/KAR93AAAaGjIrDiYQwgEYZwoFIEwBzAEJtAEFJQBgAC0WUCR03AIVngJH5gaRAVC9AnkOC14VOwUB2wMABUYPXhErAB8AAdYEbccDATuDBgABPKkGyAMBOdMIACM62RK/BVTJAdgCzQL4A/kBuQJLCxNOA4IBMyMtngJkpgOaAo4C6gJH3gHpB8AEEg0+CT8KhgFFlgOdAdYDnQHvATsrHNABSKQDwAHkAsQBdVDtAZcEAABMG2wpeDExGQofXwDHEQAfPL0OANcGiAYGD0YXVwUBnwEGAC4AYgBfAAF2AXZj/QxYEKwCOPwCUMEBKBUZSh+CAl++AnOrATuNAfYMPREB0QvnATFxPCgxGktCLx8JywGsAWQePCABHgGKCw=="],"弱":[1000,"EBMTHR4EBAQEBAsMCwsNDQSRFLoJawAlCgo1KpcBLpUBFzklAHtBnwJqLA58HDkGV0cUKCByKIQBHIABCS6bC0dvACUKCjUqlwEylwEXNyUAf0GbAmwsDnwaOQZXRRAmKHQoggEggAEJMIkWowOZAVKxAn0qGXMDCukBLusCVukBUy1CH7oBIXsAABYeNCsOLhDmAR57CgUgXAPgAQnEAQUlAFgAIRI4HEDiASToAg3mAeMOAJkBUrECfSoZbwMK6QEq7QJa5wFTLUIfsgEhdwAAFiI0Kw4uEOIBHnsKBSBYA+QBCcQBBSUALAAwCBkKNBw84gEg6AIN5gHBDwABO48KAAE8mQncAgE7twgAATzdCPACATuvCgAjPIcDywUBO6MJAAE86QjcAgE7iwgAATz9CuMHfBLEA1C8BGytAjoZH9IBN8oEqwGLA2UOKTcLJeoEyAER+AE9eEcYQzotaglDEhoqflqeAVJPHKcP0QN4FLADTpgEaJkCOhkdvgE5qgSlAesCZQ4lNwtV9ATAARPcAUFsRww/OitqBzsUHj7KAYgBayjNFZIHkQFQxQJ7DgtiFTcHAZ0DAAVGEWIPKwAnAAGcBKcOAJUBUMUCexILXhU3BwGdAwAFShFiDysAJwABnASRAQABO58KACM8"],"弹":[1000,"DQsHBAQVCwwTBBwNBAS5G7IDAABEG2gpeDEtFw4fVwDbEQAfPN0OAM8EsQMABW4hWwAnAAGiC/UBALEFhwUBO8MMAAE8xQzEAgE7wwwAATyLAYIDnQI9qQoAgQFMoQJtEgtGDz8FAZkFAAd2H1MAJwABygXnCgABywUABWofWwAjAAGuBvUOtgIOD04TPwR+V6oCqwGLATs3EFhQ0AHkAVlwwwoRxAEn9AFZdFkMSTovagdDFhY0enKaAWxLJssIuwRnACUGBjsipwEmpwEPPSEAe0GTAmYsEHQaNQZPRQwoJH4cjgEYiAEBMq0HwwMBOZ8HABU6tQUAmQFQoQJ7JhN3BRLFAV6dAoYBrwFXJU4fxgEfcwAAHBYwIw4mDqoBFlsKBSJEAbQBB6QBBSkAXAA1FlQmlAHOAiGcAj+2BpEBUMECexILXhU7BQG7AwAFRhNeDScAJwABuASJAacDATmDBgABOrkGqAMBO7cIACM8"],"强":[1000,"DwQNDA0EDA0NBBQEHg0EBK0VlgkB7wjzAQ8BgAmrBLEGAAU+E1YNMwAjAAHMBAE8AQCFAju5CwABOcsLAIMEqwbAAQacBR7QBibJAxgFI84CI54HW/8ENw4TNhMbA5UNjAiNAUqpAnEOCVITMwUBtQMABUYRWg8rACcAAaoEiQGZAwE5wwwAATqxCqcB7AE3lAJ7iAF3DGNCP3oJQxwCSooBnAHCAZQBazazCIgGAAU+EVoPNwAjAAGQBAE+AQCNAj3NCgABO98KAIEJPIUBSq0Ccw4JThMzAwGJAwAFRhFiDycAIwAB/gOFAfcCATuvCwABPO8JZ2cAIQYCLxZ/HokBGoEBDzEhAHtBkwJqLBB0GDUGT0UQKiSIARyYARiSAQU2sQfnAwE5lwcAFTrFBQCVAVClAnsSCUoNPwEKtwE+mQJmswFPJUIh1gEfdwAAHB4wKxAuDuYBGncKASJcA+gBCdABBykAaAApFDQYSK4BNJICDa4BP/oGkQFOvQJ5EgteFTsFAd8DAAVGE1oLKwAjAAHaBI0BywMBO4sGAAE8nQbMAwE5jwgAIzo="],"归":[1000,"BhELBA0EBNkM8gwCE0YbQwUCqQIG3wNW/QL6AaMC2gPhAY8DUS8k2AJYmAPoAcwBrAJEhAMC6gMBrgLvAu0BBhM+G0sDAfMHAAc6FVYNMwAvAAHoCIUX9QQBOfcLACM6gQuQBZEBVKkCeRYLQhMvAwHZCwIHRhdmEy8AJwAB2AyFAcMKATuvDgAjPNEOxAoBOeMMACM6"],"当":[1000,"BwwMDQQEBAexG7wLDg9OET8EogF3igPlAbcBUTsUWELEAa4BwAHCAVFitxMLhAJDyAKNAagBgQEoZzJDeglLGh5OxgGuAfIBqAFzPNUTxwSZAVTJAoEBEgteFTsFAcUHAAdKF2IRLwAnAAHOCHWJBwE7ixYAIzyxFtADATuXFAAjPM0UugMBO/8VACM82Q7CBQITRhtHBQGpBYcCAAH2BQ=="],"录":[1000,"CQkEBAsMDQ4WC9UVpAyJAUqlAnkSCTYJNwM3tQSPAgBF/gRxrwIBOasQACM65RCwAgE7sxEAIzzLA4sLmAEcrAR4vAWeAfkCVhkd/gFR3gXnAfcDjwEGJTsPgQKyBvQBHbQCWZwBWShRMjdqDUsWIja6AXjiAW5jKJ0WUxINPgc/CFoligJfrgJZjwElLxp8MoACfuABfkUyqwhacKsB8AKFAtADvwGIBIMB/QErCxVKBXY7Fy/SAlbWBPABwgPcAocB/AEx3wYAMzpPsgE1uwEJAiAmMicQLhCiARiTAQYBIAAAhAEDtAEFqAEDJQA0ACgSARQBlgeJAgDNCnYAAEgZbCuAATMxFw4fVwDHGwAjPK0YAA=="],"形":[1000,"BwsLBw0LCwv5AegL8QwAsQFyAABEF3AtdDE1FQ4fWwDvDwB7lwSpDgC9AXgAAEAbbCt0MTEXDh9XAKsRAPEKjgWBAgAByQwACW4hYwArAO8G9gz9AQAB1wQAhwEqnwKOAZsCsgKDAv8BazcW/AGcAegB2gJI8gIBtAGhFdwF8QJrEg0+B0MG9gGPAaIF/wHvAlcvIMgCcMQEpgLpAdMC9QJnDg1CCUcImgKrAfIFhwK3A1cnIoQDbJgFsgLFArUChQNfEg9CCUMGygLvAfIGvQKnBGMnJPADepgG4gI="],"往":[1000,"CAsLCwQMCw0NkQkVhREAvQF4AABEG2wtdDExFQofWwCLFAD9AeAF5Q0AtQF0AABEGWgteC8tFwofWwDjEABL/ATxDgC9AXYAAEQZbCt0MzEVDh9XAPcRAKEHOokCAAGFCocCAPMCtg2EAhXMAlGwAWEwWzJDehNPFiI+ugGEAfYBcHsm6wmjBokBXPEBLxIbXwkBvwcABT4VXhMvADMA7QKQC4EDWw4PQg1HCHJZ3gLZAaoD0QHvAVMrGMQBYOwC9AGwAvwBFfgD8QJfEg0+Cz8GakG+ApkB/gKTAccBOy8aqAFIwAK4AYwCvAE="],"征":[1000,"CAsNDQsLCwcEuQXMBokBXPEBLxIbXwkBvwcABT4VXhMvADMA7QKQC4EDWw4PQg1HCHJZ3gLZAaoD0QHvAVMrGMQBYOwC9AGwAvwBFfgD8QJfEg0+Cz8GakG+ApkB/gKTAccBOy8aqAFIwAK4AYwCvAHhAc8MxREAuQF2AABIG2wrdDExFwodVwDPFADpAZYM8Q4AvQF2AABEG2gpeDExFw4fWwDzEQCNCfcE+QQAtQF0AABEG2gpeC8xGQ4fWwCTCAC7B7AClQMVBhNCG0cFAfUH/wEAsQaADIUCAAH/C4MCAA=="],"待":[1000,"CQ0ODAwYBwsLDIkLngwSDT4JQwhyRc4CowGOA50BzwE/KxysAUzUAsIBoALGAWFQlQP5Aw4PQgtHBnJZ3gLbAaYD1QHnAVcrGIwBTJgCtgH8Ab4BzAG2AUlMEfsCBg06EzMDAbcHAAU6FVoRNwAvAAH2B3FIvQafA9wBK4gCX4QBXxRPOjFuB0cYGjaOAXqyAXRPKtUMzAIKKX8HAfkFADM+S74BL8sBBwYaLiwzDjIOvgEYnwEKAR4AAKABBdABBcQBBSUAQAAsFAEYAb4Gd6YGAhM2GUcDAZkF/wEAAeAFiQmTBwAARBtsJ3QzNRcOH1sAnxIAHzylDwDhAboDAABEG2wpeDExFw4fVwDnEwAfPOEQAC/mAwAARBlsKXQxNRkGDzYPKwD/DwAfPP0MAA=="],"得":[1000,"ChYEBBUMCwoNDQvBGCIAMzZRrgExswEJAh4mMCMQLhCeARaLAQoBHgAAfAOwAQecAQMdADwAJBQBFAHuBYUCAHGIAgE59woAATr5Co4CATn3CgABOpcBzAKpAj/VCACBAU6hAm8SCT4ROwMBsQQABYIBHVcAJwAB3gSLCQABywQACW4dYwAnAAGuBSWZCdQBF/wBR3xNFEU+MW4JQxQaLoYBYqIBXksgmQ2MBAAARBlwK3AxNRcOH1cAzxAAHzzFDQDpAq8BAABwK6ABQT0fDh9XALcTAB88wRAA0w+oCBIPPglDBm5DzgKhAYYDmwHHAT0vGKgBTMwCwgGcAsIBVU69A+sDDg9CDUcIclvWAtsBpgPVAesBVysYwAFk5AL6AawC/gFZZhXxAhYZXwsB1QcABT4TXhMvADMAAfwHjQFa"],"御":[1000,"DBoKCgsEBwwNDA4NCtka1gsnAIUBUMUCdw4LXhc7BQHNCAAzKkmOASuTAQcCHBYwHxAaDnIWVwYBIgAAhAEFmAEFIQAsABgSARSPErAF2QgAsQFyAABsLZQBQT0bCh9bALsLAOUFvQK9AgCpAWwAAGwrlAE7OR0OHVcAswUA6wLECIUDPwoPShc7Amp3sgLPAaMBRT8UdFjgAYACzQKRAfEBAAG7Ce8BH58EigXlAhMCET4ZPwUB2QTfARWDAhCUAQyEBDCYBUTdAiYNHfoBL8oFgwHXA00GEzYXGwO5DIgMAUIBAIECQbEEAAE5vwQAAYUMAAkyFVYRNwArAPMQ9AdtSokCMQYNOhEzAwG/BwAFPhNWDTMALwDBApYL+QJdDg0+DUcIXleaAtUB4gLRAcsBVycYcErkAbAByAG8AaABsgEF2gPpAlkODz4LRwZWO44ClwHGApEBqwE7JxqIAUiIArIB3AG2AaEF0QHtBQClAWoAAGgpkAE9ORsKH1MA3wgA"],"微":[1000,"Eg0NCwoNCgQQCgsODAoMCgQHC8kJqgwSDz4NQwheP44ClwHCApcBpwE9LxiIAUyQAroB4AG4AUVK/QLxAw4PQg1HBmJRlgLNAdoC0QG7AVUvGJgBYpwC8AHsAfIBSV6RAf8CDhlrCQG5BwAFNhVWETMAKwAB+gdpRqUJlwZEEtQBQIgCUoUBLCEXLhu2AV/eAXF3N3mABDUPAYEDwwEhWSokOVZHKwmTAYgBUBYoGAEUAcwCBWp9QvEBZw4LUhVDBSESAWHnAQABngF9AAE5nwUAIzprFAEslQI/JwABuwEAPSKVAWKbAdYBkQGzATsrGpgBVJABuAEswAEBWAG8AZkCxgYGEUYVUwcBowEKAFYAdwABeAF2pQFbOQ8B4wIVAE8v+wFIHBBcICkGQzkB4AKhDKsCKL8BjAHbAvQBrQLwAu8BjQJTCxFSBXYxGymyAoAB5gL4AqoB0AMjgALVBpgBFvcBkgGZA7oCzQKqBI0CtwNrIxz8AnjoA5QClALIAnyEAw3mAc0BhgEAAHAplAE9PR8OH1cAiwcAQTzJAwBPkgMSK3sDPq0BtgHTAu4BqwKPAXdHEHCEAbQByAKEAeoCKbQB/wTBBQAAVCN8Ny0XCh9TAIsKAB88gQgAkQLeAQE5qwgAATqFBqYEAhM6GT8DAZkE3wEAAd4EgQfDAQYTPhlHAwGVAwAFMhFOCycAKwAB/gM="],"德":[1000,"DgoMDwwMIAQEBBULDQ4MpRu6BQAAeCmkAT9BHQ4fVwCnEwAfPJ0QAOsDjAgaJ3cADj8umQEmkwETO4sCABRANLIBOMABFVTvBv8JPIkBasMBUysiE2oTYggXFCIaNDo1FjwadFpUcAM61Q0U2AEvjAJvfG0YVz45cgs/HApAigGOAboBhAFjLMcGZrwBJ9wBX2RbAEtCMWYDOxoCNl52igFsTyZzQwIPNhkzAwHNAgARMA1tAI0DAIgBAMwBAiUCNAAZFhgWOHIZRjUADdMBPAcsFwERABtqIboCD68CAK8DAJYBAJYBFDY2ASwBpgPhCPIFAZ0D3wEAAZ4D+wIAAZ0D2wEAAZ4DpQr9AgE7ow4AATx7vAOZAj2NDAB5SI0CaQ4JQg83AwGVAwAHchlTACcAAb4DwwwAAa8DAAdmHVsAIwABkATxD/gCAABIG3AteDExFw4fUwC7EwAfOqEQAK8PfhINPgtDCGpFugKnAfYCnwHDAT8vGKQBUMACwgGIAsgBVVD5AusDDg9CC0cEZmGyAucBggPhAd8BWy8YiAFM+AG8AdgBxgGwAcIBOVBx8QIKDToTMwMBzQcAAzoXWhEzADMAAYAIfVI="],"心":[1000,"BAwiDRDNDf4MlAJL4AKZAbABjwEwbTZHfg1PHiZU0gG+AYICuAF7QmfdAgITOhtHAwHZCAAjYCGpAQCxBADIAQCUAgQ5BDQCKBAVDhgeULwBLXw1AAnlAlAJNBkBFwAXTiPOARWCAwm3AgDDBAC+AQDaAR5WSgFAAcQJ0Q6ZAuQBU6wCqwGwAZ0BRIcBCmdCO2oDOx4aWIYB7gHeAfYBswFgjxIwVK0BHpcCggHBAUs3LiN2K3YJJxIyGBhGLR5sNrQByAFwhAIDigE="],"必":[1000,"BQ0PECEM9Qn4DKwCG6ADUYQCW4QBXRhPOjVqDUcWMjjyAYgB7gKOAfsBOIUOS5EDYxIRSglPCtYBvQHWBJMD/gWDA5IH1QKPBIMBKxzkA44B2AbuAtwFnAPABKgDpxHdAkkATJcBIu0BhgGnAU8pLh1+IXIEJxQmGixEOR5kKqwBnAFszgG5BOgCjQMTAhM6G0MFAaUIACVYHaEBAJUEALgBAIQCBD0CLAIoDhEQGB5QugEpeDkACdsCTAs0GwETACOOASeSAw+PAwCnBAC6AQDWAR5ORAFCtQ6eB4wCV8gCtQGgAaMBHIUBRlOCAQ1PIgJmpgHgAfYB0gF/UA=="],"快":[1000,"CAQLCA8RCw8K1Qv8CfENAAE5yw0A2wLnA80RAKkBdAAAOBtgK2gxKRUOH1MAlxQA5Q7eBCcAlQFOuQJ3Lht7CwHtA/cBANMEFihptAHJAbwCswHwA5kB6QI9BxdeB34nEzfGAka2A7oBhgLaAYoB6gEjcs8BsAeVAxUCFT4bQwUCjQIKwQNq7QKWAqMCkgTjAbMDVS8kgANcxAPqAegBqgJU9gIAygPDC6oClQMVAhM6HVMFAakNAAc2F1oPMwA3ALcCoAtJAFSZATrrAUs3GhdqH2YEHxQmHCg+MRo4ImB0OJABvQV2uAE7qAF3IGdCQXYJPx4ATm60AUs8"],"怕":[1000,"BwQEFgsPCgyVDrQF5QwAATnjDAABxQTpDAABOecMAH+iCgE+qQI9vQoAkQFUsQJ3EgtOE0MDAacKAAU6FV4PPwAnAAHiCv8KAAHLCgAHbiFfACcAkwegDpUDFQYTOh1LBQGpDQAHOhdeDzMAMwCvAqYLSQFUmQFG6wFLNx4Vah9mBB8UKhwoPjkaOCJkdECQAaUFiAG4ATmsAXcgZUI/dgs/IAJMbrIBSzyBC8gCpQM5Gid3Ai4rggFpfmczKW8CHDJIhgFMkgE="],"急":[1000,"CyIPDAwPDQQNBAQE+QvEAwIRNhk3AwHRAgAXRA+VAQC5BADIAQCYAgQ1AjACIAoRDhwaPHglUjUACe0BTAk0FQEVABdGIcYBE/YCBasCAM8EALYBAL4BFkY4ATYBsAPvAk0obVarAZoBcU8bShm2AQkfIhocPDo9FFgatAFchAGEARFKpRIK+AEtsAJxmAFxGGFCQXoPSx4SRp4BlgHSAYgBbzKbCWrIASfsAWNwXwhNOjNyBzsaDjZyep4BdEsonQXkB7UBVrkCjQEWC0oFOwFOJcoBY94BXWshQwBMLJgBgAGIAYABJSrbBZQBDg06DUsEigF5qgP9AYIE1QGXAkkvFugBVrgD7gHgAo4CaYYB/QnRAQE79woATTydDbEClQFSxQJ9EgtWFTsFAbkEAAdKFWIPLwAnAAG8BZUBmQIBOccRACM63RGZAgE5gxMAIzq1E7QEATv/EQAjPA=="],"性":[1000,"CAsMBwwLCw8K1QzuBIEMALUBeAAASBtoLXQxMRUKH1cAgw8A2wLNBJEQAMEBeAAARBtwK3QxMRcCDzoPJwCfEwDVCNINiQMTAhM2G0MDAfUMhwIAgwXIDI0DLwoRPhlDAGLTAcoC/wLfAYMBOxRoZLgBhAKIAaQCE+cB8QsAuQF2AABEGWwrdDE1GQ4dWwCTDwDbB7oEkQMVAhM6HU8FAakNAAc2F1oPMwA3AKMCkgtFAVCdAUrpAUs3HhdmHWIAHxQqGig+NRw8HmR4QJIBoQWIAbQBN7QBcSRjPkF2Bz8eAEaCAa4BRzo="],"怪":[1000,"CQsPCw4MBAcMC8EIwArMAT3QAX04azZJdg1DHgI4VnxyeD8s1wQxXJsBKvMBRzkaF2YfZgIjFCIWJEA1HjAgWH4wlgEHRuEF7gIGEzobSwUBqQ0ACTYVXg8vADcAAagO+QeFAXyXAaAD7wGkBLUBmAV59QIlBxVSBXY1Hy/WA0L+BeABogTKApsB4AGhCxy5AVChAoMBJhODAQOeAqUCugijA9sGZx8g9AV8gAi4A+UBqgJxAAE78w4AIzyBC48GAhM6F0MFAfMF/wEAAboGqQmZBQAASBtsLXgxNRcGDzoPJwCXFAAfPIURAFPABAAARBtsK3QvNRkKH1sA9w8AHzzxDAA="],"恐":[1000,"CyEPDAwiEAsECgQMgQzwAwonbwcBgwMAFUgPkQEAvQQAxAEAlAICOQIsAigKEQ4YGEB2IUw5AAnhAUgLNBcBEwAZRiHGARPyAgerAgDLBAC6AQDCARhCOgE0AeQDkwM5PHU6tQGSAXtTH0odtgEHJyIeHjw8PRZcGqgBaHCOAQVOuRIuiAI7yAJ/qAF7IGc6QX4PSx4aSrYBqAHyAZoBczizCZIB2AErkAJngAFjGFM6N3IHPxgWPJIBggG2AXxbLJUJqAeRAU6lAoEBEglCDTsDAZ0FABMYCy0AiQEALABIAA0CFAAYBgkKDBI8ggEVQDUADdkBPAsgFQERACWyASeDAgC7AQBqAG4YIjQBKgGOBp8IFAEurQJBKwABmwIAV0K5AboBswGCA6UBuwJBKxy8AlzEAtQBbOoBAXYBngK7DccFhAEK1AMy1ARGtQImER3SAS/eBIMBowNPEic/CcEFrgYB3QT/ASMBggXxBHwAAHQrnAE/QR0OH1MAgwsAHzqFCAC9DjoBO7cIAAE8wQGVAsQBKewBX3RZEEs6LWIHOxgSNHp2ogFqUyg="],"恒":[1000,"CQQECwsNDQsPCrUOlAb1CgABOfMKAAHnAvUKAAE58woAlwOkCZUOAMEBdgAASBlsLXgxNRcOH1cAqxEA2wGlC70QAL0BdgAASBlsK3gxMRcOH1cAyxMAqQPsCQFCAQCRAkHtCQABO/8JAAGNBwAJNhFmETcAIwCVC/gHIwCVAVC1AnkOCVIVNwMB6QYAB0YTZhEvACcAwxLGC5EDFQYTOh1LBQGpDQAHOhdeDy8AMwCnAqYLSQFQnQFK6wFPNRoXah1iAiMSIhokQDUYPCJkdkSSAZkFggG4ATm4AXUgYzpBegs/HgBMggGwAUs8"],"恤":[1000,"CAsPCg8KBAQMsQWMDYkDFQYTOh1HBQGrDQAHOhVaDy8AMwCvApwLRQBYlwEm5QFDNx4XYh1iACMSIhogPjUcNB5YeCyOAYkFerABO6QBeRhlPj9yCTseCE5ysgFDPo0ECQE+nQI98QoAhQFW1QKBARYLUhFHBQGHCvMBAAGcCssLAAGbCu8BANsCIIUSAK0BcgAAaCuYAUM5Gw4fVwDjFACRB/AK0QEAAdcKzwEAsQTaCs0BAAHXCssBAIsCvg2tAzUWJ4MBAC4pggFtfms7KU8CHDI8igFAkgE="],"息":[1000,"CiIPDAwMDQQEBA39C9YDAhE2GTsDAecCABVIDZEBAL0EAMQBAJgCAjUCLAIoChEMGBZAdiFKOQAJ3QFICTQZAREAGUIhxgET8gIFrwIAzwQAugEAvgEWQjgBNgHEA4sDYSxtRq0BjgFxTxtGG6YBCSMcGhw8NjUWWBikAWRwhgEJTM0SDvQBMbQCcZwBbyBfNj9yDUccFkSuAZYB4gGKAXMwswl2yAEl9AFZeFsQSzYzZgc/GAo4dnSyAWpbJI0E/ggKE04VQwImGXI7cjszGX8AJDRcmAElPOUH5wGVAVLFAn0SC1oVOwUBxwYCBUYTYhErACcAAcgHjQGdBgE77w8AATzxD5gEATvvDwABPPEPiwIBOe8PAAE6jQGRAwAHOhVeDzsAJwAB0gcBQgEAmQJB1Q4AATnrDgA="],"悔":[1000,"DCAWDAsKDQoLBAoPC8kY+AidAVKpAnsSC0oRQwEKgwImiwNCmQJeqwFDI0Yt3gEjcwAAGhYsIxImELIBGGcKBSJMAbQBCaABAykAPAA8CiEORCRYkgI43AMN0ALvCABrACEMCksiwwEu2wEu2wE2yQEbUSkAf0OjAmosDnwcNQZTRRxEOMYBOOwBMPABINoBCVbpA/UEuAEl3AFVZFEMQzYpWgU3FBYwcmqOAWJHJHHAA9QBKeABX0xXIj1mDz8WEix6Yo4BXkMg6QmrBQAAZC2MATs1HQofVwD/DwABOqENAIsI8AoODToLRwZKbe4B+QGuAuEBuwFTMxCEAVzkAfoBsAGUAjF6uQ3hBgAAZC+IAUE5HQ4fVwDHFAAfPI0SAE2+BgAASBtoK3QxLRcKH1cA9w4AATzVCwADhQIBO7cLAAE8qwbMAagBMaQBaRxZQjduCTscAEJqnAE/Mo8EL1iZAS7rAT83HhViHWIBIxQqGihAMRo0IlR2MJABB0SxBewCBhM6G0sFAasNAAc2FVoPMwAvAAGoDg=="],"情":[1000,"Cw0LCgsHGwQECw4KlQ2gBgFCAQCVAkG5CgABOcsKAAHPBgAHPhVeDzMAKwCLAtQM4Q4AuQFyAAA8G2wpcC8xFQ4fWwDTEQCRAaMByQwArQFsAABsKZgBPzkbDh9TAKsPALsCsQGVEACxAXIAAEQbZCl4Ly0VDh9XAIcTALEIzgWFAxMCEzoZQwUB4wT/AQCVBrkBJwCFAVLRAn0SC1YTOwUBrwUAMTJLmgEtqwEJAh4iMh8QHhB+FG8KAR4AAGADjAEDfAMdACwAIBIBFMcKhASlCwABOaMLAAG3AaULAAE5owsA1wiGC4kDFQITPh1LBQGpDQAJNhVaDy8AMwC/AsALSQBMnQFK6wFDNTYjpgEbLxwiGiQ8MRw8IGB2RJYBqQWKAbgBNagBcSRfPj1yCTseAkZ6pgFDOg=="],"惊":[1000,"CgwLFhUECwwKDwvpF9IDhAJDxAKHAagBfyhlLj9uC0saJkrGAawB+gGiAW8+4wUXDg1KETsEngGZAb4D8QHrAUk3GsgBWvwCoAJ5qgHBBtkDADEyTaIBM6MBCQIcGjIjECIQigEWdwoBHAAAaAOUAQOAAQMZADQAIBIBEAGaBYECAI8I5AOpAj/dCQCFAUydAm0OCUIPOwUBxwMABX4fWwAnAAH2A5cKAAHfAwAFbh9jACMAAcAEjQ2XAwE7gwwAATyVA8wHxAEZ5AFHaE8ARUYtdgVDFg5GugGUAWcsyQqxAQAAQBtsKXgzMRUCDzoPKwDbEgAfOtEPAK8RLbwBO7ABdSRlPkFyCT8eAEyCAbIBSzzTBBlYmQEu6wFHOR4VZh1iASMUJhooQDEaNCJYeDSSAQdE+QXsAgYTOhtLBQGpDQAJOhVeDy8AMwABqA4="],"想":[1000,"DSIKCwoMDQQEBA0QDAz9C64DAhE2GTsDAbkCABVEDZEBAMEEAMQBAJgCAjUCLAIoCBEOGBhAbiFKOQAJ1QFICTAXARUAFUIhxgET8gIHrwIAywQAugEAvgEWQjgBNAGWAy3iBooB2wH+A/UC6wKPATMavAFmrALyAeABiAJJiAGdAgCtAcICBhU6G0sFAbMIAAc+FVYRLwAzAAGwCaUF4wEAAHArmAFBPR0KH1cA+wwAHzqNCgCTAtcB2AEdlAJThAFZHE8yM24LPxYaOooBcsYBZl8krRCqA5UBUMUCexILVhU/BQGHBwAFShNiESsAJwABiAiBAcsGATvDCQABPMUJmAIBO8MJAAE8xQmeAgE7wwkAATxxwwUABToVXg83ACsAAYYIAT4BAJUCPdkIAAE76wgAhwy3CDRvQq0BlgFxTxkuEXIPXgoXFBocQDg5FFQaqAFgcIIBCUrNEgzwAS+oAnOUAW0cXTo9cgtHHBZEngGSAdYBiAFrMrsJaNQBJ4ACXXxdFE86M24FQxYKOIYBeLYBcFco"],"意":[1000,"DSILCwsNDQQECwsPDAz5C84CAg86GTcDAf0BABFADY0BAKUEALwBAJACAjECLAIoCg0OGBY8cCFMMQAN1wFICTAZAREAF0IdugET5gIHowIAtwQArgEAugEUPjYBMgHUAtkDwArAAQP4AS2AATscPTItYhFDEC447gFweyLtCr0CCg1KEz8CUivuAW1vLU8ARECUAaoBMUTfCgmoARfEAT9YRQY9RidqAzsYEjiWAYIBSyg74QcAA0IVXg83ACcAAdYEAT4BAJkCPb0OAAE7zw4A2Q08lQFQxQJ7EgtaFTsFAcUDAAVKFWIPKwAnAAHGBHHLAwE51w8AATrZD+YBATvXDwABPJ0TlgQAAEQbdCt4MTUXDh9XAP8aACM64RcAT8YDAABIHWgpfDM1Fw4fVwDDFgAfPKkTAJMR/QgkaVKhAZoBaUsXShmmAQMfHhYcPDY5DlgYrAFYfHoFRs0SCNwBKZgCYYwBYRhTNjVqCz8YGjqWAYIBxgF0YyrPCVDEARvoAU14TxRHMi9eCz8WEjJ6aKIBXlce"],"感":[1000,"DSIQCg0EDR0KCwsPDAzlC64DAg86GTcDAcMCABdADZkBALEEAMABAJwCAjECNAIcChEOHBpAeCFQNQAJ6QFMCzQXAREAFUYhwgER9gIFqwIAwwQAtgEAvgEWQjYBNAGcA+ME2gcBLq0CQSsAAbkCAFkiyQFm0wHeAcUBwwFRLxagAXKYAf4BKIoCAX4BvALJF2gAAGgpjAE9ORsOH1cAjxgAATytFQD7C6kDjQFKtQJzDgteEzMFAbkCAAVGE14NJwAjAAGyA2WxAgE70wYAATxxgQEABzoRXgsvACMAAdoDAToBAIUCOfEFAAE5gwYAkQvYBQIRNh1DAwiPAWipAtwBkQLgAuUB+QFNLA80AhUYIBxQbiUyNQUz9QFQLSAvFw8iHZ4BBLoBJlMengJikgOEAv4BvAJ64AIHvgHvAYkDAABkKZABOzkbCh9TALMKAB865QcAsQ0aDg1GE0MCxgGDAv4E2wKLA18zGtwCdrQEjgOVAYoCiwOEA7ABD9QBM2Q7CDc6J14HOxQeNL4BbF8i0w/nCSxzVq0BogF1TxtKGaoBByMcGhw4Nj0SXBq0AWKEAYwBCVCBEgj4ATG8AnekAXEoYTpBcg1HGBpIsgGcAe4BjgF3MrsJcOABJ5QCW4wBWyRPMjVeC0MWGjimAXzOAW5fJg=="],"愿":[1000,"DgoMFhANDQQECgwhDgwM8RKiCxondwImGXYzPxdTACAmMGwNLMMB+wUSDToJPwiCAUW2A4sB7wEpKxqEASqIAnDYAXo9NOEG0wEALS5BlgEpnwEFAhQWKB8MGg56EmMGAR4AAFQDfAF0AxkALAAcEAEQAcYC/QEAlw6EBQEurQJBMwAB/QMAhwEetwJ2wQL6Aa8C2wGBATsUxAGwAbgBjAM4nAMBxgEBgATtBtMFAAM+E14NMwAjAAGUBAE8AQCNAjuhDQABO7MNAKEMPJEBUMECew4LXhM7BQGLAwAFRhNeDS8AIwABhgSBAYkDATuvDgABPLEOxgEBOa8OAAE6lRCeBAAAeC2oAT9FIQ4fWwD/FgABPM0TAJsE/wWIAhHcAkXIAVFMTxY9ZhVLDjY49gFymgJifx7LBv8CAhE6GTcDAakCABNADX0A5QMAoAEA8AECLQIoAiAIDQwYFkBuIUgxAA3RAUQHLBcBEQAdeiHeAgvjAgD7AwCqAQCuARY2NAEyAYADhwInMGU6nwF+aUsZPhmmAQUfHBYaODY1EHgkyAGmAQVmwQ8D5AEvlAJpkAFnHFUyNWoLPxgWPp4BiAHSAX5jLI8IWMgBJ/ABV3RXEEU2K14FOxYSMoIBbKoBaEsk"],"慌":[1000,"DQsLCgsKCwoPCxAgCwvRGfwMAhMyF0MDAaMDAAU6EVoPLwAvAAGQBNcFFQIRNhc/AwGlAwAFOhNaDy8ALwABkgS9DY8BAABkJYwBOzkbCh9XAMsTAB86jREAuwhxoAEVvAFBUEUCPUYlYgM3GAY6kgF+UyaRCMsDAABoJ5QBPT0bDh9XAOMNAAE88QoAuwqmAj0RAc0CHQBnS8MCZCQQfCI1BjtFAdYCrwTSAqwBJ6gBWyRPNjdqCzcaBjyCAYoBOyyLBElYmQEu6wE/Nx4VYh1iASMUKhooQDEaNCJUdjCQAQdEuQXuAgYVOhtLBQGrDQAJNhVaDS8AMwABqA79CcsIAhE2G0cDAY8BAkE2kwGeAZEBpgJ/6wExMxrsAUbwAawBVLwBAVYB0gGVDhMGJ2sHAYMEAA0YCyUAbQAoADgCDQAQAhgGCQwIDCRKJGARMDkACesBOAscFwERACWqASPnAQCnAQBiAGIWIjIBJgHmBLUDrAQAAEAZYCdwLSkVDh9XAOsTAB86lREA8wTXAwIRPhlLBQHZBAAHNhFWDy8ALwABzAU="],"慢":[1000,"DwQEBAQEBA4ODQ0NDQsPCvEN8AqVDAABO5MMAAGRAZUMAAE5kwwAswG5A50PAAE5mw8A8QPqAukBAAHRAucBAKUF0gLxAQAB0QLvAQDzCpUBrQ8AATmHDwCNDjovALkBTpECfxoLRglPAdIC5wGSCaECnwY7GyLgAza0Bq4B9ATwAfsIlgGEAWmoA6cBmAR93ARXuQIXAxVKBW41Fy2aAzLKBaQBrgTyAacBogHRCuAIIwCNAUq1AnMOC1YTNwUBlwMABUoTXhEnACcA0wuUBAE+AQCRAj35CgABO4sLAAG5AwAHOhNmDS8AJwDdDT0jAIkBSrUCcw4LVhM3BQGfAgAFRhNaCysAJwDfD5YDAToBAI0COaUOAAE7uw4AAckCAAE6E14NMwAjAN8F2AiFAxUCEzodSwUBqw0ABzoVVg8zAC8AswKcC0kAVJcBMucBSzcaF2obYgAfFCIYJD4xHDgeXHY0kAGdBYgBqAE5oAFxGGFCO3IJNxwISm6qAT86"],"戊":[1000,"BR4MCxAPyQ+IDaUDFwITPh9HAwL3AWDdA/wBmwPAA70C4QJXPBM4BhkeHBpATEBYHSoxBUOpAmQxKC8TESYhqgEA3gEsayKCA2r2A9oCngLIA3qgBPUE7gHYAQWcAjGcAUMsQyIzZhNHDiosqgFUzgFMYxjfDuMClRQAwQF2AABIGXAreDE1FwofWwDPFwB7OgEUATC5AkMzAAG5AwBtHvUBcvsB7gHrAdMBYTcWuAGIAaQBsgIwwgIBnAHpE9oBjQNLDhFCC0sEfp0BigOtApoElQK2BeEBrwNPIyCAA1qABfQB9AOkAuQCwgI="],"戌":[1000,"BhALDwwfC7kEjgoBLrUCQS8AAa0DAG8egQJuiwLyAfsBzwFpNxS0AZIBpAHIAjDSAgGkAQGuA+kWfAAASBtsLXQzLRkKH1cA1xcAATy1FACBAq0CDg9CD08EcqkB/gLFAqIEnwLWBekBzwNNIxykA1ycBfoB9AOwAuQC1AJhsgGPBMQE2AETlAI7kAFHKD8qLV4LPxQmJqoBWM4BUFcaazQCEzodTwUC8QFc1wPsAZsDsAPBAtECWzgROAIdHBgaQExAWBkqNQNHqwJkNSAzFxEeFXIHlgEWngEmSxrqAnDaA94CkgLIA26UBAGoAtcC2QYAAEgbaCtwMTUZCh9fAM8JAB880QYA"],"成":[1000,"BwQdHgwPCxDVBfQGsQcAATevBwDFBjgnAI0BUKkCeRILSgs7AwbJATKFAlaZAUcfPh+2AR1nAAAcFjIfDhoMmgEYSwYFIjQBmAEFiAEFJQBUACUUPB5IqAKxBK4ImQMVAhM+H0cDAusBWM8D6AGVA6ADvwLBAl08EzgEGRwoJmCCASU6NQNDqQJgMyAzFxEiFXIHjgEWngEqRxjeAnLKA94CigLAA26MBLkE+AHUAQeUAjGYAUEsQSItXhNDECooqgFSygFIXxiFBMMEpQM9ChNCEVMCYp0BxgK5AtYDnQL6BOsBmwNRHxroAl68BIACqAOuAqACygLLEpoDmRQAwQF6AABIHWwreDE1FQofWwDPFwB/OAEUATK5AkUzAAGrAwBzIocCfo0C/gH7AeMBazMYyAGSAbwByAI01gIBqAE="],"所":[1000,"CQcMEAsMDw0EBPkZaQAFdiFjACsAAfgIiQIA6QOQBEIbjwEepgERugMp3gMd5wEJDyDQARrMA0yYA1KNASSrB8UBDg1DBQHdAwBvJu8BavMB1gHtAdYC2QGHAl0zGsQCogHIAu4CdIgDAcoBAawEwQqVAwAARBtsKXAxNRcOH1cA0wsAATq1CAD/CpYENhuLARqSAReKAzWuAzHHAQ8XILwBIJQDVvQCWHkirwblAQ4NRwMBoQQAdxqTAl6VAs4BhQK/AW8/FqABmAGMAdgCIOYCAbABAewE8QfRApEBUMECew4LXhU7BQG3BAAFShNeDycAJwABtgWBAYkEATu3CAABPLkIigQBO7cIAAE8"],"手":[1000,"BAsLDxd92gTlGADRAX4AAEwddC2EATM1GQ4fWwCfHADpAfoD+RQAzQF+AABQHXArfDUxFwodVwCrGAChFaoFuQKRARoLagBLEI4CHZ4FN+YFLYoGHf8CAQ8m9AIOjAY67AVGhAVUiwiPAZUCAAGZCwA1QlXSATnXAQkGIDo0Lw4+FM4BHK8BCgEeAABwA7ABBbwBB5wBAyEASAAwGAEc"],"托":[1000,"Bg4MCxkMIc0Z/gzRAoEBGg1iBU8Q2gEpygRbjgVNuwIbFyLcASDcA1DIA16IA17fDYcHqQ+OAZkBgAEAAEwVdCOEASc1EwIPLhErA6cSqQHvCa4EiQgApQFyAABAG2ApbDEpFQofVwDbCgDFBIQEkQMVAhNCHUsDAZsMADEuT6IBMasBCQYgIjIjECYSkgEUcwgBIAAAbAOYAQWMAQMdADQAJBIBGKMFwgRkCrgCNJwDRtADVvEBKhUX5gFBjgWzAa8DaQ4pPwvBD7YHhQIAABMAJQENAdcJACVIG4EBAIkDAIwBAMgBAikCJAQkCA0OGBhElgElVjUAEY0CRAswGQEVAB96I9ICEcMCAKcDAqIBALIBHEZGATo="],"扛":[1000,"BgwZCgQMC5UBxgRgEMACPKQDVtgDYPUBNBkd7gFHlgXFAbMDdQ4lPw+ZB9IJBhNCHUcDAZEMADMyVbIBM78BBwYiJjIrECoSpgEciwEIASIAAIQBBbQBBagBBSEAOAAsFAEYAc4M3QTVAgAAaC2QAT81Gw4fUwD/CgAfOrUIANkLugEBiwuTAgABjAuRCO8JAABEG2wteDM1FwYPMg8rAM8SAB88vQ8AWegLAABIG2greDM1Fw4fWwD3DwAfPPEMAA=="],"执":[1000,"Bx0LGQsNEQShF6oJnQFUuQKFASoXewcGbwD9ARz9AUjjAXinAV0nMBUVICAuOGQdMi0BK5ECOCkcORsROiHKASRbKKIBRrYBjAJW4gIOjAMBxAGTFqkEdBS0A060BG6pAjoVHdIBO84EswGHA2cKJUMNwQaWCQYTQh1HAwGhDAA1LkuWAS2jAQkCHhowHxAeEnoWZwgBHgAAXAOEAQF0AxUAMAAgEAESAeQMtQTZAgAAOBlgK2QvKRUOH1cAnwoAHzzdBwCZBP8C1AI3zAODAYgCgQFobw5NbhlXFjJC1gGGAZoChAGuAnSHASrVB7YGAhM+G0sDBtUBKqEDfoEDhgLTAsoDlwLjAmUzIqwCavwCoALcAdwCaIgDHKoDBeABsQfRAwE54wsAIzo="],"找":[1000,"Bx4NCwwZDAzNEYANrQMXAhM6HUsFCuMBVL8DyAGVA+wCwQKdAmcwFzQCGR4kJGiEASU6NQNHrQJYOyQ1GxEiFXIHkgEYjgEuRxy6AnqaA+YC8gHAA16GBJkIoQPxAlMSDT4LSwbyAe8B7gTrAo4GiwLTA2MjIqgDcswFogLMBIAD4xaSBIkIAKUBcgAAQBlgKWwxKRUKH1cA2woAnQmlAa0PfpEBfAAATBdwIXwpORMCDS4TKwGbEpUB9wTIBZUDFQYTQh1HBQGZDAAzLk+mAS+vAQsCICIyIxImEpIBFHMIASAAAGwDnAEFjAEDHQAwACQSARiHBc4EYAy8AiiQAzrEA0TpASAVG94BNfYEmQGfA10WIT8NjRTYCOABC5gCOZQBRyhHKjVqEUcQJi6iAV7GAVRfGg=="],"抄":[1000,"BwsMDwwMGQqdF/QMBhM+G0sFAZcIAAk+HWITLwArAAGeCaUE0QL8AU3AAp0BmAGRARhzPkd6C0sgElimAcIB6gG4AXNG0QXzBA4PSg1PBMIBxwG+A5cCmgS7AY4Fd4cDJxco5AI22ASKAfADygGQA6YCqQHSAe8HggQGEUoXQwByzQGCA+EC7wFzOxR4XNAB8gGkAZQCMY4Bpw7hBXgWyANgxASGAbECRB0Z2gFH7gTLAZMDewYPIh0bB5EHuAkGE0IdRwMBkQwAMzJVsgEzuwEHBiImMisQLhKiARyLAQgBIgAAgAEFvAEFoAEFIQA8ACgUARgBzgzJBNUCAABoLZABPzkbCh9XAIMLAB86tQgA"],"把":[1000,"ByIOBAQLGQv1DM4LATwBBLECPy8AAd8KAC1wJb0BAN0EANwBAKgCBEEELAI4DhEOHBpIngEtajkACasCUAs8GwETABlWI94BEZoDCcMCAO8EAMYBAOoBHl5OAUaJAfwKpQwAfU7BAnsOC0oRPwMB7wUACXohWwAnAAGyBsMMAO0FOv0BAAG5BfsBAOsFIKkNAAE7pw0A1wzkA/kHAKUBcAAAQBdgK2gvKRUKH1cAxwoAzQTqA5EDEwYVQh1HAwGbDAA1Lk2mAS+rAQsCICIyIxAmEIoBGG8GASIAAGgDmAEFhAEDHQA0ACQSARSHBdgEhAEMyAM8yARUuQIsERvWATPuBJcBnwNZDiVDCw=="],"抓":[1000,"BxANDwsZCwipDOQL1QI5BgcqCR8DAcEDAH0iowJyqwKCAp8C3wF3OxbIAagBvAH0AjT+AgG4AckOpAWhAoUBNheLARreARfOBDGGBSO7AgMTIuABEOADLtADPIwDPgdJDOEBRMEDjAGZA+AB0QKpAXMPEWYNblETN5IBgAGyAfgCVsYDGvADA/gB2xfFAokHAJ0BcAAAQBtcKWQxKRMOH1MAxwkAkQSEBI0DEwYVQh1HAwGfDAAxKk+iAS+nAQkGICIwIxAmEoYBFHMKAR4AAGgDlAEDiAEDGQA4ACAQARjvBMoEdA6cA0CYBFiVAi4RG8IBM7IEnQHvAlkSJzsL1RDuB/0BKAG1DAAFNhdaEz8AJwA="],"投":[1000,"CSEEEA4NBAwZCtkWigyRAUihAnsmE28FAZ8DAA8cDTEAmQEAMABUABECEAAgAAkAEAIkAg0CKQANADwLNBMBEwAjsgElkwIAwwEAagBqFh4yASgBkgR9AAE73wcAATyLARQBLqkCQS8AAaUBAEEqmQGSAZ0BngKRAfMBOScY3AFW3AG6AUzCAQFcAaYBCZMGZKEB4AKBAvADvQHsBIMB6QInBxVWA3o5Gy3KA0i2BeoB0gPaAn/wAekJFq0BUJ0CgwEWC04JQwGKAq8ClgivA+cGaxsghAZ+3AfGA9kBtAKRAQABObsNACM6gwuhAXAaoANumASWAZUCUCUbvgFLrgTfAe8ChwEADyIfEwe9BroJBhNCHUcDAZEMADUyU64BM78BCQIgIjYrEC4SngEciwEIASAAAIABA7QBBZwBBSEAPAAoFAEWAdAMwQTZAgAAaCuQAT05HwofVwDPCgAfPPkHAA=="],"报":[1000,"CRsLGQoKDg4EBKEYnAyJAUahAnMiE3MHDrkBZtsBYyc6GboBFW8AABYWKiMQKg66ARZfBgEiSAHAAQewAQUlAFQALQ4wGETUARGyAccXoQd0FKgDTqAEap0COBUZygE7wgSxAfsCZwYnQw3NBp4JBhVCG0cDAZcMADcuT6oBM68BBwYgIjQnECYUkgEYewgBIgAAdAOgAQeMAQMdADQAKBIBFgHWDJUE0wIAAGgrjAE9NR0OH1cA7wkAHzqxBwChBJwDsQJJLwABjQ0AAzIVXhFDACcAAboNkQS1BVSlAbACmQKkA+cBiAStAbUCOQsTUgN+LRsr+gJgvgScAo4DggNj8gGpCBqhAVKdAoEBIhV7BV7DAdoC6wLKBKsCwwNnKxyAA3SEBLwCuAL4AkXMAZEBAAE7/wsAATzZC64FATvjCwABPA=="],"拍":[1000,"CAQECxkMDQ0MzQ66Bc0MAAE5ywwAAasEzQwAATnLDACnDcIJ+QcApQFwAABAF2AraC8pFQofVwDHCgDJBOoDkQMTBhVCHUcDAZsMADUuTaIBL6sBCwIgIjIjECYQigEYdwYBIgAAcAOQAQWMAQMZADgAIBIBFIsF1gR8DNADPswEUrkCLBEb3gE1+gSVAacDWwIRMhkbA7kLsAYBRAEAmQJDzQsAATnjCwABrwoACTYTXhM7ACsA4QycCysAlQFYyQKBAQ4LYhc/BwGHCgAHRhViES8AHwCvBpQOsQMjEi9/ACoxend6cy8tVwAUNDSSATScAQ=="],"拖":[1000,"CQshBQwLCxkMHoUUzgmFAxUCEz4dSwMBtQcABzoVVg8vAC8A6wWSB4UDEwIRPhtDAwGhBwAjWButAQDBBADEAQCcAgQ9AkwCIRYYFkiAASVULQAR7wFMCzgXARUAFUofzgETggMHtwIAywQAugEA1gEcUkIBPMELngdpEik5+w/dAk8wpQWOCKEDQQ4PQhdDApYBwwG2A70CgwJpNxSEAVT0Ad4BzAGGAiu9AZULAL0BeAAASB1wKXgxMRkOH1cAxw4Apw093QcApQFuAABAGWApZC8tFQ4fVwCnCgC1BIQElQMTBhVCHUcDAZsMADUuTZ4BL6sBCwYgIjIjECYQkgEYbwYBIgAAcAOQAQWMAQMZADQAIBIBFP8EygR4ELwDRrQEYK0CNBUd2gE54gSnAY8DYQIRMh0bA5UYhAQnAI0BSqUCcxIJRg83BQCRAQ7NASaDATpLKxU6GY4BFVMAABgOMB8MFgxaEjMEASQ8AZABBSkASAAZDhwSJHAM5AE="],"持":[1000,"CQsLChgHDAsZDIkNygq1CwC9AXYAAEQbbCl0MzEXDh9TAL8OAKMCqwKFDwC5AXgAAEgbaC14MTEXCh9XAI8SAAObAoEPALEBdAAAcC2UAUM9Gw4dVwDnEQCxC5YClQMXDil/CQH5BQAzOk+yATG/AQkKICIwKxIyDqoBGJMBCgEgAACMAQPIAQesAQMdADwAJBIBGL8D0gyRAxMCEz4dSwUB7QT/AQCnBdMD5AEbkAJRgAFbFE9GNXoLSxoSNIYBcqoBalcmuwzeBZkIAKkBcAAAQBtgJ2gxLRUOH1cA6woAsQSEBJUDEwYVQh1HAwGbDAA1Lk2iAS+rAQsGICIyIxAmEIoBGHMGASIAAGwDlAEFiAEDHQAwACQSARSLBc4EZAzEAi6cAz7cA0z1ASoVH+4BO6YFpQGzA2MWJT8N"],"挺":[1000,"DRIHFw0HEAQECgsLGQqZELALJjd6mQGGAasBigGjATc7IQBrMfMBYiQKdBgpBmc1ODaMAaIBjAG0AXyqASU8LwCRAUqxAocBKhPOAQlnBitWhwT5BnC1AcAC5wGwA3u8BC/1AgBcAJACAJwCAmUAARlOB049Ay1CAOYBAOoBAEsA+gIAzgQ+tgOaAb4CmAJr2AHBE/QGFg1iAUMMogEdugM97gMx8wENFyLkARrgA1agA2CFASrrAo8KAABuAF8AJwAB1Aj5ASSbCakEnQFQnQJ/Fg1CBzsBKpcBngGfAo4C/wGmA9sBvwJTKx7kAnigA8gCzAGCAyXQAZEBAAE58wQAHTrVA9oEATnfBQAjOsESnQgAAGQrkAE/OR8OH1cA0wsAHzyNCQC5AcIFAABAG2grcC8tGQ4fVwD3CwAfPI0JAMcZoQJgGOwCYswDhgH1AUYdFaIBRdYDzQG3AnkAJTcT6QWOCQYTQhtHAwGZDAA1Lk+aAS+nAQcGHiIyIxAiFIYBFm8IASAAAGgBlAEFgAEDGQA0ACASARQB2AyRBMkCAABkKYgBPTUfCh9TAJsJAB884QYA"],"损":[1000,"Cg0RDQ0NDQQLGQrtFIIC0AIjwANZiAJlcFsOQ24dUw5GLOYBao4CaJoCXnsg4QGkBAIRNhs/AwZ7JtkBigG/AbYCpQGmBIcBswM3JyL8AjzgA44BjAKqAWzEARTmAQWAAdkGogGNAUytAnMOCU4VMwMBhQUABUoTXhErACcAAf4FzwvfBQAFOhVaDzcAJwABjAYBQgEAjQJBxQwAATnXDAChCpYFjQFKrQJzDglOEzMDAecCAAVKE14NJwAnAAHcA5MJ0wMAAz4TWg83ACMAAfwDATwBAI0CO4kKAAE7mwoApQqfAgE5lwsAATr/DdMEcBCcA0iMBGSVAjYZG8IBOa4EpwHvAmMGJ0MN9QaoCQYTQhtHAwGTDAAzMlOyATO7AQkGIiI0KxAuEqIBGosBCgEgAACEAQW0AQOgAQUhAEAAJBQBFgHQDP0D0QIAAGwtjAE/PRsOH1cA5wkAHzqZBwA="],"据":[1000,"DBAEBAQNBw0NCwsZC7kMhAwBFAEurQJBMwAB2wMAgwEesQJ6vQKCAqkC5wF/OxTQAawBwAGGAzyUAwHCAbEB3gPFDQABOcMNAAGhAsUNAAE5ww0AhQLJCMELAAE5vwsA1QqaDCMAjQFIoQJtDglKES8DAesCAAVGEV4RLwAjAI8GLokDEwITPhtHAwHLBPsBALcFGAFAAQCNAj+pCgABN7sKAAGRBAADPhVeDzMAIwCpC/QEJwCRAVDFAnkSC1oVOwUB6wMABUYVYg8rACcAzwzYB60MALUBdgAASBloLXgxMRUOH1sAyw8Aqwy2A4kHAJ0BcAAAQBtcKWQxKRMOH1MAxwkAkQSEBJEDEwIVQh1LAwGbDAA1Kk+iAS+rAQkGICIyIxAmEIYBGHsGASIAAHADlAEFiAEDGQA4ACASARTvBMoEeA60A0SsBFylAjIVG9IBOdIEnwGDA10SJzsL"],"掌":[1000,"DQ0MBw4OBA0NBAoKFg35GcQMDg9KEUMCQim+AVnKAVdnI08ARDCMAXqMAYIBMTaHEAfIARf8AU10UxBLQi9uCUMYCjJ6ap4BXk8esQsSAhM+G0cDAacChwIAAfICvQvXArEBWLUClQESCUoFNwE6LdoBb18lLw4YJjRgNGAJIKsVXEhnFqEBbm1PF0IZrgEGHyIaIkg2QRJsIJgBmgEXXPkWWQE51xYAATq9EMcBiQFKuQJzDglSEzMDAfcBAANKE14NLwAnAAHqAtML8wIAA0ITXg0zACcAAZoDAUABAJUCP7UMAAE7xwwA1QzHAQE7vw0AATylEvsDAAB4J6QBP0UbDh9TALsbACM6rRgA9wGoAgAAcCeYATlFHQofXwC7FAAfOsURAOsFuwMAMTpHugErwwEJAhoqKjMOKgy6ARabAQwBHAAAlAEDzAEHvAEDJQA8ACgSARYB/ASBAgCJCQs6F4MBIM4CD8YGHYIHDbMDAgcqvAIIsAUYoAUkzAQq1QEW"],"排":[1000,"CwQLCgoKBAQLDBkKmRGcAwE53wYAIzr5CNgJBhM6HUsFAaENAAk6FV4RLwAzAAGiDtEL+wgAAGwrnAFBOR0OH1cAgwcAATqBBABFqgQAAGwpjAE9OR0OH1cAiwYAATylAwDNAYwEAABoK5QBPz0dDh9TAMcGAAE6xQMA3wibAwE7ywUAIzzhBZwDATmbBQAjOvkM+AIGEzodTwUBoQ0ABzoVWhEvAC8AAaAOpxT/B2gUlANc/AN2jQJAHRm6AUGSBMEB3wJvAg8iHR8HwQaOCQITQh1LAwGVDAAzLlGqATO3AQcGICY0JxAmEp4BGIMBCAEiAACAAQOoAQeYAQMdADgALBQBFgHSDOUD1wIAAGQriAE7PR0OH1cAwwkAHzqJBwA="],"控":[1000,"DAsMDA8PBAQLCwwZCvUT3AgODU4ROwa2AYsB1gPXAfMBQSsaxAFUlAOOApUBngHFBBeUAjfkAnvAAXM8WyY/cg1LFjpA8gGcAY4CmAF3Nr8DgAS8ASHgAVNoVwBHRi1yAzsYCjJebIIBYEcihwTnAUx9Gr8BRykaE2YTXggbFh4aMEA5FiwYRFYkaAcu3Q1bpQFSqQKPARIJSgc3ASodhgFTigFTMx03DBgkPHI8cBUkjQEAATvrDgABPPkH2QUBjwWHAgABkAWpCPsDAABEG2wrfDExFw4fWwDbEgAfPM0PAB/0BQAARBdsLXgxNRUOH1sAxw4AHzq5CwCjFwZ4EsQDVLAEcKECPh0d1gFB3gS1AYsDaQITLh0XBeEGpgkGE0IdRwMBlQwAMy5RqgEztwEHBiAmNCcQKhKaARiDAQgBIgAAfAOsAQeYAQMdADgAKBQBFgHSDIEE1QIAAGQrkAE9OR0KH1sA2wkAHzqZBwA="],"推":[1000,"CwwOCQQLCgoLCxkK1ROWDbwBKdgBYVhfBk1OMXIBPxwEOE52fm5HKBtJDg8+EUsESmn6AfsB1gLzAc8BYS8WeFDQAcgBrAHSAYABygElVA/tDQAHbiFbACcAAdgKbW65ASUvAIEHAAH9CfMBAAH+CZEH5QgAAEAZaClwMS0XCh9XAJMPAAE8hQwABZwEAABoK5QBPz0fDh9XAMcNAAE80QoAqQGCBAAAaC2UAT09Hw4fVwDHDQABPNEKAJECigQAAEAZaClwMS0VDh9XANMOAAE8yQsA6xibBXASnANSjARulQI6GRm+ATumBLcB6wJpCiM7EdkGqgkGFUIbRwUBkQwANTJTpgExtwEJBiAmNCMQKhSWARiDAQoBIAAAfAOoAQWYAQMdADQAKBIBFgHSDJUE2QIAAGgrjAE9ORsKH1cAkwoAHzrJBwA="],"提":[1000,"DAsECxYMBAQNDQoZDNkLjAaFDgC5AW4AAEQZaCl0LTEXDh1XAIMRAMEHOoECAAGhBv8BEoEBsgOpBAC5AXYAAEQbaCl4MSkXDh9TAMcHALcFHmSlAawCqQGwAzmpAgBkALQCAMACAm0AARs+BUI1AydSAIoCAJICAFcA7gEA6gIsmgJuzgHGAUucARvcAZEDJQYRPhlDAUKnAeoBhQLSAr0B3wE9MxqUAnrYAvACeaoHpQsAATmjCwAFwwGlCwABN6MLAH+6BAE+AQCRAj2ZCgABOacKAAHJBAAFPhVeDzcAJwClC7AFJwCRAVDBAnkSC1YVOwUBnwQABUoVYhEnACcA+xfOAtkHAKEBbgAAbC2QAT01HQ4fVwCfCgC5BIQEkQMTBhVCHUcDAZsMADUyTZ4BL6sBCwYgHjInECIQkgEYbwYBIgAAbAOUAQWMAQMZADQAJBIBFIMF5gR4DsgDRsgEYLUCNBUb4gE7+gSnAZsDXwYTKhsjAw=="],"撑":[1000,"EAsZCg0MBw0OBA0NBAoKFg2JAYIFbBKYA1CIBGyJAjodG74BO6oEsQHjAmcGJUMRxQaWCQYTQhtHBQGZDAA1Lk+aAS+nAQcGICIyIxAiFIYBFm8IASAAAGgDkAEFhAEDGQA0ACASARQB2AyNA9ECAABkK4gBOzUfDh9XAMcIAB88jQYAhRW+AgoNPgdDBDoZwgFHxgFDUxsjFDgkjAFqiAFmLSTDDAO4ARXgAUFoSQw9OiliBzsWFiZuWooBUEcctQkkAhNCGUcFAb0C7wEAAYgD5QfdAqUBUq0CkQESB0YFNwE+H7YBR0sVMw4YJER2DSbfDlI4UQiJAT5fNxkyFZYBByMgGhw4ODkURB5YigEPQrkQTwE7+w8AATzhC8EBhQFIsQJxDglSFTMDAesBAAVGEV4PKwAjAAHiAtcI4wIABT4RXg0zACMAAYoDAToBAI0COc0JAAE53wkA3Qm7AQE7uwoAATyxDPsDAABwKaABP0EdCh9XAKcTAB86oRAAD7ACAABsJ5gBO0EbDh9bAIMQAB86nQ0ArwO5AwAvOkuyAS+3AQcCGiYsLw4qEKYBFJMBCgEcAACEAQO8AQWoAQMhADwAJBQBEgGABYUCANUGDTYZgwEg8gEP7gQdngURvwIBDybsAQj8AyDwAyisAyydARQ="],"支":[1000,"BQQODgcL4QOwB+ETAAE7uxMArRI8LwDFAVKlAo0BGgtKCU8BggPxAo4LiwTXCHsfJJgFYKQItAKABpwDtwvqAZgBvwGQBLUCvAXpAcAGowHFAy8DE1oFjgE5Hy/KBFLGB5gCwgWeA8cBlgLpBYQGmQMRAhU+HU8FAasFgwIA3wy0A6kXAMkBegAASBl0LYABNTkXDh9bANMaAA=="],"收":[1000,"CAsMCw4KCA0LzRu+CgAARBtoKXgxMRcKH1sA1wwAATqtCQC3BZIDBhFCF0MBggGfArID9QOjAqsBOxKQAYQB9AHOArgB+AI5xAHxCcMDQu0BggKbA7ID2QKWBZcC2wNpKxygBJ4BqAWWA+gC8gM5pAKTCClUzQGMAvECoAO1AtwE8wGdA1ELE1YFhgExGy/yA4IB+gT+AtoC6ANfnALXDdUFXAzQAi6gAzzVASIVHVoZqgJR7gJfwwEv4QKQCQYTRhtHBQFJ9wEAAXYBIsEBbzkTAbEH2wEnZTAgQWJLLwmPAZoBWBYsHAEeAewGyQmmAgITOhtHAwGfDQAJOhleETMALwABoA4="],"攸":[1000,"Bw0MCw0LDAuxEKIJdJECqAPPA8gF4wKZBHELEWIFggE1Hy/mA4IB7gSEA+YC5ANjmALFCHC5AgBC+QGeAqcD6gPfAuIFkQKTBGMfHMgDcIwFnAK0A9gC9AGSA4cTRHlQgQIvEh1fBQGnCQADQhNeETMAKwCpAqYOrQM9ChFKF0MAcrMBugLVAuoCpwLPAW83EJgBfqwCygL4AfYCgQrxAbkJAMEBegAARBtoL3gxNRcOH1cA5wwAiQHmA6UDNwoRQhk/AJYBhQLOA78DrwKVATsUmAFylAKuAtQB1gKfB239AhUGETYZPwUB/QgABz4VVg8vADMA"],"改":[1000,"CggKDgsMDA0NBATNAvoHtQJPMwABdQAAegCDAQABdi+TBnwUvANYvAR2rQJAGR2KASeeA4EB9gOTAZcCT3noBjkTAdsF0wEndTQcMSJFSi0jBaMBsgFUFCwcARoBlAWBGbADAABIG2greDExFw4fVwCvDAABPIUJALsEqgMKEUYXQwGqAbECpgT3A+cCpQE7FrwBfswCzgKMAoQDSc4B/QjhA073AcICnQOWBNECkgaBAqcEWx8c5ANowAWQAtgDyAKYAogDPeIBhwg5bIUCjAO/A7AF0QKJBGcLE1YJggEzGyveA3zSBOwC1gLSA1uQAo8G+AKRAVDBAnsOC1oTOwUBowQABUYVYhErACcAAaQFiQGNBAE7jwgAATy5CI4EATnrCQAjOg=="],"放":[1000,"CQwMCwwMDh8EC7UG+AzEASfsAV9wWwhLQi1qB0MYEjR2dJIBcEcqrQGLAwLPATaBA5IB3wKiAr0C7wGLAS8WtAGWAdQBwgJo3AIY8AIDwgGlFmQAAEgbaCt8MS0XCh9bAIMLAAE83QcAzwOMAwYRRhdDAXqJAqYDuwOnApUBMxKIAXT0AaoCtAHWAjG0AdUIvQNC7QGCApsDugPbApoFmQLXA2krGpQDeMgEoAKIA9YC4AGGAy3cAesGH0DLAeQB8wLgAr8ChAT7AekCVwsRVgWCATEbLa4DiAGSBIwDngLqA0OWArsG3wGVAVCtAnkWC0oPPwMK1wEuuwJC2wFehQE/IUYlygEhawAAHhIuIxIeDo4BGFcIBSRcA/ABCzUANAA4ChkOPBxczAE8+AIRkgJVAAE5kwYAATqxB9ADAABEG2gndDExFw4fWwD/DQAfOoULAA=="],"效":[1000,"CgsMDA0NEAwLDAvtG8gKAABEG2greDE1Fw4fWwC3CgABPI0HAK8DigMSK38BQrMB1gHVApYCpwKrAXM7EHSCAcwBygKYAe4CKbgBpQi3AzrtAeYBmwOaA98C+gSdAscDaycaiAN6pASkAugC2ALEAYYDKd4BrwYdVI0CzALbA8AE9wLBA3kLE1YFggEtGyuSA44B8gOOA4oC6gNHkgL/DZkD/AJf+AO/AaACqQFwhwEWV3IZWx4+TvIBsgG2ArIBygKiAZMBQLUJVAoPThlHAho5Wp0BugG3AaICyQHCA80BvwJlMyDcAooBwAOUAoACggJ44gERVBfCAugBIaACV5gBXyBTNjlyDUcWGjqmAXzKAXJjJq8BLwoPShE/ApIBhwGWA98B1wFHNxqsAVbMApICbZwBNc4D0AEZgAJTeFcITz41eglLGAo2dm6aAWhTJJkJ3wEAAEQXbCt0MS0VDh9TAKMPAB86qQwA"],"数":[1000,"DgQNDg8LDAwNCwsMCQsK+Q3OBAE5rwwAIzq9CwCdAUyNAn0mFXMAeqsBngOJAoIFtQHjAzMXIIQFYrAF3gKBAYgCwwmVAswCC+QDM8QCQ7wBSUhDFjFSE0cMVjSqAl7mAk7qAjqfARABAEAspAGIAaQBmAGEAYgBJSz1AjsOEVYVbwpNGDI1tgGjAcoBpQFbQdUWrAgAAEAbbCl4MzEXDh9XAOsKAAE8wQcAtwOQAwYTQhdDAHKFAvoCzwOHAqEBOxJ8etQBuAKcAd4CLbIBiQi/Ayr3AdoBoQOaA9MCmgWNAu8DZR8cpANyyASaAuQCzgK4AYgDHeQBzwYpXIsC4ALRA+AE7wLNA3cLE1YDggEvHyueA4oBigSGA6IC5ANHkAKrAqIDCg1KEzsAUjfOAXdbKz8UNDiIAaYBOVL/CRWoAR/EAU1UTQA9QiliAzcWCkKiAZQBVy75BpcD5AEfqAJTnAFVLEsqM2YNQxImNLoBctoBbGckLUiiAZcBogTzAdsCVysilAJeoAP6AYEBigGdAgCtAYwDAhM+G0sFAYcGAAc6E1YPLwAzAAH+BvEGsQIAAGgrlAE9OR0KH1sA2w4AHzyFDAA="],"整":[1000,"EAsKCgQLBwQJCAsMDQ0NCwq1AS2hGAC9AXQAAEQZbCt4MzUTDh9bAKsbAA/MDKkLAK0BZgAAaCmYATs5Gw4fVwCDDgDdAZ0HkRQAtQFuAABwK6ABPz0bDh9XAIMXAOkKNIECAAHRBP8BAJUBzgKtBgC5AXIAAEQbZCd0LzEXBh9fAMcJAIcIkgGBAxUCEzYZRwUB2QL7AQDrA4gJnQoAATubCgDhAzSRAgABH6oBjwGmBOcB4wJRIyCYAlq0A+wB2RLCA6kCAJ4BrQKeBvsCtwVpFxzYBH6cBfQCwxCoBIEDEwITPhlLBQHXBwAJNhFaDSsALwD1AfoC2AELpAI1nAFBNEMeL2IRQxAqKroBVNoBTmMa4QmeA3iXAfAC9wGsBLUBhQM1CxVKCWYxEy3iAkrmA9IBvgKSAmeiAfsPCAE4AQD5ATelCQABN7cJAAGLAgADOhNWDS8AHwCVCuoCHwB5QI0CZQoHQhErAwHxAQAFRhNWDycAHwDlBsAFiQM5DhFCFTsAggGjAeoCjwLbAVc7FKgBbJgCvgILZ6EHALEBdAAAcC2YAUFBGw4fVwCvCgA="],"文":[1000,"BAwLCw/dDIgN9AEjqAJfmAFhJFU6OW4NSxgeOqoBggHSAXZnKqUMrwOGAYEC0gOxA8oF2wLaB4MCjwVVHyCMBoIBuAiMA5AFhgSNAbYC/QSSAQAASB14L3w3NRcOH1MAqxsAHzrtFwDzEA2IAf8B/AOVA9AFtQKIB9UBjQQ7CxVeA54BOSsx8gNMvgbuAYYFzALCA7YDf5IC"],"断":[1000,"DQgLCwcMDwoLCQsLCwvNBcQMAhM+GUcFAU3vAQABdgEiuQFFOQ8B5QsdAF9HnwJgIBJsICkIPz0B4gudDpEBCg1CFz8ARk2yAakBWz9HEjhKcNYBLWahDK8MAAdyH18AJwABiAn9AQC5A5AENh2TARyGARPuAimWAyW/AQsPIKwBHPgCTswCVG0iswbTAQ4NRwMB3wQAgwEmiQKOAYMCngLtAfsBYTsY7AGGAegBuAJE2AIBsgEBsAX3BK8KAABsKZABOz0fDh9XAKcLAAE8tQgA9Q+KCAAARBtoK3gvLRkOH1cArwoAATyRBwDrDhtywQGSA9UCpwKJAS8e2AGMAbAC4gJZtgGBAgDLBboDpAFHmAGFARxrPkFuCzceCDgygAFOeiswlQa5BPABPYgCf1xxIktuFUccDjqOAYQBrgF6Vy7JAfAFBhM6G08FAaMKAAc2F04NLwArAAGeC6UFiwQAAGAngAE3NRsCDzYPJwCzCwAfOpEJAA=="],"新":[1000,"DQ0LFgcNDwwMCwwKCgrBB8YDDg0+DUcCNkO2AaEB4gGZAY8BPTMabEqoAboBeL4BIUqdAoAJsAEZ2AFFWEcAPUYpagM/FhY8qgGIAVMstQPlDAAxLk2aAS+fAQkCHBYwHw4iEH4UawYBIAAAXAOEAQN4AxkAMAAYEgEUAZQHgQIAoRCrCAAFciNjACcAAfQIgQIAxQOyBBoNXgJHCpYBGZIDNboDK9MBDRMiwAEaqANS9AJceST7BtkBDg9HAwG9BACDATKVAp4BiQLSAu8BmwJjLxiMAogBkALAAljgAgG2AQGQBZ0KmwMAAEgdaCt8MzEXAg82DysA/woAATzRBwCrC5gCCg1GFz8CPkPSAaMBa0VPACw6VIoBRI4BGTyzBwqcATGwAWc8XQ5HSilmAjMaAkx2uAFHPoEHrQa0AS3QAWNUYQJNSjFqAzseADhKeH5yRyjpA8YEAABwLZwBQT0bDh9XANMOAB865QsAdcEBAABsK5ABPT0dDh9TAKMNAB86yQoAuQHUBgAAbCuYAT89HQ4fWwDDDQAfOuEKAA=="],"方":[1000,"BQwMHwwE8QyaDegBIZgCX5ABYRRVOjd6C0cYFjyWAXy+AXZjKokBowMa8QGKAaEDsgLjAqIEoQKnA3EfFtgChAG8A64CgALaAmyKAwngAakL9wKhAVKxAn8SC04NPwMS4wFa6wKGAfEBWy1WJ+IBJYsBAAAcIjQvEC4S+gEefwwFImAD/AEL4AEHLQBAAEAKJQ5EIGjoAUzmAhXeAakEiAQAAEwddC18NTUVBg8uDysAuxsAHzqFGADXAYkDATuHDAABPA=="],"旅":[1000,"DQoKDgwMBB8LDAsNDA7BEvQHCg1GEUcFAYUBBgBmAIsBAAF2AXhzpwhYCrACLPQCOMUBIBEdUheGAlPCAlurAS+xAcQIPRMBqQeLAjNVNiwrFkdCLR8FqwGaAXgiQCIBGgHsBocKvgXEASPkAVdoWQRNPi9yBTsYCjZmco4BZksmjQLXAgbXASqPA4oB8wKOAs8C4wGXATcWqAGeAcQB2AJg7AIQgAMHzAHVBvECATnvBQABOrUEAJkBUKkCeRILSg8/AQbdASbHAj7jAVaHAT8fQifGASFrAAAeEjAjEB4QlgEWTwQFJDgBmAEFjAEDIQBUAC0WOB5Q0gE0gAMNngLZAegDAABEG2QreDMtFQofWwCXDAAfPJkJAI0KqAIKDUIXQwKKAb8BogO1Av8BZTMYgAFO7AHYAcQB/AFBhgHhCeUBAABEG3ArdDExFw4fVwDnDAABOsEJAN0DiQQOC1oNNwpSIfoBZaYCY4sBJysWeDj8AYwB4AGMAT0uhQGyASoXWxaWAR3KAzfqAynbAQ0fIsABGMQDSpwDVokBKoMFswE8pwHQAbsCrAKRApQD0QH5AT8HE0YHfjsbMcICcKID0gLyAboDQ4oC"],"无":[1000,"BCAODAzZEp4HABMAHwELAf8FABlEFYEBALEDAJQBANQBAjECQAQZGhgaRKgBJWQ1AA2xAkQLMBkBEwAfeiXaAhPTAgDTAwCmAQCyARpCQAE2Ad4GiwG0BArLATL9AqYB3QL2ArsCkgWXAoMEdTsk0AOAAcgEnALIArgCjAHSAiDqAgW+AdkLkgEAAEgdeC18NTUXBg8yDysAoxcAIzr5EwDRA7EDAABIH3grgAE3NRcCDzYPKwCrGwAjPPUXAA=="],"既":[1000,"DQ4ICg0MBAQEFg0fCwrZBOwLPQ8BiQu3ARlxMhgrHkFGJxsJqwGgAUQUJB4BHgGyCgFqrQJBMwABdwAAdgB/AAF4L7MLZBjsAljIA3blAT4hG2IlugJ5+gKPAc8BSd0GpgyRAU69AnkSC1oVPwUB6QUABUITXhEvAB8AAeoGxwKhB+gBP5gChQGIAXsYZz49cgtHHgZKkgGoAc4BnAFrOIEE0AEBO/cHAAE8+QfwAgE59wcAATr5B/ICATv3BwABPLkO5wEKEU4ZWwYpIgYtFoUBJpEBJokBEzMpAIcBR58CcCwOgAEcMQZPRxQuKJQBKKABHJQBBTTdB7IBDvEBVqMDygHrAuYCtQK+BIMCpwNrKxrIA5QBsATgArACnAN05AMJmgK1A4kHBidvBQGzBAARJA1FAM0BAEwAZAIZACQAFRQQFjiQASFONQAN+QE0ByQbAREAGVYh3gERywEAhwIAcgB2GCo0ASoBlgXxBb4CAAA8HWgrcDEtGQofWwDTDQAfPOkKAFGgBgAAcCucAT9FHw4fWwD3DQAfPP0KAA=="],"日":[1000,"BAQEDQ29B6AGxRAAATvDEAABhQXFEAABOcMQAMEPpAsnAJkBVskCgwESC1YVOwcBvQsAB0oXZhMzACcA0xDKDAFCAQClAkG5DwABO9MPAAHjCwAFNhliEzsALwA="],"旬":[1000,"Bw0EBA0EIQyNB4IIAUABAJUCP8UIAAE51wgAAcMGAANCF1oPOwAjAH3SBNEJAAE7zwkAAakC0QkAATvPCQDFCPoFJwCRAVLFAn0SC1oVOwUB9wUABUoVXg8rACcAwwi2CYETAAE7txMA1RI8LwChAVi9AoMBFgtSEUMDCvEBIrcDQt8Cau8BTy1SNf4BMacBAAAgIjYvEj4SqgIkmwEMBSR4BagCDYACCTUARABADCkSQB5Y6AFA5gIktgPrEMIEpQNNCg9OFT8C4gGFAvoEowPrAocBNxTEAWqAA6ACxALSAg=="],"时":[1000,"CAQEBA0KGQsMnQrOAgE7ywYAATzBBsIEATnLBgABOtkGxgQBO8sGAAE8sQUAlQFSvQJ9DgtaEzsFAe8JAAVKFV4RLwAjAAHwCt8GQqkCQS8AAaMLAAMyFVoRQwAjAAHQC7EXhgEGE0IbRwMB+QsANT5RxgE10wELCiAuMDMQMhLGARynAQoBHgAAoAEF4AEFyAEFJQBIADQWARoBvAz9BM8CAABAHXAveDUtFw4fVwCfEQAfOpkOAJMMowL4AT+gAo0BjAGDAQxrRkN+C0ciAlCKAbAB0gGgAWs+"],"旺":[1000,"CQsLCwQKDQQEBJEM7Au1DQC5AXQAAEQbcCt0LzUVEh9XALsQAAWTBcEMALUBcgAARBtsKXQxMRUOH1cAvw8AjwPVBdEQAMEBdgAASBloK3gxMRcOH1sA3xMAuQmUDIUCAAH5C4MCAOMQwgsBQq0CQS8AAdEKAAM2F14POwAnANUG/gonAJEBVMECfQ4NXhM7BQGdCQAHRhdeDysAJwDHBaAKxQYAATnDBgAL4wPJBgABOccGAA33A8UGAAE5wwYA"],"昌":[1000,"CAQEDQ0EBA0N/QfqCfEPAAE57w8AAecB8Q8AATvvDwDZDvwEJwCZAVTJAn0OC1oXOwUB0QQABVIVZhMrACcAyw/WBQFCAQClAkHlDgABOfcOAAH9BAAHQhFmETcAKwDDAasD1RQAATnTFAABhQLZFAABO9cUAMUTtgUnAJUBUskCfQ4LVhc/BQG9BQAFThVmESsAJwDHFMIGAUIBAKkCQb0TAAE71xMAAeMFAAM+F2YPNwArAA=="],"明":[1000,"CgQEBBsSCg0EBATxEIoMtQoAATezCgABjQO1CgABO7MKABubA9EKAAE3zwoAwQnWBycAhQFW0QJ/Eg1aFTcDAY8LADM6T74BNcsBCQoeLjQvEDISugEYnwEKASAAAJgBBdQBBcABBSkAQAAsFgEagwrSCwEUATCtAkMrAAH7BAB1Ku8BeuMB6gHVAfYCvQGXAk83GJQCaNAC6gG0AYYCRKACAZwBzw3gBAE+rQI9LwABgwoABTIVXhE/ACcA7QeyCicAlQFQvQJ7DgtiFTsFAd0IAAVCF14RLwAjAOcG4gnVBwABO9MHAAG/A9UHAAE50wcAAc8D1QcAATvTBwA="],"易":[1000,"CQQEDQ0ECgkfDeEH6AmdEAABOZsQAAH3AZ0QAAE5mxAA4Q6YBScAkQFQyQJ5EgtaFTsFAekEAAVKFWIPKwAnAMMP6AUBQgEAmQJBhQ8AATmbDwABkQUABz4TXg87ACMAoQKBAYERAAE58xEA1QU6lQIAAR/uAcUBkgbHAt8DcSsejAJS4APSAYgD6AH1BnahAgABH84BjQK2Bo8D9wSDASMilASMAcAFmgONB/oBJwCZAVSxAoEBEgtOCz8DIqMBggGVAqYBvwFnKVIf7gEjgwECABoiNCsQMhDqAR6DAQgFJGAF+AEJ5AEHLQBAAEgMKQxIGogBtgFwigLHDLoClgFdpgPJAYIEtQGfAj8rGPgBUMQDzgHoAt4BbWCpAzMGD04R"],"昔":[1000,"CAsMBwcNDQQEiRnYCwAASBtkK3gvMRUKH1sAhxcAIzqFFADNA6UCAABIG2greC81GQIPNg8rAKcbACM8nRgA+wKuBQITQhtHBQGfBYcCAAHsBdsGFQITPhtPBQGfBf8BAAHsBUv7DQADPhdiDzsAJwAB6AYBQgEAnQJB4Q0AATvzDQDJDDyZAVLJAn0SC1oVOwUB4wUAB0oTZg8vACcAAeQGgQGdBQE74w4AATzlDtQCATnjDgABOg=="],"星":[1000,"CQQEDQ0LCwcLC70H/gnJEAABN8cQAAHjAckQAAE5xxAAzQ/sBCcAkQFQzQJ7DgtaFzsFAcEEAAVSE2IPKwAnAMMQwgUBQgEAoQJBwQ8AATnTDwAB7QQABUYTYg8zACsAkwXvBqEYAMUBfgAASBtwLXQ1ORUOH1sAtxsAkQSiA6ERALEBdAAARBtwK3QxMRUOH1sAlxQA7QjsBJkDEQITPh1LBQHnBocCAJcGvAeBA1UODUoTPwayAaMB5gP/AYsCTSsW1AFklAO2AjtNvRAAvQF2AABEG2wrdC8xGQ4dWwDfEwA="],"春":[1000,"CgoMBAQEDQ8LDAu9CmkAAzYVXhNDACsAAcAGFRClAj0vAIkKjgJwZZwDpQH0A3PtAR0HF1oLfjETJ9YCRMYEkAKfAa4BlQLVBgE70wwAATzhDOIEATvjDAABPNkMrQIBO9MMAAE8nQuuAoUBSJkCbQoHPhEnAwGZBQAFShViES8AKwABjAbfA+4HDhVOFzsASsEBhgLzAq4DzQL2BJcCuwNlJxiEA3KsBK4C+ALiAuABgAM5xAGhDHsAAEgbbCt8MTUXDh9fAMMYACM6tRUA5QKZAwAASBtwK3wzMRkCDzYPKwCzGwAjPJUYAKcBggMAAEQZcCt0LzEVDh9XALcVAB86tRIA"],"是":[1000,"CQQEDQ0LBAsNGYEIigq9DwABObsPAAHfAb0PAAE5uw8AuQ7mBCcAmQFUyQJ/EglWFTsFAcEEAAVOE2YNLwAnALsPvAUBRAEAoQJDnQ4AATezDgAB7QQABz4RahEzACcAwwVDjRgAwQF6AABMG2wteDE1GQ4dVwCjGwD1DDqNAgABowaLAiKBAbIDmQcAwQF8AABIHXAreDM1GQ4fWwDPCgCjB/ABnQMxChVCFUcCSnuWAv0BxgPdAcsCUScYkAJe9AL4AeQBlAJVY2B5hAKVAdwCS8ADF50CAHQA3AIAhAMA3AICeQIBHUYFSjEHJ14AsgIA0gIAvgIAawCqAgDOAybeAmaKAr4BY5QB"],"昴":[1000,"DAkNGw0RCgQJDQ0EBN0DlgJwCoADMugDQoECJhEhsgEl3gSJAd8CRaUBpgQ5DwGhA+sBKVkuIDtaRS8JgwGGAWAYLBwBFgHqAv0UdokBUM0CfQ4JXhU7AwHlAwAzLkumAS+vAQcCHh4wIxAmEJIBGHMIAR4AAGgDnAEDjAEDHQA0ACASARQBqgTXChgSDWIBQw56F94CM/4CKbsBCRsgrAEY9AJKxAJUaSTJAo0CAhM2F0cDAfcBAltyqQGqApMBogRzswMnHx7wAizMA3T8AYgBaJ4BAVQBvALbBDgKDUYPRwUBewYAXglzABsAAeYBxRYLATufCAABPJcBRLECQy8AAa8HAAdyI2MAJwAB3Af3CIgBAAVCFV4POwAjAAGEBQFCAQCZAkGREAABO6MQAOEOPJkBUMUCexILWhM7BQH9AwADThVeDS8AJwAB+ASFAd0DATmPEQABOpER9AEBO48RAAE8"],"昼":[1000,"CgwNEg0NBAQEBAvtE54JeHuIA88B9AOXAY0CJQMTSgdyNxctggNavgS+Ap8B4gHrCfsHAANCFV4PMwAvAAHgBQE+AQCdAj2BDAABO5MMAL8DngYBMLkCQy8AAbUBAEsetwFWxwGuAckBpgK9AdsBUS8YwAFs7AHmAYAB7AEo6AEBaAG2AekOzQV9QIECZw4FKgsjBQHTBAAFShNiDSsAJwABvAWtAs4FjQFSzQJ7EgteFzsFAYEDAAVKEWINJwAnAAH8A+8B9wkBO48NAAE8lQ2SAgE5jw0AATrtD/wEATvbEQABPOER6gIBOcMRAAE65ROZCwAASB14L3wzPRcOH18AyxoAIzydFwA="],"晋":[1000,"CgwLBAQMCwQEDQ39AvoL1RUAvQFyAABEGWgrdDExEwIPNg8nANsYAPMBowS1GADBAXQAAEQbbCl0LzEZCh9fALcbAPEJmgX9AQAB9wT7AQCFBvgEhQIAAfcEgwIAuwz0A8gBMewBbWhlAFVKM3IDQxoGPmaEAYoBfEswqRMSiQNTDg9KEz8EdlGqAp8BgwE1PxBYStQB1gHLD6MH+Q8AATn3DwABjQL5DwABO/cPANEOwgUnAJkBUsUCfRILWhU7BQG/BQAHShNiES8AJwC7D8IGAUABAJ0CP/EOAAE5hw8AAd0FAAU+FWIPMwArAA=="],"晓":[1000,"Cw0cDCALCgQEBA0J5RzACRYNPgM/Cs4BZYIFuQGSBpEBowMlHx6EAzjoBa4B3ATWAbkBcvsG2AICETYbNwMIfXjrAfQBywGYA5sBsQIrPAc4BhUUHBxMYB0yNQMj0wFcHyAhDxMWHY4BD74BFmsS2gNMngSSAu4B9gIP4AGZCosBAABIE3AfhAEjNREADzIVJwPDEK8BMzbRDZIB+wGrBgAPACMBCQH1AwARIA1FAOUBAEgAcAIZAiwAFRQQFjyYAR1SNQANhQI8CyQXAREAGVYh6gER2wEAlwIAegB6GCo0ASwBzgTHAwAS0wHiAaEC6gPBAacDQRMgjAI83AKOAcgBrAFc2gEJigHVCm4AAGwtmAE9PR0KH1sA/xAAHzyVDgCjD6UCATuLBgABPJEG0gQBO48GAAE8lQayBAE7iwYAATy9BACRAVC5AnsOC14TOwUBywkCBUIXWg8rACMAAcwK6wVIoQJHLwAB9QoAB24jWwAjAAGiCw=="],"暂":[1000,"DgQEDQ0MBwoKChYMChAH6ReWAgE7hxAAATyJEJsCATuHEAABPOkOtASRAUy5AncOCVYVMwMBvwQABU4TXhEvACcAAbwFnw6fBQADOhViDzcAJwABygUBQAEAmQI/hQ8AATubDwCDB5IDoAEErAQYwAUk/QISCSGSAh+KBlWLBC8OEzITGwP9B1cABW4dXwAnAAHqA/kBAI0B4AEGEzobRwMBpwEAAGYARwA/AAHyAdkEbQAAaCmMATk5Gw4fVwDDCgAfPIEIAMEBqgMAAGwpmAE9QR0KH1sA+w0AHzqZCwDHAqoBDg9SGVcMNSAeMW6NAX6dAYIBkQEzMykAhwFBiwJ2NAyIARo9BnNFMDSEAZgBiAGoAXCcASU22RW7ATYbiwEejgERigMlqgMdywEFDx68ARicA0ToAkx9HJ0B4wIAAHArmAE9QR0OH1cAnwsAATqRCADfBp4CAgkqByMDAfEBAEcmmQGCAZsBhgKRAeMBNy8a0AFSxAG4AUDAAQFiAc4CoQjFBgIFbh1jACMAAYAE/QEA"],"暑":[1000,"DA0NBAQMCgcEBA0NDe0IyAMBPgEAnQI9xQ0AATnbDQAB/QMAB0ITYg83ACMAkQ7kBCMAjQFMuQJ1DglOFTcDAecDAAVKEWYRKwAnALcNiAPRDgABOc8OAAGnAdEOAAE5zw4A9wTAB/0NALEBZgAAQBdkI3AtLRcCDzoNIwDnEAC7A7EBxRgAvQFuAAB0K6ABPUUfDh9bAMcbAMkLzgOJAxECEzYZQwUB7wKHAgCbBswFoREAATufEQABmwGhEQABOZ8RAP0P5AMnAJEBUMUCexIJWhU3BQGhAwADShVmDycAJwDjEJ4EAUABAJkCP6kQAAE5vxAAAc8DAANCFVoPNwAnAIEUXrUCgQEaDVYAQw7GA8MBrgidAoIJyQHbBEkTIrQEWvQI6gGYCLoC"],"暗":[1000,"DQsMDBUKCgQEBAQEDQmJEpgNvAEZ1AFDXEcAPUIncgM7FCI4qgGKAU8ujQnDAw4NShM7AlJJhgKtAYsBQVsAQDiIAY4BeJIBJT6PCQG4ASnYAVlgUwBFPiduAzsYEi5manpmOyYvkwSlAj21CACBAUyhAm8SC0IRPwMBuwUABXYfVwAnAAHsBfMIAAHdBQAFbh9fACMAAcAGxQ3YAgAAbCugAT1BHw4fVwDbEQAfPOkOAEnUBAAAcC2cAT1BHQ4fWwDPDwAfPOEMADW5CgE58woAATqJC7gCATv3CgABPLsFMwE5jwYAATqNBsAEATuLBgABPJUGnAQBOY8GAAE6/QQAlQFQtQJ5DgtaFTsFAcMJAAVGF1oPLwAjAAHECqcGSKUCRy8AAe8KAAduI1sAJwABnAs="],"曲":[1000,"BgcHDQ0EBNkK+gyRAxUGFT4dRwUBjQz/AQCxB94MkQMVAhU+HUsFAY0M/wEA5w6mCQFCAQChAkHxFAABO4sVAAHtCQAHNhdiDzsAKwCxFtoKIwCVAVDFAnsOC14VNwcBxwkABUoXZhEvACcAsxXGAZkWAAE5lxYAAYwFmRYAATmXFgA="],"更":[1000,"Bw4NDQQEDA/9CNgDrAF7oASxAbwFcbgGOckDCQETVgtyPw8v1gQg0geEAdYF9gHjAcYB0wKGBgFAAQCdAj+REQABO6MRAAGxBQADPhViDzcAKwD9EZgGJwCRAU7JAnkSC1oVNwUBjwUAA04VYg0rACcA8xCgAZUSAAE5kxIAC/ICoRIAATefEgD/BJAFpRcAyQF8AABQHXAtgAExORkGDzYPKwDTGgDVDDyFAgABpwUAkQFegQLqAdkBtgO3AaoFjwHzAzUXJJQEUqgFvAHsAuYBkAGcAgGyAQ=="],"替":[1000,"DAwEBA0NEBAMCgoKCsUIngjgAROgAkOcAUssRyozYhFDEiYysgFi1gFcYxwjtQW5DwABN7cPAAH/AbkPAAE5tw8AoQ6iBScAmQFSxQJ9EglaFTsFAZMFAAVKE2IPLwAnAIsPkAYBQgEAnQJBqQ4AATm/DgABtQUABT4VYg83ACcAWaAOhQMRAhE6Gz8DBoUBGu8BXtUB2gG3AYYDmwG3Aj8zIMgCVuAC0AGQAYACGK4C3QywAY0DDwITOhs/AwKBARrfAV7FAdIBqQH6Ao0BqwI5MyS0AkrUAsIBhAHsARiaAsUBywJUW7ACmQGQA23ZASEDE0YFZjcbK64CUL4D+gFvrAHLE5QCvQkAqQFqAABsKYwBO0EfDh1XAJMMAMENOt0JALEBbgAAaCucAT09Hw4dVwDDDACnDscB8QkArQFuAABsLZgBOz0fCh1XANcMAM0NOq0KALUBcAAAcCucAT9BHw4dVwCnDQA="],"最":[1000,"DQ0PDQQHBAwNDQQEBASJEpwFUIsBnALXAYwDowHsA2+pAiUDE7IBDTdj9gJGogTOAeICrgJj0AGRBxylAVChAn8SDUoLQwBunwGCA5sCwgTdAZsDSyMe3AJU/APyAdQCpgJVpgHTF8sEiAEGtAMetAQm/AQw0QIaDSPWAiuiB3XrBEUKETYVGwPdBNIHAbkG9wEXAdIG0Qn9BwAFbiFjACMAAaYI+QEA0QvhAQE7vwoAIzzVC9oCAABIG2wrdDM1FwIPNg8rAL8bACM8sRgAgxFkAAVCE2IPNwAnAAHaBAFAAQCdAj+JDwABOZsPAPENOpUBVMUCfxILWhM7BQHPAwAFShNiDS8AIwABygSBAcEDATmLEAABOvEFuQUBO78HAAE8wQf2AQE5vwcAATrdEagFATmLEAABOg=="],"月":[1000,"BRsSBAQEkRbyCycAjQFW1QKBARILWhc7AwHxCgA1OlG+ATPPAQsKIC40KxAuFL4BGJsBCgEgAACUAQXYAQW4AQUlAEQAKBgBGKMOtgsBEgEwuQJBMwAB7wQAdSbnAXLjAeIB0QHuArkBjwJPMxiIAmi8AugBrAGAAkCcAgGYAXHyBLkOAAE7tw4AAYUDuQ4AATu3DgAjjwPVDgABOdMOAA=="],"有":[1000,"BwwPCgQEBBvFAdQKgRgAxQF6AABIG3QtfDExGQIPNg8rAJ8bALUL+gKhAz8OEz4PTwJiiQG+AqMCsgOZAp4E+QHTAl0rGqACaOgDjAKEA6wClAK2AusBhQQB5wgABTYVWhE/ACsAAYIJUULlAS27AbcCwQ4AATu/DgAB9ALBDgABOb8OAAG5BMEOAAE5vw4AoQ2uBSsAjQFW5QKDARYNXhlDBQH7BgAxNk+uATHDAQkGIiIyJxAuEKIBGIcBCgEgAACAAQO0AQegAQMlADgAJBQBGA=="],"期":[1000,"DQoKBwcLDAQEBAQEGhDRAdQKiQ0AlQFkAABYKYQBOTEZCh9TAKcPAGvHBtkNAKEBbgAAZC2MAT05HQ4fVwCbEACtA9wJgQMTAhM6GUMFAfcI+wEA0QfCCZEDFQYTQhtHBQHzCPsBAJsGUfUCVQ4NShM7BJYBgwGiA8cB3wE9Mxq0AU7QAvwB6QWMAcwBH/wBV3RVEEs6MW4HPxYSNIIBcKIBZk8k+wTyBc0HAAE7ywcAAe0BzQcAATnLBwClDrwGgQgAATn/BwAH+wKJCAABOYcIAAGNA/0HAAE5+wcA9Qa4BycAhQFU0QJ9Lh1/CwGRCwAzLk+uAS+3AQsGICIyJxAqEJ4BGH8IASIAAHwDqAEHnAEDHQA0ACwUARjnB9YLARQBLqkCQS8AAbEFAIcBLpcCkgGFAq4C7QGHAl87FvwBhAH4AboCTOICAbwB"],"木":[1000,"BA4LCwvpELoJgAGhAfgCqQLIA4EC8APLAf0BQwsTUgOSATkjL7oCcLYEyALGA6QDlwH0AUsPogHhAYYEoQO2BeMCrwOJATMa5AKQAdwE+ALMA54DiQHSAbUCAIUCvAMGEzobTwUBpQ0ABz4bXhE3ADMAAaoOqQzVAgAATB14K3w3PRcOH1sAhxsAIzzJFwA="],"未":[1000,"BQsMCwoOxQH6BtUXAM0BgAEAAEwbeC98NTkXCh9bAIsbAJUC4AONEwDFAXoAAEwbcC18MzkXBg02DysAsxYAqQqmA5kDFQYTOh1LBQGjDQAJQhliESsAMwCvAZYItQIAAR+SAosCpgfFA9sEmwErINQCbtQEnALUA8AC9QSkAXx9gAPnAcQDxwH0A5sB9QEvBxNSA4IBOSMvsgJUvgSCAtID0AKbAcQB"],"末":[1000,"BQsLCwoOmQPuBrUUAM0BgAEAAEgddC2AATM1FwofWwDjFwDvAd4D0RcAyQF8AABIG3QtfDU5FQ4dVwD7GgDVDLADmQMVBhM6HUsFAaMNAAlCGWIRKwAzAK8BigixAgABHY4CiwKiB78D3wSZAScg1AJs0ASaAtQDwAL1BJ4BgAF7/ALlAcgDyQHsA5cB+QEvCxNOBYYBNR8xsgJWvgSCAs4DzAKfAcQB"],"本":[1000,"BQ4KCwsL7RDUCYQBkwHwApECwAPvAeQDuwH1ATsHFVYBkgE7Iy+uAmimBLICxgOGA5MB4AFfDfIBxwKWB68EhwW/AS8a7AKIAdgE4ALMA44DiQHIAa0CAJ0CogMGEz4bTwUBqQ0ABz4XXg83ADMAAaoOvQa5CQAAQBtsL3gzMRkOH1cA7w4AHzzhCwDdBv4HAABQHXAvgAE3ORcOH1MA7xkAIzy1FgA="],"朱":[1000,"BgsLCg4LC8UBpgbVFwDNAX4AAEwdeC18NTkXCh9bAIsbAN0MogeZAxUGEzodSwUBow0ACUIZYhErADMAqwHCB7UCAAEflgKDAqoHrwPbBJEBJx7QAmbUBJAC2AO0AvEEngGAAXn8AtkByAO9AfADjwH1ASsHFVIFggE3FzG6AlK+BPQB0gPAAp8BvAGTCfADrQ8AxQF8AABMG3AtfDM5Fw4fWwCvEwB9+AKhAz0KD0YXQwKKAcMBmgPLAvcBbTcUuAGEAbwC+gI="],"李":[1000,"CAsZBAsLCw8PmRuKBAAASBtsK3gxNRsKHVcAwxsAGzqlGAD/B5IBBhM+Fz8FAc0DADM2T64BMcMBBwYcIjIrECoQpgEYhwEIASAAAIQBA7wBBaQBAyEAMAAoEgEUAY4EkQjOAQE7zw8AHzz1E9QFAABMG2wrfDM1GQofVwDfGgAbPLUXAL8HmgICFUIbSwUB0wUABUITWhEzADMAAcwGkQHNAsYBhQG+BOsBqgW9AfsCRx8guAJOzATMAewD6AGtAXa1AgC5AQB4UYgDmQHYA4UB6ANn5QEjBxdSA243Hy/WATK6A4IBmgOgAdYCtgFvYvkEwwShAUyZAoMBEglSBz8BXh2mAkG+AjeDARUvFGQchAJQ8AFYRSI="],"条":[1000,"CAsNDRgODg0EpRmqBQAASBt0LXwzORUOH18A9xcAIzrZFACjC+kBEg0+C0MIekf2ApcBygOFAfcBLSMa0AE+iAOoAcQCtgFlUrkKKcACLawDbfQBb1xhGkNyFVMWNjLOAXD6AXKGAmJzKOcBqgMOKX8HAcEFADMyS74BL8sBCQYcJi4rEDIOsgEWlwEIASIAAJQBBcgBBbQBBSEAPAAoEgEYAYQGrQagBdEBVrECkQEaC04HTwGaA6UCigvtAtcHSRckzARC7AfaAfQFsALdAcABjws3oAGFAYAEyQGUBYkBjAZVqQMTAxVWCXpBFy+mBCyWB6wBpgWYAs8BzgGNBeQBCg8+C08EigFvngPnAfYDxQGPAkErGOABTqwD3AHcAv4BaXj9CtMBATvLDABlPA=="],"来":[1000,"BwsMCwoODAu5AYYG5RcAzQGAAQAATB14LYQBNzUVDh9bAJsbAKEBggWBFQDNAXoAAEwbcCt8MzUZBg8yDysArxgAqQv6ApkDFQYTOh1LBQGjDQAJQhliESsAMwCPAZYHsQIAAR2aAvcBvgeXA9MEhwEnINACYNQEhALkA6ACwQSSAYABbYQDzQHMA60B+AODAfUBJwMXUgOCATkXL7YCTM4E4gHaA6wCowGyAacJhATMATX0AXVsbwRZSjV6Az8cBkBujgGSAYYBSzL1DwyJA1cOD04TPwaCAVvGAq8BlwE7OxZoSvQB5gE="],"板":[1000,"CQ0NEBAEDAsKCvkc7gsyFVcYugETqgMfsgMVjgMLmwEAByLQARCABDycBEz5ASr3COsEVKECnAOfA4QFjwKtA0cDF14LhgE9Ey2GA1q+BL4C3gLOA0+0AvEHFqkBVKkChQEWD0IHQwNStwGGAs8CngOhAu4E6QGzA1MjHvgDfIgF4gLwArwDUf4Bswu8AwEsrQI/LwAB9QMAhQEmowKCAakCngKZAvcBdTsW6AGgAdgB7AJEhAMBvAEB+AOxDKcDATujCwABPOcGUcQBK/ABX3BbDEk6K2oHOxgWNHp0ngFuRyi9AcgFAhU6G0sFAbMNAAc6F1YRLwAzAAG0DtkB9wNi/wGmA8MDywK3ATsarAF++AGkArABvgI5ogGJAgDtAnAAAGwrlAE/QR8KH1sAkwsAHzyxCAA="],"果":[1000,"CAwKDgcNDQQEvQHiBPUXAM0BfgAASBt0LYQBNTkXBg86DysApxsAsQs6vQIAAR+iAtcBsgfZAscEcSMgyAJSyATaAdwD+AGJBYABhAFfgAOvAcgDkwHoA2/pASEHFUYFggE5Gy2qAkK6BMgB2gOGAqcBmAH3AcwHiQIAAYsNAgdyI2cAJwD7CLgNAUIBAJ0CQdUQAAE36xAAAc0FAAM+FV4PNwArAI0SsAYjAJEBTrUCdw4HUhUzBQGhBQAFShViES8AJwD7ENoD9REAATnzEQABkQL1EQABOfMRAA=="],"染":[1000,"CicLCwQPIgsKDQuBBNYHKAAkCCUYIA4sHFw6uAFuvALEAf0BmAE9DzYpmgFzsgGDAaoBeXZZExEmHzY9ARkAGSwzLD8HLQArZjNfACoAPiQLHBxoHmg/EEoQZwIBLAAAUABgACmgBbwBA/ABK3w5GDsmL2IPPxAuNu4BbHsg0wHfAbgBA+gBJ3A5FDkyK2YLPxAmMtIBZmselQkEtQwAATuPDACNBdQCvQMRBhlGGz8DApEBZpUCjgLxAf4DwQGTA0EjHOACTKgD0AHcAf4BOJwC1QV/IwCNAUqhAnsOBz4PNwMBgwMADSALMQClAQA4AFQAEQAUAhgGCQ4UFDiCAR1KMQAN5QE8CyAZAQ8AKcYBJZMCAN8BAG4AchgiMgEq4xTXAvUXAM0BfAAATB14K3wzNRkOH1sAoxsAuQs8xQIAAR+eAtMBugfBAs8EZyMgzAJMzATKAdQD7AHtBHywAXm0BM8BmAWZAcUCJQMVVgWCAT8bMbYCPMYEugHaA/gBnwGYAe8BigKhAxUCEz4dTwMByQYAB0ITYg8vADMA"],"柱":[1000,"CQsLCwwECgoLDO0M4gn9DADBAXoAAEgbcC14MTEZCh9fAI8QAGWPBKELAL0BcgAARBlsK3QxNRUOHVcAqw4A4wLxBOkOAMUBegAATBt0LXg1NRUOHVcAjxIAkQXcDfwBGbwCT6gBWyRRMjtyEVMWJji2AXbiAWxnJqkDmQORAgABkwqPAgC3EuoJpQgApQFyAABoLYwBPzEdDh9TAOcKANUEOp0CAAEfavsBugPFA8cCtQE7GqQBfvwBpgK8AbwCYe4EkQMVAhU6G08FAaMNAAk6FVYPMwA3AIEC6AjQASvwAWN0WwRNQjFuBT8cDjR6eJIBcksq"],"标":[1000,"CRYNDQwLDAsKCpkVKgAxOlGmATGzAQkCHCYyIxAmEp4BFoMBCAEgAAB4A6gBB5wBAx0ANAAgEgEUAcYHiQIA6wO3Ag4NOg9LAkJh3gHrAaoC4wHDAVkrFpQBaOgBgAKkAYYCJWy9CRWMAmnYAskBrAGtASiFATJRdg9LIBZQerABugG0AcYBpgFfQokEjgMAAEQbbCt4MTEXBg82DysAxxEAHzzFDgATxgQAAEAbZCdwMTEVCh9XAIsOAB86mQsAxxCHBMQBK+gBZWRdCEtGLWoDPxoONG52igFyQyrFAcIFAhU6HU8FAaUNAAk6FVYPLwA3AAGkDuEB7QNihQKKA80DvwK7ATsaoAGAAegBrgKgAcYCMaIBlQIA2QJ0AABsLZwBQT0fDh9XAK8KAB88xQcA"],"栏":[1000,"CQsLDAwLDAsKCukbngEAAEQbcCt4MzEXDh9XALMTAB86oRAAY7gFAABEG2wpdDM1FQ4fWwDDDQAfPL0KAM0DzgcODUYVPwJ+fbICiwKPAV8/EjxIkAHCAZAB1AE5YrcKFcwBN/wBeXBxDFk+N3IJOx4KQHaWAaoBjAFXMq0NiwMAAEQbbCt0LzUZDh9XANMQAB88yQ0A6xGPAdQBK4QCYXhbFElCMW4FPxYaNIYBeKIBclMo3QHIBQIVOhtPBQGzDQAHOhdaESsANwABtA7dAfcDXv0BlgPDA78CtwE7GqQBfuwBpAKoAb4CNaABiQIA2QJwAABsK5gBPzkfDh9XAM8KAB887QcA"],"校":[1000,"Cg4QDAsMCwwLCgrdEK4GXKUBxAKNAsgD0QG8BJUB0QIvCxVOA3o1HyuqA1L+BIICqgPwAm/yAfkKDgoRThdHAiZRerUB9gHBAaIDxQGKBbsB1wNVKyaQBHagBfwB9AKCAqQB/AEZdjO4ApACOdACgQGwAX0saTZDdg9PHh5KwgGqAYICngF/NrcDMQ4NRhNDApoBmwGiA/sB7wFRLxi0AWLcArACbawB7QHmA8wBIeQBWWRbAk9GMXoDPxoGNlp0hgFmRyi1CesBAABIG2gndDEtFw4fUwD3EAAfPPkNAK8S9QHAATXgAXFkZwRPRjNqAzsaDjpmiAGSAYABQy75AdoEAhU6G0sFAbMNAAc+F1oRKwA3AAG0Dt0B9wNm+wGuA8EDzwKzATcaqAF8/AGiArQBvAI1ngGVAgDVAnQAAGgrlAE/QR8OH1cA2woAHzz1BwA="],"梅":[1000,"DR8WDAsKDQoLBAsLCgr1GPAInQFSqQJ7Khl3AwaDAiaJAzaXAlqpATsjRi3eASVzAAAaEi4nEiYOsgEaYwYFJEgBtAEHpAEFJQA0AEAIHQ5EIlCQAjDeAw3OAocIAGsAJQwKSSLBAS7XATrXATLHARtPKQCDAUObAmooDoABGjEKT0kYRDjGATjkATTuASTYAQlUuQPzBLQBI9ABT2RNBD8yJWIHLxgWLGpgggFeQyBtxgPMASfYAVlEUSI5Zg0/FhIoblyCAVZDHq0JpQUAAGQriAE9NR0KH1MAjw8AATy1DACHB/IKCg86C0cEUmv2AesBwgLVAb8BTTMWiAFS9AHqAbwBhAI1dpkM6wYAAGQtiAE/NR0KH1cA+xEAHzrFDwAhwgYAAEQbaCl4MzEVCh9fAMMNAAE6qQoAKYkCATmzCgABOv8HgQHQASvkAWNAXSo/cg9DGhIsZmaGAWA7ItkBoAUCFTobSwUBsw0ABz4XVhEvADMAAbQO4QH3A2L9AZIDwwPDArcBOxqkAX7wAaQCqAG+AjWgAYkCAMUCbAAAaCmUAT85HQofWwCvCgAfPNkHAA=="],"正":[1000,"BQsECwsHxQLWC+EVANUBggEAAEwdeC+AATU5Fw4fVwCjGQCBDDqRAgAB7QuPAgC/DRqNGADRAYABAABMHXgviAE1ORcOH18AzxsApQ7aBo0HAMkBfgAASB10LYQBNTkVDh9fANsKANsJkgKlAxUGEz4dSwUBvwePAgA="],"此":[1000,"BiILBwcLDMkS/gyZAxUCEz4dSwUB2wsAI0AdbQC9AgB4AKABAiUCIAIgDBEOEBQoaDCOARlGNQAN2wJIDTAbARMAHXYlrgIRmwIA5wIAlgEAqgEcQkYBONkIuAm1ApMBGgtCATsOggJbzgSPAfsBJxcg4AFCkATQAasVbo0DFQITQhtLBQHpCPcBKdEFgg2VAxcCEz4dSwUBtwuDAiOBAZIHrQMAvQGEAQAASB1wL3Q3LRkKH1sA1wYAwwmPB4gBCrADLKwEQPwESskCJhUfxgI7ggelAd8EYRolPwk="],"步":[1000,"BwsLBwcMDw3xEbYGAhVCG0sDAfMDAAVCGWIRMwArAAHwBJ0J5AQAAEwdcCuAATE1GQ4fXwCXCgABPNkGAJcMpAECEzoZQwMBlQT/AQAB3ATZCowBAhNCG0sHAbEFhwIAAf4FzQzXBAAASBtwLXwxMRcCDzYPJwDTGwAfOrEYAMUBpQIWD0YFTwamAuEBkgWfAuoFrwHWBlnrAxsPKMgDKrQGdMgFwAHwBLICgQLmAcsMOxINPg1DBmpHwgKfAY4DkwHfATcjHrABQtgCtAGQAr4BVVI="],"武":[1000,"CAsLHgwHBw0LtQGMCZUYAMUBegAARBt0K3gzORcOHVsArxsA4QL0AqUIALEBcAAAQBtoJ3QxLRUOH1cAkwsArQ34Aa0DFwIRPh9LBQLjAUi/A7gBlQPcAsECiQJlNBcsBBkaKChkgAEhOjkDS68CXDkcOxcPJhd2A44BGpIBMD8cpgJ6hgPqAtoBvgNaggSdBMwB3AEJlAI7kAFHKEUqM2oPRxQiLKIBWsIBUlsa8wuLBIEDEwITOhdDAwH/BvsBD8MFhAb5AhMCEzoXQwUB4wXzAQ+fAwCUAQrgAyjUBDq0BUTtAiINH9oCN+IHkQGfBVkKES4XHwOZCKYG9QMAqQF0AAA8G2gpcDMpEw4fVwDvBgA="],"死":[1000,"ByEKDAQMEAv9E9ALABUAIwENAf8JAB9EHX0A8QIAgAEAwAEEKQIgAiAKEQoYFkScASVYNQANkQJECzQbARUAHXYnxgIRtwIAlwMAmgEArgEeRkQBOAHuCr8HAlK5AboC7QK+A8cCmwJ9LxbYAYYB3ALKAuwB4AI1qAGpFeMDFg8+A0cKggKBAdYE3wGLAkErHJQBPNgCpgHYAsABmQFk8wsdATnLBwAhOvcB/QHgASOQAluEAVsUTzYzbgs/GhY4kgF2vgFsXya1CJACpQFUpQKFARYPQgdDA0a7AfIB2QKSA60C3gT1AbsDVyMe+AOAAfAE8gLgAswDSYQCuQ2mBAAASB18LXwzORkOH1cA2xsAIzyhGAA="],"殃":[1000,"CQoPEQ4KChEEDI0LsgXZEACJAWQAAFgpeDctHQ4fUwDXEgC1AqAFAUClAj/lCACJAVrVAn0SDVIRSwMBsQT3AQABwAS/CQABvwT3AQDhBeAHiQMVBhM2G0sFAYMEALsBeuUCwgLDAuYEhQLzA10jIrADZJgEiAKUArICaNYCAbYB5QH7AjR5+AH/AegD6wGJA1sHFV4Hei0TN4ICTuYCzAHiAeABeuIBH2C7E84GvQkAtQFyAAB4LZwBQUUbDh9XAL8MAIUEOpECAAEfVosCggPVA78CwQEzGpgBhAHgAbICnAHOAuEEzQEnAJ0BUpkCfxINPglDAy6tAaoB1wKmAsECygOZAtMCbTManAJ0jAOmAoACzAKUAeYCvwS0AbEGAAE3ywYApwHXAdQBFZACR4gBURxJMjFqC0MWGjCOAWa6AVxbIA=="],"段":[1000,"CyAQBA4OBA0LCwsJhReMDJEBSqUCeyoTawUB9wIADxgLLQB9ACgARAARACQAFQIMACgEDQIlAA0BPAkwEwEVACWuASf3AQCvAQBqAGYYHjIBKAHqA4MHFAEuqQJBLwABvQEAOyKPAX6RAYICgwHXATMrGrwBTLwBqAE8sgEBVgG+AZEIAAE5jwcAATpL9wVYoQHEAocCxAPJAbgEkQHNAisHE04DfjcfLaoDUPIE+gGiA+QCa/ABsQgUsQFSpQKFARYNSgdHAa4BzQGyBNUCwgb7AcMESSMg/AWEAcgH1gPRAbwCeQABO9MLACM8JfQFEg06AzsIigEXzgI13gIvkwEPNyKEAR6oAlCkAlh5LN8K4QqYAQyMBDiYBU7pAioNHfoBM8oFiwHfA1caIz8N6QjiBQAAQBdkKXQxKRMOH1cA4wcAATzhBAClAeYDAABAGWApbCsxFw4fVwDXBwABPN0EAKcCwAIWF4MBCQH3CwIHYiFvACMAAaAN"],"母":[1000,"BxYhCwsEDAzhCfYLawAlCg5jPocCSqECUqcCUosCJ20pAIMBQ6cCbCgOgAEcNQhXRyRaVIYCXLYCTLgCPKQCEWy9D0mlAV7BAosBGgtOD0cDDrECMv0DUv8CdvkBTy9eO/4BLaMBAAAeGjIrEDYU9gEihwEKCSRkBfgBC9gBCTUARABEDikSSCRs9gFIhgM0/gMRrALZA/MIAABEG2grcC8tGQ4fVwD3FgABPOUTALUC7gUAAEQdbC10MTUXDh9bAKccACM6pRkAswL4BAE53w8AATr1A/MF/AErsAJrmAFtIFs6P3ILSxoaRKIBjgHeAYQBbyyRAf4E7AErnAJtjAFtGFtCO3YNRxwOQJIBkAHGAYYBZy4="],"比":[1000,"BggKDgsMIqEI3AwGF04dTwUBQ/8BAAF2ASIf1Qx4EKQDSKAEXKUCNBUdigEhlgNr6gN5hwI/iQH2DD0TAeUL7wE1XTgkJwpDMisbC8sBigFgIDgkAR4BsAvxB9EDAABIH3AveDMxGQofWwDXCAABPJkFAIkSkgEaDUYANw6uAmuWBbcBlwI1Gx6gATaAA5QBkAOyAbEBWscG7AICEz4dSwUBowsAJVAjhQEAiQMAkAEAxAEELQIgBCgMEQ4QEixiOIgBFUY1AA3NAkgNNBkBFQAfggEl1gIPwwIAqwMApgEAtgEgSkYBPAGWDA=="],"气":[1000,"BQsLDAQemRr4CwAASBlwK3wzORkOH1cAwxQAPTzBEABTiQEAAEQbcCt4LzEZDh9XAOMRAB881Q4A8wrKAwoNShVDAsoBhQK+BLMD0wKPATMSrAFu1AKqAqgC1gJltAH9DaMGATmnEQAjOvkPAKEBVLkCgQESCU4POwMCeyT9AXzZAfABmwHBAR00ByQIERIcJDRcGTY5ARvnAUgfJCsTFSIj1gEAiwEYhgIqugK8AZYBigIyxAIDtgE="],"水":[1000,"BRkEDw8N0RC8DAGRDAA1NlO6ATPHAQsGIi40LxAuErIBGJsBCgEgAACQAQXQAQWwAQUlADwALBYBGAHSDJkDFQYTOhvXD+sDyQkAATujCQCZCDwnAKUBUqUCgwEWC0IJQwNavQHSAvUClgTFApMDdSsYyAKCAdAD1gKsAogDlQeSBGCDAuwClQPYA7ECoATfAaECTQ8TUgOCATsjL5YCZt4D/gGOA8gCpgKwA1eYAoEKfe0CbxINPgk/CHY71gKTAYYDjwHHATsrGqABSNACugGkArYB"],"求":[1000,"BwsMDAsNDxmpAuIBkAEehASOAYwFuAHZAmQhGeYBXZ4FhwLDA6MBAic3E+UOgAzcARGQAkWQAUskSzI1ahFDFCIymgFowgFaWx6bDYME8AEvrAJtmAFtHFk+PXoLRxoeQp4BjgHSAYQBZzCxFcACAABIG2wrfDE1GQofXwC/GgAjPKkXAKEChwISDT4NRwhiM5YCgQG+AoUBowE1LxiEAUaEAqgB6AGqAUlCkwgiZM0B2AK3AsQD5QH8A6EBiQI3CxNSBX4/Hy+CAk6+A8IB9gKAApoC1gJX4AFNtQgANTpRugE1xwEJBiAmMjMOLhS2ARyTAQgBIAAAkAEDyAEHsAEFJQBAACwWARgBygyVAxUCEzobSwU="],"没":[1000,"CSEEEA8OBCsMDIUWqAyVAUylAn0mFW8FAfsCAA8cDTkAsQEAOABgAhUAJAAVAhAAKAQRAiUAFQE4CTQVARUAGU4jzgEPxwEA2wEAcgBuFio0ASwB7gOJAQABO48IAAE8jwEUATCxAkMvAAGvAQBDKp8BmgGlAa4ClQGHAj0nGvABWOwBwgFMygEBXgGyAQmPBmytAYgDjQKUBMEBpAV/kQMlBxVeB345HzP+AjTiBJwB3gPgAdICqgJfwAHRCha1AVahAokBEgtOCUcBwgHVAe4E1wKGB/UB7wRFIyDABoABrAjQA+UBxgJ9AAE5rw4AIzq3B/8CJAAoDB0gEBIkJEA+bHi0AcoBlAK4As0B4AFNCTpTogHTAaIB3wGSAcsBapcBEx0aMSpdBSMAIyRFME8cYQc9AkFySWcANgBCNgcuHGYEqAEqbC8OJg5aDD8CASwAAEQAWADbAZoG3AELkAI9jAFLIEk2MW4PSxQaLpYBXroBVlccsQLSA+wBDawCQZgBTyxNLjdyEU8UIjKyAWbOAVxjHg=="],"泄":[1000,"CggLCwsLBAsqDAzNDpgMBhM+G0sFAU37AQABeAEiwQFHPREB6QsdAF9FpwJgIA5sJikGQz8B6AuND24CETobRwMB5wkABzoVVg8vADMAAd4K8wIJBhE6G0MDAY8KAAk6FVYRLwAzAAGKC80J2QsAAEgbbCt0MTUXDh9bALsQAAE8lQ0AswGmAwE50wUAATqhCdYFAABAGWQtcC8tGQ4fVwDPFAAfPOkRALcXkwUgACQMGSAUFCQqPFiEAbIB3AG0ArUB9AFJBypLZr0BaskBZrUBQokBDxsWLxpbASUAIyhFLFEgXwc/Aj92SWcAMgBCNAMwHGQEpgEmcCsOJg5WDDsCASwAAEAAVADHAZgGzAEJgAI3gAFDGEM6MW4LRxQaKoIBVKYBTE8arQLeA9wBD5ACPYgBSyBHOjFyDUcUHi6SAV6yAVJXHA=="],"法":[1000,"CRgJBw0LCysMDIEV8gQOEXYRWxRxDlY/hgKfAboCoQHSApUBmwE7BxahAQAOQ2JNMwmTAbgBAABYDBkIfDSUApwBiAK2AdABrAFBQssHkQXAAQKYBRjIBia9AxYFI9YCI5oIZfcEMYUKug0GEz4dSwUB3waDAgABrAfJBKkJnAJZ6AKvAcABnQE0eTJLeg1PHh5GlgGcAb4BoAHSAZQBXzy1BbIDAABEG3ArfDMxFwofWwCnFAAfOpERAA/UBAAASBlsK3gxMRcOH1cAyxAAHzq5DQCrFc8GJAAkDB0gFBIkIjQ+YHKwAcIBgAKqAr0B1gFJBzZPigHLAZYB1wGGAcEBYo8BDyEaLSZdBSUAIyBDME8gYQc9AkFySWsAMgBCNAMwGGYEpgEqbi8OJg5aDD8CASwAAEQAWACvAZwG1AEJjAI3hAFJIEU2M3ILQxQeKpIBXK4BTlMa1QLOA+ABEZwCPZABTyBJMjVyDUcUIi6aAWTCAVZbHg=="],"注":[1000,"CAsLCwwEDAwrsQraCaEPAL0BeAAARBtsLXgzMRMKH18ApxIAF4kEvQ4AtQF2AABIG2gpeDEtFwofWwC7EQCLAvUEsREAwQF6AABEHXAreDExGQYdXwDDFACVBt4N8AEdsAJZmAFjIFk+O3YPTxgePJ4BggHSAXRnKMkDqwOJAgABhwqHAgC7Dp4N3AENmAJBkAFNHEs2M3IRRxYeLpYBZLoBWFse9wGfA9gBCYwCO4gBRyBFMjVqDUcUIiySAVyyAU5bHIkCiwYkACQMHR4UEiAgNDxgbJwBuAHwAZoCrQHOAVEJMk2GAb8BigHNAXq1AV6JAQ8dGi0eXQEjACEkRSxNHGEHPQI/cklfADoAQjQDMBxmBKIBKm4vDiIOVgo/AgEuAABEAFQA"],"泰":[1000,"CgwOCwwKCwwLGQyFFeQGaFeIA48B1ANl1QEbAxdaC4IBLRMnsgJCmgT0AZ8BlAHbApwGFi2DAQBSuQGiAuUCvgPBAooFjQK/A18rGIwDbMQEpgKQA9gC9AHwAkG+Ae0LfQAARBtsKXwxMRcKH1sA3xgAHzzRFQDNArMDAABIG3AtfDE1GQYPNg8rAMMbAB88pRgA2wGIAwAAcCucAUFFGw4fVwCPFQAfPJESAHWVBQ4LUg03CoIBN6ICZXsjMxpcMugBoAFpVO8E4wGMAzeABHmcAm1kXRo9bhFLFFIyxgKMAbYDmAH7AUTLC5kCgAEYwANesAR+qQJEGRu+AUGuBLkB/wJxAiE3EaELngYGEz4XRwMBnQUAMypJogErrwEJAhwiKicOJhCWARZ7BgEiAAB0A6gBB5ABAx0ANAAkFAESAeIFswarAcwBFfwBQXxHEEM6K2oJQxYaKoIBWp4BUk8c"],"泽":[1000,"CQsLCw4MBCoMDK0V5gYGEz4bRwMBoQcABT4VWg8zADMAAZgIiQm1AwAARBtwK3gxMRkOH1cAmxQAHzyJEQCbAbADAABEG2QpeC8tGQofVwDfDgAfPN0LAOMJgAeAAY0BpAPZAbAElwGsBWOFAxkDFVYFbjkXLfYDNpYGugGuBKYCpwHWAc0LGrUBTp0CgwEmE4MBAK4CkQLKCO8CtwZVHyDgBWqQCIgD7QGQAjkAATvzDQAjPLcHhwkgACAMISAQFBwiNERceJgB0gHsAcACsQHqAU0JMlV+2wGGAeMBdtEBVpkBDx8aMR5hASUELzhfOHcHUwI/cklrADIAQjQLLiRmAKQBKnArDiYOVgw/AgEsAABEAFQA9wGsBtQBB4ACN4QBRxxFNjFuC0sSGiqGAVqqAUxXGskC0gPgAQ+YAj+UAUscSTYzbg1LFCIsmgFkugFWWxw="],"浅":[1000,"CA0MDAweKwwMgR3kBBYPRgVLBroCvwHqBZEC2ga7AeMDPxciuANUpAbYAbQFrgKhAtIBYegBAABQFXwlhAElORMCETITIwPbE7MBKzi9EJoBCZQEAABQF3gliAEnORMCETITJwGvEYcBLziRDm6vBI4D4AERnAJBkAFLIEcuMWoNSxImLKIBYr4BWFseIy4CEz4dSwUC/wFM4wPsAZ0DsAO3AtkCUzwPOAQZHCgoaIQBKT41A0OrAmAzKC8TEyIXcgmWARCeASRPGP4CZuYD2AKOAswDZqYEAbIC8wzxCSAAKAwdHhASICI4Pmh0rAHEAYwCrgLBAdoBRQk2UZIBzwGaAdcBigHFAWKPARMdGi8mXwEjACMkQyxRIGEHPQI/bklnADYAPjQDMBxmAKgBKmwvDiYOWgw/AgEsAABIAFgAywGWBtABD4QCPYQBSRhDMjFuC0cWFiqOAVyqAVBXGr0C2gPkARWgAkmUAVMkSzY3cg9LFB42ogFqwgFiXyA="],"济":[1000,"CQsIEAsOCyoMDJURog20ARvQAUlQTQJBQituAzsYDkKaAZIBXyzdCJsC6gG1Aq4I7QKvBlcTHMwFbpQH6gKtAYgC3wXLBQITOhlDAwHFAQJPSqcBwgGfAeoCiQGnAjMnHLACSrQCvAFs0gEBZgGIAp0LFQITQhtLAwHlBQAFOhVeDzcAKwAB3gbPB6wFcIUB8ALHAfwDhQH4BFH5AhMDE04HcjsXL+YDMNIFogHiA44CjwHQAZ0NkgEAAEQbaCt0MzUVDh9bAOMSAB883Q8AxxbfByQAJAodIBQUKChIVIwBpAH0AaACwQHkAU0HLkd2swF6uwFuqwFOfw8bGi0eVwEjACEkRSxRIGEHOwJBdkljADYAQjQDMBxmBKYBJm4vDiYOVgw/AgEsAABEAFQArwGcBtQBCYwCN4QBSSBFNjNyC0MUHiqSAVyuAU5TGtUCzgPgARGcAj2QAU8gSTI1cg1HFCIumgFkwgFWWx4="],"消":[1000,"CisMDBsMBwQEDQz1A5oDJAAoCh0gFBIkIDQ6aG6kAbgBhAKeAr0BzAFFCTZJigHDAZYBzQGGAbcBWosBEx0aLSZbASMEIxxDMFEcXwc9AkFuSWsANgBCNAcwHGYEpgEqbisOJg5eCj8CAS4AAEgAWACLApwG2AEJjAI5jAFJHEUyNW4NSxQeLI4BXLoBUFMc5QLIA+ABD6QCQ5QBTyBJMjVyD0sWIi6iAWbCAVhfHs0VtwSNAVDRAn0SCV4XOwMBsQcAMTJPogEvrwEHBhweNCcQJg6WARhzCAEgAABoA6ABA4wBAyEAMAAkEgEWAfYHpQO4AxIPPgtDBlpHogLDAZ8BUTMYUEKQAaIBeJ4BITqPBD4CEzYZQwMBxQSDAgABjAXZB/kJATuzDQABPL0NxAIBObMNAAE6ab8GAAc+FVoRNwArAAG8CQFCAQCVAkHNDAABO98MAKMCsgTkAS+QAmuIAWccVTY5bgk/GhY8mgGKAcYBggFbLA=="],"涉":[1000,"CisMDAsNDQoHBwuFA5YDKAAgDB0gFBIgIDA8YHCcAb4B7AGkAq0B0gFNCTJNfscBigHPAXq9AVKNAQ8dGi8mXQUjBCMgRSxRIF8HPQI/cktnADYAPjQHMBxmBKYBKm4rDiYOWgw/AgEsAABEAFQAqwGcBtABCYgCOYQBRxxDNjFuDUsSGiyGAViuAVBXGskC0gPgAQ+YAkGQAUskRzo1cg1HFCIumgFiugFYWxzREpcGBhM+HU8DAdEDAAc+GWIRLwArAAHQBKUKzQEODUINSwS2AcEBkgXDAr4H3wH7BC0TIMQEQvgG9AHoBNQClQHQAfMJJw4NPgtHBE5D7gGZAa4CiQGvATUrGowBQvABrgG4AbQBNUzRDKQFAAB0LZwBQT0bCh9bAJsHAAE6iQQAvwiCAQIRPhtHAwHlA/sBAAGuBI0JpAECE0IbSwUBmQX7AQAB5AX1CNEEAABEG2wrcDM1Fw4fWwCzFAAfPLERAA=="],"涣":[1000,"DA4rDAwMDwQMCQkECvUTtAgA0QE6zQKuAYsC3gLLAboEmQGrAzsXIPQCSPADqAGwAswBmAH6ASi4AgPAAesOmQUgACAKISAUEhwgLDpcapABtAHkAZQCoQHIAU0JKkl6uwF+xwFytQFWgwEPHxYtHlsFIwQhIEUoUSBhBz0CP25JZwAyAEI0CzAkZACoASpuKw4mDlYKPwIBLgAARABYALcBmAbUAQuEAjeEAUccRzYvcgtHEhosigFYqgFQUxq5AtgD4AEPlAI9kAFNGEkyM24NSxQaLpYBYr4BVFcc4Q4fDg1KEUMEvgHHAY4EwwKfAmc3FJwBUrQC4gGUAowCZYwBkQbnAa0BWLkCiwESC04FNwFKL8YBdd4BcW8lRwBQMpwBkAGAAZIBKTKJBOECATvLDQABPKkH5wR0gwGQA8sBpASBAckCHQEVrgETJ2HCAjDiA6YBxgL0AWekAcUF9gSZAVC5AnkSC1oVOwUBrQT7AQABgAXnC/8EAABuAFsAJwABlgUxIPUBNS8AyQniAgE5nwgAOTq1DcEGAABgL4ABRTEfCh9XAPcVAB881RMA"],"深":[1000,"DAwMKgwMDAoLDAQLD+USggoODUoROwi+AXm+A9sB2wFLLxpwPIACqAH4AcQBaWLJBRmEAjnEAnusAXMwXy49bg1LFCpGzgGeAfoBmAFrNqcSqwcoACAKHSAUFCgoRE6EAaIB6AGaArkB3gFJByZFcq8BcrkBaqUBSnsLGxorHlcFIwAhJEUsUSBhBzsCQXZJYwA2AEI2By4cZgimASZuKw4mDloMPwIBLAAARABUAKcBnAbUAQuAAjuEAUcYQzovbgtLEhosfliqAVBTGskC0gPcARGQAkOIAU0cSToxcgtDFh4ulgFgrgFaVxz1EPUGhAGHAaAD8QHwA70B8QE1CxWuAQs/Y94BTJ4D3gHSApgCb6IBNw/WAe0B6gWHA+sDjQEvIJQCYswD+AHkApoCeZABpQIA/QHCAgYTOhtLAwHrCAAHOhVeETMALwAB5gnjBagEMG8AmwFSXXIpcgFOIAY4NSRkHoABjAEJcMkPZwE7ow8AATzRDpUFAABIGWgtdDE1Fw4fVwCXEwAfOo0QAHGOBq0BVLEClQESB0oFNwEqG35Pek8vGzMOECIsbCxsDSI="],"淳":[1000,"DAsNDAwqDhkECwsNBI0Rmg20ARXUAT9URQA/QiVuBT8WEjimAYQBVyafAssGAAVCEV4PMwAnAAGyAwE+AQCVAj2hCgABO7MKAIMNKNgBDZQCPYwBSxxJLjNyD0sUHi6SAWK6AVRbHOEC1APgARGYAkGUAU0kSTY1cg9HFB4sogFmwgFcWxwjzQkkACQKIRwYFiQoVE6UAaIBiAKSAtEB2AFNCTJDggGtAYoBswF+pQFWeRMZGisiVQEjAB8oRyhRHGEHOwI/cklnAC4AQjQHMBxqBKQBKmwrDiYQWgo/AgEsAABEAFwAqRS0Aq0BUq0ChwESCVIHOwGiASO6A1HHARdLAHAc7AFO1AFQQR7PAssBBhM+F0MDAaUDADUyT7IBMbsBCQYgIjIvEC4QogEYiwEKAR4AAIQBA8ABBaQBAx0ANAAoEgEWAeIDtQa2AQE7vw0AIzyxEOcBAABIG2gpeDExGQ4fVwDDFAAfPLkRAMUBmAkAAEQZbC1wMTUVDh9XAPsSAB869Q8A8wHDAY0BTLkCdQ4JVhMzAwGZAgAFShNiDSsAJwABjgNxjQIBO6MLAAE8"],"清":[1000,"CwoLCgcEBAwMKhsN4Qq0C7UOAK0BbAAAcCmUAT1BHQ4fVwCbEQCbAY0DgRAAtQFuAABAF2gpdC8tFQofWwDzEgC5AaYChQ0AsQFsAABsK5QBPT0bCh9XAO8PAMkG4AOVAxUCE0YdRwUB5QT/AQC/BJ8D8QsAATvvCwAJvwHlCwABOeMLAKcKgAvYAQ+UAj+MAUscSzYzbg9HEh4wlgFitgFYVxz3AbED1AENjAI5hAFJHEUyMWoLSxQeKo4BXK4BTlMalQKFBiQAJAwdHhQULCpIVpQBrAH0AagCyQHqAU0JLkl+twF+wQFyrwFagQEPHRYtIlkFJQQdJEUsURxhAzsCP3ZJYwA2AEI0Ay4cZgCmASZqLw4iDlYOQwIBKgAASABUAMUVgAMnAIUBUtECfQ4JXhc7BQGlBQAxNku2AS2/AQsGICYuLxAuEK4BGJMBCAEgAACMAQPAAQWwAQUlADwAKBQBGP8L6AUBPgEAkQI9gQsAATeXCwAByQYAAzYZXg83ACcA"],"渐":[1000,"DSkMDAsHCgoKFw8HCwvxAqADJAAkChkgEBQgJkRQeJwB0AGSAq0B1AFJByZDXqkBarEBXqEBQnkLGRYrGlcBIwApOGM0eQdRAj1ySWMALgBCNAcwIGYEpAEmbisOJg5SDD8CASwAAEAAVADPAYwG0AEL/AE7hAFHHEM6L24LRxIWLIIBWKoBUFMaiQLqA9gBEZACPYgBTRxFNjNqDUcUHi6SAWK6AVJXHIkFjwqAAQzEAzS0BEapAiYVG8oBL84EgQGPA00SJz8JmQazAgAHbh9bACMAAZ4H8QEAjQGCAwYTOhtHAwHZAgAAYgA/ADsAAaQD0QOdAgAAYCeEATc5GQ4fUwC/CAAfPI0GAJEBhgUAAGgnkAE5OR0KH1sA/wkAHzqxBwADlgIKD1IXWwgxIB5NeuEBkgH7AZ4B7QE3VyUAf0OPAnIsDogBGjkGa0MwPni0AYABzgF00gFkvAEdRsEJ1QEOD0MDAZsEAH8elwJ2mQL6AYkC0wFtPxTIAZoBvAHYAjjuAgG2AQHoBIEH5QwAB24dWwAjAAGOCfEBAJEBdgAARBtkKXAxMRcOH1sAwwgAATq1BQCZA4gENh2LARqiAR/6A0P7AQ0XIJwBGLgCTJACUFki"],"滞":[1000,"DgsLKAwMDA4ECwsKCQQb7RT0DAIVPhtHAwGLBAAHOg9WDy8AMwAB/AT9Aq0GAhM2GUcFAZUHAAU6FVYNLwAvAAGICMsO0QMkACQKHSAQFCAoRFSAAaIB4AGcAq0B4gFNCSpDYrEBbrkBYqkBSn0PGxItGlcBIwQrOGEweQdTAj1ySWMANgBCNAMuHGYEqAEibC8QIg5aCjsCASwAAIgBAOcBlgbUAQ/8ATuAAUkURTovbgtHFBYsggFcpgFQTxyZAt4D2AERjAJFiAFPGEc6M3ILSxgWLo4BZK4BWFccmQjPBDBpDo8BUlVyJ3YBTiIGNjUiaByQAYIBEWT5D12lAVKlAo0BEglGBzcDMh+eAVs3GzsMDBoYVBhWBRqBAQABO5sRAAE8nRCgBQYROhtLAwH5AwAHNhNaCy8AMwAB6gTjCBMCEz4bQwMBjQQABToTWgsvAC8AAfwE+Q+lAQAAcCuMAUE9HQ4fVwD3FAAfPKUSALsPhQWlAkEvAAHDBAAFbiNfACMAAe4EtQ4AATm/DQABOpkMAIUBUM0CexILYhM3BQHpAgAvMkeWASmfAQkCGiIuHxAiEIIBGGsGASAAAGADiAEDgAEDGQAwACAQARQBqgM="],"满":[1000,"DSkLDA0aCwsKCwoLCwr5ApoDJAAgCiEeFBYgKEhWiAGoAewBpgK1AegBUQcuSW61AXbBAWatAVJ/Cx0WLR5XASMILThhMHkHUQI/cklnADIAQjQHMBxkBKgBJm4rDiIOWgo7AgEuAABAAFQApwGYBtABDfgBN3xHFEU2L24LRxYqQOYBggF3KL0C2APUARGIAj+IAUsYSTYxcg1LFhouigFgqgFWVxzlCN0NAAc6FVYPNwAnAAHMBwFAAQCJAj+RDwABO6MPAPENPIEBTsUCeSYXewsBuwUAMTJLmgEtqwEJBh4eMCcQIg6KARZvCAEgAABoA5gBBYABAx0ANAAkEgEWAf4FgwP2ARa7AXrTAv4BtwLrAZEBMx6sAZABvAG6AlDUAhG+Ae0BAKsBuwO0AVO0AZsBLH0yT2ITOx4IREqaAXaWAT80swOoAxavAX69AvIBpQLXAYkBNx70AdABpAHIAxmIAu0BALMBuwOgATucAXUkXy4/Xg0zHAQyPnRebDcm1QvUBAAAcC+YAUE9HQofWwCrFAAfOsERAL8BogQGFT4bTwMBkQMABTYTWg0zACsAAYYEmwQVAhVCG0sDAaMDAAU6FVoLLwAvAAGYBNkMfwAAbC+YAUE9HQ4fVwCDEwAfOpkQAA=="],"火":[1000,"BBAOEg/tB4wKWKUBLvMBpgGfAVsrNhuCARtqBCMWJhowPjkYeCjIAZ4BcNABE3ylFWsWDz4JRwiCAUn6ArUBtgOxAeMBRy8YkAFApAKcAYgCpgHoAZ4BTUK3CawCBscBEukCVscC3gGhApID/wH+BNkB2wNbKyT8A3b0BJgC0ALIAoQB/AIQsgMB+AGpAxUCEz4fSwscvwK0AfkDgAODA5wFnQKFBGcHFWYDkgExGzfaA3DWBMICygKqA4oBnAQTzAI="],"灾":[1000,"CAwSEA8LDxAEyRrkBg4NWg07Cs4Ba84D1wHTAUszGmg8gAKqAYgCwAF1XI8HkAEGiQEigQJq7wHqAdkBngPDAYoFqQHXA0crIvwDXoAF2gHkAvwBlAGYAiC6AgWuAaEDFQITOhunCIMBLIMBSssBkgGPAUsnMhl2G3IEHxQiHDBAORhcJLwBhAGQAa4BEV6FCBksnQHUAaUCkAOBAoQF1wHhA1MLF2IDhgEtGze+A2C+BPoB1gKkAqoBxAInqgGnAtYFyAEd5AFPYFUCTVIxegNDGgpKpgGkAWcyjQ3HArEBWMECmQESB0oFNwMyJZIBX6IBWUchOwwoLkh6RHgRKssVaEhvFqsBcnFLHS4Teg1iDhcaHh5APkESUBiEAV5IfgdC+RZlATvfFgABPA=="],"点":[1000,"CQQLBw8MDAwNDfkGqAStEQABO6sRAJ0I8AaJCQDFAXoAAEgZcC14MzUZDh9XAMcMAIMB8AKpAxMCFUYdTwUB4QSLAgCvCJsFSQA8fVK3AboBc2MZVhm+AQIfIhoiTDY9EnAWyAFehAGGAb0FTpQBQ5wBgQEscSJXWi1yAjsiGEAakAE2jAEjNokGDtQBN/wBe3hxDFtGN3IHQx4OQHqWAaYBjAFPNs0GFJgCNdwCe7wBeTBnLkV2D08aIkzWAaQBkgKaAYMBMtcQygUBRAEAnQJDlRAAATerEAABpwQAA0IXXg87ACMAkRGMBScAkQFUzQJ9EgtaFTsFAf8DAAVKE2YRKwAnAA=="],"父":[1000,"BA8NDg3VFNgInQNNChFGDU8CjgG7Ac4D4QKGBa8C3gbtAasETR8e9ANaoAaEAtwEwgKsA/ACjwnWBYkDWw4PQgtDAnZjjgPdAe4DywGjAkknGvABWLQD7gHQAv4BDacDkAHZAYAE5QKoBZkCtAbPAcUDPQsTWgOSATcrL74EZrIH1AKiBeADswG0ApUJogSEA038A6kBqAKdAXSBARpVfhlfGjpM9gGkAbICoAHKApIBlwE4"],"爻":[1000,"BA4ODg6lGqIMEg1eB1MIsgKHAf4GgwK+CNMB1wQ/GyKoAzy0BqwB1AXKAcQE3AG5AWqbE4EBuAVB6AeLAZwFhwGIA32sAWMAQW4XVxKiAUKmBKABygWkAdIGmAHTAz7FBPUEoAHBAZQEqwLUBdsB4AaRAeEDJwMXXgWOATkXM/IESO4HhALOBZIDxwGaAoEQAw4PRg1LBJIBrwHSA7kCmgX9AeYGuwGnBC8XIKAFWNwHtgKQBZ4DpQH4AQ=="],"片":[1000,"BRAHDAQN4QbIDJEDEwYTNh1LAwH1BACZAU6pAsYBkwLmAu0BnwJbMxisAoQBtALKAnD2AgHGAbkKiAaRAxUCETYZRwUB6wOLAgDHCRb9EQDFAXwAAEgbbC14MzUXBg8yDysAtxUAF/UCzQ0AATvLDQDpCzwrAJUBUt0CfxINYhVDBQHlBQIFRg9qCysAIwA="],"版":[1000,"Cg0NBAoHDg8QEASZHfALMhNTFrIBD5oDG6IDFfoCCZcBAAcizAES5AM4iARK8QEmzxLJB5EBUL0CexILWhM7BQHBBQAHRhVaES8AIwABxAZVAAE71wUAATydCOoDAABgKYQBOzUdDh9TAMMJAAE8+QYASbYEAhNCG0cDAaEE9wEAAeoErwJNBhM2HU8DAfMGAKcBTpsCvgH5Aa8BbUMWrAGiAWT+AgH2AQHAB+UPuwRAwwH4Ac8C/AKTAvADzwGxAkULEUoAfi0nK5oCVroD5gG+AqQC0gHkAjPUAdEHHKkBUJUCgwESC0YHQwFSsQGOAssCngOnAs4E9QGTA1knHswDggH4BPACgAO+A1nyAYcLwAMBLKUCPy8AAdkEAIEBIpMCigGRApIC+QHvAWU7FuQBjAHUAcgCROQCAbgBAdwE9QurAwE58woAATo="],"物":[1000,"CQsKCiEECwwLCu0Pjg2ZAzkKEUoXPwKWAekB2gPpAq8CcTcW9AGIAYQDmgOdA6EBoQIAWsEB0gLdAu4DqQLDAnMnGogCepgDsAKUAtAC9QSqAakCAFKPAuoC5wPeBJsDzwOdASscgAOmAYgEngOwAtYD1QT8ASsAmQFYtQKBARILUg9DAxL5AUajA2rFAoIB1wFPK14x+gExkwECACAaMi8QMhL2ASCDAQoFJmQF/AEL2AEJMQBEAEgOLRJIHnTQAWDIAkCiA+cL9AHFDAABN/cMAO8HygORAxUGEzodSwUBqw0ABz4VWg8rADcAmwOsDf0CIQYRPhk/AUKvAe4BywKjAXVDEExeeOABUPoBhwLTBoABEtgDStwEZMECNhUb5gE7hgWrAacDZRYlOw2ZAboG8QUArQF2AABwLZABQz0dCh9bAO8IAA=="],"犬":[1000,"BAwLEQ/xEpYMgAIPyAJHtAFVOE8uPXYTTxIqOMoBcPYBYm8i3xC/A6kXAM0BgAEAAEwdeC2EATU5Fw4fWwDjGgCFDP4ErQMVDjGDAQcG1wEq+QJyxwLuAZkClgPzAe4EzwG/A1kvJNgDdugEjgLcArwCpAH0AjS+A6kCtwIwmwHYAa8CkAOhAvwE+wHRA2cHF2oFhgEtGzmyA3S2BKIC0gLGAq4B0gInogE="],"状":[1000,"BwwLEQ8MDAuJF6AMzAERgAJDdE0USz4zcg1DGA4ycmSmAVZXHJcM9wOxDwC5AXYAAEQbcCl0MTEXDh9XALcSAMUHoAWZAxUCFUIfRwMC9QEiqQNy7wL+AbcCvgOLAucCczsgrAJ8gAOUAtQBvgJg9gIYtAOhAoEDHH+gAY8CnAKPArwD+QG9AmcHF2IDei8bOZoCcPoCngLmAboCdrICH4QB1xHYAtABMfgBb2xrCFdKN3IDRxwCQG6IAZoBgAFTLlubB0wYmAJU3AJ0tQE+JRdqOcYCtwHPAW0AExofGwnRBP4KlQMTAhM6HU8FAZcNAAk+F1oTMwAzAA=="],"玄":[1000,"BxsYCgkMDgylGP4GEg2CAQtbHHkKggFJhgO1AeIDwwGOBMUBmgSxAfsBSQcUnQEACkFOSTMLswG0AQAAOAZIChkG1AFC3AO0AewD0gHEA9gB8ALIAXlShwWIARIPcg9fFnUKWjWiAocB0gKNAeoCgwGjATEHFpkBAAo/QksvDbcBsgEAAFgKHQiIASy0AooBqAKgAewBnAFJOocJxwm4AQTEBBLoBR7QBiS9AxAJJcoDI/IKadcGMxH8BZgBApQECpgFFOUCCgkjhgIX1gZH7wMfsQbuCNQBJ/wBX3hdCFE+L3IHQxoONn54ogFwTyi5CJ8JmAJHhAOVAfABjQFsfwhfQjl2BUscIkqiAaQB5gGkAf4BkgF7PPkGygcAAEgdfC98NTkXBg8yDysAzxsAIzqRGAA="],"玉":[1000,"BQsEDAsL2QSmBukRAMUBfAAASBl0L4QBMzUXDh9bAJMVAK0J6AWVAgAB7wuTAgCRBYYFgAIpxAJppAFrIGE6P4IBC08aGkSuAY4B5gGCAW8wxxHZBOUXANEBgAEAAEwdfC+AATU5Fw4dWwCnGwDJAY4MpRQA0QGAAQAATB14LYABNzkVCh9fAN8XAA=="],"现":[1000,"ByASFQQLCgv5F+wEBidrBQGdBAATKA1JAPEBAFQAfAIZAiwAERgMEChQKG4NODkADY0CPAskFwETABleIe4BEd8BAJ8CAH4AfhYqNAEsAYAF5QGmBQITOhlHAwKjARapAlKNAsYB7QHuAs8BvgSvAacDSyskyANeuATkAawCjgJ8uAIU5gIBzgHfBf4BqQI9sQkAhQFQqQJzEglGEz8DAakHAAeCASFXACMAAeYH6wkAAdMHAAlyH1sAKwABsgi/BkEBswn/AScB3AnfBPkJhAEQ2ANC1ARYvQIyFRvaATf6BJcBpwNdEiU/C4kI3AcAAGQtiAE9ORsOH1cAgwoAHzrJBwDFAbIFAABEGWApcDExEw4fVwD7CgAfOo0IAA=="],"珊":[1000,"CwoKCgsEBBAEEBsbqQmsBrUSAIUBZAAAVCl4OS0bDh9TAKsUAKcI5gWpBgCpAW4AAGQrkAE/PRsOH1cA9wgAA+0DlQYAlQFkAABkJ3w9NRkOH1cAswgAb5kFcBCQA0yABGCJAjQZHboBN44EnQHbAmEKJzsL4QKYC/kBAAG3CfcBI90QhArpBAABOecEAHs6ARQBLJkCPy8AAZ8FAHkKjQJKjwKmAf0BlwFtRxSAAZABZM4CFOICAa4B+weiBdkEAAE51wQAazoBFAEqkQI9KwAB6QQAgQEamQJqmQLiAYcCxwFrQxTAAZQBqAHYAizyAgG2AdUN7AQjAIEBUMUCexIJXhc7BQGbCwAtLkmKASubAQcCGh4sHw4iDnYWYwQBIgAAWAN8BXgDGQAoACAUART/COQLJwB9UMECew4JXhc/BQGFCwAvKkWOASubAQcCGBYsHw4iDHYWZwYBIAAAWAN8A3QDGQAwACQSARY="],"瑚":[1000,"DgQLCgsMDRAbBwoEBAQE6QbECwGzCf8BJwHcCecD9wloDvgCPtgDUPkBKhEZogEx1gOLAb8CVQonOwuNBtIHAABgK4gBPTUdDh9XAJ8IAB867QUArQGiBQAAQBtkJ3QxLRUGH1sA8wgAHzqFBgCBCu0FeUTxAW8uF2MJAYkEAgE2EU4NLwArAAH6BNMEsQUAAzIVTgsvACMAAdgFATgBAPEBN7UFAAE5ywUAqQj+BgEqmQI9KwABiQYAgwEq/wF67wGKAs8B6wFTOxTgAXTQAZgCQMICAbQBAYwG5QUAhQFOwQJ5EgtaFTsDAY8LAC8uTZYBK6cBBwIcIi4jECYOigEWbwoBIAAAbAOQAQWIAQMdADAAIBQBFAHSC+cJZAYTQhtHBQH9BusBAAHKB4kE6wIAAGQpiAE/ORkOH1cAvwkAHzqFBwChC7MEATuXBgABPJkG1AMBOZcGAAE6mQa8AwE7lwYAATzHA5MKATnPBgABOg=="],"瓷":[1000,"DQkWDAoEIw0PDCcNDgTJBQSUAQSABBj4BCbVAhgFI4ICH6oGY9cDMdUFyAYmN2abAXKvAXalAWKFASMj2wEdTTAkQU5LJwuLAZQBIAZsMiEeGBZUcmiaAWieAViMARkmwQLBAtgBDZwCMZwBPTQ5HilaDzsMNiK+AUzaAUpXGPEO4gMAAHQtnAE/RR8OH1sAwxoAIzzJFwCfA+MBATuzDAABPJ0LAHlKwQJ3FgtOCzcDNrEBQrcBBSsAGTAPSQDJAwBkADwODRAUHjRsFToxAAHLAUwLNBEBFQAjugEx4wEA9wMAygEAjgFGAUwCKiRyPLwBIZQB5wH2BTw/nAJ3iARlmQMhBxdaBW4nEzXyAi7CA5AB4gGmATtK8QFQAhFCGz8DGkF6gwGaAnuSBHGvAzEjKOwCOMwDeuwBggFoiAERSrcOigLUAQmIAjmQAUUkQSotZg9DECIoogFWvgFQVxjZAdUDKAAoCCkSIA40FlgoqAFQmAKIAd0BajkVNiG6AW/GAXWeAV0bDyobPjUBFQAbLDUkQwMtAi9aL18AHgA+IgcgGG4ecEMOLgpWCDcCAS4AAFgAaAC1DYwEBg86D0sBVl+GAs0BygKxAb8BPzMUkAFG/AHGAcAB3gE1apEL9QGlAVKpAo0BFgdKBzcBSi2SAnFrJTMQLCBgYlhiGSBxAAE5qw0AOTo="],"甚":[1000,"CgsLDAwHBwQECwqpB+4EQREBnwUhAG9HxwJkIBB8IjEIO0cBpAW5CtkBDgtSDTcGsgFdkgOpAbMBOTMckAFG4ALiAZEBeqEFE4ACK8wCZbgBZTxTKjtmD0cUNjjeAYoBhgKEAW8u5QfpAgAARBtsKXgxMRkGDy4PKwCrFQABPPURAGf8DAYTQh1HBQHbB4cCAAGqCPMIFQITPh1PBQHbB/8BAAGqCJUNgwYBOZ8MAAE6oQyAAgE5nwwAATrpEY0DAABIG2wveDMxFQ4fUwDnGwAjOtkYAFn+BgAAcC2gAUE9Gw4fVwCLGgAjOp0XAA=="],"生":[1000,"BQsLCwcMqQENjRgA0QGCAQAATB14LYgBNzkZDh1fAM8bAKUDugXZEQDNAYABAABIH3grgAEzNRkKH1sAjxUAyQHuBIERAM0BfgAATBlwL4QBMzkZDh1bAI8VAJ0ImgSpAxMGFT4dSwUB4QyTAgCrBu4MoQNDCg1GF0MCwgGFAroErQPPAosBNxSwAWrQAqQCnALUAg=="],"用":[1000,"BhAEBAQbB6EF/AsBFAEuuQJBLwAB3wQAhQEqoQKGAZkCogKFAvsBbT8W7AGUAeAB2AJA8gIBwAGRAY4BpRMAATujEwABkATNEwABOcsTAB/3BsUTAAE5wxMA2RLsBysAkQFa4QKFARINYhdDBQH3CgA1Nk+2ATG/AQsCIiowJxIuEKYBGIsBCgEgAACEAQW4AQWkAQUhADwAKBYBGIcKvguFAgAB1QwACXYhYwAnAA=="],"田":[1000,"BQQNDQQEyQ6oC4UCAAHZCoMCAL8K5AoBRAEAnQJDgRQAATmXFAABuwsABTYZXhE3ADMAqRWoDCcAlQFWxQKDARILVhM7BQGVCwAHShdmES8AIwCXFIoHiRUAATuHFQAB9QSJFQABOYcVAA=="],"甲":[1000,"BQgNDQQEwQ7uC5ECAAHdDAADOhViE0MAKwCrCowNAUIBAJ0CQcETAAE51xMAAfEHAAc6FWIROwAnAO0U3AgnAJUBVMUCfQ4LVhU7BQHBBwAFUhViEScAKwDLE7YBtRQAATmzFAABhgS1FAABObMUAA=="],"申":[1000,"BQsNDQQEvQ6KDaEDFQYTOh1LBQGjDQAHQhtiES8ANwCDCtoLAUQBAJ0CQ7kTAAE5zxMAAa0HAAU+F2IPNwAnAK0UlggnAJUBVMkCfxILWhU7BQH9BgAFShNiES8AJwCzE8wBtRQAATmzFAAB1gO1FAABObMUAA=="],"留":[1000,"DQoNCBwMDAwEDQ0EBASJBNwGaBL0AkrUA2T9ATQZHXIf4gJppgN95wE9hQG2BT0RAbEExwEjYSwgPWJJKwuPAZQBSBIoHAEYAfYD7QJMAhMyFTsDAVX3AQABdgEixRUBkQFMqQJ7JhNzBQ6xAU7/AXKdAU8hRh3GARtrAAAYGjIjDiYQqgEWWwgFJEABuAEJnAEDJQBgADESRCBwrAId/gGvCwY+GX8cfg/aAh/yAh+nAQcTIJwBGOACQsQCSG0c2QiVAQpxSt8BzgHNAZYDuQHTAks3IJwCUsACvAGYAcQBONABBWTLCMUByAE/6AGBAWx1CFtCN2YFQxwKRHKaAZoBlAFLOI0R2gEBO88LACM8xwfxDAADOhdiDzsAKwABygYBRAEAoQJD7RAAATmDEQDJDzqVAVLFAn0OC1oVOwUBvQUAB04TYhErACcAAcAGhQGRBQE78xEAATz1EcwCATnzEQABOokKxgIBsQX/AQABsgU="],"畜":[1000,"DAsZGAoJDAsNDQQEBLENng28AQvoATdoQww/Oi1uDUMWGjzGAXxrJvUL7QMWDXoHWxyFAQS6AS+uBHWSBXe+BW3HAicDEnkACjc2NycLpwGWAQAAZAYlBugBHIQEXIAEbNwDcJADbIEBLPsFAA4NdhNjFn0IYhumAj3aAj3qAjWnAREBFIUBAAozPj0jCZ8BlAEAAEQIGQKQARK8AkCsAkz0AUxRHLMJ1wSwAQDEBAbcBQrMBhS5AwYFJ84DF+IKQcsGHTG8A5QBAPgDAPgEBtUCAgEj+gEPrgYr0wMTgQ8gpAIh+AJd2AFlTF8WQ24VUxA6QoICjgG2AoABjwEsqQaMBAAARBlsLXgvNRcKH1sArxsAIzqdGADbEYUMAAU6E2IPNwArAAHsBQFAAQCdAj+1EAABO8sQAPkOPJUBUMUCexILVhU/BQHdBAAFShNeES8AJwAB3gWVAbUEATmzEQABOrURogIBObMRAAE65QmUAgHfBP8BAAHgBA=="],"疾":[1000,"CgsMDBELCwsKDguBEJQNxAEP7AE5bEUMP0YrbglDFCo6xgGAAV8o7w7zCEQU+AFauAJ2oQFAIRVaPaICvQG7AW8EDxojGws3rgewATnIAXVUaQZRRi9uATcaADxOiAF2ggE/MuUEjAEBNLECRy8AAd8DAGka5wFi6wG6AeUBsgLTAesBWzcYoAKcAZgC4gJc/gIBvgEB4gONFXYAAEgbaCl4MzUVDh9bAOsVAAE6xRIAvwWzBmShAYAD7QH8A50BnQInAxWuAScfWZYDVNIE+AKPAZAC8wKkBQoPShdDAWqzAe4ClQLvAVc3ErABcJACxgI9vAGZDLcBAABsLZwBP0EfDh9bALsOAAE8rQsAgwQABqEBMqECrgH5Ae4C1QGCBbUB7wNHLyC8A1C0BLoBvALSAZAB8gEgjAIFmAGNCZ0CAABEG2wrdC8xGQ4fVwDzEwAfPPEQAA=="],"病":[1000,"CgsMDBELDBsNCwuBEJQNxAEP7AE5bEUMP0YrbglDFCo6xgGAAV8o7w7zCEQU+AFauAJ2oQFAIRVaPaICvQG7AW8EDxojGws3rgewATnEAXVUaQZRRi9qATsaADxOiAF2ggE/MukEjAEBNLECRy8AAd8DAGka5wFi6wG6AeUBsgLTAesBWzcYoAKcAZgC4gJc/gIBvgEB4gONFXYAAEgbaCl4MzUVDh9bAOsVAAE6xRIArwWXAgadATKZAqYB8wHuAs8BuwJVNyCEAlicAtIBfOwBIIoCBZIBlQe5AoEBUNECexILXhM7BwHRBQAtLkGiASunAQUCGCIoJwomDoYBFncIARwAAGgDmAEDjAEDHQA0ACASARYBmgbLDaEHAAc6FVoPNwAnAAHQBwE+AQCNAj2pDgABO7sOANUO6gMAAEgZaCt4MTEVDh9XAIcTAB86gRAAwwaBBKQCO8wChQGEAXUGU3IZSxgqPsYBjAH2AYYBay4="],"瘟":[1000,"DAsMDBELBAoEBA8EFYEQlA3EAQ/sATlsRQw/RituCUMUKjrGAYABXyjvDvMIRBT4AVq4AnahAUAhFVo9ogK9AbsBbwQPGiMbCzeuB7ABOcQBdVRpBlFGL2oBOxoAPE6IAXaCAT8y6QSOAQE2sQJJLwAB3QMAaxrnAWLtAboB5QGyAtMB6wFbNxigApwBmALiAlyAAwHAAQHgA40VdgAASBtoK3gvNRkOH1sA6xUAATzFEgCjAbsDATvPDAABPJEQjwcAAFglfDc1Gw4fVwDvFgAjPOkUAKcFnAQBuwTjAQABvASfAwABuwTjAQABvASLBUChAj+1DACFAVbVAnsWD04PSwMB+QP3AQABigSPDQABiQTvAQABxAThDuQBATnDDAABOleYBJ0CPYEKAIEBSpUCaw4JQhE7AwGBBAAHdhlTACcAAaoEvwoAAZcEAAdqHVsAIwAB+gQ="],"癀":[1000,"EAsMCxALBwoKDA0NDAsLBATVD5QNtAEJ3AEvYD0IO0IpaglHEiI2rgFuUyK7DvMIPBTQAVSIAnCJATopE0Y36gGzAZcBZwQPFiMbCy+mB7gBSbgBjwEgdz5Lfg8/JAw8OowBXoQBNzKdBKgBATSpAkcvAAGZBACBASabAo4BmQKqAocC/wFrOxb4AZYB6AHWAkjwAgG4AQGcBLkVdAAARBlwK3QxMRUOH1cAqxYAATqFEwC7BtMJAABuAGMAIwABngX5AQD5B3wAAGwrmAE9QR0OH1sArxQAHzrJEQA38AIAAGwpjAE7PRsOH1MA/xAAHzqtDgAPxwOBAUahAm0mF18HAc0DAAVGE14PKwAjAAHABO8LrwQABT4TWg03ACMAAdgEAT4BAI0CPc0MAAE53wwApQXVBBYNWgdHCHol7gJLpgM70wERFyDAASCAA17EAm5hLpkFGcwCEbgDOfgBQWA/EjNSHXoEOxZ2PKoDeqsCMNEDxAkCETIXNwUBkwMAADYAVgAnAEMAAdgDlwQXAhEyFzcFAZEDAAAyAFYAJwBHAAHYA70LvQgBO+sNAAE87Q3kAQE76w0AATw="],"癸":[1000,"Cg4NDA0MDgQOCgzxDvoCjAMtwARtjANt7AFpYFUKPWYTTw5uQOYCjAGuA4gBugN2vwEqoQ+eBxINPgc/CFojigJTpgJRiwEhLxx4LPwBeOABdkUua34SDT4HQwp+MZYDfb8BLTMYbC7oAXLMAXA9KtsGPGCZAcwChwLAA9cBlAShAaUCMwsTrgEJT2PuAlzSBJACpgPuAnPkAf8MowLYARWMAkWIAU0YRTIzaglHFBYwkgFitgFYVxzBCMABsQFUqQKFARYNSglDAIIBqwGyA7EC9gT5Aa8DUyceqASOAcQFxAOZAYYCeQABO/8JACM8/Q2ZBQqNAUL7Ab4B2wGGA70BpgWfAY8EPysg1ANI1ASmAdACugGgAdABKOoBBYIBnQZuAABkKZgBOz0dDh9XANMNAB88+QoApQb7AQAASBtsKXgxNRkCDzYPKwD3FwAfPOEUAA=="],"白":[1000,"BQ0NBAQL8QSGCgFGAQCpAkXBEgABOdsSAAGtCgAJOhdiET8AKwC5E5wLLwClAWD1Ao8BGg1qGUcHAf8JAgdOFWYXMwAnALsS3gHhEwABO98TAAGkBeETAAE73xMAhQiWCMEDMxIpfwBORe4BsQF7S1sAMD5UkgFQlAE="],"的":[1000,"CQ0MIA0MBAwEBOEELwAFNhdaDzcAKwABhgsBQgEAiQJBtQcAATnDBwDVBewCFit7AC4rem92azMnXwAUMESOATySARU+hRPfAqEBWL0ChQEWDU4NQwMKkwIiuwNCxwJi0QFHKU416gErjwEAAB4eOC8QKhLiASB7CgUkXAPkAQvIAQctAEAAPAohElAoWMoCPKIEDeYCww8DlQFSvQJ7Dg1eEzsFAckJAAVGFV4TLwAjAAHMCuEFmQPwATWoAnmMAXMYXUI9dglHHhZEmgGYAcoBjAFjNpkLrAMBO/8JADU84QOiAgoPQhdDApIB2wGuA/8ChwKBATcUhAFk8AGCAswBrAJBmgGfBo0HATvfCAABPOEIzQQBOd8IAAE6"],"皆":[1000,"CwgOCQsNHwsNDQQE0Qj0DAIVRh1LBQFH/wEAAXYBIsUBaz0RAZEF3wEZWTYkJw5BMikbCcsBhgFcIDQeARgBygQfjQVwCqQDLpQEQJ0CIhEf0gEnogWJAYMDQ70HnAUAAEQbaCl0MTEXDh9bAMsIAAE8tQUAuRBeEg1aA0sIggEp7gJZogNR0wEZFxy0ASqEA3TMAnxpMtcFbAYrcwUB2wQAGUAPdQClAwCQAQDQAQApAkACFRQYFkB6IUoxAA3fAUQLNBUBEwAdeiHKAg/HAgDDAwCeAQCqARg+OgEyAbwFEaEGGid/BEYrzgFtTyd7ACAkUGZUahkqkwWLCAAHPhNaETsAKwABvgYBQAEAnQI/tQ8AATvLDwD5DTyVAVLFAn0SC1oVOwUBuQUABUYTZhErACcAAboGoQGBBQE7sxAAATy1EMYCATmzEAABOg=="],"益":[1000,"CQ0NDQwPBAQLC6UM8AeGAUeSA6MB2gORAf8BMR8Y0AFCpAO2AeACwAFhTpEDTQoRSg/BBVDkAjHgA3ecAnV4YQpJahlXEEoy9gF8rgJ8tgJugwEo2QaUBA4PThE/Ak4z1gF9+gF9ezVTAFhCvAGmAawBqAE5SKMOA+gBLZwCbZABaRxZQjdyC0cYGkCWAYoBygGEAVsua+0HqQJBjQ4AkQFa2QJ9Eg9SD0sFAbUEgwIAAcQE5w4AAcME+wEAAYAFnQ0AAf8E9wEAAYAFvwMAAf8E9wEAAYAFwQ6CBgAATBlsK3gxMRkKH1cAixoAIzz1FgDRAu0IAABAG2gtdDMtFw4fVwDbGwAjOu0YAA=="],"盘":[1000,"DQwPBAsMCxsJBAYEBArhDMIHzAEZ8AFJdE8URTYtagk/FhYsfmaeAVpLIO8ExASxAkEvAAGzAgBnTsUBzgGrAf4CkQGvAjUnGrwCTsgCygF07AEBhAEBtAKFEAABO4cPAAE86QiqARYnfwAmF2o5ajcvFXsAJC5YlgEdNk+9AsABEeABQWxJED8+K2IJQxQWKmpajgFSQxrBDqEBAABAG2gtdDEtFw4fUwDHGwAfOskYAP8DjgOJAVDVAnsSDVoVOwUBlwUAMTZJpgExtwEHBh4iLicQKhCaARh/CAEgAAB8A6QBBZgBAx0AOAAgFAEUAd4FiQHtB4UBRJUCaQoHQhEnAwG7A4MCAAGABHUAATubEgABPIcBRLECQzMAAf8D+wEAAYAEmQ4AAfUD9wEAAfYDlwQAAfUD9wEAAfYDpRD1AgAAZCmMAT81HQofVwDPGwAjOpUZAA=="],"相":[1000,"CQQEBAoKCwwNDY0QoAiVCwABOZMLAAGhA5ULAAE5kwsAA6sDlQsAATmTCwDHDpQJxQgAsQF0AABwLZQBQzkbCh9XAKsLANEEOpkCAAEfev0BygPHA88CswE3HKgBeowCpgLEAcICcewEjQMVAhU6G0sFAaMNAAk+FVoPLwAzAIEC4AjcASmIAmGIAV8UTzYxbgc/Fh42kgF+ugF0Vyq1BrgEAUIBAJkCQY0KAAE3nwoAAZMMAAU2GV4TNwAzAL0LgA0nAJkBVsUCgQESC1oVPwUB8QsAB0YXZhMvACMA"],"看":[1000,"CgwLCQQEBA4KBA29AewHmRgAwQF2AABEG2wreDE1FQIPNg8rAKcbAJECtALBEwC9AXgAAEQbcCt4LzUZDh9XANMWAN0GqQMB7wYAB3YjXwAnAAHuBmlYyQEpqwHvAdkOAAE51w4ABbsB3Q4AATvbDgABuwHdDgABO9sOAJEPog2VAoUBPhmPAR6SAhWmBS3yBSGOBhH/AgAHKvACCJgGKvwFOJAFRM8JiwGdAgABH74B7QLyBs0E3wXFATMcqAOIAfAE7AKkA6wD4wLzA9kOAAE51w4A2Q06IwCNAUy1AnMOCVIVLwMBoQYAB04TYhErACcA"],"眚":[1000,"CgsLBwsLDQ0EBASJGZoMAABEGWwpdDEtFQ4fUwDzEwABOtUQAMsMjgEOD0YTPwSyAaEBygONAvcBWTMYvAFqjAPGAoUBsgHRCQ8CEz4bTwUBnwWDAgAB7AWJCd8CAABAG2gndDExFwofWwC7EgAfPL0PAIUFgwEAAEgbcC10MTUXDh9XAMMbACM6sRgA4xCpCAAHOhNeDzsAJwAB/AYBQgEAmQJB0Q4AATvnDgC1DTyZAVLFAn0SC1oVOwUB9QUABUoTYg8vACcAAfQGhQHnAQE74w8AATzlD98DATvjDwABPNUP9gEBO9MPAAE8"],"真":[1000,"CQ8MBAQECw0MDIkH/gmxAkPFDACNAVzlAoMBEg1WD0cDAdkGjwIAAeoGmw0AAekGgwIAAaQH4QrGAwotewUOQyqjASKbARM54wEAEEAYsgEkwAEFVNEI9wgBOZcPAAE6mQ/cAQE7lw8AATyZD+ABATmXDwABOt0RygQAAEgZbCuAATM1FQofXwDfGAAfOsUVAMsKuwoWEWIFRwiSAS2mA2XeA1XzARsXINQBKsQDevwChgF1ON0HIfACF/ADR6ACTYABRwQ7TiF2ADsYigFIkgSWAfcCPskIkgIAAEgbcC+AATM1GQYPNg8rAJ8bACM8/RcA"],"着":[1000,"Cw0NBAQECgsLCwsL5Ra4BY0BUMUCeRIJWhczAwHXBQIFShViESsAJwAB1gbnC68GAAc+FWIPNwArAAHeBgEKZSC5ASnJDAABOdsMAN0M3QQBO+MNAAE87Q3gAQE53w0AATrVDeABATvfDQABPJUG6AbqAdECqge1BL8FvwEvHogDhgH8BOACzAOWA4UBzgG1AgCtB/ABCg1GF0MCVjGCAnmDAS9PAFBCrAGyATlI9wsNxAET5AE/aEUMQTopcgk/FB48zgGIAWMo3RD7AgAAQBlkJ3ArLRcOH1cAqxYAIzzJEwDBAtYCAABEGWgneDMxEwofXwDbGAAfOtkVAK0C1wIAAEQbbCl0MzUVDh9bAPsaACM69RcA"],"睽":[1000,"DwoLBA4KDA4NDA0NBAQEDfUNigelCAClAWgAAGgpjAE7ORsOH1cA6woAkwOnAr0OALUBdgAARBtwK3QvMRkOH1sAuxEAebII6QUAATnDBQDJBDonAKUBUqECfR4XdwFOkQGeApkCvgPxAb8CVyschAJg9AKEAuwBpgKLBR3QARXoAUdITyY7ahFDFCY4xgF4YyiVCqQCZK0B2AK1AtwD6wGdAj8LE0oFcjcXLZYDhAH2A8wDgwGyAqcC9wWdAgAGjwEu+wGKAd8BpgK/AYIEoQGLA0EvItgCSLgDpgH0AboBcNYBGOwB9QncBKECcQ4JNgU3CEYRxgE1zgExUxUnFEQgqAFaoAFahwL6AZ0CbxYXaw46EbIBNb4BM08VJxZAIpQBWowBWJsGjwnoAj3kA4UBmAJ/bG0SSXYXUxZKOvIBhAGeAoYBtgJ4fy6DC/gIJwCRAVK9AnsOC1oXOwUBkQoABUoVXhEnACcAzwTuBPUFAAE78wUACdwD8QUAATvvBQADiwbxBQABOe8FAIMBigoBQgEAhQJB+QQAATuLBQABhwsABzIVVhE3ACsA"],"矢":[1000,"BQwPDwwLuQGWBv0XANEBfgAASBt4L4ABMzkZBg86DSsArxsAwQzeBKUCAAanASKxAm6TAuoB+QGWA9sB+gTBAcsDUSsm7ANo7ATyAdwClgKUAbQCJNQCqQLpAjRt5AHdAZAD1QHwBL8BvQNNAxdmBYYBKxc3ogNaqgTgAdYC/AG2Af4BL3LXB4IHrQM5ChNGF0cAjgHlAdID5QKrAnEzFpgBWpAC9gHQAaACP7MBwQ8AzQF8AABIHXgtgAExNRkOH18AjxMA"],"短":[1000,"DAsLDQ0NDAQKDwwLCuEM5Av9DADBAXQAAEQZbC14LzUXDh9bAIsQAN8BuQuBDwC9AXYAAEgbZCl4MzEXDh1XAIsSAIUD9AkBPAEAlQI74QkAATvzCQABqQQAAz4VYg8zACcA6QqQBScAkQFQwQJ7DgtaFTsHAfUDAAVOEV4PKwAjAM8BIaUDMQYPRhk/ADZHpgGnAcIBpwFvSUcARFR8xgFszAGnB0i0AUXMAYUBUHcGWU43dgA7HgBESpoBbpQBOzoX0gHhCgABO98KAIMOyAHRCACpAW4AAHAtlAE9ORsKH1cArwsA/QSUBP0BAAHvAgBlIuEBYu0BwgHjAcYC1wHvAV03GugBfpgCkAKUAZgCLJACAYABgQHzAvABMagCd5ABcRhfPj12C0ceDkaaAZYB0gGKAWsy9wLMCJEDJwYRPhlDAVLDAZ4C1wLLAXU/FJABigHIAYADC40BuQUAtQFwAAB0K5gBQUEbDh9XAM8IAA=="],"石":[1000,"BgsEBA0LCckB1gvVFwDVAYIBAABMHXgxiAEzORkKH18AnxsArQfXBLEQAAE5rxAADakFqRAAATmnEAC1D54GKwCdAVjZAoUBEg1mF0MFAcEGAAVKF2IPLwAnANMM3gzhAgCKAeEB8gOzA6IF9wKfA48BJxj8AXDEA5IC9AKyAowCuAJz+QMBsQcAB3YjXwArAAHGB11G2QEt"],"码":[1000,"DAoTBBYcBAkMBAQKCr0X/gMAAGwtmAFBPR0KH1cAowwAHzq5CQChAooJgQFOwQJ/EgteDTsDBkMeuwEizwEqzQEXWSoNfgVbBiBoNOgBMOgBINABDU7NAQABOYsMACM6xQXnAQoRThlbBCkkCjcipQEytQEyrQEXPyEAe0GfAmwsDHwcMQhPSRg8OLABOMYBJLYBDT6xCvsEkQFQpQJ5JhdzBRrFApYB8wJ7O0YhygEdbwAAGhowKw4iDrYBGmMGBSRMAcABB6QBBSUAOAA8Ch0KVCZ48AIdugKZAQABO68MAAE85wmFBgAHbiNXACcAAYgHdWKtASUvAM0DAI0BTLkCdyYXfw0B8wUABUIRWgsrACcAAeoGiQGnBQE75wUAATz5BagFATvrBQABPPECtARinwKuA/0D1wLNATsWrAGOAYgCzgK0AeYCObQBiQIAmQNyAAB0LaABQT0dDh9XANMLAB881QgA"],"硬":[1000,"DAsEBBUPDgoKBAQNCe0M6gutDQDBAXYAAEQbaCt0MTEVDh9TALcQAKkBlQT5DAABOfcMAAX/AfUMAAE58wwAZ6YFATyhAjutCgCBAUydAm0SC0YPOwUBpQUAA3YfVwAjAAHSBesKAAG/BQAJbh1XACcAmQbCCIECAAGFBgCFAUrnAbYBwQHWAqMBlgR9/wIvJx6YA0aEBKYBlALMAWyEAgGkAdMD7QFod9QCrQHQA3m4BEvNAhEDE1IHbj8TL64DLIYFmgG2A/gBf7oBsw6ACMUHALkBcgAAcC2cAT9BHw4fVwC/CgD9AzyNAgABH1qTAoYD7wPDAskBNxicAYoB7AHAAqQB4AJH4wLVBQABOdMFAAebBeEFAAE53wUAgQWQBicAkQFOuQJ3EgtWFTcFAakGAANKE1oNKwAnAPcDogcBxwcACWYhWwAnAAG4B3lipQEl"],"碍":[1000,"DRYEBBUMCgoJDAQECgqtGR4AMTJRqgExswEJAiAiMCMOLg6eARaLAQwBHAAAgAEDsAEDnAEDHQA0ACgSARIB9gX5AQCJAYQCATm7CgABOr0KjgIBObsKAAE6f8wCoQI/hQgAfUyZAm0SCUIROwMBsQQABXYdVwAjAAHeBL8IAAHLBAAJbh1bACMAAa4FOYUJxAEd7AFPbFMIR0Itcgc/Fg4wcmiOAWBDIv0L/gMAAHAroAFDPRsOH1cAgw8AHzqJDAC5AqcBAABsK5gBQT0bDh9TAOcQAB88+Q0A1xTxAwAJbiFXACcAAYwHdWCtASUvAPEDAIkBTrkCdyYXfw0B+QUAA0ITXgsnACMAAe4GeaUFATv7BQABPIUGpgUBOfcFAAE63QKQBF6bAoYD+wO/As8BOxacAZAB8AHMAqAB5gIxsAGJAgC5A3IAAHQtoAE/QR8OH1cAwwsAHzzFCAA="],"示":[1000,"BQsLDQ0W8QTSC7ERAMkBegAATBt0LXwzNRcOH1sA2xQA3wOhA4EYAM0BgAEAAFAddC2AATU5FQ4fWwC3GwDJE+EByAJfrAO1AegBowFMfyZRehNTHipKugGmAfYBqAGKApwBezz3DCSNA1UODz4NSwRmW7oC1QGWA8cB5wFNKxbAAVzQAuwBhAL0AbUH7gKFAgABwwcAMz5VugE1wwELAiAqNicQMhKyARijAQoBHgAAlAEDzAEHtAEDIQBAACwSARY="],"祉":[1000,"CQsHBwsMCAwQBJUbnAgAADwXZCloKykXCh9TAN8GAAE87QMAiwjoAQITPhtHBQHzCPsBAAHACZ0JsAMGFT4bRwUBuwz/AQABig39BvcLAABEG2QtbDEtFw4fUwCLEwAfPKUQALMVig3QASP4AVV4UxBJPjFyBz8WGjJ6cJ4BZk8i3QPnDQAFNhdeEz8AKwAB/gaFAnQrLdwBH5QCVYgBUyBLMjFiB0MUJjCeAXC+AWhbIokC0AOxAVapApEBGglOBUcDfocBqgOdApoEgQKXAl0rGLgBUOgCygG8AuAB+AHgAUVkpQEAATnXCQAjOg=="],"祗":[1000,"DAwKCg4bDAsMCAwQBN0TxgHAASPgAU9oVQhHPi1mBz8YCjBqapIBZEMiuwLkCQoNRhNHAwGFAQYAZgCHAQABdgF4Z6cLXBbQAmKoA4IB3QFEHRlaK6IChwHmAqMBxwFTjQGuCzkPAasK5wEfbTogLyJJQi0fB68BrAFkGjggARwB0Am1CYQBCpUBDM0CSMcChAGrAtAB6wGZAUckESwEGRgcJFByITo1AzujAkQ3FDcfETIXmgEKpgE2RyjWAXKGAs4CigGYAy7KAwHqAe0HGjobiwEcygEbkgQ9ygQzlwINDyKIAh68BFb8A2SlASo54wQAAEQbbCt0MTEXDh9XAJ8OAAE8gQsA7xTqBcwBI/QBW3BVBEtCK2oFQxgOMnZulgFoSyb9A+0NAAU2FVoVPwArAAGkB4ECcBtZzAEn+AFXfFcYRzIvZgU7FBY0jgFwrgFoUybFAdoDsQFUpQKPARoJTgVDAXaNAY4DqQLyA4sClwJfLxS0AVLUAtQBqALoAeQB6gE9ZokBAAE5iwkAIzo="],"神":[1000,"Cg0NCwQEDAgMEASpGv4JkQFQwQJ5EgteFTsFAa8GAAVGF14RKwAjAAGyB+8KlwcABzoVXg8zACsAAcYHAUIBAJECQY0MAAE5nwwAxQe0AwYTOh1LBQGpDQAJOhdWETMALwABrA7FB/0IATvnDAABPN0MggMBOecMAAE61wn0BcQBH/ABU2hTCEc+K2oHQxoOMHJqkgFgRyLlA9cNAAU2FVoTPwArAAGIB4ECdB9PzAEh+AFReFEYRS4tYgc7FB4wjgForgFiTyTFAdoDsQFUoQKPARYJUgNDA3aJAZoDmwL+A4ECjwJbLxSwAVDYAsoBsALiAegB4AFFYo0BAAE5pwkAIzo="],"祷":[1000,"DA8MGAoKCwoMCAwQBO0VgA0GEzobYwMixwGGAasDmgKjA94D8wLzAokBMxK4ApQBmAP8AvABqgNwvgMN1AG/Ae0JuAEf3AFNZE8EQUIlZgU7FhIsZmCCAVxDIo0KyAIOKXsHAY0FADM2TbYBL7sBCwYeKi4nEC4SqgEYjwEKAR4AAIwBA8ABB6gBAyEAOAAoFAEWAcwFwQLcAwAAcCuYAT9BHQofVwDjDgAfOu0LAIUDywMAAGgrlAE/PRsOH1cAjwwAHzqxCQCZAaYDAABAGXApcDExFw4fVwDvEQAfPPEOAHmIBQAAcCucAUFBHwofWwC/EAAfPMUNAOMUkgLEASHoAVFoUQRHQitqBT8aEjBuZoYBXkckwQPjDQAFNhVeFTsAJwABpAf9AXAXU8gBI/QBUXRREEM2LWYHPxYWMoIBZqIBYE8mwQHSA7EBVKUCjwEaCVIDQwNyhwGGA5kC5gOBAoMCWzMUqAFQzALMAaAC4AHcAdwBPWKZAQABOdcIACM6"],"祸":[1000,"DBsMDA0NDQQMCAsQBN0atAaBAUy5AnUOCVITMwMBywUAMTJLngExqwEHBh4iMiMSJhCKARR3CAEiAABsA5wBB4wBAx0AMAAkFAEWAYYGiwWeAgaTASaXAooB/QGuAtkBgwJZPx7UAWDgAdoBZPIBGIoCBYoBOYcE5AE1nAJziAFtIFUuOWYLPxoWQqIBjgHWAYgBazLnA74DAAU6E1oNNwAnAAHmBAE8AQCNAjvJCQABO9sJAN8B6wwABzoVWg83ACcAAdQHAUABAI0CP40NAAE7nw0A2Qq+Bo0BTLUCdxILVhM3BQHRAwAFRhNeDycAIwABzgRZxwMBOecKAAE6wwqUBMgBH+gBUXBRBEc+K24HOxoWLm5qkgFeQyLJA90NAAU2GV4RPwArAAGUB4UCdBsV3AEz5AFvUGEmQ2oPRxoSMnJwkgFoRybJAaADsQFUpQKPARoJUgNDA3KHAYoDmwLqA4MChwJbLxSoAVDMAswBoALiAeQB3gE9YqkBAAE5/wgAIzo="],"福":[1000,"Dg0NBAsNBA0EBAwICxAE7Q5vAAU6E1oPNwArAAHMBgE+AQCRAj2JDAABO5sMANkB4AEABT4TXg8zACMAAdIDAUABAI0CP5kJAAE5qwkAiQWRBAG9BesBAAG+Bb0HuAcAAEQbbCt4LzEZDh9bALsQAB88tQ0AkwH1AZEBTsECdxILWhU3BQHBAgAFSg9eESsAJwABvAN5vQIBOZMKAAE6tQqNApUBUMECexILXhM7BQHDBQAFRhNeESsAIwABwgZhnQUBO+8MAAE88QzaAgE57wwAATqXCZgKxAEh7AFTcFMIRz4rcgc7GBYwcmqSAWJHJKED4Q0ABTIZXhE/ACcAAZQH/QF0G0v0AS+AAmdcXxpFbhNHGBowigFurgFmTyTtAdgDrQFUpQKPARoJTgNHA3aHAZoDlwL6A/0BjwJZLxSwAVDYAsgBsALeAeQB2gFJYpkBAAE5jwkAIzo="],"禳":[1000,"FwoNDQ0NBA0NDAkEBgYKCgoKCwwICxAExQ4ZVAyMAi7MAj6tASAZHUYV5gFNngJZlwErkQHMAzURAdcC1wETWS4gP2JFKwmDAZABXBQwGgEUAY4CzQwbDgs2BTMIQg2+ASvCASlTESMWQBygAU6UAVA5HrMDyAQAAzoPSgsrACMAAdACATYBAO0BNY0EAAE7nwQApQM8eT6JAmUOB04RKwMB1wEABToRUg0jAB8AAcQCUeMBATnvBAABOrcHVwADNg1ODSsAIwAB3AIBNgEA7QE1jQQAATufBAD9Ajx9PoUCZQ4HShErAwHXAQAFQhFKDScAHwABxALJArUGdHmIA8EBgASFAakCHwMVSgdmNxcrqgNOygSkApsB4gEHD9IBjwGqBdMBmwNHJyLQAk6oBN4BrQF+oQIAf9IEATmDBQABOoULZwYlawcB2wPnAQABngSbAxMGJ3MHAdkD7wEAAZ4ErQyfAwAAZCWEATc5GQofVwDrEgAfOr0QAAucAgAAWCF8MS0ZCh9XAM8PAB86zQ0A4QGQAgAAXCN8NTUZCh9TAIsRAB888Q4AoQHKBQAAbCmUAT1BHQ4fWwCnEgAfPMUPAJcI8gGkARXAAT9YQwY5RidmAz8WCjaWAX5PJoMNFcABH+ABT2BPAENGJ2oDPxYOLmJiggFcPyC5A+ENAAU2F14TOwAjAAG0B/kBbjcb4AEt+AFtVGEiQWoTQxoaMHpuogFoRyapAY4DqQFSpQKNARYJTgVDAWqFAeYCmQLCA/8B8wFhMxagAVCoAswBhALiAcwB3AE5YKkBAAE5nwgAIzo="],"离":[1000,"DQsUCQsLDBsNDA0ECwupDZQNuAEJ4AExYD8IOzorbgdDEho2ugFyXyLlBMMGal3GAuEB5gLXAacBUQcaiQEACjdGQysJkwGeAQAASAgVCGAuxAGQAbgBogGYAZwBKTrhAgCHCMcEgAECxAMKtAQSrQIKCSPaARXOBUufAyVnnAkCEUIXWwUBpwEGAC4AZgBfAAF2AXbFAW89EQGbAx0AX0WnAmAgEGwiKQhHPwGaA8EEPIADI4gEW7gCYYgBWwRBUhdHDFY41gKAAeYDggGrAi6ZDoUFhQFU1QKBAQ4JXhU/AwHlAwAvNku6ATHDAQcGHCowKw4uELIBGo8BCgEcAACIAQPEAQW0AQMlADwALBQBFAGqBLcDnAUSDT4FPwiGAUeiA4sB/gNziwInJxzwATLQA5IBhAOmAXVQswHlBtgBL4gCaXxlFFU+NWoFQxgOPIYBhAG2AX5bLJ8LxQQAA0IVXg83ACcAAfAFAUIBAKECQfUTAAE5jxQA9RG0AgE75xAAATztEswDBhVCG0sDAfMDAAc+EV4NMwAzAAHmBPUD6gEAAEgbcC18MzEXCh9fAIcbAB888RcA"],"秋":[1000,"CQwREA4MCAoNCq0e/ggSDUoRPwauAXmuA9sBywFJNxhoPOgBpgHgAcIBYWL3BdYCAusBFqsDcvcCogLFAqIEkwK3A20vJIQDdNwDmAL4AcwCXPwCDLIDAfgBiQMRAhU6HfsF1QI0dRq5AWaHAT8jIhduGWYCIxYeGjA+NRpIIoQBeliaAQVO+QXeAhStAnTvA/ABiwOwA7EC1QJzCxViB4IBNRs3/gKgAZID9gOaAZ4FD6IDnwzVBcgBK/gBX3RZEE06K2oJPxgWNHp2ogFwTypJxQcAAzIVYhE/ACcAAcoMgQI2B9MDfusB4gOfA9cCowE3HLABcJgCjALYAagCPZABmQIAlQXSAxoLZgFDCqYBIcYDR4IEOfsBDxMg6AEi5ANgqANqiQEwMdUDAABoK5QBPzkbCh9bAM8LAB86/QgA"],"种":[1000,"CQQLDQ0KDQoIDOEOygSdDQABOZsNAL0F2gixAxcKGUYhWwUB7QwABz4ZWg8rADcA6QbsCicAkQFOvQJ5EgtWFTsFAc8FAgVGEV4RKwAjAJ8NzgYBPgEAjQI9/QsAATuPDAAB/wUAAzoVWg83ACcAswy8BYkJAKkBcAAAbC2UAT05Hw4fUwDjCwDNCZQF1QKBARYNYgBPCqYBI84DTYYEQfcBFRsi7AEi7ANssANw7wOnBJ0CAAEfevEB0gOlA9sCpwE3GrABcpQCkgLIAawCgQGUBIECNAHRDAAFNhViDzsAJwCBAsgH0AEpgAJdgAFbEEs2L24FOxYaNIoBdqoBblMq"],"称":[1000,"CxkLDQQMDwwICgwKyRfQCAITQhlDAwH7BwAzOk+qATG7AQcGHCIyKxAqEp4BFosBCgEeAACAAQO4AQOgAQMdADgAJBABGAG4CKMBlQIWJ3cBatkB5gL5AusBgQE/FHhgyAH+AZgBpgIxlgHRCA3YAXeMAt8BgAG9ARCNAT5Rcg1HIgZWUr4BfsQBlgG2AUNM9QOsAwE7mwwAATyVBMACChFCFz8CggHLAfYC+QLfAYMBOxRsYsgBgAKsAaICOZAB3Qn1AqkBVLUCkwEWB0oFNwEuKZYBaZ4BY0cjNw4oMFCCAUSAARkssxKjA8gBKewBYXBbDEs6LWYHOxoSNHp2ngFwTyhJ0QcABTITXhE7ACsAAd4M/QE0I/MDeu8BzgOnA9sCpQE3GqwBdJQCkALIAaoCPZYBnQIApQXYAzYZjwEYqgEdxgM9+gMz7wEPFyDgASDkA1ywA2SJASof5wMAAGwrmAFDPRsOH1cAkwsAHzqtCAA="],"移":[1000,"DQwEDA4EDA0MCgoIDA2NGqILKwCxAU6VAn8mE38BigLxAboH5wK/BV8fIOgEcIAHgAPfBfIBmQgAATnjCACbAWHMAQ+AAj2AAUccQTItZg1DEhYsjgFYrgFSVxrhCs0EJwCtAU6ZAoUBEgtGB0cDwgHLAeoEsQKKB8cB8wQzFyTMBmKoCIoDzwW6AqEIAAE76wgAwwFp1AEbhAJLhAFPGEU2MWYJQxYaLo4BZrIBXlcgsQKiCfkCOw4NOgtDBHJZ3gK7AZ4DowHfATcrGrgBQOACugGkAs4B0QL/BNkCVRoZaw6GAWmyA9EBmgS1AZ8CPScegAJM3APQAYAD6AHLE/QBpQgArQFwAABwLZQBPz0dDh9bAIMLAL0EPJkCAAEfcvEBzgOlA98CpwEvHKwBcIwCkgLIAawCaaYEgQIwAeMMAAM2FV4RPwAnAIECxAfEASHwAVV4UxBHPi1qBTsUFjJ6bJ4BZEsisQLgBtUChwEeDV4ARwqeARuqA0HeAzXjAREXINQBIMADYIwDaA=="],"稀":[1000,"DQsMDRoLBAoOCgoHDA2tC+IH4Q4AtQF0AABEG2grcDExEwofWwDbEQCdApYF9AMroAVnkANptAFbEENeG08KfjreA44B/gSOAesCOJ0EzQKdAz8KEToPSwFihQHKAq0CzgOVArMCZScY/AFyhAOwApACxgKFCacDKwCFAVDVAn0SC2IVOwUBoQMAMSpHigErkwEHAh4WLhsQHg5mFFMGASAAAHwDiAEFHQAsABwQARSbBrQFjQMVBhM+HUcDAYEHAAc+E1YNMwAvAMsErAbdCwABOdsLAF06AYEFAAMqFVoVOwAnAAH4BH1cpQEh6Qj8B+kCaxIPXgdPCNYBRdoElQG6BX/jAisXIPgBKvQDdNQDggGAA4gBlxeRBIEIAKkBbgAAaC2UAT05HQ4fVwDTCgCpBDidAgABH3bzAbYDpwPLAqkBNxioAXaAApQCvAGuAmGWBPkBMgHdDAAJbiFfACcA+QGCCMQBI+QBVWxPDEM2KWIFNxYaLHpolgFiSySlAqAG0QKBARoNXgFHCpYBH5oDP8oDOdcBERcgyAEgrANi+AJm"],"程":[1000,"DAsKCwQECgoIDA0NDdkM7gX1DAC1AXQAAEQZZCt0LzEXDh9XAOsPAAG3Ap0MALUBcgAAbCucAUFBHQ4fWwCLDwCnAtkCxQ8AuQF2AABEG3ApdDMtFw4dUwDLEgCJBPgIwQsAATm/CwC5BI0CjQIAAZ0GiwIArxKECa0IAKkBbgAAaC2UATs9HwofWwCDCwDhBDqdAgABH3LrAcoDlwPPAqMBMx6oAW6IAooCvAGgAlWYBIECMAHjDAAFMhViET8AJwDtAbIIxAEl7AFXcFUQRzYtagU/FhYyemyaAWhLJsECgAbRAocBGgtiAUcKmgEbpgM52gMz5wEPEyDUASDAA1iEA2TZBFsBPgEAkQI9vQoAATnLCgABnQQABz4TYg8zACcAsQuEBR8AiQFMuQJzDgtSFTcDAfEDAAVKFWIRKwAnAA=="],"稳":[1000,"EA8hDAwPDQQNBAQEDAgKDQqNDZgDNGcepQFqcT8dNh2iAQ0jHh4aNDgxFkgafGRMggEBRq0FAgIPOhkzAwG9AgARMAtpAPECAHwAvAEAKQIgABwICQ4YFjh4HUQ1AA3XAUAJKBcBEQAbaiGuAg2jAgCXAwCSAQCSARYyNAEsAZYD8QoVvAE15AFxYG0EWUY1agc3HARAXpABlgGEAVcuqwZ+tAEt1AFhYFkCSUYrZgM7GgI0XnR+bEMosQS2B7EBVrkCjQEWCUoDOwFKJcoBX9oBWWsfQwBILJgBfIQBeCko3wOwAQIPPg1LAlZRigKtAcICkwGvATMzFIgBPuwBqAG8AcABOViNCN0BATmPCQBNOrEJrQKVAVLFAn0SC1YVPwUBtQQABUoVYhErACcAAbgFaZECATu7DAAjPIENmwIBOeMNACM6/Q2uBAE5pw0AIzqrBY8CuAEp4AFdaFkIR0IvYgM7Fg40bnKKAWxHJknPBwAFNhVaDT8AJwAB4Az9ATIT+wNm6QGeA6EDtwKnATsanAFy6AGQArABqAIxkAGZAgDtBMwDHgtiAUMMkgEXlgMxugMn0wEPEyLAARqoA1L0Alp9IhnbAwAAbCuUAT89HQofWwC3CgAfOtUHAA=="],"空":[1000,"CQsLDg4EBAsNDt0ahAEAAEgddC98MzkZDh9fAO8aACM8zRcAZ4AGAABEGWwreDE1FQ4fWwCvFQAfOqESAP8RwgZQcxaxAXpzTx1KGbYBACMiFiJAOkESfCaoAbIBF2j1FWmxAVrBApkBHhF3AzInjgFdngFXRyEzECAsSHo8dhUq8wnVBQG5BYsCAAG6Bb0N1gUBOcMXAAE6mQm+AsABF+gBS1xRAklOMXoDRxgKSKYBmAFfMvUE4wPwAinwA2+oAnOEAWcKS24dWxBGOIICeLoCesYCaIsBJocFR5IBQbIDmQHiA48B7wEzJxyUAS7cAoYByAKWAYwCigFVNOUCZw4NUg8="],"立":[1000,"BQwPDQsLpQyODeABLYwCb4ABZxRVQjVyCUsaGjyGAYgBrgGAAVMyrQ2fBQoRRhdDAkJlsgHvAdoB/QHyAfMBf21XAFx0tAGKAqwBmgKUAY4CMXbDDhHoAYkBmAKDAowB3QEUpwFKY34RTygAZE7gAYoB5gGWAdYBT1ilFOEGAABIHXwtgAE1ORkOH1sA3xsAHzyhGABBsgoAAEgdeC18MzkZCh9fAJsZAB885RUA"],"符":[1000,"CwwMDAoZCwsLCwoKiQbGBXlOgQIvBgs+Ey8DAa8GAAVCE1oRMwArAK0Cggr1AlUODU4TQwbSAckBwgTHAq8CaTcYrAFQ1ALmAbwCjgL1BeUC2AEriAJpfGUMV0I1dglDHA46fogBrgF6VzDHAsIB6Q8AsQFwAABsK5gBQTkdBh1fAMsSANEL1gKRAxcCE0IbQwMBywcANTZRugEzxwEJBiAqMC8SMhCyARyTAQgBIAAAlAEDyAEHuAEDIQA8ACgSARifENwM/QJDChFKEz8CkgGpAa4DkQLzAVczFrwBauACxALBAl2oAR+8AU9UTwZBRilmATcYBkKWAZYBVzLlCqIC+QJHCg1OFTcCmgGRAZYD/QHTAVE3GKgBYsQCrALtAmu8ARvgAUtkUQRFRi1qBz8YDki+AZgBazK3Dh7pBgChAWgAAGwpiAE5OR0KH1cAzwkAxQs6/QgAuQFyAAB0K5wBP0EfDh9bAJcMAA=="],"第":[1000,"DgsKCwsLDBMKBwQEHQQNsRuUDAAARBdoK3gvLRcOH1cAlwsAATz5BwCDDGYAAGgpjAE9PRsOH1cA1wkAATrtBgC1CBWwARfQAUNYSQJBRidqAzsYCj6iAYQBXypx1AEKD0IVQwJ6iQHSAu8BtwFNPxKMAWL4AaACUZwBjwqLArABH8wBSVBNBkFGJ2YDOxoGQJ4BkAFbLrkB1gEOD0oVQwKaAakBvgOXAvMBWzMWgAFI+AHGAeAB6AFNfOUBhwdnACUKDi86hwFGhwEbMSkAgwFBlwJwLA6EARo1BF9DFCIwaDR4LG4NLL0KmQOyArsB1gejAssEWSci0AJC2AS0AfQD1AGxAW61AgAtyQQABXYhYwArAAHMCYkCAI0K2QQBOZ8VAB06tROwAgE7wxIAITzFEq8ClQFMqQJ3EglKDzsDHqMBigHRAXMnQhW+ARtrAAAcGjArDiIOsgEaXwYFIkgBvAEHrAEFJQAwADgGHQo4GGzCARmWATPaBAE7hxUAIzztEwCNAUq1AnMOCVIVMwMB2wIABUYTYg8rACcAAdQD"],"等":[1000,"DAwLCwoHGQsKCgsLC7EIhAPkASGUAlmMAV8YUzY1dgtHGBY4kgF8vgFwXyjDA5gFiRMAqQFqAABEGWAndC0tEw4dVwDrFQCrAvUD6RYAsQFwAABEGWQpdC0xFQofWwDXGQCvAdACwRgAvQFwAABwK5wBPUUfDh9bALsbAP0MkAT1AhECETYXNwMBuwP/AQC1BR+RAxUGEzoZQwMBxQQAMzpPwgEz0wEJCh4uMisQMhLCARinAQoBHgAAoAEF5AEFxAEFJQBAACgUARrLDd4M9QJJCg1KFT8EmgGXAaoD6wHrAUkzFLwBXuQCngIFO90GAKEBZgAAaCmQATs1GwodVwDDCQCxCzrVCAC1AXAAAHQtnAE/QR0KHV8A6wsAkwkkoAEjuAFPSE0KQUIpagEzGABGigGWAVMsvQqKAvUCRw4NRhU7BI4BgwHuAtUBwwFHNxSYAVqkAooC8QJjuAEb3AFNYFECR0ItagU/GApItgGaAWMy"],"签":[1000,"DQwMDAwKDg0LCgwLDAylGmIAAFAdcC+EATU5FwYPOg8nAN8ZAB88oRYAnwvYBLQBSdgBiQFcewBbRjduATceCkRepAF+mAFDPNEMPw4PShU/AoYBmQHmApUCxwFhPxZgSsAByAGkAeQBQXLTDyHEAUfsAYsBaHkIWUI1YgU/HA5EcqABmgGcAUs86Q2GAgAAbCuQATk9HQ4fVwCPDQAfPL0KAOMCpAOEAUmoA3P4A1eQBDXtAQkHF2INigE7Eye6Ah7iBH6CBLQBrwF0cQTOAWWyBMEBygWXAasDKyMeiAM+lAW2AfQD1gGZAWy1A0kODVIRhQrUAwAARBtkKXgvLRcKH1sA2woAATrBBwC3C2gAAGgpjAE9PRkOH1sAvwkAATrZBgDhBxXIASvoAWdoZQBTRjVyA0MaBDxmggGSAXhLKrkB3AEKD0oVPwB6ec4C1QGzAUU7FogBWPgBhgJRjAG7C5cCtAEp0AFhVFsKTUItbgE7GgQ2UnZ2bkMm+QLiAQ4PRhNDArYBvwHyA8MCjwJlOxaQAVKkAtwBhAKEAlmKAQ=="],"算":[1000,"DgQEBA0NCwsKCgsLCxALzQfGB5kQAAE7lxAAAZUBiRAAATmHEAABmQGJEAABO4cQAG+uBQFCAQCZAkHtDgABOYMPAAGjBQAFOhViDzMAKwCJEIoGJwCRAVC9AnkOCVYVOwUB/QQABU4RXg8rACMAqxV/rRgAvQF0AABIG2gpcC81FwofWwCvGwCBBawL7QJFChFKEz8CmgGXAa4D7QHvAUk3FsQBXOgCoAIpKYEHAKUBZgAAaCmMATs5GwofVwDrCQDJCzzNBwCxAXAAAHQtoAE/PR0OH1cA4woAzwgulAEfpAFDPEMKN0YhYgIvFgY2cn5DKP0J7gHpAkMGDUoVQwKGAXfyAsMBuwE9NxiUAVCkAvABiQJVpAEXwAFDUEMKOz4lagE3Fg44kgGAAUcm5wjPB/kCFQYTOhlDAxJXOo0BlgF1pgJd8gNL+wIfHyqcAyzcA2jkAYgBTLIBqQhwjQMVAhNCG0cDAfcDAAc+E1oNLwAvAA=="],"类":[1000,"CQ0LEQ4LCg0MC+EZ+gsSDVYJNwZeK/YBb5ICb4cBL1cAaDrwAZwB5AGcAVFCqwUWAhM+GUMDAc8GAAc6E2IPMwAzAAHEB+EC/QcCE0IZQwMWbVq7AdIBnwGSA4kBjgVx7wMvHyq4AzbIBHrkAowBuAGkAUjCAQ1yoQLLAWhx2AKlAcwDdagEScECEwcVUgVuPRMvngMu8gSYAboD8AGHAawBtQuQAQAASBtsLXwzMRcOH1sAvxsAIzytGACLCtAFngK3AZYHnwKjBFsjIrQCRKwEtAHUA84BnQFssQIAUVuUAy2oBGfQAmmcAV0IRWYbVwxiLLICcOoCcvICZJsBJN8J8gPoAR+YAlGYAVckTy4xbg1DFCYyqgF2zgFoWyTtFO8BAABEG2wreC8xGQ4fVwDDGgAfPLkXAA=="],"精":[1000,"DgoKCg0EBAcLDAoKCwsbtQ20C5EMAK0BcAAAcCucAT89Hw4fVwD/DgANlwG1CwCpAWoAAHAplAE9PR0KH1cAlw4AtwGnAeUNALEBcAAAcCucAT89HQofVwDXEAD5AZ8BAUABAI0CP/UJAAE5iwoAAdUGAAM6FVoRMwAnAGHYA50LAAE5mwsAAbQCnQsAATubCwCVBIYJjQMVAhNCHUcDAc0E+wEAtw2iBfkCFQITMhlHAwGvDQAJNhVaETMALwDRAcIH0AEr/AFhgAFfEE06L2oFPxgaNooBeKYBdE8qlwa2AZUIAK0BbAAAaCuYAT1BHQ4fWwDzCgCZBDyZAgABH27pAbIDmQOvAqEBNxiUAXD0AY4CtAGgAosDtgWkAVOcAZcBGHlCS3YLPyQIPi6QAUaMASc4+QggiQM9Dg9CFz8CUl/OAckBa0lDDjxaePwBgQ/xBCcAgQFSzQJ9DgtWFTsFAbEFADEyTa4BL7cBCQYeIjAjECoQngEYgwEGASIAAHwDqAEHmAEDJQA0ACgUARY="],"系":[1000,"CRYaGAoJDwwNDdEQGAAxOk2qATG3AQcCHB4uJxAmEJoBGIcBCAEcAAB4A6gBA5QBAx0AOAAkEgEQAdYEjQIAmQi8BBYNggEHVx6BAQaKATGeA332A4MBogSDAa4EdYcCLwEQiQEACjtKRS8HpwGmAQAAbAopBuQBKoAEfIQEkgHcA5gBiAOOAYUBOrsFPg4Pdg9fGHUIXimiAl/SAmPmAl2vASEBFpEBAAo7RkcrCacBpAEAAFAIFQaYASC4AmasAnb8AXRNKOsJ2Qa0AQK0BAzMBRS0BhaxAwwJI8IDHcYKSbcGI0mUBJgBAPQDCPQEFNUCCAEj9gETqgZB1wMd7RTSBBoLbgJLEKICF8YFLYYGI54GGf8CBQso9AIQpAY2lAZCrAVG+QEixwSBBrgCJ5wDa/ABb1xlGkdqF1MUPkqmAp4B3gKKAZ8BLqcImQQSDToLQwZ2ReICoQGiA5MB3wE5Jxq8AUbsArgBtALAAWFQ3QoPzAI3vAN//AF/YGsaSW4VVxYyPsoBgAGKAoABmgJwfyo="],"素":[1000,"DBYZGAoJDQ0MCgsKB8kQDAAxLkmeASmfAQkCGhYsIw4iDnoUbwYBHgAAYAOEAQN4AxkALAAgEAESAZQDgQIApQfcAhYLegdbHokBBK4BKY4EY/YEY5YFW7cCHwEOgQEADj1iPysHf6IBAABkBiEE4AEa6ANM6ANewANg9AJcfSb7BAgODXYNWxp9Bl4XjgI1wgIx0gItnwEPARR5AA43TjsrB3uWAQAASAYZAowBELACOKACRvABRE0a3wmzBLQBALQECtQFDLwGFLkDCAElygMbzgpBuwYhXZ4DpAECpAQMrAUW7QIKASOWAhfyBkH/AxnlBcEDEg0+BTsKggE1+gJnsgNd3wEhJx7AAS6IA4AB1AKIAWk+qQkdzAIVzANJmAJbgAFVAEViIVMKSjD2AV6iAl6qAlCDARrNArADkAIf5AJXyAFfSFcePWYXSxQyPPYBhAGmAnaDASbFA9IFAABwKZQBOT0dCh9XANsVAB88+RIA2QNvAABIG2grfDExFw4fVwCDGwAjOv0XACG8BAAAeCugAUFBHQofWwCDGAAjOoEVANcGrAECEz4bTwUB4QT/AQABrgU="],"紧":[1000,"DQsNDAQLFhkYCgkNDAzlBqoMAhM+HU8DAY0EAAc+F1oPMwAjAAGKBaUMG5gBjQGEBM8BtAV/mQMVARVKCXI7EyuSAyryBKABugP2AY8BrAG1CRixAVChAoEBJhN/A4oCzQGyB4kCmwU7GyDQBFDgBp4CzQHQAY0BAAE74wwAIzxPTgITPhtPAwHtBAAFPhdeES8AKwAB6AWVB4ENAC8uR54BK58BBwIYGiwfDiIOfhRrCAEcAABgA4QBAXgDGQAsACAQARABmAOBAgCJCPICGg16BVcegQECsgErlgRtggVvpgVluwIlARCBAQAOPVo9MwmDAaQBAABoBiEC5AEc8ANW9ANmzANogANkgQEqrwUMDg12D1sadQZWG5YCQ8oCQdoCPacBEwMUgQEADjlWPScHe5gBAABMBhUClAEWtAJIqAJW+AFSTR7vCdMEqAEAlAQGqAUOhAYSmQMIBSWmAxv6CUWHBh9JlgOcAQKQBA6MBRjVAgwJI4oCF84GQ+MDH7UFswMSDT4FOwh+MfICY64DWdsBHSMeuAEsgAN61AKGAWE48QkryAIRvANJlAJbfFcERV4fVwxePt4CggGSA26nASSpAawDiAId5AJXzAFdTFcSPWYXSxQyPPoBggGqAnSHASY="],"紫":[1000,"DhYYGAoJDAwNCgcHDR8MzRAMAC86S6YBL7MBBwIaIi4jECYOmgEYgwEIARoAAHgDoAEBmAEDHQA4ACQQARABmAOFAgD5BuACFgt+B1MegQECpgEnigRp8gRpjgVhswIhAxCJAQAKO0ZDMwejAaQBAABoBCEElAIi5ARuzASAAfADgAGdATD7AyYOD3YNWxp9BGIZogI91gI/6gI1qwETARaFAQAKNUI/IwubAZgBAABIBhkEmAESwAJEtAJOgAJOUR63Ct8ErAECqAQMtAUSnAYYoQMKBSW2AxmiCkmXBiOBAZoDjAEA6AMG4AQOxQIIBSfyAQ+SBjXHAxXJDN0CuAIdqANV+AFfZFkSQWoZUxBWPLYChgHiAniXASjpAYQDnAIl8AJdzAFfUFUePWYRTxI+OIIChAGqAnyDASqPCK0DEg0+CT8KggE1/gJrwgNb5wEdJxrIATCUA37YAooBbT6xBL4JAABkKYQBOzUdCh9bALMFAAE66QIAzwVyAhM2F0MDAdcD7wETAa4E5Qd6AhVGG0sDAbUE+wETAZQFmRPXARYNXgdHDHYh0gJH/gI/uwEXFyKkASLgAmKsAmpdLJMFWAonbwUBlQQAFzwRbQCNAwCEAQDMAQIpAjgCGRQYFDh2IUI1AA3RAUAJLBUBEwAdbh/CAgu3AgCrAwCaAQCiARY6OAEwAfAEqxCjBawBBtAEJugFNJEDHA0hmgIlpgZnqwQ9ChM2FRcD"],"累":[1000,"DRYZFwoJDQwMBA0EBA3JEBoAMTZPqgEvswEHAhwiMCMOJhCaARaDAQoBHAAAeAOgAQWYAQMdADgAIBABEgGeA4kCALUH3gIWDX4DUyCBAQKqASuaBGmGBWuqBV/DAiMBEIkBABJBXkMzB4MBrAEAAGwEIQTkAR70A1L0A2TMA2r8AmKBASzfBA0SD3IRXxp5Bn4dqgNF2gM/3wEVARaRAQAOPU5DLwuTAaYBAABIBh0CkAEOuAI2qAJE+AFETRiHCq8EtAEBuAQGyAUMrAYSpQMKBSfOAx2+Cj+rBh2JAaoDkAEB6AME4AQIuQIEBR/yAROKBjXDAxWxBccDEg0+BzsKggEz/gJvtgNh2wEhKxzEATCIA4QB1AKOAWk+xQoVzAIVxANPmAJfdFsCQ2YfVwxeQN4ChgGKA3SrASblAZQDmAIj8AJb0AFdTFMaO2YTTxBCOIYChAGqAnh/KJsEwAcBsQT/AQABsgSFCQCVAVDFAnsSC1oTOwcBlQQABUoVYg0vACMAAZQFgQGNBAE7vxIAATzBEogCATu/EgABPHGBAwAHQhNeDzMAKwABtAUBQAEAmQI/wREAATvTEQA="],"纠":[1000,"CQ0ICQsYGAsJCrkR9ApBEwGTB78BKWk0MD9SVysNzwGaAUQaKBwBGgHaBokDTAIROhc7BQFRiwIAAXYBIjuFCHwQrANIqARinQI0FR2+ATWWBbkBhwNhgQyeCgYTOhtPBQGhDQAHOhVaETMAMwABng6TC8sDEg96C08YbQ5eR7oCuwH2AsMBkgO3Ab8BRQsWoQEADkNiTTcJjwG4AQAAYAodCpgBPtwCvgHMAtgBkALMAVFOU+4BDhFyEV8UcQxGN9IBiQH+AYsBigKBAYMBMQMWoQEADkVaTTsJjwG2AQAAVAoVCmQq2AGKAcQBngGkAZgBLTqbBvsLkAEM8AM85ARSvQIsCRvmATuOBZcBqwNVGik7CY8B0gSIAQbQAx7EBCixAhQJIcoBH84Fc6sDOY8BrgVoANgCBrQDBuEBBgUfYg22Aiv+AjPPARc="],"约":[1000,"CQwgBAwYGAsJCaUVygwKDUoZQwKmAfkB4gOvA6MCjwE7EpABcJgCpALoAc4CTawBwQj3AqEBVrkCgQEWDVINQwMKlwIqtwNCwQJqyQFHJ04x5gEthwEAACAaMisSJhDSARxvCgUmVAPQAQu8AQcpAEAAPA4hEFAmaL4CPJoEEewCjQEAATuPCwA9PAH1AtwBPYgCgQF8dwxfRjt2B0ceDkh+mgGuAZgBVzbDAqoCFhF6C1MacQxeTbYCwQH2AskBkgO/Ab8BSQcUnQEADkFaTzsJjwG4AQAAYAodCpwBQtgCxgHIAuABjALWAVFQO/IBDhF2E1sScRBKPd4BlwGKApsBkgKRAYcBNwMWmQEADkNaTTcLjwG4AQAAWAoRCGww4AGaAdQBrgGwAaYBLT6/BqUMmAEOiARA/ARa0QIyER3uAT2iBaEBxwNdEiM/DbcB2gSIAQjYAxrYBCi5AhQNH9YBH+IFc7cDOYMBoAVkANACBpwDCN0BBgUhigETjgRLpwIj"],"纯":[1000,"CwQICwsiCxgXCwkJ3RqCBAE5owwAATrVAc4EAhE2FzcFAVH3AQABdgEivQFrPRMBnQQdAF9BtwJcIBB0IC0GO0UBqASRDqoDAABEG2grdDExFw4fVwD7EAAfPP0NALMDwgICEz4dSwUB8QsAIUAbYQClAgBoAJgBAikCHAIcChEKEA4oVDByETY1AA2RAkQLMBkBEwAdbiOeAg+PAgDLAgCOAQCiARw+RgE2AeAMuQm5BAITQhtLAwGTBQAHOhFaDy8ALwABigabDWYSEXYPVxZtDlJH+gGzAbICtwHGAq8BnwFDAxaZAQAOQVpLMwmPAbABAABgDhEGfDyUArYBiALMAdQBxAE5Sgn+AQ4PchVfEm0QTk2KAr8BrgK3AY8BRQcWnQEADkFaTTsHgwGwAQAATAoRCFgssAGMAaQBoAGAAZQBJTqHBfsLfBCoAziEBFCNAioVGb4BN5oEkwHjAlcWIzsNkwHqBHAG+AIa1AMi8QEUDR2mAR3KBG3PAjWDAYIFWACkAgbkAgq1AQYFHXITwgNL8wEj"],"线":[1000,"ChgYCwkJDQwMDB6dDcgJDhF2D1sUbRBaS54CtwHaAsEB8gKxAasBRwsWpQEADkFWSzcLmwGyAQAAWA4dCIwBPLwCvgGwAtIB+AHKAUlOO/QBDhFyE18ScQ5CO8YBlQHuAZcB9gGNAXc1BxadAQAKQ15LNwuLAbQBAABYDBEEXDDEAZYBuAGqAZQBogEpPM8F7QuMARDkAz7QBE6pAi4RG94BO/IElwGjA1USKT8JjwHOBHQGnAMaiAQgjQISDR22AR2GBWv3AjOHAfIEYAC8AgKIAwbNAQIFH4YBEfIDQ48CHZ0amwISDUoJRwiaAr0BqgWVAo4GwQHDA0MbIpwDVtgF3gHwBLACgQLOAd0B4AEAAFAXeCGMASk1EQIPLhUnAZMRnwErOPUNggEBhgQAAFAXfCOEASk5EwIRNhMjAZsPdSs2+Qte6wOkA9wBE4wCQ4QBTRxFNjNuC0MUIiyOAWS2AVhTHCMsAhM+HUsFAvUBTNcD4AGdA5wDuwLJAls0EzwEHRwgJmiEASVANQM/rwJgNSQzGxEiF3IHkgEWngEmSxjmAm7KA+AChgLIA2acBAGoAg=="],"细":[1000,"CRYEBAQYFwwJCcENmgylAj3FCgCNAVS1AnkWC04TRwMB3wsABToVXhE7ACMAAZwMhwsAAYcMAAluIVsAJwAB8AypCA0BiQvjAQABigvxB+kKATvDDQABPLEN2gUBO78NAAE8mwHuAg4Rdg1bFnEOWkeKArEBxgK9Ad4CrQGnAUUHFp0BABJBVkk3CY8BsgEAAFwKGQiIATyoArYBnALQAeQBxAFFShP+AQ4RchVjEnEOVkmOAsEBvgK5AZsBRQMYmQEACkFeSzMLhwGyAQAAUAoNBlwuuAGKAawBoAGMAZYBLTqrBf0LgAEQsAM+mARSkQIsERvGATmqBJcB7wJVAhEuHRsFlwHuBHQGlAMa/AMmiQIWCR26ASHyBG/vAjV/gAVcALgCBvwCCsEBCAkhggER2gNNhwIf"],"终":[1000,"Cw0MCwwOBBgXDAkJ5Q6aAoADI5gEVdwCWbwBV0BJJjFmD0MMZjSOA4oBigSQAasCPrkFygoKDUYVPwCqAdMB7gPhApcCczsWmAFYmALyAfQBnAJNlgFlnwiUAh3YAk+0AVMsSS41bg1HEkI21gKkAesBRKsB5AWAAusBlAfrArEFZQcTUgt2NRMxqgNa+gTwAb4DqAKnAaoBmQmAAbUBVKUChQEWDUoHSwGOApcC9gfDA/cFgwEnILgDYtQFmAKMBNYClQG6AWUAATnnCQA5OvsDuQESE3INWxZtDk5HggKzAbYCuwHOAqsBmwFDCxahAQAOQ15LMwmTAbQBAABcDBkIfDyUArYBjALMAdgBxAE9SkOAAg4RchVbEm0QUkv6AcEBpgK3AYsBQwcWoQEADkNaSzsNhwG0AQAAUAwRBlAupAGKAZwBoAF4lgEhON8E+wt8EKADOogETo0CKhEZugE5lgSTAeMCWQYRLhkXBXfsBHAGgAMc4AMk+QESCRumAR/WBG/XAjWHAYQFWAC0AgbwAgrBAQYFHXoT1gNL+wEj"],"经":[1000,"CwsNEAQEChgYDAkKyRuIAQAARBtsKXQxNRcOH1sApxIAHzylDwCDBrAI4AIb6ANTpAJdiAFZAkNmIVMKUiyGAmK2Ama6AlaHASCFBLYDwQFWqQKHARINTglLAMYBkQHKBJkC1gXvAZ8DVSsegAJI/AO4AcgD1AHsAt4BfWyRAQABOaMMACM66QibBwHHBIcCAQHKBJUGfgAAdCugAUE9Hw4fVwDnDQAfPO0KALsK5AQSD3oJUxhxDF5FsgKzAfICvQGCA60BtwFFCxahAQAORWJNNweLAbgBAABgChUIlAE+2AK2AcAC0gGIAsgBTUo38AEOEXIRWxJtDkY31gGJAYICjQGOAoEBey8HFp0BAApFWk87CY8BuAEAAFQKEQhoLNgBigHMAZ4BoAGYATU4swbxC4wBDNADMMQERK0CJhEb2gE14gSLAZsDTwoTLhcbA4cB4gR4BqgDGogEIpUCEg0btgEfggVt+wI3hwGSBWQA3AIGsAMI5QEEBR1iD7YCKf4CM88BGQ=="],"结":[1000,"ChUEBwoLGBgLCQqdDooFpQJBhQkAgQFOpQJvEgtCDzsDAfEEAAV+H1sAJwABngW/CQABgQUAB2ofYwAjAAHmBZUMkwQBOY8LAAE69QfADAITQhtLBwH/Bf8BAAHMBukGswUAAHgrnAFBQR0OH1cAhw8AHzqJDACxApwEAABEG2wpdDExFQ4fVwCvEQAfPK0OAMsNdxIPdg1XFnEMVkGWAqUBygKxAd4CnwGrAT8HFp0BAA5BXk03CY8BsgEAAFwMGQqIATiwAqoBoALAAegBvAFFRgegAg4RchNbFHEOQjnGAYcB6gGNAfYBhQFzMQcYnQEADkVaSzcLiwG0AQAAVAwRBmAswAGMAbQBngGQAZYBLTrPBfULiAEQzAM6vAROpQIsERvSATnaBJUBiwNXFiU/DZ8B6AR8BqgDHJQEKJkCFg0fvgEflgVzgwM5d4wFYAC8AgaMAwjNAQYFHVIPogIr1gIxuwEX"],"给":[1000,"Cw0NDQwECxgYCwkJvQ9tAAU+E1oRNwArAAGCBgE+AQCVAj2pCgABO7sKAOkIPI0BTrUCeQ4JUhM3AwGDBQADRhFiESsAJwAB+gXXA9wHUFmQAq8B0AKbAfACgQGxASsLF6oBHStT3gFQngPkAc4CigJniAH9ARwOD04RPwSOAosC7gWZA5sDezMc7AFe2AOQAqADzgKZAboBuQbrDAE58woAATrBCO4HAABEG2gncDE1Fw4fWwCrCgAfPLkHAKcJngIOD3YPWxZtEFJHigK3Ab4CvwHWAq8BowFHBxaNAQAOPVJDMweDAaIBAABcChEGiAE+rAK4AZgC0AHoAcQBRUoJngIOEXIXXxRxEEI5ugGPAeoBkwH2AYkBbzUDGJUBAA5BWkkzC4cBrAEAAFAMEQZcMMABjgG0AaYBkAGcAS06kwaTDHgMsAMyqARGoQImER/SAS3GBH+DA00WIzsLL9wEdAaEAxjoAyT9ARQNHa4BH94EbeMCNXeKBVwAsAIG8AIKwQEGBR16E9YDS/8BIw=="],"统":[1000,"DCEPGBcLCQkXDAkMC4kY5AYAEwAfAQsB5wUAEyARQQDJAQBEAGgCGQIUABgIEQoUFjyOARlMNQAJ9QFACSgZARMAGVYl5gER0wEA+wEAdgB+GC44ASoBzgbrA/0BAE8yqwGKAakBhgKhAaIDiwGzAjcnHKgCTPQCtAHQAcYBUMoBAV4B8gGNAgC/BeICEhFyD18UbQ5SR4YCsQG6ArsBygKrAaMBQwMWmQEADj9OSzcJmwGwAQAAXAoVCIABPJwCtAGQAs4B3AHCAUFKB4gCDhFuE2MUcQ5SS5ICxQG6Ar0BjwFFCxadAQAOQVpNNwuHAbIBAABQDhEGWCy4AZABqAGiAYgBnAEtOLMF6wuIAQ60AzigBEqRAioRG8YBObYEjwH7AlMOIUMNa9oEdAaUAxaABCKJAhIJHbYBHYIFae8CM4sB+gRUAKwCAOgCBLkBBAUfdhHKAz/7AR2hE6ICDhFuE2cUdQxmO9oCkQGGA4cBtwEzARadAQAKP0ZLMwurAbABAABQCBUEcCDwAW7kAXy8AXY1LG/6AsABG9wBTWxNCEE+K2oFOxQaLG5ihgFaPyKfBaUGrAEAzAQK2AUSgQMOBSWmAhmaB0ujBCOBCrAD/AE5tAJ7oAF1KGM6PW4NRxgiSrYBoAHqAZQBbzb9BMwCAABEG2wpdDExFw4fVwDnEQAfPOUOAA=="],"缓":[1000,"DwsMDgsKDAsEDQwYFwwKCaUSoggqvQG+AdUCrgKvAroDgwK3AmkrGtQCmAG0A/IC8AGmAynoAeUL3gIOD0YTOwJuW5ICvwF/RTsUNDZ4kgF4ogE1TokDNhoJZgBHEPYBF44FJcYFE9sCAAsm/AEIkAQogAQ0tAM6nQEc/QH7BQAARBtoKXQvMRkOH1cAnxMAHzyhEAAD9AIAAHAtnAE9PR0OH1cA0xAAHzrhDQDrC9gCsAEn0AFVWFEEQTopZgM7FgouZmh6YjsktQU+rAEtxAFhUFcKRUYrZgA7GgZKmgGuAVM8hQjbBgE7mwoAOTxdAZABpQGEBOkBxAWZAZ0DJwcVTgVuOx8tigM8+gS6AcIDlAKDAbwBxQgUqQFOmQJ/IhWDAQDyAf8BogfJAvMFTRcinAVe4AbgArkBgALjDIwFDhF2D1sUbRBOSeoBswGiArsBsgKvAZMBRQsYnQEADkNaSTsLhwG0AQAAWAgVCng8hAK4AfQBzAHIAcQBOUwLggIOEW4VXxJxEE5L9gHDAZoCvQGHAUMHFpkBAA4/VkkzCYcBrAEAAEwKFQZILqQBjAGUAaABfJgBHTjDBP8LeBCMAzzgA1L5ASwZGa4BN+4DkwHHAlcCES4ZGwWXAewEaATcAhawAx7hARIJHWIRwgI7ggNFywEhe/oEVACUAgjQAgylAQYFHWoTogNN5wEf"],"缠":[1000,"DxgXDAkJCw0NBAQEEAwKC7kLuAkSE3YPWxRxDk5F7gGxAaICuQG2AqsBkwFBBxalAQAOP1JLMwufAbABAABYChEKeDyIArIB9AHMAcgBvgE1Sk2QAg4RchVfFG0OTkuGAskBsgLBAZMBRwcYnQEACkFaTTcHiwGsAQAATAwZClAssAGSAagBpAGEAZ4BJTqbBesLbAzoAiywAz7hASQNG5YBL7IDgQGjAkcGEyoZHwVj2gRkBNACEqQDHN0BDgkdjgEZlgRhpwItiwH0BFQBmAIA3AIEsQECBR9uEb4DPecBG8UQ7gW8ARHkAT9kRwhBPituBz8WGjy+AYYBaybBB+MDgQFElQJrDglGDy8DAfkEAAVCEVoRJwAjAAHqBdsI2QUABTITVg0zACcAAYIGAToBAP0BObkJAAE5ywkAqQU6Ae0J4wEAAe4J/QXzBAE5qwoAATqxCrgCATurCgABPN8EsgQBLqkCQS8AAZUEAIMBNpMCogGNAtIC9QGjAmUzFpwCjAGUAsICYOQCAbgBAZgEiRB2AABEG2wpeDExGQYPLg8rAPcQAAE8yQ0ATY0IAABkKZQBN0EbDh9bANsNAB86jQsAjQLbAQAARBdgJ2wrMRUOH1MAkxEAHzytDgA="],"缺":[1000,"DQ4RCAoECQ0ICwoECgyhFbgFNHn8AYUC5APzAY0DXwcVZgV2LRM3hgJS4gLQAeIB5AF65AEfYskByAcCEzodSwMBhwUCqQFmvwKKAp8C4gPvAf8CWS8cxAJgmAPuAdwBkgJcsgIBpgEB1AWlBeEClQFOtQJ3KhmDAQsBtQTvAQABhgW5A4MEAABgKYQBPTUbDh9TAN8OAB86sQwAd+4EATnLCgAjOocNnQl4BJwDGogEJJkCFA0f0gEdpgVh+wIvkQHUBDkPAd8DvwEhZSoUO2JFLwl3lAFEECQYARYBogP5AkoCEUIbQwUBTesBAAF4ASKFDBcCEzYZPwMBxwQABTYPUgsrAC8AAa4FlQG0AgAAbCuUAT89Gw4fVwCTDQAfOrkKAM8C0AMBxQnvAQABxgnpBHAAAGwrnAE/OR0KH1cAwwkAATq9BgD7Av4BBg9CFz8AZq0BwgKvAs8BZzsUZFCoAdQBiAHuAS18"],"罚":[1000,"DAoOCgsEGQsEBA0NBJUGC1wUvAJOhANozQE4JRlWI5YCcdICiQG3AUWBAfoFPREB4wTfAStpMhwrGkVCKSMHqwGiAWAYNBwBFgGoBDE2cUbtAXsWCVIVQwMdEgFV9wEAAZ4Ba/oCtAEZ0AFFYEsEP0ItZgU/FBpAsgGQAVcw3QLtAgE5twYAIzqZGtQCBhM+GUcDAacHADU2T7YBL8MBCQYeLi4rEC4QsgEakwEKAR4AAJABA8gBBbABBSUAOAAsEgEaAeYHnwR7AhNCG0sDAY8FAAU6EVoPLwArAAGCBuUC+AQBoQP3AQABogObBQABoQPzAQABogPpDQCRAVDBAnsSCVoVNwUB9QIAA0oVXg8rACcAAfID/xLhAwADOhNiDzcAIwABigQBQgEAnQJB3RMAATn7EwDhE70CATnbFAABOg=="],"羞":[1000,"CwQMDAkMBAsLCwsLuReuAgE57w0AIzqhDqQKCg1KFT8AWjmGAoMBfzNjADwudHZ0eiUwxwsDvAEZ7AFDaE8IRUIrbgdDFA4uamCKAVhDHokOkwiBAUydAncSCToLLwFf4QSDAgBtpgWTBQAOQzKvATq7ATqrARdB8wEAGEI4rgE0vgEwrgERQqEIAAE5swwAIzqpBdgFcp0C3gPzA4YGlwOvBJUBKx7cA5wBrAWiA7AD8gNdkgKlAgD9Co8KAABEG2wrdC8xGQofWwCTGAAfPJEVALcB8AkAAEQbYCl4Ly0VDh9XAI8VAB86lRIA6QL+AgAARBtsKXgvNRkOH1sAhxgAHzyBFQDNAqEDAABEG2grdDExFQofXwDLGgAjOtEXAA=="],"考":[1000,"CBALDx8EBwoLkQ/YBRYnTnlSdyMpKQB/P5MCbCwOhAEaNQZnQyAoTHJEchEihQyKAQAARBloK3QxNRcOH1sA4xAAATy9DQC9BO4FFg1GA0cM6gGXAaoFrQLGBpUCzgflAY8ETxse7ANenAeCAqgGrAKQBcYC4QGgAasChQmdAUypAnkSCU4PPwEadW7FAZYBjwFTH1IZ3gEbhwEAABoeMCsSMhDqARyHAQwFIFwDhAIL4AEHMQA8AEQIJQ44EmyAAVy6AR1uhQEAATm7CwAhOqUCqAkCEzoZQwUBxwSHAgABjgWFB6kBAABsL5gBPzkdCh9bALcQAB881Q0AxQnRAQAASBlkK3AxMRcKH1sAuxsAIzzRGAA="],"者":[1000,"CAcLCw8NDQQE2QyQDYkDEwITNhlDBQHnBIcCAIMIiAPJDQC9AXYAAEgbbCt8MS0VDh9TANsQALsDrQKNGADFAXoAAEgbcC14MzkVDh1bAKcbAIEYigXVAn0WDUoFQw72AZsBsgW7AtoGowLOB/kBnwRXGyL0A2SsB5ICwAbAAqAF0gL7DuMFAUABAJ0CP/kMAAE7kw0AAfcFAAc6E2IRNwAnAOUN4gYnAJEBUMkCew4LWhU/BQHPBQAFShVmEScAJwDfDIwE+Q0AATn3DQABowL5DQABO/cNAA=="],"而":[1000,"Bg0bBwcMCvUFawAJOhVaET8AJwAB4gkBQgEAnQJBzRQAATvnFACZEzyNAVDNAn0OCV4XOwMBzQcAMy5PngExqwEJBiAeNCMQHhCKARxvBAEgAABoAYgBBYQBAx0AMAAgFAEUAZIInwW/CAAHciFfACcAAeYI/QEAlwffCAAFbh9fACcAAYoJ+QEAhQ74AwAATB10LYQBNzUVAg82DysAuxsAIzqBGACfCAc+Q5oBlQGiAYsBRzFbACA0OI4BPJoBETw="],"耗":[1000,"CgwhCgoKCwoMCwvtGYANwQJ/KhuTARa6ASWCBE/CBEGfAhEXIowCIrgEZOADdN8FwwGBAgAAEwAlAQ0B7wkAH0AZbQDFAgBwAKwBAiUCNAIZFAwOKE4wahE0NQARgQJACzAZARUAHW4jqgIPnwIA6wIAkgEApgEcPkIBNr8R6gXBCQCtAXAAAGwrnAE/OR8OHVcAowwAReQCoQgAmQFgAABkJ4gBOTUZDh9TANMKAFPYAt0IAKUBbAAAbCuUAT09HQofVwC3CwDlBPACgQMVBhM2G0cDAbENAAk6FV4PKwAvAEeyB40CAAEfessBxgPhAscCiQEvHKABYogC5AHMAfgB8QIr2AEljAJbgAFZGE02M24JRxgWNo4BdrYBblMo/QXSArkKbpUBggEAAHwjrAEzRRcADzIVHwOzDYsBjwH7ArUMggGZAYIBAAB8JawBMUkZAA82FSMBrw+fAQ=="],"肆":[1000,"DwQECw0KCgoXCQwGCgoKCt0Z4gYBO48LACM81QuuBAE7jwsAIzz9B9wBBhM6G0sFAZkNAAs6F1oRLwAzAAGcDq0F8QGNAUy5AncSC1oTOwUBvwQABUYTWg8rAB8AAbwFqQKZCAAAbCmUAT05GwofWwDDDwAfOvEMAFeUAwAAaCuUATs5GwofVwDPDAAfPPkJALkEoAUAAFwnhAE3NRsOH1cAuxAAHzqZDgDLEr8EDhFuFV8OcRBCP9IBnQHuAZkBbzkDGqEBAAo/Tk8zC6MBtAEAAEwKEQRAJIABdHSEAVx+GS7LA+MDcAiAAx7YAy79ARgJHaoBIcoEd88COd0F3APIAUXwAYcBcHkAW0I5bgM/Hg5Gcp4BlgGaAUs88wTICK0CQS8AAdMG+wEAAdQGgQe/AwAAaCeIATc9HQ4fVwDDBwABPOkEAJEB9AIAAGAnjAE5ORsOH1cAswcAATzZBADdAfwCAABsKZQBPz0bCh9XAI8IAAE6jQUA1QLLBQAAcC2YATtBHw4fVwDzDAAfPIEKAA=="],"能":[1000,"CxcJDA0gDRsgDQQEvQrODA4RchNbFHEMWkGqAqEB2gKdAZ8BOwMYjQEADj9WRTMJgwGoAQAATAoVBGAm0AF4yAGIAZwBhAEpLvMF7QOUAQDwAwTsBA7FAggFH/IBGY4GRccDH6kIhAPcAS2QAmmAAWkUWTo3bgs/GgpAjgGKAcIBfmMu6RKBBxYNXgVHCHon8gJZogNNzwEZGx68ASaEA3TIAnphNI8GTg4rawUB/QQAGTQRcQCBAwCEAQDEAQApAiACHAoRDBgWPIIBJUwxAA3rAUQLMBcBEwAdciO+Ag+3AgCjAwCeAQCiARg6PAEyAeQFxQumBRINXgNHCnoj4gJLjgNHwwEXGyC0ASb0AmbEAnBhLP8O6QSFAVLVAn0SC14VOwMBpwYAMypNmgEvowEHAh4aMh8OIhByGmcGASAAAFwDeAN0AxkALAAgEgEUAewGzQjEBQYpbwUB3wQAFTQPcQD1AgCAAQC8AQIpAiAAIAgNChQUQHgdRjEADdcBRAkwFQEVAB1yI7YCDa8CAJsDAJYBAKIBGDI4ATIBvgWHDN8NAAU6FV4RNwAnAAG2CAFCAQCRAkGtBwABOb8HAMkH2wMBOecIAAE69QiSAgE75wgAATw="],"腊":[1000,"DQQEBwcKCg0NEAQEBBvFDy7dCgABO9sKAAGQA90KAAE52woATbgK/QITAhM2GT8FAa0F/wEA+Qb2Bf0CEwITMhlDBQGtBf8BAN8KvgPtDQCxAXAAAGwrmAE/PR8OH1cA0xAAkwHTArEPAK0BcgAAbC2UAT9BHw4fVwCTEgDNDbcBIwCJAUy1AnUOCVIVMwUB0wUABUoTYhErACMA5wrQBgE8AQCVAjvVCQABOecJAAH3BQADOhVeDzsAJwCXC7QNARQBLKkCPy8AAacEAIEBEqsCTrkCugGpAqcBf0MSiAGsAXCEAxySAwG8AX2qBPUFAAE58wUAAYsD6QUAATnnBQABnQPpBQABOecFAPUE2AcjAH1OuQJ3DglOEzcFAasLADMuTaYBL6sBCQYgHjInDiISigEWdwgBIAAAbAOYAQeIAQEZADgAKBQBFg=="],"自":[1000,"Bg0NBAQEDKUGvgoBQgEApQJB6Q8AATuDEAAB5QoACTYXXhE7ADMA+RDWCycAlQFWyQKBAQ4NWhc/BQHHCgAHRhdmEy8AJwDzD6wI9RAAATnzEAAB9QL1EAABOfMQAAH/AvUQAAE58xAAhQeaDc0DJwYTRhc/AUZB4gGbAXdBTwAoNEiCATSGAQ=="],"至":[1000,"BxgKCw0HCwvhENAKDg96D18YfQpqL8ICcf4CdZIDZ78BJwEWkQEADkVaSzcJjwGyAQAAXAohBpwBJNwCdtAChgGUAoIBWTLnCekDtAEAuAQI0AUSsAYWpQMMBSXGAyG2Ck2vBiWVFs0FAABMHXgtgAE3ORcOH1MAyxsAIzqJGAC7BqgK4AI91AOJAYwChwFscxZPbhdXFjZC5gGOAZ4CigGuAnqHASxr4wMCE0YbRwUBkQaPAgAB4AbdCckBAABMHXQthAE1NRUKH1sA2xUAHzqhEgDZA/IIAABIHXgtgAEzORkOH1sAjxoAIzzdFgA="],"致":[1000,"CxcJCwwLDgsMBwsM3QncCg4PchNfEHEOTj2CAp0BogKXAYsBOQMYnQEADj9aSzsJgwGwAQAATAgRBlAkrAFynAGEAXx+JTDLBNkDjAEE6AMU3AQauQIQCSHqAR32BVu/Aym5GPIDAABIG2greDMxFQofWwDHCwABPJ0IAOsDjAMKEUIXQwF6gQKWA7cDkwKXATsShAF25AGoAqwB0gIxrgHFCL0DOu0B+gGZA64D2wKSBZkCzwNpIxqQBKABmAWYA9wC8gM5pAL7BhFEzQHwAfcC+AK/ApwEgQL1AlkLEVoFfjEfK8IDigGqBI4DsgLyA0+WAoMQqwikAQrUBDb4BUqVAygJIaICM7oGiwGrBFMaJ0MJrQjKCsgBL+gBZ3BlBFNCM24JPxwCPmaCAZoBelcqA5UDAhU+G0sDAZEF/wEdAfoF1QWfAQAARBlsKXQzMRUOH1cAxwwAHzzFCQCVAoAIAABIF2grdDExFQIPNg8rAOcNAB865QoA"],"舌":[1000,"Bg0NBAsHD7kG2AQBQgEAnQJBmQ8AATmrDwABhwUAB0ITYhEzACsApRDwBScAmQFSyQJ9DgteFTsFAeEEAAVOE2IPKwArAMcPvAHpEAABO+cQAMMFpAjVFwDNAYIBAABMH3QthAE1NRkOHVsAhxsA1QzaA4kCHAGnBwAAdgBnACcAvQnaCL0CkwEaDWoCTxD6ARv6BDe6BTHWBSPbAgcPJNQCFNAFQrwFTNgEVA=="],"舍":[1000,"BxwEDQ0EDAulEJQMjgFdqgO/AfoDuQGiBJsBkwI5Gx74AT6IBLwB3APWAeQC2gFRWukDNQYRSg9LA4gBTfwCjwHAA3vsA2v5ASkHH1oJggE/EyW2AkbKBMIB2gPmAcUG7QoBO5cQAAE8rQ6uA5UBVM0CfRINXhM7BwHpAwAFShNmDycAKwAB6ATPDccEAAVCE2IPNwAjAAHyBAFCAQCZAkHtDgABOf8OAOEHjgUB7wSLAgAB8ASJC7kBAABEGWwnfDMtFQIPNg8nAO8XACM64RQA5wOYAwAAPBdkJXArLRUKH1cA0wwAHzzxCQA="],"艮":[1000,"CQ4ICQ0EBAQND40I2AtBEwHVC48CJ2EwGCsiPUYlHweHAZQBaBo8IAEiAYoLAW65AkMvAAF1AACCAQCDAQABdmOJDIABDtwDPtwEVL0CLBEd6gEx9gWjAbsDU/kPhg2ZAVjlAocBFgtqF0MFAfcFAAdKFWIPLwAnAAGAB4kB4wUBOaMQAAE6pRDyAgE5oxAAATqdEPICATmbEAABOuUUxwcWDT4DPwqCASf6AmGaA1vHASUrGKgBNvgChgHUAoYBaTTnClhopwHsAoUC8APFAfAEhQHtAiUHFVYFggE5Gy/aAja2BKABtgPeAbYCpAJfugE="],"艰":[1000,"DA0IBAoMDQ0EBBANBK0Pwgs9EQHLC+8BI2EuHD9eRS8LhwGQAWAYLB4BIgH+CgGSAbUCSzMAAXUAAHoAgwEAAXbZDAABOcsLAAE61wGZDFgOvAIwhANEyQEiFR1WF54CU9YCX7sBMfUOxgUeFU8QSh2CAlWuAlOPAR8XFmwu+AF+3AF6PSjjB5IBcMMBlAPNAsQE8QHxAj0DE0YFejsXK+YCVP4DjALSAvACX+YBwQbSBZEBUr0CfQ4JXhU7BQHJBQAFRhVaES8AIwABygaVAdUCATvPCwABPMkL5wIBO8sLAAE8xwXKBJ0BVqkCiQEeE3cFMssBpgGZA54CgwPCA88C0wJ/MxSIAoYB/ALeAvwBkAOYAaoDLdYB9wa9AvACnQHkA6MCkALxAWS7ASJvdh1XJiZu2gGCAqYCiALKAvIBlwFg2QjMAgE1mwkAHzY="],"色":[1000,"CQ4EBBwNBAQOCZUSrAsvAK0BVrECjQEiDXsDSivKAW/iAWtrJUcATDCkAY4BjAGKAZ8IMO0JAAE5swoAtQWtAoECAAGJBP8BAI8J4QKFAgABZwA71AEjxQEAwQwA0AEAxAEWMSgYGERiQHYVMjkABbUCZA1QEQEVAB+KAS/qAhvTAgC/DADmAQCuAiaaAWABVsES0AcnAJkBUMkCexILXhc3BQGlBAAFThNiES8AJwDHEagF8RIAATnvEgABrQPxEgABOe8SAOED9gilAzUKET4LTwKKAYcBqgOlAo4EgwKbAlcvGLQBSNwCxgG0At4B+AHqAYMC5QMBiwcAAHIAZwAnAAGaBzko/QE1"],"节":[1000,"BAcdBCn5DnEACXofZwAvAAHoCJUCAM0IGpUBULUCfxIJRg07AwLRASalAkqxAUchQiHKASFzAAAeFjQrECIQygEaZwoBIEwDyAEJsAEDJQBcACESQCIw2gIFqgKVAQABO7sVACM8sQaiAwGWApEDEwITOhtLAwHNAdkHAAGWApkDEwITPhtHAwHNAaEEAMUBggEAAEwdcDF4NS0XCh9bANsHAAHdAQAFOhViDzsALwABigLXBwAB5wEAB0YRXg0zACcAAZACmwgAGzw="],"芒":[1000,"BQsLCykMqQikBj0RAbkGJQBzS88CZiQQeCI1CjtHAb4G2RKXBQAASBtwK3gzNRcOH1cAyxMAATqVEADvCf4ItAEh1AFRWFMGRUYpdgNDGBJEmgGeAVM2ywT+AQGMApUDEwITPhtHAwHDAekIAAGMApkDEwITPhtLAwHDAd0DAMEBgAEAAEgdcC90NS0VCh9XAI8HAAHRAQAHNhNeCz8BLwAB/AHnCAAB2wEACUIRYgk3ACcAAYICwwcAGzrlGckDAABMHXAtfDEtGQIPMg8rAJcbACM89RcA"],"花":[1000,"BSALDA0ptRCECYUDFQIROh1DAwHvBwAfTBuJAQC5AwCcAQDYAQQ1AjwCHRwYGkiuASVkNQANtwJICzAbARMAHX4l6gIP1wIA1wMAqgEAtgEcRkQBOI8J8AVVNLECOxYbYwUB7QYAA0IPXg0vADMAgQK0CoUDUw4PThNDBO4B6QGSBfcC6wJzLxTIAVyQA4AC6AK2Av0QHMECfxYNRgM/DKICpQGeBZECwgXRAdcCQyMgtAJUoAX4AYQFtgLnFcIE3QgAAe4BkQMTAhM+G0sFAaMB9QYAAe4BmQMTAhM+G0sFAaMB2QQAvQF6AABIHWgrfDMxFwodXwCDCAABpQEABToRWg8/AS8AAdAB8wYAAa0BAAk+D2ILLwArAAHUAcMIAA=="],"苍":[1000,"BiMdBA0NJ/EHoAYZEK0CQTMAAZcFABUsFXwJhQEA9QUAiAIA7AICSQQ4AjQODRAkHkyIASVkOQAJlQJUCzwXARUAG1Ij9gET1gMJ+wIA8wUA2gEA+gEaWkIBQAGwBckMAJEBTKUCdw4JSgs3AwaBASKzAUJpPxc+G64BFWsAABoWKicOHg6uARhXAgEkRAGsAQWcAQUlAEwAIRAoEizKAQ20AYUBAAE5ywwAATr5BoQEsAFv0ASvAcgFc+0CFwMTTgd2PRct5gIqggWWAfYD1gGnAYoBiQIEDg0+CUMMvgF31gTrAe4FwwGjAzsfHvgCTrAF4AGsBIQCoQGCAe8FYAH0AZEDEwITPhtHAwGrAYkJAAH0AZkDEwITPhtLAwGrAdUDAMEBegAASB1sK3QzLRUKH1cAgwcAAa8BAAt2G18ALwAB2AGHCQABuQEADYYBF08AKwAB4AG3BwAbOg=="],"苦":[1000,"BgcEDQ0LKcUO9gmFAw8CEzIZQwUBlwWHAgDDB+EDoREAATmfEQB7vAQBPgEAnQI9nRAAATu3EAAB8QQABT4TXg83ACcAmRHYBScAlQFQwQJ7DgtaFTsFAccEAAVOFV4RLwAjAOsV0AidGADFAXoAAEgddCt8MzEXDh9bALcbAC+SBKEIAAH2AZEDEwITOhtLBQGrAe0HAAH2AZEDEwITOhtLBQGrAZkEAMEBfAAATB1oLXwzLRUKH1sAywcAAbMBAAM6E1oNPwErAAHcAesHAAG7AQAHPhFmCy8AKwAB4gGDCAA="],"范":[1000,"BwQoDAsiGyjVDp4I3QoAATvbCgD7CqsFJAAoCCEaHBQwIlhGsAGKAbAC8gHxAbwBQQsyNZ4BlQGmAZ0BlgGTAWprExUiJy5LAR8AIzRLNF8HQQI1bj9jAC4AQiwLKCiEASKiAUMUJgxWCjsCASwAAEwAXABJ6gbMAQmEAjOIAUUgQyozag1HEB4qjgFYsgFMWxqnAp0CzAEJhAIzhAFFHEUyMWoNRxImQvoBgAGDASS9DMABAUABBL0CQzMAAc0HACNYGakBAL0EAMgBAJwCAj0CLAQsChEOHBZEggElVjUACfUBVAs0GQETABlOH8oBFYYDB7cCAMsEAr4BANYBGlJGATyRCugHIwCFAVLRAn8OCVoVOwMBswMAMTZNrgExtwEHBh4iMisQJhCiARqDAQYBIAAAfAOsAQegAQMlADQAIBQBFKMW9AaZCAAB8AGRAxECEzobSwUBpwHBBwAB8AGRAxECEzobSwUBpwGZBADFAXgAAEQZbC14NS0TCh1bAMcHAAGvAQAJdhtfASsAAdgBvwcAAbkBAAc6D2IJNwArAAHcAfsHAA=="],"获":[1000,"CAwKIAsOEAsp2Qy4CA4LVgs/CooCnQGaBe8BvwJHJyC4ATqcA6wBjAPYAaEBeAmpBH5V5gKnAZ4DkwHfATUfIMQBPvwCsAG8As4BZW7XBJoD2AJd+ALtAZgBkwIFmQEIYSK/AVqhAVc1akGnAgAAPEsYJgyqAR5rCgEgAABwA6QBB6gBAz0AUAAlGjQgPHwYngEBUgCOAWL8AaYC6gGbAmjlEhW4ARHYATdsPwQ3OiVmBTcUKjLCAXRfJocB2wI0lQHIAfMBqALBAYgDkQHxATMHE7IBCUtj2gFCygKsAe4B3AGaAZQCK6oBvQHmAgovgwEHCrMBKrECggGBApoC1QHmA7MB/wJJLyLAAlKgA7wB7AHcAWyGAiS6AgW8AakI6wEAAEQdcCt8MzEXDh9XAJ8RAB86hQ4Auw+kBQHuAY0DFQITPhtLAwGjAZ0HAAHuAZUDFQITOhtLAwGjAbkEAL0BegAASB1sLXgxLRcKH1sA4wcAAaMBAAU2E14JPwEvAAHKAZsHAAGrAQAHPhFiCS8AJwAB0AGfCAAbPA=="],"萃":[1000,"CQsLDAwMDQsLJ+UNrgqwAQ/EATlMPwY9SiNyAzsYBjaKAXBPJJEElQYCEzYXQwMBxwQABT4VYg8vADMAAbgFhQaGAvABFbQCR6gBUTBPJjdqEUsUJja6AWzuAWBrIKEDigEODTYLRwJmZYID0QGLAj0fHowBNOABlgGcAaQBKUrvC8sB0AEThAJBhAFLHEUyL2oLPxYaLo4BXrIBVFsaqQOWAQ4NOg1HBE5L+gGlAcoClQHLATMjGKABRJACsgHIAbwBOVTBEoEEAABIG3ArgAEzLRcOH1cA8xsAHzzZGABD1AYAAEgbaCl8MzEVDh9bAL8XAB88uRQAyw7qAgHoAY0DFQITPhtLAwGdAbkIAAHoAY0DFQITOhtPAwGdAf0DAL0BeAAARBtsLXgxLRUKH18AnwcAAZ0BAAlqGWMBKwABxAG3CAABpwEAC34XTwArAAHMAc8HABs6"],"落":[1000,"DCcEBA0EDQ4NJwwMCa0BsAvhCAAB4AGRAxUCEzobTwMBlQHtBgAB4AGZAxUCEz4bSwMBlQHdBAC9AXYAAEgbaCt8My0VCh9bAIcIAAGTAQAJdhtfAS8AAbwB6wYAAZsBAAuGARdLACsAAcABxwgAxQzbCtEKAAE7zwoAAcQD0QoAATnPCgCtCTobAIUBRqECaw4JQhEvAwG9AwAFShFiDycAKwD/B8YJlQkAATnfCQCBCTorALUBUJ0CgwEmE4cBA84C7wH2CPUC9wVhIx7AA1CUBugB7ASeAoMHYoABaZQDqwH8A4cBwARfqQIdAxVKBXI3Fyv6AjqqBbABjgT6AaMBpAF5jgKFAzEKDzoNQwJmX6oCyQHyArEBzwE/MxqoAUawAsYB+AHaAe8LxQYkACgIIRoYEiwmXEysAZIBsAKAAvEBygFBCzY9lgGbAaYBqwGaAZcBbnMTFyInKlEFIQQhME8wYwdBAjdmQWcALgA+MAcoJIYBHqoBQxJGFnMEAS4AAEwAWABBjAfMARP8AT2AAUUcQS4rZg1DEiYojgFYqgFUSyCDApkCzAER/AE7gAFHIEEyLWYNPxQeKI4BWq4BUFMaiQ71AwGNBAAHciVbACcAAcoENSb1ATM="],"蒙":[1000,"DA0NCgocCgoKDg4EJukaxAQSDUIFOwx+He4CR5oDP7sBGysepAEm8AJo0AJqbSznBOEBdG2UA60BjAR1mQIfBxVOB247Ey+KAjbGA5wB1gLUAWOEAcsBhQH2AVOeBZsB7gVz8wIhGyTgAizMBY4B9AS0AdEBYDNM0gE9rgR56gRhpwIfFyaUAijIBHiEBI4BsQFGuwFgmAJTtALjAWTpAT6/AV8xNh/GAR+fAQACHCYmHw4mDLIBFlsKAR5IAcwBBbwBAykAKAAoBhEKQCQomAFGxAHSAcwBuwFW7QNkzgFTrgSBAf4EZc8CHx8ipAM+hAa0AYkCaMECAMEErgIAAGwnkAE5PRsKH1cAxw4AHzztCwC9Bl8AAGwrnAE7QR0OH1sA1xgAIzztFQBxnAOlAVStAo8BEgtGBTsBPifaAWVfIS8QHB48XDxYDR6zFFRAYQ6VAW5jTxc+FaoBBB8iFh5EOEEQbB6MAYwBD1KZFlEBOYcWAAE69QT+AQHGAYUDEQITNh1PAwF9gQcAAcYBjQMRAhM+HUsDAX2lBAC5AXIAAHAtoAE/RR8OH1sAwwcAAW8ACXIVWwErAAGSAf8GAAF3AAuCARVLACcAAZoB9wcAFzw="],"蒿":[1000,"CwsNDQQNDQQNChsm6Q3gCqgBB7wBLVA3AjVCJWYFPxQOLooBYE8cvwGvCgADOhFeDTMAIwABkAMBPAEAiQI7+QcAATuLCAD1BjyNAUitAnEOCU4TNwMB9wEABUYTXg8rACcAAe4CYesBATv/CAABPE+GBAAFPhNmDTMAIwAB6gIBPgEAlQI9yQsAATnbCwC9CjqNAUq1AnEOCVYTMwUB5QEAB0IRZg8rACcAAdwCkQHhAQE78wwAATzzAvcGAAVCE14NMwAnAAHgBQFCAQCZAkGlEwABObsTAKUU7gUAAHArnAE7PR0OH1cAgxoAIzqVFwBPxwSFAVDVAn0OCV4VPwUB2wMAMS5LogEtrwEJAh4iMCMQHgySARxzBgEgAABsAZQBBYgBAx0AMAAkEgESAaIE+w/2BgHQAYUDEwITPh1HAwGFAakJAAHQAYUDEwITOh1PAwGFAekDALUBdAAAeC2gAUE9HQofVwCLBwABfQAJahdfACcAAaABpwkAAYcBAAl+FU8AJwABqAG/BwAbOg=="],"蓝":[1000,"DAsLDAwLCQQGBAQKJukNxgkCEz4dTwMByQQACToTWg0vAC8AAcIF0wJZBhM+HU8DAb0DAAU2FVoNLwArAAGyBIEP6QHAASPkAVVoWQhNQjFqB0MYBjRmco4BaksksQG4AgoNShc/An6tAeoCuQLPAWs7EGRWwAHcAawB+AE5fKUIfQAARBtkK3AxMRcKH1sAswoAATyhBwBvvQSJAUaVAmsKB0IRJwMB1wODAgABnASFAQABOaMTAAE6swFCsQJBMwABmwT7AQABnASRDwABlQT3AQABlgTbBAABlQT3AQABlgTVEIcDAABkKYwBPzUdCh9TAM8bACM6kRkAgxHgCwHQAYEDDwITPh1LAwGJAbUIAAHQAYkDDwITPh1LAwGJAaUEALkBdAAAdC2gAUM9GwofVwDHBwABhQEAB24XVwEvAAGoAbMIAAGLAQALfhVLACMAAa4B+wcAGzo="],"藏":[1000,"FgoLCwoLCAsdDAoEBAoKBAQQCgwKBASRG7gMAABwL5gBQUEdCh9bAJsbAB88pRgA5wOuAQITRhtLAwGVAgAFOhVaCysALwABhgOfBQsCE0IbSwMBywIABzoRWg0vAC8AAbwDpwTrAwYRRhdbBwGjAQoAVgBvAAF2AXapAV0tDwHNAiEAX0WHAl4gDmggKQg7PQHOArEHX4ECRS8AAXUAAGYAZwABdqUBSS0NAfkFIQBbQf8BXBwOaB4tBkM3AfQFuQy2AwIROh1DAwC3ATjlApgBwQKYAoEC2QFTKBMsBBkcIB5MciU2LQMviQJIMSAvGxEmGZIBBK4BMEcg/gFkygKiArYB6gJGoAMD6AHtCKcDDg9GGUMCggGJAsIDkQPeBJUChwNZKx6IBJwB5AWiBJEBlAO/FJUDBm0+7QG+AeEBywFfPyCMAWJ82gEg3gEFZLUEAAE5lwYAIzrlBoACATmfBAABOpkOwQQAAFQleDMxGQofVwDvBwABPMkFAJUB7gYAAFgjdDMxGQofVwDzBwABPNEFAHeFBAGrAr8BAAGsAsEBgAQBiQK/AQABigKrB/QBAS6dAkEvAAHDAwBlFuUBYukB1gHXAbcBWT8WqAF6kAGcAiiqAgGSAQHEA7EUaAAAYCmQATk5HQ4fVwDjFAABOoESAIcJ0QN1Po0CYyIXbwkBgQIABToPSg0jAB8AAe4C3QWuBagBDbgBOTA/Li9mDT8SFiqCAV5HHLcEpQcBOYcHAAE6iQeIAgE5hwcAATo="],"藤":[1000,"EQwMGQsNCwsLDBoKChAEBAQmoRT+AZACE/ACQ9gBUVhLCjdaFUsMRjSOAm62AmCLAR7BBrIBBgtGETsGQiXiAWlrLzMQNChkbFxmHSKvA90DAC8mR4oBJ5MBCQIaHiofDhoOchRfBgEcAABYAXQDbAMVACwAIBABFAHgBOkCEwITNhdHBfMI7wNYDrgCNvgCSskBKBkZfivuAnn3AUsKIzcJ0QmaBmA1vAJn5AJLoQEZARVCBVovFyeWASi6AnD+AYYBU0TvB+EBjAEbnAFBPEEONUIdXgAvGAI2ZnRDJkuQBpwBHawBSURHBjlGI14ANxYCOn6GAUsq1Q0vDg1GETsEWj3WAXdjJz8USDqYAaIBQVSvAiMGEUYXQwJm3QHiAs8C5gPrAbcCSy8amAOMAbQEzgNlzALDCkOFAU7FAnkSC14VPwMB0QgALSZJjgEplwEHAhgaMBsMHhBqEmMGASIAAIwBBaABBSEALAAYEgEUAZYJ0RL5AgAAaCeYATlBGQ4fVwDfEQAfPIEPAE3CAgAAZCWMATU9GQ4fVwDjDwAfOqUNAOsViAIBLJ0CPy8AAeUDAGcW5wFe6QHGAdkBrwFdOxicAXyAAZwCJKwCAZQBAegD+QXXBQE5mwUAATqdBfQCATmDBQABOokF5AIBOYMFAAE6wQWOAgHIAY0DEwITOh1LAwF9xQcAAcgBkQMTAhM+HUcDAX25BAC9AXQAAHQtoAFBPR8KH1cA3wcAAW8AB3YXXwErAAGSAcMHAAF3AAmGARVPACcAAZgBlwgAGzw="],"虎":[1000,"CgQSIwcEDBAPIQv5DIIEiQcAATmHBwCvAToBFAEuuQJBLwABYwAxKnd2feYBe4IDb5sCLR8giAI8yAKGAbQBkAFAjAEBQvUHZicAlQFOnQJ9DgdCDzMDAZEDAA8sDVkAyQIAaACkAQAhAiACGAgNDhQWQIgBIU4xAA3xAUAJJBcBEwAdYiGeAhOLAgDvAgCOAQCOARYuOAEu0wSADZUDEwITPh1LAwGRA4MCALcJKLEWAAE5rxYAzQqcAp0HAMUBegAATB1oK3wzNRUCDzYPKwDbCgCzC6cBARQBMLUCQy8AAaMDAHEi+QF2gwLyAe8B1wFnNxa8AYwBsAG8AjDIAgGgAYUWpgMrAKEBUqUCjQESC0YFOwEqGYoBQ5YBQTsVNwwgIkxcSF7XDDX1AhMCDzoZMwMBtQIAE0ANgQEAiQQApAEAhAICMQJEAhkQFBBAVB00MQANmQFEBzgXAREAF0IbtgER2gIFkwIAlwQArgEArgEWPjQBMqMGlgH1DFKdAXQAAHAlpAE3QRUCDzITIwHfD2M="],"虽":[1000,"CAQVBAwODQ0E8RCOCQGHCYcCAAGICb8HygOpAj3pDAB9TKECbQ4LPhE7AwGbAwAHggEdWwAjAAHKA58NAAHFAwAHch9fACcAAaoElRD7AgE7nw8AATy1Dd0GpAIvgAN10AFzTGMeQ3YVSxY2SoYCngG2ApIBiwE2hxOPAswBAIQFCLAGEqAHFO0DCgUltgITrgYxjggx/wQbDhE2ExsD9QPWAwAFQhNeDzcAIwABwgQBQgEAlQJBwREAATvTEQCZEDyVAVDFAnsSC14TOwUBqwMABUIRZhEnACsAAagEdZEDATm7EgABOg=="],"蛇":[1000,"DQwMDw4gBAcNDQwLBA2ZE4INwAEh2AFVYFUER0Iragc/GgoyXmyCAWBHJIkKzQYiF18SigEzpgNv1gNp1wElJyC8ATSkA4IB+AKOAX1AlwriAyx9crEBUykeD2YRXggXFB4aNDg5FjgWdFBUZAkw/QpVtQFYuQKVARYJRgc3AUop5gFvWyEvDBQiPF48ZA0eqwfxAQYrewUBrwcAHUgZhQEAqQMAmAEA1AECLQIoBCQKDQ4cGkSmASFgMQARqQJECzAXARMAH3oh2gIPywIAzwMAogEAsgEaQkIBNAGWCLEL2gEBOaMMAAE6qwbQAgITRhtLAwHvAucBAAG4A90BnQMB0QQfATEBAdsDAAdqIVsAIwABhgQ1AiMCAdIEuwLHBQADMhNSDzMAHwABgAYBOAEA8QE32QcAATvrBwCpBvUFsAFDxAGBAUxxCllOM2oAOxwAQkaUAW6QATM49wi1AoQBBsQDIrQEMKUCGg0f1gEl1gRnjwM9FiM/CcEJ0gUBObsIAAE6jQfKBIUBRqUCbw4JWhM3AwHnBAAFPhFSDycAHwAB3AU="],"蛊":[1000,"DAgEBAsEBgwHDA0NBMEX6AORAUqtAnMiF3cJAckD+wEAAZYE/wMAAZUE6wEAAZYEswQAAZUE6wEAAZYE0Q/9AgAARBtoK3AzMRcKH1sAnxsAIzqtGACXAfgDATubEgABPI8BQLECPzMAAZUE+wEAAZYEzQ/KA7gCI5gDX+ABXVRTHj1iEUcQNi7uAXbWAn7TATbjAt4FAhE+G0MDAYEHhwIFAdAHpwyvB7wBAPAEBpwGDpgHEOkDDAUpkgQd4go9jwchIiVDA8kE9AIABT4TXg8zACcAAfgDAT4BAJkCPc0QAAE55xAArQ86kQFMvQJ1DgtaEzcFAeECAAVGEWINKwAnAAHYA4UB0QIBO8sRAAE8"],"蛰":[1000,"DQwHDg0NBA0bBBAMGAqRFc4BoAIXgANP3AFZYFMSPV4XTwxKOpYCfMYCcIsBIpMD5AQCEzYXRwMB9QX/AQcBxAafDJMGzAEB8AQGlAYKhAcQ3QMGASmmAhGSBifeByfrBBkOETYTHwPpA+wCAAVCE2IRNwAjAAHOAwE+AQCdAj3REAABO+cQAM0PPJEBTskCeQ4LXhU3BQGZAgAFShNiDysAKwABmANtkwIBOdMRAAE6/QbkBrgCIaQDV/wBV2hRAjtaF08MQiraAVqKAmCOAlBzIL0J6gGRAUyhAncSB0oNNwMCaSzLAZQBkwGNARkkBRwIDQ4wPC1eNQMTuwE8FyQhDxMWJ74BBW8S5gEm2gHAAUKYAgOsAVUAATnLCQAjOsEG3gECETYbQwMKYSK/AWK5AeIBrQH+ApcBswJBLyC8AljYAs4BmAHoASj4AQWCAfsPwwR4CLgDJLQENqkCHhEd3gEn3gRtiwNBChEuFxsDrQfaBQ4pfwcB2QUAMy5HmgEvpwEHAhweLB8SJg6CARZrBgEeAABoA4gBAXwDGQA0ABwQARIBnAbBBKsBAABoK4wBOTkfDh9TAPcKAB88tQgA"],"行":[1000,"Bg4NCwsLF6EJ6An5AmUOD0IJRwZ+W4ID2QHOA9cBgwJTKxigAUq4ArQBnAK+AeQBugE17APpAmcODUIJQwh2R+YCpQGmA50B3wE/Jxy4AUrsAsYBvALIAYMC3QWFAVb9AS8aG1sHAcsHAAVCE1oRNwAvAKEH8gypCwC1AXQAAEgbaCl4MTEVDh9XAK8OAPcBkwOtDgC9AXYAAEQZbCt4MTEXCh1bALcRAJUKKIkCAAG9BwA1OlPOATfbAQkCIDY0Mw4yEtYBGrMBCgEgAAB0A7ABBcABBZwBAyEARAAsFAEY"],"补":[1000,"CA0LCgwIDBAE+RPACOwCNeQDf5wCfXBxEklyGVsWPjzuAYQBpgKCAboCcosBKvkBxAQGFTobTwUBnQ0ABz4ZXg8vADMAAZ4OvwKLBhYLUgc3CuIBcZMCQyscaDDkAZIBZVT/CKYF0AEh/AFTeFkQSUIxcglDGBIyenKiAWZLJu0E4Q0ABzYXYhM/ACsAAbwHiQJ0Q4kBnAIl8AJfzAFhSFUmO2oRSxI+OvoBhAGmAnx/LJkClgS1AVatApMBGglOBUsDigGTAdIDtQLGBJECuwJhMxrUAVCUA9gB3ALuAZAC8gFNbnUAATuvCgAjPA=="],"被":[1000,"DQ8PDgcEBBAMCwgMDgTZEYYHULEBnAKfAqQD5QGYBKcBwQI1BxNWA341HyuqAkbeA8AB6gL6AfIBvAJDwgGdCBitAVShAoUBEg1KCUMBkgHhAfYD/wKiBqEC0wRZJyCMBGbgBbICzAOKA3XoAaEBvgOdAVChAo0BFgdGBTcBPjfSAZcBVy87DhwqSHg8dhEo7wOmAgITRhtHBQHJBf8BAAGWBtUG9QUBO+sLAAE89Qy6AwE79wwAATyTARQBLqkCQS8AAZUDAH0unQKiAaMCxgKTAp8CczcYlAKeAZAC5gJY9AIBtgEBmAOLCcgCvAEn5AFfaFkAST4tbgM7FhY0anKGAW4/KO0I+wUODVINMwZOLb4BWVsjOxpELJwBiAFFSKcDywgAAzYVVhE7ACcAAagH9QFsI1fUASGEAlOIAVMgSS4tYgs7FB4yngFswgFmVyTxAeYDqQFSmQJ/IhV/AXKDAe4CiwLeA/MBowJdMxzoAWSoA4YCxAKeAlWEAa0BAAE55wgAIzo="],"西":[1000,"BR8NBBYL/RPkCwATAB0BDQHNBgAXKBFNAOUBAEgAfAAdAigAGQIoACUGKQARAEALNBMBFQAZXiPuAQvfAQCLAgB+AH4aKjgBLAGwB98EowMAaTrfAa4B0QHmAr8BqwJLMxywAm6sAvwBYJYCAYoBAa4D+QEAoQ2bCwE7vxUAATyfAcoItQJBqRMAhQFWsQJ5EgtKDz8FAeMIAAM6E2YROwAnAAGYCeMTAAH1CAAHciFjACsAAdwJsReQBAAATB10K4QBMzUZDh9bAMsbACM8nRgA"],"要":[1000,"Cg4QDQsNDQQEBAuNCKQCtAQjtAZRtART4AJPqAFDJDU6HX4BQxDyAUbKBYgB9gZ8+wM0AQBcMvQBmAH4AaYB1AGaATkyiQNBDhFWFXMIVRg6KcIBfdYBjQHiAYkBXzOFDawCcosBvgLXAboDnQHOBG/+BUXnAxMPJKwFMtgHogH0BJoCmQHaAakCAL0EgAEAAEQbbCl4MzEVCh9XALcbACM6pRgAhxO4AQAFPhNiDzcAIwABoAQBQgEAnQJBvRIAATvXEgDRETyVAVDFAnsSC14TNwUBjQMABUoRYg8rACcAAYgEmQH1AgE54xMAATr1DfwEAaEF+wEAAaIF0wQAAaEF/wEAAaIF4Q94AABEGXAtfDExFw4fVwCHGwAjOvEXAA=="],"覆":[1000,"EwsEBA0NBAoLDQ0NCg4PBA0NBAStEtYCEhFGDTsGekuqA6EBkwI5JxroAUbwAswBbV6ZBO4IAbcD+wEAAbgD2wQAAbcD9wEAAbgDjQ2/AY0BSrECcw4JUhMzBQHBAQAFShFeESsAJwABugK7ErkCAANCE14NMwAnAAHgAgE+AQCZAj2REwABOacTAKUTnQEBOZcUAAE6yRWIBAAAdC2kAT1FHw4fWwDbGgAjPNUXANsQ2QcOG2cJAf8EAAU+E1oPMwArAAG2BXFMqQSAAQ4PQgk/CHJH0gKjAZYDmQHfATsnGrwBSOgCuAGwAsABWVKxAroBEg06CT8Iaje2An32AnXDASkrHKgBNswCkgGUApoBVUCBCVEGDToLSwBKReIBlwGKAocBlwEvLxJwOsgBnAGoAawBNU6dDBUAAGQliAE3OR0OH1MAgw4ASTzhCgD7Ca8FhAFFlANh8ANDrAQlnQIHARVOB2I5Dy32AhyWBWKKBJwBqwFw3QgwrQFKgQJ3FgtKB0sBzgFv2gSZAe4FWa8DFRskiAMiwAVsqASiAakBal0AATn/CQBtOqEI9gOJAUqpAnEOCU4TMwMBrwIABUYTXg8rACMAAaQDxwiNAwADPhNeDzMAIwABtgMBQAEAjQI/xQkAATnXCQDBCWMBOccKAAE6yQqfAQE5xwoAATo="],"见":[1000,"AyESFe0TmAYCEzoZPwMBnwUAGUQTfQC1AwCgAQDUAQItAiwCHA4NEhggRL4BKXI5AAnfAkQHLBsBEwAfdiPiAhHPAgDXAwCmAQCuARg+PAE0AYQGcYIEAhM+G0MDBo8BHpECaocC4gHzAZoD3QH+BMMBywNTLyL8A270BPoB3AKcApQBtgIY0AIFsgG3CJwCuQJB8Q4AiQFUtQJ3EgtGET8DAbkHAAWCASNjACMAAfQHsw8AAeMHAAlyH2cAKwABxAg="],"观":[1000,"Bg0RBB8SFeUCoAn4Ap0B5AObApAC8QFotwEab3IdUyQqbt4B/gG2AoQCzgLuAZsBXr0HmgKlAVShAocBEgtCCT8DNrcBvgH7ArYC8QLKA8sCxwKHATsaiAKKAYgD2AKQAoIDsAGMAzG+AZkBAAE56wkAIzqpF/8GCidrBQHXAwATKAlFAOUBAFQAcAAVAiwAFRYQFjySARlSOQAN/wE8CxwXAREAF1Yj6gER2wEAlwIAdgB6FCo0ASwBuASRAdgFAhU+G0MDAqEBEqkCUocCsgHpAc4CzQGOBK0BhwNJLyagA1yIBN4BlAKKAmyyAhDoAgHKAdMFogKlAj+FCQCJAVKpAnUSC0oPOwMBvwcABX4hWwAnAAH2B8MJAAHlBwAFaiFfACcAAcQI"],"规":[1000,"CCARDAsKEQ0NlRieBQYnawUBvwQAEygNSQDtAQBUAHgAGQIsAhEWDBAkUiRuETg1AAmNAjwLIBUBEQAVUiHmARHbAQCbAgByAHoWJjABKAGgBaEB6AQCEz4bQwMGsQEezQKGAa0CsgKLArIE5wG/A18vIpADZvQD7gGQApACcLQCFNgCAboB+wy/BYACObQCgQGcAX8kaT5Fcg1HHgpOogGqAfIBnAF/NIkFwAIAAEAZZCVoLS0VCh9XAJsMAB88wQkAZZIEAABsKYwBOTUbCh9TAIMLAB88vQgAZ5QDAhM6HU8DAZsEAqEBOs0CrgHBAsoCmwKPAms3FNQBdoACnAKEAbgCMMICAZwBAeYElROVAZEBTKECdQ4HShEzAwH3BgAFRhVeESsAJwAB7gfjCMUHAAc6FV4PMwArAAH0BwFAAQCRAj+5CQABOcsJAA=="],"解":[1000,"EAcLCgsICgsdBBsEBAQQDwTpCVQABWIdUwAfAAHICNkBAF/eAwoRShc/AoYBtwGaA7UC7wFjNxS8AXbQAuQCYcYBoRWRBwAAZCeQAT05GQ4fUwDjCwABOv0IAO8FzgEOD0IXOwJaf4YC3QGjAUk7EnhawAGGAjmQAeUE3AQ+5QG6A6cCpwNbGxzQAmyoAqQCIb4BnQjFCAAAbCuUAT05HQ4fVwDfDgAfOoUMAKcC0gQCEzYZRwMBzQcABzYVXg8vAC8AAcQIiQXMBI0BSqECcxILRg07AwaFASq3AUpvQxk+Ga4BF1sAABoWMCMOHg6aARZTBgEgQAGcAQWMAQMhAFQAHQ4wFjjMARG8AWUAATu7DAAjPNsC+QKFAVDFAnkSDV4TOwUBnQgAMSpFlgEpmwEHBhgaLB8OIgx6GGsGASIAAGADhAEFeAMZADAAHBQBFAHiCKkBnQUBO6cJAAE8pQnaAgE5lwkAATqZCcQCATmXCQABOn8UASyZAj8rAAGJAwBjGukBUvMBvgHlAacBYTsUkAGGAXiqAiCyAgGSAQGMA/UGxgKdAU6VAoMBEglOBTcAOieiAWm2AWVbI08AQDCIAYQBeIIBISxJAAE77wUAOTw="],"言":[1000,"BwwEDQ0MCgrhDJQNyAEZ5AFNbFMMSUYvcgdDFgYybmqKAV5HIvUK5wwBOccPAAE6pQ7CA5EBUMECew4LVhM3BQHxAwAFThFmEScAKwAB7gTDDdMEAANCFWIRNwAjAAGABQE+AQCdAj2dDgABO7MOAJ0SlggAAEQZcCt8MTUZBg82DysAqxsAIzyVGADLAtUDAAB0LaABP0EbDh9XAKMSAB86nQ8AtQGQAwAAeC2gAT1FHw4fWwCjEgAfPJ0PAA=="],"誉":[1000,"DQsNCg0NBAsKCgoNDAzFDYIJuAEZzAFHWEkGQ0orbgM/GA5AlgGMAVss+QZ6eF20A50BgAR35QEfCxlSDXI5EyviATauA54B4gLIAXdsiwccigGDAb4D5QGiBLcBpwI/JxrwAUqoA7wBzALaAVloGd8KAAU+EWIRMwAjAAHAAwFAAQCVAj+ZDQABOa8NAPELOo0BSrECcQ4JUhMzAwHBAgAFShNeDycAKwABtgN1lwIBOZMOAAE64RLuCgAASBtsKXgzNRcOH1cAtxsAIzypGACbA9MCAABkJZQBNz0bDh9XANsRAB88iQ8AMVsAAGgjkAEzPRsOH1cAnw8AHzzZDACpAV8AAGQjkAE1PRkOH1MAqw8AHzrhDADJBdwICg9SET8EVjHqAXGCAm13L1cAYDrEAZYBtAGcAUFCjwoCxAEn5AFfYF0ATUoxdgNDGgI4XnZ+bEcqrwYN1AEh+AFZdFkIT0IzcgVDGBI2cnSeAWhLJg=="],"计":[1000,"BwsLCg4KDASxG7oIAABIG2wteDE1GQ4fWwCLEgAfPPkOALsDsAUGEzobSwUBnQ0ABz4ZXg8zADMAAZ4Oxw2TDFwWxAJQnANu0QE6IRlWJaICdd4CiwG/AUmJAbIIPREBnwffAStxNhwtHkVCKx8HrwGiAVgYMB4BHAHcBgVGiQFGiQJtDgtWFUcDHRIBYf8BAAGeAcMBlgT0ASusAmmcAWkkVzI7cg1HFiY+sgGMAd4BhgFfLu0DhwQBO8sGACM8"],"认":[1000,"Bw8RCg4KDATtE4wLINsBlAGVA6wC8QLoA7kC9QJ9CxViBX4vHzfKAoQBrgPeAvIBnANuvAMX4AFpngEGvQEe/QJ+7wKuAtcCqgS1ArcDgwE3IogDigHgA74CgALaAmz2AhSGAwHKAZUDEwITNh/fD7kLUB6wAnyEA6QByQFWKRdOMYYCnwHGAsEBtwFhgQG2CD0RAZ8H4wErcTQcLR5FRisfB68BogFgHDAcARwB3AYFRoUBSIkCbw4LVhVDBR0SAV//AQABngGnAZQE4AEnkAJjiAFhGFM2NW4JQxYaOpoBgAG+AXhbKqkDgwQBOeMFACM6"],"讨":[1000,"CAoOCgwEDBkLxQU0TBSkAk7wAmi9ATglGVIh/gFzugKJAasBRZUB0Ag9EQG7B98BKXE0HC0eRUIrHwWzAaIBXBg0HAEcAfgGNWpxRu0BfRYJThNDAxkSAVX7AQABngGPApQE4AEtmAJpiAFnGFU2N3IJQxYaPp4BiAHCAYABVzC1BIcEATmvBgAjOpEM1wHkATmcAoMBiAF9EGc+Q3IJQyAmPHKeAa4BpAF7QKUM6AUGE0IbRwMBhQwANT5VzgE11wELCiAuMjcSOhTSARyrAQoBHgAArAEF7AEH1AEFKQBMADAWARwBxgylBeECAABEHWgrdDMxFw4fVwCXEgAfPJkPAA=="],"议":[1000,"CAwPDAoOCgwE9Q/4DNABPfgBf3hzDFk6OWoHPxwOQoIBmgGqAZQBVzbHAscBXJUC9ALRA7gE9QLoBZUCyQNbDxFWApYBKysprgNmogWoAvYDigPCAuQDT6YCqQ8mBhNKG0cAhgGJA9oE5wSqB60D/wR7JxzkBsgBuAiuBpkB6ATHE/MKVCDQAnqgA6IB3QFYLRleMaICnwHmAr8BywFjiQG2CD0RAaEH3wEpbTQcLR5DQi0fBa8BoAFcGjQeARoB3gY1RnFG6QF9EglOE0MDGRIBVfsBAAGeAdsBlATYASmEAmGAAV8YUTozbgdDFho2igF8sgF4Vyr9A4MEATn3BQAjOg=="],"讯":[1000,"CQchBAoKDgoMBJURZQAHciFnACcAAegMhQIA9QUapQFUxQKJARIHVhVDBQ51Co8CDJUCLIUCWOEBhAGjAWUlIA0cBhEUJDY0bB08NQM3tQI8Lxw/Gw86H8YBImcsmgFCzgH0AWLGAib6AgCSAwnCAaEBAAE5ww4AIzrZCp8EAABoLYgBQTEfCh9TAL8MAB88hQoAtw71BVAYjAJY1AJ2tQE+JRdGI+oBfZ4ClwGfAUuBAcAIPREBqwffAS1tNBwrHkVCKR8JrwGiAWAaMBwBHgHoBgVEiQFGhQJtDgtaFUcFIRIBX/sBAAGeAe8BkgTcASuMAmmIAWEUUzo1bgtDGho4kgGGAboBfFcs7QODBAE7ywUAIzw="],"记":[1000,"CSIEDQQKDgoMBMUNtAcBBLUCQTMAAacGAB9UF6kBAOUEANABAKgCAkECLAQoDBEOHB5MnAElZjUADacCSAs4FwETABlKIdIBEY4DBb8CAO8EAMIBANIBGk5AATwBvAbxDAABOdcLAAE6kQrwBJUBVtECgwESC2IXPwUBwQUABUYVZg8rACcAAcYGoQEAATm7DgAjOrcGhQtMGJwCXOQCfL0BQCUXTinyAX+uApkBpwFRiQHCCDkRAa0H2wErbTIcKx5DQikfCa8BogFcGDQcAR4B6gYFRoEBRokCbQ4LVhVHBR0UAWH3AQABngHTAZ4E8AErpAJnnAFnJFc6OW4LSxgiPK4BiAHOAYABXzCxA48EATvPBQAjPA=="],"论":[1000,"CQwhDg4KDgoMBPEZ6gUaCz4BOw6eAmn6BKkBkwItHx6kATD0AogBgAOkAakBWN8GUAYpdwcBvwYAH1AXnQEAnQQAuAEAjAICOQIsAigKERAYGESUASleMQANkwJMCTQZARMAGUYfygET6gIHpwIArwQAugEAwgEaTkIBOgGiB6kG3ARUZZwCxQHkArMBhAOTAb0BMwsZXgeCATETKe4BWq4D/AHOAqQCa5QBXQKOAYkBngOvApIEkQLDAmUrGNABVvwC3AHEAvIB/AH2AUlugQNJCg8+Ef8PhwxUGKACZuwCggG9AUYpFU4p+gGLAbICowGvAVOFAeAIQREBxwffASltMhwrHkVGKx8HrwGkAWAYMBwBHAGEBwVSiQFGgQJtDgtWFUMFIRIBX/8BAAGeAZ8BsATYASmMAmWEAV8YUzo1bglDGB44kgGAAbIBelcsgQOhBAE7xwUAIzw="],"讼":[1000,"ChkKEgwNCg4KDASZFcAGDhN2FWMSbRROV+oB2QGeAuEBsgLTAZMBUQsWpQEADj9KSzcLnwGyAQAAVA4ZClQ4yAGiAcABwAGsAcIBjAGyASlGxwbvBoQBApQDCvwDFrQEGJ0CDgkhrgIhqgdbrwQp2QuWDR4RUi8zFwM+RJkB+AGnAvgC8wGBAksLFUoDfjMjI/YBYr4ClgLCAeoCP94BLQr7A5kBBhFGF0MClgHvAcIDqQOXAo0BMxKEAWyEAqAC1AHIAkmkAbUHoQiAAmPAArkBqAGhASR7NktyCUseFkZ6ogGqAaYBtgGaAVNA3xCzA1AcpAJs7AKQAb0BTCkXTi32AY8BtgKtAasBWYUB7gg9EQHXB98BK2k2HC0eR0IpGwevAaIBXBgwHgEaAZYHBUSJAUaJAm0SC1YXRwMhEgFf/wEAAZ4B7wGYBPABLbACZaABZShXLjluDUcWKjy6AYgB3gGAAWMwxQOHBAE7pwUAIzw="],"诅":[1000,"CQoPBAQKDgoMBI0cbAAAZC+MATs5Hw4fVwDXFAAfPJkSAI8Ovgy5AkHJCACRAVzpAocBFg1WEUMDAccLlwIAAdwLnwkAAdsLiwIAAZgMuQz1BwE5mwsAATqVC4wEATuXCwABPLMJnQdIGJQCWNQCcq0BPikXRiPqAX2eApUBnwFNjQG4CD0RAaEH3wEpcTQYLR5DQi0bBbMBoAFcGjAeARoB3gYJSIUBRIkCaw4LVhVHBR0SAWH/AQABoAHDAZQEzAEj+AFZeFkQSzoxbglDFho2enSmAWpLKMkDhQQBOasFACM6"],"识":[1000,"CQ0MBBUKDgoMBKUW+gO0AlmAA7EByAGfAUB/Mk96D1MgHkaeAaIB0gGkAeYBlgFvOtcCMw4PThNDBNIBrQGaBKcClwJhMxiUAU60AtIBpAL6AXGCAa0KxgEBO6cMAAE8mwG+BrECP8EJAIkBUq0CcxINRg8/AwHBBgAHggEfWwAnAAH0Bv8JAAHjBgAHbh9nACcAAcYHmwjpClQepAJu+AKUAb0BTikXTi36AZMBugKxAbMBXYkBvgg9EQGnB+MBLW00ICseRUYtHwevAaQBYBowHAEeAeQGBUSJAUaJAm8OCVoXQwMdEgFf/wEAAZ4BowKOBOABK5gCZ4wBYRxTOjduCUMWGjqeAYQBxgF+Vy71A4EEATurBQAjPA=="],"词":[1000,"CwQbDQ0ECgoOCgwEpRvaCwE5pw8AIzqxDgCJAVbVAoEBEgteFT8DAd0KADE6TcYBNdMBCQocMjA3DjIQ0gEarwEIASAAAKwBBegBCdQBBSkASAAwGgEeAaILuwbfBI0BTMECdxIJWhU/BQGhBAIFQg1eCyMAJwABlAX3BZkFAAU6E1oPMwAjAAHEBQE+AQCFAj3hBgABO/MGAIkHkQMBOf8HAAE6/QjeBgAAbCuUAT05HwofUwCDDQAfPKEKAIcQyQhIFvwBUsACaqEBOi0bQh/WAXWOAo0BkwFHjQHYCDkRAcMH3wErcTQcLR5DQisfCa8BogFgGjAeARwBgAcFRIUBRoUCbQ4LVhVHBR0SAV/3AQABngHvAZIE0AElgAJXgAFbGEs2M24JQxYaNo4BdKoBbk8owQODBAE7uwUAIzw="],"该":[1000,"DBcLCg0LDQsKDgoMBKkUwgkOD24TYxJ1Dlo9mgKbAcYClwGXATUHGJEBAA4/WkMvB3+kAQAATAoRBFwkvAFysAGCAZQBfCUuPfoCxAEj6AFTaFUAR0YrbgdDGCJKvgGiAVs4lwXJBnAAiAMG7AMKgQIGASF2C/ICI7oDJ+sBEYUJ7wKsAjeQA33YAXdIZyZBchFPGDI2sgF43gF67gFuZyzBBL4FDg9CCUMEsgKNAtYGjwOrBIcBIyLoA54BhAayA5ECpAKBBpcDEhFGCUsIlgLRAaYFvwKiBuUBzwNTIyKkA2boBYAC+ATaAvkB5AHdAYoFAABIG2QreDExFw4fVwCTEwAfPJEQAIcV0wlMHJACbNACiAGxAUgtE0Yr4gGNAZ4CqwGfAVeBAcAIPREBpwffAS1tNBwrHkVCKR8JrwGiAWAaMBwBHAHmBgVEhQFGhQJtDgtWFUcFIRIBX/sBAAGeAf8BkgTYASmIAmGEAWEYUT4zbglDGBo4jgF+tgF2TyyxA4MEATurBQAjPA=="],"详":[1000,"CwwMBwsLCwoOCgwEkRu8DA4PShE/BGJJsgK5AZMBT0cANECEAaIBeKIBLUD/CQnMAS3sAWVwYQRNRjN2AzscEjZyfI4BdksqxQfrDQAFciFnACcAAYYLhQIA8QbDBQAARBlsK3gxKRkKH1cAmxMAHzyVEAAvmAQAAEQbbCt0LzEZCh9bAL8PAB88vQwAyQKOBAAARBtsK3gvMRcOH1sA+xEAHzr5DgDjFP8ITBCMAkTQAlqtASwdF0If3gFlogJ7lwE/iQHACD0RAakH3wEpcTQYKx5FPisfCa8BogFgGjAeARoB5gYFSoEBRokCbQ4LVhVHBR0SAV/3AQABngHrAZIE2AEphAJjgAFhFE86M24JQxgaOI4BfqoBdlMsrQODBAE7qwUAIzw="],"误":[1000,"DA4ODAsNDQQKDgoMBJkU7gNATaACuwGABLcBkQNLCxdaB3YlEzWOAj72AqQB9gG0AZYBpgEjQG3sAgqBAS7vAZIB0wGqArsB/gOjAYcDRTMi1AJKtAOoAfgBuAF0zAEg3gEFdokJ4QEAAEQbcCt4MzUXBg86DysAyxMAHzq9EAAH0gMAAEQbaCt4LzEXDh9bAJcQAB86lQ0AAcoFkQFSyQJ7EgtaFT8FAbsDAAVGE2IRKwAnAAG6BLcKsQQAA0IXXg03ACMAAdwEAUABAJUCP/EKAAE5gwsAwQv7AgE7kwwAATzLCPsHTBaMAkzQAmKxATYhGUYh5gFvngKHAaMBQ5EBygg5EQG1B98BK3EyHCseQ0IpHwmvAaIBYBgwHAEeAfIGBUKJAUaFAm0SC1YVRwUdEgFf9wEAAZ4B7wGQBOgBMaACa5ABaRxVMjduCUMWJjymAYwBygGEAV8ywQODBAE7twUAIzw="],"说":[1000,"DAwMDCANDQQKDgoMBPkatgwODU4ROwJeTaoCvQGXAU9fAEhCmAGcAYgBogExQtsKA9wBLYwCZ4QBZRhTPjNuB0MYGjqSAYIBtgF8VyzVBbsHDnde6QHyAdUB5gO/AZsDTy8g4AJWmAPCAcQBzgFE1gEFbMEGAQARACEBCQGxBAATKA1NAPUBAFAAgAEAHQIoABUYGBY0lgEhUDkADYUCPAkgGQETABlaIfIBD+cBAKsCAH4AggEYKjYBKgGOBdkDtASJAUqtAnMOB04TMwMBoQQABUYVXg8vACMAAZgFuwqFBQAFQhVaDzMAJwABsgUBQAEAkQI/hQsAATuXCwCZC+EDATmDDAABOocI1QRQHKwCavgCigHBAUglFU4t/gGLAb4CqQGvAVd9vAg9EQGnB98BLW00HCsaRUYpHwmvAaIBYBowHAEcAeYGBUSFAUaJAm0OC1oVRwUhEgFf+wEAAZ4B8wGSBNABLfwBZ3hhEFM6M24JPxoWOIYBhAGmAXxTLMEDhQQBO+MFACM8"],"请":[1000,"DQQNGwQHCwoLCg4KDAThGbACATn/CwABOokBmQMABz4VXg83ACsAAZwHAUIBAJkCQfEKAAE5gwsA2Qk6hQFU0QJ9EgtaFTsFAZEFADMyS6IBL68BCQIgIjInECYQigEYdwgBIAAAcAOYAQWIAQMdADQAJBIBFgHSBXnpAQE7gwwAATzdB+AIAhM2GUMDAZ0FgwIAAeQF8QjTBAAARBtwKXgxLRcOH1cA5xIAHzrZDwAH3gIAAGwnlAE9QR0KH1cA/w4AHzqRDACpAt4CAABIG2greDExFw4fUwC3EQAfPK0OAKsUswpIFogCVtACcK0BPCUbQiHiAXmaApEBmwFJjQG+CDkRAacH3wEtcTQcKx5FQikfCa8BogFgGjAcARwB5gYFRIUBRoUCbQ4LVhVHBR0SAV/3AQABngHHAZIE0AEn/AFffF0QTz4vaglDGBo2ggF4ogFyTyqtA4MEATvHBQAjPA=="],"读":[1000,"Dg8MDA0OCwQHCwoOCgwElRrKCKUBVrUCkQEWCUYHNwMqIYYBV44BUUMfNxAgKkBwQHANJNcO7QK8AQ/0ATV8QRw9KitaDUMSGiSGAVSqAUpTGPUBiAK8AQnsAS+AAT0gOyorWg8/EB4migFKpgFGSxiJCJcFvAItpANt+AFrZF8SQ2oVTxI2MNIBdIICcIoCYnckzQKoBQYPOg9PAh7bAcYB3QKCA4cC+gS9AdMDOR8crARahAWoAowCtAMDsAKVB7UDAABMG2greDExFQ4fVwDPEwAfOsUQANkBlAUBOdcRACM68QusBAITQhtHAwGbBPsBAAHmBLkHrwEAAEAbcClwLzUXDh9XAK8QAB86qQ0A1xOdCkgUiAJIzAJcqQEyIRlCHeYBbZICf5sBP40B4Ag9EQHRB98BK200HC0eQUItHwevAaIBYBowHgEaAY4HBUSFAUaFAm0OC1YVRwUhEgFf+wEAAZ4BrwGSBNgBIYQCWYQBVRRLNjNqCUMUHjSSAXSuAWpTKPkCgwQBO/8EACM8"],"课":[1000,"Dg0MCQ0JBAQECwoOCgwEvRSKDAGLBSMBKQEB6wcAB2YfYwAnAAGUCCkCHwIBjAXpAYkHhAF9lAPZAegDpQH1AS8DE6YBDTdf5gFCngPIAdICgAJzlgEXDcYB1wHCBdcC3wN1Kx6YA4AB2ATgAqUByAGFAgD9BJYHlQFQvQJ7DgtaFT8FAf8EAAVCE2IRKwAnAAGABoMNQKkCPzMAAe0FAAVuJV8AIwABmgbtDfsEATvzDAABPP0MvgIBO/sMAAE8hQ2+AgE5gw0AATqVDpcGAABEG2wrdDExFw4fVwDjEgAfOuEPAMsUmwRIGIgCWMQCdKkBPikXQiPeAX2SApcBmwFLlQG+CD0RAacH3wEtbTQcKx5FQikbCbMBogFgGjAcARwB5gYJRIEBRokCbQ4LVhVHBR0SAV/7AQABngHrAZIE6AEpkAJjkAFjGFE2M2oJRxYaOKYBgAHCAXpTLMkDgwQBO+MFACM8"],"调":[1000,"DhsEBA0KCgoMEAoOCgwE+Rn8C4UBUsUCfQ4JWhc/AwGJCwAzMk2eAS+vAQcCGiIyJxAqDpIBHHcGASAAAHQDoAEFjAEDHQA4ACQUARYBzguRAQABObMOAAE68Qm/CQE7rwYAATxZfwAFOg9SDzMAHwABngQBOAEA9QE3uQUAATvHBQCxBvACAABgJ4QBOzUbCh9XALMKAB88iQgAYYQDAABYJYABNzEbCh9XAKsJAB88mQcAN9ABBhM2G0sDAd8DAABiAD8APwABqASZA9kFhQFGoQJvIhdvCQGVAwAFQhFaDyMAJwABigSvCtwGAS6pAkEzAAGpBQCJASqRApYBhwK2AusBgwJdNxSAAoQB9AG6AlDeAgG8AQGsBcMH5QpIGPgBXrgCeJ0BQikXOiXOAYEBhgKbAY8BTYUBwAg5EwGxB98BK200HCseQ0IrGwevAaABYBowHgEaAfAGBRaFAUaJAm0SC1YVRwUdEgFf9wEAAZ4B2wGOBOABLZQCZYQBYRxRNjNqCUMWHjiiAYIBvgF6VyzJA/0DATuXBQAjPA=="],"谋":[1000,"DgsLCwwKBAQLCgoOCgwEnRXqBQIROhlDAwGnBgAHPhNaDy8AMwABmAe5CPQGAhNCG0sFAcMGAAc6FVoNLwAvAAG8B6cHFwYTPhtLBQHnBgAHOhFaDy8ALwAB3geRB+cIgAFtpAO/AewDlQHlASkDFaoBCzdj2gFAngO2AdoC5gFvhgEvDdIBwQHKBbMCzwNpJxyAAlC0A8AB3ALeAXV2lQIAmQXEAgE7pwoAATypCpwCATmjCgABOvEM7QMAAEQbZCl0Ly0XDh9XAIsTAB88nRAA8QHYBwAAZCuQAT01HwofVwDPEwAfPIkRAOsVqwpQFogCVMgCarEBOiEXQiPiAXWWAo0BmwFJiQHOCEERAb0H4wEpbTIcKxpFRisfB68BogFgGDAeARwB+gYJRIUBRoUCbQ4LWhVDBSESAV//AQABngGTAvYD3AEnjAJfiAFdGE06M2oJRxYeNpYBerIBdFcqlQTnAwE7qwUAIzw="],"谦":[1000,"EAsMDQoKBwcJBAQNCg4KDASVFpoEZHPEAskBkAOZAckBLQcVngEJM1uaAmLCA74CgwHUAfsIgAnAAR3sAU9wVQhHOi9uCT8WDjRuapIBYE8kkQ4rBg9KFUMCOieyAV/CAVtbJVMAQDKEAYABfIABKTaJBfcFAABgKYQBOzUZDh9TANcUAB88qRIAEfwEAABwK5gBPz0bCh9XALcTAB860RAAkwStCwAFaiNfACMAAdgL8QEAkwWxCwAFah9bACcAAdgL8QEAI8EGsgHBAd4ExQKHA3cvHsACgAH0A9IClQGwAYUCAP0JAgE5uw8AIzrdD5wEATuzDwAjPJEOAI0BSq0CcxILVhM3BQGbBAAFQhFaDycAIwABlAXXFM0HSBz8AWa0AoQBoQFGLRU6J84BiwGGAqcBjwFVfb4IPREBpwffAS1tNBwrHkVCKR8JswGiAWAaNBwBHAHmBgVEhQFGhQJtDgtWFUMFHRIBX/sBAAGeAccBigTYASuQAmd8YxxROjNuCUMWGjiWAYQBsgF6VyypA/kDATvvBAAjPA=="],"谷":[1000,"Bh0NDQQNDakQxgmCAWuWA90B9gPJAa4ErQGjAj0fHogCRowEygHcA+wB2AL0AU1s4QM5BhFGD08DhAFd7AKpAcADkwHwA3eJAi8HHToFZiFCLw8ZwgJO0gTWAc4DhgLRAagE2AI5yAOHAYQChwFgcSJPehdXGDo+0gGKAYoCiAGWAnqDAS7rBS0OD0INQwhuV8oCwwGeA7sB5wFHLxq8AVTgAuABlALmAVFg4QzFDAE78w0AATzBDMAEmQFUyQJ/EgteFTsFAYkFAAVGEWYPLwAnAAGGBssL3wUABzoTYhE3ACsAAY4GAUIBAJ0CQeUMAAE7+wwA"],"象":[1000,"DQ8NCgQEBA0KCh0NDQn5EtILpQFQoQKDARYJTgc7AVYf5gFV/gFNfxtHAGQm0AFusAFuNSbTBmyaAVuyA8kBjgS1AaMCPyscgAJK1APKAfgC2gF1YJkDLQYNSg/rBZEGAAMyFV4RPwAnAAHCA1k82QEvMwC5DIICATn/CgB5Oq0PgQIBOdcSAAE62RK3AgE71xIAATyxEbgClQFOxQJ3EgteFTcFAb0CAAVGFWYPJwArAAG8A9cGzwbuAWOOBbUB6gWLAfcCKRsk5AI0zAWmAegEzgHJAXAbcNIBS8IEmwGCBX27AikbIqgCMuQElgGYBLIBtQFcywGUAeABU5wC1QGEAeEBDNMBYqUBXy06IcYBHacBAAAeJignDCIKsgEcZwYDIlAB2AEHxAEDLQAoADgGEQxQKES+AT7wAc4B/AHHAWiBDocBFgs+AzsOggEh9gJRogNLwwEbKxiwASyIA27cAnRxMPcE7wFwe5gDwwGUBIcBpQIpBxVOBW43Gy2SAkDOA6oB1gLkAWOSAaMB9gSKAv8B2gfnAsMFZxsi4AR04AbwAukB6gGhAgA="],"豫":[1000,"EwoKDQ0PDhYEBAwMDAkdDwkEBAS9FdgEpgFBvgOBAe4Dc/MBJx8g3AEw0AOOAZwDngGFAU6ZAtUCxgFRggSbAbYEgwGXAicTJIQCNKwEogH8A8wBwQFuzwHWCAoPPglHAmJbrgLBAfYCpwHPATsvGqwBQrgCvAH8AdQBTWTVCMUDiQFIqQJxDglOEzMDAbECAAVGEV4RJwAnAAGoA8cQqAKlAVCdAokBFglKBT8BRiXeAWHqAVtfITcORCqsAXqgAXoxJiGpBJUBTJUChQESCUoFNwE+R9oBrwFvPzcSLDJYiAFIiAEVMI8DpwcAMy5PmgEznwELAh4WNB8QIhB+GGcGAR4AAFgDiAEDdAMZADAAHBIBFAGkB/0BAPEDAAE7+wkAIzztCaoEATn3CAAjOtEBqwHsAResAk2kAVMsTyY3ZhFHFCI0vgF04gFkayDFGvMEIhNPEFoXogJLzgJJowEbFxiAASqoAnKEAm5RJpMD2QE4d9QBzQGsApsBtQEzBxOaAQs7W6IBSuoBwAGaAe4BJ4wBswHMBI4B9QGeBcMC0wRhGyL4A2y0BMICeewB/QEAzwP7AtQBVYQC0QFw3wEGywFqoQFXLTodygEfpwEAAB4iKB8OIgy2ARhjBgEkTAPQAQXEAQMtACQAOAQVDEwqTLYBHuoBtgH2AbMBaNEDqgWhAU6dAoMBFglKBzcAOh2mAVG2AU9XHUMAPCh8bmxsISSLB5MFAAluIV8AJwABsgNRMtkBLS8A1QurAgE7wwwAATy9DKwCATuzDAABPO0IigIBO58HAEU8"],"貳":[1000,"DAsKCh4LDAQEBAwNDbkBzgqxGADBAXIAAEgbcCl4MTUVDh9fAMMbAPkBf90JAKEBXAAAaCWMATc9FwofVwCnDACzAXf5CwChAV4AAGwllAE3PRsOH1cAyw4AxQ/mBbEDFwITPh1LBQbbAUi7A7QBlQPMAskCgQJtLBUwABkgJCJkhAEpOjEDR7MCWD0gOx8PIhV6A44BHI4BMj8emgKCAfIC7gLSAcADXvwDgQTmAcABCewBLYABOSA7JiliDTsOOjL6AXBvIscKtwvoAQm4Aje0AUdAQxozWhNHDDYo1gFc9gFWaxz7Be4D9QkAATnzCQAHe/UJAAE78wkACX/1CQABOfMJAPUBB70CVxINOglDCIYBQcYDgwHvASkrHIwBKIwCbOgBdLsCpgUBPAEAjQI7/QgAATuPCQABzwQAAzoTXg8vACsAgQq0BSMAiQFGqQJvDgdOFS8DAaMEAAVKGV4TJwAnAA=="],"贞":[1000,"BhINCwcNDZUSigcKEUYZQwASgQE24wF+wwH2AaUBngOLAfIEc8MDLx8o3ANE6ASaAegCuAGwAeQBPJYCBaoB0QH9BKgDJ8wEaewCdawBaRRRaidjDGI40gKAAf4CfJIDbKcBJokK6AkAAEgZbCt8MzEXDh9XAP8MAAE8yQkAmwfcAQITQhtLAwH7A4MCAAHGBJsG+woABzoTXhE7ACsAAfgGAUQBAJ0CQ8UPAAE52w8AgQ86kQFQvQJ5DglSFTcDAdsFAgVGFWYRLwAnAAHYBg=="],"负":[1000,"Bw0NDwQSDQ2lEaoCpAMhxARj6AJvrAFnEE9qJ2MKYjbGAnqCA3iCA2anASTbA9YKCg0+DU8ChgF7kgOHAuYD6QH/AVErFNABXJADgALQAp4CZYQB5QjTAbkBWLkCkQEWC0oFOwFKLdYBe+YBeXMnQwBMNqABmAGMAZoBLTKJAQABO+8KAFE8wQjXBA4PRhdDAhJ/Ot0BggHBAfoBoQGiA40B/gR1wwMtHyjcA0L0BJwB9AK2AbQB4AE8kgINpgH1B6IBjQFKqQJzDglKES8BAcUFAAVGFWYPLwAnAAG6BscOrQYABz4TYhE7ACsAAdwGAUQBAKECQ7kPAAE5yw8A"],"财":[1000,"BgwKGQwQFaEJogPsAT2gAoMBjAF9FGdCPXILRyASSJYBpgHKAZwBYzzJD+gFigGtAtYEgQTLA8EBOxr0AYYB/ALMAoQC7AJJugGxAgCBAtoDBhVCG0cDAaEMADUyUboBMccBCQYgKi4vEDIUrgEYkwEKASAAAJABBcQBB7ABAyEAQAAwFgEWAeQM6QTvAgAARBtkLWwxLRcGDzIPKwDDDgAfOuELAJMQMAoRQhlHAgbLARbXAlqfAs4B7QHuAsEBpwJRMyK0AmrMAoIClAHOAhyuAwWWAscEnAKZAj3RBgB9Tp0CcQ4JSg8/AwGvBwAHdh9PACcAAeAHiwcAAdEHAAdqHVcAIwABsgg="],"责":[1000,"CAwRDQ0HCgsLmRDCAcQDHeQER+wCT6gBSRg9TiGKAQM/GsoBSq4FngHHA0DtAaADChFGFUMCGmFerQHSAZcBjgODAY4Fbe8DLR8quAM0yAR45AKIAbgBngFIvAEJbq8G3wMABUIVYhE7ACMAAYAFAUIBAJ0CQdEPAAE74w8AtQ48jQFMvQJ1DglWFTMDAdkDAAVKE2IPLwAnAAHSBJsFigcCE0YbRwUBhQWHAgAB1AXxCcMCAAB8L6gBQz0fCh9XALsVAB86nRIAqQSJAQAATB1wK4ABMzUXDh9bALsbACM6mRgAAfIEAABMHXAthAE1MRUOH1sA/xcAHzzdFAA="],"败":[1000,"BwwQFQsMDA6NCaQD4AEtjAJpiAFnFFc6OXYJRxoOQI4BiAG6AX5fMPUBwAYGD0YZRwAGyQEa0wJaoQLKAfEB9gLHAacCUTcgtAJw0AKIApQB0gIcrAMFkgLbBJICmQI95QYAfU6hAnESCUYPPwMB2QcAB3YhTwAnAAGSCKMHAAH/BwAHZh9bACMAAdwIuRiZAQAARBtwK3QzMRUKH18A6wsAATzJCADDBJADBhNCF0MBavsB2gLDA/MBnwE/EHB6uAGyApAB1AIlrAGZCb0DNu8B+gGfA7ID2wKaBZcC0wNpJxqUA3bEBKAC+ALYAtwBiAMp3gG7ByFIzQH4AfEChAO5ArAE9wGBA1ULE1oFggExGy3OA4YBwgSEA8IC6gNTmAI="],"贲":[1000,"CQwRDQ0LCwsLC5kQvgGsAx/EBEfYAk2kAUcMO0YhggEBPxi+AUiGBZoBswM+2QHKAwoNQhlDAhZzTr0BvgGbAfoCgQGCBWHvAycbKrgDLsQEatQCggGoAaYBOMoBCYIBxwbnAwADOhdiDTMAKwABmgUBQAEAmQI/3Q8AATvzDwDFDjyJAUqxAnMOCU4VMwMBhQQAA0oTXg8nACsAAfwEkQH2AwYVOhlDAwHTAgAFPhVaDS8AMwABxAPTCREGFToZRwMB1wIABToRXg8vAC8AAcYDwQnSAgIVPhtPBQHzAgAHPg9eDTMALwAB5gONDc8DAABEGWArbDExFw4fVwDbGwAjPP0YAJsB2AMAAEAZbClwLzEXDh9bAOMWAB888RMA"],"贴":[1000,"BwsVBwQQDBXhG6gKAAA8GWQnZC0xFQofVwCjCAABPK0FAKMLmwOlAj+hCAB9TqkCbxILRg8/AwH9BQAHfh1TACcAAaoG2wgAAZUGAAdqHWMAIwAB+AaNCIYHBhM+G0sFAe0G+wEAAbwHrQbBDAE5/wkAATrTBpYJCg9CGUcBBssBEtkCVp8CugHtAdoCwwGTAk03IJwCargCggKAAc4CHLADAZgC3QHfBtwBNZACd4QBcxRbOj1yB0MaEkKOAZoBvgGKAVs2wwWKCZUCPZ0GAIEBTp0CcRIJRg8/AwGXBwAFdh1TACMAAcQH2wYAAbcHAAViH1sAIwABmAg="],"贵":[1000,"CQwRDAcNDQ0NBJkQvgHMAxvsBEf4Ak20AUkcO0ohggEDRxbOAUzGBZgB2wM+qQGWAwIROhs/Aw5TOp0BugGNAYYDf6oFbZMEKyMi4AMy5AR03AKEAaQBlAEspAEFWvEM1gMAAEgXaCl4MTEVBg8uDysA0xsAIzzNGAC7CNIFAg82FzcDAbsF/wEAAfwFvwbdCwAFPhNiDzcAJwABygQBQAEAnQI/qQ8AATu/DwDJDjyJAUahAm0OCUIRMwEBuwMABUITZg8rACcAAawEkw/OAgAFQhNeDTcAIwABwAMBPgEAlQI92RAAATnrEADJDzqJAUadAm0OCUYTKwEBxwIABUYVYg8nACsAAbwDhQGrAgE7/xEAATw="],"费":[1000,"DAwRDQ0SGhELBA0EBI0QvAG0AxvQBEXkAk+kAUcYOU4jfgFDGMIBSJ4FmAG/Az79AdoCDhFGF0MCGk9ilQHSAYMBggNx+gRj3wMnHyioAzC8BGzgAni4AYwBUKABCV73BZUDAAU+FV4PNwAnAAHCBAEwHQr9ATnVDgABOesOAKUNOo0BTrkCdw4JUhM3AwGXAwAFRhFmESsAJwABjgSnDqwEYwAhCAYlImkmaQ8nIQB7PZMCaiwOfBo1BFtFFCQsciR8CSrVFJEChQFGmQJvIhNrBw5ZQmVLFzoRogELUwAALDcWHgyOARBPBgEgPAGQAQOMAQMhAEgAGQwgCCRgCU6zC4QFAhM2G0sDAakBAndu8QG2At0B3gS5AfMDPR8iqANEiAS2AZQC0gFk5gEBcgHsAZEJFQITQhtLBQHJBgAFOhNeETMALwABwge1B80BATn/FQAjOpEVAI0BSK0CcQ4JUhMzBQH3AQAFRhNeDysAIwAB8ALRAskDATvfFQABPIkU3gEBOa8TAAE6"],"贼":[1000,"CRAKCgsPHRAMFaESvggGEzYZSwMBvQIAaS7lAYoB4QH+AcsB1wFPNxjQAXLQAZQCQKoCAYoBAYAD8QOXAgAAVCFwMy0ZDh9TAK8HAB86xQUA0QnuBAAAcCugAT09HwofWwDLEAAfPNENAKsB9gKkARPIAT1YQwQ5OideBTcUEjiuAXxfJpkF5wQKEz4PUwBSlQH+AbMC+gKjAooE/QHfAlsnHLACZNgDjALUArIC4AHIAj2gAYMD0gQCEz4bSwUC3QEstwOMAZEDjALJAtUBbyQZLAIdHiAmWH4hODUDQ7ECSD0cPRsLLhumARKyAUBHJu4BhgGqAuwCpgG6Az70AwGQAqMLrwMKD0IZQwAG1QEO4wJCowKmAekBtgK5Af8BRzcihAJglAL2AXDKAhi8AwGkAuUB4wa8AS/kAWNsYQRRPi9qBzsaCjhqfpIBdksqhwWOCZECO4UFAHlMmQJvEglGDz8DAZcHAAVyHU8AHwABxAe/BQABtwcABWYfVwAjAAGYCA=="],"赏":[1000,"DAwLDAcODgQNDQQRFY0QvAG0AxvQBEXkAk+kAUcYOU4jfgFDGMIBSJ4FmAG/Az7ZCYgLIiV7CGo5ugKTAZsBO1cASDSgAYQBkAGKATU4yw8DyAEb8AFRbFUISz4xcgdDGgoyZmyWAWJTIJULFgITPhtHAwG5AocCAAGEA9kL7QKxAVa1ApMBEgtGBTsBSjGGAnlvJzMOKChUZkxmESTjFV5MZxKjAXZrTxdGF6oBBh8iFiJAOEUQbCCYAZoBE1qhF1sBOYcXAAE6tRDPAYkBSLUCcQ4JVhMzBQH3AQAFQhNeDS8AIwAB7gKnC+UCAAU+EWINLwAnAAGMAwE+AQCRAj39CwABOY8MAJEMuQEBOaMNAAE66Qj/AgoPQhdDAhpVWpEBxgF//gJp+gRX2wMhHyisAyy0BGDYAnCsAYYBSJ4BDWCXCL4BqQI9kQ4AhQFMnQJtDgtCETsDAYkDAAN+H1sAJwABtgPHDgABsQMAB3IdYwAjAAGUBA=="],"赤":[1000,"BwsLBxYMCw2pAegHmRgAyQF8AABMGXgvfDM5Fw4fWwDHGwDFAqIDiRMAwQF4AABMGXAtfDM1FQ4fWwCnFgCdCvQClQMRAhM+HUsHAfMEgwIAvQMegQIAAbkHADMyUbYBNbcBCwIeKjQrEC4SpgEWkwEKAR4AAIwBA7gBBagBAyEAOAAoEgEUqQTOBaACR/QClwG8AY0BOHE2SXoNTxwmVuIBvgGeArYBhwFCvw8W9QJNDg1KEz8EngGbAb4D+QHzAU0zGMQBYPQCrAKdBpADiQIABpEBJo0CevMB/gHZAboDvQHXAk83IPACapgD+AG0AZgCMLgC"],"赭":[1000,"EAsJBwoKBAQEDQsLFQwHCgqZHuALEg1GC0cGxgKjArYHhQS/BMEBLyKEBNIB+AaiBLECxAKDCrkGpQI/LwABtQYACW4hWwAnAAHiBq0FrgcCEzYZRwMB0wT3AQABmgWpBM8BAABUI3QzNRkOH1cAlwkAHzyhBwDlBOEBAABoKZQBOz0dDh9XAOMNAB86kQsACf8HATu/CAABPLUIsAUBO68IAAE8sQjJAgE5rwgAATrFB8oCiQFQwQJ7EgtaEzsFAd0FAAVGD14NJwAjAAHUBsMNRrgBT7wBmQEgezpPeg9DIgBCPpIBXpABMzabBg8GET4XPwE2gwHCAfUBgwFXPxBUanyYAh2QAc0I9wUALypLhgExjwEJAhwWLhcOHhBuFl8EASAAAIQBA5wBBR0ALAAcEAEUAeYH5QEA+wMABq8BIs0CfqsClgKJAv8BbT8gyAF03AGGAlyoAhS6AgWmAYkF9AQCE0IbRwUB4wT3AQABrgXZBZUEAABwK5wBPz0fDh9XAMMNAB880QoASb4DAABoKZABPTkbDh9TAKsLAB864QgA"],"走":[1000,"BwcHCwsMGQvVEfgGAhMyGUcFAckGgwIAAZIHkQPoBQITRhtHBwH1BIcCAAHEBf0JrQEAAEgbcCt8MTUXDh9bAMMVAB88qRIAiQSNAgAATBtwK3wzNRUKH2MAjxsAIzr5FwCrDpsCEieDAQBKkQGaAq8CtgORAr8CYysWiAJu6AKsAugByAI1mgFBjwJwkwHAArcBsANfrAQj6QIAVACIAgCkAgKQAgJhAAEbSgNOOwcnRgDeAQD6AQDqAQBLAPYCALoEMK4DfMYC4AFztAG1EO4BAABEGXQtfDE1GQ4fWwDbCgABPJ0HAA=="],"赶":[1000,"CgoNCgoKBxkHCwrZC+QGAhEyGUMDAYsGAABuAEcAPwAB1AaDAocBDi1/BRKPAWK7AtoBowK/AW0vGGRWhAHeAUT0ASD6AQN0+Qk/AABsLZgBPzkdDh9XAMcFAAE60QIA4QH4AwAAbCucAT89HQ4fVwCHDgAfOpkLACnMAwAAbCuUATtBHQ4fVwCzCwAfOtEIAC+2AgITPhlHBQGTBfcBAAHeBdMDnwlsmwGcArsBhANdhAQf1QIAjAEAqAMA2AMCsAMCkQECARtOBVY3BydyAPoCAKYDAIoDAIMBAN4CAJYELooDeqIC5AFrtgGZE9MCAglyHV8AKwAB+gqFAgCBBPMDAABEG2wpdDExFQ4fVwCnDQAfOqkKAC3WBQAAcC2YAT1BHQ4fUwCvCwAfPLkIAA=="],"起":[1000,"CwQNBCEaBwoKCw8H5RD+C+EKAAE5uwoA1Qg6JwCVAVDBAnkSC1oVOwUBwwQABUoTXhEvACMAvwfEAekIAAE55wgAazoBPgEEqQJBMwABgQUAEzwPdQCdAwCMAQDMAQApAiQCIAoNDhgWOI4BJVQ5AAmBAkAJMBkBEQAdciPGAg2/AgC/AwCeAQCiARYyPAEyuwx2aJcBkAK1AfACXfADG8ECAHQA1AIAgAMAjAMC1AICdQIBG04HUjUHKXoAkgMAwgMAmgMAiwEAzgIA+gMu+gJ2kgLgAWeyAd0DvAmNAxMCE0IdRwUB9QT7AQDPBZQD0QkArQFwAABsLZwBQT0ZDh9XALcMAL8BuQLJCwCtAXIAAHArnAE/QR8OH1sAsw4A/Qf1AqEDAKkBcgAAQBtoKWwxLRUOH1sAmwYAywWcApEDHQYVRhk/AQ5vQu8BggHlAdYB0QGjAU8rFnRYmAHeAVj4ASD+AdkEgAKJAxcGEz4bRwUB0wb3AUg="],"超":[1000,"DQ4KCgoHGQwdBA0EDQrxBvwFChVCF0MBFo0Bdr0C5gGnAr8BbS8WaFqIAd4BWPoBLPwBBXS5CUcAAGgtlAE/PRsOH1cAkwYAATqdAwDNAZAEAABwK5wBPz0fDh9TAMcNAB881QoAccIDAABsK5gBPT0dCh9XAIcMAB86nQkAY5gCAhM+G0cDAcsE/wEAAZYF/wKZCXCZAagCtQGQA1uUBB/dAgCEAQCgAwDMAwKkAwKNAQABG04BVj0DJXYA7gIAmgMA/gIAewDqAgCiBC6SA3iuAt4Bb7YB4RG6CA5bUr8BxgG/AfICrwGzAkkzHPgBVKACsAGUAbQBMLABCVLhBgCRAU6pAnkWCUYNOwMKjwE2zQFWgwFHG0IZugEZbwAEHBouJxAiDroBGF8GASJIAbwBB6gBAyUAWAAlEDgYTPABEcgBfQABOecMACM6xQOFCwAHPhNeDzMAJwABtgUBPgEAkQI9yQgAATvbCADZCJ8DATnXCQABOq0I3AOZAVDBAnsSC1oTOwUBmwQABUoXXg8vACcAAZwF2w5gBhE2GT8DAYUGAABuAEMAQwABzgY="],"越":[1000,"DgoOCgoKBxkKCA0LHwoKyQqCBwYTNhc/BQGJBgAAagBDAD8AAdIGiwGBAQYTQhlDARaPAW7FAsoBsQKrAXMzFlRceOgBUIACJIQCAXbNCGkAAGwrkAE7OR0OH1MAlwUAATqpAgDBAYoEAABsK5gBPz0bDh9XAKcMAB88xQkAXcwDAABoKZABOz0dCh9bANMKAB86/QcAH44CAhM+G0cDAd0E9wEAAagF8wKZCXCfAawCvwGcA1+cBB3pAgCIAQCkAwDYAwKsAwKRAQIBG1IHWjcHKXIA8gIAqgMA/gIAgwEA7gIArgQwogN8rgLoAXO6AdkKV0wSjAJG2AJgsQEwIRdKIfYBaa4Ce6MBPxfsCLUCVUcAAXcAAHIAdwABeLUBIzkRAd0G+wE3RTQ8NUJNJwuzAXRwJkAiARYBsgapDscBChFGF0MCtgHDAvYF3QOrBHszGuwDigG4BYAEjQHaAvMC/gMCETodRwMEiQEkrwJQrQKIAYkC2AHLAZkBNSQNKAIREiAeVHIdMDUHQ4ECOCU0PyMPJhWGAQaeASpDHLoBQIIC6AGqAbACXtgCLugCC6oBqQM1wAEXxAFHPEkqN2oNQxgSMqYBclMkgQStAQAAbCuYAT89GwofWwCDDQABPP0JAA=="],"足":[1000,"Bw0ECxgNDQShBoYMAUIBAJ0CQdUPAAE55w8AAdUEAAdCE2IPMwArALEItgGFAgABjwiDAiaBAaQE2QcAxQF4AABEG3QpfDM1FwofXwCXCwCrBxd4kwHEArUBuANjvAQh9QIAVACAAgCcAgCIAgJhAgEbSgdONwMnWgC+AgDGAgBrAPoCAMoEMLoDesYC4gF7tAErjgKlAycKE0oZOwE6jwHqAasClgONArcCXycW/AFswAKiArQBxALhD7oHJwCRAVLJAnsSC1YVPwUBrwQABUoVYg8rACcA8w+oAfUQAAE58xAA"],"距":[1000,"DwwEBAsLCwgJCwoHBA0EBLUZsgiJAUiJAnUuF2MJAasEAgM6EVoPLwAzAAGiBYEB+QMBO+sJAAE88Qn4AwE55wkAATqNC6sHAABEG2gtbDExFQ4fVwD/DAABOvEJAFXODAAARBtsK3QvMRkOH1cAowwAATyBCQDXCEM5DwG9Cx0AX0mnAmIgEGwiLQhHPQG6CwGgAcUCW0cAAXUAAHoAfwABdp8MZqECTS8AAcUEAAduH1sAIwAB7gT7AasLrAEKpAQwiAVExQIoDR+OAjvGBYEB1wNDFiU/CdUJxgYAAGwrkAE9NR0OH1MAlwUAATytAgD7BHQCEzYVPwMBiQXjAR8B6gWVBp4CAasH7wElAdIHyQPaA4kBTr0CdxIJVhU7BQHjAwIFRg9aCycAIwAB1gRZyQMBPcsHAAE+wQfKAwE52wcAATo="],"跟":[1000,"EQ0IBAoMDQwEBAkLCgcEDQQEqRDCCz0PAcUL5wEhYS4cP2JHKwmDAZABWBYwIAEeAfgKAZwBqQJJLwABdwAAegB7AAF4rQsAATvrCQABPP8BmQxgDMgCNqADRtkBJhEbWhuyAlXuAmXHATGdDrAFHhNLDkoX9gFPngJLiwEbFxZoKuwBctQBcj0klwegAWi/AfgC2QKIBIMCxQJFBxVGBXIzGy22Al7KA5wCsgL4AlviAdkF3gWRAU69AnkqF38NAd0FAAdCFV4PLwAjAAHeBlXfAgE76wkAATzpCecCATnrCQABOq8NgAahAkszAAHLBAAFaiFbACMAAfQEzwHTC6gBEJAEQPAEWLkCMBUb/gFDqgWbAb8DURIjPwvZCOQGAABoK4wBPTkdDh9XAIsFAAE8qQIAywR0AhMyFT8DAZcF3wEfAfgF4QWgAgGpB+8BIwHOB8kD3AOJAU65AnUOC1oTOwUB5wMAA0YPWg0nACcAAdgEZc0DATu3BwABPNUHzgMBOdMHAAE6"],"路":[1000,"DgQEDg0VCwQEDQQHCgsJxQ8qrQoAATmrCgCRArYLwQcAATnzBwCBBzorAK0BUJ0CgwEWCUoLQwHyAZkCrgfNA+MFhwEnIKwDZKgFngLkA9oCkwZwlAGhAcgDjQKQBcUBvQM5CxVOCWoxFzGaA1LGBOQBigOmAocBrAHrAfcFAT6pAj2dBwCFAU6lAm8SC0IRPwMB3QQABXofWwArAAGOBdcHAAHrBAAFbiFfACcArQOqDokDQQ4PRhU/AqYByQHaA70CmwJjNxjkAXSQA/ICxw1G0QcAATfPBwABpwPRBwABOc8HAK0GmgQnAIkBUL0CdxIJWhU7BQHrAwIFQhFeDSMAIwCzA3z1AQABsQfzASPnA8wF3QITAg8yGT8DAYcF4wEfwQSGBbkCAKkBcAAAaCuQAT85Hw4fVwCnBQC7BrsEiAEM9AM6gAVO1QIsERv2ATW6BY8BzwNXEiU/CW30DAFCpQJBLwAB0QQABW4jWwAnAA=="],"蹇":[1000,"EwkEBA0NFwoECw0NBwcECg0KCgqpCtICAAduIVsAJwABzAKBAU6pASEzAKkL7QEBOY8MAAE6kQzuAQE7jwwAATyNCwCJAUSdAm0OB0YRLwMB9QEABUYTXg8rACcAAegCxwipAw4RShM7AlJDlgKJAbIDc7MCKScejAIw9AKKAegBoAFBTg+VAZQBSZwDRbgEFf0CAGAAqAIAzAIAtAICZQABGUYHPi0HJVIA/gEAqgIAigIAVwCOAwC2BCyiA3CnAWypDsQBAABwKZgBOzkbDh9TAJMJAAE6jQYAowXSAQHhA/cBDgHUA3vqCawBCdgBMWA5BDlCJWYJPxImMKoBblMi0QzPAaEBUKECiwESCUoFNwE6JdIBU1sbNxAsKmiCARUomxVWYIUBYq0BYyM+FZoBAh8gGiBENjUQZBp0ggETSPUQuQECDyoVNwUB2QP7AQABmgSLBRMCDyoVNwUB2QP3AQABmgTFEFIBO9MWAAE8hQjjBJYBccIDuQGWBI0BjwIvJyDoATS0A5QB3AKqAWlYjQoQfE2kA330A1/tARcDF0oFXjcbK94BLroDggHmAqIBc17xBJwCAABYHYABLzUZDh9XAOMTACM61REAwQGIAgAAYCGEATM5Fw4fVwDrFAAjOskSAMkDlQIAAGghkAE1PRsKH1cAyxoAHzz9FwA="],"身":[1000,"CAQJBAwEBA8bzRaSCwE7mw4AATxjQrkCQS8AAe8GAAN2C2cAJwABgAfpDtkGATn/EwAjOs0PrAgKE0oVPwAiG2JDYkMnGZMBABw0XKQBITytCLkGATvLDgABPMUOogIBO8sOAAE80RXvARoNRgVDDu4BoQGqBbUC1gaRAvYH3QG7BEkfIpwEWNAH9AHIBqoCkAXMAuEBrgHvBZADiQFS2QJ/EgteFTsFAZsKADM6T7oBL8cBCQoeKi4vDjIQtgEalwEMARwAAJABBcwBB7gBAyUAQAAsFgEYAegK"],"转":[1000,"DAcKCwoKGA8YDQQLCrkJdQAFbiFjACMAAZwH+QEAkQHcAgYTOhtLAwG1AgAAZgBDADsAAYID9wWtBpABDogENJAFTNkCKBEf7gEztgWJAdsDUw4jQwnpCOAFAABgJYwBOTkdCh9XANMJAB88kQcAdYAFAABsKZwBOzkfCh9bAMcLAB886QgAP5wCDg9SGVcIMSIaPV6pAXbDAX7FAXq1AS9FIQB/QZcCcjAOiAEaNQZrQzA8fLQBhAHOAYAB0gFkugEZRIESkwixAVSlAo8BFglGBz8BSj3yAZ0BggKXAW85MxJMQMABtgGsAbgBLT77AeoHDhFSF1cILR4WR07NAWrpAW7vAXLZAS9XKQCDAUGfAm4sEIgBHDUIY0cwSHTYAXT6AXD8AVjgARVSrwTjCvACKfQDa7QCb5QBZwxLWh9XDk48jgJ8zgJ02gJkmwEgqQrcAgE7pwgAIzzBCsADAAA8F1wnbC0pFQofWwD/DwAfPLUNABnKAwAAZCWIATk1Gw4fTwCzDQAfOvkKAA=="],"载":[1000,"DAcKDAoKFgcPDB0KC50LdwAFbh1bACcAAaoF9QEAjQHUAQYTOhtHAwG9AQAAYgA/AD8AAYgC5weZBLQBBPgEIqQGLqkDGg0hvgIn7gZr2wQ9DhEyFRcDoQzUBAAAZCmUATs9Gw4fVwCPDAAfPLkJAJkBqAMAAGwpmAE7PRsKH1sAyw4AHzrpCwCfA6ABDhFaE1MMORwmLXqLAZYBmwGWAZEBNzMhAG8z8wFkLAx8Gi0Gczs4MpgBlgGcAaYBiAGaASk28QO2BAITRhtLBwHTA/MBAAGiBKEVjwYOD0IPTwJekwGyAqMCtgOLAsYE4QH/Ak8jHswCVpQE8gGQA6ACkAK2Ak2eAccDpgXYARmQAkmQAU0kQyoxZg9DECIsqgFowgFiVyBbBgoRPhlHAwL9ATTdA6gBlwPQArMClQJVNBEsBBkeJCZYgAEhPjUDO6cCWDEgLxsRHhueAQK+AS5XHrICZv4C0gLOAcQDQqAEAbQCqwSHAQAAbCuUAT05Gw4fUwCfDQAfOskKAJEOmQEAAEQZbCt0MTUXDh9XAOMbAB863RgA"],"较":[1000,"DA4QDAwMCwcKCwoKGL0RwAZIqQGkApUCnAPXAZgEmwHJAjMLE1IBdjUjK5YDVsYEigL2AvgCX/gBsQoEDg9KGUcEGk9ytwHWAcUB9gLDAcYEwQGnA1krJNQDeswEhALIAoYCkAH8ARV0O6ICiAIxxAJ5qAF1KGU2QXYNSxgeSroBngH2AZQBdzSDAyMKD0YTPwKKAZkBigODAtcBUzsUdEbUAbgBtAHWAUVyuQHqA8QBI+gBWWBdAk9KL3oFPx4GNFp0fmhHJpUJ6QEAAEQbZCt4MTEVDh9XAI8PAB86kQwA7xCbCwAFbiFfACMAAZoH9QEAkQHcAgYTOhtLAwG1AgAAYgA7ADsAAYADrwa3BowBDvQDNvwEStECLA0h5gExmgWJAccDVRIhPw3FCOgFAABgJYgBNzUbDh9TAMMJAB88lQcAkQH0BAAAbCmYAT89HQ4fVwC3CwAfPNEIADeqAg4RVhVTBjEgGj1ipwF6wwGCAcMBercBM0UlAIMBP5MCciwMiAEaOQhrQzQ8gAGyAYgBzgGAAdIBZLoBIUY="],"辛":[1000,"BwwHDQsLCwy5DY4NwAEb8AFJaE0ERUYtbgNDGBIsbmCGAVo/IMUD7w0ABXYjZwAnAAHEB4kCAOkHsAMGD0oXQwBKPc4BkQHuAZEBczlTAFRIpAGwAZgBuAExTJUExAEAAEgdeC18MTkZDh9bAM8XAB88oRQA+QHLBgAASB14K4ABNTUXCh9fAMsYACM6oRUAkQOoBAAASBl4L3w1ORUOH1sAyxsAIzqdGAD7ENIDzAE38AF5aHECWU41dgVDHgpCZpABigGKAUs0"],"辞":[1000,"DQsIDQwLCgoNBw0NCwSlE44NsAEbxAFJTEsGP0YlcgE7Ggo6jgGMAU8spQPrDQADMhleEUMAJwAB1geBAgDRBagDChNCFUMAOjmuAYkBvgGNAV85TwBERoABqAFwsAEpSrMICagBM8QBb1BlDk9KL24DOx4APEKAAWp8OyypC9MFAABAG2gpcC8tGQ4fVwCbDgAfPK0LAI0C/gMAAHAtmAFBPR0OH1cAmxAAHzq1DQBdoAUAAHArlAFBORsOH1MAiw8AHzypDACnFdMLAAU+EVoRNwArAAH8BQFAAQCRAj+pBwABObcHAKEEHAAAbgBfACcAAfgG+QEW5QHvBpUBUL0CeQ4LWhU/BQHHBAAFRhNeDysAJwABxAXJA4oHGgtiAUcOtgEd5gM7ngQtgwINFyT4ARqMBFjMA16VASpN7QMAAEQbbCtwLzEZDh9XANcMAB882QkAVcMHATu3CAABPA=="],"辰":[1000,"CAkOCxALDg0L3QkkbAyEAyzwAz6BAiIRHbIBKeYEkQHjAkmlAcIHPREBqQb7ATFxOBwxHktKKyMHpwGyAWwaPB4BGgHkBY0O1gMAAEgfeC2EATU5GQ4fXwCPEgAfPNUOAPsR0AIBLrkCQS8AAbUDAIUBJr0CfskCjgK7AusBhQFDEtwBugHMAZYDOKYDAcgBAbYDmRWAAQAASB14LYABNzkVDh9fAJMWAAE6vRIA+weLBVipAcAClQLEA9UBtASZAc0CLwcVugELR2W6AkD6A7QBggPyAYoCsAJPwAGFDNcBFg0+CT8KbiG2AlvWAlmjAScrGoQBNqQChgGMAoIBWTDlAeoBAABMGXAtfDM1FQofWwCbFwABOtUTAA=="],"边":[1000,"BhIfBCUMC9EU7gwGEzYbSwMBmwECeSaNAnqVAvoBgwKeA+MBuwJXMxzMAnqEA6gCtAHGAjjKAgGWAQHeAYEIsQOZAVKxAnsSDUoPPwEO9wFK7wJ25QFXK04n1gEjgwEAACAWMCsQKhDWAR5zBgUkVAPcAQe8AQcpADgARAohDjgaXOABQOwCEe4BZQABO9sPACM8qwOpBzAAOAkhE7QBY6wDZaQEI+kCANACAMQEBNUCCAEbWgleOQ8trgEA6gIA/gIAzwEA7gIAkgQ4lgOKAbsBeCIWPgEjEy4dsgFrwgF3SzEUHS8R6wGeAWgi+AFe9AFcwAE+0wPECvABN6gCe5gBbxxdNjd2CUcYJkKqAZQBzgGSAV82+QTJCvcBPwHqBbsEABc6nQQAmQFo2QKNARILWhNPBQ=="],"迁":[1000,"Bg4HCyUMC4kc4AsaDWYARw7+ASGeBUXeBTffAg8TJPwBFqQEQIgETsgDUJ0BIocFowsAB3IhXwArAAH4CYECJs0G8wIAAEwdcC18MzUZDh9XAKsTAB88iRAAxxKvBTQANAklEbgBWawDX6wEIfECANgCANwEBt0CCAEbVglqOwcrtgEA8gIAjgMA1wEA9gIAmgQ0kgOCAbsBcCYUOgEjEyYblgFlpgFtPysUGysR5wGYAVge4AFa1AFWqAE42wPSCuABO5QCe4ABbxhbPjluB0caGkCSAZgBugGQAVc4kQXTCvcBQQHeBbcEABc6mQQAmQFm3QKPARIJXhNPBw=="],"过":[1000,"BgwZCyUMC+kM7AfcATeAAnmAAXcUYTo/ZglDHB44apgBpgGaAXc81QyOBQITQhtHAwH5CQA1OlG+ATHLAQkKHi4wLxA2ELoBHJ8BCgEeAACcAQPUAQfAAQMlAEQAMBQBGAG6Cr0FowIAAEAfYC9wNy0XDh9XANsSAB869Q8A+xKlBzQANAshEbgBY6wDZ6gEI+0CANACAMwEAtkCCAEZWgdeOwsrsgEA8gIAggMA0wEA7gIAlgQ4mgOKAbcBdiYWOgEjEyobrgFrvgF5Ry8YHTMR5wGaAWQk9AFg7AFcuAE+zwPACugBO6ACeZABcSBZOjdqCUcWHkCuAZgBygGSAVs0jQXNCvcBMQHaBdsEABc6vQQAmQFm3QKPARYJWhVPBQ=="],"运":[1000,"CBgJDQwLJQwLkRWgBw4RchFfFnEOTkH2AZsBpgKjAbYClwGTATsHGJEBAA4/VkU3B3+oAQAAVAoVCHQ0gAKgAfABtAHIAawBOUKXB5EFtAEG9AQanAYmrQMSDSHKAh3yB2PfBC+VC54EkAJT4AKpAbQBlQEwdTJJegtLHBpEjgGWAboBmAHGAYwBWzbZBKQDAABIG2wteDE1GQYPMg8rAPsSAB884Q8AZ6wEAABEG3ArfDEtGQofWwCTDgAfPIULALsQ0wkwADQJJRG0AVmsA1+sBB/tAgDYAgDcBATdAggBG1YJXjULKbYBAPoCAIoDANcBAPYCAJoENJIDfLcBbiYUOgEbESodjgFhngFpNy0YFy8T4wGSAVQc1AFa0AFUoAE6ywPcCtwBOYwCe4QBcxBZOjl2B0MaGkCOAZgBsgGQAVM4+QThCu8BPwHiBe8DABc60QMAmQFm1QKNAQ4LXhNTBQ=="],"近":[1000,"BwwQBwslDAvpG/wLOhmLASDCARf2AyuuBCOHAgcLIPgBGpwETOgDUKEBJK8J0wECCS4JIwMBgQMAZyLrAXrzAYoC4QHjAV8zGsgBggHEAagCOLICAZYBAdADtQrjCgAHdh9fACcAAZgHgQIAwQOOAQAARBtsK3wxNRkOH1cAxw4AATyNCwDXEu0FMAA0CSERuAFhtANlrAQj8QIA1AIA1AQC4QIIARdeCV47Bym6AQDyAgCGAwDXAQD6AgCWBDieA4YBuwF0JhY2AR8TKh2eAWmuAXM/LxgXLxXrAZQBYCTkAV7cAVysATzPA8oK6AE7nAJ3kAFzHFs6OW4JRxgiQqIBlgHGAZIBVzj9BM8K7wE/AdwFmwQAFzr9AwCZAWTVAo0BDgleE1MH"],"返":[1000,"CAsMJQ0EEA8NzQeOAvMBQQHmBa8EABc6kQQAnQFm2QKNARYJXhVPBasEzAXkATmcAnuQAW8cXT41bglHGCJCngGUAcYBkAFbOpkErwo0ADQJIRG4AV+wA2WsBCPtAgDQAgDQBALZAgYBGVIFZjkLL7IBAPICAIIDANcBAPYCAJYEOpYDhgG7AXQmGDYDHxMuHZoBZ64BdT8vFBkrE+sBmAFgIuABXtwBWrABPK0J3gS0A2vEBM0B3AK1AZgBjwECW3YdVxpSVLYCwAH+AsQBjgOwAa8BRMUJ7gEBOY8LACM6d9oCASq1Aj0zAAHLAgBlIu0BfvUBhgLpAd8BYTMYzAGGAcABrAI0tgIBlAEBzgKlC8UCsQFUqQKDARYNRgtDAYIBxwHCA9sCtgWTAvcDXScgsANk8ASoApgD7AJdygH9A/gCNhNTGsoBE8oDI84DFaIDC6cBAAci4AESpAQ8xARKjQIq"],"还":[1000,"BwoJDAslDAvlFsQL9gGdApIH3wPfBKMBLxzcAnTIBKwCyAPWAo0BsAGlAgDHAZ8DDh2HAQkB3QYCB2ofbwAnAAHcB40EaawCM4wDedgBeURlKkV2D1MYOkiCAqQBugKYAYsBOJ0F5gQAAEgbbCt4MTEXDh9XANsSAB88yQ8AvxLHCTQANAslEbgBX6wDZawEI/ECANgCANgEAt0CBgEXWgdmOwcrsgEA+gIAhgMA0wEA+gIAmgQ2mgOIAbsBdCYWNgEjEyobpgFptgF3Qy0UGysT6wGaAWQi6AFe5AFctAE8swPKCuQBOZwCe5ABbxxdPjduCUcYIkKeAZYBxgGQAVs67QTTCvcBPQHmBbMEABc6lQQAmQFm1QKNAQ4JWhVPBQ=="],"这":[1000,"Bw8MCgskDAv1DIgIwANvhAXTAbQDtwH8AZcBYG8ORWYPTxZWSKICqgHuArQBkgOuAY4DnAGvAT6ZBJIF1AEjhAJZeF0QT0IzagdHFg44fnaqAW5XJoUJjwNqhwLKA6MDjga3AsMEaR8c+AN4sAW+AogDjgNR7gGVBIYBAABAGWwndDExFw4fVwCrEgAfPKkPAN8S2QcwADgJJRG0AV+wA2WwBCP5AgDUAgDcBAbhAgYBGV4JYjsPKbIBAPYCAIoDANcBAPoCAJ4ENpoDhgG7AXRCKD8nKhueAWmyAXM/LxQZKxPrAZgBXCDoAV7gAVywATrLA8wK9AE7qAJ5mAFxIFs2OXILRxwmPq4BmAHWAZIBWzb5BNEK8wE9AeYFswQAFzqVBACVAWbZAo0BDgleFU8F"],"进":[1000,"Bw4LCwsnDAvFEe4MBhM6G0sDAdUFAJ0BcosCogLfAYsCWTcUnAKMAcQB3gIB5gEBoAbFChcGEzobSwUBqwsABzoXVg8vADMAAagM5QWNBgAARBtoLXQvLRkKH1sA7xMAHzz5EAAt4gQAAEQZaCt0MS0XDh9XAOsRAB86+Q4ApxK5BzQAOAkhFXBTkAJd6AIr4AMJuQIA2AIA2AQC3QIGARdaB2I7Cy2yAQD2AgCKAwDXAQDCAgDaAxraAj6CAnxzYh4YOgMjEyodpgFpsgFzQzEUGysR6wGYAWAk6AFe5AFauAE8swO8CuQBOZwCeZABcRxbPjduCUcYIkKeAZYBxgGQAVs47QS/CvcBPQHSBbMEABc6lQQAmQFm1QKNAQ4JWhVPBQ=="],"远":[1000,"BwshCwslDAv9EKgICqUBTo8CvgHbAdYCsQGTAkkbIKQCcJQCggJYugIBwgH9Bw4ADwAjAQkBjwUAEygRUQDtAQBQAHwCHQIYAhgIDQwUGDyUASFUMQANhQI8CywZAREAHVoj+gEN5wEAowIAfgCCARgyNAEwAewFqQZ6AABIG2wreDU1FQofVwDHEwAfOq0QAGe4BAAASB14LXgzORcOH1sAlw8AHzzxCwD3ENkJOAA0CSERvAFfvANluAQf/QIA2AIA5AQA5QIIARlaB2Y7Dyu2AQD6AgCOAwDbAQCCAwCmBDaiA4QBuwF2KhY2ARsTJh+GAWeOAW83LxgXKxPvAZIBUCDMAV7MAVyYATyDA9IK5AE7kAJ7gAFvGFs+OXIHRxoaQJIBmAG6AZABUzi5BNMK7wE/AdwF/wMAFzrhAwCZAWTRAo0BEglaE08H"],"连":[1000,"CAsXCwsLJQwLsRnkBwAAQBtwK3AvNRkOH1sA1w4AHzzZCwC3BMwFDg9WFVMKNR4uP6IByQHKAd8BxgHRAUdNJQCPAUGPAnYwEJABGjkGd0M8OJwBogGkAbgBnAG6AYABpAEpPrUFkQQGEz4bSwMBwwcACT4VWg0zAC8AAb4IgQiPBAAASBtoKXgxMRkOH1MAnxMAHzyVEABlzAcAAEQbcCt4MzEXDh9XAJ8SAB86kQ8AlxLLCDQAOAkhEbwBX7QDY7gEIfkCANwCAOgEAOUCCAEZWgdiOQspvgEA+gIAjgMA4wEA+gIAogQ2ogOEAb8BdCYWNgMfESYfjgFnngFvNy0YFysV5wGQAVQi0AFc0AFcoAE8qwPkCtgBO4gCe4ABcRhZPjluB0caGkCOAZgBsgGQAVM45QTpCvcBQQHkBecDABc6yQMAmQFo2QKPARIJWhVPBQ=="],"迟":[1000,"CA0QDQQEJQwLqRLEBogDYfwDtwGsAqMBdH0ST3oTUxpKRIICpgG6AqwBygKeAZMBPt8E1gUBNrECSS8AAcUDAGsi5QF+5wGCAtMB4wFXMxjIAXjAAZYCOKoCAZYBAcYDsQsAkQFSyQJ9EgteEzsFAb8EAAVGE2IPKwAnAAG8BVmLBAE5pwsAATrBC4wEATm7CwABOq8HuQk0ADgLIRG8AWOwA2e0BCP1AgDUAgDYBALlAggBF1oJZjsHLbYBAPoCAIYDANsBAPoCAKIEOJoDigG7AXgmFj4BHxMuG6oBa74Bd0cxGB0zE+cBngFgIvgBYOwBXLQBPqcDsgrwATmkAnmQAW8cXTo3cglHGCJCqgGUAcoBkgFXNtkEsQr3AT8BzgXDBAAXOqEEAJ0BZtkCjQEOC1oTUwU="],"退":[1000,"CwoJDQ0NBAQNJgwLuQyQAmwQ5AI0vANE5QEmFR1aGbYCU/4CYcsBL6kBtgoBE/sBAAFQAToBAJECOYEKAAE7zwo2PREB4wnDASVVODg5PlkjDeMBhgFYICwgARoBpgmFEMcGDgs+BzsIThniAUXyAUdjHSMWTCq8AXC0AW49KLcJT4gDR5AEmQG0ApEBiAF5BlFuG1cWQkaOApwB0gKYAeYChgGbATKtCNABATuvCwABPLELugIBOa8LAAE6hQq0ApUBUMECexILWhU7BQHvBAADRhViESsAJwAB8AXPEO8JNAA4Cx0ToAFjiANhqAQdiQMAyAIAyAQE0QIIARlWCV45CyuyAQDmAgD6AgDXAQCqAgDCAxrOAkCGAnh3XCIWNgMfESofogFnqgFtPy8UGSsT6wGWAWAg5AFc3AFarAE81wPICuQBOZgCe4gBcRxbOjd2CUMYHkKaAZYBwgGSAVM4hQXRCvMBPwHcBbMEABc6kQQAnQFm2QKNARILWhNTBQ=="],"选":[1000,"CQogCwsHCyUMC6UR9gYWuwG6AZUC/gLJAc8CRxcakAJanALOAXCAAgmiAdUHBAAPACEBCwHzAwAPIAtBAM0BAEgAZAAVAiwAFRQQFjiWASFUOQANhQI4CyAXAREAG1Ij2gET1wEAgwIAdgB2GCo0ASwB0ATRBJwEAABEG2wrdDE1Fw4fWwDjDQAfPOUKALMH7AEKDUIZQwBmpQG+ApcCwwFdPxKQAXLgAcYCQbAB9QcmAhNGG0cFAcsF/wEAAZYGqQiDBQAARBtoK3QxNRcOH1cAmxIAHzyVDwC3EvEENAA0CSURtAFXsANdsAQh9QIA0AIA5AQC3QIKARlWCWY5Bym2AQD6AgCOAwDXAQD2AgCeBDSWA363AW4mEjoBHxEqHY4BX54BazsrFBknE+cBlAFcHtABVtABVqQBOLMD2grkATmQAnuEAXEYWz45cgdLGhpAkgGYAboBkAFTONkE5QrvAT8B7gWLBAATOuUDAJkBZNECjQEOCVoTTwc="],"透":[1000,"DggQCBwEBAwOCQoHJgwLzRWgBokBSq0CexYPbg2KAQc/Ai9W7QEzDh0+V0JXHx8pAIcBP5cCdDAOkAEaOQRvQyAgSGJAZBEggwQAPvcB0gO/AssDYx8e+AJ2zAK2AiXSAb0J5QGNAUaZAnMiE3MFGo0BggG1AWslPhW+ARdnAgAWGi4nDiYOtgEYYwgFIEgBxAEHsAEFJQA0ADwIFQg4FFymAR2EAZ0BAAE7jwUAATyBAeYBATnrCgAjOvEIygN8VZQDkwHcA2nlAR0DFZ4BCytb3gEwmgOIAc4CuAFvcJ0HqAIeC2IAQw72AReKBS/CBSHPAgUTJvgBDpAELvwDOrQDPp0BGpsGsQPCAZ8B+gT1AZMDVScixAJegAT8AZkBkAGhAgC5CHYAAHgvpAFBQR0OH1cA2xMAHzrVEADjBYEDAAVyHWMAJwABpgWBAgCTDd0JNAA4CSETpAFllANdvAQZlQMA3AIA4AQC4QIGARlaB145Dym6AQD2AgCKAwDfAQC6AgDOAxjaAkCOAnJ7XCIYOgMfEyYdmgFjogFvPy0YGSsR5wGUAVwe2AFa2AFapAE6xwPSCuABO4wCeYQBcRBZNjdyB0cYGkKSAZYBsgGOAVc4/QTTCu8BPwHcBYcEABc66QMAlQFk0QKNAQ4JWhNPBw=="],"途":[1000,"CRYMDQoLGCUMC6UUmAIALy5NogEzqwEHAhwaLiMQIg6GARZ3CgEeAABoA5ABBYgBAxkANAAcEgESAb4GgQIA1QKxA/wBMcACcaQBbyxdLj1uC0sWHkTCAZQB9gGMAXMwmwYxDg0+C0MGSj3mAYcBogKBAZ8BLy8ahAE87AGeAbQBqAE1RMUJ/gMAAGgjhAE3ORkKH1cAgwsAHzrNCACFBbEBAABAGWQneDExFQ4fXwCzEgAfPMkPAPsF8gV+baoD4QGSBMMBowJDGxqEAlDcA+YB+AKAAl10mQMzBg06EUsD2AGRAaQF6wGRA0EHGzIHSiMuLwsX8gJk3gSmAp8O6QgwADgJIQ+8AVusA120BB/tAgDcAgDkBALhAggBGVYHYjkLKboBAPoCAIoDAN8BAPoCAJ4ENJIDfL8BbiYUOgEbESodjgFfmgFrOy0cFS8V5wGSAVgg0AFW0AFUoAE6wwPcCtwBN4gCeYQBcxRbPjlyB0ccGkCOAZYBsgGOAVM4/QThCvcBPwHiBe8DABc60QMAmQFm1QKNAQ4LWhNPBQ=="],"通":[1000,"CxsMDwQHBAQNJgwLtRmUCYEBUM0CfQ4JWhU7AwGjBgAxLkeWASufAQcCGiIsFxAmDnoWZwYBIAAAXAOAAQN0AxkAMAAgEgEUAeoGqwuKArACFYwDOeQBP1w9CjNKHW4EMxZqOo4DepsCMpkKqgGxAVKlAosBFgtKBT8BYiOiAlO6Akd/GTMUZCT4AWLcAWZBKJUBAAE7zw4AIzy1CdsKAAVuHV8AJwAB7Af5AQDxBcMEATvzDQABPPUNngIBOfMNAAE6gQHFBQAFOhNaDzcAJwABlggBQAEAkQI/5QwAATv7DADPBrUGNAA0CyERvAFftANjsAQj+QIA2AIA4AQC4QIIARdWCWI5Dym6AQDyAgCOAwDbAQD+AgCiBDaaA4QBvwF0JhQ2AR8RKh2aAWmuAXE7LwgLBhcXCecBlgFYIuABXtwBWKwBPrsDyArkATmYAnuIAXEcWzo3cglHGBpCngGWAb4BkgFXOPEE1QrvATkB3gWfBAAXOoEEAJUBZNECjQEOCVoTTwc="],"速":[1000,"CiUMCwkLDQQNCw3pBpACMAA4CSURuAFdrANhuAQh9QIA1AIA5AQC5QIIARdaCWI5Cyu2AQD+AgCOAwDbAQD6AgCeBDaaA4IBuwF0JhQ6Ax8RKh2SAWWmAW8/LRgZLxPjAZQBWCDcAVrUAVqoATrDA9oK5AE7kAJ7gAFvGFs+OXIHRxoaQJIBmAG6AZABUziBBeEK7wE9AegFgwQAFzrlAwCZAWTVAo0BEglaE1MH2QyFAb4BtQGGBaECmwNlLyDMAm6IBK4CnQGiAaUCANkB1AYGFTobSwUBxwsAB0IXVhEzAC8AAcgM9wTjBwAFOhFiETMAJwABgAQBPgEAlQI96QwAATv/DAD5DJ8CATv/DQABPMEM3AKVAVDBAnsOC2ITNwUB7QIABUYTXg8vACcAAeoD2QH6AgAARBtwKXwzMRcKH18A1xIAHzrFDwCfBfUFxAInsANlhAJnZF0KQWoVUxA6MN4BbIoCao4CXnsg"],"逢":[1000,"CycMCwoKCg0ODQsEuQbWATQAOAchD6gBTaQDS7wEGYUDANgCAIQFBOkCCAEbVgdiNwclvgEAkgMAlgMA4wEApgIAygMW2gI4lgJegwFKJhI6Ax8NIhuCAVGKAVszJQwLChMTB9sBjAFQGMgBSrgBSJABLrcDmgvwATegAn2MAXMYX0I7dglLHB5EmgGaAcIBkgFbNpEFowvzARkB4AXDAwAXOKkDAJkBatUCjwEOCVoVVwf5EM8BAABoKZABOT0dDh9bAJ8OAB880QsAsQNzAABwKZwBP0EdDh9XAKcSAB88tQ8AI5AEAABkI4gBNzkbDh9TAJMPAB883QwAX7IFsQFOlQJ9JhWHAQO6AssBmgitAqMFUScikANAzAW+AbQE8AGpAYYB9wgrjAFduAOVAaQEcdwET7kCFwMVSgVqNRMtkgMw1gWaAcYE3AG3AZIBpQXeAQoNPgtHBnpZ5gK/AaIDqQHbATkrGLgBRNwCvgGwAtQBXWDlBOUFAhE2FzcDAZ8GAAc6EV4PLwAzAAGMB6EG+gMBO48KAFE8"],"遁":[1000,"DAwKDRANDQQEBCUMC4EXmAsKL3sJCkMepQEenQEPPbcBAARAALYBAMQBA1bJB4MBAABwK6ABQT0bDh9XALsQAB86wQ0AuQLMAjoZiwEe6gEX4gQvmgUhuwIHEyTkARDsAzLkAzqcAz6RARz/C80BAgcuCR8DAYUDAGUa7QFa8QHOAekBswFhNxiUAYYBgAGuAiC0AgGQAQHYA/kF7woABzoTWg83ACcAAdYGAUABAI0CP/kIAAE5iwkA3Qc6jQFMsQJzDglWFTMDAckFAAVGFV4PKwAjAAHCBokBswUBO4MKAAE8hQrqAQE5gwoAATqFCugBATuDCgABPOMJ1wMsADwJIQ+0AVW4A1u4BBv1AgDcAgDwBALpAggBG1YFYjkPKboBAIIDAJYDAN8BAPoCAKIEMp4DeLcBaCYUQgEbESoblgFbogFnPysYGTMR2wGUAVQc4AFU0AFQqAE2xwPyCuABO5ACeYgBcRhXNjtuB0caHkCaAZYBvgGQAVM49QT7Cu8BPQHsBZsEABc6/QMAmQFm1QKLAQ4LWhVXBQ=="],"遥":[1000,"DwwLCw0ICwoMCwsEBCUMC9kQkgu0ASfMAV1cWQpHQi1uATsYAjRScnZmQybBCxkOD04RPwRyWaICsQGTAT03FmBM4AHmAV1y8w1PsAEjyAFPVE0GP0olZgU7GhZAngGUAUc0qRGgAToXiwEelgITxgUr9gUh4wIJEyaEAhC4BDC0BDjoAza5ARiPC+8IAhNGG0cFAU33AQABdgEivQFVPQ8BhwIZAF85nwJSHBBwIikIQz0BhAK5DcoEAABoLZQBOz0dDh9TAMcNAAE8yQoA+wZqCg06C0MCclHmArEBvwE1MxZgLLgBfKABiAExPJUOwwQGDzoZQwMBxQIABTYTXg0vADMAAbID7QHwAQAAQBtsJ3QxMRUOH1sA3xIAHzrhDwCLBYwCAdUF/wEAAdYFnQexBQE5zwwAATqzBg4sADgJJQ+0AVe0A12wBCH1AgDgAgDkBALlAggBF1YJYjUHKb4BAPoCAJYDANsBAP4CAJ4EMpoDercBbCYUOgEbESYdigFfjgFlOysYGSsT4wGOAVQezAFYyAFUmAE4vwPmCtQBPYACe3xvFFk+OW4HQxoWQIoBmAGuAZABTzjxBO0K7wE/AegF4wMAEzrBAwCZAWbVAo0BDgteE1MF"],"避":[1000,"EQsMChAHDQ0EBAQKCgoNJQwL7RWADZgBHbQBSURFCjtCJWYANxgCOoIBhgFHKokHiQMKD0YXOwAyQ5oBqQFbS0sAIDhAjgE4kAEVPrMFA5QBQ4wBeRRjPjtiCTceBEpetgE3QPsJkAIBKpkCPSsAAYMCAGkWhQJOmwK2AZMCnwF5PxaIAaQBcOACHN4CAaABAYYC3Q73CgAFbh9bACcAAboG9QEAmwnkBIUBRqUCbw4JUhM3AwGxAwAFPg9aDycAIwABpAQB7wWBAUSRAmsOB0YTLwEBjwQABT4RWg8nACMAAf4EddsDATvjBAABPNkEqAYBO+cFAAE86QWkAwE75wUAATzxEIEEAABkJ4QBOTkZCh9XAIMLAB86zQgAbfsBAABkJ4gBOTkbDh9XAO8JAB86tQcAiQGIBwAAZCeIATs5GQ4fVwCTCgAfOtkHAIsN1QkABTITUg0zAB8AAa4FAToBAPEBOYEEAAE7kwQA6wbjAywAOAklD7gBVbgDW7wEH/kCAOACAPgEBPECCgEbWgleNQ8nvgEAigMAmgMA3wEA/gIApgQwngN4vwFqJhI+ARsRJhuKAVuKAWc3KRgZKw/nAYwBWBzIAVbIAVKYATabA+gK0AE78AF5eG8MVzozbgdDGhI+ggGSAZ4BjgFPNskE8QrjAT0B7AXrAwAXOskDAJUBZM0CiwEOC1oTUwU="],"部":[1000,"CgsNCwwVDAQKBCipB5ANsAEdzAFLWE0GQ0YpbgE7GAZAmgGUAVsslQnJAwYPQhVDBCormgF3tgF/WzcvDDREaKgBWJ4BGTaNA7MCAABAG2wpdDEtFQofVwCXEAAfOpkNAEn2BAAAQBloK3AtMRMCDzYPKwDfDgAfOuULAMMJ0QWlAj/xBgCBAUydAm8OC0YPNwMBxwQABX4fVwAnAAH4BKsHAAH1BAAHbh9fACMAAdgFKZoFqAE1xAFtUGMKSUYtagA7GgY4RnxuejMuuQr/CAE7lwkAATyVDtwLsQJNMwAB4QwAAy4TXhNDACcAAY4N0QgAATvTBwABPIUGAK0BUrkCmQEmE48BADIxkgGJAaIBkQGiAYUBQy/4AVWkAq0BhAGrAQFTBJMBggKPAcsCBwAgGjgbDBoKggEQWwYBIFwA9AEAPQA8ADEMQBBERgFCAHTqAfIBkwJ8NDZ4ngF8rgFspgEpPg=="],"都":[1000,"DAQEBAkKCgcNKQ8ECu0F5gXRCAABN88IAAeJAs0IAAE5ywgAC5MC0QgAATnPCAB/ygUBOIkCNw8AAccGAAlyIVcAKwDPAuYL8QgAqQFyAABwLZgBPz0dDh9bAM8LAJsBlQK1DQCxAXAAAHQrnAFBQR0OHVcAqxAA8QWyBZEDFQITQh1HAwHbBP8BAJUG8QEnAJEBUMECeQ4JYhc3BQHVBQAFQhNeES8AJwDNDeAMKwCpAVK5ApcBKhWLAQAyMZIBhwGeAZEBogGBAT8v7AFVnAKrAXyrAQFPBJEBhgKRAbsCBwAYCigSHhMIGgyGAQ5LAgEkUADoAQA9ADwAMQw8DkBKAT4ActYB8AGHAnowNnScAXyuAXCiAdMKlgHpAlcSD0YLRwiOAYsBngOlAo4EmQKGBfkB9wJfKxjUAmrcBI4C+AOwAoQDvAKdBT7NBwABO8sHAH88AVCxAk8vAAHfDAAFNhVeEUMAIwA="],"酉":[1000,"BiENBAQWDKUT9AsAEwAbAQ0BswUAEygRRQDZAQBAAHQAGQIUABwADQIUAigEFQQlAA0FQAUwFwETABdWH+IBDdMBAIMCAHIAehgqNAEsAZAG/wOFAwBbNrMBogGpAcoClwGXAjsnHIwCVowCyAFQ3AEBdgGEA4ECAOUM/wgBOecUAAE61RSrAgE70xQAATyHAZgJrQI/nRIAjQFWtQJ5FgtKEUMFAbsJAAM6E2IROwAnAAHyCd8SAAHXCQAHbiFjACcAAb4K0RbWAwAATBt0L4ABMzkXAg86DysAoxsAIzrtFwA="],"里":[1000,"BwsMDQ0EBASlAReRGADRAYABAABIH3wtfDM5GQ4dWwDHGwDFAt4DhRMAyQF8AABMG3AvgAExORkCDzoPKwCzFgDVE7IJJwCZAVTJAn0SC1oVOwUBowYAB04TYhErACsA6xKkBwFCAQClAkHVEQABOesRAAHXBgADPhdiETsAKwBRwASlEwABN6MTAAHHAqUTAAE3oxMA4Qi2Bo0CAAG3DIsCAA=="],"重":[1000,"CQwLCw4EBAQNDeUBiArFFwC9AXQAAEgbcCl4MTUXAg02DysA1xoA0QHRB5UUALkBbgAARBloKXQtNRcOHVsAjxcA2wLhAa0YAMkBfAAARBt0L4ABMTUXCh9fAM8bAM0W6A2RAoUBOhuPASL+ARP2BCe2BR3KBRPXAgEPKNACDNgFKrwFOOAEPPMHhQGJAgABmQyHAgCPCLIEkRIAATmPEgABxgKlEgABOaMSAJ0RvgIjAI0BUM0CexILWhU7BQGRBAIFRhNmDSsAJwCTEo4FAUABAKECP/UQAAE5hxEAAbkEAANCFWYPNwAnAA=="],"野":[1000,"DQsNDQ0EBAwEBBYPDgTlAZgEuQoAqQFqAAA8GVwlbC0pFwofVwCHDQB7hQOAAQqYAySUBDLQBDy1AiARIaYCM8IGiwG7BFcOEyoVIwMf0gwBPAEAhQI71QkAATnnCQAB4wUABTYTWg8zACcA3QrIBicAkQFQwQJ7DgtaFTsFAZ0FAAdKE2ITJwAnANsJ2APhCgABOd8KAAWNAt0KAAE52woA2Q6UBJACG+QCWcgBYUhZFj9uFUsULkLuAYIBqgJ0iwEktwHUAZELAAE56woArwGnBP0MAAE51wwA7QU0hQIAAekGADM+U7oBN8cBCQIiKjQnDjIUvgEYlwEKAR4AAJABBdABBbQBBSUARAAoEgEYhQbqBi8ApQFUsQKRARYHRgU7AzoxrgF3wgFvWyczEDg2fIwBaIwBS5YFLwC1AVatApEBJg9/A1otlgJrsgJlfyUvEFwu6AGGAdABggG7Eiz5AQAB8Qr3ARk="],"量":[1000,"DAQEDQ0EBA0NCwsLBOkH2grZDwABOdcPAAGNAdkPAAE51w8AwQ7IAycAlQFQxQJ7EgleGTcFAZMDAAVGEWYRKwAnAMsPlAQBPgEAnQI98Q4AATmHDwABuwMABUITXg83ACcAXbUDvRAAATm7EAABlwG9EAABObsQAKkP3AMnAJEBUs0CfQ4LYhc3BQGVAwIFShNmEScAJwCnEJgEAUABAJ0CP8EPAAE71w8AAdEDAAc+E2YPMwAnAOcE9gXxFwC9AXAAAEQZaCl0MTETCh9bAPMaACPRB/UXAMEBegAARBtwK3w1NRUKH18AhxsAiQKYAvETALEBbAAAQBloJXAvKRUOH1MA1xYAqQqsBYECAAHlBv8BAA=="],"金":[1000,"BwoLCwQMDB3dB+wHrQsAsQFuAAB0K6ABPUEbDh9bAKMOANsEvQLZFADFAXYAAEgbcCt8My0TDh9TAPMXAOMB3wSpFwDJAYABAABMHXQvgAEzORcOH1sA1xoAtQy2CIkCAAGdCIcCAKcHrgTMATnoAX1kbwJbSjN2Az8eBkJikgGKAYoBSzapDxaNA08OD0YTOwSGAWO6Ar8BlwFFNxRANpABlgGQAagBrwWACY4BZ6YD2QH+A9MBrgSvAZsCQRsg+AFGmATOAeAD8AHsAvIBUWzdAzkCEU4PSwOMAVv0AqkByAOVAfQDf4kCMwcdNgVmH0YtDxm+AlLaBN4B3gOGAg=="],"钱":[1000,"Cw0MCwweCgoOCwsOnR3yBBIPSglHCI4CuQGGBY8C9gXDAbcDRRskiANWvAXeAdgErALxAcoBdd4BAABQE3wlhAElOREADzITIwPTD6EBMza9DIIBE/oDAABQF3wjjAEnORMKI1cDuw5/KziZC2T7A6YDzAEVhAJFhAFLGEU2MWoLRxQWLI4BZK4BWE8eRTYCEz4dSwUC7QFQzwPUAZsDjAPBArECYzgTNAIdHigmZIIBKT41BUetAmA3JDcbDyYXcgWSARaWASpHHNICdroD5AL6AcgDZpIEAaACgwazAQAAaC2QATs9HQofVwCHCAABPJUFAM8E3wpUGLwCYIQDfs0BRCUZVimOAoMB0gKdAbcBUX2ACT0PAe0H5wErbTQcKxZDQikbCbsBngFkGDQeARoBrAfhBI8CAABAGWQpbC8tFQ4fUwCHCwAfPKkIAGH0AwAAQBdgKWwtMRcOH1sAtwgAHzzhBQCnAZ4ETmv6Af8BsgL3AZsBXzcQVEqsAcoBmAHYAYAB0AElUK0DKwYRPhU="],"锋":[1000,"Dg0ODAQKCwoLCgoOCgoO6RPqDAYPOg9LAEpf5gHLAaYCsQGnAUE7EoQBRtwByAGoAd4BMWY/nQJ4Y/wCnwHgA3moBFedAhcDF0oDYjUbKe4CNIoFogHyA+YBmwGYAdkIXrEBTpkCgQEmFX8AigLhAbYHyQKnBVcjJNgEZPQG4ALNAeYBUQABOZMJAEU6uQmjBQAAZCecATU9HQ4fVwCnDgAfPMkLAN0C9QIAAEAXaClwMS0TDh9bAMsQAB866Q0AP9oCAABoJ4wBOTUZCh9TAPsMAB86uQoA1wGMAwYTPhlLBQGRBwAFOhVaDy8ALwABigjPCfIEAABoK5ABOzkbDh9XAPcGAB86sQQAtwPdClAYlAJk1AKAAbEBRikZRinqAYUBogKdAZsBUzn4CD0TAe0HxwEjVTwwJQxBJjMbDY8CfFwoNCABGAG4B8UE8wEAAGgpkAE9PR0OH1cAkwoAHzzBBwBR0AMAAGgpjAE9NR0OH1MA1wcAHzyZBQDPAZAEOmfGAfMB/gHrAY8BVTsQTEiMAcABeNIBWMgBFVChAzkGDzoV"],"错":[1000,"Dg0NBAQHBwoKCgoOCgoO/Q9zAAM6F1oNNwArAAH2BgFAAQCVAj/xCQABO4cKANkIPJUBUL0Cew4JXhM3BQHpBQAFRhViESsAJwAB6AaRAbsFATuPCwABPJkL6AIBOY8LAAE6xQroCQYTPhlDAwGXBfcBAAHeBacDEQYTOhlHAwGXBfMBAAHeBcEKwQEAAHAtlAFBOR0KH1cAuw8AHzzZDACxApMCAABwK5gBQTkfDh9TALsRAB881Q4AlxCaBAAAaCeIATk5GwofUwC/BwBBPJkEAMcD2wpMGIACYLwCeqUBQikXPifWAYEBigKdAZcBT03uCDkRAdcHwwEpVTwwIwhFIjEbC4cCflgiNCIBGAGmB90EiwIAAGQrjAE9PRkOH1cAuwoAHzrxBwBV6AMAAGApjAE7PRsOH1cA9wcAHzq1BQB7kARObYIC/QHCAvUBswFdNxRgSsgBygGwAdwBjAHUASVSlQM/BhFCFQ=="],"长":[1000,"Bg4PCwsJDo0PzAZsmQH4AoMC9APNAdQElQHJAi8HF1oBggE3Hy+iA1SiBYIC4gPkAocB5gGJC4IFGg0+AzsOpgFBwgONAY4EjQG2BH+TAjEnHoACOpAEnAH4A6wBrAOmAZUBTOED4wQAAEgbcC18NTkXDh9bAO8aACM8zRcAkw6GBgIPRhdXAwGhAQYALgBqAGcAAXYBdkv3DHwOqAM+mARWoQIuERnCATeOBa0BhwNdiQHoDEETAbcL8wE1eTwoLxpPQjEjCdcBsAFsHjgiAR4B9Ao="],"问":[1000,"Bw0NBAwLBBv9EpYIkQFOvQJ3EgtaFTsFAZMFAAVCFV4PKwAnAAGSBr8HpwYABToVXg8zACsAAdQGAT4BAI0CPc0IAAE52wgA1QiJBAE70wkAATyfBcQJ4AEnnAJdiAFhHFE6NXYJRxYeOJYBfLoBeFcqvQGrAgYVOhtPBQGPCwAJOhdaETMAMwABkgyRF1wBOZsOACM6qQ0AiQFU0QJ/EgtiFzsDAdUKADEyUbYBM8cBCQYgKjIvEDIQrgEalwEKAR4AAJABA8gBB7QBBSEAQAAsGAEYAZoL"],"闰":[1000,"CAwLBBsECwoLxQWYDdABHfwBT3hTFEc6MWoHQxQeMIYBaqIBZEcifZUCBhU6G08DAacLAAk6FVYPNwArAAGkDJkYaAE58w4AIzrtDQCFAVLNAnsSC1oVOwUB9woAMTJPugExwwELBiAqMCsQMhCyARyTAQoBHgAAkAEFyAEFsAEFJQA8ACwYARgBuAvTCf0CAecG/wEAAegGvQfTBQAASB1oLXwxKRkKH1cA7xAAHzzlDQAVxgQAAHAtmAE/QR8OH1sAxw0AHzzhCgDtAZIEAABEF2QpdDExFw4fVwD7DgAfPIUMAA=="],"间":[1000,"CQQEBA0JDAsEG6UU5AIBO7sJAAE8yQmKBgE7ywkAATzBCfUCATuzCQABPKkI9gKNAUqlAnMKCUoRNwMB6QYABUIXXhEvACcAAeQH4wlAoQI/JwAB2wcABW4lXwAnAAGICJMEqgTkASmYAmGQAWEYUzY3dgdHFh44ogGAAbYBelcqxQGVAgYVOhtPBQGjCwAJOhdeDzMALwABpAyFF1oBOZcOACM6oQ0AiQFW1QJ/EgteFzsDAeEKADM2T7oBM8cBCQYeKjIrEDISrgEalwEKAR4AAJABA8gBB7QBBSEAQAAoFgEYAaYL"],"防":[1000,"CAwMHwQMBAoprRGGDdABI/wBXXBbCE9GMXYDQxoGNHZ2lgFsVybpAe0CDv0BcqsDlgLlApYEowKrA3UnGugChAG4A7AC6AHcAliWAwXqAbUI3QKhAVS1AoEBEgtKDT8DEoECTv8CfvMBWy1OKeYBJYMBAAAeGjQrECoQ5gEicwgBIlgD5AEJzAEHLQA4AEAMIQxEHmDuAUT+AhH2AVEAATnvCAAZOr0K4gMAAEQbaCt0MS0ZAg82DysAvxIAHzzFDwDPD4ACATuHBwABPHdArQI/LwABgQ0AAzIXWhE/ACsAAbANrQYArQFSvQKZARYLVgdDAS4tggF/mgGHAZIBfUMt3AFNgAKjAXShAQFRAIsB8gGJAasCCQAiFjgXDBoMbhJLAgEiSADIAQA1AEAAKQw0DjhCATwAbLoB5AHjAW4sNmSYAXCkAWCcASU6"],"阳":[1000,"BigKBAQEFrUJlgwrALEBVsECnwEqFYsBAD47zgGtAdIBqQFXO9gBSfgBowFwnwEBSQRbanvqAT/HAQUAJBY8GwwWCnIQQwYBHkAAxAEAKQBAAC0OPA40QAE6AGauAdwB3wFwMDRsjgF0ogFkmAHHBjgBQLECPy8AAYENAAMyF14RPwArAH2wDZEHAAE5jwcAlQubBdEMAAE7zwwACZkFyQwAATnHDACLAc4LAUCxAj/RCQCVAVi5AnsWDVIRQwMBgwwABToVYhE7ACsAAcIMkwoAAbMMAAd2I18AJwA="],"阴":[1000,"CCkKBAQEBBsR0QmWDCsAsQFWwQKfASoVhwEANi2KAX2aAYMBngF3Qy3cAUuIAqUBdKEBAUsAiQH+AY0BqwIJABgKKhokDwgaCnIQRwYBHkwAxAEANQBEACkMPBA0QgE6AGiyAd4B7wFyMDZwkAF0pAFomAHXBjoBQK0CPy8AAYENAAM2F1YRPwArAHmwDZUHAAE5kwcAxQwu9QoAATfzCgABjQPtCgABO+sKABudA5ULAAE3kwsAlQrYBycAhQFW1QJ/Eg1eFTsDAY8LADM2T7YBM8sBCQogLjIrDi4SugEYlwEKASAAAJABBdABB7gBAyUAPAAwFgEa7wrSCwEUATCxAkMvAAGpBQCRAUKbAsoBhwKKA+UBywJbMxiAAmC0AtwBrAH2ATyWAgGWAQ=="],"阻":[1000,"ByoKBAQECg6pCZYMJwCtAVS9Ap0BFglWCUMBOjvCAasBygGpAVc5zAFL8AGdAWyfAQFLBFlqe+IBPb8BBQAWCioSIg8GFg5qED8CASBAALABACkARAAlDDQOOEABOABqpgHYAc8Bbiw0aJABaKABZJYBswY4AUCtAj8vAAGBDQADNhdWET8AKwB5sA2VBwABOZMHAO0LzQP1CQABOfMJAAvNA/kJAAE59wkAvwblA4ESAKUBcgAAbC2QAUE1HQ4dUwDPFACFBcoMAUKpAkHZBwCNAVzdAoUBJhmPAQkB3wv/AQAB9gu3CAAB9Qv3AQA="],"附":[1000,"CBkMCgwoCgQNqRjuDJkDFQYVQhtLBQHtCwA3LlOqATe/AQkCICY6JxIqFJ4BGocBCgEgAACAAQWwAQOcAQUdADgAJBIBGL8L7AdJLKkCNwoNOhEzAwHlCAADOhlWETMAKwC9A7QK8QoAmQFwAABkLYgBPzEdDh1TAJ8NAGHXAcwBP/wBeWxvDFc+NW4DOxoWQn6SAZ4BjAFLNMsIqAUrAK0BVLkCmQEWDVIHRwE2ObIBrQG+AasBUzm8AU3gAZ0BZJ0BAUsEhwHaAYkBlwIFAB4WPBMMFgxiED8EAR5AAKABACkAQAAhDDQQMD4BOgBomgHaAbcBbiQyYJIBZKABVJYBywU4AUCtAj8vAAGXDQADNhVWET8AKwCFAcQNtQYAATmzBgDVC54BnQNBChE6EUsATnGCApMC3gKPAt8BazMWsAF4lAKsAsgBsgI="],"际":[1000,"CBYNDQsLBAonpRUmADM2Ua4BNa8BCQIgJjAnEiYOmgEafwgBIAAAeAOoAQWUAQMdADgAJBABFAHMB4UCAOMDtQIODzoPSwJGZdIB7wGuAusBvwFbLxaUAWrgAYgCnAGOAilutQkVhAJruALLAaABsQEciQE+UXoLSyIGTmq0AaIBtAG2AagBV0SRBJIDAABEG3QvfDE1GQ4fXwCTEgAfPPUOAAfMBAAASBtsLXgxMRUOH1sA9w0AHzrxCgDfDUoBO4MHAAE8e0CpAj8vAAGBDQADMhdWEUMAJwABsA2pBgCxAVK1ApkBJhOHAQA2Pa4BqwG6Aa8BTznAAU3kAZ0BaJ8BAU0EjQHeAYMBlwIHACASOBcMFgxeEkMEAR5AAKgBACkAQAAhDDAQLEABOABsmgHaAcMBcCw0WJABYKIBVJYBGTo="],"陈":[1000,"ChYMCwoKCxgECib5FSgAMzpRrgEzswEJAh4mMiMQKhKiARaLAQoBHgAAhAEDrAEFoAEDHQA4ACgSARQB1gWBAgCJAr8BgAJJtAKXAZgBiwEgcUJFfgtHHhJWpgG8AeIBsAFvRNMFGQ4RRhU/BKIBowG+A5MC7wFZLxa0AWzoAsoCfbQBjQj+AwYTOhtLAwGpAgAAbgBHAEMAAfYCxQbzAQAAbCuUAT09GQ4fWwCfDgAfOsULAL0CpAUAAEQXbCl4MS0TDh9bAIMSAB86gQ8AhwWIAg4RVhdXCjEgIj16rQGWAcUBqgHJAZoBtwE7QyUAfz2TAnQsDIgBHDkGd0NAPqABtAGoAdABoAHUAYQBvgEpRNcHgwEBO88GAAE8d0CpAj8vAAGBDQADMhdeETsAJwABsA39BQCpAVK9ApkBJhOHAQA6Pa4BrwG2Aa0BTzvAAUvgAZ8BaJ0BAU0AjwHWAYMBlwIHAB4SPBcKMhiHAQoBHjwAqAEALQA8ACEMMA4wQgE4AG6eAdoBvwFuKDRYlAFgogFQlgEhOg=="],"降":[1000,"Cw0MDAQLChQLBAopuRCWC6wBhQGwBNEBtAWHAeECGwEVTg9SOwsn2gIu/gSuAYIE+AGnAZoBlQTOAQoPShU/ArYBrwHyA48CiwJVNxiQAUSkAsIB9AHoAVl+iQfNAbEBUp0CgwEiFYMBAIoC6wHWB8ECzwVPGyL4BGCMB9gC0QHsAZEBAAE5rwkAITqFC70IAAA8F1wnaC0xFQ4fVwCjDwABOrkMACngAwAAZCeMATs1Gw4fUwCfDwAfOuUMAJ8IwQESEVYTTw4xHg4bOltGXR8fIQBrNfcBYiQOdBotAmc5ICJIakRuFSKlCbwCBhM6GUMDAZkHAAc6E1oRMwAzAAGQCI8KpAUBO9cGAAE8d0CtAj8vAAGBDQADMhdaET8AKwABsA2BBgCtAVK9ApkBJhOLAQAmLXp9jgGHAYYBfTstwAFN6AGfAWyjAQFNBI8B3gGJAZsCAwAWCiYSIBMIEg5mED8EASBAAKwBAC0APAApCiwQNEIBOABwpgHeAccBcCg0YJYBXKQBVJoBITo="],"除":[1000,"CQoLFgwKBCcMGdkNlgjBCQCdAWQAAGQnjAE5ORsOHVcA/wsAywKNApkOALkBdAAAQBtsK3AvMRUOH1cAkxEAvQeAA/0BAAHtBwAxLlGiATOvAQkCHBo0Iw4iFI4BFHcKAR4AAGgDmAEFhAEDHQA0ACQSARS9BNwDgAJFxAKRAaABgQEoZTY/dg1LHiJKxgGwAe4BqAFnQMMUmggBQrECQS8AAYENAAMyFV4TPwArAHmwDY0HAAE5iwcAuQU6KwCpAVTBApkBFg1SB0cBOj3CAa8BxgGxAVM7wAFL5AGlAWChAQFNBIkB4gGLAZMCBwAiGjoTDBYMZhI/AgEgPACoAQAlAEAAKQxkHAFuAGiSAeQBxwFwLDZolgFsogFcmAHZBc0H8QJLFh1zCkpNjgKnAc4ClQG/ATcjHJwBRIgCsAHQAb4BwQbuCIIBfbID7wGSBM0BmwJFHxy4AT74AqoBxALGAfABygE1WsEDMQYPPg1HA4ABZ/wCqwHYA4UB9QExBxtSCXI9EyfOAmC+BKgC"],"随":[1000,"DSMNGSYECQsMBAQECQv1DdoBMAA8CR0PvAFn7ANL8QIB4AEApAMC6QEGARlCB0YxByl6APoBAIYCAIsBAIICAPYCMqICbn9YNiI/ISYXlgFTmgFfNyMQGSsP0wGKAVga1AFIyAFMnAEw6QmCCwYRRhdDAUaJAeoBgQLKAtsBywFLNxScAVaEAvABuAGgAjGWAaEFmwSBAUzBAnkSCVoVOwMB7wUAMSpHigErjwEFAhoaLhsQGhBuFFcIAR4AAIABA5gBAyEARAABIAG0Bv8RoAOpAVCxApUBIhOPAQA2O7IBrQGyAa8BUzmUAnXgAe8BAXEAjQHOAYMBkwIHAB4WNhMMFgxeED8CASA8AKQBACUARAAhDCwONEIBOgBqkgHcAb8BcCg0YJIBZKIBVJYBHTitAQABO/8FAAE8gwFMqQJLMwABgQ0ABWolXwAnAAGuDZEM0QrvASkBogXjAgAXOsUCAJkBZNECiwESCVYVUwWTA/4FsAFB0AF/VHECV0Y1agE/HgJAVpQBdpABPzbBD78HATmTBwABOpUHlAIBOZMHAAE6lQeIAgE7kwcAATxtyQcACW4jUwArAAHqB00+1QEvLwChB4QDAABEG2wpcDExFwofWwCXDgAfOpkLAA=="],"难":[1000,"CwsNEQQECQsKCgoM4ROQDbgBKdABW1xXBkdKK24DOxoSTKYBqgFXOucQrQTgApMBxAOPAvgB5wFUtwEib3oZTyIWbr4B+AGWAvgBugLiAY8BWt0GqAKhAVKdAoMBFg1CBz8BMqsBugHvAp4C6QKeA80ClwKJATsW2AGOAdwC2AKEAvoCqAGAAy2yAYEBAAE5xwgAIzqZFXEB0wn3AQAB1AmrBekKAAdyI1sAKwABxgqNAYoBpQEhMwC9DNsIAABIG2grcDE1Fw4fVwCXDwABPPULAC2oBAAAaCuQAT09HQ4fVwDrDQABOvkKAKkB+gMAAGgrkAE/PRsOH1cA6w0AATr5CgCJAvoDAABsK5gBPzkdCh9XAMsOAAE8xQsAuwe4AgoPRhc/Ap4B2wHCA4cDhwKHATcShAFm+AGOAtwBsAJJnAE="],"雀":[1000,"CwsLCgQKCgsKDA0PjRD8B6ABFbgBOUw9AjVCIWYBNxQWMIoBdEckjQKKBQITQhtLBQG9AwAFOhFaDS8ANwABsATDB8UGtQJBMwAB9QYAAzIXXhE/ACsAAaQH3QsHAZsG/wEAAZwGxQiDAwAAbCuYATk9HQofXwDzEgABOvEPAIUB4gIAAGwplAE7QR0OH1cAxxIAATzJDwDFA4sDAABEGWwrdDExFQofVwCDFQABOtkRAAHqBgAAeCucAT9BHQ4fVwC/EwABPKkQAN8C8AWwAimUA2ncAW9QYR5DbhdTFjpIkgKYAcYCiAGXATDvCVESDT4JQwZ2P9YCjwGeA4UB2wEvJxy4AT7kAqgBqAKwAV1M/Q7xARYNQgVDDsYBZcYExQHOBa0BogaHAasDKRsikAM2hAagAbAFxgGwBNoBwQFy"],"雨":[1000,"CAwMDAcbDQwMtQe0B9wBF5QCR5ABTyhHLi9mDT8WHi6iAWbKAVxjHhGJA+ABG5gCU5QBVRxJLjVqCz8WHjSmAW7KAWRjJMsF1geVGADJAXwAAEwdeCt8NTUXAg82DysAwxsA9Qw2gQIAAa0MAAVuI2cAJwCRC4QKIwCJAVTVAn8SCV4XOwMBiwgANTJNsgEvvwEJBiAiLicQKhCeARqLAQgBHgAAgAEDsAEFoAEDJQA4ACAUARaXFtIIAUQBAKECQ/EUAAE5hxUAAa8JAAc+FV4TOwArANkO0AjoAReoAkmYAU8wRSozYgtDECowugFm1gFeZyIthQPkASGgAlGUAVkkSS4zagtDFh40rgFy0gFoYyI="],"雪":[1000,"DQQEBAQEBwsODgQEBA2ZG5YKATvjFgABPIUUywMBO7cGAAE85QXiAQE74wUAATzfBd8BATvjBgABPN0G4gEBO+cFAAE8gQrZAgAFciFnACcAAeAGhQIA5QdyAABIF3AreDE1FQ4fVwCnFQAfOo0SAMkD9QGtAVa5ApUBEglKBzcBQjPaAYEBXy0zDBwqOG44bAko+xVYSGkKnQFqaUsXRheiAQAjIhoiRDY9EmwgjAGaARdahRTRCgE5qxMAIzrZE6YCATuDEgAjPLUSmgIBOdcSACM60REAlQFUyQJ/EgteEzsFAe8EAAVGE2YRLwAjAAHuBQ=="],"雷":[1000,"DgQNDQQEBAQEBAQHCw4O0RCGBQGLBf8BAAGMBe8G8wUABz4TXg83ACsAAaIGAUIBAJkCQdUQAAE55xAAtQ86kQFQxQJ7DgteEzsHAZcFAAVGE2IPKwAnAAGWBlmtAgE70xEAATzZEb8CATvTEQABPKEViAoBO6MXAAE8+ROrAwE7swYAATz9BcwBATn7BQABOs8FywEBObMGAAE6uQbOAQE7+wUAATz9CbcCAAV2H18AJwABqgaBAgCZCHIAAEgbbCl4Ly0VCh9bAO8VAB865RIAkQPtAakBVLECkQESCUYFOwFCM+IBgQFjKzMOICpEbDhqESTjFVREaRafAXJpTxdGFaYBAiMiFiBANkEQcCCgAZoBE1w="],"需":[1000,"DwcLDQ4ECQcHGQ0KBAQEBMEQsgYAB24fZwAnAAGIBoECAKkIcgAASBloKXwvNRkOH1sAgxYAIzz5EgCdA+EBpQFSpQKNASIPbwM6L9YBfVspNw4gJjxqPGgJIqcWUkhjCpkBamVLGUIVqgECIyAWIEQ4PRJsIIwBkAEXVuUXTwE7txcAATypDNsELiOGAV+KAVk/IY8BADA2aJgBITKFBvsFAAVyH1sAIwABuAT1AQDLBpkEAAVuH18AJwABwAT5AQCFCwCBAU7FAnkOCVYTNwUBgQMAMypLkgEtmwEHAh4WMh8QHg5yGlsGASAAAIwBA5gBBSEASAABIgHCA/8R2wQABz4RWg83ACMAAYYFAUABAJECP4kTAAE7nxMAkRSUAwAAdCugAT9FHQ4fWwDHGgAjPM0XAGfcAQE5ywYAATr1BbABATvzBQABPK8FrQEBO9MGAAE8zQasAQE7hwYAATw="],"震":[1000,"EQoODQwQCgoLBAQEBAQHCg0OpQkIYAbUAhysAybhARQJH2YTugI58gJHxwEh0QGyBEERAaMDhwIrYTAcKyJBQicfB5MBmgFsGjweARYB6AKpBQCcAYcBpAS5AdgFb6EDFwMVUgVmOxcvlgMuigWOAeoD4AGTAaQBjQylARYNOgM/CooBJa4DUcMBHzMccCL4AVLoAVhJIO8T6AMBMLUCQzMAAfcBAFEewQF+xwGKArkB3wFPLxrIAWy8AfABOPgBAXYB+gHdFZMCAABwKZgBPUEbCh9fAIMWAB86lRMA3wGmAgAAaCeUATc9HQ4fVwCzEAAfPOENAM0DqAIAAEAbaCdwLTEXCh9XAMsVAAE8uRIAtQOEBAE7qxcAATyhFM8CATnHBgABOuEFlgEBOd8FAAE6iwWRAQE72wYAATzVBpYBATnjBQABOq0JhQIABXIdYwAnAAGqBYECALEIbAAAdCmkAT9BHQ4fUwDPFQAfPMUSAO0CyQGhAVChAosBFglCBTsBOifOAV9bHTMQKCxkigEVLvcVREBZEo0BaltHEz4TngEGHyISHkA2QRBgGIgBfg9I"],"霜":[1000,"EgQEBAQEBwoMDgkLCgwNBAQEDakcuAoBO/MXAAE8rRT5AgE70wYAATyVBrABATmXBgABOq8FsQEBO+sGAAE85Qa2AQE7qwYAATydCo0CAAd2H2MAIwAB0AWBAgCtCG4AAHQppAE/RR0OH1cAhxYAIzr9EgClA9MBoQFQpQKNASINcwM2J64BY1MfNw4kMESOAQ0wsxZOPFkiiQFqWU8VQhGeAQgfIBYgRDRBDmgWmAF6C0rtBMsGggG3AeIDpwLTAm0vHIgCduwCtAJlqAGVAgDpAdgBAhE+G0cFAesGAAU+FVYPLwAvAAHgB4kFiQEAAGgpkAE3PRsOH1cAuwwAHzztCQCfAq0B4AETlAJFlAFNKEsuM2IPRxYaMqYBZs4BWGMevRDIApUBUsECexILVhU7BQHvBQAFShFeDy8AJwAB6gaRAc8FATvvCQABPPEJ9gEBOe8JAAE68Qn4AQE57wkAATp97wQABToVWg03ACsAAfwGAUABAJECP7EIAAE5wwgA"],"露":[1000,"GAQEBAQJBwoNDgQOBAwNBgoLBA0EBA0NBN0YmggBO88GAAE8iwUEATvjBgABPIUSkgEBO5MGAAE8hwUEATuzBgABPKUMnwoAB24jVwAjAAG2A0Uu2QEvLwCzAqwFAAVuHWMAKwAB6ASBAgCdCG4AAHgroAE/QRsKH1sA4xUAIzrhEgCpA7sBoQFOnQKJARIJSgU3ATYlygFbUxszECQqYIYBESybFkw4Vx6HAWpbSxM+E6YBCBsgEiBEOD0OZBiYAXgHRqEYSwE7gxgAATydFKMEpQFKhQJ3FgtKCUcB/gG7AeoGnQK/BE8nHtQCQNQEtgHQA+ABjQF8jQEBATnLBwBVOjM3iAFlyAOXAcQEX8ECFwEVRgVaMxcn0gM+xgXmAbsBtgHNA54BCg06CUcCWkWGApkBugKFAasBLS8WjAE4iAKYAdQBqAFJUNMMywQGI2MHAcsCzwERAZoDnQhIAABcI4ABMzUZCh9XANsEAAE6oQIA2wnnApgBCJgEJKgFMOkCGg0hggIh2gVl8wM5HiM7Ce0G5gUBpwTfARcBwASFEakCgQFEmQJpDglCESsBAbsCAAVGEVoPLwAjAAGoA4kBAAE5+wcAATrtB58CATv7BwABPIMM/AMAAzYTVgsrACMAAf4CATgBAPUBN6UGAAE7twYAqQU8gQFEoQJtDgdSEzMDAfkBAAVCEVYNIwAjAAHqAm2LAgE5qwcAATo="],"青":[1000,"CA0EBAcLCwobyQe0BgE+AQCdAj35DQABO48OAAHhBgAJOhNiETcAKwBdygX5DgABOfcOAAHJAfkOAAE79w4ApQacC5UDEwITPh1LAwHTBIMCAIcL8APRFAC9AXIAAEgbaCt4MS0TCh9XANcXAP8BlQPtFwC9AXQAAEAbcCl4MTEXCh1fAO8aAPUCpgLZEQC1AXAAAHAtnAE9QR0OH1cA0xQA6RCJAycAiQFO0QJ9DglaFz8DAcEFAC8yTbIBL78BCQYeJi4vEC4QogEWjwEKAR4AAIQBA7wBB6gBAyUANAAoFAEY"],"靛":[1000,"EQwLBBkNBAcKCgoNFQoECgQOmRHACzRnBosBRlVuJWYASiACNjEmWB50gAENWM0D3AGsAR/EAU9MTQpDSiluAzscAkKOAZYBUyzTB+cIATuvCAABPJ0H1AGBAU7NAnkOC2IVOwUBlwUALypHkgEpmwEHAhgaLh8MHg5yFl8GASAAAJABA6QBBSEASAABJAHgBcMG5wYABTYTWhEzACcAAZQHATwBAIUCO5kHAAE5qwcAuQf3AgE7swgAATylBqwKAhNCG0cFAfsE/wEAAcgFiQbBBAAAcCuYAT89HQ4fVwCvDQAfPMEKACXUAgAAYCWIATc1HQ4fTwDvCgAfPL0IAOEB1AIAAHArmAE9QR8OH1cAqwwAHzy9CQC9CIcGBhNGF0MBFoMBeqMC7gGJAssBYycWkAFspAGgAky6AgWQAYEBwwJkmQGoAqUBpAM9mQIAQADIAQDQAQJJAAEZOgU+NQElLgCmAQCqAQA3AKoCALIDVKoC1gFfwgHVCbICAABsK5gBPz0dDh9bAP8FAAE6gQMAswKMAwHnB/MBMAG4B/EFfgAAcCuYAT1BHw4fWwDLDAAfPN0JANECgAMBO78LAAE8/QkAoQFQoQKLARIJSgU3ATYlrgFrPx87DBAeLFwgXA0e"],"非":[1000,"CAQLDAsLBAQL+QucAwE5mwoAIzrlDMwJBhM6HUsFAZUNAAc6G2IRMwAzAAGaDpkP/QQAAEgbaCl0MTEXBg8yDysA2wgAATy5BQC1AuMCAABIH3QtfDUxFwofXwDrCQABOq0GAIEBgAgAAEQbcC10MTUXDh9XAJsJAAE66QUAow2jAwE5zwgAIzqVCaQDATmzCQAjOvkSsgIGEzodSwUBiw0ABz4bYhE3ADMAAZIO"],"靠":[1000,"Dw0NCwoKCgQECwQECgoKC9EWvAiRAU7JAnkSCV4VNwMB6wEAA0oRYg8nACsAAeIC4w7NAgAFPhFmDTMAIwAB9AIBQAEAmQI//Q8AATmTEADlAsIEBg86C0cCak/KAqUBuwExKxR8QOAByAFBVvUJBgYTPh1HAwHtAgAAdgBHAD8AAboDnQyxAgAAdCmkAUFBHQofXwC7GgAjPMUXAK8BzgIAAHAroAE/QR8OH1cAgxMAPTylDwDRAesEATmPEQABOoEF0QUBO/sJACM81Qy2BAIVPhtPAwGDBgAHPhNaDzMAMwAB/AZl5wIBOasIACM60QjiAQE7rwkAIzz5FnsAAGgpkAE7ORsKH1sAwwgAATzZBQCNA3UAAHQrmAE/QR0OH1cAxwoAATqxBwBBtAQAAHArnAE9PR0KH1sAzwkAATzBBgCvBHICFT4bTwMBgwYABzYTYg8zAC8AAfwG"],"面":[1000,"CAwVBAQECgQEuQHyC4UYANEBfgAASB14LXw1ORUGDzIPKwC7GwDxAacCAUCxAj+5EwCJAVa5AnkWC0oTPwMBpQkAB4YBI1sAJwAB4AnzEwABwwkAB3IhZwAnAJ0IwAe5BwABO7cHAAG1ArkHAAE5twcAgwe5ArkVAAE5txUAnQnqC4kDADo/ngGNAZoBhwFDL1sAGDI0igE0kgGbA7cC/QEAAd8I+wEA5QfgCP0BAAHfCPsBAA=="],"革":[1000,"CQsMBwsLBA0NBJ0BkAKlGADVAX4AAEgdeC2AATM1GQofXwDbGwA11AmFFwDFAXgAAEwZbC2AATM1FwIPNg0rAKcaAK0MwwGJAgABmwoAB3YjZwAnAPMEqg6NAxECE0IbRwUBlwQABzoVXg8zACsA9QmOBY0DEQITOhtHBQGPBAAFQhVaDzMALwD7CKIBiQoAATmHCgDbBM8BAUABAJ0CP5EQAAE3qxAAAakDAAU+EWIPNwAjAK0RigQnAJUBUskCfRILXhU3BQH9AgAFShNmDysAJwDHEJoBvREAATu7EQA="],"音":[1000,"CQsNDAwLDQ0EBMUNlA28ARXgAUNoRwQ9PituBT8UHjy+AYgBXyzBCv8CDg1KEz8EPjOyAXHGAXVnL08AQDyMAZgBfJ4BLUK3Cw28AS/UAWlcYQpPRi9yAT8aAjpSenp4PyyREv0BAABIHXQtgAEzNRcCDzoPKwDvGgAfOsUXACHABAAASBtwKXQxNRkOH1cA8xcAIzzlFACHAtMFlQFQwQJ5EglSFTcFAbsFAAdKF2YRLwAnAAG+BpsNmwYABToVYg83ACsAAcgGAUIBAJ0CQZkOAAE7rw4AnQ7DBAE7uw8AATy9D8YCATu7DwABPA=="],"顶":[1000,"CBEMDQ0KCwsW9RbuBwIROhtDAwalARqbAn7zAbICxQGeBKEBtwM9JyKAA0TcA6gBgALKAWT4ARCmAgGsAfkB6wW4AimcA2vkAW1UXR5DdhdTFEpCogKWAcYCjAGPATLbBSQABToXYg8zAC8AAaAHAUABAJkCP/EKAAE7gwsA0Qk8jQFMqQJ1DglOETMDAYMGAAVGE14NLwAjAAH2Bs8D3AIuP3qNAYIBgQE/LVsAFC4shgEokAENOoEIdAAARBtoKXgxMRcOH1cAuw8AHzy1DACHD0gAAEQZaCt0MTEXDh9TAJcLAB88lQgAf4ULADM2Ua4BNbcBCQIcKjQjDC4UogEWiwEKAR4AAIQBA7ABBaABAyEANAAsFAEYAYALgQIA"],"顺":[1000,"CREMDQ0KCgsLDoEY8gcGETobQwMCpQEanQJu8wGKAskB4gOlAYMDPS8i1AJEoAOoAeAB0AFY+AEMqAIBsAG1AuEFjAIx2AJxwAFtOF0uPXIPSxYyQOYBlgGCAo4BezSzBQwAAzYVVg83ACcAAaQHAT4BAIkCPc0JAAE54wkAwQg6iQFMqQJ1DgdOEzMDAYcGAAVGE14PJwAnAAH8Bq8C2AIuPX6NAYIBfzstXwAULiyGASyOAQU4rQZwAABwK5wBQT0dCh9bANMOAB883QsA4wtSBhM6GUcFAbMMAAk2E04RLwArAAGwDaMBdwIRPhtDBQGhCgAHMhNODSsAKwABlgubAUgGEzYdSwUBnwYAqwFGwQK+AaECrwF5Qxa0AbgBaLwDAYACAewG"],"须":[1000,"CQsLCxENDQwKC9ENiAUOEToLSwLmAYcCogXtAvsDdSMktAOMAbwEjAO5AZ4CrQLyAg4PQglDBOYBswGGBbUCgwNtMyDUAoIBqATeAsUBzgHJAoIDDg86Bz8E5gGZAeoEpwLfAm0vILACgAGQBNYCwQG2AbENowUKD0IXQwAOuQEqrwKOAfEBtgK/AaYEkwGzAzcnJPgCQOQDmgGMAsQBfPoBIL4CBcoB5wO3BQAFPhNaDzcAKwABhAcBQAEAlQI/yQoAATnbCgDNCTqJAUqtAnEOCVITMwUB+wUABUYTXhErACMAAfQGkwSBB7gCMZwDd+gBdVRpHkVyFVMWPkiiAqYB0gKaAZsBNHncCTI5doMBggF3OylfABQqKHwkhgEFNIEIeAAARBtsK3wxNRkOH1sAqxAAHzyZDQA="],"颐":[1000,"DhEMDQ0KCgQVBAQLCAsKkRjuBwIROhtDAwanARahAmrzAf4BzQHSA6MB9wJBKyTEAkSYA6gB1AHSAVT8AQyqAgGwAdUB4QWMAjHcAm24AWs4XSo7bhFLFjY+4gGUAYoCjAFzMr8EFAADMhVWDzMAIwABoAcBPAEA+QE7gQkAATuTCQCFCDyFAUihAnEOCU4RMwMBgwYABUITWg0nACMAAfYGwwLcAio/do0BeoEBOy1fABQuLIYBLJIBBTjJBmoAAHApmAE9PR0OH1sAkw0AHzy1CgCjD90HAekD4wEBAewD8wLwBIUCOe0DAHVEhQJlDglGETsDAcEEAAVqHUsAHwAB9ASnBAAB4QQABV4dUwAfAAG6Bd0EnAMBtQPnAQEBuAOdBL8HATnHBgABOv8CnAcxDwGjCx0AW0ePAmIcDmgeLQhDOQGgCwFyqQJFQwABdQAAcgBvAAF2tQpyAABAG2QndDExFQ4fVwCjCwABOpEIALECtQoAAGwrmAE/PR0OH1cAmwwAATydCQA="],"题":[1000,"DxANDQwKCw0aCwQKBAQNDf0XmggKET4XQwAGkQEe8wFexwHSAZ8B9gJ/qwIvKya4AkTYAqgBmAHkASCyAgXOAecCjQUABTYTUg83ACMAAc4GAToBAP0BOakIAAE5uwgAwQc6gQFIpQJvDglSEzMDAcMFAAc+EVoRKwAfAAG6BrMDhQb4ASPEAluwAV84USI7Zg9DEjI61gGAAfoBdnMorQHKCCo3dnt2dTslXwAUJiR4IIABDTKtBn4AAEgbbCt4MzUXDh9XAN8NAB86yQoApxPPBwITRhtDAxZzcvsBzgHjAaMBUy8WcFyIAfYBSIwCAXx5owF4iQHEAqUBvANTuAQd+QIAYACkAgDMAgDQAgKkAgBtAgEXUgdWOQcnagDSAgD2AgDaAgBzAIIDAMoEKroDcMYC0gF/pgGtCZABAAA8F1wnaC0lEwofVwD/BQABOp0DAJsCygIB9wX3AUoBrgWxBWoAAGgplAE9PR0OH1cAtw0AHzzhCgBZ8gEBO48IAAE8rQiKAgE5qwgAATpx7QIABT4TWg83ACMAAaIFATwBAI0CO60HAAE7vwcA8QU8kQFQwQJ7DgteFzsFAY0EAAVGEV4RLwAjAAGOBQ=="],"风":[1000,"BQ0NIAQQyQnICZwDqQGcBKkCvALzAYgBtwEKa24ZWyI6bJYCgALqAo4C+gL2AaMBZI0MOgoPThVDBLIB+wH2A60DzgTVAs8CezcWoAKIAaAE/ALMA8wDmQH8AYEE3gGpAVjNAo0BEglWE0MFDpMBAs8CKMsCZKcCqAHbAYUBLyANIAgRFCQ2QHAdPi0DM78CQDEcQxsRRiHaASxnLK4BRtYB+AF2yAIygAMGlAMFyAGRAQABOa8RAAE6gwEUATC5AkMzAAHDBQCJASqRAoYBhwKmAu0B9wFhPxbsAYQB4AG6AkTiAgG8AQHGBQ=="],"馈":[1000,"Dg0NEAwHChUEDg8ECg4I8Q6uAQAHOhNeDzcAJwAB3gQBQAEAkQI/qQsAATm7CwD9CTqJAUyxAnMOC1ITNwMBswMABUYTXg0nACcAAagE8wLBAQoRQhdDABJZQqMBngGLAaoCd/4DZYcDJyMqrAM66AOKAfQBpgFM0gENhgHxAd0CpAIjkANb6AFfZFkOPV4VSw5KPK4CiAHWAnyTASq1AZoLAhNCGUMFAbkF9wEAAYQG1QjxBAAAbCuUATs9GwofWwCPEwAfOrEQAOsNxASZAj3dCgB1SJUCaQ4JPg87AwG/AgAFdhtTACMAAegCkwsAAeUCAAlqHVsAIwAByAPdDZ8CATvDDAABPLcGygMODzYLTwI2ebIBnQLqAZMCgwFlOw5AUHzSAWzmAVTmAR1k9QTXAqEBUKEChQESB0oHNwEmKWp1hgFzRyVDACgyRJIBOJABCS6RAQABOf8GADU6CasKUBqYAmLoAoIBuQFEJRVKKfYBhwGuAqEBpwFRgQH+Bz0TAe0G1wEjbTIYLR5BQicfCaMBpAFYFjAaARwBpgaBA04CET4bRwUBTfMBAAF4ASI="],"首":[1000,"CQwMCg0NDQQEBPkHgg3UASOAAld8XQhPPjN2CUMaEjZ+dp4Bbk8mrwbfAokYAM0BfgAATB14LYABNTkXAg06DysAvxsAxQw6nQMANjeOAXmOAXNDKVsAFCggeByAAYUHpgOpAzsKD0YVQwJGMcoBb94Bb28tUwBMOpwBkgGQAZYBmw7fBAFCAQChAkHtDgABOYMPAAGZCAAFPhdeDzcALwChEIIJJwCZAVTFAn0OC1oXOwUB9wcABUoVZhErACsAkw++AZkQAAE7lxAAAYADmRAAATmXEAAB+AKZEAABOZcQAA=="],"马":[1000,"BgwRBBYdBPkUigQAAEQZcCuAAS85FwYPOg8rAOcUAB88yREAsQKOCYUBUtECgwEWC1oNPwMKQyK5AS7LATbLARtZXhe3AQ4wiAFQuAJAogIVaJUBAAE54xIAIzrJB9UBChFOGVsGKSIKNSqlATa1ATqtARs/JQCDAUWnAm4sDoABHDEGV0cYOkC0ATzEATC2AQlAqRH9BJkBUrUCfRYLSg8/Aw7jAVLDAnbFAVcpTiHSAR97AAAeFjArDioOugEeawYFIlAByAEHqAEFKQBgADEUWCh8gAMdygKdAQABOacTAAE6"],"验":[1000,"DQsMDQwKDQ4RCwQWHgTFG1wAAEAXZCdsLykVDh9TAMcRAB887Q4A3weYBpgBW7QBpwFEkQEGa0I/agM3HARWQsQBZr4BN0qdCjMKDUYZQwBOeb4BgwLWAfMBa2NDDkRqjAGYAowBpgI1iAH7CjmgAVu8AasBUJEBBm9GO2YHNyAAVErGAXLAATtKkQqqAgAAYCN8NzEZAh9bALMKAB86mQgA5wGmBWR//ALpAeADuQHxATkHF04DdikTI+IBSJID2AG+AoQCY44BZRB6c+YCgQLKA+sBjwJVJxikAUi4ArwBiALQAdABzgE9WpkDNwoNPhPPDD19SrUCexILXg07AwZVHvsBJosCF3EqC3IHVwggggE4rAIkmgIJZP8HqQlYCrgCJoADNMkBHhEbfiXyAm/zAUMWIzsN8QfQCgE7hwgAIzzpBIcCDhNOGVsGLSIGMRqPASKhASKVARM5JQB7P48CaCwMfBwtCEtJFDQongEkrAEgogEFOuUFrQSJAUydAnUmFXMFCrEBMokCQrkBYnc3HUYfugEfZwAAGhYuHw4eDJoBFlMIBSQ8AZwBB5ABAyUAWAAtEjgaVLQBRLoCEeIBuQEAATvnBwABPA=="],"高":[1000,"CgwEDQ0EDQ0NGwvBDKQN1AEPhAI5iAFJHEM2M2oLRxIeLooBWrIBUFcaiQjHCwE7nwkAATyBCKgCiQFIrQJxDglOEzMFAccCAAVKFV4PJwAnAAHCA5sHswMABUITXg0vACcAAdwDATwBAJECO6kIAAE7uwgAlQryAwE78wwAATy9C6QCkQFOyQJ5EgtaFTsFAa8CAAVKE2IPKwAnAAGuA9MKkQMABUIRXg8zACcAAboDAT4BAJUCPc0LAAE73wsAwwT9CQAFOhVeDzsAJwAB5AYBQAEAoQI/0RQAATvvFADVEzyJAVDVAn0OC14VOwUB2wQAMTZLqgEvswEHBhwiMicOKhCaARiDAQYBHgAAfAOkAQOYAQMhADQAJBIBFgGkBXHUBgAATB14LYABMzkZDh9bAO8aACM8uRcA"],"鬼":[1000,"CiEWCgsODQ0NBATREboFABEAIQEJAdMEABlEE5EBAPEDAKgBAPwBAjECKAIgChEOGBpAjAElUjUADf0BQAswFwETAB16Ie4CD/MCAIcEAK4BALIBGEI6ATQBqgWZCKcBDhFqE2MUbQoyL6oBebYBdVspBxiBAQAGM0I9KweHAZABAAA8CBEERCSMAYgBcIwBHS7XAvsCXAKgAgrYAhKxAQwFH0oPigIptgItowEToQTOAsQBNcQBczRlKkVuDzscBDRWdnpsRyinBs4HBvMBXpsD5gHTAq4DkQKqBdUB9wNPHxy0A17YBOQB/AKSAswBxgJMggMF5AH9AuABDhVOETsCMh+GAUuGAUc3HXMAGCZQbFBwHSy1CYMClQFQxQJ7EgtaEzsHAckFAAdKE2IRKwAnAAHMBrMQuQYAAz4XYg83ACcAAeYGAUIBAJ0CQcERAAE71xEAyRGfAgE51xIAATrZEt8CATvXEgABPA=="],"鸡":[1000,"DAwKDRAECAsKHAQEHt0RmgrEAR/kAU9wUQhDOi1mBT8WFi5yZpIBYEcgoQXNBgAAcCmcAT85HQ4fVwDfCwAfPPUIAO8SvAbcAqcB0AOjAogC8wFsswEaa24ZTyIubt4B/gGmAogCwgL0AY8BYNEH8AGlAVSlAocBHhN3Aza3AbYB+QK2AukC0gPDAs8CgQE3GowChgGMA9AClAL2AqQBiAMtwAGVAQABOZsJACM63QyOAa0CRzMAAXUAAHYAfwABdsEBQzkPAZkGIQBjSZ8CYhwQbCItCEc9AZYG4Qf0ARYrewAyJYoBWTchcwAQMDiUAQ00iQiNCJUBUKkCfSYTdwUOuwFSjwJ6pwFPI0YfygEbbwAAHBYwJw4iDrIBGF8KASJIAbgBCagBBSUAYAAtFkwieL4CHYwCeQABOcsMAAE6wQq0BgE7rwoAATzFCQCRAUytAnkWCUYNPwMKrQEy7wFajQFHH0IbtgEbawAAGBYyIxAiDqIBGFcIASBAAaQBB5gBAyUANAA0BhUKPB5MjgIR+AE="],"默":[1000,"EAwNCwsLCg8KCgQNDREMDwvdDc4KAgs+GT8CKi+KAZEBTz8zCiAyNH4weAkozwGYAQHXBCMBNQEB5QMAB24fWwArAAGOBDkCIwIB2ATfBt0IqAEG0AQa9AUmlQMSDR+yAiHKBlWzBC8aI0MHtQcmlAErnAFZQFMOQUIlZgAvGABIbqABQzjJA0aUARu0AUNIRQo5OiNeAzMWCjqGAYABUyrjBVOMAUlsgwEGaVI9dgU3IiBUGroBJ0SXAhFAhwFGxQFLLSITahNiCB8YHhwwPjkYNBZkXkRqAzbtAfgIgAE/fHUUWy45VgcvGABKWqwBNz75CMEEAABgI4wBNzUbDh9bANcMAB88qQoA+QH6AQE7/woAATzVCcYEgQFGoQJrDglWFTcDAc0EAAU6E1YPJwAfAAHCBYcJuwUAAzITUgkvACMAAd4FATwBAPUBO90JAAE58wkArROCAQYVQh1DAwaDAhq5A2rtAv4BsQK6A/0B5wJrOyCsAnL8AoYC0AG6AmD0AhTCAwWOAs0DY7wBJdgBW2BTCEVCLWoDPxgOLmZwggFmOyR39QMksQGYAb0C9AGNAsQC2wHVAU0PE0oAhgEtJyu+AWCKAvABsgGiAm7UAhfCAaEFgAEAADwVZCloKy0XDh9XAJcNAB88xQoA"],"鼎":[1000,"EA0ECwgLBAkNCw0NBAQEBAS5GbgDiQFKsQJxDglOEzMFAb0DAAVKD14RKwAnAAGyBKUBAAE5vwgAATrbDOYHOQ8BiQYlAG9JwwJmKA50IjUGO0MBjAaNAyICFUIZRwMBTfsBAAF4ASLJA50IBlk6pwGWAZcBqgKFAfsBNTMghAJQ7AG0AUDIAQVqxQYAATvLCgAjPJkQxgKxAkEvAAGvBgAHciNjACcAAdwGqwYAhQFKrQJzDglOEzMDAeMFAAVGE2IPKwAfAAHaBtkQggYCEzoXQwMBuwYABT4VWhEzAC8AAbAHswVKkQFQvQJ5EglWFTsFAf0EAAVGD14RKwAnAAH2Bd8I0QUABzoTWg0zACsAAfwFAUABAI0CP+UJAAE59wkA0Qm/BAE72woAATzdCtYBATvbCgABPJEQvQMBO+MHAAE8gwYAATurBwABPOEPkgUBO9sKAAE8"],"齐":[1000,"BgsKDgsRC7ENjg28AQnsATdwPxBBOitmC0cWIjbOAXprJOkKjwKCAssB3gajAuIIuwGDBTMXHsgEQugHxgHoBY4CzQGsAYcMGrABiwGsBMsB0AWNAbwGWb0DEwMXWgduORcxwgQs3geuAe4FmgLjAdABpRKYAQAASBt0LYABMzkXDh9bAMsaACM8nRcA7wy9BQITNhdHAwHvAQJVWqsB9gGZAboDf+cCLSccpAIy6AJ+xAGSAUyeAQFSAbICoQ4jAhEyFz8DAf8FAAc6EWIPMwAvAAHuBg=="],"龙":[1000,"BSENDAsRmROgCQARACMBDQGXCAAfRBmFAQCZAwCQAQDIAQQtAigAJAwREBgaTLQBJWYxAA2/AkQJMB0BEwAdeiPSAg/LAgC/AwCiAQC2ARpCQgE2AfwInQqDAg4RSglHCOoB4wHmBOUC7gWVArsDZycgkAN4tAWqArgEgAPZAfQBwwbuBPgBIbgCU6QBWTBRKjNuEUcWLjLCAXbqAXBnJvkIqwIAAFAddDGEATU5Fw4fWwDvGgAjOrkXAP8J0gMCFT4bSwUGwwEihQOOAfMCwgLbAtIEtQLXA4MBNyCgA44BiATAAqAC4gJw+AIUkAMBzAE="],"！":[1000,"AgwR4QcCXgB2QAEqACx4QGEAYAB8PwErACl6P5MBvgMrqgMalgEi1AESmgEBOAA4aDZNAFQAZDUBNwA3DpkBJtMBG5UBK6kD"],"（":[1000,"ARSpHfYM6gFbjgOBAvYBywIB0wEA0QH4Ac0CkAOBAu0BW0spxgFA/gKuAa4C5AG2AaICAbQBALQBuAGiArAC5AGAA64ByQFA"],"）":[1000,"ARTFAqANyAE/gAOtAbAC4wG4AaECAbMBALMBtgGhAq4C4wH+Aq0BxwE/SyrsAVyQA4IC+AHOAgHSAQDUAfYBzAKOA4IC6wFc"],"，":[1000,"ARLJBS0KQaoBpQHXAT1BMcQBMugBnAFkqgEBSABOigFmiwEAcgCGAUkBLwAvZDucASU="],"－":[1000,"AQTBG7QF3xcAAVjhFwA="],"：":[1000,"AgwMoQdEagCGAUgBMAA0iAFGbQBsAIwBRQEzAC+KAUdrpgZqAIYBRgEwADSIAUhtAGwAjAFHATMAL4oBRQ=="],"；":[1000,"AgwUoQfqBmoAhgFGATAANIgBSG0AbACMAUcBMwAvigFFwwPhCDM41AE43AF0IWoxQ9IBMpYBUgEuADCAAURxAEAAYA8xFRwfFC8BJQCVAboCxQE="],"？":[1000,"AgwrmQYXWgB2PgEoACx4PF0AXAB4OwErACd2PaMBsAMOOApaATIAMkhQtAFYmQE+mAE6rAFgRGIBPACCAZoCigH/AQBaAI4BCZIBHWcZrQFCLmVOc0o1ShEvADIAVhgXHCSIAcgDqAGBAwCgAgDsAlmkAZcBAV8Aa/IBsQGbAl2yATm2AUtCTQc1C4kB"]}};

}
defs["assets/fonts/PBlossomGlyphsBold.js"] = function (module, exports, require) {
module.exports = {"upm":1000,"ascent":880,"descent":120,"glyphs":{" ":[250,"AA=="],"!":[356,"AgwPxQUdigEAvgFgAUQARMABYI0BAJABAMQBXwFDAEPCAV+PAYYMmAEAsAFTAVEASVb3AVvbAVe3AncAU7gCWtwBVvgBAUoAUrABVA=="],"\"":[447,"AhER1QPqDHwAkAFJAUsAKyJzLm0LL2vxAXsAZ/IBDjAycCJyASwATJABSs0HAHwAkAFJAUsAKyJzKm0PL2vxAXsAZ/IBCjAycCJyASwATIwBSg=="],"#":[615,"BAQEBATBAwC1A6QLsQEAswOjC5MEwATVEAABuQHTEADpEeoD0xAAAbwB1RAAxwerCLkDpAutAQCrA6ML"],"$":[589,"AzoEBO0IH54DAMoDpAEblAEgLngoSQBkAHw1EUNF1wGHAmagATGYAivVAQCIAgCwApIBAWwAUF5m6gFSzwEqlwEg6gJK8gLMAQGiAQBy7AGwAawDYqUCAPACANADoQEdjwESL3IrRwBWAJ4BOB9WU9IBqQJrngE08gEgkwEA+gEAugKFAQFzAGf0AXmNAjWBARe0AjvcAoUBlAGfAQFlAHeCArkBxgNlvwLhAQHQB60BAAHPB5sB0AcBsAetAQABrwc="],"%":[966,"BRAQEBAEqQbOBKYBAKYCXrIByAEBoAEAogG0AcoBqAJeqQEArAEAqAJdtAHJAQGhAQCfAbIBxwGmAl2rATJQAIQBRFCwAQGgAQCiAU6uAYIBRk8ASgB+Q06vAQGhAQCfAVCvAYABQ5USkwWqAQCmAl6yAcoBAaABAKABtAHMAagCXq0BAKgBAKgCXbQBywEBnwEAnwGyAckBpgJdpwE0TACEAURQsAEBoAEAoAFOsAGCAUZLAEoAggFDTq8BAaEBAJ8BUK8BhAFD3w9heyyJEOILfSs="],"&":[802,"BBkLBjOhCB+iAgCWA2zSAbYBAWoAjAHwAuIBrQNWAQohJcIBTaYBqQEBWQBfrAGXAbQCV8kBAMABALQCQoEBPm0dKwBWPYYCcd4CQ6kH1AJrHiEAcFSUAbABZMYBHXT9AQA+gQGKAcUBxgGvAd0BxgPDAxwBOKkHAAE3lwMbCfkGrgEAjgIsezrWAWruAtQBpwFihgFUvgF0mgFeUzCSAV5+ogEBVACcAbgDtAHZAgDcAgD0Ap0BAX0Ae+4CrwHjAk8BCy8wvAFS0AGoAQFmAGC6AWifAQCeAQDSAWkBVQA1TG9xSUgrkAFT0AF1pQFZoAFXkAKRAYgCiQGkApcBtQFb4wEitQMZAzd6Da4BDQ=="],"'":[235,"ARHVA+oMfACQAUkBSwArInMubQsva/EBewBn8gEOMDJwInIBLABMkAFK"],"(":[399,"ARD9Be4EALsBgAHBAqwCsQKBAqkBWyfqA9wB/gPsAwG6AgC6AoAE7APtA9oBXSeKAqkBpgKzAna9Ag=="],")":[399,"ARDFBu4EALwBfsACqgK0Av8BqAFZKPAD2QGABOsDAbkCALkC/gPrA+8D2wFXKIwCrAGoArICeMAC"],"*":[485,"BQ8PDw8PtQekCUeSASpOKnIBIAAqZDxVAFwAYDsBKQAlMm0jS0+RARcJqwIKpgEE3gEOOwpODlI+GSogLowBGlUNRAvEATmFASv5AU0ND2eLATpLXmcnGy4hkgETRxxKGgZMMSQsHLABTHky6QFeIQDpAV2AATGoAU0lGzQhCktDGUobkgESMyQiHlZqP0pnigENEPkBUogBKsgBOj0IVA6QARkZKxwpTj9TDUIL3gEHnwEFqwIH"],"+":[603,"AgQEzQiyAQHECNkBAAHDCLUH9gPDEAABZMUQAA=="],",":[336,"ARW1AvECKzjcATbwAYABLXI1Sf8BRHIeXlABKABCtAFejQEAUACEARc9GxwnGD8BLQCnAfIC6wE="],"-":[369,"AQSxAfADAYQB5QgAAYMB"],".":[336,"AQyhBR+KAQC6AWABQABGvAFgjQEAiAEAvAFfAUUAP7oBXw=="],"/":[400,"AQRR5QKxCZgP9QEAqwmXDw=="],"0":[593,"AhAUoQkfggIAzgOgAZYC2AIBkAIAjgKYAtQC0AOgAYUCAIgCANADnwGcAtMCAY0CAI8CmgLXAs4DnwGHAkJkALABRIwBogFQkAIB0AEAzAFOkAKKAZ4BrgFEYwBeAK4BQ4oBnQFKjQIBzQEAzwFMkQKMAZ8BsAFD"],"1":[466,"AgYN5QEAATyNBCT1AwDdAykBOfcHBAzqAQHsAQHyBvsDIQFE8Qd2PRMPwwIBsQUAcwjtAQVz"],"2":[595,"ASrxAQABmgG8AWjYAsYBlQFW2AF+lAK8AYABrgEBZACYAZICpgHzAQBaAL4BF2cbvQEyW88BHleSATlTAEoAdiofIhRylAKaAagDTvUBAMQDALQD2wEBsQEAZ94BuQG+A9kB3wKTAUIfwgFX4gFrczctRgEjjQ0AAdEB"],"3":[593,"ATzJCB+eAwDSA6wBJ54BHCp8KEkAZACAAT8dU1nPAbsBPFwVqAEbdQC8AgDYArIBAaYBAK4BzgK4AcMCAKMBAAFKkQEAkAIA2AKoAQGsAQCSAYYCmAHvAQBaAMYBF28X4QE0V8MBGkOOATNbAEIAZh4fHBRw+AGOAYQDQuUBALwDALwDxQEBmwEAY8IBpwGeA2/XAg8BHIADCcgDa9ABswEBcwB5ggK5AdYDZQ=="],"4":[593,"ARG9Ch8BvAMBJAGCBz8AjQEYmwSlA9cEzwMpUAEhoQ8AAa8B1xAAAY4BpQryB/UCAAGBDA=="],"5":[595,"ASmVCB+CAwDOA7ABI5wBHCiAASZNAGgAfD8VS1HPAYcBNGAXoAEXdQCsAgDcAsoBAcABALAB0gK4AaMCAHYA1gETZxFvIF26BaEMAAHRAc8LAGGYAVf1BJcBGKgBKMwCHr0BAOADALAE4wEB2wEAlQGeAtEB9gNt"],"6":[595,"ASfNCR+6AgDWA5IBggKOAgG6AQC0AYwCxALwA4ACsAWiAaUDFhUvtgMx0gTvAa4C2wIBzwEApwKQAqEC5QEAgAEAxAFWeLABAYgBALQB8gG8AeMBAIoBAIICN3tFSxohAKACygHlAwCAAgDkAm+4AckBAYUBAIkB7gHdAbIDfQ=="],"7":[588,"AQrVBAAjEuEKsgo7cwEm5wwAAdIBvQ4AAYMBkwjDCg=="],"8":[595,"ATr1CB/KAwDKA8QBAZgBAIoB/ALAAe0CQAEKQRe+AU2qAZ8BAW0AmwGUAp0B8QEA8AEAgAKIAQF0AEp+hAGuAnqPAjzeAkrKAuYBAZABAHbwAbIBoANgiQIAnAIA+AJdwAGZAQFdAGm6Ar8B9wJJAQUvEqQBUpABrAEBcgBy3gGYAdMBAHIAygE5ggFpAUkAP2h/mAJ3jQI5kANZ9ALbAQGTAQB77gG7AcYDYw=="],"9":[596,"ASipAyMXNrgDTqwE9AGAAt4CAeoBAL4BduYB2gFohwEAfgDSAVN+rQEBgwEAtwGwAssB+QEAjAEA2AE2ZThZDScAVk/qAmeDAgD6AQCKA2riAcQBAYoBAKABkALcAcADcJECAMQCAMwDkwH4AZUCAcEBAOcBsgP7ApYGhQI="],":":[336,"AgwMoQUfigEAugFgAUAARrwBYI0BAIgBALwBXwFFAD+6AV+HAYgGigEAugFgAUIARLwBYo0BAIgBALwBYQFDAEG6AV8="],";":[336,"AhUMtQLxAis23AE48AGAAS1yNUn/AURyHl5QASgAQrQBXo0BAFAAhAEXPRscJxg/AS0ApwHyAusBMagIigEAugFgAUIARLwBYo0BAIgBALwBYQFDAEG6AV8="],"<":[603,"AQjNAbgFAUrBDvQDYVfzDdUDASb1DdMDX1k="],"=":[603,"AgQE2RHAA8MQAAFmxRAAAegCwxAAAWbFEAA="],">":[603,"AQihEf4FAUe7DvUDY1j5DdQDASP3DdIDZVw="],"?":[473,"AgwkzQUdigEAvgFgAUQARMABYI0BAJQBAMABXwFDAEO+AV+RBrIIAH3KAYsB4wEtwwEnigEdWisHLQNjdwAvUiI2IkgBHgBAmAFSuQEi/QEqtAEmjAFIA0IAQJoBaLMBOpUDhwHPBjyqAQyKAUgBNAA4eDxtDqgBE/ACTcgCd9ABoQE="],"@":[970,"Ah81pQxm3gEAngKWAQGiAQB+tAHsAawCugH0Am7BAQCEAQC8AU01TUcvKjqGATBXAH4A4gFZugGXAWq5AQFhAG2wAW2BAQBcAMQBPI0BWikXBwB6hQHmAnWZBwDqAQCCAnADchMK2QHgBIkDeDUR5wGLBSp9XF+RAQCkAQDUAoYB6AGAAgG0AQDGAdYCpgLaBKAB+wIAggMAjgWTAeYDhQKKAtUCAcEBAOMB+ALFAoQFpwGNAwCEAgDMAzi5ATRBM9IBOe4DRZ8CAL4DAMoFsAGeA94CAYACANgBrAL4AqAEmgLoBZ4BtQMAsAMAkAW1AfACyQIB3wEAmQGyAe0BpgKfAdoCTw=="],"A":[746,"BAYJBAY1AAFAjQMcTQC1AxsBP/MEAOUH0gvdAgD1B9ELwwQAxwaiClEACxunBoUK9QHiAyFE9QkAHUPDA+EDAUSdBBrJAQCtBBkBQw=="],"B":[708,"BAUQJwW1AQABQOUEHj0AAV2nAgAIsAEA5AIBtAEBVACqAQDYAgeqAckEAAqnAQLXAgGzAQEnAMsBBO8CDa8BnwIAAUaZBADUAgCEA6wBAaIBAKwB8gKkAYsDAO8DAAFEzQMA0AIAzAKmAQGYAQCGAZ4ClAHLAgD7AwABSJEFAPACAMADV8wBmwEBZwBRtgGVAaoDafMCEQ0SmAMJ9ANj6AGlAQFtAEl6kQGiAnPuA0fzAgDPCYgLAUChBQABWzsA"],"C":[702,"ASjJDSPGAgCyBF6iA8IB6gGeAgG+AQDCAfABqAKsA8gBtARmwQIAkAIAjAM7wQE1B90C1wEAzwGQA6ECMQFBmgE4ogIwrwEApgIA1gOZAZICtwIB7QEA7QGUArkC2AOVAa0CALABALACMqUBPAFHlwItzQGKA90BAAnZAr4BN64DOQ=="],"D":[789,"BAUQFAW1AQABQOUEHj0AAV2nAgAIqgEA4gIBwgEBPgC0AQDcAgesAc0EAAKnAQLdAgG1AQE9AL8BBOECBasBowIAAUaFBADkAwCQBOYCAbgCAMgChgTUAs8DAJ8EAAFI2QQA3AMApAWvAegCyQIB5QEA5QH6As0CvgWzAesDALcJiAsBQKEFAAFbOwA="],"E":[667,"BwUQBwQGBQe1AQABQOUEHj0AAV2nAgAIqgEA2gIBsAEBXgCwAQDaAgesAc0EAAKnAQLfAgG5AQE3AL8BBOECBasBowIAAUz5CwCfAkPFAYYD0QEAA40D5wzOBQFI2QcAAUcrxwE73gEBKj3aAbUBAAHhA/8NggcBQKEFAAFbOwCJC6MCvwH8Ap0CRacLAAFKmQwACf8C"],"F":[647,"BgYQBAYFB7UBAAFA5QQepQEA8QQdAT//BwAIqgEA2gIBsAEBXgCwAQDaAgesAc0EAAKnAQLfAgG5AQE3AL8BBOECBasBowLOBQFI4QcAAUcv1QE33gEBPDnWAbUBAAHvA4MOkAcBQKEFAAFbOwChC6MCwwH8AqECRb8LAAFKsQwABf8C"],"G":[757,"AisGyQ0jygMAugW8AYID4AIB8AEA7gGMA9oCyAXAAdUDAIQCAKQDObkBNQfdAt8BAMsBjgOhAjUBT6YBQqICOLsBAKYCANYDmwGSArkCAekBANkBjAK7AsQDqQGlAgCYAQCMAiCJARy/ATsBpAEAhAEGgAIHhgG1BAACfQb/AQGTAQFh5gFDwgM9swK0BQFC8QkAAUHjAx3bAQA="],"H":[864,"BwYQBAYQBga1AQABQNUEHm0A5QQdAT+zBwAIqgEE2gIBsAEBXgCwAQLaAgesAdUEAAqnAQLdAgGvAQE1AMkBBOUCDasBqwLSBQFK7Q0AAUmTBdEFAUDlBB5tANkEHQE/vwcACKoBBOQCAc4BATYAsAEC2gIHrAHRBAAGpwEC3QIBrwEBXQCrAQTbAgmrAacViAsBQKUKAAE/4wQbawCdCRwBQKkKAAE/1wQbawA="],"I":[426,"AwYQBrUBAAFA5QQecQDpBB0BP8MHAAiqAQTaAgGwAQFeALABAtoCB6wB0QQABqcBAt0CAa8BAVsArQEE2wIJqwHHB4gLAUC9CgABP+cEG28A"],"J":[429,"AiEGoQK1Ar4BAOYBOBNCGDqQATBpAGAAiAEfYTGdAV0BCz8AARBMciSsAgHaAQBQALgBAvoBBtwCA/ABvQQABqMBAtUCAa0BAZsDAJcBNsUBcoUBWzWOAVnKAkWHAr4NAUDtCgABP+sEG48BAA=="],"K":[768,"BxAGBgYGBgStBAAIqgEA2gIBsAEBXgCwAQDaAgesAbUEAAKnAQLdAgGvAQGbAQCHAQTBAgWrAasHAAFA5QQebQC1BB0BP4MKiAsBQKUKAAE/0wQbawCpCOsKAUC5BB5dAKUEHQE/jwmICwFAhQgAAT+7AxtrAYsM7QcHggFJAF08yQuOB9EBAKMDxwu3BowG5QLSAb0I3Qc="],"L":[642,"BAUQBwa1AQAFQOEEHj0AAV2nAgAIqgEA0AIBkAEBiAEAsAEA3AIHqgHNBAACpwEC2QIBpQEBfQCdAQTXAgWrAaMCAAFMqQsAlwJBzQGiA80BAAOrA8MRiAsBQNUKAAE/6wQbgwEA"],"M":[1001,"BwYFBQ4GDQV5AAFA4QMeWQDhAx0BP+sHiAsBQN0EAAFbNwCnAesKDcgLkQEAGfcFAc8F5QcAwwj2ChcAAVKdBACRB50JZwAZIPUG/gjNAQABUWMAL0H3B7MK0QQAAUDlBB5pAOkEHQE/wwcADKwBANICAY4BEbwGsQQABqkBAtsCAa8BAV0ArwEE2QIJqQGnAuwKAVyZBQABP98EGw=="],"N":[815,"BAYFBg2ZAQABQKkDHm0ApQQdAT+zBQABlAuVAQAtiwcBhwSdCogLAUC5CAABP6MDG2sAmwHxCvsNkgoLBocBaMsCDgFA+QYAuQyJCUsLC9IEAcQEpQEAAc0L"],"O":[785,"AhQUpQwjkgIA8gNi/gLIAd4BoAIBvgEAvgHgAaICgAPGAfQDZpUCAJQCAPADZYADwwHgAaMCAb0BALsB3gGjAv4CwwHuA2OTAkjEAQCoAmzAAb4BYIACAZYBAJYBXoACvgHAAaYCasMBAMYBAKICacIBvwFe/wEBlQEAlQFg/wHEAb0BpAJr"],"P":[673,"BAYQFAW1AQABQOUEHqUBAPEEHQE//wcACKoBANoCAbABAV4AsAEA2gIHrAHNBAACpwEC3QIBrwEBiwEAiwEEzQIFqwGjAtYEAUjFAwCAAgDEAmCcAagBAXAAtAHSArYB1wIA9wMAAUiBBACABQC8BOUBAc0BAHv2AcsBqgR1xwMA7wiyBgFAoQUAAVs7AA=="],"Q":[785,"AxAUFKURxQO+AgCWA3zGAcoBAXYBFJ0EAB6rAbwCxwGdAgBcAJwBDlkSLTVyIaICI5cGogOSAgDyA2L+AsgB3gGgAgG+AQC+AeABogKAA8YB9ANmlQIAlAIA8ANlgAPDAeABowIBvQEAuwHeAaMC/gLDAe4DY5MCSMQBAKgCbMABvgFggAIBlgEAlgFegAK+AcABpgJqwwEAxgEAogJpwgG/AV7/AQGVAQCVAWD/AcQBvQGkAms="],"R":[752,"BAYQKAW1AQABQOUEHnkA4QQdAT/DBwAIqgEA2gIBsAEBXgCwAQDaAgesAckEAAqnAQLhAgHJAQEzALUBBN0CDasB+QoZ+gEAhgJSH2qTAaoCHlJmaroBMqMBAPMDAAFGsQQA4AEAoAJajAGWAQFcAJQBwgKgAcMCALcEAAFIuQUA/AMAqATDAQGzAQBbzgGlAcoDbfcCCwEYvAIH4AJJqAGLAS1nuQGNA5sCPvEEFQE/Zgu6AQ2/E6ILAUChBQABWzsA"],"S":[596,"ATTVCCPyAQDmAz6nATgZyALVAQDNAfkC9wE0K0zEAUWwAi3JAQCwAgDcAooBAX4ARl5kzgFQswEmtwEo/gJWkgPYAQGsAQCEAYwCtgHUA2CtAgDsAQCIAzudATUbtwLTAQC/AegChQI3IU+mAUTyATSnAQCKAgDOAn8BdQBr8AF/3QEvyQEtrAI/5AKDAZwBnwEBbQB/hgLFAe4DaQ=="],"T":[696,"AwYQCqUFAAFA+QQemQEAiQUdAT/zBwAIqgEE2gIBsAEBXgCwAQLaAgesAc0EAAKnAQLdAgGvAQFbAK0BBNsCBasBtwyqCBWeA/0TABmdA9MBANMBngONAknzEQCRAkrTAZ0D"],"U":[818,"AxoGBvEMI8oCAPoDdpoCjgIB5AEB3gEAqAEC1gIHqAHNBAACpwEC0QIBqwEBvwEAtQGoAd0BwAJh6QEA8AIAhAPwAQOUAg/YBsEBAAvnBgbJAqYEuQLbD6wLAUC9CgABP+sEG2sApQocAUCpCAABP78DHW8A"],"V":[734,"AwkGBpUKBZcIzgvhBAC9BuEJQwARHJEGxgnZAQCDCM0LrwyOCwFAtQoAATvnBB97AKUKIAE81QcAATmnAyE/AA=="],"W":[1091,"BBMGBgaBCQXfBs4L3QQAhQXPCUcADR69BbIJyQIAzQXXCUcADSCJBbgJ1QEA3wbNC7cCANsFwAlNAA8dwwWhCY8LjgsBQP0JAAE/vwQbewDlCBwBQN0JAAE/kwQb1wEA+QgcAUDJBwABP68DG2cA"],"X":[726,"BwYGBgYEBgYxAAFAuQMeXQC5Ax0BP9sFAJkIlAZxJRcAPznPBrMF6QcAAUDlBB6lAQCxBB0BP/8JiAZ3JBkAPTbpBeYE0QEA1wPHC8cNyAvxBADJDccL8xOICwFAoQoAAT+/BBuvAQDxCBwBQL0HAAE/swMZXwA="],"Y":[701,"BQYMCQYGuQUAAUD5BB6dAQCFBR0BP/MHAAROBIQBBJABALwBAYgBtQQAAIUBALsBBI8BBIUBBU3zA/gDwwfQB4UFAJEGwwZzAB0g7QWkBs0BAL8HzwfXC5AHAUCRCgABP6MEG58BAJkJHAFAsQcAAT+LAxtfAA=="],"Z":[627,"ARZpAAFWlQ3WCiNNASCbBQCHBQCRATS/AYcD3wEAJZ4D4RAAAVWPDdcKIWIBL9UFALEFAJMBNeEBlAPNAQAXqQM="],"[":[372,"AxAFBb0D4wIMrgEE5AIBtAEBmAQAsAEC4gILsgG5AwAGrQEC4QIBswEBlwQAsQEE4QIJsQHbAQABZFUA8QQbAUfDBb4OAWTFBQABR+8EGw=="],"\\":[400,"AQTtC+UC7wEAqwmYD/UBAA=="],"]":[372,"AxAFBZUIvgwGrQEC4QIBswEBlwQAsQEE4QIJsQG3AwAIrgEE5AIBtAEBmAQAsAEC4gIHsgHdAQABY1MA6wQcAUjBBb0OAWO/BQABSO0EHA=="],"^":[603,"AQjZAvADhQbuBLkBAI0G7QSnATeDBuQEgQEA8wXjBA=="],"_":[592,"AQQXmwEBePESAAF3"],"`":[447,"ARC5CYgKTx9mLOYBXK8BPHYsfkwBKAAseDZJAFgAjAE3ST9sZagBiQE="],"a":[585,"Ah4k6QUf9gEAwgKOAQF8AFiYAYIB5AJmsQIqnAEYjAMyoQESATGeARO+Ai1rEdYBK9YBiQEBYwBZtAFbkQEAQACUAR7EAVCFAUZBaYsBAHY/xgFV6gEtvQcCzgEA0gF0F2YBBgG4BABsTna2ATCbAQBiANoBF48BHfkBMieZAQZVlgFHZwDCAQAvXCiGAeQDngGlAwCUAwDoArcBAc8BAYkEAEVIM0EALABQHDkmRRtGR94BPw=="],"b":[672,"AhIgmQEAATyhAgwEOgCOAQSOAQE4AYAItwIMATahBk45EQu9AgHzAgkTAe8FAQFTtQHFBQXKAQDyAmaLAW4rAEUgeD/gATV9AJgBAIACTqABxgEBsAEA6AG6AswB6wEAUgCmARO+AUF7RTM6UQCkAXKYA2rdAQD8AQCIA4MB5AH5AQGzAQCjAeYBgQKaA5cB"],"c":[565,"ASTRCR+qAgDmA4ABngL4AQGwAQC+AcQChAKMBIYBuQIA0AEA0AJN4AGFAR1VNl+zAQBqAJ4BSgtaQ7oBkQJXciLGAR5rALYBAKYCcaYB1wEBlQEA2QGUA/MByQIAsAEApAJOcUhJGY4BfZoDew=="],"d":[658,"AiAOsQgf/gEAngOIAfIB+gEBrAEAtAGMAoICvAOMAYUCAMwBAMQCX4kBYyUAQyFqOtIBMm8AogEAigJTngHDAQGlAQCdAZQBwwGEAlelAQB8ANQBMm06TScrAIIBXeYCY7UDCiO4AQEEAewFFRYBrgTTAgwBNq0GTjkRC7kCAdMJqQIJATs="],"e":[573,"ASbxCR++AgD2A4IBmgKAAgG4AQC0AbQC/gHsA4QBnQIApAIAlAN1zAHHAQF7AEUXM7sNAAFGgQgAgAEAWEYBUACGAd4BjgG/AQCCAQDeAWOCAc8BAaEBAKUBuAHPAcQCYdUBANQBAKQCUmlGSRl+d7IDgwE="],"f":[402,"AwYoBIkBAAE8xQMU0QIAxQMTATurBwAIdATuAQF0AYoEzwIAAT6NBBy7ATEFFiC+AcQB3AGVAUKYAUbMAjyxAQCoAQCQAj0lRwIzggE/ewBiAKoBOE9GY1ABEr0BAAEPYgeiATMvIz41RokBCrcBCXsBpwQAcwjtAQlzlwLgBwFQrQYAAU8="],"g":[597,"BC8RDAb9B4UE1gIAigNGogF4AUgAVpACigGRAi4NC2o3clkBQwBtrAJxkQIAmAMAnAOGAQFuADimAV7bAQDLAwCWAQC2AQZXDAEIxgIwAZIBAESsAYgB1QFIARJREU4xSkcBLQAxkAE1oQEAyQQArAIA8AJJqAGDAQFVAGWiArsBrgR1ywKAB54CAIYDXsIBogEBaACgAcADzgGxAwDsAQDUAj1tNREHsAFdAZMBAGfGAaEBggNdowI+vAEA0AGiAQGIAQCQAc4BoAG3AQC2AQDOAaEBAY0BAIcByAGhAeUFjgQBIBkAvQRoRRUBiwE="],"h":[687,"BAYSBhmZAQABPKkDFP0BAKUDEwE7qwYABDIEqgEEtAEBRgGCCLcCCgE2oQZOORELvQIBnwMJGQGFAwBFBLMBCKkBBTGVBAABPKEDFPkBALEDEwE7swYABDIEqAEEtAEBSAGOAgB+qgFmkwEAfgDOAl23AWlzVqkBAMwBhAGIA3bxAQCcAgDQArUBAcsBAfcBAEcEswEEpwEFMQ=="],"i":[349,"AwYTDJ0BAAE8rQMU+QEAsQMTATu3BgAEMgSqAQS0AQFGAZIBAGQCkgEHRrsCDgEyvQZoNQ8LswIBsQIARQSzAQSpAQUxrwKeCnoAsgFSAUIAPrQBUn0AgAEAtAFRAT0AQbIBUQ=="],"j":[335,"AiQMNZ0EwgEAzgFGGzoweu0BAFwAkAEvOTV1XwELUwABEjASTCwZJiw4GLQBBuQBAYQBAYwDAGQCmgEHRrsCDgEyqQZoRRMLrwIB5QQAnwEu0wF6iwFzO5IBS8YCN90DvA56ALYBUgFCAD64AVJ9AHwAuAFRAT0AQbYBUQ=="],"k":[651,"BQYSBgYGlQEAATypAxT9AQDBAxMBO8MGAAQkBHQEiAEAggEBNAGCCLcCCgE2qQZOPREPvQIBswYANQCHAQSLAQhzBSOjAuACAVgZAIEFvAKJBbwC6QEAtwOvCO8E2AT5Aq4B7QW9BZUCCwE76wj0BwE8/QcAATvPAxVXBQ=="],"l":[355,"AgYQiQEAATy9AxT9AQDRAxMBO9sGAARGBKABBKYBAUoBggi3AgoBNqkGTj0RD70CAb8GAEkEpQEInwEFRQ=="],"m":[1008,"BgYUBhkGGZEBAAE8pQMUgQIApQMTATuvBgAIMgSqAQS0AQFGAZgBAGQChAELSrcCEAEukQZuNQ8d3QEBBQGBAwBFBLMBBKkBBTH9AwABPJ0DFP0BAKUDEwE7pwYABDIEqAEEtAEBSAGAAgCCAZIBbpMBAJYBAMICbZ8BXxNcRQCwAXiIA4QB8QEApAIAuAK3AQHHAQH5AQBHBLMBCKcBBTGBBAABPIkDFIkCAKUDEwE7qwYACDIEqAEEtAEBSAGAAgCKAZ4BZpcBAJIBALICYasBZRtmUQC0AXyEA3DhAQC8AgC0ArkBAcsBAfMBAEcEswEEpwEFMQ=="],"n":[684,"BAYUBhmRAQABPKUDFIECAKUDEwE7rwYACDIEqgEEtAEBRgGWAQBkBoYBB0q3Ag4BMJEGbjUPHeMBAQUB+wIARQSzAQSpAQUxmQQAATyhAxT9AQCxAxMBO7cGAAQyBKgBBLQBAUgBjgIAfpoBZpcBAHYA3gJdswFrF1ZBAOABjgGUA27dAQCQAgDQArcBAccBAfkBAEcEswEIpwEFMQ=="],"o":[623,"AhAM3QkfugIA6gOKAZYCgAIBsgEAsgGsAvwB8AOGAaUCAKgCAPADgwGsAvsBAbMBALMBngL/AeYDhwG7AkL0AQCMAvoBAfwBAPwBigL4AfMBAO4BAI4C9wEB+wEA+wGQAvkB"],"p":[671,"AwYWH5UBhQQBOLUDFsECAKUDFQE39wYABFQErAEEpAEBRgGGBQBkAogBB0q7Ag4BMIkGbjURJZ8BBQsB9wUDFwGXAQBFBKUBBKsBBVPJBOYDvgEA2gJciwFoMwBJIHQ72AEpiQEApAEA/AFUkAHGAQGkAQDwAZ4CygH3AQB+AOoBNZcBVTsgJQCUAXqcA2zlAQD8AQCAA4MB6AH5AQGxAQCzAf4BgQKmA4kB"],"q":[640,"AwYgD9EKhQQBOKkDFr0CAKUDFQE3uwvmA4ICAI4DhgHqAfgBAa4BALQBiAKCAsADjgGZAgC8AQDcAl19YxkDPx9yOtoBMncAogEAhgJbkgHFAQGjAQCdAZQBvQGEAlWlAQCEAQDQATJxODUfFwCSAWXyAmGpA+UDCHQE7AEBdAG6AQsaAfwFAQbtA6YBQQ8PrwIBuwYAcwjrAQlz"],"r":[500,"AwYUFI0BAAE8sQMW3QIAuQMVATunBwAIMgSqAQS0AQFGAZYBAGYGhAEHSrcCDgEwkQZuNQ8dnQIBAQHFAgBFBLMBBKkBBTEHgAWHAXptADxu1AGYAYwCUIEBAIgBAMwBOx1JAj9+UYcBAF4AkgE2SzRbNJUBC64BK94BmQE="],"s":[499,"ATGhBx/WAQDmAi6rAS4VhALlAQB9lwK/AQwBSIABKfABJ6UBAPABAPwBWgFSAESiAVzvASTfASaCAiqmApgBAXoAlAG8A8ABnQMAwAEAvAIrqQEtF+0BywEAmwGMAq0BGwE9dijCASaHAQDGAQDiAVsBSwA9rAFZ5QEh4QEjuAIxlAKdAQF1AGfaAZ0BlgNV"],"t":[393,"AgQaqQXgBwFQkQYAAU/jA/8HmgIAogKOAQGaAQA4BFoBPAGKBN8CAAE+uQMWSxm5AdYC3QIAB+ECARMBgQYAU4wBTX0AVAB8HlEcPR9SRZoCSQ=="],"u":[678,"AhYMgQgfpgIAzgK2AQXiAQ3sBHkrnwMiATahBjIxExOjAgGlAwCFAbgBZ6UBAKwBAKwCanlUhQFluwEAlgFnigOFAYEEBhP0AQEGDeQFmwIWATCVBjgtEw+jAgHDBY0CDQE5"],"v":[577,"AwkGBvUHBesGtgjNBACNBeUGUwAVHL0Eyga1AQCvBrUIgwr6BwE8/QgAATujAxXTAgCBCRYBPJEGAAE7wwIVTwA="],"w":[874,"BBMGBgaFBwX7BbYIrQQAnQTdBj8BERyxBMQGjQIA1QTfBkMAERj1A8gGuQEA3wW1COMBAOcEggd1ABsn5wTZBocJ+gcBPNEIAAE7gwQVswEA/QcWATzdBwABO6MDFY8BAMUGFgE8tQYAATvPAhU/AA=="],"x":[599,"BwYGBgYGBgYtAAE84QIUeQDNAhMBO+sEAJEH8ARVJxMA+wKjAvMCowLpBQABPK0EFJEBAMkDEwE7twjgA1csGQDlApIC6QKSAt0BAKcErwjXBM4DkwbiBOUEAMUEuQO5BvUE5xD0BwE87QgAATuvAxWLAgD9BxYBPIEGAAE7twIVbwA="],"y":[583,"BBkFBgaJA50EmgEA9gFMB0AUOrQBOGkAaACsATlJKXlHjwErRyK8ASiMArgBfZgBeZIBJTDdAuADxQLsA6kBAN8GhQl+pwGKAscBngJXxQSOA+8HwAnJBACBBe0GGRWDC8gGATz1CAABO4cDE9sCAO0IFAE8sQYAATvHAhNDAA=="],"z":[516,"ARaBAQABPP0J1gcBOR8UuwMAmwQAkQEmuwGrAsMBBiHEAskNAAE94wnVBxFMDSXJAwCdBABvH8EBwALJAQAn4QI="],"{":[380,"ATaxAcoEAUbIAQ7cATpYVgEyADRGZl5wRnYBQgCQAagDjAHxAgCZAQABR4cBBdIBB7IBYwFdAEdIjwFIhQEBPwBNfn22Ak+bAgcBEpwCBbgCT4ABfQFNAD9GhwFGjwEBRwBdtAFh1QEJiQEFAUeXAQDuAgCmA4wBAZABAERIdGBwSGYBMgA0VlbaATw="],"|":[338,"AQSdBK0EAboRjQIAAbkR"],"}":[380,"ATbBCpAFAUXGAQvaATtWVQEzADFIZWBvSHMBQwCPAaIDiwHzAgCXAQABSIkBBtQBCrQBYgFeAEhGkAFGiAEBQABOgAF+vAJQmQIGARGWAgi6AlB+fgFOAEBIhgFIkAEBSABesgFk0wEIhwEGAUiZAQD0AgCkA4sBAY8BAEFGdV5vRmUBMwAxWFXcATk="],"~":[603,"ARv9CawGeDHEATVtAIQBAKgBZhmCAb0BCwqpAaoClwHjAQCWAQDiAT6PATyGATquATBfAI4BAKoBZxeBAb8BDAh0kAGOAfABQpkBAJgBAOgBQQ=="],"°":[358,"AgwQ0QX8B6QBAOABdAFgAGLeAXKjAQCmAQDiAXEBYQBf5AFzqQFLkgEAhgJGmgGCAQFYAFicAYABiAJIlQEAlAEAgAJHoAF/AVcAV54BgQH+AUU="],"·":[336,"AQyhBbgEigEAugFgAUIARLwBYI0BAIgBALwBXwFDAEG6AV8="],"–":[592,"AQSxAfADAYQB4Q8AAYMB"],"—":[928,"AQSxAfADAYQBoRoAAYMB"],"‘":[1000,"ARKpGZgLDDLMAZAB0QEyRz7eAS+GApMBcqcBAVEAX7wBY40BAIgBALABUgE+ADxyTrIBLA=="],"’":[1000,"ARL5BfgKCjHKAY0BzwEzSTvgATCIApIBdKoBAVAAYroBZIsBAIYBAK4BUQE9ADt0TbgBKw=="],"“":[1000,"AhIS0RmYCwgyzAGQAdEBMkc+2gEvigKTAXKnAQFRAF/AAWOJAQCMAQCwAVIBPgA8dk6yASzfBwoMMswBkAHVATJLPt4BL4YCkwFupwEBUQBfuAFjkQEAiAEAsAFSAT4APHZOrgEs"],"”":[1000,"AhIS0QX4CgYxygGNAc8BM0k74AEwiAKSAXSqAQFQAGK+AWSHAQCKAQCuAVEBPQA7eE20ASvhBwsKMcoBjQHTATNNO+ABMIgCkgFwqgEBUABitgFkjwEAhgEArgFRAT0AO3hNsAEr"],"→":[1000,"ARHRGqgGwgFKhgPGAY8BYpEBPswBiwG4BPsBkQJXjgJVtgT9AcsBiwGPAT6YAWaAA8IBxQFKrxkAAWA="],"●":[1000,"ARTxAfgFALYBkALAAuQD8gGABYgB7QIA7AIAgAWHAeQD8QGQAr8CAbUBALUBjgK/AuID8QH+BIcB6wIA6gIA/gSIAeID8gGOAsAC"],"、":[1000,"ARHNB58BVgB6KC8yMjiCAYQB1gGOAbMBSCEamAMj0AODAXFTMCMgQQEfADuKAUc="],"。":[1000,"AhAM3QWlAZoBAP4BTpoBggEBTABQnAF+hAJMmQEAoAEA/AFLmAF/AU0ATZYBf/4BTZsBSKwBAPgBfgFWAFb2AXyrAQCuAQD2AXsBVQBV+AF9"],"《":[1000,"AgYG8RmXAXMjvwi0B8EItAd1I5MIjwfNDI8HcyO/CLQHwQi0B3UjkwiPBw=="],"》":[1000,"AgYGsQWXAZUIkAeTCJAHdSTBCLMHvwizB6sFJJUIkAeTCJAHdSTBCLMHvwizBw=="],"「":[1000,"AQalFKYNiQoAAU3jCAABsQmjAQA="],"」":[1000,"AQb9CrUBhwoAAU7lCAABsgmlAQA="],"【":[1000,"AQ2tHrUB2woAAdwO3QoAASG6AknWA/0BhgLjAgHfAQDfAYgC4wLYA/0BvQJJ"],"】":[1000,"AQ2RCfgFAOABhgLkAtYD/gG7AkoBIt0KAAHbDtsKAAEivAJK2AP+AYgC5gI="],"一":[1000,"AQzlGbQIAAB4NbgBUdABWVElBg9CDzMA/xsAI0CJFgA="],"丁":[1000,"AgsXtQGsC5UWAKUCwAEAAGwppAFBtAFLTR8OH2MArxsAmQww9QMAAZsKAFNigwGqAlGzAgkGPD5cOxxCHM4BLMsBDgEaAAB4A8ABA8gBA6gBAykAOAAsFgEU"],"七":[1000,"AiIMlQqCDfUEIQITOh9LAwG9CgAvdCGVAQCNBACQAQDcAQRBAjQCRBAdEiwkeKoBTXwpABXVAngXUC8BIQAtYjvyASWyAxHTAgCTBAD6AQCyAiaKAW4BZpcJhgXtFpIC7QHgAQAAeB24ATXQATlVGQAPNhcnA5cc0QI="],"万":[1000,"BAQLIA7hC9IH1QsAATfTCwDHCqAE+RYAlQKsAQAAZCecATusAUFJHw4fYwDrGwClFK0DLwD9AXyxA7cBMhl3Cxq/AUq3AmbrAYoBmwFbJ24tlgIpzwEAADQqVDMYOhyCAjKbAQ4FGmwDlAIJ7AEHMQA8AEgMIQw4FmCOAUzeATygAvMKgAWZBAAKtQE26QKuAdsC6gLDAvIEnwLfA3svHPAClAHQA7YCgALCAmzIAhzKAg=="],"三":[1000,"AwsLC+kY5AwAAGgnpAE9tAFHSR8OH2MA/xgAIzrxEwAT4wMAAGQnoAE7rAFDSR8KH2cArxQAHzq1DwCZBpkEAABoKagBP7gBSU0fDh9jAK8cAB84iRcA"],"上":[1000,"AwcLC80Mhg2VBR8CEzodTwUB2wyDBAClAsAH8QYAoQK4AQAAaCegAT+wAUlJHQ4fXwCfDAD3DecGgRcApQK4AQAAaCeoAT+0AUlNHw4fYwCbHAA="],"下":[1000,"Aw4IC7UQwAigAyHABHHkAoEBtAGHARRzYk3CARV7HlpOigKgAboCmAHKAooBlwE2YZcJAAdiIbYBHXsAWwABkg31AwC1CbwBAABsKaQBQbwBSU0fDh9nAKscACM6iRcA"],"不":[1000,"BA0LDAvBEvoHtAMjwAR5xAKPAWiJAT5jugElhwEeTkT2AZIBqgKOAbYCgAGPAS6HEegDyRYAoQK4AQAAbCekAT+0AUdNHw4fZwDfGwChDMUCgQFS3QNXCg02ETcDAaEJAgV6G64BE1cAVwDdAfQMoQUA4gHdAfYFkwPGB8kCowRvFxS0AmTIBPgB8AOWAvQCngI="],"与":[1000,"BRcLBAsixQzoDAYTTh1bBCUqCj06xwFC4wFC1QEfSx0ApwFnuwOCASwUhAEoPQ5/TSA6PKgBPMABOL4BJKQBBTT1EdcBAABkJZwBOawBQUkfDh9nAKMUAAE6nQ8A1QKTAwE5qxIAATr9CfMBAABgI5QBO6QBQUkdDh9jAKcTAB841Q4AoQecA4UCfrkDuwEWDVIRQwMetQFWrQJ25wGeAZkBXydyLZ4CKdMBAAA2LlQ3HCIUkgEivgEeawoFGnQFnAIJ9AEHNQA4AEgKJQ5AGGyKAVzWAUiUAhmeAQ=="],"丑":[1000,"BQQOBAkLpRbKBgE5jxIAIzrBCqAFDn06swJCzwJGywJKqwIjd98DACR4UK4CTNACRM4COLQCFXqVDAABN6MTACM4uREA3QGMAeEDzQEaD0YNRwWbAYUL9wMAsQHsC+0FkwoAAGAplAFBmAFHQSEOH1sAwxwAIzqJGAA="],"专":[1000,"BhAYDQQLC80U+gSRAoQBxQPZARYLSglDAYIBP/oClQGWA4kBtwExGw5QMrQBggGsAYoBkAGAATE03wLeBw4RVhlXBi0qIkFqywGKAe0BigHzAYYB2QEzTx0AuwFrzwOSATQSlAEsQQyXAU1EUJQB4AGcAYICiAH+AWjcAR1G7wWHC/wDAsQFT6wDecgBhQECc6IBP48BDnpE7gKOAaYDgAG6A2rDASCFD+QCATfnCgAjOI0PjAQAAGAnmAE/qAFFQR8OH18A1xsAHzr9FgA/rgQAAGAjjAE7oAE/QR8OH1sAkxcAHzrVEgA="],"且":[1000,"BAsPBAR5FfUXAI0CvgEAAGQpmAFBqAFJQSEOHV8A0xwA/QW8DAFg+QNf8QgA0QGGAfkDrwESEVIRSwUBwQvrAwAB3gu3CQAB3QvXAwDJAaII2Q0AATnXDQABxwPZDQABOdcNAA=="],"丙":[1000,"BQ0bDQwPvQ/yBtwCKagDfdABiwEgeWJTtgETdygePoYBhAGuAX7GAXJfLOkIogInANkBes0DrwESC1IXOwUBxwcATVZvlgJDnwILDjYqTjcaPhq2ASq3AQwBGgAAoAED4AEH0AEDLQA4ACgYARbXFJAIAWQBAPEDY7ERAAE30xEAAa0JAA1uJa4BHWMARwCjArANlRcAlQKoAQAAYCWgATmsAUNJHQYPOg8rAIscAIEMOtUDAAHBAgBVKsEBhgHFAYICvwG2A6cBxwJDGxT8AWKwAtoBoAHoATTmAQFs"],"业":[1000,"BQ4NBwcL+R2cCRIRShVDBG51zgKvAo4DuwLLAYcBOwBYcLQBhgKsAZAClAGEAjlw6xUHrAKFAewChwKoAekBDLcBbmu6AQtzOAZmWuQBigHkAaIB2AFPXq0T8AICEzYbQwMBxQzPAwABlg2vAhcCEzYbQwMBxwzPAwABmA2NELMLAABoKZwBRawBS0EhDh9fAP8bAB84kRcA"],"东":[1000,"BhkNDAwLGKkT2AgCEzoXPwMBwwcAT1JzhgJBjwILBjgmUCsaKhqWASaTAQ4BGAAAfAOwAQOYAQMhADAAJBABEgGCCLUGpwSAAzfcA5MB7AGbASyLAWpdygERgwEqLkieAZYBygGQAdoBhgFjNvsHgwEOD1YPQwiSAq8BngXzAe8CSyMUpAFK1ALUAbgC/AF1hgG5EOACAABkJ6ABPawBRUkhBg86DysAzxQAHzrNDwDVA+YFAABoJagBQbgBSUkfDh9jAM8bAB84sRYA9weUAgoRXhtXCjUmLjmaAa0BtgHLAcIBzQGuAbcBQ0EdAJMBScMDkAEsEowBKkEInwFJTEDAAbwByAHUAbwB1AGMAbgBLTw="],"两":[1000,"BwwbDQsMDQ2dDLoH5AE79AGFAVx7HmFuOZ4BBE8oBEY+lgFqkAE7OLkM3gEnANkBfM0DsQESC1IXOwMB2wcAS1ZvlgJDmwILEjYqTjcaPhq2ASq3AQwBGgAAoAED4AEH0AEDLQA4ACgYARabFaAIAWYBAPUDZekRAAE3jxIAAbcJAAtuJ64BHWMARwDPAcAN0RYAmQKqAQAAaCWcATusAUFJHw4fYwDHGwCBEZUEjAJHuAKjAYQBlwEKe25LqgEDWy4AWG6+AaIBtgFfStsIxgShAwAB8wIAaSr1AZIB+QG6AukBiwJdKxLAAYwBqAG4Aiy8AgGQAY0H9AKlAwABqQMAZyrvAYoB7QGmAtsBgwJdKxKsAYQBmAGqAiiyAgGOAQ=="],"个":[1000,"AhoLlRD8C3Z1/gL5AfID7QHWBMkB0wJFFxiMAl7gA/YBiAOQAqQCmgJRggHJBV8KFVIVYwW8AYMBoATlAaAFswH1AjkDHZoBG6YBgwEjR/4DiAHqBa4DabsBABM+H1MFAeMIAAl6IcIBGWMAWwABggo="],"中":[1000,"BAQNDQvJGZoFATnvFAABOsUTzgTpAX7ZA7MBDgtSFzsFAZMFAAeOARu+ARVPAFcAAa4G7xH9BQAJeie+AR1nAEcAAdAGAWgBAJUEZ7USAAE52xIAhQzSAwITOh9TBQGhDQALdiu6AR9fAF8AAdQO"],"丰":[1000,"BAsLCwuNAcYDrRcAnQLCAQAAaCmkAUOsAUtJIQ4fYwCvHACdAaIH3RQAjQK4AQAAZCeYAT+oAUdFIQ4fYwC7GQCdAe0CqRIAgQKuAQAAYCWQAT2kAUVBHQ4fXwDrFgClCdYGhQUfAhM6H1MFAaENAAt2K7oBH18AWwA="],"临":[1000,"CQQNDQQLCwwMC8UW4gUBuQWLAwABugX3Ar0GAAlmIaYBGVsAPwABngcBXAEAwQNbqQkAATe7CQDRCDjJAWqRA5kBDgc+EysDAe8FAAd6G6YBF0sASwAB/AaBAakFATmPCwABOqsDpgwGEzodTwUB/wwADWotogEfTwBLAAGwDn/zAQITPh1PBQHPCQALYiWaARtPAEcAAfIKzRC9AYgCHbQCX3xrDl92P7IBAWMmBjxifoYBdEcstQLUAgoRThdDArIB8wH+A/sCwwJ9LxB4bOgBmgK8Ab4CNaABpQuHAQAAXCmIAUGcAUc9HwofYwCHDQABOr0IAA=="],"为":[1000,"BQwSDAQirRDUBqgCMcgCgwF0hwEmc5YBQc4BBG80BEpKmgF2kgFHPJUB+gUGmwEmvwJyvQL2AbUCtgOjAq4FhQLvA3EnHNgDpgHQBOACxALwAoQB+AIc/gIBvAGhBR8CFz4bkw0QsAIf2AJpjAF5Fm2GAUXKAQNvLApGaooBjgGCAVMyuRXpAwE3zxcAIzjJFgCNAoYBwQPBARYNUhNHBQr1AS73AkqJAnKpAVspajOiAiXXAQAAMiZINxwmFI4BIK4BGmcKBRhoAfwBCdwBBTUAOABEDCEMPBpMpAE8hgIk5AIN1gE="],"主":[1000,"BQsMCwQMiQOyCeUTAJUCsgEAAGgnnAE7tAFHRR0OH18A4xgAjQH/A7ERAJECrAEAAGQlmAE7rAFDRR0CDz4PKwCbFgDXA9sEgRcAoQK0AQAAaCegAT24AUVJIQ4dYwCPHAClDIQKgQQAAeEJ/wMAiwPGDdwCCbgDU9gBdShzalfGARmDASIySM4BkgH6AYIBey4="],"久":[1000,"BA0PEATJDsoMChNOF0MCmgH3AbYD/QKuBJsC1wJnKxLsAYIBlAPkArACpANN5AHVCpcFIJcBuAGVAsQC8wH0A8kB4QJJAReyARHSAXUbaaICYPoClALiAcYCbtoCF6YBswK0Ao0CjAHRA9MBFhFKDUsDau0B8gKxA9IE7wL+Bp0C+wRXHxiIBZYB5AbGA/wDugRtxAK9AQABN6MJACE4"],"之":[1000,"BCgMEASpB8gCPAA8DSkPmAFDoANN4AQdrQMAwAIAqAQGvQIKARWaARG2AYkBD1NaAPIBAJICAJICAHsAvgIAxgMkygJU/gGCAXNeJiJGBScdJh+GAW+aAX1DOwwNHhcXB+MCmgJwGIQCRvwBQrgBLOkD2Aq8AhnoAmecAXcCb4IBS8oBCXMqEkZ+jgGqAYQBVzK1C+EDoQKEAbkDyQEWDUYNTwGCArEB7gW5Ap4H+QGLBFMbGqgCUNAE0AGQBOwBtAP8AY0BfLUBAAE3+xQAIzg="],"乖":[1000,"CAsPHwcLBAsL9R2cBhYLSgE/DMoBM8oDUbcBERscmAE09AKuAZkBWlnyAyILggEAYxSSAg+iBRvuBQ/2BQDnAgYHINgCDugFNNgFQPQESOEBJAuDBQYnbwkB0wQAESAPPQDNAQBAAGAAGQI4AB0SIBRMbCVAMQANxQFUDzQpAR8AK3Y9ngIb9wEAlwIArgEAqgEgOlQBRgHaBcMCvQkCCc4BLasBAFcAAYQN2QMAkwWpAwITPhtPBQHdBgAJZhmmARVTAEsAAeoH+QH9AQE55wcAIzpHtQNkDOQCKsQDPu0BIA0TfjWWA5sBnwJlDidLDdEXxgkAAGQlnAE3rAFDRR0OH2MAjxwAHzqpFwA="],"乙":[1000,"AgQqnQPGC9USAAE3rxIA5RE4LwDtAXbZA+EBIg9+D2sD8gTtAe4G4QKaBPsB5gGjARExFDG8ATPQAhP1AQDJBwC8AQDwAQSMAQxIEBUKVCyYAbYBTY4BKQEL7QKYARtkJQElAD+GAku6BB3LAwDvBgCqBQD+BKABJ6ABFmCIAtgB0ASYAqQH/gI="],"九":[1000,"AyQRBKUToAkvAOUBhAG1A7EBEgtGET8DAaMHABUsE0UA3QEAPABoABkCIAIkChEQGBQ8XkR8IUIxAA2/AlgTNCkBIQAtfj2yAh2HAgCvAgCyAQC+ASRGWgFMkwmqDJEFHQYVQh1HAwbnARqnA4YB/QLSAtEC9gSdAvsDdSccgAOMAdADuALwAdwCXIADBKgD6weTAu0SAAE3xxIA"],"也":[1000,"BAsFIx+RDpwN7QQbAhM6H08FAdUJAAl2Ia4BGVsAVwD9CO4HaRIlNf8W6wNDMKEFzAXhBB8CE0IdRwUB3wkAJ0QtrAEPlQEAvQYA6AEA2AIEXQJQBFQUIRQ0JoABmAFhjgEpABHVAogBFWgrASMALXZBugIlwgQPwwMAhwYAqgIAggMktgF0AXa9EYYJKwDxAXShA60BEgtKEzsDBrsBJo0COrMBYmlDHVYl4gEjlwEAADgWVh8UJhiKAShjCgEaOAGMAQOEAQMhADAANAgVCkAeQMIC"],"买":[1000,"BwwMDRMLDwS5BNgH0AIItAM36AFfQGlCVa4BJXsYQjzyAX6aAm5/Js0C4AK0AgSYAzXcAVk8YT5PogEhcxJCOOYBeIICbHci3QrnBsgDK+AEdfQCgwGsAX8IZ2pFrgELYx5SRuICvgHyA84BtwJYkQSyBwYXPhtHAwa5AR7JAm6fApIC8wHuA8sBkgalAccEQRce3ANUhAW+AYwD2AHQAfoBTJ4CCMgCAbgBqQr3BAAAZCegAT+wAUVJIQ4fXwDnGwAfOt0WACmmB4ECfLUDwQEaCz4HPwFOI9YBXd4BWV8fKwAcMjyCAUB8ESjlAQABN+8WAB84"],"乾":[1000,"DAQlCwsHBAQNDQcLDOUQyAf1BwABN88HAIUHOCcAvQFssQOvARoLXg9DA5IEwwLqA9kCDT8IIaABF40BAN0DAGgAdAY4DBEMKCZYhgElUjEAC/8BdBFIHwEhAEPOAkvbAgD/AwDyAgDKAnAPdgpCjAGWAZwCyAGYA4oCjxXyBJkKAOkBngEAAFQjhAE3lAE/ORkOH18Akw4AM6MIpQoA5QGcAQAAVCOIATWMAUE9GQ4fXwCbDgCtBbAL1QQXAhM2HU8FAeUDxwMA1wKPBJ0JAAE5mwkAA9YCoQkAATefCQCVB9QCJwDFAWqlA5sBEgtGFTcFAaMEAgV2GaIBFUcAQwDHCLQFAVoBALkDWaEHAAE5swcAAdcEAAlmH6IBF1cAPwCRBIIByQMAAcMFAge+ASezAQBPAJkMzgvJBgDxAaIBAABYI4QBOZgBPz0dDh9fAPcKABfCA60FXQoRRhdDAKIB0QHWA7ECqwJhKxBoXLAB7AGIAYwC"],"了":[1000,"AxoPBN0N1gj5BBsCFz4XQwcBjQcAUV55rgJHswINDjw2UkccQh7SASjPARIBGgAAgAEDyAEF1AEFrAEDIQA4ACwUARbhCeQKLwCdAoQB1QPLASoVgwEDxgFD+gOTAZYEhQH/ATE7AIgBMKgCggGgAowB6AGAAc8TNLEWAAE5ixYA"],"争":[1000,"CA4LDRYEBAQNkRG2Cy8AhQJ+tQPBASYRdwVqKYoCYaYCXYsBIT8ASDCYAYYBhAGEAfMP6wSNGQDhAaIBAABUI3w5iAE/ORsOHV8A6xwA7RSGAycA2QF0vQOpAQ4JShU3BQHVBQAHggEdtgEXSwBPAIMJ7gbhAwAB/wcATVp5ogJLnwIJBjY2VD8aOhrCASjDARABGAAAsAEB8AEH1AEFMQA0ACwWARKrBvoHlREAATnvEADPAusEpRMAATf/EgCFBagIkQoAATfTCgAtrAKNBU0GET4NUwSeAYEB1gP1Ab4EyQG3AkEfENwBVKAD8AHIApQC"],"事":[1000,"CQoLBAQZDQ0NBIUBjASFGQDZAZYBAACEATu4AU9BIwodWwDLHAAX7gf9FgCNAqIBAABkI5gBN6gBQUkbDh9fAOMbAI0DjwWNEwABN+cSAD+lA6kTAAE3gxMAkQnAC+0EHQIVPh1LBQHzCwBPWm+OAj+bAgsKNC5KNxgyGLIBJqsBDAEaAACYAQPYAQXAAQUlADQALBQBFMsIjgkBYAEA+QNf8Q4AATePDwABswIAB3ohugEZXwA/ALURsAMnANkBcsUDpQESC0oVNwUB5QEAB4IBG7YBF0sAUwALcysA1QFytQOjAQ4LThU3BQHzAwAHfh+qARlPAEcA9w6AB5UQAAE3kxAA"],"二":[1000,"AgsLpQG6AZ0WALECygEAAGwtrAFDwAFPTR8OH2MA2xsA6QKeCZUQAKkCxAEAAGwpqAFFuAFLSR8OH2MAuxUA"],"互":[1000,"BhQLCwkEBJ0NyAsSRz7NAUrrAVLtAU7VAR9PHQCrAWvLA4IBKBaIAShBDIMBSyhKWNQBVPABSOoBNMoBCUDxD84BAABoJ6ABPbQBR0kdDh9fAIcaACM4/RQAzQO3CgAAbCekAT+wAUdNHw4fYwC7HAAfOKkXALcEygjVAYIB2QPDARoNQgtHBfcBiwj7AwCdAu4IqQHRBAE5mw0AATqBDtIEATePDAABOA=="],"五":[1000,"BQsLDgQJ5QKeC/ETAJECuAEAAGQnnAE/qAFHRSEOHWMA0xgAlwLjCu0XAI0CwgEAAGArlAFBpAFNQR0OH2MAuxwAoQvUC+0DACp5cqkChgHBAooBuwKGAZ8CO2/rAwBAcogBogKQAb4ChAHCAnSoAuMH3wP9EQABN9cRALUPOCcA6QF8wQOvAQ4LThU/BQGHBt8DAA=="],"井":[1000,"BA8LDAvpCJQN5QQdAhM6HU8FAbEGANcB6gHtAqYEmwLrA10bFsQCcugCnAKcAdYCAcYB+QmKB/EEHQITOh1TBQGZDQALdimuAR1XAFsA2xHABskXAI0CrAEAAGAnlAE5pAFDQR8GDzoPKwCXHABh2gSJFgD9AaQBAABYI4wBO5wBP0EbDh9fALMaAA=="],"些":[1000,"CAshDQcHCgsLZeYFsAEI+AQioAYyqQMcCRmWAjnCBpEB1wRZIiVLCekOrgnFBBkCEzobQwMBzQUAFzQTXQC9AgBYAJQBACUCJAIwChUMHBZYfjVKKQAR5QFcE0AnAR8AL4oBO94CHbMCAPsCAMIBAM4BIk5WAU7ZCJAF0QOrAR4NagVXDIIBHeYCOY4DMcsBDxMYoAEo1AJspAJysxD2AcUEFwIVOhtPBwHBBrMDHbMFuAWJBBcCES4XQwMBjQWPAxmBB64EtQIAxQGSAQAAfDmoAU1BIQ4fWwDvBQDrBPEF6Q8A9QGcAQAAXCOMATeUAT1FGw4fXwCLFACLBKsDuRYAgQKkAQAAXCOUATmgAT9BHQ4fXwD3GgA="],"亡":[1000,"BAsLDAu5CMQJeSEBqQkdAKcBiQH7A5wBKBqUATJBDE9HAaoJiRPTBwAAbCegAUOwAUlJIQ4fYwCDFAABOtkOANcK9gy4AhnwAmecAXkCcYIBSc4BCXMsFkR6kAGqAYQBVzLlDpMCAABsJ6QBP7gBSUkdDh9jALMcAB84mRcA"],"交":[1000,"BgsMDQ4NDb0a6gsAAGApmAFDqAFJQSEKH2MA1xsAHzr9FgDfDPwCrAIL3AJLnAFpBGV2R8IBD3MkGjx+fKYBcFMmrQfZA5QDHYQEd4wCjQFMhQFSY8YBHYMBIjZEugGMAfYBiAGCAnR/MMMI2QKgAbMBpASLAsgFvwGsBnulAyEHF54BD9IBazNVmgRO/gaCAooFigO7AZoCnQSOAg4NPg9HAoYBVYIDrwHqA5UBlwIxGxjMAVDYAtQBiALgAU1ihQ/hAw4PRg9LAtYB2QHWBfcCvgiLAu8FNxMajAVisAe8AuwEmAOdAeQB"],"亥":[1000,"BwwMCRkNDQ2tGu4LAABkKZgBQaQBS0UfBg86DysA8xsAHziVFwDvC/gCqAIP2AJTlAFpBmN+R8YBCXMmEjx2fJYBcEsq0walBoQBAOgDCOgEDMUCCAUZ2gEl7gV5zwM/zQnyAw4RehFrEpkBDFoljgJZtgJVvgJJiwEXAxjRAQAWdZ4BZ08JpwGAAgAAaAp4DhkGTBasAVqgAW6AAXAlKOEHvweUAxeIBG2YAoUBUIMBTl2+ASGHAR5GPtIBhgH2AYABggJycy6tCbQCFhFaBUsK2gPjAfYHswLKCMEB2wQ9DxyYBGDwB4YCkAfwAoUD/AF1qgEaD04HRwb+AscBtgajAooHywH3A0cTHLQDZKAGigLMBdwCrQLgAQ=="],"亨":[1000,"CAsRGg0NBAQM2QywDYwCBsACNYgBVQpZdkG+AQ1vIB5ItgGQAWcswQqBCKEChAHJA9cBGgtKC0cAjgEZ9gIzlgMtigMlpwELFxJ4GJgCQpQCSuwBRlUe0wTZAQYTPhc7AwGzAgBRXnOiAkOrAgsONjJQOxo+HL4BJsMBEAEaAAB4A7QBBcQBBZwBAyEAMAAoEgEUAfYC+QbWBd0BdtEDrQEOC1IXOwUBiwIAB4YBG7YBF08AUwABqgOTC/0CAAl2IbYBG2MAPwABxgMBYAEA8QNfiQwAATmjDADlDN8BATnjDgABOokR+wEBN48WACM46ReaBwAAYCWUAT2kAUVBHQYPOg8rALsbAB847RYA"],"享":[1000,"CQwLERkNDQQEDKkavAwAAGAllAE9pAFFQR0GDzoPKwC/GwAjOPUWAOcLogKMAgOsAj14VxJVfju+AQdrJBJGngGQAVcw2QrNB5UCeqUDyQEWC04HQwGSARf+Ai2eAyeSAx+nAQkbEHwWrAI8rAJAiAJCVRrvBLsBAhU+GTsDAYEDAFFacZYCQ6MCCwo2LlA3HDIYrgEmrwEOARwAAJwBBdwBBcABBSUALAAkEAEUAcYDjQeYBdkBdtkDrQESC1IXOwUBiwIABYoBF7YBFUsAUwABogPbCvsCAAl6IbYBGV8AQwABwgMBYAEA9QNfhQwAATmfDAC9DN8BATmLDgABOo0Q2QEBN8sUACM49Ra7AQAAYCWUATmkAUNFHQYPPg8nAKscACM43RcA"],"京":[1000,"CAwNDRYNDQsE5QuwDawCBPACOagBXQxjcku+ARd7IB44kgFwrgFkWyJl2QoODUINRwaKAUeSA5cB3gOBAYMCLR8UwAFM5ALGAaACzAFVVvULLfQCIdQDc/ABhQE4e15ZvgEZeyI2PKoBggHSAX7aAXJnLvcBxQIAT1Z3jgJHkwIJAjgqUisaKhieASifAQ4BGAAAhAEDuAEFpAEBIQAwACgSARABtgTtAwCRA7QD5QF62QOvARILThk/BQGvAwAHhgEdugEZVwBTAAHSBO8KmQQACX4jvgEbYwBHAAHkBAFmAQCJBGXpDAABN4MNAI0Q/gMAAGQloAE9rAFFRR8OH18A7xsAIzr9FgCbAckFATmTDwABOg=="],"人":[1000,"Ag8SmRCqDCCfAsQB0QOYA+sCqAWPAoEEXwMXtgEP3gF3L2G6A3amBNYCpgK0A36WBA+2AkUEBpsBHr8CZrsC6gGxApYDnQKCBYECzwNvLxy8A6ABoATYAqwC7AJ89gIU/gIBvgGRBR8CFTob"],"仅":[1000,"BQ0RBA0M9Q7KC2z9ApgEqwS0Bv0CmQR3CxmiAQ3eAWUjTe4DmAGmBcoDjgP2BEOaA9EJDIUCigG9A80BFhNGC0sFVvMBugLJA5IElQOuBskCzwRvJxS4A4YBkAXkAsgDqAOYAtoDQfgBzQEAATe3DQAjOHFsChFOF0cCogHJAaID0QLuA4kCnwJlKxK0AXzYAs4CoAKAA1nEAaUC0wQGDTYTOwMBlQkCB24hqgEbXwBXAAHYCbUBdg=="],"今":[1000,"BAweEgS9DNAIqAId2AJllAFzCml6Q74BBW8oEkJ6iAGeAYABTzDBBNIDkgGFAcIDhwKeBPUB2gTNAasCRx8Y0AFKoAPEAYwD4gHMAuwB8AHiATVkvQVXChVaE1sFiAFvgAO5AdADmwH0A3n5ATEHH2ILmgFBZlMTK7ICYKoE+gGqA7YCnQTzBfUBfr0DywEWC2IRSwNSP+YBrQGGAr8BggK5AW9LZgP2ARqLAS6sAXT8Ao4C0AKAAnVexQEAATfDEgAjOA=="],"从":[1000,"BA8REQ2RFp4MFP8BfLUD9AHrApQDoQKtAmsHFaYBE9oBiwErZ9oBepIC8gKWAcwDOoQEC44CRQQG5QEWnwOCAfUCugLHAtYElQLfA3EnHOQCiAGsA64C5AHSAlD4AgSgAwHmAY0FHQIVRh27D1CNBR0CFz4bSwMGvQEa+wJq8QKGAtsC3gO7AoMDhQEvGoQCngHAAtICqAHoAkD0AgT6ApEC9wPEAkf8Aq0BoAGpAQqLAY4BVdIBAXc2AkhOmAFymAGOAY4BSzw="],"仔":[1000,"BgQMGQ8MDZ0M+AuVDQABN+8MAJ8DlwXhDwCJArABAABcJ5QBPaQBQ0EfBg86DysAqxQArQicA/UEGwYTPhlHBQHHBwBVTneSAkWXAg0KPCpWMxwyHKYBKqMBDgEaAACQAQPIAQW0AQMlADAAJBABErEG+AovAI0CgAG5A8cBFgtGB0MBejHSAn3iAnefASszAFw6zAGkAbgBogH7EqUDtQF2oQNJBg06EzcFAY8JAgdyIaYBG18AVwChAtYOjQVhDhNOF0MCkgHFAYID0QLKA5ECiwJnLxCkAX7AAtAChAL+Ag=="],"付":[1000,"BQsaDAwN8QmQCfEPAOkBrgEAAFgngAE7kAFFPR0OH18A6xMAvQuyBPkEHQIVPhtLBQG3CwBTVnmqAkuvAg0OPDpYPxw+HM4BKscBEgEaAAB4A7wBA8gBBaQBAyUAQAAsFAEWzwmYBrQCNewChwGcAYsBAHd2S74BB2ssGlCKAawBtgGiAVtA7waWAY0BXMkDUwYNOhM3AwH/CAIHch+mARtfAFcAuQLYDoUFYQoTThdDApIBxQGCA9ECygORAosCZy8QqAF+vALQAogC/gI="],"代":[1000,"BQwLHgwNkRbgDIgCBcQCQYwBVwRZZj+uAQ9nHho0emiaAWBLIusLgQWRDmrtAbgBAABsG6gBMbwBN00ZBiNfA4MTjwHdBewF8QQlAhU+H0sFAtMBOJ8DuAH1AugCsQKdAmcwFTwCHRo0JpgBkAE5QikDX88CdFUoYS8ZQiGyAQvGARy6ATZLIN4CjgGqA/YC5gG+A1L4A9cK0QK1AXadA0sKDTYROwMBlwkAB3IhpgEZWwBXAP0B1g6hBWkGEU4XRwKeAcsBmgPRAuIDiwKbAmcrELABftAC0AKUAoID"],"令":[1000,"BQ0RDB4E+QjgAsQDF9wEZ9wChwGAAYMBLmm2ASuLARReQpoCjAHGAogBygJ4lwEurQz0ArECigHRA+cBGg1KB0cDfjHSAn3qAoMB2gJ5jwEvGw5YOOABmgHkAaYByAGYAUk44wjCA6ACGcACW3xrGmGGAT/CAQNrKgY8Wnx+cEMqpQSYA5IBeboD8QGmBNsB4gS1AbMCPRsY1AFCpAO0AYQDzgHEAtgB6AHQATFa3QVbChNWE18FiAFhiAOdAdQDf/ADXe0BIwcdZg2iAUlmWw8ttgJQogTaAaIDlgKpBaMFATmXEgAjOg=="],"以":[1000,"BggLDhINDOUJ/gsGFT4dSwUBP+MDAAF4ASJfnQpsGOgCVsgDdoAEhgGFAkgdFYYBQa4DxwGmBO0BzwKDAcEBsgt1IwGnCb8DWekBWihNKnNmSTcPswKWAogBJEgsASQB3giVF0oCFUYfSwMSzQE67wKSAb8CrgKXAv4D7QGGBscBrwRPIyCkBIIBvAWaApADvAK8AegCOKQDCfIBiwHxCIADNcwDmQHgAaEBHJEBdmPSARGDAS4iTIIBmgG2AZgBzgGKAWs4lwraCMgCRYQDpQGoAaUBAocBflPSAQN3MBpgkgHIAboBwAFfUA=="],"件":[1000,"BgsMCwsMDa0JjgXZDwCFAq4BAABcJZQBPaABQ0EfDh9fAJsUAPkC4gflBF8KEUoVPwCOAdsBlgPrAo8Cfy8QWGqkAZACfLAC4QXqAYEFHwYTOh9TBQGZDQALch+uARlfAGMAtwXeCuULAP0BpgEAAFwjiAE7nAFBPR0OH18AqxAA7wdRtQF4nQNLBg02EzsFAZEJAAdyH6oBG1sAVwD9AdAO+QRxDhFKE0cCigG9AeICxQKyA4kC/wFnLxKcAXqkAswC9AH4Ag=="],"任":[1000,"BgwMDgwNB60Jkga9DwCJArQBAABcJ5QBP6QBRUEdAg8+DycAixQAMfcF/Q0AjQK2AQAAZCeUAT+kAUVFHwIPPg8rANcSAK0O1A2NBOsBIg+GAQFnEoICH7IFOfIFJ+sCCQsa8AEgiARS9ANirANg4xKtBLUBdp0DSQYNMhM7BQGXCQIHbh+uARtbAFcArQLWDokFYQ4RShdDApYBxQH6As8CxgORAosCZS8OpAF+vALOAoQC/gLpClHpAwABywsCAMoBAL8BAFcA"],"份":[1000,"Bw0MER4MBAuRDL4MDhFOF0MCjgHHAf4C0QLKA48CiwJpLxKkAXywAtIChAKAA0nCAbUCzwQGCzoTNwUBmwkCB3IhpgEbWwBXAAHeCbUBdtkRzAMWFVo3Mx8bRFx52ALXAbADpQHtATMHE2IVxgFvJ0PmAoYBsgOgA2O8Ai0KsQG9BukBdJUDqwESC04RPwUK0wEqrwJCywFifUshWifuASObAQAAMBZKJxYqGKIBJGsMBRpAAaQBBZgBASUAXAAlElQmWIYDGfICnwQADoUBYpcC/gGRAuID+wGTA2svHKQCfMgChgKcAYgCKP4BBXSZCQABN78MACM4oQeUBQ4RShVDAq4B9wGWBOEC5wJvKxLkAZYB5AK0A034AQ=="],"伏":[1000,"BgwPDBEMDc0JqAj9DgCFAqoBAABgJZQBO6QBQ0EdAg8+DysAxxMA+QoyOMkB5AG9AtQC+QGkA7kB9QFFCxOSAQfmAV9DT84BYq4C6AHSAaICggHsAh/qAY0ClgSIAg3AAkmMAV0AW2o/qgELZyAaNnZwlgFkRyajBWaJBRsCF0YfSwMGhwIewwOCAf0CtgK5ArIE+QHDA2EzHMQCeJQDlgLgAcgCWPwCEMIDjwzFArUBeJ0DSwYNNhE3BQGlCQIHciGqARtfAFMAoQLWDokFYQ4TShdDApIBxQGCA9ECygORAosCZy8QpAF+wALQAoQC/gI="],"休":[1000,"BgsLCgsNDMkJjgntDgCNAqoBAABgJZQBO6gBQ0EdDh9fAMMTANEHsgTpBB8CEzodTwUBhQ0ADXYlrgEdVwBXAKsBuAr9AwABH5oBvwK+BY8EowS9AS8W9AGIAfQC1gKEAv4Cxwo0pQFusQNPFhtjCQHpCAIHch+qARlbAFcA+QHSDokFYQoTThdDApIBxQGCA9ECygORAosCZy8QqAF+vALQAogC/gKRD9sCYLkB8AKlAtgD1wGFAkkLG74CWTenAeIBdtoCxALmAYQDP9AB"],"会":[1000,"BhwYCgoLDdkQlgyOAW+2A98BngTNAcYEqQGjAjkbFvwBToAE3AHEA/oByAL4AUVoqQVRChNWFVsDiAFZhAORAcwDeegDWe0BJQcbjgETugF5Gz+qAk6eBM4BsgOCAgG5Bw4TdgtjFIUBBmYtxgJtggNtkgNfswEdARbdAQAOaXp1Uw/LAZACAABwDCUIhAEcpAJ2mAKQAeQBjgE5NoMIgwScAQCQBACgBQT8BQiNAwYBH/YCKdIJa5MGO/0N7AkAAJgBN8gBT1UlCh9fAL8OAB86qQoAoQepAQAAZCWYATmoAUNJHQ4fYwDPGQAjOvEUAKsE5wH8AjPcA48B9AGVATSFAVpbwgEVeyY6RK4BkgHWAY4B3gGEAWc2"],"传":[1000,"CA0MDxgNBAsL9Qu8DA4RRhVHAJIBxwH2AtECwgORAocCaSsQmAGAAaQC0gL4AYADScABtQLVBAoNNhE3BQGRCQIJciGqARlfAFcAAdYJtQF2qRGvBJUChgHRA90BGgtKCz8Bbju+Ao0B3gKHAZcBLx8KUEasAbIBlAGwAS1CiwH4Bw4TUhlXBC0qHkdmzQF+8QGGAfcBft0BL1MdALMBZ78DjAEwEpQBKkEKkwFLPFCQAeIBjAGCAoABggJk3AEZSOcE6wrQAwf4BFX4AnmkAX8KZ5oBNYMBEGZEugKEAfYCfoYDZq8BIukMxgIBOZsKACM6qQz6AwAAXCWQAT2YAT9FHQ4fXwCHFQAfONUQAD2iBAAAWCOEATWYAT85GwofXwDLEQAfOr0NAA=="],"伤":[1000,"Bw0LEAsMHwShDMAMChFKFUcAlgHJAfoC3wLGA6MCgwJvLw6cAYYBsALgAoACkgNVxAG5AukEEhtrCQHrCAAJch+mARtfAFcAAawJtQF41Q8IBhNCGUcDCqcBPr8CogGjAsIC+QGqBMMBpwNBIxyIA2K4A5oCyAHgAjSUAwnaAckJtgIAAGQnoAE9rAFDSR8OH2MAkw4AATr5CADjBIoCChFKGUMCvgH7AaYE5wLjAnMvEpQBZoACjALMAbYCOaIBtQrTBvUBdqEDrwESDU4RPwMSgQJC0wJ+wwFjKVon/gElpwEABDQeUCcWMhq2ASh3DAUcSAHAAQeoAQMpADAAPAodCDQaTLQBNLwCDd4BhQEAATnXDgAjOg=="],"但":[1000,"Bw0LDQQECw2xDN4LAWQBAOEDY6UJAAE5twkAAZ8JAA1qI64BHWcARwDHArkBhQ8AlQK8AQAAZCmcAT+oAUlFHw4fXwDzEwDNDZwMJwDhAXzBA7EBDgtSFTsHAdcIAgd+H7IBGU8ATwDPCa4BjQsAATmLCwAF3gSJCwABOYcLALcJmgG1AXidA0sSG2MJAYcJAgdyH6oBG18AUwCBAtQOlQVfChNKFUcAkgHHAfIC3wK2A6UC/wFxLxCUAYQBpALkAvgBjgM="],"位":[1000,"Bw0MDA4NCwydDLwMChFOF0MCmgHLAY4DzwLeA40CjwJnKxCkAX7EAtACkAKCA1XCAaUC0wQGDTIROwUBlQkCB24hrgEbWwBXAAHYCbUBduUJggSoAiHMAm2IAXkWbY4BRcYBAW8sBkZejgGGAYIBSzKpDKsFBhNGGUcBUoUB/gHRAsIC3QKzAZsBMwA8fHScAmCoAlScAhl2uwohwAKZAcwCmwJo7QE6rQGiAVvCAQhLQgBQFtYBPugBeuQBY2bpDs0GAABkJ5wBP6wBRUUfDh9jALcUAB84yQ8A2QHmCgAAZCWUATukAUNFHQYPPg8rAIcTAB84tQ4A"],"住":[1000,"BwsLCwwEDA3tCc4JuQ4AgQKmAQAAYCWUATmgAUFBHQ4fXwD/EgA5hQTZDQDtAZ4BAABcI4wBN5gBPT0dDh1bAPMRANMB9QTdDwCNAq4BAABkJ5wBO6gBQ0UfDh1jAL8UANEF6g24AguAA1G8AWkca2JNtgETdx4qQrYBhAHSAXhnLsUCxwP5AwAB/wn3AwDPDOIIeU7dA1cKDTYTNwMB3QgCB3IhqgEZWwBXALUC1g6JBWEOE0oXQwKWAcUBggPRAsoDkQKPAmcvEKgBfsAC0AKIAv4C"],"体":[1000,"Bw0MDQoLCwrFC8IMChNKFUcAigHDAeIC0QKqA5MC/wFnLw6UAYIBmALQAugB/gJJwAHBAsUECg06EzcDAacJAAduH6oBGVsAUwAB4gm5AXi9D0B0uwH8AscC3AP9Af0BTwsTggENygFhO1PaAXLOAroC6gGKA0vsAacBFZ4BwQK6BZUEmwTDASsW8AGIAfgC4AKIAoIDSbwB7QMAyQKWAwYVOh1TBQGtDQANbiWuAR1XAFcAAdgOkQmJAgAAXCeMATmUAUM9HQ4fWwDDEwAfOqkPAKcBrwYAAIQBO7ABU0UjDh9bALsMAB84+QgA"],"何":[1000,"BwsWBA0NDA2lCqALsQ4AlQK6AQAAZCecAUGoAUdFIQ4fXwCfEwCRDTbhAwABpQoAT1Z/lgJNnwIJBjouVjsaNhyyASi7AQ4BGgAAoAED3AEFzAEFJQA4ACgYARLbCo4DkQYAATePBgD3AfYEAVoBALkDWb0EAAE3zwQAAa0FAAlmH6IBGVcAPwDBBqoGKwDVAXS5A6kBEgtaFz8HAekEAgVyG6IBFUsARwD3DOAFoQFosQNPBg02ETcFAYUJAgdyH6oBG18AUwClAtYOiQVhDhFOF0MCkgHFAYID0QLKA48CiwJlKw6kAX68As4CiAL8Ag=="],"作":[1000,"BwsLBwwLDA2VE84G4QQA9QGgAQAAXCOIATmcAT1BHQ4fXwCjCQAB+QL5BACJAqwBAABgJZgBOagBRUUfDh9jAO8JAMMBlgflAwAB5woACc4BM7sBAFcA0wHSDoUFcQ4RShVDAvIBgwL+BJkD+wKJASsSmAFwuAKyApAC3AIr+wHlCQCNAqwBAABgJZQBO6QBQ0UdDh9fANsOAPMJlQGJAVrNA1MGDToTOwMB9wgAB3IfpgEZXwBXAOkC1g6BBWkOEUoVRwKiAcsBogPVAuYDlQKbAmkrErABfuAC1AKsAogD"],"你":[1000,"CA0MDAQODA0Z0ReKB7gCW/QCwwGkAbUBAI8BelXCAQdzNA5QXqYBggGqAY4BngFDRt8JHtEEVwoVShNDAaoBxwHOA78CmwJpMxBwXMwB8AGoAZACxQGMB/EEbw4TShNDAMYB5QGeBOECzwJ3KxKEAWT8AZAC1AG0AhfpAaUNAAE3ow0A4Qs4KwD1AXytA8sBFgtCCT8BXjuyApUBjwExHwwYMiiEASR+9xTLAbUBeJ0DSwYNNhM7BQGLCQAHch+qARtbAFcAnQLSDokFYQoRThdDApIBxQH+As8CxgORAocCZS8OpAF+uALOAoQC/gKNDJsC4QQZBhU+G0cFAYsIAFFKdYYCRYsCCwo4JlYzGi4engEmmwEMARwAAIgBA7wBA6gBAyEANAAkEAES"],"使":[1000,"CAwEDQ0OEAwNhQryCrUOAJECsAEAAGAnnAE9qAFDRR0GDzoPKwCbEwD1AoEF8QwAATnvDADxC+wDJwDVAXTBA6kBDgtWFzsFAbMDAAd6HbIBF0sASwCzDtIEAVwBANkDW50LAAE5swsAAecDAAlyH64BGVsAPwDZAgKEAW/EA6EBzARrrAUz9QIBAxWGARPKAXsbWfoDKOYFogHyA5AClwHOAe0EpAndBB0CEzodSwUBkQcCrQG2AZcChgPVAf4EmwHTAy8TGMADWKQE7AH4AboCAdABqw3yAq0BdJUDSQYNOhM3BQGVCQAHbh+mARtbAE8ArQLWDokFYQ4RShdDApIBxQH+As8CwgOPAosCZy8OpAF+uALOAoQC/gI="],"例":[1000,"CQsLCgwZBBEMDNEI4gudBwDxAZ4BAABYI4gBN5gBPT0bCh9fALMLALULDZUEFwIRLhlDAwGHCAAJZh2WARVHAFMA6wjQCcUDAAEfWqUC0gPlA48DwQEvFKABhgHcAcICjAHkAk/fA4QCE6ACTWhZIlF+NbIBAmMoAjBOYmZcLyKpD8AGvQQdAhNCHUsDAdsLAEtKbfYBQf8BDQY2KkwvGjIangEkmwEMAR4AAIgBBcABBagBAyUANAAoEAEWkw2ECP0EAAE3owUA4QM4KwDdAXaVA60BDg9CDUMDKq8BogHXArYCuwL+A4kChwNlIxiUAnD8AqAC6AHKAnjmApsMcqEBaI0DRwoNOhE3AwGXCQAHahueARdPAE8AyQHUDt0EWxYpgwEAarcBogLNAuYCmwLXAW0zEHyCAeQB0gK0AfoC"],"供":[1000,"CAsLBwcNDQsN3QmeCcEPAOkBogEAAFQlgAE3jAE/PR0OHVsAtxMAiwGZBOUQAO0BpgEAAFgliAE7kAE/OR0KH18A6xQAhQTyCN0EGQIXPh1LBQGFCMsDAPkH3AjlBBsCEzodUwUBiQjPAwCnBlvFBI8BCg1CD0MEflfuAq8BygOXAYcCNSMWwAFSxALWAfQB4gHFBjiEAzHgA40B8AGZASyJAWJfzgETgwEqLkSiAZQBygGQAd4BggFrNvcPhAWNAVzFA1MOG2sJAeUIAAdyIaoBGVsAVwCpAtQOjQVjChNOF0MClgHFAYID1wLGA5sCgwJrMw6gAYIBtALaAogCiAM="],"依":[1000,"Cg0MDAQKDQoNEAvxC7wMDhFKFUcCkgHHAfoC0QLKA48CiwJlLw6kAYABuALQAoQC/gJNwgG1AsMECg02ETsFAacJAAdyIaYBGVsAUwAB5Am5AXjZCYIEmAITwAJXfGsWX4IBQcIBAWsoBjpWeIIBbkMoqQGLBgHBAccDAAFQP+kFYBDYAkC0A1bhAS4VFVIllgJ/4gKXAcsBT9UBngdxIQGnBaMDU7EBUDhfanc/FacC1gGAASZILAEeAfYEpQicBI4BpQH6A70C+gSHAt8CXSMS8AFusAOYAsACrAJFhgH5DY0DDgtCBT8IZinGAm3aAmuLASkjEmRE5AG4AdQBsgFFPJ8GmAEkpwGkAc8CsAKxAtgDiQLVAmUHFaYBD84BdR9h3gFitgKGAs4BrAKGAboCQrgCD44BzQboAQAAZCWcAT2sAUVBHQ4fYwD/EwAfOJ0PAA=="],"侵":[1000,"DA4EDQ4EBAQEDQ8MDfUZuAYrAO0BeKEDxwESC0YHOwNWH44CU2sZIwwIIBBUFFi/DR6NDwABN4sPAKUKuwEvAIUCeqUDuQEWD0IJQwOiAosCwgjLArcGPxMcnAVmhAfyAvcGggJ4hQGYA7UBoARzgAU/3QINAxeKARG+AXMjVboDNKoFrAHaA6AChwHiAdMBEPELAAE5ywsAL5QIiQ0AATfnDAA3uQO5DQABN5MNAEm2AskMAAE1owwA0QqqAicA2QF4yQOrAQ4LThc/BQHbAwAFggEfsgEZTwBPAO8LDTkAaIsBQsUBbycyEZIBAYIBJBsmHjZoUl0WMBBoNEhEpweuAbUBdqEDSQYNOhM3BQGXCQIHch+mARtfAFcAoQLUDokFXw4TShdDApIBwwH+As8CxgONAocCaS8SpAF+uALMAoAC/AI="],"便":[1000,"CQwEBA0NDw4MDdEK8AuJDgCJAq4BAABkJ5gBO6QBQ0EfAg86DysA4xIAgQKrBrUNAAE3sw0AAeICtQ0AATezDQCdDOACJwDZAXbJA6sBDgtOFz8FAeMEAAWCARmyARdPAE8Aow78BQFeAQDlA13VCwABOe8LAAGJBQAJciOuARlfAEMAgQegCNUDAAGjBgCBAULlAb4BxQHuAqUB2gSBAb8DKxsWiANK6AOsAYgC0AFgggIBoAHnBPMBiAFl1AORAeAEV7wFJ/UCAgEVjgEVygF9G1n+AyL6BY4BigT8AZsBwAGHCOAEuQF2nQNJBg06EzcFAZcJAAdyH6oBG18AVwChAtYOiQVhDhFKF0MCkgHFAf4CzwLGA5ECiwJlKw6gAX68As4ChAL+Ag=="],"保":[1000,"CQgNDQ0MBA0KC7UVcQAFXiGqARlzAFMAAaYJ1QMAiQKmBN0BetEDrwESDVIXQwUB/QMABYIBG7YBFUcATwABmAWvCP8EAAtyIbYBG2MAPwABygUBYgEA5QNhiQoAATebCgDfA14KEUoXRwKOAcUB9gLPAr4DjQKHAmcvDqABgAGwAs4C+AH+Ak3AAbUCwwQKDTYROwUBpwkAB24hqgEZVwBTAAHkCbUBeM0TlwEBOc8LAAE6yQfdAnhzgAPFAcwDkwHhASsHFYIBD7oBZy9VygFQwgLWAfIBjgJTngEzD8YB6QH6Be0CjwR7IxjkAVz4AvABmAKMAlmEAa0EAOkFsAEAAGAllAE5pAFDQR0OH18AmxQAHzrNDwA="],"信":[1000,"CQwNDA0NBAsLC80QsA2cAg3IAk+IAWcKYX5DwgEJbyYKPGZ4igFqRyi3BF0KE04XRwKKAcsB9gLdAr4DnQKHAmszDpwBhAGsAtwC9AGKA0nGAcUC0QQGCzYTOwUBnQkAB3IhpgEZWwBXAAHeCbUBeNURswXdAXjFA6sBDgtOFz8FAekDAAeCAR2uARlTAE8AAYgFlwjXBAALciG2ARtfAEMAAaIFAWIBAOkDYf0JAAE3kwoApQqHAwE36wsAATiZC+AGAABYI4ABNYwBPTkbDh9bAM8PAB863QsA7QG4AwAAUCOAATOQAT85GwofXwDrDwAfOv0LAL0DwAMAAFwljAE7nAFBPRsOH1sA5xMAHzi9DwA="],"借":[1000,"CgsLBwcEBA0NDA2xCdgHoRAA4QGkAQAAUCN8OYgBQTkbDh9XAIMUAG2wA9UOANkBoAEAAFAjfDeEAUE5GQofXwCnEgCtA/4CyQQXAhM2GUMFAYUFxwMAmQfSBc0EFwITNhlHBQGFBccDALsHuQTdCwABN9sLAAG9At0LAAE32wsA8QmGBicA2QF2yQOrARILThc7BQHbBQIJggEZsgEZTwBLAKsL+gYBYgEA7QNhjQkAATmjCQABhwYACXIltgEbXwBHAOMH2Am1AXihA0sGDToTNwMBnQkCB3IfpgEbXwBXALEC0g6FBV8KE04XQwKSAcMB+gLPAsYDjQKHAmkvEqQBfrQCzAKEAvwC"],"偏":[1000,"DQ0MCQsQGgcHDQQEBATdCsgMChFKF0MAfr8BygLRAo4DlwLrAWszDogBggH8AdYCzAH6Aj28AdECwwQKDTYTOwMBpwkAB24fpgEZVwBTAAHiCbUBeM0LhwoAC54BK4cBAD8AAYoIAQKdA08zAFGSB4QCC5gCR2hZIlGGATeyAQFnJgZIhgGSAUsutwaRAgFG9QNZRwABywMAfyKpApYBsQK+Ap0ClwJzKxC8AagBrAH8AiyGAwG0AQHMA6UP3wStAWSJA5EBDgk+EzMDAbMFADs+U8oBK9MBCQIkEjYfEBoQZhprBgEeAACAAQWYAQMhACgAHBQBEAH4BccBvQUABYYBH3cALwAB5AWxAgDzA40GAgWCASN3AC8AAbgGsQIAtQTgBMEBZpEDlwEOBz4TLwEB2QIABXYZogETRwBHAAHeA4kCsQcBOfcLAAE6/QvSAgE36wsAATjhCogCATmjDQABOtkN2AIBOdcNAAE6"],"做":[1000,"Cw0MDAQHCw0MDAsMiRWKCUCDAqwCpwOABL8C9QJnDxOqARPKAWMvV6YCiAHeAogDpgHmAyeUApkEnAHhAwAe5wGiAasD2gLxAs4EswLDA28jFNACiAG0A8IC/AHsAnCMA+sD/ATxBEEKE0YXRwNy9wH6ApkDkwKPATMQXHiUAaYCZMYCqwq/CvUGAAE58wYAxQGUDL0EGQITMhtLAwHvBrcDALME6APhCADRAZgBAACAATusAU9BIwIPNg8rAJMMAIUBlQMBVAEApQNT/QQAATmPBQABuQUACWIdlgEZUwA/ALMF5gihAWiNA0cKDToRNwMBlwkAB2obngEXTwBPAMkB1A7dBFsWKYMBAGq3AaICzQLmApsC1wFtMxB8ggHkAdICtAH6AoER8QGRBADpAaYBAABUJYABOYgBQzkbCh9fAJ8IAJsGxwMtALEBYM0CmwEuGV8HAdMEAAdeGZIBF1cASwA="],"停":[1000,"DAsNCw0WCgwNBAQOD50RsA3wAQWIAjlYTyJLggExsgEBWyQCPmp8RyaPBWMKEU4XQwKSAcMB/gLPAsIDjQKLAmkvEKQBfrgCzgKEAvwCTb4BnQLPBBIbZwkBlwkCB2ofqgEbWwBTAAHYCbEBdqkKrQIAB3YhtgEZXwA/AAGyAwFeAQDpA12xCAABOccIAN0FuwgATVZ7hgJJiwIJBjgqVisaMhqiASijAQwBGgAAjAEDwAEFrAEDJQAwACQSAQ4B/gLZAwCZA5wBAACMATXEAUtNIQ4fXwCXDwAfOK0LAMEDxAgAAFwjkAE5mAE/QR0CDzoPKwCDEwAfOtEOALsBvQHZAXC5A6MBDglKFTcFAf0BAAV+G64BGU8ATwABlAORAZUCATeLCgABOKkN2QEBN9cQAAE45Q4A5QFykQO9ARYLQgc7AVYZhgJDXxUnDAgaGEwUTAUYzw5eZIUBMr8BZycqD44BA34gFyQiMGRQVRYwEFw4PEILHg=="],"健":[1000,"DxIHEBgEBAoKCg0LBAQNDJkOkgsiM26dAYYBrwF+oQEzOyEAgwFB1wJyKBCAAR41Bns7NDaIAagBhAG4AXCoASE6MwC1AVrtAqEBLhmGAgmDAQgvZBnlBM0BbIEDnwEODz4LPwMWjQFykwLiAfsBggPXAasCUx8anAJ+nALKAmj6Ag3CAcMDuQF0wQHMAvEBzAOBAfQELZkDAEgA6AEA/AEA9AEAWQIBGXILdmsDQ0YAhgIAhgIATwCqAwCKBUbOA7ABugK+Al/6AakEqgYBOf8DACM6pQXlBAE5hwQALTqZEcMCAAB8NagBTUEhCh9bAJsOAB86/QoAnQOcBwAAWDN8RSkdCh9TAIMQAB849Q0A0wGXAwAAeDOcAUlBHwofWwCDDAAfOv0IACemBrEBXvECiwEOB0ITLwMBhQQABWoXjgEVOwBDAAGIBacBvAECEzYbRwMBnQsAB2IhjgEXSwBLAAGuDO0G7wUBOdcJACM6+QmaBAE3iwoAIzirBYQBDhFKF0cCar0BogLTAu4CnQLbAXEzEHyGAeQB2AK4AfwCMbwB6QLbBAoNOhE3AwGXCQAHahuaARdPAE8AAdgJoQFq"],"元":[1000,"BAsLIgyVAewH+RYAlQK0AQAAaCecAT2wAUdJHQ4fZwDvGwCBA6wEkREAjQKqAQAAYCWcATuoAUFFHw4fXwDzFQDdDNUD4QMAABMAJwEPAesFABc0EVkAuQIAVACIAQAtAiQAKAwRFBgUQFxIfCVGMQANwwJgETwvASMAL4oBQeICHcMCAPcCAMoBANoBJk5aAVKPCPQGmQQAEs0BngHlAt4CowLaBN8B1wNJExbYAmaoA/IB6AGeAljCAg=="],"兄":[1000,"BQQNDSEMjQf2Bo0RAAE3ixEAqQ/ABSsA3QF6zQOvARILUhc/BwGTBQAFfiGyARlTAEsAoxG4BgFiAQD1A2GtDwABOcsPAAG9BQAJciW2ARtfAEcA6QuqAc0DAAARACUBDQGNBQAZOBFZANECAFwAlAEAKQIoAigMFRIkHGCgAT1mLQANrwJgEzgrASMALYYBPeYCHcsCAIcDAMoBANYBJE5WAVDrBpAG/QMAFsMBtgHJAvYChwLmBL8BzwNBDxjYAljAA9YBhAL8AXCqAg=="],"先":[1000,"BgsHCwsiDIkB0AaVFwCNAq4BAABkJZQBPawBQ0UdDh9jAO8bAKkMiAf9BBsCEz4dTwcBmQbnAwDzBuADtQ8AhQKgAQAAYB+UATmkAT9JHw4fYwDrFABhoAP1BFUWK4MBAp4B1wHeA70CqwJlLxJ0XswB7gGYAZICvQqtBd0DAAAPACkBCwHfBAAXMBFZAMUCAFwAkAEAJQIoAigMFRAYFDhUSHQpRi0ADa0CYBM8LwEjAC+KAUHeAh/LAgD/AgDOAQDaASJKXAFS3wfmBakEABa9Aa4BuwLmAv8B3gS7Ab8DPRMYyAJWoAPSAewB9gFkngI="],"克":[1000,"BwcLDQQNIQrZDaQN7QQXAhM+HU8FAZEE1wMA5wvWAukVAI0CqAEAAGQllAE5rAE/RR8OH2MAxxoA1ROBAicA3QF4xQOrAQ4LThk/BQHJAwAHfiGyARtTAE8Aiw6uAeEPAAE33w8A/wH6AwFiAQDtA2HxDQABN4sOAAH/AwAJdiO2ARlbAEMA/Qq0AcEDAAAPACMBDQHZAwAVMA9hAOUCAGgAoAEALQIoAiwKERAcHGCGATlcLQANhwJgETgrAR8ALYYBO+oCHc8CAJ8DAMYBANIBIE5WAUy3BsQEhQQAHuUB1gLJAsIF1QHHBDcPGrgDVvQD5AHUAaoC"],"兑":[1000,"BwwMDSANDQTxGMQMDhFKEUMCggFJ/gK5AcMBSWcAPER8pgFsrAEpRIMMDagCGdwCY5gBcwBpdkW+AQlvJhZCeooBpgF+VzCVB80HFnVS2QHCAb0B7gKhAc4EgQG7Ay8fGqADVOgDvgHwAdIBWOgBDXy9CQMADwAnAQsB5wMAEzARWQDVAgBcAJQBAikASAIdGiQcXIoBPV4pAA2NAmAROCsBIQAvhgE74gIdywIAiwMAygEA0gEiRlYBTgHiBOUEsATVAXK1A6UBDglGFTcFAYsEAAWCARmuARdLAE8AAZ4F4wz/BAAJciOyARtbAEMAAcoFAWABAOUDX/ENAAE5iw4AzQ7nAwE3gxAAATg="],"入":[1000,"Agsb2RHSB4oB2QHKBK0D0gbzAp8EgwErFtQCftAE3gLgA6QD3ALYA1X2AQ9lBhaaASTmASCGAhpzDBgYXFhgWiEUpAEpwAJt6AFzITNg0QGwAoMDwAPNAswEhwL5AlcPG+oBD6YCkQE3XboCdtID0ALSApQD4gHAAw=="],"全":[1000,"BQsLDAQdxQbuBp0NAPEBlAEAAFghjAEzlAE7QRsOH18AsxEAlwH5AuEPAP0BngEAAFwjlAE3oAE9RRsOH18AnxQA5wOxA4UWAI0CqgEAAGAlmAE7qAFDRR0GDzoPKwDjGgCtC9gH7QMAAb8H6wMApQPSDJIBdcID6wGiBNUB2gSzAacCPRcY/AFUhATqAbwDiALEAoQCQW7hBV8GE1YTYwWIAV2MA5cB0AN36ANb5QEjBx1mDaIBSWJfEy2mAlCeBNYBogOQAg=="],"八":[1000,"Ag4U4Q7YCwYTPhNbAEbfAtIC2QT+BO0DiwS5ASMSmAKOAZgD+gKMAsADjAHqAxGAAoEMBS4blgE1Zx8VYETvAeABsQPcAv0C6AO9AskCexMVngELkgJlS0mKApQB8gLoAuoBvgOGAaIEK84CMQg="],"六":[1000,"BA4PDQv5EpoHkANxoATtAcQC5QGIAccBBpcBflfKAQF7MjJ4ygH8AY4C/AGyAuwBlwFkuwNXDg8+DVMGdoEBygKDAp4D9QHaA9MBiwJNGxCwAVrEAvoBnAKeAuABpgJBjAHpAeQFsAIPiANT0AFrPHE6X5IBOc4BAm8qDkyCAZwBxgGKAXMyhQ+rAgAAbC2wAUe4AU9NIw4fYwDrGwAjOrEWAA=="],"关":[1000,"Bg0NDwsLDP0YwAwKEUYVQwJaN4IChwGmAoUBkwE3NwBESIQBuAFwugElTPMC3QeQAacBhAT/AagFpQGBAyMHF44BEc4Bdytb8gJMkgTqAeICzgJr4gFBpgEAb07pAeYB5wHCA9UB6gW1AacEPw8W9ANs7ATyAcgCgAJ0jgIBiAEB2AKFBACxB7ABAABgJZwBOagBQUkdDh9jAPcXAB84kRMA5QPDAgAAaCekATusAUNNHw4fYwDjGwAfOuEWAOcQzAe0Ah3kAmeYAXcGbX5FxgEHbygSRn6MAaIBggFXMA=="],"其":[1000,"CAwMDQsHBwQEhQGUA7kXAJECrgEAAGQnnAE7qAFDRR8GDzoPKwCfHAD5EFPQAxfEBFW0AmVcYz5TngErxgEKVypuUs4DyAH3AlLPB1DJBJcBFhFqD18GqgE94gN5vgRjqwIhExbwATzQA6QBgAOwAe8H6gjFFgD5AZoBAABgH4gBN6ABPUEdDh9fAPMaAIUG+ALpBBsCEzodTwcB0wnXAwDhC6oK8QQbAhU+HU8FAdMJ2wMAlwquBfkLAAE39wsAAYcC+QsAATf3CwA="],"养":[1000,"CRELDQoLCwsLC40O6AQCEzYbQwMBpQECVWatAZYCmQH+A4EBmwMnGxaYAjbcAoIBuAGWAUCaAQFOAfIBhQ0VAg0mETMDAb8FAAlyHaoBFU8AWwABugYRxAGUAVn8A3XgBEGhAhEDFX4TpgFtH1WeAjLiA4wB9gLCAXeCAQOIBHb7AYYEkQPiBqMC/wRbFxjMBaIBjAaUBIEB4AKlBADVBoACEil/AEoj0gFZ6gFTbyM3ADhKbMwBIU7XCwWIAgesAkF4VxZZejm6AQdrIhJKngGWAVswhRChAwAAWB+IATOYATtBGwofYwCHFQAfOO0QALkDogMAAFwhkAE1oAE/QRkOH1sAyxgAHziNFACZA+kCAABgJZQBOZwBQ0UbDh9fAI8bAB84yRYA"],"内":[1000,"BA0bDRCxD/gH5AI5tAOTAdQBmwEkgwFmV7oBEXMqIkaOAZQBtgGOAc4BggFfNtUJvAInAN0BfM0DsQEOC1IXOwUB2QgAUVpzmgJJpwINCjo6VDscPhy+ASzDAQ4BHAAArAEF7AEF3AEFNQA4ACgYARbbFaAJAWgBAIEEZ6UTAAE5yxMAAcMKAA1uJ7YBH2MASwDNCtAO9QQXAhVCHUcDCqkBKq0CggGJAooC4QHSA8EB6wJLJx60AnbUApACmAG8AiTuAg=="],"再":[1000,"BxsKCgQEBAy5FqoJKwDhAYIB6QO3ARYNXhtDBwHVBwBPUnWOAkWXAg0KPCZWMxoyHqoBKJ8BDAEcAACMAQPIAQewAQMlADwAIBYBFssRoggBZI0EYzMAAZMKAAVaI64BHXcAUwCDBP4EqRkA1QGYAQAAgAE5sAFRRSMOH1sA4xwAjQawA+kQAAE55xAAAaAD6RAAATnnEACpBuYC4QMAAZkI3wMAzwusCNkVAI0CqAEAAGglmAE5rAFBSR8GDz4PKwC/GgA="],"写":[1000,"CBYfDAsEDxAEqQ24CgoTThlbBCkoDjEyowFCuQFCqwEXOyEAvwFzqwOKATASlAEoPQp/SyA+ULoBSMwBMLQBDTjhDIUF8QF2pQOxARYLThE/Ax7RAXa5AqIBxwFzLWYlhgIluwEAADIiTjMYNhzqASyPAQwFHGQD+AEJ2AEHMQA4AEQKIQxAGnS2AVieAhm2AUHmAwAAXCOMATmYAUFBGwYPOg8rAPsOAAE4uQoAswPzAwAAWCWMATuUAUNBGw4fWwD/EQAfOt0NAJkI2gIBN5sOAAE45Q/6BYUCgAG5A9EBEgtCCT8DRiXGAVvSAVNfHyMMGDAsfih8CSz3E3x0fRTNAXaJAWMfQhOiAQGKASgfKiI8cFhlGEgWgAFQSGwPOpEWeQE39xUAATg="],"军":[1000,"CAsMFwsLDw8EiRO+BwITOh1TAwH3BwAJdh+6ARlfAFcAAZAJkQl/AABkJ5gBO6gBRUUdBg82DysAsxIAHzrNDQDbBKoFEhNWF18IPSg2PcYBwQHiAdkB1gHHAU9FHQC/AWXLA6ABOBSsASpJBrsBR0w4uAGgAbwBtAG0AbQBjAGaASk2lQ+lBwAAaCmcAT+sAUlJHw4fYwCLHAAfOJUXAIcBygcAAGQjlAE3qAFBRR0OH2MA1xYAHzqBEgDxA44DhQJ+uQPRARoLPglDAUIhwgFVzgFTWx0jDhguJHgkeA0q4xR0eHkYwwFygwFjHT4TngEAggEoGygeOnRUYRhkHpQBjAEXUqEWcQE39xUAATg="],"农":[1000,"CQ4IDQkODwwPBIkT3gwGE0oZRwCKAZ0CjgO3A4oEzQKSBfUBiwNbJxSYA54BoAW2A8wDtARZ0gIZywcCFUIbSwUBQeMDAAF4ASKZEwUqGWsWYh3eAk+aA0/DARkPEmQo3AFu2AF2sAFqOSKLEPsGcAyQAy70Az6JAiIRE5IBOZYExQHbAm2pAeQGeSMB1QSDA1PVAVosSRpvWkkzEdcC/gFsJDgqASABngSZB5YEUPUByAL5AtwDmQLcBMsB3QJHDxOeAQf+AWFDU7ICYtoD+gHSAsYC2gGsAzeUAusJrgFkhwEMuQFuaa4BKa4BDnI+BGBlOnAatAF2GWKdE2+BAn6tA80BFg1CB0MBRh3OAU/eAU1TGycMGCo4cjhyESbtAQABN98VAAE4"],"冬":[1000,"BgQODgwNDf0JjgvpCwABN7cMALkLODcAtQKIAcED1wESEVILTwG2A9MChgy7A68IURcYzARc8AecAvgF7ALjCK4BnAGfAaAE6QHABZsBpAZdoQMXAxeeARHGAXErV5YEQPoG2gGOBd4CtwGGAsEBjQbsAgzcAyuEAlFQXTpPngEjZxJCJP4BYtoCaMcBLI8E0wKEBAzcBSfcA0uAAl9UXzpJngEfaw6SATSOBIQBqgWCAYMDMJEE8AuZBVEOEToNUwKqAZEB+gOVAuYE5QHTAkkfEvQBXMgDjgLsArQC"],"况":[1000,"BhUEKgwiDLUL8AsBYO0DX4UJAN0BfqUDnwESDUITPwMBhQUABdIBK7MBAE8AAcgFuwkAAa0FAAvGASmrAQBPAOUBvAGtDQABNasNAM8KxwIsADAKJRwcFjQqXE6sAZ4BpAKQAukB1gE9CS4/fqUBggGvAXadAVZ5ExsaLSZfBSMEJzBBQEksWwc/AkmyAVOXAQBCAHYuFzQoZgisASZ0MxAmDmIQPwIBJAAATABcACO6CKwCFdwCXZgBcQppdkfGAQdvKA5CdoYBogF4Vy6lErUFuQMAABMAJQENAb0FABUgEUEAvQEAPABQAh0CHAEgCg0SGBQ0Wjx6JUItAA23AlQTMCsBHwArcj2WAh33AQCTAgCmAQCuASQ6UgFKjwXGBtEDAA7JAZYBzwLKApECvgTLAbsDRxMYzAJeqAPgAeQBiAJYsgI="],"准":[1000,"CgwOCQQLCwsLDCvhErANjAIjnAJlYG0yYZIBN8oBCF8wCDouelZwNyoNWQoPOhlLAWqNAcoCzQLKA8MCqwJ7JxCQAXDwAYwCvAGaAoQBigIlcNEBkQ4AC74BN6cBAE8AAbwKyQG4AakCNzcA1QcBAYcKuwMAAYgK8QexCAAAXCeMATmcAUNBHQ4fXwCXEAABOMkLAIkBzAQAAFQjhAE5jAE/PRsOH18A7w4AATrdCgDlAbwEAABUJYQBN4wBQT0ZDh9fAO8OAAE43QoAqQK+BAAAWCWIATeYAUM9Gw4fWwDzDwABOrkLAPcWxAKoAhnQAmWQAXEKZ3pFvgEHbyoOQHKIAZoBfFMudY8JMAAoCiEgGBYkJDxCbHioAcwBjAK6AsEB4gFBAy5Res8BetsBbscBTpcBDyEWNSZtBSUEJTBFREkwXQc9Ake2AVufAQA+AIIBLhs2KGIMrgEqdisOJhBmDj8CASYAAEgAWAA="],"凡":[1000,"BAQRJAz1CPILkQwAATePDAD/ATgBFAFMoQRfRwAB0wQAcybzAYIB7QGGAt8BtgPFAcsCUSMS0AKYAcgC3AJs/gIByAGhDNYELwDtAYwByQO7ARILShNDAwGDCgAbMBVFAM0BADgAXAAhABgCMAoREBgSOFpEdh06LQARqwJcFUArASMALYIBQ7YCH4sCAJ8CALIBAMoBKEpeAVLLB9gHwAIt7AKDAZgBiQEKd4YBSc4BAXMwDk52ogGqAZgBVzw="],"凶":[1000,"BgsIDwsED6UFkgpxIwHZCR0AkwFr8wOAASwYhAEyOQpPSQHgCe0EOgIVQh1PBQE/0wMAAXYBIrEVpAEKD0oVTwJyqwHWAvMC4gPpAoIFwwKnA3srEsQClAH8A+wCgAOMA4gCigNJsgGdC6MCAhM6H08FAf8KAAl2I64BHV8AVwABpAzlAacKATeDFgABOJUCmgusBJcBiAazAugDnQL4AfUBLL0BZm/WAQ2LATRGfIYChgLaAowCjgP+AaID6AHLAWI="],"出":[1000,"CQsLCwsHCwsEBPEFqgRxIQH9Ax0AiwF10wOMASgWeDIxClNHAYAE3QRmAg8+F08FAaMBBgBKALYBALsBAAF4AXaVBLoFcR8B6QMdAIsBc8sDiAEkGHwwMQhTRQHsA9UEWAIPPhdPBQGhAQYARgC6AQCzAQABdgF43Q2aAQIVOhtPBQGPDNsDAAHmDPkN1QECETYZRwUB6wQAB3IZpgETWwBTAAHwBZUGzQYCDzobRwMBwQUAB24bqgETVwBTAAHGBoEC5QQBN7cVAAE44RPSBgE3mxIAATg="],"分":[1000,"BRENDR4EjRX8DBYXVj03ISNIdI8BuAP9AbwEwwG5AjsHF24T0gF3K0HaA5QB0gTWA48B5AIpCsMDkQEODToTSwKSAZEBzgOvAvYEiQKTA1cfErACetwDwALQAtgCWZgBhQW3BhJrVt0BxgHdAeYC0wG+BMMBpwNTJxycA37cA4YC3AGIAkT6AQlypQkA+QF6qQO1ARILShNDARb3AVLjAooB1wFrLWYphgInwwEAADQmUjMYOh7uASyLAQwBGmgD9AEH2AEDMQBcADUSPBxYyAFAyAIV1gHdAQABN/MQACM4"],"切":[1000,"BwgKDgshDgTZCdgMAhM+G0cFAUPrAwABeAEiY9UKdBacA1iABHKNAj4ZEV4xsgKXAYoDtwHrAWOtAdoLfSMBtwmrA13RAWA0Rw5zUksvEfsC9AGIAS5EMAEgAYIJ1QbfAgAAmAErzAE5VR0ADTIVIwOPDZ0BLzDFCXTtDpwDiQKKAbkDwwEaDVIVRwMGnwIeswMquwJC2wFihwFHJ2o7ogItuwEABDYaTisYLh66ASqDARAFGkwBvAEHqAEDLQA4AEQMIRBQJmDCAjS+BA2mA7sEABKNAl7BA84B6QKCA5sC+gTPAdsDRyce7AJS6APkAaACogKYAeICRKQDCfIBjQoAATmjDwAjOg=="],"刑":[1000,"BgsLBw0LGZ0B9AulDADpAZwBAABYIYQBN5ABQT0ZDh9bAKcQAFflBI0OAMkBpgEAAEQjcDt0QS0bCh9bAJ8RAJ0K2AXFAwAB3wwAC8IBM6sBAFMA5wagDbkDAAHPBQCFASqNAqIB/QHeAuEBswJbJw7YAYYBxAGyAjjWAgGyAcUO2AXFBBsCEz4dTwUBzQgACWobngEXUwBPAJUG7ArlBB8CE0IdSwMBwQsAT051hgJFjwINCjomVDMcMhyiASabAQ4BHAAAiAEFxAEFqAEDJQA0ACgSARQ="],"则":[1000,"BRkLEQwV8R3yDAYVQh1HAwHTCwBPRnP+AUWDAgsGOCZUMxouHJoBKJMBDAEeAACAAQO4AQWgAQMlADQAJBIBEgGUDMsB+QECES4ZQwMB8QcACWYdlgEVSwBPAAH4COcGyQEKE0YZRwAK2QEa6wJyqwKKAusB6gO1AYsDQysgoAJS8ALGAcQB9gFQsgIM+gIB6AGFAucGwAIt/AKDAawBiQEMd25NvgELbygiUp4BqgHOAZ4BZ0DzBpYJ1QNbwQYA1QF8mQOfARILShNDBQGxBwAJxgEtowEASwAB/Af7BgAB7wcADboBK6MBAEcAAeII"],"初":[1000,"CQ0gBAsMCAwQBNUVoAsWgwJSrQOmAd8CtgKXAu4D2QHzAlEvHMQCboQDtALEAYwDUOgDEaQC0QcK/QGEAakDvQEuG4cBCQaXAiKpAy63AkrZAWaHAUslajuSAjOrAQAAPhZOIxouHKoBKncOBR5EA6wBB5wBAy0ANABIDB0QWChkuAI8sgQRnAP9AQABN8MOACM4/QLTBBYNVgc7DG4rmgJLlwEXKxhgMsABnAFNWOsIpgWgAgfQAkmMAWEKYXZFwgELcyQSOmpyjgFoSyShBf0NAAdaIaoBHXMAUwAB5AbRA74BI1+YAh3IAl2UAWkCX249rgEFYyIaPIIBfp4BdEssgQGOBIECeqUDywEaC0oLSwOaAY8B6gOlAuYEgwLPAlkjFMgBWPAC1gHAAuwB7AHqAUFqiQIAATnLCgAjOg=="],"删":[1000,"CRkLGhoQBBAECqkeiA0CFUIbSwMBiwwARz5l1gE95wELBjAiSCcYJhiOASKDAQoBHgAAdAOcAQWQAQMdACwAJBIBEgHODFP/AQITPh1LAwGfCAAHWhuCARNHAEMAAagJpw5YqQFk/QKVASoZfwsB6QoAPTZZrgExvwEJAiYaPhsQHhRqHGMGASAAAFADcANgAxkAMAAcEgEUAbILqQgAqQFi+QKRARILVhU/BQHzCgA7MlemAS+zAQkCJBI8FxAaFF4aVwgBHgAAQANcAFgDFQBAAAEiAbwLow0UATydA087AAGHBQCBARafAmqhAu4BjQLXAXM3EpABnAF85gIY+gIBugEBhgWxBgABN/cEAAE4rQcUATyVA08/AAH1BQB9EokCZoEC4gHpAc8BYzcQiAGGAXS6AhjYAgGuAQH4BZkGAAE33wQAATjNBokEAABcL3xHKR0KH1MA1xMAHzrFEQA="],"判":[1000,"BxkLDwwMCwuFHv4MAhU+HUsDAeULAFFOdYYCRY8CCwY4JlQzHC4cngEqnwEMARoAAIwBAbwBBaQBBSUANAAkFAEQAawMzwHbAQYTOh9PBQGzCAAJbh+iARVTAE8AAcgJrwamAQITOh1LBQHRBgLbAfIB5QK2BI8C8wNXHxTQAnCIA44CpAHOAgHKAQGoB70K7wEOD04VQwJ+X7ICxwGXAUs3ECg+VKYBWLgBKVbrCwWAAjuYAokBYIUBImmCAT+yAQRfLgRMQpoBZpYBPz71DY8GAABYI4QBNZABQTkbDh9bAPMQAB86+QwAhQGmBAAAUCOAATeQAT85GQ4fWwCPDwAfOJ0LAA=="],"利":[1000,"BwsOCgwICxm1AZoI6QsA7QGsAQAAXCWIATuQAUM9HQ4fXwDzDwCJDMAFiQTpASIPigEBYxLeARviBDOeBSO/AgULGNQBHsQDULADWvQCXJcF3wTtAwABH6YBiQKuBbsD4wOfASsW1AFy3AKkAoACwALJBCOYAivEAnOIAXkKZXY/rgEBYyYORG6QAZ4BiAFTNEWUBQHRDAAHXh+iARlzAE8AAdAMvQpexQQbBhM+HUsFAd8IAAlqH54BFVMATwDhBvwK1QQdAhVCHUcDAcELAE1Oc/4BQ4sCCwY4KlAvGjIengEmmwEMARwAAIgBBbwBBagBAyUANAAoEgEU"],"别":[1000,"CRkLDQoEBAQdD/Ud5gwCFUIbSwMBwQsAT053hgJDjwINCjomVDMaMh6iASabAQ4BGgAAiAEDxAEFqAEDJQA0ACgSARQBhAzTAacBBhM+H0sDAc0IAAluHZ4BF1MATwAB4gnPBhLRAXC1A6UBDglSFzsDAe8DAAWCAReiARVHAEsAAYAF1wla3QNZNwABywQACU4hmgEdawBLAAGWBc0K4wMBOcsIAAE63QjkAwE51wgAATr9Cb0GATmbDQAjOpkLAOkBcJkDqQESDUoPPwMO5QFKowJ6pQFjJ1oj5gEfkwEAADIWTCMWJhiKASRnDAUaOAOUAQOIAQMlAFgAKRREHmC2AhmmAv8B7gECET4dRwMSlwFatQLeAaECogP3AdsCVysc7AFimAKGAogBrgIwwAIJngE="],"到":[1000,"CRcJGQsMDAcLC/0L6goKE24ZawyFARJqQdYCjQH6An+fASkDGOEBAApfZnlPD98BhAIAAGgOGQZQGqgBZKABeHhyHSynBLMDjAEAhAQMiAUU2QIMBRvqASWaBnvjAz+VGroGAhVCHUcFAdsLAE1OcfoBQ4cCCwY2KlAvHC4aogEolwEKARwAAIQBA8ABBaQBAyUAMAAoEgEWAZ4MzwGvAQITPhtLBQHbCAAJahuaARdTAE8AAewJnxLjCowBBtADHtAEKKAFMt0CHA0ZqgJDkgezAZsFcSYlSwmJCaYLoAIp0AJ1jAF9Bm1yR7IBB2csBkh2mgGmAYwBYzRVrQMCEzIbSwMBiQXHAzEBiAb5BoMBAABUI4gBOZABPzkdDh9bAJMPAB84kQsAsQK6CAAAWCWIATeYAUE9Gw4fXwCPEAAfOv0LAA=="],"制":[1000,"CAsKDAoZDQsZkQiWDcUEHQITOh1TBQGfDQANaiWeARtPAFMApwe0CcENAOkBlgEAAJABOcQBT1EjDh9bAL8RALkCmAXBBE8KE0YVQwB+hwHOAusBvwFRMw48SGy4AVjOAU29Ae0JAOEBlgEAAIwBOcQBUU0jDh9fAPcNAK0KowQnAMUBbrkDoQEOC1YZOwMBnwMARzphygE7zwEHAi4KShcWEhRKJE8GARwAAFABYAEZADgAAR6HDOoDAVgBAL0DV/EJAAE5hwoAAfkEAAlmH6IBF1cAPwDtEZwMnQQZAhM6GUcFAfMIAAdiH5YBE0sASwDVBfYKwQQbBhVCG0cFAdULAEtGb+4BQfcBCwY2JkwrHC4YjgEkjwEMARwAAHgDrAEDmAEDIQAwACQQARQ="],"前":[1000,"CQsLGxkMDA0EBHmYCr0XAI0CrgEAAGQlnAE7rAFFRR8OHV8ApxwAuRCjAcEEGwITPh1PAwH5BQAHahmiARNPAEsA0wbUBicAzQF0vQOpAQ4LUhc/AwHpBgBJQmfaAT3nAQsCNBZKHxgaGGYkZwgBHAAASAFoA2QBIQAoABgSARKVDZwIzQQZAhVCG0MDAdEHAEtOb/oBP4cCCwY0KkwrGjIWmgEomwEKARwAAIgBA7gBBawBAyEALAAoEAEUqwTCDJEFUxIngwEAViuGAm2iAmuHASsvADw8eJoBaJoBswwwpAIP3AJTkAFrCmd6RcYBC28oEjxyfpYBclMqswP7BAFgAQDJA1/1BQABOYMGAAG1CAANZiOmARtjAEMAyQGUB5UIAAE3kwgAAYkClQgAATmTCAA="],"剥":[1000,"CxkLDQsMFgkMDAQEhR6CDQYVQh1HAwHzCwBNSm3yAUH7AQsCNCpOKxwqGJYBJosBDAEcAAB8A6gBBZgBAyEAMAAkEgEUAbYMe80BBhE2GUsFAdkIAAdiHZoBFUsATwAB5AmPAYMGCgtKE0MIRiHiAVuOAl+DAScfDEg+kAGaAXiUASEwgw73BGAU3AJMsANk5QE2ERNyQf4CzwGHAn0GK0cTpQ7qCAAASCV0OXRDMRsCDzoPJwCDEgAfOuEOAO8DhwcARz5r0gFF2wEJAjIKShsWGhhiJGcIARoAAEQBYAFgARkAJAAYEAEQAfQGrQMAPdwEuQFqrQOhARINPgs3BTuVBLsDAEnuBPcJuQX0ASWQAmFkaxpXcjemAQJXJgY6SnhudDsqhQnlArwCHZADYcQBcShrVkmqARFrIDZCzgGSAfIBhAFvMpEDoAYBOesKACM6jQucAgE3ywsAIzg="],"剪":[1000,"DAQECRwEDQsLGRoLC7UN2gYBN6MHAAE4pQfIAQE3owcAATj9Ce0ETrkB5gP1AZIGkQGXBCELGuQEVIwFmAJN3gHdCwDpAWydA6kBFgtGET8BLrUBugHtAZcBLVod9gEbqwEAACweUDMWNhzaASaHAQwBGmAD8AEH0AEFKQBcADEQSBh4yAElkgHVAQABOZ8XACM6vQV+AAlqH54BF1sAPwAB8AUBWgEAvQNZmQYAATerBgCRAfIDgAIGrAIzfE8SVXo7ugENayISQp4BhgFbKIUQNQoPQhdHAmotmgJhlwEngwEAPD5srgEhQokJnwMCFT4XQwMB9wMARUZd7gEz7wEJBigePCcSJhCCASCHAQoBGgAAcAOcAQOIAQMdACgAHA4BEgHIBOMLQcUBcLUDoQEOC1YXOwMBuQMAOUJX1gEv2wEJAigWOB8SGhBmHmsKARgAAIABA5QBAyEALAAYEgEQAYQE2QkSAhE2G0sDAa8DAAdiGZoBE08APwABsATtCJ4CAABcIYwBM5QBPUEZDh9bAIscAB847RcA"],"力":[1000,"AwQhEsECmgmZFwABN/MWAO0UOC8AiQKGAb0DvwEaDVITQwUO8QEy/wJWnQJ6uQFbKWozogIx4wEAADguWjsaQh6SAjKnARAFGHgBoAIJ+AEHOQA8AEgMHQ48GlCoAUCUAizmAqcL2gWZBR8CFUIdRwMGtwEa3wJeyQLeAa0CmgORAooF7wHXA2UrHsADlAGkBMICpALiAnCAAxCcAw=="],"办":[1000,"BRASIQQMzQbyB1SLAQ7hAYYBoQFbMT4hrgEVmgEaJyQ2MEhcVSBcILwBdpABpAEVWNkKkAUCF0IbRwMGsQEe2QJayQLaAbMCjgOXAvYE+QHPA2cnHKwDmAGUBNACnALoAmyCAxCYAwHWAckIxQOFAoYBvQPDARYLUhNHAw6NAjaZA1KjAn63AVsrcjWeAi/XAQIAOiJQNxo6Hu4BLpsBEAEabAP4AQfcAQcxAEAARAwdEEAaWK4BRJ4CLIADEe4BxQEAATmjEwAjOt0WlwKIAkWoAp8BaJUBInmKAUW+AQRjNAxWQrIBcqoBQ0g="],"功":[1000,"Bh8LEgQLBIUZmgn9AYABqQO5ATIZewkSiwI2jQNSkwJ6qwFbK2IzkgItvwEABDgiUi8YLhzSASyDAQwBHFwD1AEFvAEFMQA4AEQKIRBMImiIAkDIAxW4Ar8YgwaYARTABFLQBW71AjwRFeIBT8YF4QGDBI0BFidHD/kS6AsGFUIdRwMCvQES5wJWywLGAa8C8gKLAtIE6QGzA2ErHJgDjgH4A7gCiALeAmSCAwyoAwHmAdsHpQIBoQfPA0sB7gf9BaIBAABYI4gBN5ABPz0dDh9fAMMMAB84vQgA7RDdAQE3qw4AIzg="],"加":[1000,"BgQNBBAfDa0TngHNBwABOcsHAOEF6gkjAOUBgAHFA7UBEg1SFTsHAf0JAgl6JbYBIVcATwDnF8wKhQwAATnfCwD5A+QD6QQZBhc6GUsFArcBFv0CWvcC2gHpAooDywK/Ao0BNxqEAswBjALCA2jUAwjeA8EGvwErAPkBfqUDtwEqG38LCqsCIqUDQpMCaqMBTylmMYYCL58BAAA6GlIjFiocogEmcxAFHEADoAEFmAEDJQA0ADwMIQxEIlSEAizYA+0FxgMBZAEA2QNj2QUAATnnBQAByQoADWYnrgEdYwBLAA=="],"动":[1000,"CBgJIBEEDAsL8QrmBgoTbhtnDn0STkXiAZ8BggKfAYoCiwFzLwcYiQIACmlyjQFbE/sBrAIAAHgQHQxIKJQBlAGMAbIBcK4BGUSLBI8FiAEE4AMY2AQivQIUBRfCATG2BZ8BvwNVgRbsCPUBep0DswEWDU4RQwMKpQIqmwNCkQJqnwFPKWIxggItnwEAADgWTiMYKhqeAShvCgUeQAGkAQeQAQMpADAAPAwdDkggVPwBMNIDEdoC0wLQAwYVQhtHBQL3ARa5A2qBA6ICywKaBJUCuwNtKxrIAoQBiAOsAsQB1gJEhgMEugMB+AHFCesDATm3DQAjOu8D8QP0AU2EAqEBXJkBJneGAUG2AQZfMhBUMrYBXrABN0qdA9oDAABYI4gBN5gBQT0ZDh9fAMMOAB84tQoAFdQEAABcI4QBNZgBPz0bDh9bAMcLAB84sQcA"],"助":[1000,"CQQRCQkEBAQgDJ0OkAn1DAABN88MAN0DtgTtBBsCF0IbRwUG8QESrwOCAf0CtgLJAsoEkQLbA20rHOwChAGwA6gC4AHWAlSAAwCwA4sPUgFo0QNnMwABoQoACbYBNZsBAEcArQfiCicA2QF0nQOlAQ4LUhc/BQG/CKcDK+8FyAm9BwABN7sHAAHXAr0HAAE5uwcAAd0CvQcAATe7BwCJFYIELwD1AXydA7MBFgtSE0MFCo8CLosDRo8CbqMBTydmM4YCLasBAAA2GlArFi4augEqew4BHFABwAEJrAEDLQA0ADwKIQ5IIliCAjjCA4MZ5QR8CKQDIqAEMOQEOrUCIAkZhgJHvga9Ac8EeSIpTwk="],"势":[1000,"CgoXDAwdBBAOHASJDJoMAACIATuwAVNFIw4fWwC7DAAfOPUIAIEBigIKK38HAakGAElGY+IBN+sBCQIsFkQjFh4SciJ3CgEcAABcA4ABA3QDGQBAAAEeAfYGjQj/A7wCC6ADS+wBX0xjMkmOAR9nEEo+igKEAa4CeIMBKqMNMZQBBoAEIIgFKtkCGAkZ0gExhgWFAc8DVQoTOhUfA40UjATVAWyNA5cBDgdSES8DAlMcvQFMkwFBHxQHHAYNDCAeOFAdKC0DI88BPCsoTScdMiWiAQuuASA7GpoBRJ4B4gE2mgIBlAGZAQABN68JACM4xQeMAgITPh1DAwaBASLvAXrRAY4CtQHeA5kB9wI7JxzcAlzsAtgBlAH+ARimAgWqAQ21CBYvgwEAMn3yAd8BsgO7AboFkQH/AzEXGqwDRLAEtAHEAtABmAHoARV46QnBAekBcJ0DqwEqG3MFLscBxgH7AZsBMV4d8gEZpwEAACweTC8WLhrKASZ/DAEaWAPYAQXAAQUtAFwALRA4ElxuUKwBGWz1AQABN5MWACM4"],"勾":[1000,"BgoaDCIEDKkElgOMAQSkAxCEBBq0BCSdAhQFGZYCPfoGpwHDBFPJCtAGDhN6FW8SjQESWkuiArMB1gK1AeICoQGjATcBGM0BABZ1hgFzUw3vAZwCAABQBmgMYBAVCFQszAGqAcQBzgGcAcwBKVCNAq4DDhNOF0cC6gGTApIFkwObA4UBJxKoAXC8ArACjALgAlW0AeEQ5wKJAoYBsQO/ARYNVhVHAxKRAj61A1rJAooB1wFfL3Y7qgI15wEABDouVj8aJhSeASTGAR53CgkcfAWkAgv8AQU5AEQASA4pEEAeaMoBUMQCOKIDEfQBmQEAATnHEgA1Oo0HowS8Aj/sApsBmAGfAQqFAYYBU8oBA3MyAlx2wgGuAbYBa0g="],"勿":[1000,"BQQhDAoLnQiiCpkSAAE3yxIAsRE4LwCBAoQBtQO9ARYNVhNDAxahAj65A2a3AooBwwFbL3I5pgIxywEABDomVC8aNh7mATCTAQ4FHGQD7AEJ1AEFMQA4AEwOJQ5EHmi8AVCyAjiiA8sQggW5BWMKE04VQwCGArcC6gWhA88DgQEnDsgBdPwCtgK4AvAC1QTBAfkDAAEfwgHrAoYHywTLBccBLxbgApABnAT6AvQCqgOFB9YBmQQAAR9evwLyA6UE5gazA5sFlQEnFPADpgGsBcoDjAOkBA=="],"化":[1000,"BCEPDA3xDvoM3QQdAhM+IUsFAe0KACdcH3kAlQMAdACwAQIxAiwEOAwZECggbKgBPWopABW9AmgVSC0BHwA1ngFDmgMd9wIAuwMA2gEAggImbmQBXpEK6gmNBMMBEg1KB0MKvgFr7gPlAdoE3QGuBcEB/wJLIxjEAmLcBPoBmASUArADjgLjEsUBqQFupQNLCg06EzcDAZUJAgVyF6oBE08AVwDhAtIOoQVrChFOF0MCqgHNAaoD1QL2A40CowJnLxK8AXzkAtQCpAKEAw=="],"北":[1000,"BQQLCyIM9QHOCIUKAAE33wkA2QfOBOEEGwITOh9PBQHzDAAJbiGqARlXAFsAgwmIBHQMuAM6pARQnQIsDROaAUX6A88B6wKDARYpSw2dDqwM4QQhAhM6HUsFAdMKACFEG2EApQIAWACIAQIlACACNAwZEBgSPFZEciU+KQAVpQJgFUQrASEAMY4BP+YCHbsCAOcCAMYBAOIBJl5gAVjpCL4JwQS5ATIlexp+Oe4CgQG6A3/3ATcbFKgBVrQCxAGAAsIB"],"匣":[1000,"CQgLCwsHDQQEDfUC0gyFBGEzAAF1AADeAQDvAQABdt0COXUhAc0LIQCPAXPXA4oBJBZ4MjEKU0cB0AvRF/8JAABkJ5gBQaQBQ0UhDh9fAKcYAAE6rRMAnQGQDQAAWCGEATmUAT89Gw4fXwD7FgABONUSAP8E6woACb4BLa8BAE8AAaYJwQMA1QIA1QF0wQOpARILThc/BQGvBQAFfhuuARVLAEsAAcgGtQKVBQE52w0AATrdDcoCATfbDQABOOEB2wMACWojqgEbWwBHAAHyBgFeAQDVA13RCwABOecLAA=="],"区":[1000,"BggLCwsPDfUC1AyNBGMzAAF1AADeAQD3AQABduUCOXUjAcsLIQCPAXXfA4wBJBZ4NDEIU0cB0AvRF/8JAABkJ5gBQaQBQ0UhDh9fAKcYAAE6rRMAnQGQDQAAWCGEATmUAT89Gw4fXwD7FgABONUSAJsOqQKABG3UBd8ByAPVAfABuwE0kQFWV8IBDYMBJF5amgLCAdICyAHuAsIB6gKwAaMBTM0QGA4RVhFHBvIB+wH2BP8C6gWVAqsDYyMWwAJ69ATmAowEuAOtAfYB"],"十":[1000,"AgsLwQ2YDbEFHwYXQiVjBQH/DAALeiu+ASFnAFsAvwzUCO0WAKkCygEAAGwtqAFDtAFPSSEOH18AjxwA"],"升":[1000,"BAsLDQ+dE5AN8QQdAhU6HU8FAZUNAA12J64BHVsAWwCfEv4H2RcAhQKsAQAAYCeUATmkAUVBHQofYwCjHAC1DYYH3QPFAT4ftwEc3gEl2gRFmgU1wwIPDx7YAR7IA1S4A2DwAmLjBMEB1QMAAZUEAHMu8QGSAe8BngLfAd4DxQHnAksfEqQCdOACgAK0AZICQJ4CAZIB"],"午":[1000,"BAcMCwzVDboK8QMAAakLAAvSATXDAQBXALsG7AvtDgCVAq4BAABoJaABO6wBRUUdAg8+DysAhxQAlwabBP0WAJ0CtAEAAGgnpAE/sAFFSR8KH2cAgxwA/QX+B6EFYwoTThVDAMIB+QG2BOsC4wJ1KxCMAWj8AZQCzAG8Ag=="],"半":[1000,"BQwMCwsMzQTGDLQCNeQChwGQAY0BCnl+S8oBA3MuClJyqgGiAaABW0CnA5sIiRcAnQKwAQAAaCWkAT2wAUVJHwYPOg8rAJccAN0B/gP5EwCNAqYBAABkJZgBN6wBQ0UdDh9jANcYAK0K+AWBBR0CEzofTwUBow0AC3optgEhWwBfAKEJlA71BH8OEVYTPwS6AXmyA9EB2wFHMxBMRJgBsgGYAcwB"],"单":[1000,"CAQEDQ0LBwsMwRiSBwE55xEAATrpEccCATnnEQABOskPhAXdAXbBA6sBDglKFTcFAe8EAAeCAR+yARtTAFMAAZAGgw7hBQALciO2ARtfAEcAAa4GAWQBAPUDY6UPAAE5ww8AyRCIAw4PUhFDAr4BXbYDqwHLATkvEmhU/AGCAmWCAfsClQ4ACc4BM7sBAFcAAfIK5QMA8QjxBQAAaCWcATuwAUNNHw4fYwCnHAAfOqUXANcQ5gqgAhvYAl+cAXEAZ2pDtgENbyQaQIoBigGmAXxTMg=="],"卖":[1000,"CQ8MDA0PCwQHC+EY4giFAoABwQPTARoLPglDA04p6gFj9gFbcyEfCig2VIYBRIQBFTC/FIMDpAIO+AIpxAFRLFtKS6YBHW8WMjC+AWjiAVprGrkCoAKkAhLwAiPIAU8sWUZNogEfcxYyML4BYuIBVmsa+QqZBcADB8gEWcwCe3SBATpnwgEvjwEWWj6GAoIBqgJ8sgJqiwEqqQOkBQIROg9XADqLAqYChwOWBI0C1gafAecEIw8YiAQ4wAW8AawDmgK8AYwDAYYCsQunAwAAaCWcAT2sAUdJHw4fYwCfHAAjOq0XAIECugUBOb8YAB860RCoBAIRMhtLAwGdBPMDAAHqBJELVwAAZCWUATmkAUNBGw4fXwCbFwAfOtESAA=="],"南":[1000,"CQ0bCwwHCwcKCsEHXwANcieyAR1nAEcAAfQJAWgBAIEEZ+0RAAE3kxIArRA43QF6zQOvAQ4NThU/BQGHBwBNUnGKAkOTAgsGOCZSLxoyGJoBKJ8BDAEeAACEAQW0AQWsAQMtADAAJBYBFAHQB/0B7gMAAGgnoAE7rAFDTR0OH2MA2xsAHzjdFgCPAtsDCg9GFUMCWjeOApEBhwE5RwAkNEiEAUCGARU4fZoFAhM+HU8FAbME2wMAAYYFzwPBBegBF/gBU1hXIlF2L6YBAFMmAkp2mAFHNL0HnQgCB8IBKa8BAE8AAYoGyQMAjQOjAQAAiAEzwAFHSSEOH1sAow4AHzjJCgDhAZ4DAAB4K6wBQUUfCh9bAK8NAB86jQoA"],"占":[1000,"BQcLDQ0EkQ2eDY0FGwITPh1PBQGpB/cDAKECuASBCAChAr4BAABoKaQBQbQBS0UdDh9jAK8NAM8K2wMBZgEAkQRlwQ8AATffDwAB7QUAC3olvgEdawBHAOER9gYrAOkBggHlA7kBEg1SGUMHAcEFAgWKAR2+ARVTAE8AhxDgAd0SAAE32xIA"],"卦":[1000,"CAoKBwcKDAsM9QHaCvEKANEBjgEAAIABN7QBSUkjDh9bAK8OAJcBwQLFDADZAZIBAACIATe4AU9JIwofWwCbEACVBvoF3QQXAhM2GUcFAYkF1wMAAS3ZBBcCEzIXRwMBzQXXAyvbBewDlQsA2QGSAQAAiAE3uAFRTSEOH1sA6w4Aa6MDiAEKvAMkuAQ0iAU+zQIgDRmaAkPaBrcB9wRzFiVLDYkQug75BB8CEzofTwUBow0AC3YnsgEhXwBbAOkDsgnIAimUA3PEAYMBHHNmTbIBD28kLk7GAaQB7gGWAWs6"],"卯":[1000,"CAQKGwwRCg0J5Ru4CwE57wgAATrHAXT5A3MzAAGfDAAHWiGiARtvAFMAAeYMzQcAzQF4yQOtARILThc/AwGjBwBPRm3mAUH3AQsCOhpQIxoeGnYmdwoBHAAAXAGAAQV0AR0ALAAcEgEUAegHxwgiSiOvAR6SARWGAymyAyHXAQcLGKgBJvACasACbmUs9QKHAwITOh1LBQH7AwCVAYYBlwLKAvEB0gS/AdMDPxsY2AJQtAPIAfAB6AFcgAIBigEBzgSLA2IKDUYPNwEBkQEKAKoBANsBACcAAYwC0QKtAW0hAcEG3wJFtQFKIGWCAXFLD9sB6gFQGiwkASIB/gVH3QZsDowDPPQDUoECLBUVlgE7sgTRAeMCcQ=="],"却":[1000,"CRgJDAcKChsKBOkL2AUOE24ZZxCBARBSO/oBhwGeAoMBpgJxgwEnARaBAgAKaXKNAV8T9wGqAgAAeBAdCFQiuAF+qAGaAYgBmAEhOo8FtwSQAQbkAxzkBCrBAhYFF8IBM7IFowG/A1m5B64EqAI72AKXAYgBlwEWf4IBTcYBAW8wBFheuAGeAawBX0SFAbYIAhU+G08FAYcGxwMAAdoGxQefBQAAkAE5vAFRTSMKH18A6w8AHziBDACdAcAEAACIATe8AU9NJQ4fXwDHDgAfOu0KAOUMygHRAXjFA60BEgtSFTsFAdkHAE1Cb+YBQfMBCwI6GlIfGh4YciZvDAEYAABUAXgBbAMdACwAHBQBEAGgCMcHdPUDczMAAbsMAAdWIaIBHXMATwABhA21CQABOf8GAAE6"],"历":[1000,"BRMeBBALqRTCCgYTNhlLBQG/AQKLAT6pAroBnwLuAocC2gTVAcsDSR8W3AJgwAPoAYQCggKAAY4CJJICAYIBAZAC9QiXA/kBfKkDtQESDU4RQwMSoQJK+wKGAdkBay9iK4ICKa8BAAA2GlIrGDIcugEqfwwBGlABxAEHsAEDLQBcAC0UQB5YzgE45AIR+gHRAQABN/cQACM4ywSsBAFgqQRzRwABgwQAhwEqtQKqAbUC7gKdAr8CcycQ2AGmAcQBgAM0kAMBvgEBhgStFqYBAABgJZABOZwBQUEbDh9bAJcXAAE4uRIA"],"厉":[1000,"BhAMBAsfDMUDgAwBFAFckQRvRwABsQQAhwEmrQKKAbECsgKdApMCdSsQqAGmAZAB+gIojgMBvAH5AbQEiRMAiQKmAQAAYCWUATmoAUFFHQIPPg8rAP8XAPUJjQXpCQABOecJAMcH1gO1EACFAqYBAABgJZgBN6QBQ0UbDh9fAIsVAMkP4wIrAPUBdqEDsQEqG38FHt8BascCogHRAXctZimKAiO7AQAAMCJQLxo2GuoBLI8BDgEaZAP8AQnUAQUxADgARAohDDQUXHhIuAE89AGrCagEiQQAMokCsgGzA9IC2QLKBIcCywNbJxzMAmaoA5QC7AHcAnieAw=="],"压":[1000,"BgwHDAsQDPEU+gSsAhXsAl+kAXEEaW5JugENbyQeQooBigG6AX5bLgu4BQIVOhtPBQGHCtcDAAHeCpELhwkAAGAnjAE9oAFFQR8CDzoPKwCXGAAfOtkTACXABwAAWCOEATmMAT89HQ4fWwDHEgAfOsUOAJMTzgUBYKUEc0cAAfcDAIkBJrMCogG5AtYCoQKrAnUnDsABqgGwAYQDLJYDAb4BAfgDpRakAQAAXCOQATmgAUNBGwIPPg8rAM8WAAE69REA"],"原":[1000,"ChALCwwNFg0NBATxA5oMAVyJBG9HAAGBBACJASK9ApIBwwLCArECmwJ7Kw64AbIBpAGWAyigAwHCAQGEBPEWngEAAFwjiAE1mAE/QR0KH2MAgxcAATrFEgCjBH0KE0YZPwFiN+YBa3MjNw4UOCCmAQVQ5QWxCNQCIaADbcwBfxx1alG+AQ93JC5MxgGgAe4BkgFvNuMFPw4NQg9DBHZL2gKXAa4DgwHzAS0jFrQBSLgCvgHoAcgBQVTdCPcCAElOc/YBRYcCCQI0Hk4nGioWkgEkkwEOARoAAHgFpAEBmAEDIQAwACASARABjgTNAwDTBmMACXIhrgEbXwBDAAHuBQFeAQDhA13hCgABOfcKAKEJOt0BdsEDqwEOC1IXPwcBnwQAB34drgEZTwBPAAHCBe0BwQQBN4sNAAE4jQ2oAgE3iw0AATg="],"去":[1000,"BhgKBwsLDpESlgUSE3YVZxCBARB2Q+ICnwGiA50BrgOHAb8BLwMW/QEACmt2hQFXEf8BqAIAAIQBDiUKiAEouAKWAawCtgHwAbYBQUbzCIsFsAEBsAQM0AUQsAYYrQMOBR32AjnqCZcB0wZV4QyIDgYVOh1PBQG3Bv8DAAGMB+kK5wEAAGgnpAE/rAFFTSEOH2MA0xcAHzrJEgCJBJUCAABsJ6QBQbQBR00fDh9fAOsbAB86zRYAywSvAugCNeQDjQGcApsBcI8BGneCAUfKAQN3KiZUpgGsAdYBqAHyAZYBfz4="],"叁":[1000,"CQoLCxgKDQ0LDK0TiAYAAIQBN7wBTUUjDh9bAPcMAB86qQkA4QfLAwAAZCeUAT2kAUdBHw4fXwD/GAAfOq0UAKMB5gMAAFQhiAEzkAE/PRkKH18AixIAHziJDgDbAtIJEg92C2MWhQEGZiXKAleKA1WSA0e3ARcBFM0BAAZbYm1LEd8B+gEAAGwIIQiQARq8Al6sAnb4AXRBLL8InQOgAQH8AwSEBQrcBQ6BAwgBH+YCKY4Jb+sFOZ0Ne5ABS9gDe6wEUYkCEwMVeg+uAWkjUYICMq4DlAHKAsYBc3anApwBDg1CEUcEogGFAY4E/wG6BckBuwM5GxbkAly4BIQCmAOmAm2QAcEOYwAAWCOQATeYAT1BGw4fWwD/GwAfONkXANcFlATAAhGcA1XQAW0wa1JNqgEXcxo6RNoBjAH6AYIBdy4="],"参":[1000,"CRgKDg4ODQ0LDKURsAwOEXYTZxKNAQxqKboCXe4CW/YCTaMBFwMUzQEABltia0sR1wH2AQAAaAohCHwYlAJeiAJ01AFwPSq3B5EDmAEB4AMA5AQEuAUG6QIGAR/SAifSCGPDBTXNFPUGLhdnFuYBTYYFiQH+BWO2BjuPAwAPHvACHvgFbMAFkgHIBKoBxQFaW04mGWMStgE9+gN70gRr9gRPrwITEx6MAiq4BHiUBJIBwAOcAZUBSh9YIhdnEJIBPZYDe+IDcYIEW/sBHRce2AEwuAOAAaADlgHcApoBdUahA26QAU/UA32cBFOFAhUDFXoPrgFpI1H6ATSiA5gBxgLIAW969wGGARIPQg1HAq4BhQGmBP0B1gXLAb8DOxsa8AJc0ASEArQDqAJ9kAHlDVcAAGAjkAE5oAE/RR0OH2MA1xsAIzidFwDTBYgEtAINhANNzAFlMGVGS6IBGWsaNj7aAYQB9gF4cyw="],"又":[1000,"AwQQDuECsguVFQABN+8UAPkSODMAmQKQAd0D3QEWEVIPTwOaAYMC8gPTA+oFjQOeCK8CxwVbIxbkBaIBvAjsA7wF5gSrDNwCjAGhAqQEyQPsBd0ChAf7AeUDTQ8XrgEDigJhS1HWBIwBtgewA4oF8ASTAaYD"],"及":[1000,"BxIIDQ8OBATJF8oLHilihQFulQFqiQErLxkAiwFLnwN6LBKEASQ5CIsBQTAwcJABeKABYJIBGS4zANEBaKEDuwEiE64BD84BBmcGL2ybCAAKzwFCjwOiAfUCqgLTAuYDpQLnAnUnELQCsAH4ApADwAG2A0DSAwPuAb0DqwFUtQKkA8EDgAW7ArwGzwHxA0ELFaoBB4ICYz9TvgNavgX8AfID6gK2AvgDP9YCpQzXApECggG1A8kBEhFOC08DwgGVArYFuQPKCLECpwZJGxrYB54BgAncBNkBogOBAgABN5cHACk4tQOSBAE54xMAIzo="],"双":[1000,"BhAMERIEBJEDxAnwAnu0BIsCkAOTAnmFAVBdApEBaleaARWmATw3TipkugGAApICkgLqAoYC2wFokQ+eAlzfArQDqwSkBZkDxQOLAQsXogEL4gFlH0fWBIQC6gS+Bk+4BI8HEPUBggGxA8EBEhFCDUcFNtcBygG1A+4CnQPSBOkCvwOLASsStAKaAbgDggOkArADrAHKAyngAYUOAIUCiAHFA80BEg9KD0sDNsMBwgH5AroC2QLiA68CtgX7AdsDXSMWtAOGAfAE6AKgA64D8AHeAz38AfcMAAE3owoAIzj9GAABN/8KACM4"],"反":[1000,"BQ0EDhIPhRywCzoXcxiyAhmqBSeqBRXaBAXnAQgHGrwCHIAGXLwGdpEDQs8BnwUBN/8PAAE4kQ4AoQKKAdED0wEWE0oLSwHKAYkCsgW1A6YIuQL7BVEbGIQHrAHcCOgE2QGMA8cQigMBTKkEX0sAAaUDAGke7wFq+QHaAfUB9gLbAZsCWyMQxAGAAegBmAJ0pgIkpgIBjAEBqAOlBvUCcOcByAPJAoAF3wGQBosBvQMnBxemAQ/qAWs3W5YDQp4FvgH6A5QC2gKGA1uMAg=="],"取":[1000,"CQwMEQQEBAgEC4kSlApgtwK4A+MDlAXbAqkDcwsXlgERxgFhH0O6BNwB9gTcBWf2A88Q1QeQAQrcAyjkBDiwBULpAiINGbYCS6YHvwGrBXsiKUMJ9RXwCf0BggG1A8EBEg9CD0sDQsUB8gGDA44D5wLaBLcCqwN1KxSwAoQBvAPQArwC/gLIAZQDMcoBrQEAATnfCgAjOsMCowQBOaMHAAE6pQf8AgE5owcAATq9CdUJAAlWI6IBHXMATwABnA3BAwDXBwAB2wm3Ay0BigrxC54BAABcIYgBOZwBP0EbDh9fAI8RAB866QwA"],"受":[1000,"CgQODwwMDQQODg/lBIAIzRYAATfLFgAftgE5AnR7EMUBggGBAWcbZhveAR4nOh44dFBdFmwenAGQAYEVJysA9QF8sQPLARYNQgc/AU4f0gFH3gE/YxcjDiAmRGg8Zo8TlAP8ARmYAllgYyJXhgE1tgECXywAND5uWmQ3KJEHLPgBIYwCY1hnKlmGATO6AQRbLAQ4MnRSbC8qvQkahQVpDg9GE0MCWi+GAm2iAm+PASs3AERAjAGiAXCiAcsQkwWBEQABN9sQAI0SkgipA9UBSh23ASaWAhOyBSP6BRuGBg3rAgELJNgCEvwFPuQFSoQFUOsBtQczAKECfqkDxwEWD0oNTwOOA8cCnguLA6MIPRMc0ARMyAfyAbgF0AK7CdQBoAGjAaQE4wHMBZMBuAZTsQMPAxmeARPKAXUnWaIDLNIFhAHOBM4BvgOkAocBygE="],"变":[1000,"CQ4OBAcHDAsLDI0JjgWsAZMBvATPAdgFiQG8BkuxAw8DGZoBE74BcSdVqgQ0pge+AbYFxALLAfgBrQsSsQKAAbEDzQEaD04JTwPOA6MC+gvvAtMHPxcaoARO1AfuAfwFtALdAbYBsQIAATmvEQAjOvEIZAAFwgEnqwEATwABsAXBAwDNBvsEAgnCASWrAQBPAAGqBcUDAIcIvgKUAgDEAjmQAVcGWXZBvgEPbyIWMG5mhgFaQyDbAbcEDg9SDz8E0gGFAYoEuQGPAjcrFrgBVIADlAKBAZ4BgRO4AgAAYCWUATegAUFBHQ4fWwCTGgAjONUVAJ8CvQHUAhecA1/IAXkcc2JRvgETdyQqSr4BlgHuAYgBdzA="],"口":[1000,"AwQNDaEZ2gEBN68TAAE44RCQCf0BlAGNBM8BGhFmH1MHAe0JAgmKASHGARtbAEsAAawL4w75CgANdiu+ASFrAFMAAdYLAW4BAKUEba0RAAE51xEA"],"只":[1000,"BQ0EDQ0NsRLaA8ADLbwEkQGwAqMBXJMBUmnGAR+LASRCTuIBogGaAp4BrgKKAY8BNuMKhgLNEAABOcsQAIcCyAYBZgEAjQRlzQ4AATnnDgAB3QYAC3olvgEdZwBLAI0R6AcnAOUBftkDtQEOC1IVOwcBpQYAB44BHboBGVcATwCDDA/RBJkBEg1CD0MEqgFf/gPFAe4EpwHTAjkbFIgCWtwD7AGAA/gB"],"可":[1000,"BQsXDQ0EdfYLqRcAmQKyAQAAaCegATuwAUdNHQ4fZwCnHADhFBzhAwAB4woATWJ/qgJPtwIJAjhCWEcaRhzaASjbARABHAAAiAEDzAEF4AEFtAEDJQA8ADAYARSzEe4HAV4BANUDXfEGAAE5gwcAAf8FAAluIaYBG2MAQwDxCIIHJwDVAXTBA6kBEgtSFTsFAZkFAAd+GbIBF0cASwCXB94BhQkAATeDCQA="],"史":[1000,"BQ8NDQQRrQjuBKgBmwG4BM8B6AV57AY31QMFAReaARW6AXUfV8oDHooGaPYEsgHWA5IClwHEAdMDzAUBZAEA+QNjzRAAATfvEAAB4QQAC3YhtgEbXwBDAJkT5AUnAOEBeskDrwEOC1IVPwUBuwQABX4ftgEZUwBPAJcR1AHpEgABN+cSAMEHqgfxBB0GEzofSwUBkwYCwQHOAb0C1gP5AZ4GrQHXBDEPGswDSPAEugH0AvABpAGgAgGsAQ=="],"吃":[1000,"BwsEDCYNDQS1D5oKmQkAhQKiAQAAYCWUATekAT1BHQ4fXwCDDgCjAY0CpQoAATn/CQCFAoYG+QRxDg9SF0MCvgG3AYoEmQKnAlsrEnRS4AHeAbwBggKhB8kEKwDFAWy5A7cBGgteEUsBsgPRAaYEmwKGAq0BDSsMJcQBGbUBAPUEAIQBAJABBEgQEQo0JliEASlWMQAL/wF4E1AfASMARf4CTY8DAJsFAJ4DAPoCdhN6DkasAZgB3ALCAfgDhALXEvAEAWIBANUDYbUEAAE3xwQAAfsIAAtqJaoBHV8ARwCxBoQKJwDdAXq9A68BDglSFzsHAfsHAAV+H64BF1MASwCTBPoBuQUAATm3BQA="],"合":[1000,"BQ0NBAsdmQa+BAFmAQCNBGXdDQABOfsNAAHnBAALeiHCAR1jAEcAnQ/uBScA5QF+4QO1ARILUhlDBwG7BAAFigEbvgEVTwBTAOsNygHBEAABN78QAGmoB/kIAIkCrAEAAGQllAE7pAFFRR0OH18Azw0AkQiqBY4Bca4D4QGSBM0BzgSnAa8CORcYgAJO/APcAbgD+gG8AvoBQWrBBVUOE1IVXwOIAVuAA48ByAN15ANT5QEhAR1mDZYBRVpXDyuuAkyiBMoBngOCAg=="],"吉":[1000,"Bg0NBAwLB9kFwgQBZgEAiQRl8Q0AATeLDgAB6wQACXolvgEbZwBHAK0Q8AUrAOUBgAHhA7cBEgtSFz8HAb8EAAWOARu+ARVPAE8Auw6+AdUQAAE30xAApwbSCvUWAJECqgEAAGQlmAE7rAFBRR8GDzoPKwDbGwCxAf0CgRQAjQKsAQAAZCWgATuoAUNFHQ4fXwDrGAC5CtgGhQUZAhU+HVsHAeMF4wMA"],"同":[1000,"Bg0NCwQNG4ED/gsBZgEA8QNluRMAATffEwABoQwAD2YnrgEfYwBLAM0GyggBWgEAyQNZ1QYAATfjBgAB2QQAB24hqgEXWwA/AMMBgAiNCgD1AZgBAABcH4gBNZwBPT0bDh9fAKsOAPUCpwXFCAABN8MIAOEG7AMnAM0Bbq0DnwEOCUYVNwcBjQQABXofqgEZSwBLANUGkAojANUBfMUDsQESCU4XPwUBywoAS1ZvlgJBmwINEjYuSjcaPhi+ASi7AQwBGgAAqAED6AEH1AEDKQA8ACwYARg="],"后":[1000,"BQ8PCxUE2QTuC8EEWxITUwUBvwMAgwEyowKuAakC8gKPAr8CbSsW4AGiAdAB8AI8+gIBtAGhE+gF5QPnASYNggEBYxLqARfOBCeOBR2eBRG/AgEDHKgCGvwESOgEVpQEWvsP2QTtEQCVAqgBAABkJZgBOagBQ0kdDh9fAPsWAL0D1wIBXu0DXaEJAN0BfqkDnwESDUYTPwUBrwUACdIBK7MBAE8AAfgF1wkAAdMFAAvGASurAQBPAN0B9AGNDQABN4sNAA=="],"向":[1000,"BgwbDQQNDaENng25BU8KEUIXRwJ6Rc4CqwGvAUWHAQAsPFSaAUycAfULwQInANUBfMkDsQESCVIZOwMB2wgAT1JxigJFmwINCjouUDscNhqyASqnAQwBHAAAmAED1AEHxAEDLQA4ACQWARaDFqIJAWYBAPUDZaETAAE3wxMAAcEKAAtuKa4BHWMASwDZCJgFjQgAATeLCADrAZQEAVoBAL0DWcUGAAE30wYAAfkEAAlqH6YBGVcAPwC1CPYFJwDRAXCxA6MBEgtSFTsHAaEEAAd6HaIBF0sARwA="],"君":[1000,"CQ0EBAkEBA0LC90WggQnAN0Bds0DqwESC1IVOwUBgwQAB4IBGbYBF08ATwCbDLwB+Q4AATn3DgAfmgSBDwABOf8OAN0BOgHtBAANxgE1rwEAUwAB9AUlGN0DWeMHkAj9EgABOdcSAEvpBKETAAE3+xIA7RDcBScA2QF4zQOtARILThdDBwGxBQAFggEZsgEXTwBLAO8T+APtFwDlAaABAABUI4ABN5ABPzkdDh9bAN8bAJUKjgOZBAABIUKvApoD9QOWBoMD/wSDASMW1AOSAdAEkgO0AvQD"],"吝":[1000,"BwsKDgsEDQ3VDLANkAIEwAI3hAFRBld2QboBD28gIka+AZABXy75DJ8C+gHtAY4H0QLOCdMB1wU1DxrcBFDkB+wBuAW6Ap0BugHjCwi0AZUB2ATRAYAGhwHcBku9Aw8DF54BE8YBdSdZugQ0zgfAAdoFxgLXAfoBhRLCAQAAZCWcATmsAUNNHQ4fYwCXGwAfOpkWAFvdCgE3ww4AATjFDPoD4QF82QOzARIJUhc/BwG1BAAFhgEZugEXTwBTAAHQBbMLlwUAC3IhtgEbYwBDAAHiBQFiAQDtA2GZDAABN68MAA=="],"吟":[1000,"CAwSBAwLDQQNsRK+CPgBI4wCX2BpJld+NbYBBlsoBDg2dF5sOyrRBbcD0QFyrQOzARYNYg9DAzJBlgGvAa4BwwGyAb8BS01WC9oBBo8BHnyAAYgCngLkAY4CSWS1AQABOY8MACM6iQrcBw4RShVDAM4BpwL2BJUDpwN7LxLEAWzcAqICiALYAk3AAaEDcXCHAegC6wG8A7EB6QE1BxOCAh1fowG6AoIBkgOWA2+QAo8Q4QoADV4jngEZWwA/AAG4CgFcAQCtA1vNBAABOdsEAOEEsQcBN5cGAAE4kQTsB9EBcqkDpQESC04VOwUBoQgGCXIhngEbSwBHAAHGCQ=="],"否":[1000,"BwwMDQ0EDgu9AYoMrRYAjQKkAQAAZCOcATesAUFJHQYPPg8rAJcbAPUL9wGpAXCxA00KDToTNwMBiwQACW4frgEbYwBTANsHQQFiAQDxA2GVDgABN7MOAAHxBAAHdiOuARtjAEMA4Q/yBS8A4QF+4QO1ARILWhtLBwHHBAAFggEZtgEVSwBLAIsO2gGlEAABN6MQALULxgmIAxn0BHG5AVtYKzRfLkt2KaoBEFsuSkKaApYB6gKOAc8BLqMEzAKlBQD2Ab0B/gXHApoH/wHrA1MTFpgCTKAExgHcA94B8ALkAQ=="],"启":[1000,"CA0NBAsEEgQNqQ1bAAl+J74BHWcARwABtAYBaAEAiQRngQwAATeXDACRCjjlAXzRA7EBDglGEzMFAZEFAAeOARvCARlTAFcAAaoG7QHJBAE35w0AATiRAvYMiAIBuAI7fFMKV3Y7ugEJayAeRrYBkAFXLqEMvQUBN+8SAAE4lwLGAwFMpQRfSwABiwMAax75AV6HAsoBgwLWAu8BhwJhIxCsAYgByAGuAmS6AiC0AgGSAQGKA/kUAAE51xIAATq1EADZAXbJA6sBDgtOFzsFAbMDAAWCAR2yARlPAFMAAdIE"],"和":[1000,"CAwIDQ0ECg0LrQrQBoQCJawCY3hpDltuN6YBAVskDjpmfIoBdkMsPbEHAAVeIaIBGXMATwABxgzJA1rRCckLAA1qJ64BG2MASwABiAsBZAEA4QNj5QYAATn3BgCZBDrhAXzJA7EBEg1SFT8HAcUJAgd+H7IBGVMASwAB6grNAtsIATmLCQABOpsI8AWGAYUCvgSxA6cDpwErGLABdJQCoALEAbwCPZgB2QMAnQawAyINggEBXxLOARmeBC3WBCGfAgULGvgBJpwEbOADdJkBMnXvAwAAVCOEATmQAUM5GwofXwCTDgAfOpkKAA=="],"咎":[1000,"CQsNFgwPBAQNDd0X9gwCEzodUwUByQUAB2obpgERVwBPAAHSBrcHNwYPOg9PAnaDAdoCgQK2A90BhwJLJxCoAVqcAoIC0AGgAjmIAQHrApQBpQGsA9EB1ARxnAYpgQQAPAC8AQDMAQBVAAEZcgt6awNBOgDSAQA7AI4EAJ4GPM4EngGiA6ACiwHiAaEPSMgCB5gDT9QBaSxrVlGyARlvHDZE0gGIAfoBencqvwhIiQKAAbUDwQESD0YLRwGeAccBngTRApoG/wGjBE0bGKADZvwEogKwA+QCacQBqQEAATnTBwBJOrkP+QoBObsOAAE65QzcA90BeMkDrQEOCUoXOwUBlwQABYYBG7oBF08ATwABsAXXC/EEAAl2I7YBG18ARwABvAUBYgEA9QNh+QwAATmTDQA="],"咒":[1000,"CQQSIgQNDAQNDc0JkgadCwABN5sLALMBOAEUAVDBBGNHAAH7AQBFMpkBlgGdAaYClQHqA4EB6wIvFxScAkrcAqgBtAGyAUC2AQFYkQr8AS8A6QGEAbkDrwEmF2cHAcEEABMoD0kA/QEARAB4AB0CIAAwCBEMIBZYbjFILQAN0QFgEzwrASMALYYBP8ICH5sCAMsCAL4BAMIBJEZaAU6bDYwIjQcAATeLBwDXAegDAVoBAL0DWbkFAAE3xwUAAY0EAAdqH6IBGVsAPwCZB4gFJwDJAWypA5sBJhtrCwHBAwAFfheiARVHAEcA8QeeAZ0HAAE3mwcA3wHoAwFcAQDJA1vRBQABN+MFAAHvAwAHaiGqARdfADsAsQfqBCcAzQFyvQOlAQ4LUhc/BQHJAwAFehmqARNHAEsA"],"咸":[1000,"CR4MDBAKDQwED7ERmA3tBCECEzofTwMC3QEspQOYAfcCsAKxAoECZywTNAIhGDAohAGQATk+LQNb0QJoWSRlLxdCIbYBBb4BIq4BNkMgtgKOAfYC+AK+AcADQvoD+QTEAfgBBKgCM4QBSwJPZjumAQ1fHBYsbliCAVBDGrcQnwLpEgCFAqIBAABkIZQBOaQBP0UdAg8+DysA2xcAgwI4ARQBTJUEX0cAAbUDAHUilQKSAZkCsgKHAo8CaycQpAGaAYwB4AIo6AIBqAGVBJIByQUA0QGGAQAAgAEzuAFLSR8OH1sAiwkAFdkBAVQBAJkDU+EDAAE37wMAAaEEAAdiHZYBF1MANwDVBZgFIwC5AWD9Ao0BIhdfCQHXAwAFah2WARdHAD8AjwTGAdEFAAE5zwUA+Q6sBuEETwoRPhNPAWKrAboCzwLeA60CsgXzAdcDTR8WhANotASSAoQDxALwAd4C"],"商":[1000,"CwsLDA0bCwQNDQsMkQ2uDfgBB5QCOWBPHk2CATG2AQFbIg5Afn4/KtkCuQYODVITPwi6AV+uA6EBywE1LxZ8TqAC9AF1gAGVBSGUAhHQAlGgAV8UXVpDogEPYx4iOJoBeroBblsqtwmfCAANbiOuARtfAEcAAeoJAWIBAO0DYZkSAAE3uxIArRA42QF4xQOtAQ4JUhk/BQGHBwBLSm36AUH/AQsGNh5OKxoqGI4BJocBDAEcAABsA5wBBZQBAyUAMAAgFAEUAdIH2QKcBAAAaCWcAT2wAUFFHQ4fYwCHHAAfOJEXAOcEwQkBOfcHAAE64QXuAsEBYokDkQEOCUITKwMBgwMABXYXngETQwBHAAGIBJsE7QMAB2YfogEXUwA7AAGuBAFWAQCxA1WRBgABOaMGALkKigYOD0IXQwFmMZ4Ce48BMWsAMEhcwAEdSK8KBfQBEZgCSWRXIk96M7IBAFskCi5GYl5YLyA="],"喜":[1000,"DAsLCw0NBA0NBAcLC40C4gutFQCJAqIBAABgI5QBOaQBP0UbDh9fAP8ZAJMBxQeJFwCFAqIBAABcI5QBN6ABP0UdDh9jAMcbAJkDyAbpEAD5AZIBAABcIZQBMaABOUUZDh9fAKMVAJEBkwcBYAEA9QNfgQ4AATmbDgAB2wIAC3oftgEbYwA/ANUP3gMjANEBcsEDpQEOCUYVMwUBvQIABYoBG7IBE0sAUwCTDpYBlRAAATeTEACTAfgIAWIBAPEDYdEMAAE35wwAAasCAAt6H7oBGV8APwDZDqoDJwDVAXDBA6MBDglGFTcDAfUBAAWGARm2ARVHAFMA7wx47Q4AATfrDgC5BbgH+QQXAhM+HU8FAfkC4wMA1wP/A+gBD+wBP0hLOkGKASWuAQpTJgg2Sm4rJtkICrkEPwoRRhVHAFolngJdgwEjOwAoOFycAQ=="],"嗑":[1000,"DRYJDAcOBAQLCwoNBA3JFfYHDhNqFWcSiQEKeinyAlmaA02zARUBFL0BABJhemFLCZcB6gEAAFgIHQZ8FpACatwBdjUolwW1AqABAbgEAsgFBv0CBAUfkgIdggdZpwQtxQmIA6gCH+wCZbABcRxnWkeiAQ1nHi5EsgGOAdIBhgFnMjmoBQITPh1PBQHtA7MDAAG+BKsG0QilA1HZCQC1AXK5A5kBJhmPAQsBgwSHAwABmASrCgABlwT7AgAB0gTFCwAB0QS3AgAB0gTjAQAB0QS3AgAB0gSJCbgIAABUIYABN4wBPTkbDh9bALMPAB86yQsArQN7AABUI4QBN5QBQT0bDh9fALcSAB86sQ4AyQOfCAAAZDeIAU0xIQofUwDjFQAfOqUTAK8WhAIAC1YhkgEXVwA/AAGkCgFaAQCVA1nJBAABN9cEANkEoQcBN/8FAAE4lQPaB8kBbpUDnQESC1IXOwUBlwgAB24flgEbRwA/AAG2CQ=="],"噬":[1000,"EAQNDQoKCwwLCwwLCwQLCguxCJ4EATeLBQABOJkDhge5AWL5Ao8BEglCEzMDAeEHAAdqG5IBFUMAOwAB7Aj/AaUJAAlWHYoBF08AOwAB5gkBVAEAgQNT7QMAATn7AwDpFnYAAIQBM7QBSU0hCh9fAN8HAAE49QMAjwh8AAB8L6wBQ0UfDh9XAPsGAAE4tQMA5QvbBAYRRhtDAV7FAcYCuQLrAWUzEHyKAaAB8AIVwgG9AYMC6AEn/AFnXGkiW3IzogECUygEOjZ8ZnA/LpsI3gECE0YZQwFq4wGGA8MCowJjMxS8AYoB9AH4AhnaAbEErgYGFUYVQwNuuQHSArEC5wFjNw50iAGgAfACHboBxQH3CNQBJeQBZUhhKlF2L54BCEcmDDYicE5qMyg9sgbQASnUAWNAYy5NfiuaAQhHKBBQSqYBPzylDJQCChNGF0MBcrsB4gKrAusBYzcQcIYBqAHuAh26AQX1BQHtB7cDAAHuB9UFqAPgAR/wAVlMXy5Pei+mAQZPKBBMYp4BSzadA4UCAACYATfQAU9RJQofXwCjEgAfOokOALUCvQYAAFghkAE1mAE9QRsOH1sA1xUAHzipEQA="],"囚":[1000,"BQ0NBA0QsQZbAA1qJ64BH2MATwABrg0BZgEA+QNl2RMAATn/EwCFEjrlAX7BA7MBEg1OEz8HAfkLAAl+IbIBHVcASwABpA3hAc8LATnLFQABOvEK0gbkAlewA7sB0AG1ARyPAWZZvgELczAiTooBqgG6AagBxgGgAVtE6QGwAwp7KvsBggH5AYoC7wHWA9sB6wJbJxq8AogB3AKuApQBugIgwgIFngHxBBkCE0Id"],"四":[1000,"BSEMBA0NsRTUCwATACMBDQG7BQARIA81AJUBACgAUAEZBBABNAARBBQCNAQZAiEAGQNMD0ApAR8AKWoz9gEZ1wEA4wEAmgEAlgEiLk4BQgG8BosDAAbBASbRAqIBnQLiAusBvwJdLxzIAWrIAfIBVJgCCLoCAbIB6Q+nCgE51xUAATrVAf8BAAtmKa4BHV8ATwAB/AwBZgEA8QNl0RMAATn3EwD1ETrhAXy9A7EBEgtOFT8FAbELAAd6IbIBHVMASwAB2Aw="],"回":[1000,"BgQEDQ0NDekZZAE5/xQAATqdD8YDATfLCAABOMkGxgTJAWylA50BDglOFTcFAfsEAAd2G6IBGUcARwABkgb/BPEFAAlqH5oBGVcAPwABtgYBWgEAsQNZwQYAATnPBgD1CroD4QGAAcEDswESDVIVOwUB0wsAB34jsgEdVwBHAAH8DPMRswwADWYprgEdZwBLAAGKDQFmAQD1A2WNEwABN7MTAA=="],"困":[1000,"Bw0NBAoLDQuxBlkADWonqgEfZwBLAAG0DQFoAQD1A2fZEwABN/8TAIUSOOUBfsEDsQESDU4VPwcB/wsAB34jsgEdVwBLAAGqDeEB1wsBOcsVAAE65Qq8B4YB7wGyBIsDlwOTASsYrAFqiAKEAsQBnAI5jgHRAwDJBbYBAABQI3g5gAE9NR0OH1cA/w8AHzq5DADjAqkBvAI5/AKLAbQBjQEQdWZLsgEHaygaPHaCAZYBggGiAXZLNNUBkAQCEzIZRwMBlQkAC24fpgEZVwBTAAGoCg=="],"围":[1000,"CA0NBAsEGwoKoQZVAA1qK6oBH2MATwABwA0BaAEA+QNn1RMAATf/EwCNEjjlAX7BA7MBEg1SEz8HAYcMAAd6I7YBHVcARwABsg3pAeULATfXFQABOMEM6AoCEz4fTwUBmQkACWYfngEXUwBPAAGwCqUJ5wUBN88OACM40QwAyQFg9QKTASYXawcCayKHAUZNQxVGGbIBDXsBACYKNB8SGhRaFkcIARw0AZwBAS0AQAAZChwOJIIBBYYBFYgDAACAATGsAUdJIQ4fVwD7DQAfOsEKAKUChgMAAHwxtAFJRSEOH1cAzw8AHzqVDAA="],"图":[1000,"CQ0NDAsMDA4EBNUGVwANaiuqAR1nAEsAAb4NAWgBAPUDZ40TAAE5sxMAxRE65QF+wQOzARINThM/BwGJDAAHfiO2AR1TAEsAAbQNiwmjARIbawhKUYYCtQHSAqkBswFBIxh4VMgB2AGQAdwBIVi9AcMGkAIO2AIhsAFBLE06P4YBG1sSOiymAnrPASy3AoUCpAMWtAQhwAJNgAFdGlOSASlrDFoo3gJiwgNkhwIirQHUBpgBdYwEoQGMBV/RAhcBF3oNmgFjI0nmA1DSBZgCuwHsAb0HTvEBcIEDqQESDUIJSwOSAtkBzge7ApcFSxsa5AJI1ATMAcQD/gF9jAHBAQABN9sIAHE47Q3FCQE5uxUAATo="],"圆":[1000,"Cg8MDQQLDQ0NDQSBEsgFAhM2GzsDCmNCqQHSAY0BzgNvmwMpIxysAjLEAnyMAZYBGLQBBWyhBOgEtQFihQOPASYZawsB7wEAB2oZkgETPwA/AAH6AucF0wIABV4blgEVSwAzAAGMAwFSAQCNA1HxBgABN4MHAK0H0QEBN6sIAAE4oQS9BfgCC6gDRagBUQ5Lfi+uAQJLJEI4pgJ44wEu+wMOAAdiG5YBFU8ANwABtAQBVAEAmQNTyQgAATfbCAChBzi5AWL9ApEBDgU6FTMBAfkCAAVyGZIBEUcAPwAB+gOzDMUHAA1qK6oBH2cASwAB1A0BaAEA9QNn1RIAATn7EgCNETrlAX7BA7MBEg1OEz8HAZsMAAl+I7YBHVMASwAByA31AfELATn3FAABOg=="],"圜":[1000,"Eg0NBA0ECg0KBAQLCQ0NBAQNDIkGVwANaiuqAR9jAE8AAcANAWgBAPkDZ+kTAAE5kxQA2RI64QF+xQOzARINUhM/BwGJDAAHfiOyAR1XAEcAAbQN4QHhCwE5pxYAATqpCuID3AIZzANdiAJrYGUeTYYBHWMQPjTaAWyCAm6KAmB3InMCAYkB4wIAAVBX5QFUBqACHOQCJr0BFg0ZRhfyAUuqAlmjASnVAfYCVRkBuQG/AjWNATgcT25ZOwuzAbIBYBo0HgEaAYQBvQucBQAAdCmkATlBGwofVwC3EQAfOLEOAJsChAMBlwKrAgABmAK3AQABlwKrAgABmALtC5sHHhVfDmIR4gIrpwEJFxJEHJQBSogBSiEYnwQO1gFrugWPAY8DKyMgoAI24AOaAZkBWLEDAJ8FRwAHYhmSARVPADMAAc4CAVABAJEDT8UIAAE31wgAhQc4rQFY7QKDAQ4HOhErAwG3AQAFaheSARE7AEMAAbICsQHNAQE38wkAATjpCvIDATfTCwABOKEBSwAHWheGARNHAC8AAfgCAUwBAPECS50KAAE5rwoA+Qg6pQFU1QJ9HhVXBwHnAQAFYhWGARE3ADsAAd4C"],"土":[1000,"AwcLDMUNoA2JBRsGFzodTwUB7QzzAwDLDBaBFwClArgBAABoJ6gBP7QBSU0fDh9jAJscANkBmgi5EwCdArIBAABoJ6ABPbABRUkfBg86DysAwxgA"],"在":[1000,"BgsHDwsMC+EKqgYSG2cLAe8GAgdyHaoBGV8AWwABpAfBAYABvQ7oAQITMhlHBQHDCNsDAAGSCQfYAwYRQhdPAWqbAcoCyQLOA7sC5gSTAocDZScUrAJ+1AO6AuAC2gLwAdoCRZ4BxQ73CwAAZCWYATmoAUNFHQ4fXwDvEgAfOI0OADG8BgAAXCOMATWcAT9BGwIPOg8rAOcPAB86uQsAkQOWBgAAZCekAT2sAUNJHwofYwCXGwAfOpUWAA=="],"地":[1000,"BwshCwcLBR7VEpwNwQQbAhM6HUsFAZ8KAAlqH6IBGVcASwCfBpYK0QQfAhM+HUsFAeUJAClwI50BAJkEAJgBAOwBBEEEYAQxGigccJIBQWYtABGbAmwTWCsBHwArYjfuASOqAw/PAgCnBADyAQCeAiaCAWQBYqsLsgf9BgDFAaoBAABMJXA7eEMpGwofVwCXCgCJA/wEzQQbAhM6HU8HAcMJuwNH2wMEgAESyANIsARimQI4EROyAU2iBNsB/wKFARYpRw+RFswJaRIpNa8Q/QJLMLUQ+AInAOkBcJkDqQESC0oROwMCxwEShwIuowFOXT8ZTiPSAR97AAA0CkofGBoWUh5LDAEaLAGMAQEtAEAAIRAkEiiIARCUAg=="],"场":[1000,"CggSBBwKCQQLBwuBF4QM1QF2zQO9ASIXvgER5gEAbwQzboEDa24z3gKXAZIDpwH2ApMBhwEzIQDPAUnrArQBQBDYARpdAPcBN5QBNowDmgGYA6oB4AKcAW02cQABN/cLACM4xQ3tBOUBdJUDqwEmGXsJFp0CVvMCigHXAW8tXin2ASefAQAAMhpMKxgqFqoBKHMKBRxIAbQBA6QBBSkAWAAxFmQqeJ4DIfoCbx9u8wHaA4kDjgapAscEYx8arAWoAegFkgR92AK1AwC3BB+yAfsB3gX7Aq8EfycapAOOAaQEjgOFAeIBoQMA6QYAATnbDABROscOiwSAAQzkAzbcBEzBAigJE7YBQcIEvQGfA3kaKUcN2QbuCwYTOh9PAwGVCccDRwGyCvUF6wIAAEwlcDt0QzEbDh9bALsLAB84oQgA"],"坎":[1000,"CBEPDA4ECwcM+Ra6CAoTRhlLABaXAUqdAroBgwLyAukB5gTJAdcDUyse8AJq4APiAZwC+gGMAYoCMKYCCaABwQN7HKEBlAGXApQC5wGsA7kBrQJBAxWuARPKAXkfa+oBVq4CggKyAbwCVuACE7QBZ9gEChFGGUcAogGXAvYDqQPXAo8BMw6EAXrgAbYCrAHeAimyAYUKiwP9AXy1A88BJhN3A0IzvgF91gF7Xy0jDBg+NKQBLKIBCTjpAQABOfcLAB06+w6NB5ABCIwEKpAFOtkCHg0T0gE/jgWvAdcDbSInSwmFB/wLAhM6HVMFAaMJxwNHAcAK0QX/AgAATCVwO3RDLRsCDzoPJwCDCwAfOOkHAA=="],"坤":[1000,"CAQECwwHCw0N4Q2oB7kNAAE3tw0AA/ECxQ0AATfDDQDZBNAJ3QQdBhM2H1MFAZ0NAAtuJ6oBHVMAVwCnEZgKoQcAyQGoAQAASCVwO3hBKRsCDzYPJwC7CgCVA8wE3QQbAhM6H08FAZMJywNH8wMSfA7cAzzcBFK5AiwNE7YBRbYExQGfA3sWK0sLjQn6CQFcAQDNA1utCwABOcMLAAGrBwALaiOmARtfAD8A0Q2yCCcA2QF0uQOpARIJThc7BQH7BgAHeiGuARtPAEsA"],"填":[1000,"DA0MDwoMBAQEDAsHCs0TjAESD2IPXwSSATeaA3HqA1uDAiEXGMwBNoADmAG4AqABXUSJBiGAAxvgA1XwAV88XUpJkgEjqgEORypSSt4CtAGbAkz/B9wI4QNb0QYAyQF+5QOlARIPUhFLBwHJBssDAAHiBqMHAAHhBrcDAAGcB4EP9QUAAHw1qAFPPSEOH1cAmxUAHzr5EQCfA7YKCjGLAQkKPS6XAS6RARM1gwMADD4MrgEMugEFUK0G6QgBOeMJAAE65QneAQE55wkAATrtCdoBATnrCQABOv0L8gQAAFwllAE3nAFBQR0GDzoPKwDrEgAfOrUOAI8Yuwh8DMwDNMQERqkCJg0RpgFBpgS3AYcDdxorSwm9BvALBhM6HU8FAY8JvwNHAaoKsQX9AgAAeD2gAVU5JQofWwDPCgAfOs0HAA=="],"境":[1000,"DgsMIA0NBAsLCgsECwcKpRGwDfQBBYQCOVxNJk2KAS+2AQFfJgA8Zno/Jq0C1QkSYXq1AbYCowHCBIkB2wM3JxzwAkSkA5IByAGaATygAQlSqQgCAA0AIwELAa0CAA8gCzUAuQEAMABUABkANAIZFBwWTHQxSi0ADdsBUA8sJwEbACdqM4oCGesBAIsCAKIBAKIBIjJKAUIBlgP3BEcACXIfqgEZXwA/AAG+BAFeAQDdA13xCQABOYsKALUIOsUBaqEDmwEOCUoVNwMBmwMABXYXogEVQwBLAAGmBKUBzwEBOY8LAAE6R7YF9AENiAJBYFMmTX4xsgEAWyQAQnaIAUsqiQ1DGid7CGYvngJ7iwExOwAgMkB8QH4RNP0EqwEAAIwBN8ABTU0lDh9bAIMTAB86lQ8AkQGSBAAAVCOAATWQAT05GQ4fWwDTEQAfOOENAHHRBwE3jwsAATjLDXV0DqwDPpgEVp0CMA0TmgFD5gPFAd8Cfw4pSw3dBYIMBhM6HU8DAZUJvwNHAa4KoQXLAgAAdDugAVU1JQ4fUwCDCgAfOoUHAA=="],"墨":[1000,"DwoNCgoNDQQMCwsLEAsLB/EQkgwBvQMzAVEBAZ8DlwMAAaADUQIzAgG+A50JtQEKDT4NRwY+G74BR8YBR0sdJxAkMlR6UHgVJqkH/QQAAIgBNbwBS00jDh9fAKsbAB860RcAP9ICAACEATOwAUlJIwofWwDDFgAfOv0SAKsOeAAJah2mARlXADsAAeIEAVwBAMUDW/UOAAE3jw8A5Q04xQFoiQOXAQoHOhMvAwGxAwAHeh2iARdHAEsAAcAEdb0DATezEAABOLkQ8wOEAgXAAjuYAVUYV1JBmgETYxgiNJIBbLIBXlcgiw7UBvgBJfABZzBhWkWiAQlXJAYuSmRiWjMk3Qi7BuABEfgBRWBRFkduMZ4BA1MgCkSKAYwBQyzjBwzEASPEAVU8Uy5DbiOWAQhDJARCRowBLzT7AgwsVS6LAXZdUxU2DY4BAnokFyIaMmhMXRI8DpABLHA4DR6ZFfkDAABYI5ABN5wBQUEbDh9bALscAB84iRgAd8ADAABcIYwBN5gBPT0dDh9bAKsWAB86jRIA0wO+AQITNhtHAwHXA9cDAAGmBA=="],"壬":[1000,"BAsLDwT1Ag/hEwChArQBAABsKaABO7QBR0kfDh9jAO8YAJ8CygaNFwCdArQBAABoJaQBPbQBR0kfDh9fAJ8cAN0V0gf5A+UBIg2GAQFjEIoCHZYFO+IFMfYFI+sCCQce0AIe1AVevAVo2ARs2wfHAYUEAAHLC4MEAA=="],"壮":[1000,"BgsLBwwMC/UK/ge9DgD1AaYBAABcI4wBO5gBQz0bCh9fAN8SADHTB5ENAPkBqAEAAFwljAE7mAFBQR0OH18AtxEAqQbSDfUEHQAVPh1PBQHTDOMDAK8QlAuEAjOcAn1kfypligE9ugEIXy4ERjaQAWaIATs2b4cHTBSYAkjkAmK1ATIRD0pBggLfAbsBiQECEyYnIwnJA9QL4QQdAhM6HU8FAaUNAAtuJ64BHVMAWwA="],"壹":[1000,"DQsEDQ0LCgsLCgcEEA/ZATmhFgCRArYBAABkJ5gBP6wBRUUfDh9jAIcbAJkG4AONDwABN4sPAJsBxAIBXgEA6QNdiQ0AATenDQABpQIAB3IftgEZWwA/AOUNoAMnANEBcsUDpwEOB04ZNwUB8QEABYIBF7IBE0cAUwCDCxyAAhOcAlNgXSpXjgE1ugECYyoCTHaaAUc45QgSgQVTFil/Am453gKDAa8BMzMAQExwzgG3D4oK+RQAhQKoAQAAYCOUATukAUFBHw4fXwDDGQD9AbMB7RAAgQKmAQAAYCOQATukAUFBHQ4fXwCvFQDpAt0CkQsA7QGMAQAAjAE10AFLUSMOH1sAmw8AyQWSB/kEFwITPh1PBQGNA+MDALsIrQHdFQABNdsVAFWuATkARG8irQGKAXNjG0IRogEChgEsFygeOHRUYRRMEKABOnhS1RNJKwD1AXidA8MBFg0+CUMBRhfKAT/SATdXFSMMHCQ8Xjhe"],"处":[1000,"BgsPGQ0QBNkXiA0CEzodUwUB6woACWobqgEVVwBbAAH+C6sHMQITPhFTAVaLAfIBsQKuAqUC3gKHAscBZSsOeGzUAZ4CuAHCApQBwAIpjgEfuQRw/wHAAuMCqAPlAawEgQG8BTG5AwBAANQBAOQBAFEAAReCAQ+CAXEHSSoAhgEAggEAKwDOAwDqBUC6BKIBogOYApICsANLsAKJECzgAh+4A3HcAX8seV5RvgETdyQqOpYBeroBdsoBbF8q8wh28QF+qQO7ARIRRg1HA0bVAYoCjwO6A98CtgWhAvsDYycWgASeAYQFwAPgApgEQaIC6QEAATf3BwBNOA=="],"备":[1000,"CQ0NBAQEDQ8PBLUVkAXlAXzVA7MBDg1WFz8FAZcFAgWGARu2ARdTAE8AAbYGowzzBQAJdiW2AR1jAEcAAcIGAR6FASz5AknVDQABOfMNAKEOyQQBOd8PAAE6uQnsBAGNBaMDAAGOBZEJpwIBOZ8PAAE6uQeCCgoPPg9TBKYBfd4D+QG2BNMBrwJDHxLUAVaUA/oBzAKYAmGEAWOrArgBddQEqQHgBW+gBkGJAwsDGZoBE7oBcyNXggMkwgVy5gSsAeoD6AGnAZoB3QtIwQKGAcED1wEWEU4JUwO+AsMBpgedAooJswGfBSMXGrAESvAH5gGcBq4C5QG0AY0BAAE3qw0AUTg="],"复":[1000,"CgwLDg8EDQ0NBAS5DKwMDhFSEz8E6gHRAe4EqwLjAl0nFJgBVrQC6gGIApQCVZIBrRFJAABgJZwBN6gBQUkdDh9fANcTAAE41Q4AxwzhB6wBb5wEkQGoBVf4BSmFAwMBF5YBFaoBdSNZ/gMm2gaQAYYF+AHLAcYBwQpApQJ8qQPJARoPSglPAa4CuwH6BvkB5giDAZcFDw8ewAQy5AeuAewFhgLNAbABwQEAATe7DABxONkJ1AXZAXbBA6kBDglKFzsDAbEDAAWCARuyARNPAE8AAcIE7wmRBAAJdiGyARtfAEMAAdoEAWIBAO0DYdkLAAE38wsAzQPDBAoNPhNHBHZX3gKvAboDlwH7ATUfFrABULAC0gHkAdoBPV6lDDQBOfMMAAE69QzmAQE38wwAATg="],"夏":[1000,"CwkJDg8EDQsNBAQElQ+GBdoBxQGSBqsC/wNhIxrYAnKQBMICjQGmAaEEALkC6gY+I54BXaIBVUsh1wEAGDgslAEJLtsC0wjYAYcBzAWlAfAHR40FAAMZhgEXkgFtD1HiAxjSBViaBIwBkgPKAa8BhgGVCkStAnypA8sBFg9OCU8BsgKxAYIH6wHaCHv/BBETHKgENNQHqgH0BfgB1QGmAa0BAAE55wsAiQE6pwF4AAtyI7IBG18ARwABqgYBZAEA7QNjuQ0AATXTDQC5EKIDAABgH5QBM6wBOUkbDh9jAJ8bAB84xRYA+wLZAdkBdMEDpwESC0YTOwUB3QQACYIBH64BGVMATwAB/AXhAf0EATfHDwABOMkP2AEBN8cPAAE4yQ/WAQE5xw8AATo="],"外":[1000,"BgwQDAQNC/EL2gwKFUYXRwGqAdUC0gTrA6cDnwEvDrQBiAGsAt4C2AGSAynUAaUG7QL9AYYBuQPJASIZfwc+3wH2AaMDvgPvAtoFqQKnBGMjGJQDdrwEwAL0AoID0AGwAy3oAbsHxwKoAhnUAmWIAXESZYIBQ8IBAW8sCj5ihAGSAXZXLpUJ1AIBN5MHAB042Q6DAuwCKbgDe9QBjQEYe2pXygEPfyoqPoYBggGqAXy+AXZbLvkB1gQAEzodUwUBrw0ACXIhrgEZWwBbAAHMDg=="],"多":[1000,"CA0MDwQNDA8E6ROeBt4BZeYEyQHmBacBowMzFxbMAlDMBNgB0APmAYUBZtEFUwoTXhWnCYkCmAIA0AI7oAFbDFtmRaoBE28eFjiKAWquAV5XIIUNuAGNAn7lA80BGg1iDVcBxgLlAaoHuwKOCrcB4wYjEx7IBU7kCN4BzAbCApkC4AGtAgABN6MMAIUBOLkB6ga+AWOiBMMBmgWlAfMCMxsUoAJSgATSAZAD4AFxYr0FTw4RVhXPCKcCiAIExAIzmAFPDFdaQaYBEWsYHjKGAWCiAVZPHIUNuAGJAnzdA8kBGg1iCVMFsgK5AdoGmwLyCL0B2wUtFxrMBFTMB+IB9AWkAokCugG1AQABN+8LAHU4"],"夜":[1000,"CQwNEAwEDAwLC6EMsg2UAgXEAj2EAVsOXXZBwgELbyYONFpqhgFcRx7RAvEGlAHHAagEowK4Br0BrQQvBxemARmyAXMbXf4DUp4FjAKeA/IChwHsAaUJigKBAn6pA78BFg9GC0cFcsMB5gLbAp4EpQKGBt8BjwRJHxqoBHiABu4C1APMA22IAu8DtgEKEU4VQwC6AfkBlgSDA9MCgwEvEIQBbvgBngLQAcYCPaYBxQqTAgE3kwoANThZlwHoAR+EAlVYWyJPci+mAQRPJgYyPmZeYDMi8wPKAg4RThFDAvIB5QGKBdkC7wJvLxSkAV7IAoYCoAKyAmmgAZkC8QMSG2cLAZEHAgduG6oBF1sAVwAB+AeFAVLtE5IFAABkJ5QBPagBR0EfDh9fAOMbAB84iRcA"],"够":[1000,"Dw0JBAQEDB8EDQsEDgwNDcUHiggjAK0BXOkCiQEOB0YTMwUBtQQABWIXigETNwA7ANMEuAUBUJEDTy8AAcMFAAuaASuHAQA7AOUB/AXdBAABN9sEAAHTA90EAAE52wQAPb4HoQkAATfHCQAv2gLZBEsGEUoZQwCOAd0BpgPjAo8CeTcQZGawAYgChAGkAvEHjwEvAO0BfJUDrwEuHYMBCQbfAh7rAza/AmK5AUsrYjeGAjObAQAAOhZKJxgqGKIBKHMMBR5EA6gBBZABAy0AMABADCEQSCRMrAIorgSlCNwDpQYAATeHBwDRBTgbAM0BaqEDpQEmF4cBBZ4BlwG6A4UC2gTPAZ8DRScawAOIAegE+gK/BT7gAQCEAi1oRRJJbjGeAQdbHgo4igF0UyKtA6kE5QYAATfTBwDtBTgjANUBbKUDqQEqGYcBA6oBwwHmA7cCzgXlAfsDSSMe/AJgxAT8AZwDxgKvBhLwAQ2IAkFYUx5Lei+uAQBXJgAqNlhaUDManQGSCdkEKQIPOg9LAWZjqgLDAeoCpwHTATkrEogBRtwBwAGkAdgB5QHvBNUEOwYPPg1PAnpp6gLRAbYDsQH3ATsnFKgBSKwCzAHsAeoB"],"大":[1000,"AwwSD5Ea/gkAAGwlpAE/uAFJSSECDT4PJwD7GwAbOM0WAMcFtAQGFT4dRwMGtwEa3wJqywLuAa0CugORAroF7QH7A2MnHOQDlAHYBMQCwALgAnyAAxSeAwHcAfkD4QQsjwHoAZsCmAOHAuwE4QG1A1cHF7IBD94Bbx9n8gJ07gOsAq4C1gKWAdoCI5oB"],"天":[1000,"BAwMDw+dGrIIAABkJaQBPawBR0kfBg06DycArxsAGzilFgAp9AUAAGQjoAE9rAFFSSEGDT4PJwDLFwAbOskSAK8F0wQwd/AB5wGcA9UB8AS3AbEDRQMVrgERzgFlH2H2Alz2A/wBtgKcAqIBpAInhAFt1gQCxQEe4QJmtwL2AZECugPrAb4FxQH/A08fHuQDdtgEigLAAqwCgAHSAhCAAwXYAQ=="],"太":[1000,"BBIPCwyVEvoMBhU+G0cFBqkBItECasUC8gGxArYDmwKyBfsB9wNrKxzgA5wB2ATUArwC7AKEAf4CFI4DAcwB4QOXBDCVAegBrQKgA5sC+AT1Ab0DXwMXtgEP2gFvI2P+Anr6A8ICrgLmApoB6gIjogHJCcQBAABoKagBPbABR00fDh9nAJsbAB84hRYA8wrbBawCLdgCf4QBhQEeb44BQ9IBAm8yAkpemAGGAY4BSzg="],"夫":[1000,"BAwTCw+tA/oJ2RIAlQKsAQAAZCWcATusAUNJHQYPOg8rAM8XAMkJzgOhBR0CF0YbRwUC3wEOiQNe1QLqAaECvgPzAdIFwwGXBE8fHqgDYrgE4gHYAoICsAGoAjjSAgCIA98LlQXJFgCdAq4BAABkJaQBO6wBRUkdDh9jAMcbAKUPOCxr8AHJAZwDtwHoBJcBqQM3ARm2ARHWAWcXaeoCUO4D3AGyAoACogGMAid8"],"夬":[1000,"BQsECRIPpQHyBZkYAO0BqAEAAFAliAE7iAFBOR0KH18AixwA2QHiBJUTAAE57xIA8RE6JwDtAXzRA68BDglSFT8JAdsD7wMA+wi2B5EFHQIXRh1HAQLnAQqRA1rXAtoBoQKiA+8BrgXBAf8DTR8g5ANyxASOAqwCwgJohAME0AOhBI8FNGP4AcMBoAOxAewEmwGlAzkBGbIBD8oBYxdl7gJU8gPeAb4C+gGuAf4BJ3I="],"失":[1000,"BRMLCw8MzQ2WDY0FHQYVQh1HBQbbAQ6HA2LVAvIBowLGA/UB3gXJAaMETx8evANkzATiAeAChgK4AagCQNQCBIQDkwy5BdEWAJkCrgEAAGglnAE9rAFDSR8OH18AzxsArQWgBK0OAJUCrAEAAGQlmAE7qAFDSR0KH2MAuxMAiQqzAyxp9AHFAZwDsQHoBJMBpQM1ARm+ARHWAW0XaeYCTuYD3AGyAv4BpgGIAid6+wn0BokFUwoTRhdHAJoB6QHmA9MCvwJrKxB4YtAB/gGYAaQC"],"夷":[1000,"CRMNBB0EBBELD5kJlAeTAQA1DAopLoEBMoMBEyshALsBb6cDiAEwEpQBJkEIf0cUJixwKH4gdg0q2RGmAdEBcr0DpQEOCU4VNwUBhQIAB4IBG64BF0sASwABnAOVAQABN4MUACM4gRWxBNkBZI0DmwESC0YRNwMahQFymQF3IUYTygEVgwEABCoWSCMUJhZ+IFcIARwwAYwBBXwBIQAsACwGEQQkDjx0EWTFAQABOecUAAE64RKYAgE5+xEAATrRC+4FAhM6H08DAYsGAsEBxgHHAtIDgQKeBrcB0wQxDxrUA0jsBMQB8AL2AaABqgIBsAEB4gatDFEAAGQloAE7rAFBSR8OH2MAgxsAHzqNFgDnBr0GKGvYAbMBjAORAeAEa7EDJQMXogEPsgFVE1n+Ajb6A6IBrgLQAZoB7gEfgAE="],"好":[1000,"CA8ZCwQOEhAEzRjkC4ECfK0DwQEWC0YHQwF2M7oCecoCeZsBKTcAXDjAAaQBrAGgATUye40DAhNCG0MDAcEHAFFOc/oBQYcCCwY2JlIrGioclgEmkwEOARoAAHwDtAEDnAEFIQAsACQSARABhgiBCKUBAABcI4wBO5gBQT0dDh9fALsQAB84nQwAXcAFATfXDAAjONMKiQfEA0HQBI0B1AKHAYwBdxJbejWqAQVXHFZKjgKcAcYCkgHaAoIBowEyAQA4UogB6AGEAYgCeIQCWN4BFUrRBDcKE04ddwJBHB5FYs8BdvEBjgH9AZIB8QFHZZEFxgXlAXqhA7MBIhl7CTLFAbYB+QLiAtMCzgSXAssDZSMW0AJ0wAOwApgC4gKUAYoDHcoB9QEAATePCwAjOA=="],"如":[1000,"Bw0NBA4SEQT9ExkAC2YnqgEdZwBLAAHGCwFkAQDZA2P9BQABN4sGAM0EOOkBfsUDswESDVIVOwUB2wkCCX4nsgEfVwBPAAGOC90B7wgBOfMHAAE6vxDgAugDPYAFhwH0AocBlAF5Cl9+OboBB1scWkyqApoB5gKWAfoCgAGrATABADhSiAHsAYQBjAJ4hgJU4AEVStkEJwYTTiF7AUEgGkdi0QF69wGKAYECkgHzAUdl8QXcBekBeqEDtwEOD0YLQwUqzwGuAYMD5gLVAvYEkwLrA2EjGPACcOQDqgKYAuQCiAGSAxnYAfUBAAE5zwsAIzo="],"妄":[1000,"CA4QDgsLDAsLjQfAArQFD9QHQ4gFWfACX5ABXRpNigExygEFYxbqAUzWBaABrgeSAa8EOgEAWDbcAaYB4AG2AbQBogEtNIUFaxIRZhefAQ6JARg+LbYBhQHaAZUB3gGTAWM7oQ/kApYBlwHmAusB3gOtAYIFed4GT7cEFQ8coAQywAaGAeAEugGkA/wBgQGoAakEAOEBogEAAGAhlAE3oAE/RR0OH18AvxwAHzr5FwCzEIQGdSMBqwMZAJMBZ+8DfiwYhAEwOQxPSQGwA6kS9wEAAGAhlAE5pAE9RR0GDzYPKwCHEwABOpUOANUEwAQAAFwjkAE5pAE9QR0OH18AgxwAHzjFFwDrC6ICiAIDtAI5fFMOV347ugELayQWRqoBjgFXLg=="],"妇":[1000,"CA4REAQNBAQE6QL8BKwDXawEsQG4Ap0BdIMBGl16M64BAlMeRlTuAbIBpgKsAcICmgGbATwBADBQaOABZP4BWPgBPNgBDUTVBCsGE0odewE9IBpVYokCggGzAo4BqQJLd+UEnAXlAXihA7UBHhd7CS7BAboB+QLaAtMCugSbArcDaSMWvAJ4sAOyAowC5AKQAYgDHcoBjQEAATmLCgAjOvUX0gHhAXqtA6sBDglCEy8DAZ8LAAeCASO2AR1XAE8AAb4MnQG9CgE35wsAIzj5C7IFATevCwAjOOkLjAUBN6sMACM4"],"妨":[1000,"CQwMHgQLDhIRBJkSog2UAhG8AleAAWUOYXpBtgEHZyYGPGJ4igFuSyj1Ap8DDuMBZqcDkgL1AoYEtwKrA3MfFKQCkAHgAsgCtAHsAjSIAwPOAfkH4wLxAXipA7MBGg1KEUMDDtkBNrkCTtEBcoEBUyFeKfoBJ5sBAAA0FlInGCYakgEmZwwBGjwBnAEDkAEDJQBcAC0UXCpwiAMd/AKxAQABOZ8HABk65QeQBAAAWCWAATeQAT85Gw4fXwCfEAAfOq0MALMXpwWYAzeUBHuwAnl0bRZTdjGmAQVTHEpC6gGIAZ4ChAGuAnKLASwBADhQgAHqAYABiAJ0ggJU4AERSs0ENwoTTh17AkUcHkVazwF67wGGAf8BjgHxAUNjiQXEBeEBepkDswEWDz4LQwUqvwGqAfcCygLRAq4EnQKrA2cnFrwCeKQDsAL8AeQChAGCAxnIAd0BAAE3pwoAIzg="],"妹":[1000,"CQwKCwsMDREQBLEW2AZkmQHQAokCpAPNAeUBPQcVhgENwgFpM1WiApYB4gLEA1uyAgMRygGlAq4G2wPLBKMBLxicAnjQA7IC1ALYAmGsAdkDANkBlgYGEzodTwUBmQ0AC24nogEbVwBTAAHADtUG6wEAAFwljAE3oAFBRR0OH1sAzw4AHzqRCgClA/8BAABcJZQBN5wBQ0EbAg8+DycA8xAAHzq5DADfFvkByAMzoAR9iAJ/KGtmSboBD18cRjzeAXqSAnaeAmiDASYBADRSfOYBeIYCbIACUN4BEUrBBDUKE0oddwI9HB5VepEClgG9AqoBswJTffUEwgXdAXSRA68BIhl3By69AaoB8wLKAtUCogSfAqMDayMYsAJ4nAO0AoQC5AKEAYIDHcgBqQEAATnnCQAjOg=="],"妻":[1000,"Cg4PDQsNBAQHCwrtBu4BpAUByAcrgAVD6AJVjAFVGkmSATHKAQljFOYBQsoFiAGWB3afBCoBAFgw7AGUAfQBpAHAAZIBNTD9BHUSEW4XowESmQEYVjOKAqEBogKpAX89gQ6iAnaJAb4CywHCA5MB8gRfygY7pwQNBxq4BTjEB5wB0ASAAoUBxgGdBADhApYBAABcIYwBNZgBO0EbDh9bAKMcACM6gRgAjwPsBdEBbqUDnwEOC04VNwMB1wMAB3YdogEXSwBLAAHuBLkB1QMBN+sSACM4hRPWAwE3vxIAIzilDZ4DAhM6HU8FAdMG1wMAAagH1Qw7AABcIYgBN5wBPUEZDh9bAPcZAB84zRUAhQS7AgAAeDWwAU1BIQ4fWwDXHAAjOLUZAA=="],"始":[1000,"CRUEGAkMDhIRBLEP2AXVA1v5BQDVAXqZA5sBEg1GE0MFAY8FAAfCASunAQBPAAHWBbMGAAG1BQALtgEpowEASwABpAaJC7kEATfjCAABOKkH9AsOE24bZw59ElpJigKpAboCqQHCApEBkwE1ARrhAQAKY35zUw27AYgCAABoEB0OXCjAAZ4BvAG8AZABugElSLsFpQWYAQCgBAKwBQjtAgYBG+4BJboGdYsEOZUIoAS8AjP0AosBqAGPAQR7bk+6AQtvLBJWkgGyAc4BpgFvQPMUzQW4A0fIBJEBzAKJAYQBexJbejOuAQNXHE5MggKeAcICmAHSAoQBnwEyAQA4UIAB6gGAAYgCdIICVOABEUrJBDcGE1IddwJBHBpFWs8Beu8BhgH/AY4B8QFDY4UFxAXhAXqZA7MBFg8+DUMDKsUBtgH5AtoC0wK+BJsCvwNlJxjIAnS8A7ACjALkAowBiAMdygHJAQABN8cKACM4"],"姤":[1000,"Cg0NDw0KBA0REASVGb4F0QFyrQOlARILWhdDBwHBBQAHbh2eARlHAEMAAeIG5wWhBgAJYh+aARdXADsAAeQGAVgBAKkDV60GAAE3vwYAtwKOBg4RUwcB6QMAgQEqoQKiAaMC2gKLAqsCbysW2AGgAcgB5gI89gIBtgEB7ATFECceDXYDVxDGARuWBC3GBB+bAgMLHPgBIJgEXtQDaJ0BMKEBzQMAAIwBN8QBT0kjDh9bAI8OAAE4hQoAhQHRBwE5/wcAATqrEIQEtANDhASRAfABhwEgbWpFtgELWx4+QMoBhAH6AYABigJyfyoBACxSYOYBXIICVIACONwBCUq9BDEGE0oddwE5IhZZYpECdrsCigGzAkd/nQTQBdkBcoUDqwEeGXsFJrsBogH1ArYC1wKGBKkCiwNxJxagAn6EA7wC7AHqAoQBhAMZwgGtAQIBOa8JACM6"],"子":[1000,"BAsaDgSdAZ4GzRYAoQK0AQAAaCekAT20AUdJHwofYwDjGwClDJQD/QQdAhM+G0cDAbMHAFNed6YCSbcCDQ48OlRDHEYczgEqywEQARoAAIABA8QBA9ABBagBAyUAPAAoFAEWzQjiCisAmQKEAdEDyQEqFXsFrgE3rgN7zgNz2wEnNwCQATjAAqABkAKgAacROsEUAAE5mxQA"],"字":[1000,"CA4QBAsOGAsE/RjQCv0BfrEDzwESC0YHPwFqM84CeY8BJyMOHCw4cCxuDSb/E3ZkdwS/AXqBAV8fQhWqAQCWASwbLCI+eFxpGEQSjAFGYF4HMNkVdQE3xxUAATjpB9ACqAIByAJBgAFjHl+SAUPSAQV3KgJQlgGcAW8wnQfnBIECfrUDvQEWDUYHPwPOAUGKBIMB/wEnOwBoKNwBeLwBejUu0wGXAg4rewcB/QQAUVpzlgJFpwINCjouUDscOhy2ASa3ARABGgAAqAEF5AEF0AEFKQAwACgSARQBwAXxDFEAAFwjkAE5oAFDQRsOH1sA2xsAIzqhFwD7AvQDATnHDgAjOg=="],"存":[1000,"BwwYDwQPCwudC/oGCgs2EzcDAaMHAAtmL6YBJ2sAVwABjgipAW7lDtMBDit3BwHbBABRUnOKAkWTAgsKOCpUMxoyGqIBKKMBDAEcAACQAQPIAQe0AQMhADQAIBIBEAGgBe0EmAKFAnytA8sBFg1GB0MBaimuAlnGAlGLAR0jDlAuqAF4mAF6KS6tAQABOcMLACM63QOcBAoRPhNPAGaPAbICswKqA6kCrgSHAuMCYSMSjAJ6sAOwAsQCygLkAcoCQZQBsQ7VBwAAYCOQATmgAT1BHQ4fXwCbEQAfON0MAIUCzAcAAGglpAE9sAFFRR0OH2MA3xoAIzjlFQA="],"孙":[1000,"Bw0ZDA8LGQSJGI4JqAKJAdQCjwKYAfEBArsBem/KAQV7PABqQuQBcugBhgHgAUNiGfADAhVCG0cDAdELAFFSdY4CR5sCCwo4KlQ3HDYeqgEopwEOARwAAJQBBdABBbgBAykAMAAsEgEUAZQMCccEDhNGF0cAbo8ClgOrA78CkwE3Enh8tAG4AnjYAhGyAa8E6AKJAnytA8EBFgtCBz8Dbi2aAn2uAneLASszAEg6mAGkAYgBngEtMqsJwwaEARD0A070BGjJAjgNE7oBTd4E4QGzA4sBEitLD8EH4gUCE0IbQwMB8wcAUU5z+gFDiwILBjgiVCsaLhyWASiTAQwBGgAAgAEDrAEDoAEDHQA0ACAQARABtgiJBtQCATfnCQAjOA=="],"孚":[1000,"CAQOGAsMDA8NzRa+BwE3pxEAIzipEACNAnyxA8EBKhV7AY4BIfYCTYoDS7cBGTcAeCqAAnLkAXJFJpcDlQIKKXcJAY0EAE9Sc4YCRZcCCwo4LlA3HDYcrgEoqwEOARgAAJwBA9wBB8ABAyUAMAAkEgEUAc4E8QwrAABcJZABO5gBQUEdDh9fAO8bACM6yRcA/wyCB4wCG6wCYWxtJl2KATu+AQJnKgA8Rnhmcjcq4wYVkAIVuAJVhAFnCl9yQbIBCWMmDjxmeo4Bbk8oqRdsIg2OAQJjFpoCD8YFE4oGDZYGAe8CCAMe3AISgAY29AVEkAVI6QEi6QGVAw4NPg9DAm41pgJ50gJzrwEtIxZwRtQBtgGwAbIBLUQ="],"学":[1000,"CgQLGQQODwwMDA/FBtYHzQ4AATenDgDDBZcDhRcAkQKwAQAAZCWYAT+oAUNFHw4dXwDrGwCZDIoC9QQbCid3CwGbBABRXneiAkezAg0OOjJUQxw+HsYBKMMBEAEaAAB4A8ABBcgBBaABAyEANAAoEgEU3wjwCJkWAAE3lxYAT9YBPQJ8gwEQ0QGCAYsBZx9qH94BGCc0JjZoUF0YcCSsAaoB0RQ1KwCNAoYByQPXARYNQglDAVIf7gFH/gFBbxcfDigoTGpIaosTxgOUAhm8Al+AAW0OYXpBugEFZygOPl5+hgF2Syy1ByaIAiOgAmtgcSpfjgE5vgEGXy4APjp8XnYzLqUJCOEEbw4PRhNDBI4BSaYDswHXAUNbAExCnAGiAYwBqgHnAYcFLwCRAoABuQPRARYNRglDAXoh4gJP7gJLkwEXGw5UKMgBcLgBcg=="],"宅":[1000,"Bw4QBAsiCw79GNAK/QF+sQPPARILRgc/AWozzgJ5jwEnIw4cLDhwLG4NJv8TdmR3BL8BeoEBXx9CFaoBAJYBLBssIj54XGkYRBKMAUZgXgcw2RV1ATfHFQABOOkH0AKoAgHIAkGAAWMeX5IBQ9IBBXcqAlCWAZwBbzC9A8UFABEAJwEPAeMFAB9QF4EBAIkEAIwBANwBBD0CNAI8DBkQKCBskgFJaCUAEaMCdBNIKwEnACdWN+YBI54DD8MCAJsEAO4BAJICIm5gAVoB7AbxDKEBAABoG6ABL7QBM0kXBiVbA88a3QErNoEWuAFJ7gIaD34DWxSeAifyBUO2Bi2PAwcLHpQCHMgETLQEXOADYKkBLA=="],"守":[1000,"Bw4QBAsMDBn9GNAK/QF8sQPNARILRgc/AWozzgJ5jwEnIwwcLDhwLG4NKP8TdmR3BL8BeoEBXx9CFaoBAJYBLBssIj54XGkYRBKMAUZgXgcw2RV1ATnHFQABOukH0AKoAgHIAkGAAWMeX5IBQ9IBBXcqAlCWAZwBbzCNDYkFAABgJZQBOaQBQUUfAg9CDysA9xkAHzqtFQCPEX3EAieAA3ekAYcBCnmCAU3OAQd7LBZQhgGiAa4BlAFfOrUQ2gMGFT4bQwMBkwgAU1p3ngJHpwINCjo2VjscOhzGASq3ARABHAAArAED8AEH1AEFKQA4ACwSARQB1gg="],"安":[1000,"CA8QBAwOEQ4L9RjQCoECfrUDzwEWC0YHPwFKI9YBUeYBS2cZJwwkLkhwPHIRKOsThAFgeQzBAXaBAWMhQheuAQCSASwfLCI8eFxlGkgUkAFGWGADMskVgQEBN8cVAAE43QfSAqgCAcwCQ4QBYx5jigFD2gEFdyoANkZsemBPIMcF+wmcBSG0B13wBGnoAm+IAWUaT4YBMcYBA2Mc2gFYrgW6AY4HrgGvBEgBAExAuAG6AcAB0AG0AcwBiAGwASU49QRNChNaG4sBBmEcPkHCAdEB7gHrAfYB5QFzW60O4ANuuQGiAqUCrgPfAeYEoQHaBmnDBB8THKgEQLAGqgG0BO4B6ALCAl3WAZEEAOECuAEAAGAlkAE7pAFDQR0OH18A5xsAHzihFwA="],"完":[1000,"CA4QBAshDQoL/RjQCv0BfLEDzQESC0YHPwFqM84CeY8BJyMMHCw4cCxuDSj/E3ZkdwS/AXqBAV8fQhWqAQCWASwbLCI+eFxpGEQSjAFGYF4HMNkVdQE5xxUAATrpB9ACqAIByAJBgAFjHl+SAUPSAQV3KgJQlgGcAW8w+QfjBwAPACUBDQHpAwATNBFVAN0CAFwAmAECKQIoAigMFQ4gHFyKAUFcKQANiwJgEzwtAR8AL4YBPeoCHcsCAI8DAM4BANIBIk5WAVAB5ASfAwAWd0rXAbIBvwHWAp8BqgSBAaMDMR8a+AJWvAPAAdgB1AFI5gENeqkL6AMAAJgBN8wBT1UjCh9fAL8QAB84pQwA9QatAQAAXCOQATWYAT1FGw4fXwCbGgAfOu0VAA=="],"官":[1000,"Cg4QBAsNDQ0EBAT9GOIK+QF8tQPNARYLQgc/A14tqgJngwEjIwwUKCBmGGYFJP8TdmB1CLsBdn1fHUITrgECkgEuHy4ePHxcbRhEEogBQlhSBy7ZFXUBOccVAAE66QfEAqgCAcgCQYABYx5fkgFD0gEHdywCTpYBngFvMLEJ2wnZAXS9A6kBDglKFTcFAcUDAAmCAR+uARdTAE8AAeQEpwKeBdUBcLkDpQEOCUYTNwUB9QIAA4YBG7IBE0cATwABhATHCbsJAA1uJbIBHWcASwABjgoBZgEA9QNlhQsAATmfCwD5DPsHATfvDgABOPEOmAMBOe8OAAE6/QyyAgE3+wwAATg="],"定":[1000,"CQ4QBAsNGQsEC/0Y0Ar5AX61A88BFgtCBT8DYi2+AmuHASEfDhgmJGYkZgkk/xN2XHcIuwF+f2MdPhWyAQKSAS4bLiI8gAFeaRhEEpABQGBYBy7ZFXUBN8cVAAE46QfQAqgCAcgCQYABYx5fkgFD0gEFdyoCUJYBnAFvMIsBxwcGFUYZRwE+mQGKArsC1gORAvsCYyMUiAJ8uAK+ApgBzgIZmAGdAf0BcIcBwAKnAbgDVcwEH4EDAFQAkAIAqAIAmAICYQABF3oNdnUDSUIA0gEA7gEA1gEAQwCKAwDeBDa6A4wBsgL6AWfEAeEP8gEAAFgjiAE1mAE/QRsOH18AowoAATjpBQD/A7ADAYEI1wM6AcgHzQmWAQAAWCGQATOcATtBGw4fXwDTFAAfOKkQAA=="],"宜":[1000,"CA4QBAsPCwQEhRnQCvkBfrUDzwEWC0IFPwNeLa4CaYMBIyMOFCYgZhxmBSSHFHZcdwi7AX5/Yx0+FbIBApIBLhsuIjyAAV5pGEQSkAFAYFgHLtkVdQE3xxUAATjpB9ACqAIByAJBgAFjHl+SAUPSAQV3KgJQlgGcAW8whwWNBOkDX7kIAMkBhAHtA60BFg1OEUsFAZsI1wMAAbQIgwkAAbMIwwMAAewIoROVBwAAXCWMAT+YAUNBHw4fXwCLHAAfOuEXAO8C+gIBN+8MAAE48QzoAgE57wwAATo="],"实":[1000,"CQ4QBAsMDA0TC/0Y0Ar5AXy1A80BFgtCBz8BXjW+An2LAScfDBguJHIocAUo/xN2XHcIuwF+f2MdPhWyAQKSAS4bLiI8gAFeaRhEEpABQGBYBy7ZFXUBOccVAAE66QfQAqgCAcgCQYABYx5fkgFD0gEFdyoCUJYBnAFvMJcHiQaoAgXgAkWgAV8AYW5FvgEPcyIaOIIBcqoBZk8mzQLKApACBcQCQYwBWQRZbj2uAQ1rHhY0emaaAWBLIqkIxwa8AxnYBF3wAnOsAXcMZ2ZFrgERZx5SPt4CrgHmA7YBrwJMtQTwBgIVQhtDBQapAR6pAnaFApIC3wHuA7kBkgaVAb8EOxse2ANMgAWuAYwDxgHQAeQBUIQCDKwCAagB9QqrBAAAZCecAUGoAUlFHw4fYwDfGgAfOPkVAA=="],"审":[1000,"CQ0NCwQECw0QBPkVqAjdAXbBA6kBEgtOFz8FAbEFAAV+Ia4BGVMASwAB0ga/DbUGAAluI64BG18APwABgAcBYgEA3QNhuQ4AATfTDgDtCaQCAhM+G08FAccKAAlyIa4BG1sAVwAB5gvhCbcHATmrEAABOq0Q3AIBN68QAAE47QXWB4QCB5wCQVxVKlOSATXGAQJnKgJCZoYBPyzpDJMC9QF6qQPHASYVcwNiM7ICf4cBKSMMGCwsdihwBSiHFW5YcQK1AXp7Wx0+E5oBAYIBJhskHjRkUmEYSBKIAUpYXgM2wRZtATm7FgABOg=="],"宫":[1000,"Cg0NDQ0EBAsODwSVFvQD3QF4zQOtAQ4LVhc/BQH7AwAHggEdrgEZTwBPAAGcBccChgXZAXTBA6kBCgtWFTsJAe8CAAWCARuqARlPAE8AAY4EswvhCQAJciGuARtfAEMAAaQFAWIBAO0DYakPAAE3yw8AnQLYAQAHciG2ARtbAD8AAawEAVwBAOEDW90KAAE58woApQ2nCAE5/xAAATr5DvAFATn3DAABOrkDogeYAgK8Ajt0WSJZjgE90gEFcyoARoIBjAFjKtEMnQLxAXytA8kBFgs+Cz8BWi2aAm17JSMOECgYaBRoBSSrFHJYcQi1AWp5Wx06FZoBA4YBJhsmHjZkVGEWZB6sAYIBC0yVFm8BN/cVAAE4"],"害":[1000,"CwsODwQLCgoKDQ0EzQyeDYwCCLACL3xRElV6P7oBC28gDkSeAYYBZybVDIEC7QF4pQPDARYNRgc7AVYpigJfdx0fDgwkFFwUXgEghxRyVG8GsQF6dVsbPhOWAQF+Jh8mGjRoTl0WbBq8AX4DTPUVbwE39xUAATjBDXECDzIZQwMB7wUAB3IdqgEVWwBTAAH2BuUMnQQAAJABNcgBS1EjDh9fAKMbAB84pRcAjwKCAwAAiAExvAFLTR8OH18A+xIAHzqhDwDZAYADAACMATXEAUlNIQ4fWwC3EwAfOMkPAGXfBdUBdMkDqQESC1IXPwcBsQMABX4XrgEVSwBPAAHIBKMMiQQAC3YfrgEZXwA/AAHQBAFeAQDlA12hDQABObsNAKUNyQIBOfsOAAE6"],"家":[1000,"CwsOEAQNDAoKHQsMzQyeDYwCCLACL3xRElV6P7oBC28gDkSeAYYBZybVDIEC7QF4pQPDARYNQgc/AVYpigJjdx0fDgwkFGAUXgEghxRyVHMCswF2e1sdPhOWAQN+JBskIjZoUFkWTBSEAUhYZAM09RVvATf3FQABOKkXuwQSDUIHPwquASXOA0/+A0X3ARkjGMQBOKADjgH0ApABeTqTBZsCcJ8BtAPlAbQEmQGpAi0DFZoCG1+rAZICVKYD2gGiAqoCU8gBf9UC6gFjlgW1Af4FjQGTAycXHugCQLQF0AG8BPwBsQGGAR0qxgFJqgSTAfIEe7sCKRMakAJAoAS8AdgD2gGRAWZ/SIwCVdwC5QG0AfkBKO8BVr8BVzVKL6oCJ9MBAAJkWzAmFK4BJnsOARhUAdABB7wBAzEALAA4BhEONCYwkgEOwAFW0gGqAcoBiwFWpQWiAcoBa9IEswHCBY0B+wIxFxqMAj7oA6IBpAOyAZEBVNEEAJUFmgEAAFghjAE3mAE9QRsCDzoPKwCfEwAfOvkOAA=="],"容":[1000,"CgsOEAQdDA0NDQTNDJ4NjAIIsAIvfFESVXo/ugELbyAORJ4BhgFnJtUMgQLtAXilA8MBFg1CBz8DXi2iAmt/IycOFCYoZiBmCSSHFHJYdQK3AXZ5Wx0+FZoBA3okHyQiNGhQWRhMFIgBTFRkAzb1FW8BN/cVAAE47QvZA4YBX64DuQGaBKkBzgSHAa8CLRMYiAJAgAS4AbwD1AG8AtABQVytBVMKEVITXwWIAUeMA3XQA13kA0HdARMBH1oLkgFHVlcLKbYCOqoEsgGqA+IBGbAD5AIF1ANN/AFrUHM+V7IBI3cWTkaSApQBvgKCAZMBLt8DLwoNPhFDBHpF/gKVAcYDffMBKx8WsAFE0AK0AYQCvAFRTpkBhQsAB3IhrgEbXwBDAAGGBQFgAQDlA1/dCwABN/cLAIUJONEBcK0DoQEOCT4TNwUB5QMABYIBHaoBFU8ATwAB9gSdArUDATfbDQABOA=="],"寅":[1000,"DAsOEAQMDQQKDQ0EBM0Mog2MAgawAi98TxJXej+6AQtvIg5EngGGAWcm1QyBAu0BeKUDxQEWC0IJOwFWLY4Cb3chHwwMKBRoFGYBJIcUcFhzArcBdntbHT4TmgEDeiQfJCI0aFBZFkwUiAFMVGYDNvUVbwE39xUAATi5DOEJ1AMH0AQ7vAJTZFc6S54BKcoBBlcofkTaA54B9wI80wFTGg92C18MsgEx8gNZvgRBqwIRExqAAi7sA4QBmAOWAX1CiQaaBwHfBscDAAHgBtEHjAEAAJABNcQBS1EhDh9fAKsRAB84tQ0A6QGDAtkBdsUDqwESC1IVPwcBpQQABXohsgEZSwBPAAHIBcMMpQUAC3IhrgEZXwBDAAHuBQFiAQDlA2HRDQABOesNAJ0O+wMBOesPAAE67Q+eAgE56w8AATo="],"寇":[1000,"DQsOEAQMCgsKBwQjDA3NDKINjAIGsAIvfE8SV3o/ugELbyIORJ4BhgFnJtUMgQLtAXilA8UBFgtCCTsBVi2OAm13Ix8ODCgUZhRmASSrFHBYcwazAXZ5Xx0+E5YBAX4iGyYiNGhQXRZEFIwBSFhiAzaZFm8BN/cVAAE46RH9BO0BcIkDpQEiGXcDugHfAY4GwQLrBFEbGuQDbtAE5AJ13AHhAfwCAACIAS+4AUVNIw4fWwDHBwABOtkDALsKcwAAVCGEATOUAT05GQ4fWwCjDQAfOKUJAFXiAwAAkAE3wAFNSSMOH1sAwwkAHzrdBQDdDLIBAhEuGUMDAecDnwMAAbAEsQaNBAE3ywgAIzjzAg0AEwAjAQ0B0wQAEygZeAl1AOUFANABAMwCBFECQAI4DhkQKCBkggFBZjEADY8CcA9MJQEhACNeL4YCH+YDDY8DAM8FAP4BAKYCHnJWAVIByAX/AQAGmwEykwKeAfEB0gLJAacCUS8ewAFczAHOAVjqAQyAAgGMAeELhwH8Ain0A3WYAoMBYHcuVZoBHW8aQjreAYYBkgKCAZoCdnss"],"寒":[1000,"DQsOEAQNDAcHCg0KCgrNDKgNjAIIrAItfE8OVXo9vgENayIOQp4BggFnJvUM9wHtAXihA8UBFgtCCTsBVieOAmNzHycOECQUYBReBSLTFHBUbQKtAXZ1Wxk+EZIBAIIBJhcmHjRwUl0URBKAAUBUWAcsrRZtATePFgABOO0DhQqQBASoBSv4Ak+IAVkqTZ4BL9YBAmcoYjDGAmTKA1q3Ah7FA/gCzAIFkAMxxAFHIEdOPZIBH54BDkMmOjbyAXbXASyVCsoGAg8qGTsBAZMFwwMAAdgF5wMTAg8qFTsFAZcFuwMAAd4F6QPBBZYBhwHyA90B5gSrAcMCNxsY6AFGpAO4AcACzgFVZuUKAIQBWcgDjQGYBF/9ARkDF3YPogFhI0vuATyqA6ABxgLQAWd86QT4AgAAeCusAT9JHw4fWwDrFAAfOsURAL0B4gIAAIQBLbQBRUkdCh9bAOcVAB86oRIAiQTZAgAAkAEzyAFHVSEKH18AqxsAHzipFwA="],"对":[1000,"BgwZCxARBPEOvgeoAi3AAn94gQEecYIBQbIBAFMwFjxKlAGGAZgBZz6hDMoFAhVCG0cFAdMLAFFWdZICR58CDQY8NlQ3GjoetgEoswEOARoAAKQBA+ABBcgBAykAOAAsEgEWAZYMsQW9AgAAUCeAATuEAUUxHQofWwCrDwAfOtULAMMWBcwCd5AE/wGIA4MCfYMBVFsAjwFqV6IBE64BPjtQLmC6AfIBggKIAr4C+gG7AWjVB4IC8QF+rQO9ARIRRgtLA0LDAfYBjQOGA/UCxgTJApcDgQErFpwCjAG0A+ICwAKMA8gBngM1yAGFAgABN5MLACM4"],"寻":[1000,"BwQNGAwEBAvZGN4JATnHEgAjOvUQwALZAXK5A6UBEgk+EzcFAesEAAeGARuyARdPAFMAAYAGjQGLBgopewcB9QQAU1ZzjgJFmwILCjgqUjMcMhyiASanARABGAAAlAEBzAEFsAEFIQA0ACAQARIBugXPDKcCwAILhANTsAFvDG1uT8oBEXcmIkKaAYgBwgF4ZyyxErADATeXFAAjOMUU9AQBOfcTACM6uRb9BQAAYCWYATukAUNFHQ4fYwCTHAAfOMUXAA=="],"导":[1000,"ByMEDQQLDBjFBYoNAQSFBGEzAAGnBAATKBmAAQeFAQDlBgDgAQD8AgRZAkwESBAhDiwcbHRNYCkAEfMBgAEPYCcBHwArajGqAhuuBAnDAwCvBgCiAgDSAhyOAVgBWAHKBP0QAAE54w4AIzrlDQDVAXbNA6sBEgtOFzsFAckCAAWKAReyARVHAE8AAd4DvQHLAgE52w8AATqxE4sEAABcI4wBN5wBQUUbEh9fANcbACM6sRcAixFFpAIV2AJbnAFtBGVuRboBC28kGkCCAYIBqgF4Vy7lEIoCDit3BQHdBABPXmuiAj+rAgsKMi5IPxg6FMIBJr8BDgEaAACwAQX4AQfYAQUlADQAKBIBFgGsBQ=="],"射":[1000,"CwkECwwZCxsGBAQEyQysBMYB1QHyBccCgwRtHxrgAnz4A94CjQG4Af0DAKEBCgE3rwwAIziZC5wIDi+LAQcuGYYBRYIBRTcbrwEAEDgorgEJQr0J0QWAAjuYAokBXIcBKm+OAT26AQZfMAxOMpwBYpQBNz6NC64FAhNCG0sFAdcLAFFOc4ICQ48CDQo6JlIvHDIangEomwEOARoAAIgBBbwBAagBBSUAMAAoEgEUAZwMpQXRAgAASCN0O3xBMR0OH1sA1w4AHzqtCwCrD/ABxQFyrQOlARILVhU/BQHlCQBHQmnmAT/rAQsGMiJMKxYmGo4BJIsBCgEeAAB0A5wBBZQBAyEAMAAkFAEWAaoK+wdazQNZMwAB5waXAwAB6AbBCYkEATmHCAABOokIiAIBOYcIAAE6iQiCAgE3hwgAATg="],"将":[1000,"CgsMDA0OBAwMGQy9C4ANAhM6HU8FAacNAAtuJ64BHVcAVwAB0A6DBrsJcBjAAljsAnCtAT4ZD15XqgLxAc8BjQEAESYpIwnLAZ4J/AE3nAKDAWSBARprfj+yAQRbLgBIQpoBbpABRzqxFIACBg86D08AhgFh7gLLAaYDswHjAT0jEowBSowC1AHgAeYBQWqNCPEB6QF0uQO1ARINWgtLA94BowHiBIsCtgbJAZ8EPR8a7ASGAYAH/AKRAvwBuQEAATejCQBZOKsDqQHsAQOMAjdoTRJJcjOmAQdbIgIoQlZuSjsWC9EFjAIVvAJXiAFlBl1uP6oBC2MkEjpqfJoBbk8ohQ32AgITPhlDAwGBBgBPUm2CAkOTAgsKNCpONxoyGK4BKKsBDAEaAACYAQHUAQe8AQUlADQAKBIBFAHGBq0FeQAATCd0O3xDMRsCDzoPJwCTEgAfON0OAA=="],"小":[1000,"Aw0OGt0UlgmcA1/4A90B9AHXASSzAX5x3gEPiwE4GmKWAc4BygHMAe4BugF7Ur8NJpUFfw4PPhNLAHJ93gKXAtoD/wG3Al8fEpwBXvwB5AHEAfQBjAHsAbUHvASFBR8GEz4dSwUBswsAVV55qgJLrwINDj42VD8eRh7KASzHARABGgAAgAEDuAEDzAEFpAEDJQA4ACwUARY="],"少":[1000,"BA8ODQv5Gp4FFhFOCU8EmgLhAYIFqQLaBbMBwgZh4wMXDx6gAzb0BZABkAXaAaQExALRAeYBkwrQAwoNPhNPAnJ72gKXAtIDhQKnAmMjEpQBXoAC6AHMAfQBmAHqAS1kwQ0bhAM95AOdAfABowEwjwFmX8oBE38sKkqmAZ4B0gGcAd4BjAFvOtMBrAICEzodUwUBmQgAEYIBN8YBLVsAOwAB5gk="],"尚":[1000,"CAwHCxsNDQ0E5QTmDLgCH+wCa6ABewJxckvGAQtzKBZKggGWAbYBigFfNJEJTukEGQITOh1PBQGVBNcDAN0IuATlBIsBDg9SET8EtgFbpgOnAcMBNysQXFTcAYIC+QKPAycA1QF60QOxARIJUhc/BQGvBwBLTm+GAkOLAgsKOCJOMxwyGJYBJpsBDAEeAACAAQW4AQWoAQMlADQAJBYBFNcV+AcBZgEA9QNlpRMAATnHEwABkwkADXIjrgEdYwBHAOUG6gcBWAEAtQNXiQYAATeXBgABowQACWYfpgEXVwA7AK0IngUnAM0BcK0DoQEOC1IXPwUB1QMABXYdogEZSwBDAMcGzAH1BwABOfMHAA=="],"就":[1000,"DCILCwwNEQwWCwsNBJkZ1AgAEQApAQ0BhQcAFRgRLQBxACQAOAIVAhQAIAoRDhQSNFo0dCE8KQARqQJQEzArAR0AKWo58gEfzwEA1wEAlgEAngEkLlQBRAGQCMsPzASAAgeoAkF8VwpXdjmuAQtnIhpIrgGYAVsy+QG3CQ4PRhdDAoYBgwHuAskB1wFBLxJ0XsgBjgI5kgGhCBHkASvwAWlQZyZXfi+eAQZTKAQ6MnZScC8uqwWSAQAHZh+mARdTADsAAYYEAVYBALUDVa0HAAE5vwcAqRHOBAYXQhtHBQbtAQqtA1r/Au4BzwK6A50C7wJ1Kx78AYgBqAKyApgB2gIwhAMAsAMB8AGZBVnwAR2EAldcXyJRei+qAQJXJgAyPmxeYi8m5wzlCwBJRm/iAUXrAQkCMhZOIxgaGHokewoBGgAAXAOAAQN4AxkAKAAgFAEQAaAFuQMAtRD8AwAAWCGMATeQAT09GwofXwCLDQAfOv0IAPMKlAMAAFgljAE5lAE/QRsOH18A1w8AHzi9CwB73QHJAWyxA58BDgtSFzsFAd0CAAV6F6YBE0cARwAB7gORAukCATmnCQABOg=="],"尾":[1000,"CAQEDRANCgsh2QaWDIUTAAE3gxMAAZkChRMAATeDEwCdEYoDIwDVAXbJA6kBDgtOFz8FAb0CAAWGARmyARNLAE8AnxPQAwEUAU6lBGFHAAGfBACNAS69AqoBvwLuAqcCwwJ3JxDcAa4ByAGKAzieAwHGAeUQlgHVA8sBRiGzAR7yASH2BD22BSnTAgkLHOQBGuQDTtADWogDXJ8MpQTJD4gBxQGkAQAAmAEv0AE/VR8GIVcFuxOpAYsB+QHNEZIB2QGuAQAAnAEx3AFJXR0CDzYVJwHnFbUBkQfoBckDAAARACkBDQGJBgAdQBN1AKkDAHQAvAEAMQIsAjwKFQwkGFx4NUwtAA3fAWwRSCsBHwAvkgE5lgMX+wIAzwMA1gEA7gEiXlgBUg=="],"居":[1000,"CRENBAQLDQ0EB70EsAwBXKUEb0cAAeUDAHEWhQJajwK+AYkCwgL1AfsBZSsO0AG8AbwBpgM4tAMBygEB5gPJEgDZAXrRA60BEgtOFz8FAYMDAgWCARmyARVPAE8AAZgE8QHtAgE57xIAATrZEu4CATffEgABOKEUrwQAAFwlkAE7nAFFQR0OH2MA7xUAHzq9EQDvAccC2QF2xQOrARILThc/BwHxAwAHfh2uARlPAE8AAZQFqwrXBAAHbiOuARlbAEMAAZ4FAVwBAN0DW5UMAAE5rwwAmQyfAwE5iw4AATqNCp4IAhMyGUsFAbcEzwMAAYYF"],"属":[1000,"DQQEDRELDQQNBA0LDhupBqgMtRMAATezEwAJ4QHFEwABN8MTAJUS0gInAM0BbrkDoQEOCU4XNwMBjwIABX4bqgEXRwBPAI8UpAMBFAFMlQRfRwAB7QMAcxaBAl6NAsIBhwLKAvEB/wFlJxDcAbgBzAGgAzyuAwHMAdUQ8wXcARvUAVcgU1Y7kgEJTyICJjZUUkwvHNMMbgFaAQDBA1nxDgABOY8PAAHbAwAHah+iARdTADsAqQjyCa0DAAGLB6sDAP0GugUjAMUBZpkDlQEOCT4TLwUB5wEABX4ZogETRwBLAPMLfrkNAAE3tw0A9wGqAgFaAQDFA1nFCwABN9sLAAGVAgAJbh2mARdXADsApQKHAoABALgDAqAECJ0CBgUdrgEfmgRR+wI1IiNHBakJxAmFA60BGg1yAVMO6gEP9gQRogUAswIGCyLcAQrYAybQAzCUAzLBA/8FJwC9AW65A6MBDglSGT8DAa0CAD0+V9IBNd8BBwIoEj4fEhYSZiBjCAEaAABEA2QBYAEZACwAHBIBDg=="],"履":[1000,"ERANBAQMCwwMCg0MBAwNDAQE/QOyDAFMqQRfRwABhQQAjQEqvwKeAccC1gKxAqsCfScOwAG0AbABmAMopgMBxgEBhgStFADNAXTJA6cBDgtSFz8HAfEBAAWCAReqARFHAE8AAYIDhQKPAgE5hxQAATrhE5ACATf3EwABOLUIyQUOD0oTPwKOAW2iA+UB9wFLLxJkQsQBsgGsAcQBOVrJA7IBDg1OET8EdkHaAoEBxwErLxZwQNwBzAFBYM0JQQYPRhc/AWpp3gLXAdMBQzcSTDyMAaIBbLIBIVSJBZsGDg82C0sCkgFlvgPDAf8BOycQaDS8AZIBmAGgAS1MsQm0BQAAhAEzwAFJTSUKH18A3wwASTqVCACTB9kFlAFt/AN/jAU95QIJARd2EZIBZRtJ1gIoogR8jgPGAX+WAa0GNukBau0CoQEaFYMBA4YCxQGuB+sB/wQtFx6QBEyIBowCsQG8AaUBAAE5hwgAaTq7BJICCg06ETMDAdUFAAliI5YBHVsARwABiga9AX6JCNUBAAdmG5YBF08ANwAByAMBUgEAnQNRqQcAATe7BwCpBTi1AV71AokBGhVPBQGzAgAFchmeARVDAEcAAbID+QHFAgE57wgAATrxCKYBATnvCAABOg=="],"屯":[1000,"BggLCyELBJ0JzAgCFTobTwUBQcsDAAF2ASLdAklxIQG7BB0Ad0/XA2wgFGwyMQpTTwHCBO0VsgMAAGgnmAE/qAFJRR8OH18A4xsAIzr9FgDnBeYCAhM+H0sFAZkLACtkI4UBAMEDAHgAwAECNQQsAkgMGQ4sHHCaAT1kLQANoQJ0FVgtAR8AN64BP7YDGZcDANcDAOoBAJoCJnpqAWABsAyNDtsEAhM6G08FAZEFAAl2H7YBF18ATwABpgbBAeMEATn3EQABOg=="],"山":[1000,"BQsICwcE6QWcCXkjAekIGQCbAW3/A4IBKBiIATQ5ClNJAe4IhQUWBhU+G0sFAT/vAwABdgEixRodBhM6HU8FAeUJAAl6I7oBG18AWwABiAvfBYoDBhM2HVMFAfUL8wMAAc4M4Qy3DAE32xUAATg="],"己":[1000,"BQ0cBAYEwRX+CysA5QGAAeEDtwESDVYZQwcBpQUAB4oBG7oBFU8ATwDTEfkC6QMAAXcALZgBIakBAIkMALABALQBFDkkIBxcYlyAASlALQAFxQKcARd0JQEjADeWAVGSAyn/AgCfDACiAgDuAjaqAYwBAYABE64KoRQAATn7EwAPnwQBZJ0EYzMAAZMF5wMA6QGUBZ0RAAE5mxEA"],"已":[1000,"BQcNHAQEqQTUCeUEGwYTMhlHBQH3Bt8DAN0R6AkrAOUBgAHhA7cBEg1aGUMHAY8FAAeGAR+6ARtPAE8A2xH9AuEDAAFZAD3UAS/tAQD9CQDMAQDcARg5JigcYG5gggElPi0ABdECnAEXeCUBIQApVkHiATGWAxm/AgCHCgDaAwDSA5QBAcIBzwGOCrkUAAE5kxQAqQOlBPEQAAE37xAA"],"巳":[1000,"BQ0dBAYEkRbgCysA5QGAAeEDtwEWC1obQwUBnwUAB4YBGbYBF08ATwCPEuEC4QMAAV8AO8QBK+kBAOEKAMwBANQBFD0qKBhcaGCCASk6KQAJxQKcARl8IwEhAClWQ+IBL5IDGbsCAPMKALICAJoDPsoBkgEBggHtAZgFhRIAATeDEgDrAZwFAWSZBGM3AAHFCd8DAO0BxgmFEgABN4MSAA=="],"巽":[1000,"DgcHDQwKCyEEDQQgBA0EyRbOBgITMhlDAwHvA9cDAAG8BKcEGQIRNhlDBQHvA8sDAAG8BKEG5wUSEW4PXwSmATv6A2nGBFWfAhkTFvABNtQDkgGMA6ABdUSxBiHUAxHUBEvEAl1oXzJNlgEtwgEIVyZ+TPIDvAGLA0jxB9gEAACQATfAAU9RIQ4fWwDjFwAfOO0TAMkDlQEAAFwlkAE7nAFBQR8OH18A4xsAIzq1FwC/CKYKAQTVA1szAAHJAwARMA9dAOECAGQApAECKQEkBDAIEQocDlBULTotAA2fAVwPPCMBHQAphgEz2gIXvwIAkwMAvgEAxgEgRkwBRAHyA7kJhQIBN78HAAE4qQWGAr0BZpkDlwEOB0ITLwMB/wEABXoXogETQwBLAAGEA+EBAAE3ywcAIzinDlgBAtUDWTMAAc8DABMsD1kAxQIAXACcAQIlAkAAIRIcEExUKTYpABGdAVgPPCMBHQAnggExygIXswIA/wIAtgEAugEeRkoBRAH6A5EJiQIBN4MHAAE4mQWKAr0BZI0DkwEOCT4RLwUB7QEABXoXngETQwBHAAHyAuEBAAE3uwcAIzg="],"师":[1000,"BwsPGgcLCQS1BogLAhM6GUcFAfsHAAdiHZIBE0sASwABhAnBCdwBAhM6HUsFAZEGAtEBrgH1ArIDsQKHA2sjEvgBgAGMArICaOACAcIBAeYG1RGfBMEBbqkDnQEOC0oTNwUBywUARzplxgE70wEJAjIGTBcWFhZKIlMIARwAAFQBYAMVACgAGBABEAGMBucC7QkACb4BM6cBAE8AAZwNuQMAyQSkAQAAXCOIATuYAT89HQ4fXwDHEQAfOq0NAJMMkwLdA1szAAHhBwAJtgE1owEASwABogjxDQABN+MLAAE4"],"带":[1000,"CgsEDw0LGw0LCwq1EoANAhU+G08FAY8EAAdqF6YBEVcASwABlAWFDb8FATn/FQABOoUUAPkBfrEDzwEWC0IHOwE+GaoBP7IBOUsXHwwEJBBgEGIFIp8UlgFgZSi3AW6DAZMBH3IZtgEoSlRIYIUBIlwUnAFwAVjhDY8CAhM2GUcFAZsHAAdyH6oBF1cAUwABqgi5B/EB3QF+6QO1ARINXhtLBwG/AgBDSl/uATv3AQkCMBpIHxYiFHYiewwBGAAAXAGAAQN0AyEAKAAcFgEOAZIDjwy9BAAJciGyAR1fAD8AAYgFAWABAOUDX7ENAAE3yw0AhRCyCAITOh1TBQH9AwAFbheqARFbAE8AAYIFnwkXAhNCG0sHAY8EAAduF6oBE1cASwABlgXZFJkBAACMATu8AVFFJQofWwC/HAAjOuUYAA=="],"帮":[1000,"Cg0bCwoLCgQJJQ+tBYoEAWIBAO0DYakQAAE3yxAAAekDAAlyH7IBG1sAQwDxEOgEKwDdAYAB6QO3ARILXh1HBwGVAgBBSl3yATn3AQsGMBZEJxYiEnIkfwoBGgAAYAOAAQN8AR0AMAAUEgEQwwi6BNEEGQIRMhtLAwGFBgAFch2qARVTAFcAiwz+DO0KAOEBmAEAAIgBOcABT00lDh9fAM8OAFeTA5ULAOkBoAEAAFghgAE3kAFBPRsOH18Ajw8AkQGkArUJANUBjgEAAIQBN7gBTUkhDh9bAP8MAKkRhAPtBgABOesGANsBOgFa3QNZMwAB+wYAC7YBM6cBAEcAjQe8By8A3QFk8QK7ASYTiwEAOiOiAVeqAVdbH7wCN4gCpQEDUQRl6gFvrwIDACIWVBcQLh57DAEaOACUAQAlACAAKAQVBBwIHBwBGABGkgF2mwE8JDBYggFQggH7EZoBzQQbAhM2G0cFAb8DAokBugHjAeYDswHDAzkbFJwCSKwCtAF41AEBeA=="],"常":[1000,"DAQNDQ0EDg4HDAwbCIEJiAbFDAABN8MMAM8B6AIBXgEA3QNdkQoAATmnCgAB1wIAB3YhrgEZXwA7AP0M1gMnANEBbrUDoQEOCUYVNwUBowIABYIBGa4BFUcATwC/D38BYAEA7QNfxQ8AATnnDwAB5wMAB3IhsgEbXwA/AAGGC7EWAAE5rxYAB7QBOQJkdwK9AYIBf2MXZh3mAR4jOh44cFJhFGwctAGIAbEUKSsAgQJ+uQPPARYNQgk7AWolxgJbhwEbIwwUJDBcIFy7C6AD3QQXAhEyG0sFAcsC1wMAnwf+AoQCD6QCUXhfFll+O7IBBWMoBjZKbnZiRyTtDhCBBWcOD0YVQwJ6Nf4CiwG3ATU3ADA2aIoBVIwBhQLNCCcAzQF0zQOpAQ4LUhc/BQGHAgBHRmnuAT/3AQkCNBpMIxgeGHokdwwBGAAAWAGAAQOAAQEdACgAIBIBEI8JxATJAwAB2QYABVYlqgEfcwBPAA=="],"干":[1000,"AwsLCIEB3Ab9FgClArgBAABoKaQBPbQBR00hDh9nAI8cAMkBsAXBEwCdArQBAABoJ6ABPbABR0kdDh9fAMsYAL0KOPkDAAHBDAAHYiG2ARt7AF8A"],"平":[1000,"BQwLCwgMpQXSCqQCRcQCoQGAAZ8BIn+KAUnOAQJvNgBYVroBfrIBR0z/A8kFmRcAmQKsAQAAaCWgATuwAUNJHw4fYwCXHACRAbgHvRQAnQKoAQAAaCWgATmsAUNNHQ4fXwDHGQCBCyzlAwAB2wwABVohsgEbewBXAIkJigzxBHEKD1IVPwKyAYsBrgP5AeMBVysQREyYAcoBkAHkAQ=="],"年":[1000,"BgsHCwYMDIEBhAOVFwCZArABAABkJ6ABPawBQ00dDh9jAJMcAL0OmgiBBAAB0wsCCdYBN8MBAF8AowfUCK0OAIUCogEAAGAjmAE5oAE/RR0OH18AmxMAjwI6AWipBGczAAHDBPMDAJ0C3gqVBXsOE04TRwKWAvsB2gXpApsDcScSsAFk7AKWAsQCxAJtrQH9DgCVAqwBAABgJaABOawBQ00fBg86DysAzxQA"],"并":[1000,"BgsMBw8MDJEBzgWxFwCNAqgBAABgI5gBO6QBQUUdDh9fAIscAIUBygSpFQCFAqQBAABgI5wBOaQBQUEdBg86DycA/xkAmRAw9QMAAccKAgnSATW/AQBbAO8JiAv1AwAB+wMAZzbRAaIByQHGArUBmgSbAZcDOxcUzAJakAPMAdQB4AFM9AEBgAGzAcQHsAIZ5AJjnAFzBm12S8IBC3MqEkR+jgGqAYABWzDdDCCVBVkKEUYXRwKCAU2SA8UBywFNZwBARoABqgFwrgE="],"幸":[1000,"CA0HBwsMDAsLsRjgBwoRQhdHAEot2gFv8gFrdy03ACw8UJQBSJgBFTxf6AQCEzYZQwUBnwTvAwAB7ATxA6EOAgfOASu/AQBbAAHYBvEDAPkFmgcAAGQlmAE5rAFBRR0OH2MA8xUAHzqVEQCdBL0HAABkJZgBOagBQUkfBg86DysApxoAHzq9FQBVlgQAAGAjnAE5pAFBRRsGDzoPKwCDFwAfOKkSAK0E3AQAAGQlnAE5rAFBSR8OH2MAnxwAHzqxFwCHED+IAiGYAmNcZzJblgEzxgEIXzAAVGaoAUNA"],"庆":[1000,"BgwPCwwQC/0SugZwzwG0A6MCzAS3Ac0CMQcbogEjygF3E03CA4gBrgTqA3/iAs0CvAMGF0obPwMa5QGyAaEDkgPhAsoFlQKzBFsbFMwDfrAExAKkAvgCYJYDB9IB1QmNAgAAZCWcATmsAUNFHQ4fXwDrEwAfOIEPALcJ2AaUAgHMAj+MAVsGW3JDvgENbyASNnJojgFiRyLTCaMCAUyRBF9HAAGJBAB9KpcCmgGXAtIC/wGjAmcnEMQBlgGsAdYCMOoCAa4BAYwEhReiAQAAXCGEATmYAUE9Gw4fWwDXFwABOKETAA=="],"序":[1000,"CQwQCwwWDg8EBMENpg2kAgnUAkuUAWMGYXpFxgELbyYaOHJ0kgFqSybjCbcCAUydBF9HAAHzAwB5JpMCkgGXAsICgQKXAmknDqwBmAGYAdoCKOYCAawBAfQDtReoAQAAXCWMATmYAUNBGw4fWwD7FwABOLETAKcM4wKkAgT4AjHYAVM8WTJLjgEfaxI6OOIBbIYCYHMelQf/BgBJVnWGAkWTAgkCNiZQMxgyFp4BKqcBCgEaAACMAQPAAQWsAQMlADAAKBIBEAHOBN0DAL0FAPEBdp0DwwEqE3MBTinmAWH6AVtvHycMMDBsgAFcggEZLrsD3gOFAnyxA80BGgtGB0MBggEp+gJZigNPowEbHw5oLPABdtwBekEuiQTdAwE3qxIAIzjxD94DATmTDgAjOg=="],"应":[1000,"BwsMDA4MEAyNGsABAABgJ5gBQagBSUUfDh9fAKcXAB86wRIA4wmOCZgCacgC2wGEAcsBCp8Bfl26AQdvOAR2YoACogH4AVtoxwSLAYgCa7QC3wF0yQEWnwGCAV2+AQFvOBR0RoACigH2AVto4RNCDh+DAQBGbc4BkQKGAqECrgKbAp8BeS8SWH6gAcICjAHOAmyyAh10wwmIBJACCcACRZQBWwJZakGyAQ1rIBY0dm6WAWJLJJcJrwIBTJEEX0cAAf0DAH0qlQKeAZMCzgL9AacCZysQxAGUAbQB1AIw5gIBrgEBgATNFrIBAABgJZQBPaABR0UdAg8+DysAnxcAATixEgA="],"底":[1000,"CgsQCwwKCg4aDQvJDa4NlAICvAI3kAFVClluQcIBDW8gIkjCAZIBYzCvCYMCAU6hBGFHAAGFBACBASqdApoBnwLKAosCmwJtKxC4AZwBpAHkAij2AgG0AQGGBPUWqAEAAFwljAE5mAFBQR0OH1sA+xcAATixEwC/CMUJ9AEdlAJZYF8iVX4xrgEEVyYANj5sYmQ7JtcBmgcKDUYLNwMBcQYAugEA+wEAAXYBeGPTCGQU5AJOxANo6QE4GRVSKZICjQHiAqsBzwFXyQG6CW0hAcEHlwNPwQFUKEUeaV5DMw2jAvQBhAEmRCoBIAH+Bu0LLAaVAUCtAqABkwKUAtcBzQFDLA00BBkWKB5kcCk2MQM/iwJUPSxVNx9KJ84BAdoBLlMcigJk1gKQAsYBwAJW3gIBtgHpCRNOG68BIuoBD+YEGZYFDbcCAgse2AES0AM4zANAjANCjQEehQHZAwAAWCOIATmYAT89HQ4fWwDzEAABOLkMAA=="],"庚":[1000,"CQwQCwoSDQ0EBMUNpg2cAgXIAkWMAV0KYXY/wgELbyQWNmpsigFkQyLLCZ8CAUydBF9HAAH9AwB9JpcCkgGbAsIChwKXAmsnEKwBmgGYAeACKO4CAa4BAf4DlRemAQAAXCOMATuYAUFBGw4fWwD7FwABOLETAOECrwMAAHg1qAFLQSEOH1cAzxUAHzq5EgCbBtwDAhdCG0MDAsMBDssCVpUC1gHhAZIDtQGOBY0B4wM1Hx7IA1KoBMoBmAL8AWS2AgSAAwHqAakDqQZshQHIA7cB+ARh9QIHAxeCAROyAXkbWfICMPIDpAG6AogCV8IBnQTiBNUBdMEDqQESC1IVPwUB0QQAB3oZrgEVSwBLAAHoBbEBywQBObsOACM6iQ/MBAE54w4AIzo="],"度":[1000,"CgsQCwQODgoECwvJDa4NlAICvAI3kAFVClluQcIBDW8gIkjCAZIBYzC3CYMCAU6hBGFHAAGFBACBAS6dApYBnwLKAosCmwJtKxC0AZwBqAHkAij2AgG0AQGGBPUWqAEAAFglkAE5mAFBQR0OH18A9xcAATixEwC3Ad0GATmHDgAjOq0MAJUCepkDwQEWDUYJTwP2ApsCxgqzAqsHKRMcmAQ68AbAAYQFlAKtAbQBiwoAkAGHAewDsQH8BGvkBTWNAwcBF5IBFbYBcx9V/gMqsgagAc4EnAKrAeQBnQ/MBQAAgAE7tAFXQSUOH1sAuxQAHzqBEQD/ArkCATnXCAABOq0L/AMCETobRwMBjwQAB24XqgETUwBPAAGQBfMDGQIRNhtHAwG1BAAHcheiARNXAEsAAbYF"],"康":[1000,"DAsQCwsODQsZDQoEBMkNrg2UAgK8AjeQAVUKWW5BwgENbyAiSMIBkgFjMMcJgwIBTqEEYUcAAYUEAIEBKp0ClgGfAsoCiwKfAm0nELQBnAGkAeQCKPYCAbQBAYYEjReoAQAAXCWMATmYAUFBHQ4fWwD7FwABOLETALMQqwb0AQuEAkFkTx5Lei+uAQBXJAo+ggGCAUMq8QpGVIkBuAK9AZADebwDRd0BEwMTehOmAXEfTaICQsYDvAG+AqICX94BpQrHAQ4LPglDCFYZmgJBqgI/dxcfFEwswAF+rAF6OSqrE9EDhAESqANM+ANk9QE6FROiAU3aA8sBywJ5CilHD+ULkAsCFUIbRwMBtQkATUZv9gE9/wEJAjIiTicWJhp+IocBDAEcAABsA5QBA4gBAxkAMAAgDgEQAYIK8QbFAckBaJUDmQEKBzYPKwMByQMACXojqgEdTwBTAAHkBIUFcQAAeDWkAUk9IQ4fVwCzFQAfOqUSAKcC9wEBOYsOACM6rQ7yAwE5+w0AIzo="],"延":[1000,"DAgLCwsOBxIIGQ8EBIkS/ggCFT4bSwUBQ6MDAAF2ASLBAlFlHQHVBSEAhwFttwOCASQUeDIxCk9HAdgFpQw4AABQI3w7gAFBMR0KH1sAxwYAATjdAgC5Ap8DAABYJ4gBOZABQzkfDh9bAOsNAB864QkAxQS4CCILfgNbEu4BHf4EMboFH9MCAAsc6AEW7ANG1ANQjANUjQEo6wKrCgAAvgEArwEATwABzgjBAyrLDFsmMYYBkwGaAaUBkgGZATs1HQCLAUf/AnwoEowBIjkEjwE9PDScAaIBoAGuAYQBoAEpNDMAyQFkiQOzAR4RngENygECXwgvZt8E8QWcAdEBwAP/AfgEhQHYBi2xBABQAPQBAJACAIACAl0AAReCAQ+OAWsDRToAugEAxgEAugEAPwDGBADiBkT2BLIBrgPQAo8BjAKFBrAB2QFwiQOlASIZcwUqlwGyAZ8CqgKBAt4D0wHfAk0fGNgCepADygLEAYYDIdABsQEAATfXBQA1OKkEzgQBOZ8HACM6"],"建":[1000,"DQ0LCwwKBAQSCBgPBATlFsQLyQFurQOhAQ4LVhU3BQHxAwAHdhmiARNHAEcAAYQFzwHAAQYVOh1PBQGPCwAJahuiARdXAFcAAaQMnQjTBgAAVB+EATeIATk9Gw4fXwC/DwAfOtULAN0CaQAAYCOQATmgAT1BHQYPOg8rAKcSAB867Q0AkQSsBwAAeDugAVE5IQ4fWwCDFAAfOIURAJcChQIBN58MACM40QyIBAE50wwAIzrTATsqL4YBkwGeAacBkgGZATc1GQCLAUeHA34oEowBIDkIkwE9QDScAZ4BoAGwAYgBoAElNC8AyQFmkQO1ASIRogEPygEEYwYvaK8E8QWYAdEBvAP9AfAEgwHUBi2tBABQAOwBAJACAIACAmEAAReGAQ2KAW0HRUoAigIAhgIATwDCBADiBkLuBLQBqgPMAosBjALBBbAB2QFykQOpAR4ZcwUqlQGiAZ8CpgKBAtID1wHXAk0bGMgCevwCzgK0AYgDHc4B0QEAATnnBQA5Op0EzgQBN4sHACM4"],"廿":[1000,"BAsLCwT1B5QN7QQdBhU6HVMFAZkNAA1uJa4BHVsAVwDtC8QO9QQfAhM6HVMFAfkMAAt2J64BH1sAWwDHEqIKiRgA8QGuAQAAWCWEAT2UAUM5Hw4dWwCTHAC9B8cHuQ0AATe3DQA="],"开":[1000,"BAgPCwulFl8AB14hsgEbgwEAVwABgg3xAwCrCf0EAHk27wGmAeMBwgLLAZ4ErwGTA0EfEtACZpgD5gHQAf4BTJYCAZgBAYIF9QMAkQ7lAwAAWCmMAT+UAUc9HQ4fXwCfHAAfOI0YADnCBgAAWCOIATWYAT89GQ4fWwDDGQAjOK0VAA=="],"引":[1000,"BxQLBB8NBATdB8oIjwEANQwKKx5/IocBJoEBEy0hAJ8BYZ8DeiwSgAEmPQpzSRQwLI4BKKIBIJQBCTa1GMQDAhM6H1MFAZENAAt2Ka4BHVsAWwABvg7nCOUHATfLCQAVOIkIAPkBdqkDsQEWC04TPwEeuwF2nQKmAbkBcylmI4oCJcsBAAQwJlI7GjochgIslwEOARp0A5gCCewBBTEAOABECCEMQBhspAFcgAIZngFj4AbVAXK1A6UBDglOFTcFAcEDAAd+Ga4BE0sASwAB0gSZAbkDATnfCAABOv0IugMBN4sMACM4"],"弗":[1000,"CBMRCwQEHA0E4QjiB48BADUKDjM+owFCowEfOSEAowFjqwOAASwUjAEmOQh7SRguOIQBOJQBKIoBDTLNCroEAhM6HUsFAdcFAq8BhgG/Ar4CkQKyBNsBqwNJHxa0Al6QA+IB5AGIAlyqAgGgAQGsBq0LHwITOh1TBQGnDQALbieqAR1XAFcAAdAO0QmvCAE55xUAHTrBE/ICATmzEgAdOskS8QLdAWqVA6MBEgtKETsDBpMBOrsBZm1THU4ZxgEbiwEAAC4STCMYHhRuHlMMARpAAcABAy0ATAAdDDAUPLYBFbQB7wHiBdUBdL0DpwEOC1IXPwUB4wIABX4dqgEXSwBLAAH+A8UBAAE35xUAIzg="],"弟":[1000,"Cg0MCgcEBBwNBBOxGNwMChFGF0MCTineAWXyAWN3KzcALDxUjgFMkAEZOosLB5QCFbgCWXRnGl2CATvCAQFjKgY4UnR6aj8o+QfBCIYC5wG+B90C9wRtIxywAlSEBOIBjAOAAoEBggGlBAC1AeUFAgvGATOzAQBXAAHgC9kDAK0IuQUBOe8TAB062RLOAgE3xxEAHTjlEM0C8QFwpQOrARILShE7AxrXAYoB6wGLAS1SG+YBHZ8BAAAwGlAnGC4YogEmbwwBGkQBrAEHnAEBKQBYACEOOBRQzAEVrAHTAboF2QFyuQOlAQ4LThM3BQHtAgAHfh+uARVPAE8AAYYE0QEAATf3FAAjOP0F6wKTAQA1Dg4vPpcBPpcBGzUdAKcBY7sDggEsFIwBJj0Kf0cYKDiAATiOASiGAQ0u"],"张":[1000,"DBMEHQ0EBA0NCwsKDsEG0AiDAQAtCgI3GrUBIrMBEz8lAJMBV/8CdCgSeCQ5BmNHECwckAEcpAEQlgEBNu0HhQQBN5sHABU4gQUA4QFujQOlARILSg8/Aw7RAUKfAnapAVslViPqASGjAQAALB5MLxQuGMYBJncMARxQAdABCbgBAykAWAApFEgeWLwCEZACU+YGyQFwsQOhAQ4LVhk/BQHFAwAFeheeARNDAEMAAdYEzQHDAwE56wUAATqZBsQDATnnCAAjOrkTxwVUxwHwAqsC8APVAZkCRwcThgEL0gFfN0/2AW7eApAC1gHqAjfuAfkHlgQSDT4NRwiOAUGKA48BxgOHAe8BMyMWrAFQ0ALOAZQCzgFVUKECgwQAAGAlkAE5oAFBQR8OH18A6xEAHzqtDQDXBJgGAg9CF0sFAZsBBgBGALYBALcBAAF2AXhn2QxgDswCMpwDSNEBJBERPiXmAXOmAosBrwFLkQGoDXEfAYsL/wJX1QFgOEkSc1ZLMxHrAvwBfChELAEkAcwK"],"弱":[1000,"EBMTHR4EBAQEBAsMCwsNDQSdFcwJjwEANQ4GLyKVASqTARM1IQCbAV+rA3osEoABKD0Ic0cUKCB8IIoBGIQBBSzPCW2PAQA1DAovLpUBOpUBFzMlAJ8BX6cDfCwUhAEmPQh3RxQoLHwsigEgggEJMMkVvQP1AXihA68BKht3CQaFAi7zAmbhAV8vViXiASGnAQAAKCJOKxgyGNIBMIMBDgUaXAPQAQewAQUlAEgAIRI4HDTQARzaAgnuAf8OAPUBeKEDrwEqG3MJBoUCLvUCZt8BYy9SJd4BIaMBAAAoIlArFi4YygEwfwwBGlgByAEHrAEFJQAkADAIFQowHDjOARjaAgnwAfkQAAE5lwoAATq9CcwCATnbCAABOvEI5AIBOecKACM6uwOvBQE58wgAATrZCMwCATf3BwABOP0KzQd0EqgDRpQEXJUCMhEXngE/6gPDAdcCeRIrQw0zuAX4AQekAj90VQpTcjeuAQdfIgowUmB6VkMe1w/BA3QQpANCiARYkQIyERWWAT/eA7sB0wJ3EitDCx+yBewBDYgCR2hVEk9qM6IBBVsiBkiaAZIBWy7BFfIG0QFyxQOnAQ4LVhU7CQHvAgAFggEZrgETRwBLAAGGBL8OANUBcsEDpwEOC1YVOwkB7wIABX4ZsgETRwBLAAGGBPkBAAE5nwoAIzo="],"弹":[1000,"DQsHBAQVCwwTBBwNBATtGtoDAABUI4QBN5QBPzkbDh9bAMcRAB86xQ0A3wKzAwAHsgEvmwEASwABtgudAwDRA50FATeDCwABOIUL2AIBOYMLAAE63wGcA8EDVaEIAM0BdIkDlwESC0IRQwUBmQUAB74BKZsBAEsAAdoF2wgAAdMFAAmyASebAQBDAAHABt0PtAIOEU4TQwSSAVnaAqMBowE3Mw5IUqgB8gFJdIcKE4ACGawCV3hjCltuO6oBBWMkDjhmdoIBbkMo6wfRBIMBAC0MAjcWqwEiqwEPPSEAjwFV+wJwKBR8JDUGY0cQLhyIARicARCSAQE02QfxAwE57wYAFTqtBADhAWyFA6MBKhl3BRLRAVKbAoYBpwFjJ1oj5gEfmwEAAC4aSCcWKhauASJrDgUaRAG4AQWkAQMpAFQAMRJMInS0Ah2SAkO6BskBcLEDowESDVoXPwUBrwMABXYXngETPwBHAAHCBPUBqwMBN+sFAAE4mQasAwE50wgAIzo="],"强":[1000,"DwQNDA0EDA0NBBQEHg0EBLEWqAkB6wijAxsBiAnjAqcGAAlmG5oBF08AOwAB1AQBVgEApQNV+QkAATeLCgCDBYUGwAEElAUSyAYayQMQAR2eAi3eBnX7BE0SEzoTHwPVC7oIwQFolQOXAQ4JRhM3BwGbAwAFchmiARM/AEcAAaYErQGZAwE5swsAATqdCaUBqAIr0AJ9kAGFARJzekvCAQVnLABQZqABogGUAWM68waOBgAHah2iARdXADsAAZAEAVgBALkDV7UJAAE5xwkAgQc6xQFonQOZAQ4JQhUzAwHrAgAFehmqARNDAEcAAfYD8QHlAgE5/woAATqzCXGHAQAxCgIrDn8WiwEWgwEPLx0AiwFV+wJwLBR0IjkIY0cQMBySARikARCaAQE23QeNBAE36wYAFTjRBADhAW6FA6UBEglKET8DDskBRpsCcqkBWydWI+4BIZ8BAAAuHkgzGC4WzgEkew4DGlgB2AEHwAEFKQBcACUSNBZEnAEwhAINrgFH8AbJAW6xA6EBEgtaGT8FAcUDAAV2F5oBE0MAQwAB2ATVAcUDATnXBQABOvUFxgMBN6sIACM4"],"归":[1000,"BhELBA0EBM0N+gwAFUobQwUCqwIG5QNigQOWAqsCmgTjAcMDUycgzAJkjAP4AcABuAI8iAMG5gMBqgLHAfMBAhM6HU8DAY8IAAdqHZ4BFVMASwABnAmpF/8EATezCwAjOL0JkAXxAYwB4QPDARoNVhtDBQGnCwIJggEjvgEfWwBLAAHeDM0B2QoBOZsNACM60Q3aCgE54wsAIzo="],"当":[1000,"BwwMDQQEBAeBHKwLDhFSE0MCvgF/vgPfAd8BUS8QSEiYAcABmAHUAT1orxIXxAIz/AKHAagBjwEIe3ZPxgEHcyoaVJoBsAHCAaQBY0LVEtcE6QGAAdUDtwESDVoXPwcBqwcACYIBJbYBHVcASwAB4AjJAY0HATn7FQAjOr0WzgMBN4sUACM4tRTAAwE52xUAIzrBD9gFAhM+HU8FAbsF2wMAAY4G"],"录":[1000,"CQkEBAsMDQ4WC5EUqgzBAXTVA68BEgs6DT8DM5sE6wMAQfYE4QGxAgE3nxAAIzjdELICATezEQAjOKMD2QqcARy4BHLMBZgB/QJUFRfaAVumBYkC8wOpAQYpRxFx8gakAg/YAlOUAWcCY3JBugELayQWPIIBeKIBcE8quReLAQ4NQgtDCGofmgJPsgJHlwEdJxRoONQBigG4AYYBNTKTB0JkqwHkAvkBxAOrAfgDb/UBIQsVhgEPvgF1I1G+AlyCBPgB7gLsAmuMAjGzBgBNUnuGAkmLAgsCOipSLxwuGJ4BKKMBDAEaAACEAQO8AQOsAQMlADAAJBIBEgHcBtkDAIkJqgEAAGgjnAE7tAFFSR0OH2MAixwAHzqJFwA="],"形":[1000,"BwsLBw0LCwvBAe4L3QwA8QGeAQAAWCGMATeYAUE9GQ4fXwDzEABvswSxDgDpAagBAABUJYABO5ABPzkdDh9bAKcSALUKpAXJAwAByQwAC8IBM68BAFMA5waKDb0DAAHhBACLASqlAqoBnwLuAoMCvwJrJxLkAZwB0AHgAkD4AgG6AY0VgAapBKsBFg1CCUMGngKJAcoF3wH3AkcbGqwCcvwDsALFAc0CxQSnARINRgtHBr4CpwGOBu0BtwNNGxzgAnLABMQCkQK1AuEElQEOD0oNQwbiAvkB/gavArcEVxccyAOCAbAF+gI="],"往":[1000,"CAsLCwQMCw0N1Qk9zQ8A9QGmAQAAWCWMATmUAUE9GwofYwDjEwCxAeoFjQ0A6QGeAQAAWCGEATmUAT85GQofXwCTEQBzjgWZDgDtAaIBAABcIYQBOZQBQT0bDh9fAKMSANkGON0DAAGhCtsDAIcD2g3QAgSkA0XQAW0kc2ZZxgEZfyAmRrYBiAHyAXZ/Jr8J2QbBAYABhQNJEhtjCQGTBwIJaiOmARtbAFcAxQKyC8UEjwEODz4PSwSGAVv+AtMB0gPHAYcCTSMUvAFozAKEAowCigIVjAStBJUBDg0+D0MEggFD4gKTAaoDhwHjATEfFqABTqgCxgHwAcgB"],"征":[1000,"CAsNDQsLCwcE4QSaBsEBgAGFA0kSG2MJAZMHAglqI6YBG1sAVwDFArILxQSPAQ4PPg9LBIYBW/4C0wHSA8cBhwJNIxS8AWjMAoQCjAKKAhWMBK0ElQEODT4PQwSCAUPiApMBqgOHAeMBMR8WoAFOqALGAfAByAH5AokNoRAA9QGiAQAAXCWMATeUAUFBGwofXwDDFADBAcgMiQ4A8QGgAQAAWCOEATeYAT89Gw4fXwCXEgDxCZkFsQMA6QGcAQAAWCOEATWUAT89Gw4fXwDTBwDvCNgC1QQbAhM+G08HAZcIvwMAzQagDNkDAAGnDNcDAA=="],"待":[1000,"CQ0ODAwYBwsLDMUL/gsODUINQwaGAUH6ApMBsgOJAecBMyMWqAFQwALMAYwCzAFRUNEEswQODUIPRwaKAVeGA80B0gPFAf8BTyMUhAFQiAK+AewByAHAAbwBPUz1AakDBg02EzcFAZ0HAAtqJaIBHWMAUwABjAiJAVytBpEDlAIbwAJdiAFpBmFuPbIBB2ckFjx2fpIBdEMu7Q3IAgopfwcB3QUATVZtkgJBnwILBjQuSj8aOhi2ASazAQ4BGgAAqAEF4AEF0AEFJQA4ACQSARQBpAZlkgYCEzIZRwUBowXTAwAB8AXZCekGAABYI4wBN5gBPz0dDh9fAO8SAB862Q4AhQLcAwAAXCWQATegAUFBGw4fXwCDFAAfOM0PAB2QBAAAXCOQATeYAUFFHQYPOg8rAK8QAB86gQwA"],"得":[1000,"ChYEBBUMCwoNDQuNGVYAS05x9gFDgwIJAjQeTCcYJhiGASKLAQwBGgAAbAOYAQOIAQMdADAAIBQBEAGuBd0DAB+EAgE54wkAATrlCYwCATfjCQABOJcC6ALlA129BgDVAXyhA50BEg0+EUMDAZsEAAfOASmvAQBPAAHcBO8GAAHJBAAJvgEpqwEATwABtgUt+QiIAguwAkWAAVsKVXI9sgEHYyIWMmZofmA/JP0MmgQAAFwjjAE3lAE/QR0OH18A7xAAHzjVDACtA3sAAIwBOcABUUklDh9bAMsTAB865Q8Atw6KCA4NPg1HBIIBQfYCkwGuA40B1wE1KxScAVCwAs4BgALKAU1O9QSjBA4NPg9LBIIBXfoC1QHOA80BhwJRIxS4AWzMAowCjAKOAklqkQKXAxIZZwsBwwcAB2ojpgEbXwBTAAH8B8EBfg=="],"御":[1000,"DBoKCgsEBwwNDA4NCvUZ5AsnAL0BbqkDnQESC1IZPwUBrwgASTprxgE7ywEJADIWUBsYEhheIlcIAR4AAGgDfAMZACgAGBIBEvsQggWlCADBAYYBAAB0NZwBST0fCh9bAKcLAPUFtwKFAgCpAXoAAGwvmAFBNR8OHVcA+wQA0wPWCL0EWwoPThc/AooBgwHqAtMBxwFFNxJoYrwBmgLJAp0BgQMAAaMJ/wI5kwSoBakDFQINJhUzAwHPBMcCH8sBLJABCIAEJIwFMtUCHAkX0gE1kgWXAcsDXQ4TOhkfA/0KpgwBXAEAnQNboQMAATevAwABjwwAC1YjkgEbWwBDAM8Q6AetAXKBA0cKDToRNwMBtQcAB2oblgEVVwBPAKECxAupBIsBDg0+D0cEclu+AtUBigPRAeMBVSMUbFDUAcIBuAHOAZABwAEf3AOZBIMBCg0+EUcEaj+uApkB4gKPAbsBNyMUfFDsAcoBvAHKAZkG5QG9BQC9AX4AAHQvpAFFQR8KH1cA6wgA"],"微":[1000,"Eg0NCwoNCgQQCgsODAoMCgQHC90JlAwSDz4NRwZqPaYCjwHaAocBtwE3JxR8UPQBxAHIAcABOUypBJ0EDg1CD0cEclO6AscB/gLHAdMBUSsWkAFokAKAAtgB/gFBXs0CswMOGWsLAZ8HAAdaI5IBG1cASwABigh9UskJ/wVIDPgBNrACRpkBJhkXLh22AWPiAXV/O5kBugRZGQH5AqMCN5UBPihRamU7D98BwAFUGiwgARgBxAIFVLEBWMUCiQEOCVIVRwMlEgFb7wIAAaABrQEEATnzBAAjOscBFAE+sQNRNwABoQEAQSqjAXqxAYICowHXAUEnFJABYIAB2AEk1gEBXAGiAfUCrgYGEUIVTwcBnQEKAHoAuwEAAXoBdvUBdVEXAcsCFQBbN8cCUBwSXCgpCFM/AcoCwQyZAii9AaQBywKMApUCgAPbAY0CTQsTlgEPsgFZI0maAoABwgL8ApoB3AMbjAKhB5gBHvEBqgGlA+YC3wLqBJ0C2wNpHxj8An7sA6oCnALaAoABigMN3AHpAZgBAACIATO8AUlNIw4fWwCTBwBJOtECAGWYAxIrfwVCtQHKAdMCjgKhAqsBczsQYIYBoAHMAmjsAhm0AdMErwUAAGQvlAFBNR0OH1MAgwoAHzq1BwC1AtQBATmDCAABOpkGsAQCDzIZOwMBpwTPAgAB7ATJB8MBBg8yFzsDAZcDAAVOE3YPOwA7AAGEBA=="],"德":[1000,"DgoMDwwMIAQEBBULDQ4M+RruBQAAnAE10AFPWSEOH2MA4xMAHzrBDwCDAoAIGi2HAQMSOTaRATaNARc1xwMAGEA0sgE8wgEVVP8F8QlslwEe3QFbNy4ZmgENkgEcHyQuMlRYVRwwFmxOTF4LLo0NEIwCI8ACbYABdQZlckGuAQVfJgpCbo4BlgGCAVMyowZg7AEhiAJfXGUmV3o1pgECVygIODZ0Ymw/KB1RAhE6GTcDAa0CABEoDVUAyQIAYACcAQIhAEACIRQYEkxkKUAxAA27AVQNOCMBHQApfjXKAhmnAgD/AgC2AQC2ARw+TAFCAaIDrQnyBQGvA8sCAAGwA/cBAAGvA8MCAAGwA6kKlwMBObsNAAE67wHsA6kDU80KALkBavUCiwEODUIPPwUBlwMAB64BIZcBAEMAAc4D/woAAb8DAAmmASWTAQBDAAGqBNkPigMAAFwjiAE3mAE9QR0OH1sA1xMAHzq1DwCnDloODUIPQwh6RdYCmwGSA5MB1wE3IxKUAVagAtIB7AHUAUVQ2QSvBAoPPg9PAnZj1gLnAa4D3QGDAlcjEnxW6AHMAcQB2AGcAc4BLVTVApcDCg06EzMDAacHAAdmJ6YBHV8AVwABjAiRAWI="],"心":[1000,"BAwiDRDRDYgN3AI7pAOXAcQBnQEMiQF2V84BDXswHl6yAcQB4gG6AXtIGd8CAhM2HUsDAYsIACNcHYUBAOkDAIgBANQBBDkCNAI8DhkSKCBwpgFBci0ADcUCcBNMLQEjAClaO+IBJ5IDEbsCAP8DAO4BAJICJHJmAV4BpgnZDpkCuAJd/ALDAbwBtwEcnQFOc5IBObYBEE82BmJe/AG2AYYCpwFs9xE6mAGzATChAmrTAV9DPjGuASeqAQw7IEoqIGZNKGQwuAG4AXT0AQeIAQ=="],"必":[1000,"BQ0PECEMyQmQDewCB+gDQ5gCY2xvGmV+Q7oBD2siJjjOAZABxgKYAeMBQNENV9kEjwEOEUoPTwjWAcEB4gSVA54G/QLWB8UC0wR1IxqABI4B6Ab2AswFpgOcBLADxxDTAjUAfJ8BDPsBggG3AWMzQiWyARmiARozJDYyRGJZJGAkuAGKAYABvAHxA/IC5QQdAhM6G0cFAf8HACNUGX0AwQMAfADEAQI1AiwCQAwVECgebJoBPWotAA2rAnAVTC0BIQA1pgFDqgMfjwMA4wMA4gEAigImamABXqUOlAfMAk+AA70BrAGzAQKXAYIBXc4BBXc0BmyKAeIBygHYAXNY"],"快":[1000,"CAQLCA8RCw8KzQuOCpENAAE56wwArwLxA50RAMEBpgEAAEglaDt0QSkbDh9XAJ8UANEN5gQnANUBbqUDnwEqG3sLAfEDpwMAxwMcKGW8AbUB0AKZAfADedUCKwEXtgETxgFrE22aAkD2AsAB6gHmAXr6ARt6lwO6B/EEGwYXRhtDBQKhAgLVA2b3ApYCowKaBN8BvwNPJxzEAmT8AvIBvAGyAjiAAwLWA4sLsgLdBB0CEzofUwUBuQ0AB2ohpgEXVwBbAPcB0gs9AHyjARL5AVc/Ih+KARmKARInHi4qOFJJHjQeYGw8hAHtBUzoATXMAX8UcWZJpgEHUyoIUlq0AT9C"],"怕":[1000,"BwQEFgsPCgz5DrgFwQsAATe/CwAD0QTBCwABN78LAIsCogoBXu0DXbEIAOkBhgGtA6kBFgtKGUcFAZcKAAVeH64BGXMATwAB8ArzCAABywoACb4BM6sBAE8A2wfMDt0EHQITOh9TBQG5DQAHaiGmARdXAFsA9wHgC0EAfKMBFvkBV0EmG44BGYIBEiceMig4VE0eNB5kbDyEAekFbugBM9ABdxRtakeqAQdTLAhOVqoBOz6lCswCiQVVGi2HAQBCJ7YBY7YBY0sncwIUNDSQATiYAQ=="],"急":[1000,"CyIPDAwPDQQNBAQEkQ3iAwITNhk/AwGvAgAVOA91APEDAIgBANgBAjUCNAIsDBkOKBpYcEFWLQAN5QFsE0QnASEAJVYz1gEfhgMLqwIAjwQA4gEA8gEeWlQBUAGoA7sCNVx9GscBlgGFAWsdah3uARonOCI2bFJhGFAWpAFQcHIFPsERCsgCI4QDd6wBiQEAe3pRygELcywSUI4BpgHGAZYBczrnCGCMAhm0Alt8aQ5fbj+6AQVfJA48XnyKAXRHKsEEugeJAoIByQPDARoNQgc/A24lkgJZpgJNiwEdMwBELIwBenx6ISjfA4wBCg8+D08EogGDAd4D/wG2BNMBswJFIxDYAViYA/oByAKeAl2KAdEK2wEBOc8KAEk6oQyhAt0BeMUDrQEOC04XPwUBnwQAB4IBH64BGVMATwABwgWpApsCATn7EQAjOoESmQIBN7sTACM45RO2BAE5oxIAIzo="],"性":[1000,"CAsMBwwLCw8K0QziBNULAOkBpgEAAFglhAE5kAFBPRsOH1sA1w8AtwLhBPEOAIECrAEAAFwllAE7mAFDQR0CDz4PJwCrEwDlB4AO2QQbAhM2G0MDAZkN1wMA+wT0DMUESwoTRhdDAHLlAfIC+wKLAoEBMxBcbJwBlgJosgJV/QHtCgD1AaQBAABYI4gBOZgBQT0dDh1bAKcPAOsI1gTZBB0CEzofUwUBuQ0AB2YhpgEXVwBbAIcCygs9AHypASL7AVc/JhmCARt+DiMcLiY4TkUeNB5gcjyMAYUGgAHYAS/IAW0UZV5DogEFTygIRl6eATc2"],"怪":[1000,"CQsPCw4MBAcMC+0I0ArsATfcAX0kb15NogEJVyoEODZ2UnIzKpMFI4QBpwEKgwJXPyYdggEbhgEOKx4qJjRSSSAwHlx0NI4BC0TpBt4CAhM6HVMFAbkNAAlmH6YBF1MAWwAB1A7BCJkBfJUBuAPdAbwEmwGcBWHlAhsDF4YBD7oBYydPwgNE1gXWAYYEzAKPAfQBlQoi+QF0lQOzASIXgwEDkgKvArYIowPrBl0bGsgFhAGYB8YDwQGqApkBAAE5/w0AIzrZC58GAhMyF0MFAfkF0wMAAcYGvQn1BAAAYCWQATugAUNFHQYPPg8rAK8UAB848Q8AGfAEAABYJYwBN5gBP0EdDh9fANcQAB86uQwA"],"恐":[1000,"CyEPDAwiEAsECgQMkQ2OBAopcwcB5QIAEzwPcQDxAwCAAQDYAQA1AjQCMAoZDiQcYHQ9Vi0ACesBbBFIKQEfACVaM9YBH/4CC6sCAIcEAOYBAPIBIFpUAU4B3gP/Aid4hwEI2QGOAZMBayNqI/YBGDM6JjhoWmEaUBiYAWBggAEHSIkSItACLZADhQG0AY8BAIEBelPOAQtzMBZWkgGwAdYBpAFzPu8IigGcAh3QAmeIAXMGZ3ZFvgEFZygOQnaIAZYBggFTLskIkgfdAXiRA6cBEgk+DzsDAd0EABEUCyEARQAUACQADQAQABwIEQwUFlCCASlGLQAN5wFMEyglAR0APeYBQYMCAKcBAJIBAI4BIiZQAUIB5AWjCBQBSP0DWz8AAaMCAFVGuwHaAbkBugOlAfMCPRsWrAJeqALcAWDsAQFyAaYCsw2xBYgBCOgDKvAEOsUCIAkVugE7ygSjAa8DaR4pSwmRBvoGAdkEuwM1AZAFlQWcAQAAkAE3xAFNUSMKH18A4wsAHzjlBwDhDzYBOasIAAE6rQHtAegBKYACa2RrGltuNZoBAFMoADxCgAFydkMu"],"恒":[1000,"CQQECwsNDQsPCp0PhgaJCgABN4cKAAHrAokKAAE3hwoA3wOwCeUMAIUCqAEAAGAjlAE7oAFBRR0OH18ArxEA3wHHC5kPAIUCpAEAAFwjlAE5oAFBPR0OH1sA2xMA8QKECgFiAQDZA2HxBwABOYMIAAGJBwANaiGyARtfAEMAuQqQCCcA4QF4vQOrAQ4NThU7BQHNBgAHfiG2AR1TAEsApxLyC90EHQYTOh9PBQG5DQAHaiGmARdXAFsAiwLkC0EBfKcBIvsBVz8mG4YBGXoOJxoqJjRQRRw4IGByPIwB9QVo5AEz0AF1GGtiR6oBB08qBExiqgE7PA=="],"恤":[1000,"CAsPCg8KBAQM2QSiDb0EHQITPh1LBQG/DQAHZh+aARVPAFcA8wHYCz0AgAGjAQ75AVM9Jht+G3oMKxwqJjRORR4wHlxyLIgBrQVu0AE3vAF7EGteQ5YBBUsoCE5WrgE7PqEDMwFYvQNXtQkAuQF6yQOjARINUhFLBwGJCqMDAAGkCoMKAAGjCpMDAJsCGq0SAL0BlgEAAHA5nAFROSEOH1cAoxUA9Qb6CqECAAHbCp8CAI0E3AqhAgAB2wqfAgCvAuANlQVNFiuLAQFGKcIBb8IBbU8pWwIYNjCWATSgAQ=="],"息":[1000,"CiIPDAwMDQQEBA2RDegDAhM6GT8DAb0CABU8C3EA8QMAgAEA3AEAMQI0AjAMGQwkGmByPVItAAnjAWwPSCsBHwAlVjPWAR2CAwurAgCLBADiAQDyAR5aVAFOAbQD1wJTWHUWvwGKAX1jG2Id2gEUJzIeMmROVRZQFJgBUmBuA0DxERK4AiP4AnGoAX8Ic3JPugENbyoSTJYBngHGAZABczbvCGz4AR+YAl9oZxZZdjeqAQBbJgI8RnZ2bEMq2QXgCAoZUhdDATYXngE9ogE5OxfHAQAUODSgARVApQf1Ad0BesUDrQEOC1IXOwUBpQYCB34bsgEZTwBPAAHCB+kBkQYBObMPAAE6tQ+SBAE5sw8AATq1D4cCATmzDwABOoECgQMADW4jsgEbYwBDAAHYBwFkAQDpA2OpDQABN8MNAA=="],"悔":[1000,"DCAWDAsKDQoLBAoPC+EXlgnpAXaNA6sBEg1SE0MDCqcCKp8DSo0CapsBTydeMYICIZMBAAAsFj4fGCYYkgEgaw4FHEABlAEHiAEBKQAwAEAMHQ5IIlz+ATjUAxHkAvMGAIsBADEOCkUewQEu3wEq4QEyzwEXTSEAnwFhnwN6MBR8JD0Kb0kcSDjUATj4ASz6ARziAQlUpQSjBdwBHfABU1hXFk1qLZIBAEsgBjJGZl5gNyJluAP8AR/0AV80X1JHpgEPVyQKLlJgZlovIP0JiQUAAGw3mAFLNSEKH1cA5w8AATjhDAC7B+wKBg8+D0sEXnWSAvsB0gLhAdMBUycOcF7AAYQCkAGcAiV+sQ7TBgAAcDmUAU85IQ4fVwDTFAAfOvERABn8BgAAXCOEATmUAT85HQofXwDbDgABOrEKAEGDAgE5wwoAATrXBsYByAEtsAFrCF1iO5YBA0coDEJGlAEvMucEK3yjAQr9AUtBJht+G4IBDCscLiY0UEUeMCBYcjCKAQtEtQbaAgYTOhtPBQG9DQAHZh+eARdXAFMAAdQO"],"情":[1000,"Cw0LCgsHGwQECw4KhQ2iBgFiAQDdA2GBCQABN5cJAAHLBgALaiOuARtjAEMA5wHkDOENAO0BmAEAAFQhiAE1lAE7PRsOH1sA6xEAiQGlAe0LAN0BjgEAAIwBNbwBTU0hDh9bAM8PAK8CtwGBDwDtAZgBAABUIYQBNZQBPT0bDh9bAIcTANEH6AXJBBkCEzYZQwUB9wTHAwDpBa0BJwDNAXjJA6sBEgtOFz8FAesEAEtGbe4BQfsBCwI4HlAjGiYaeiR/DgEaAABkA5ABA3wBHQAsACASARKHCc4DvQoAATe7CgABsQG9CgABObsKAP8JhgvJBB0CEz4dTwUBuw0AC2YdngEXUwBXAJMC7As9AHinAR77AVM9OinOARM3KCoiMEpBIDQgXHQ4kgHxBXDcATPIAXUYaV5FngEHSygETGKmATs8"],"惊":[1000,"CgwLFhUECwwKDwu5F+oDwAIvgAOBAawBiwEIeW5NvgELcyweUJ4BrAHKAaABZ0DbBC8OEU4TPwKuAaEB3gPlAYsCRS8UrAFmtAK0AlWsAZ0IwQMASUpv7gFD7wEJAjAaTicYIhaGASSDAQwBGgAAaAOUAQOEAQMZADAAHBQBDgHiBMEDAJcJggThA13JBwDVAXiZA5kBDgs+ET8FAa0DAAfKASevAQBPAAHsA4MIAAHHAwAJugEpqwEASwABtASxDJcDATmrCgABOpkC2geIAg2gAklsWSZVhgE3vgEAZygCSoIBkgFTMP0JiwEAAGAllAE7oAFFRR0CDz4PKwDvEgAfOJ0OAOcPG9wBOcABexRvYkWeAQVPKghQVq4BO0CjBQ+AAacBCvsBT0EqHYIBGX4MKxwuJjRSRR4wIFxyMIwBC0LxBtwCAhM6HU8FAbkNAAlqH6IBF1MAWwAB1A4="],"想":[1000,"DSIKCwoMDQQEBA0QDAyRDcADAhM6GT8DAZECABU4DXEA9QMAhAEA2AECNQIwAjAKGQ4kGGBsPVItAAnbAWwPRCsBHwAjVjPWAR3+AguvAgCLBADiAQDyAR5WUgFOAYgDoQHaBoIB6wGyBIEDmwONASsWqAFogAL8AbQBlgI1jAHxAwDBAbwCAhM6GUcFAa0IAAduIaIBF1cATwABwAnlBbkBAACIATu8AVNJJQ4fWwCjDQAfOMkJAHPJAfwBG6QCWXRjElluOaoBAVskCjpWdH5qRyjpDoYD2QF4yQOtARILThU/BwHbBgAHggEbsgEZSwBPAAH6B+EBvwYBOfMIAAE69QiaAgE38wgAATj1CJICATfzCAABON0BoQUAC24hqgEbWwBHAAGACAFeAQDRA12VBwABOaMHAOMNlQhwfQDHAYYBhQFjHUITngEDfiYbJiI2cFJdGEwWiAFUVG4HPMUSFKwCKdwCeZABgQEOc3pJvgEFay4GTG6cAaoBkgFfNv8IXIgCHagCX3hpEl16O7IBAWMmAjxWeoIBckcq"],"意":[1000,"DSILCwsNDQQECwsPDAzxDOACAhE+GTcDAdMBABE0DXEA7QMAhAEA3AEAMQIwAjAMFQ4gFlhoOU4tAA3RAWAPRCkBHQAhUi/OAR32Ag2jAgCDBADWAQDiAR5STgFIAcYC2QO4CvgBDLACJ5ABRwRRYj+mARVnGiZCzgF8aybpC80CChFKFT8Caim6Am2PASk3ADBEYLQBHUaPChXoAQeIAj1gTSJLejGuAQFbIgo+doABPyiBAc0HAAl2IbIBGVsAQwAB3AQBYAEA5QNf2QwAATfvDAC9CzjZAXbFA6kBDgtWFzsFAakDAAWCAR2qARlPAE8AAcYE3QHDAwE3jw8AATiRD+IBATePDwABOL0SsAQAAFghlAEzmAE9RR0OH18AxxsAHzqZFwAD4gMAAFwjjAEznAE/QRkOH1sAwxcAHziVEwDfENcIUHUitwGaAXlnF2YZ3gEcHzQaNGhMXRRQEqABSGxkATq5EgCYAh/EAmWQAXEGZ25BrgEHYyYOQm6IAaYBflsuxwlG9AENlAJDdFUGU2o3ngEJWyAOMlpmelpDIA=="],"感":[1000,"DSIQCg0EDR0KCwsPDAz9DMADAhE6GTsDAZ8CABU0DXUA6QMAgAEA3AEAMQI0AiwMFQ4oGmBwPVQpAA3jAWwTSCcBHQAjVjHaARn+AgmrAgCDBADiAQDyAR5WUgFKAY4D4wTWBwFG+QNZPwABqwIAWSrZAYYB4QGeAtEB9wFTJxCYAXyEAZQCIJwCAX4BrgL5F5ABAACAATewAU9FIQ4fWwCXGAABOsUUAJcMtwO9AWSRA5MBCglKFS8DAZsCAAd2GZ4BEUMAQwABpAOdAZ0CATnvBQABOtEBcQAJZh2eARVTADcAAc4DAVQBAKUDU6EEAAE3rwQA0QrkBQITNh1DBQiFAVSPArwB+QG8AtEB6QFJLA84AhkUKCB0djE2KQU/iQJoQyRLIxlCLeIBA+4BLlsergJskgOMAu4BvAJq3AIHuAHzAfcCAACIATPAAU1NIw4fWwCHCgAfOqUGAOUPIA4RShNDAuYBjQK2BcECuwNXJxTQAn6cBJgDfYoC5wL2AtgBC+gBO1RFIj92KZYBAk8gBjhubjskhxDlCVh7IsMBmgGBAWcdYh3eARQnMiIyZExVFlgWpAFUcHgBRNkRAMQCIYwDc7wBgwEQd25TvgENbyYeUKIBpAHiAZYBdzbzCHCUAhXIAlWQAWcAX2ZDpgELZyISPIIBfqYBclco"],"愿":[1000,"DgoMFhANDQQECgwhDgwM1ROaCxondwJCF7YBM1sVUwAYKDB2DS4/iwYSDToNQwaOAUnOA4MBgwIjJxiAAS7oAX60AYgBMTiBCNsBAEFCU9oBMecBBQIkEjgfEhoQZhxvCAEYAABMAXABaAEZACwAGBABDgG2ArUDAMcP+AQBSPkDW0MAAdsDAIsBJskClgHTAsYCvQKfAoMBKxDAAbwBsAGmAzCyAwHIAQHcA/kIsQUAB24fpgEXVwA7AAGMBAFYAQDFA1exCwABOccLAL0JOs0Bcr0DpwEOC1IVPwUB7QIABX4XpgETSwBHAAH+A+kB/QIBN6cNAAE4qQ3AAQE3pw0AATiFD7gEAACYATfQAU1VJQofXwCXFwABONUSAL8D7QWsAgOAA0HIAVs0YUZLngEbbxg2OtIBeu4Bam8miwWRAwITOhk7AwH/AQAPNA1dAIUDAGwAsAEAKQIoACgKFQ4gFlhsOU4tAA3VAVgPPCcBGwAtjgEv7gIR0wIAswMAzgEA0gEgRkwBRgHmAuMBF1hxCrEBfndbGVob0gEYJzIaMGRMVRRoHLABiAEHUqEPA4QCKaQCa3xvDmFqO6YBA1smBkBihgGOAX5LMKsHUOwBH4ACW1xfJk92L6IBBFMoADI+al5kMyQ="],"慌":[1000,"DQsLCgsKCwoPCxAgCwudGpANAhEuF0MDAZMDAAdmFZoBEU8ASwABigS3BBcCDy4XPwMBmwMABWYXngERSwBLAAGQBJkOdwAAfC+oAUdBIQofWwCDFAAfOuUQANMIf+ABB/gBOVhNIkd6L6IBAVckADxueEMmkQijAwAAjAEzxAFNUSEOH18Axw0AATq5CQCTCa4CZRsByQIdAIsBZcMDeigWiAEuNQhLRwHOAtMDyALgARvUAVUkV1pBmgELUyIGPHKCATcs1wQ3fKMBCv0BS0EmG34bggEMKxwuJjRQRR4wIFhyMIoBC0S9BtwCBhU6G08FAb0NAAtiHZ4BFU8AVwAB1A7FC9MIAhE2G0cDAZkBAkdCnwG6AZkB0gKBAYsCLycU2AFM0AG4AUjGAQFaAeQBiQ8ZCilvBwHZAwAPFAshAEUAHAAkAAkAFAIcBg0MEA4sRjBeHTIxAA3rAUgRJCUBGwA53gE9+wEAowEAhgEAhgEgJkoBPAHaBNUD3AQAAFghfDWQATs5Gw4fWwDnEwAfOPkPAKcD3wMCETIXQwUB7wQAB2IZkgETTwBLAAHuBQ=="],"慢":[1000,"DwQEBAQEBA4ODQ0NDQsPCsEO7gqhCwABOZ8LAAGRAaELAAE3nwsAjwG/A40OAAE5iw4A4QL4AvkCAAHhAvcCAPUE4gL9AgAB4QL7AgDDCpsBqQ8AATeDDwCFDTgzAIECcIUDrwEWDUYLSwHiAu0BugmdAp8GMRMcwAM8gAa2AcwE9AHnB5YBiAFlvAOVAawEZegEQbECDQEVggERpgFnI0+SAzSqBaIBigT4AZ8BtAG5CdoIJwDNAWytA50BDgtOFTcFAeUCAAV6HaYBF0cASwDvCvwDAVwBAM0DW7UJAAE3xwkAAaMDAAluH64BGVMAQwCJDSkjAMEBaKEDmQEOC04VNwUBoQIABXYXngERQwBHAPsOrAMBVgEAuQNV1QwAATnrDAAB2wIABWofogEXUwA7AKMGjgmtBB0CEzodTwUBvw0ACWIdlgEVTwBPAP8B2AtBAIABowES+QFXPSIdggEZfgwnHComNE5FHjAeXHA0igG1BXTMATO8AXEQY1pBmgEHRyYISlqiATM6"],"戊":[1000,"BR4MCxAP5Q6eDfkEHwITPh9LBQbxATzBA8gB/wKMA6kCzQJbOBE8BCEaJBpgWGBkKSwpBVfNAnhNMFUnHUox+gEFlgI0dySWA37mA+wC+gHMA1acBNkF6AGAAgjAAimgAUsYVU5BogEXYxYiLpYBXKoBVFcavw73AtUSAIkCogEAAGAhmAE5qAFBRR0KH2MAzxcA2wE6ARQBTKEEX0cAAaMDAHEqhwKaAYkCygL3AZ8CYycQuAGQAaABzAIs1gIBngGxE9wB1QRtDhE+D08CggGhAY4DuQKqBJkC5gXlAdcDSx8ajANk7ASMAtQDtgLAAs4C"],"戌":[1000,"BhALDwwfC/EDlgoBTJ0EX0cAAacDAHMmjwKWAZUCwgKDApcCZycQrAGYAZwB2AIo4gIBpAEBqAORF7oBAABcJ4QBQZQBRzUhDh9bAN8XAAE6tRMAuQO5Ag4PPhNPAoIBqwGOA8kCtgSlAv4F6QH3A0sbGKQDZowFkALcA8ACxALcAl2yAYcDvAT0ARGYAkN0Vw5NbjOeAQNXJA4uXl56VjsgGyYCEzodTwcC1wFAqQPEAf8C/AK7ArkCazARPAEhHCQaXFRkYiksLQNj0wJ0WShfLxlCI7oBCc4BHsIBNkse7gKSAcID/gLuAcgDWvwDAZICxwLRBgAAXCWIAT+QAUE9HwofYwDHCAAfOrkEAA=="],"成":[1000,"BwQdHgwPCxD1BZAH9QYAATfzBgDZBTgnAOEBcJUDpwESC0oROwMK1wEygwJejQFXIU4h1gEfiwEAADAWTh8WIhZ6IFcMARwsAYABA3QDIQBQACEQNBo8iALNBJ4I4QQdAhM6H0sFBs8BQJ8DuAH5AuQCuwKdAmswFTgCIRo0KJQBjgE1QCkDW9ECbFcoYS8XRiG2AQfCASK+AThDHtIClAGiA/wC4gG+A1LwA7EF2gH8AQa4AimUAUsMUVY9mgEVZxgeLIIBWKIBUEsa6QK1BPEEZQoTPhNPAnadAeICvwL2A6ECrgXtAcMDTxsW7AJsrASUApgDvgKUAtIC3xGAA+ESAIUCpgEAAGAllAE5pAE/RR0OH18AzxcA5wE4ARQBTqEEYUsAAasDAHcqlQKiAZkC0gKDAqsCaSMQwAGaAbAB3AIw5gIBqgE="],"所":[1000,"CQcMEAsMDw0EBPUaXwAJygE1twEAUwABlgnZAwCtA9oDUiG3ASKmAQ++AyPmAxvrAQcLGMABJqgDZoADaH0s1wXvAQ4RUwUB2QMAbyb1AXb5Ae4B7wGOA9cBswJZJxiwAqYBpAL6AmCOAwHEAQHGBPUK/wIAAFgjhAE3kAE/PRsOH1sAwwsAATihBwDvCeQDRh+vAR6SARGKAymyAyHLAQsPGKgBKPACZswCaG0owwT/AQ4RVwUBkQQAfSKfAn6dApICiwL7AW8vFJABngF86AIc9AIBsgEB+gSxB+kC0QFytQOlAQ4LUhc/BQGrBAAFfhmiARVHAEsAAcAFnQKJBAE52wgAATrdCIoEATnbCAABOg=="],"手":[1000,"BAsLDxdp2ATNFwCZAqwBAABoJZwBO7ABQ0kdDh9jAMscAL0B6APVFACRAqoBAABoJZwBOagBQ0UdDh9fAMMZANEU0AXtA+sBIg2KAQFjFJICG6oFL/IFIYYGD/cCAgce4AIW7AVI1AVY7ARi9we/AYEEAAGvCgBTZoEBtgJRtwILCjw+XEMcRh7SASrTAQ4BHAAAgAEDxAEF2AEFsAEDJQA4ADAWARY="],"托":[1000,"Bg4MCxkMIeUYnA2JBM8BIg96BWMQ2gEj2gRNmgU9vwIVDxjQASa4A2CsA2rwAmifDKUHyQ18zQG8AQAAaB2cATOsATdFGQIPMhMrA/MRoQHzCrYEmQgA1QGoAQAAUCV0O4ABQTEbCh9bANcLAJEEkATNBBsCFUIdSwMB7wsAS0Zv6gFB9wELAjYiTiccJhqKASKDAQwBHAAAbAOYAQOMAQMdADAAIBABEusE3ARoCtwCKsADPPgDSIECJg0V1gFJqgXTAd8DgQEaLUsLlQ/GB9UDAAATACsBDwGBCQAfPBlhALECAFgAiAECJQIkAjAKFRAkIGSiATliKQAVsQJcE0AvASEAMYoBPeICH8MCAO8CAsYBAN4BJFZiAVQ="],"扛":[1000,"BgwZCgQMC2GgBWgM4AIyzANGhARUhQIqERfeAU26BeEB5wOJARorRw2NCPAJBhVCHUcDAdkLAFFKefYBR4MCDQY+JlgrHCoelgEqjwEMAR4AAHwDqAEFoAEDIQAwACQSARIBlgzZBbkCAACAATuoAVVBIw4fWwCDDAAfON0IAMkMzAEBvwvnAwABwAuZCOkJAABgJ5ABPaABRUEdAg86DysA6xIAHzilDgDNAcgMAABcJYwBOZwBQ0EdDh9fAIMQAB841QsA"],"执":[1000,"Bx0LGQsNEQSJFqwJ6QGAAb0DswEmF38JDmMA5wEY6QFA0QFslwFRHTgTGSIkLDxmHTYpASOrAkhDGGUrG2IzhgIicy62AUjOAZACXugCDpADAcYBuxXrA3wQ2ANC2ARetQIyDRe+AUPSBM8BnwN7EilLDY0HxgkCFUIdSwMB/QsATUJr2gE/6wELAjQeTiMYHhp6JHMKARwAAFwDhAEBeAMZACwAIBABEAHEDKEFvwIAAEglbDtwQSkbDh9XAPMKAB868QcAwQP3AogDK/gDhQGIApMBSIcBSl26ARt7JDJGvgGSAe4BjgGKAnx/MvUIwgYCFUIdSwMG3QEqsQOGAYsDmgLZAvYDlwKLA2ErHJgCcOACqALEAeQCVJIDFLgDBeYBsQjpAwE50wsAIzo="],"找":[1000,"Bx4NCwwZDAzxEJQN7QQfAhM2H08FCuMBMK0DpAH5AsACrQKRAmEsFTgCIRowKIwBkgE1QC0FV8sCbFMoXSsZPiOqAQ2+ARqyATRLHs4ChgGSA/AC0gHEA0KGBKkI7QK9BHMSEUYNSwL6AY0C+gSFA6YGiQL7A1sbHqQDdqgFtgKYBKYD1xbwA5kIANUBqAEAAFAldDmAAUMxHQofWwDXCwDxCZMB9Q1uyQGwAQAAZB+YAS+kATdFFwIPMhMrAYsSjQGPBsYF2QQbAhVCHUcFAe0LAE9KcfIBQf8BDQI4IlInGiYcigEkgwEMARwAAGwDnAEDjAEDHQAsACQQARLDBOYEZArYAiK4AzLsAzz5ARwNE9IBQ5YFwQHTA3caJ08NnRSECYgCBMACMZwBTxBXVkGiARVrGB4yigFiqgFWTxw="],"抄":[1000,"BwsMDwwMGQqZGIYNAhM+HU8HAeEHAA96NbIBJ1cANwABognNBM8CtAJB5AKdAZgBmwEKf35RxgEBbzAOWnq+AaoBtAFbSrEGrQUSEUoNTwTaAccB8gOVAsoEuQGyBXGXAyMTHtgCPNQEnAH0A9oBlAOwAqEBzgGfBoAEBhNKF0MAhgHZAZoD6QKHAnc3EGBmqAGGAoABpAIhkAHvDbcFfBDkA0roBGi1AjQVE8IBS+4E3QGvA4UBChMyHyMH0QfmCQYVQh1HAwHZCwBRSnn2AUf/AQ0GPiZYKxwuHpIBKo8BDAEeAAB4A6wBBZwBAyEAMAAkEgESAZYMxQW5AgAAgAE7qAFVQSMKH1sA3wsAHzi1CAA="],"把":[1000,"ByIOBAQLGQv5DNILAVwBBPUDXzMAAZ8KACtoH5kBAIUEAJQBAOQBBD0CLAJIDhkQKBpojgE9YjEADZMCcBNULQEdACleN+oBI6IDEb8CAJsEAOoBAJoCJHpoAWCFAtwKhQoAwQF8zQOpARILShM/AwHrBQALygEvrwEASwABwganCgClBDitAwAB0QWrAwCvBCLxCwABOe8LAPcN+APtBwDNAZ4BAABMIXQ7fD0tGw4fVwCXCwD5A/4DzQQbAhVCHUsFAfULAE1GbeoBQfMBCwI0HlInGiIYfiR7DAEcAABkA4wBAYABAyEALAAgDgESvwT8BIQBCOwDLvQEQMUCIgkVxgE99gS3Ab8DbxopTwk="],"抓":[1000,"BxANDwsZCwj9C4IMpQRXBgk2CycDAacDAIEBKrMClgG7AsoCpwKfAncrFMABsAGwAYwDMJIDAboB5Q2sBa0DywFGG6sBHsYBE44EI8IEGZMCAQsauAEYjAM+gANGyAJKaXEY4QFcowOgAe0C6AGpAqEBZxMVugElrgGdAR9lggF+jgH6AjLQAwL6AwX8AYcYuwKVBwDBAaQBAABIJWg5dEMpGQ4fVwCXCgCxA5QEwQQbBhVCHUcDAf0LAEtCbeIBP+sBCwY2HkwjGiIafiJ3DAEaAABgA4wBAXwDGQAwACAQARKHBOoEeAy8Aza4BEyhAioNFbIBP7IEwQGLA3MWKUsNpRDwB7UDVAHTDAAHWh+aARlrAE8A"],"投":[1000,"CSEEEA4NBAwZCokWlAzVAXCJA58BIhNvBwHJAgAPGA0lAGEAHAA0ABECEAA0AA0AFAIwBhUCJQAVA0wROCMBHQA75gE9lwIAswEAkgEAigEgJkwBQAHOA70BAAE5mwcAATrzARQBROkDV0MAAZ8BAEEyowGmAacB0gKbAZsCOR8UyAFawAHMAUDOAQFcAaABMZMGaKUBgAP1AYgEpwHwBGvZAiEDFY4BDcYBZytRrgNMigXmAbYD5AJzigLNCBiBAnqhA7sBEg9KC0cDkgK/AuIItwOrB18XHPgFhAG8B9wDxQG+AvEBAAE3jw0AIzizC194FMwDWMgEeKkCQBkVsgFPugTtAY8DlQEGES4hHwf9BuAJBhU+HUsDAdsLAFNKefIBSYMCCwI8IlwnHioejgEqhwEMARwAAHADoAEDkAEDHQAwACQSARABmAzFBbkCAACEATusAVNFJQofWwCvCwAfOPEHAA=="],"报":[1000,"CRsLGQoKDg4EBNkXogzZAWaNA58BJhdvBw69AWbJAXcnThveAROjAQAAKB44KxYyGMIBHnMMARpQAcwBBbABBSUAVAAhDCwUOLgBEZ4BqxfVBnQOzANCyARYqQIuDRW+AUPOBM0BmwN5EitPDbkHwAkGFUIdRwMB5wsAUUZz5gFF8wELAjoiViccIhyCASZ7DAEeAABoA5ABA4ABAx0AMAAgEgEQAaYMhQW9AgAAeDmgAVE5Iw4fVwDPCgAfOM0HAJEEugP9A2M3AAGRDQAHViGiARlzAFMAAdYNjQW7BVSnAbwChQKoA80B+AOTAZECMwsVigEJ1gFhM1HKAmrmA5gCygKCA1OGAoEHFO0BfKEDtQEaF3sHVskB4gLzAu4EqwLrA2EjFugCeNADyAKIAoIDNc4B2QEAATenCwABONEKtgUBOe8KAAE6"],"拍":[1000,"CAQECxkMDQ0MoQ++BcULAAE5wwsAAbcExQsAATfDCwCnDswJ7QcAzQGeAQAATCF0O3w9LRsOH1cAlwsA7QP+A80EGwIVQh1LBQH1CwBNRm3qAUHvAQsCNCJSIxomGH4kewwBHAAAZAOMAQGEAQMZADAAIA4BEq8E7gSEAQjwAyz0BDzFAiANFcoBPYIFsQHHA28KET4dIwOlC8wGAWQBAN0DY/EJAAE3hwoAAZ8KAA1qJaYBHWcARwDxC6oLLwDhAYAB0QO1ARYNXhlDBwHzCQAJfh+qARlTAEMAgwa6Do0FMxYxhwEDPi+yAXu2AXVDLWcAEDgonAEopAE="],"拖":[1000,"CQshBQwLCxkMHrUT3gmlBBkCEz4dSwUBnQcACWIZlgEVSwBLAOsFige5BBkCEz4bQwMB7QYAIVQZjQEAjQQAlAEA7AECOQJgBCkSJBZgajVIKQAVxwFoE1AnAR0AI1Yz4gEflgMNuwIAmwQA4gEAigIialoBUp0LhAdpEik1qw/TAksw4QSSCIUFYw4TShVHALIBywHyA6kCswJjKxJ0VtgB6gGsAYwCCckBtQoA/QGoAQAAXCWUATmcAUFBHw4fXwCLDwCzDUPlBwDNAZ4BAABMI3Q3eD8xGQ4fWwCLCwDpA5IE0QQbAhVCHUsFAfULAE1GbeYBQfMBCwI0IlIjGiYYggEkdwwBHAAAZAOMAQGEAQMZADAAHA4BErME6gR8DNwDONgESrkCKg0VwgFD6gTDAasDeQoROh8jA7EXngQnANUBZoUDmwESC0YPNwcAlQEOxwEmfUZJMxVKG7IBGXcAACwOSB8UFhJOHD8IAR4sAXwBKQBAABkMHBAcYgjMAQ=="],"持":[1000,"CQsLChgHDAsZDJEN3gqJCwD1AaIBAABYI4QBOZgBPz0dDh9bAJ8PAPMBowLtDQD5AagBAABgJYwBOZgBQz0dCh9fAJcSAAGTAs0OAMkBmAEAAHw5qAFTQSMOHVsA6xEAqQqqAtkEGw4rewcB9wUATVZxigJDlwILCjYqTjccOhiyASavAQ4BHAAAoAED4AEHxAEDJQA0ACQQARanA64M3QQXAhM6HU8HAeMEywMAnwW1A5wCDcgCUYgBaQphekG+AQlrKAo6ZniSAWxPKL8MqAWtCADRAaQBAABQJXg3fEExGw4fWwDjCwCFBJIE0QQbBhVCHUcFAfULAE1GbeoBQfMBCwI0IlIjGiYYfiR7DAEcAABkA4wBAYQBAx0ALAAgDgES1wTaBGgK3AIovAM4+ANE/QEiERXaAUeqBc0B2wN/GilPCw=="],"挺":[1000,"DRIHFw0HEAQECgsLGQrxEKYLIjN2lwGCAasBfp8BMzcdAHs97wJwKBJ4IDEGfzs4NogBogGIAbIBcKYBITYvAMEBXv0CrwEuGZoCAY8BCi9kwwPtBmylAbQCzwGwA2+4BCf5AgBcALQCAMACAmkAARdyD3ZzAUtGAOoBAOoBAEsAhgMA0gRArgOiAaYCpgJT5AHtE8AGHg12A1cOpgEbxgM19gMn9wELDxrUASS8A2qEA3J5MIsBvwoAALYBAKcBAEsAAb4IrQNSxwq1BNUBcIUDpwESDUILPwMymwGyAaUCtgKFAuID2QHnAk8jGOQCfKQD0gLMAY4DJdQB0QEAATfHBAAdOIED3AQBN7sFACM4rRL1BwAAeDukAVU9Iw4fWwDfCwAfONUIAMUB6AUAAEwjfDmAAUExHQ4fVwCHDAAfOsUIALcZyQFgEoADTNwDZvkBNhERjgFFzgPXAbsCgwEKK0cRqQauCQITQhtHBQHpCwBNQnHeAUPnAQsGOB5UHxoiHnYicw4BGgAAXACEAQV0AR0ALAAcEAEQAagMgQW9AgAAcDmcAU81IwofVwDfCQAfOvEGAA=="],"损":[1000,"Cg0RDQ0NDQQLGQqtFN4B/AIC+AM7pAJlbG8uXaoBL4MBDk4w5gFqggJoigJadyC9A+IEAhM+Gz8DBo0BKvEBlgHLAdICpwHeBIEB4wMzHx70Aj7QA5QB+AGwAWTQAQz4AQGQAbEGigHNAW6lA58BDglGFTcFAfcEAAV+GaIBF0cASwABiAbHCeMFAAtmH6YBG18APwABrAYBXgEAyQNd1QoAATfrCgCdCJAFyQFqpQObAQ4LShUzAwHBAgAHehuiARVHAEsAAdQDqwetAwAHah+iARlbADsAAfADAVYBAL0DVbUIAAE5xwgA1QidAgE37wkAATiPD4sEdA7IAzrABFKpAi4NFbYBQ8YExwGTA3kWK0sNzQfICQITQh1LBQHZCwBRRnf2AUf/AQ0GPCJYKx4qHpIBKIsBDgEcAAB4A6QBA5QBAyEANAAgEgEQAZgM+QSzAgAAgAE7qAFVRSMOH1sA3woAHzi1BwA="],"据":[1000,"DBAEBAQNBw0NCwsZC4EMhgwBFAFIgQRbRwABiQQAhwEmtQKeAbsC0gKhAq8CdysO0AGsAbwBhAM0lAMBwAGpAowE+QwAATn3DAABsQL5DAABOfcMAK0C0witCgABN6sKAOEIsgwnANEBbKkDnQEOCUoVMwMBwQIAB3obqgEXSwBLAL8FHq0EGQIPLhc7AwHdBLsDAP8EDgFcAQDJA1uxCAABN8MIAAHvAwAJbh+mARlbAD8ArQrsBCcA0QF0wQOnAQ4LUhc/BQHNAwAFfhmqARVHAE8AhwveB4ELAO0BogEAAFghiAE7mAE/ORsKH18Arw8Amw3MA5UHAMEBpAEAAEglaDl0QykZDh9XAJcKALEDlATRBBsCFUIdSwUB9QsATUZx5gE/8wELBjYeUiMYJhp6JH8MARwAAGQDkAEBfAMZADAAIA4BEocE5AR4DMgDOLwETqkCKg0VtgFBwgTBAY8DdRYpSw0="],"掌":[1000,"DQ0MBw4OBA0NBAoKFg2xGr4MChFGFUcCUiPmAVP6AVN3HzMALDJcfliCASE0jw8ChAINrAJJdFsWWX45tgEDZyYAMlJqdlw/ILkMBgIRMhtLAwGvAtcDAAH8Av0K2QL9AYIBvQPRARYNQgc/A1IrkgJtdyEfCgQqCGgEZgEk8xNuaHMIuQF6fWMZYhniASIjOho4dE5hFmAcoAF+F0zVFWsBN7sVAAE4gQ/JAc0BbrkDoQEOCUYVNwUB1wEABYIBGa4BEUsATwAB5AKTCd8CAAd2Ia4BF18APwABogMBXgEA3QNdpQoAATm3CgDZCssBATePDAABOIkR6QMAAJwBM9QBTVkhDh9fANcbAB86sRcAtwHMAgAAjAExxAFFUSMKH2MAwxQAHzrREACbBJUDAEVWZY4COZMCCQYsLkQ/FjIStgEitwEOARoAAKQBBeABBcwBBSkANAAkEgESAegEyQMAmQgxRhufASTCAg2yBhXuBgOjAwgHJKwCCowFIoAFLKwENMkBGg=="],"排":[1000,"CwQLCgoKBAQLDBkK9RCqAwE3vwYAIzjNCdoJAhM+HUsFAa0NAAtqI6IBHVMAUwAB0g6pDNsIAACEATm4AVNBIw4fVwC7BgABONUCAJkB0AQAAHw3qAFLQSEOH1sA4wUAATipAgDpAbQEAACAATm0AVNFIw4fVwCnBgABOMECAO8ImwMBOb8FACM63QWcAwE3iwUAIzipDvYCAhM+HU8FAa0NAAlqI6IBHVMAUwAB0A6zFMkHcA64A0ikBGCdAjQNE6oBR6IE1wH7An8GETIhIwWBB7gJAhVCHUsDAd8LAFFGde4BR/sBCwY8IlYnHCYejgEmhwEMAR4AAHQDnAEDkAEDHQAwACQQARIBngztBMcCAABwN5wBSz0jDh9XAIsKAB86lQcA"],"控":[1000,"DAsMDA8PBAQLCwwZCuEU0ggOEVIRPwbCAY0B9gPFAY8COScUtAFa3AKaAnWeAd0EFcACHZADZ8gBdShrVk+uARFvHjpE0gGWAe4BkAFvNLMD+gOIAhekAldwZSZbggE5wgEAXyoCOEJyZmY7Ju8D4QGAAY8BANcBWy8qF5IBCYYBIB8kIjBUVlkaKBZIRiRWEybhDH3dAXCFA7kBFg1GBzcBPh2yAVGyAU1HHSsMFCgwdCxwESatAQABN5MOAAE42QjZBQGbBdMDAAGcBdUI1QMAAGAlkAE5oAFBQR0OH18ArxMAHzr1DgAdsgYAAFwhkAE5oAFBQRsOH2MAlw8AHzjlCgDPFlaMAQ7YAz68BFiVAjIRFcYBS8oEywGXA3UKEzYhHwWZB8gJAhVCHUsDAd8LAFFGdeoBR/sBCwY8JlYnHCYejgEmgwEMAR4AAHADnAEDkAEDHQAwACQQARIBngyRBbsCAAB4O6QBUUElCh9bAL8KAB86qQcA"],"推":[1000,"CwwOCQQLCgoLCxkK0ROsDYACIZgCZ1htLluKATe+AQZfLgg6LnpabjcsXV0GDz4VSwFee6YCnwKWA5MCgwJpJxJ4YMgB7AGcAfYBcOoBHWDJAY0OAAu6ATOnAQBPAAG4CsUBtAGlAjUzAIUHAAGJCqcDAAGKCoUHuwgAAFgjiAE5lAFBPRsOH1sA/w4AATjRCgBdxgQAAIgBObwBU0klDh9fALcNAAE6xQkA2QG0BAAAiAE5vAFTSSMOH18Atw0AATjFCQC5ArYEAABUI4gBNZABQTkZDh9bANsOAAE6vQoAuxjDBHAQuANMpARmoQI2EROmAUeeBN0B9wKDAQ4tSw2BB8QJAhVCHUsFAdcLAFNKee4BRYMCDQY+JlYnHioejgEojwEMAR4AAHgDpAEDmAEDIQAwACQSARIBlgyZBcMCAAB4OaABTUEjDh9XAN8KAB840QcA"],"提":[1000,"DAsECxYMBAQNDQoZDM0LjAapDQD1AZoBAABYIYgBN5wBPT0bDh1bAMcRAIUHOMEDAAGPBr8DNPkBjAO5AwD1AaIBAABYI4gBN5gBQTkdDh9bAO8HALcFBWh9tAKBAcADK7UCAFwAqAIAtAICZQABF14LWm0BR0YA7gEA7gEARwD6AQD+Ai6iAnDCAcYBQ5gB6wH4AeUENQoTQhlDA063AYYCjQL+ArcB/wE7KxSAAowBqAKGA5kCogfZCgABN9cKABHJAdkKAAE31woA8wG8BAFeAQDVA13pCAABN/sIAAG/BAALbiGqARlfAEMA1QrABScA0QF0vQOnAQ4LUhc7BQH9AwAHfh2qARlLAEsAmxfSAs0HAMkBngEAAIABPawBUz0jDh9XAPMKANUDkgTNBBsGFUIdRwUB9QsATUZt6gFB7wELBjQeUicaIhiCASR7DAEcAABoA4gBAYQBAx0AMAAgDgESnwT0BHwK5AM43ARKvQIqCRPCAUPyBMUBrwN3ChM2HScD"],"撑":[1000,"EAsZCg0MBw0OBA0NBAoKFg1V0AVwELQDPqgEWpkCMBEXsgFBsgTLAf8CdxIrTw+NB7gJAhVCG0cFAecLAE9GcdoBQ+sBCQI4HlQjGh4eeiJvDAEcAABcAYABA3gDGQAsACASAQ4BqAzVBL8CAABwO5QBTTkjCh9XANsJAB867QYAmRXKAgYNQg1LAkIZ1gFJ4gFFVx0jEigsZHZgdB0m+wsN6AEPgAJFZFMSTWoxngEBVyACLkpeZlQ/HpkKIgITOhlHBQHJApcDAAGWA6UH7wLpAXKVA8EBEglCBzsBVhv+AT9fEScKCCgYegUm0w1oYF0omwFGa0cZShW6ARIfMBosXEhRFDwaRHYbOoUQZQE52w8AATrxCsMBwQFooQOZAQ4JRhc3AwHNAQAFdhemARNDAEcAAdgC1wbPAgAHah2mARVXADcAAYwDAVYBALkDVf0HAAE3jwgAmQi3AQE5qwkAATrFC+cDAACQATXIAU9RIw4fWwCLFAAfOI0QAAnSAgAAhAEzuAFJTSEOH1sApxAAHzrVDAD7AYEDAEVObYICQYMCCQIwJkozFi4YngEinwEMARoAAIgBA7wBBagBAyEAMAAkFAEQAb4EyQMAlQYhQhubAST6AQ/+BBWuBQfHAgQLIuwBCvgDKOwDMKQDNp0BGA=="],"支":[1000,"BQQODgcL6QOsB/USAAE5zxIAgRE6NwClAoIBuQPPARoPSg1TAY4D+QLOC4kE+whpFxz0BGj4B8AC3AWiA7sK8AGcAcUBsASnAtwF0QHQBocBvQMlBxeeAQ3aAWsvU7oEUqIHkgKeBaoDtwGyAoEFjgbtBBcCFTYdUwUBwwXbAwCHDLgDiRYAmQKwAQAAZCWgAT2sAUdNHQ4fYwCDGwA="],"收":[1000,"CAsMCw4KCA0LmRvuCgAAXCWIATecAT9BHQ4fXwDbDAABOJUIAJMDkgMKE0IXRwOWAbcC7gPrA9sCqQEzDoABjAHQAeACmAGGAyXEAfkK1wMy6wH+AacDzgPpAtIFnwKTBGEfFqAEpgGIBa4DuAL+AyWYAvsGL0zXAYwC5QKwA5UC5ATPAZ0DQwsVpgERygFjJ1XWA3S+BPYCqgL8A0u4AtcOvwVoDPQCMMwDPvEBJBEXXiGyAm2CA3/bAUPVA94JBhE2G0cDAUmvAwABdgEiyQJnaSEBswf/AkOxAUYgY4YBaUcPzwHiAWgaOCgBIgHsBpULkAICEzodTwUBmw0ADW4rqgEjVwBPAAHQDg=="],"攸":[1000,"Bw0MCw0LDAvdEJQJaJMCwAOvA9QFtwKFBGELE7IBE8oBZy9VugN+qgSCA7oC8ANPqgKBB3KdBAA29wGOArUD+gPvAqIGlQLTBFkXFMwDePgErAKQA+QCyAGWA4cTHrEBdJUDSRIbZwkBjQkAB24fpgEZWwBTAJ0C0A6VBV8KE04VQwCOAcMB5gLVAqoDmwL7AW0vDpABhAGYAtgC6AGEA8kLhQLZBwCFAq4BAABcJYwBPaABQ0EdDh9fALMMAAv0A/0EVwoTRhdDAKIBlwLuA7sD1wKXATMQgAF+5AHCAqwB6AL/BnGlBBsGETYZQwUB7wgACWYflgEVTwBPAA=="],"改":[1000,"CggKDgsMDA0NBASdAqwI/QN1MwABdwAA1gEA7wEAAXgn9wWIARLsA070BGjFAjgNFXovlgOZAY4EsQG3AmGlAbQHbSMBsQX3AknhAVIgTTJtbkU3DYcCmAJgGjgoASAB5ASBGdoDAABcJYgBN5wBQUEbDh9fAKcMAAE44QcA2wKgAwoTRhVHA74BxQLWBN8DmwOhATMSqAGEAagC3ALkAYoDNcwBzQrxA0L7Ab4CsQO6BN8C8gaFAvsETxcWgARs0AWcAswD1gL0AZADKeAB7wZfYIcCmAORA7wFlQKBBFELE6IBFb4BZydVugNsngTcAqIC1gNHoALTB6YD2QFwsQOjAQ4LShM7BQGnBAAHeh+uARlLAE8AAcQF2QGXBAE5mwcAATq9B5gEATnbCQAjOg=="],"放":[1000,"CQwMCwwMDh8EC60Flg2MAhm0Al18aRJfeju2AQVnJg48Xnp+cj8s9QKRAwLLATqVA64B9wLeAs0CpwKFAScQtAGeAcgB2gJU8AIM+gILvAHhFoABAABcJYwBOZwBQTkbCh9fAKMLAAE44QYA5wGKAwYTShdDAYoBoQLKA78DywKZAS8OcIABwAHEAogB6AIdtAGZCs0DNusB+gGnA84D7QLWBaECjwRhHxSUA360BLIC5ALkArgBjAMZ0gHTBTNAzQHwAd8C9AKhAogE3wHVAk8LEaYBEcYBYStP/gKEAdIDigP2AfYDN6QC4wfFAekBdJUDqQEWDUoTQwMK6wEqxQJC1wFqfUchWinuASWTAQAAMhJMIxYiGIIBJGMMBRxUAdgBBzUAMAA4ChkKOBxQvgEw6AIRkgKVAQABN8sFAAE46QbyAwAAWCOIATWUAT85Gw4fWwC7DgAfOK0KAA=="],"效":[1000,"CgsMDA0NEAwLDAutG/oKAABYI4gBN5gBQUEbCh9jAL8KAAE4hQYArwGGAxItgwEBUscB/gHhAsoCpwLTAXUzDmyMAbwB4AKEAYIDGb4BpQnHAzLvAeoBrQO+A+0CzgWhApMEYRsUmAN+sASyAtwC5gKwAZADGdYB/wQhTJcC2ALDA9AE0QK1A2sLE5oBEcIBWStN7gKIAboDjgPeAfwDN6YC5w61A7gDSbAEtQGoArUBVJ8BVmnCARmDASpCVNoBtgGOArQBqgKiAY8BQvkKUA4RShdPBCI7aqEBzgG9Ac4CywGCBMkB7wJhJx7kApQBxAOgAoACiAJ06AERWDfEAqQCDegCTbABZxhjWkuuARNrHCZApgGAAcYBdmMoCVEOEU4TPwS2AZMB3gPRAYsCPysUrAFewAKkAmGkARPOA6ACB9wCTZgBZQJlckfCAQ93JBI+enaaAW5TKO0JxQEAAFghjAE5nAE/OR0OH1sAkxAAHzr5CwA="],"数":[1000,"DgQNDg8LDAwNCwsMCQsKzQ3SBAE3jwwAIzjpCgDpAXCFA6sBIhV3BYYBrQHaA48CygW3AfcDMRcc5ARqvAX0An2GArcJmQKcAwi8BCPoAkWwAVUkVUY/jgEbVxBiNLICYOoCUvICPKMBEAEAQC6gAY4BoAGgAXyMASUsiQRZDhFeFYcBDGkYMjWyAaUBwgGrAVdB3RWCCQAAWCWMATecAUE9Gw4fWwDrCgABOKUGAKMB/AIKE0YXQwGCAZ0CqgPNA7sCowEzEGyEAbABzgJ48AIZtAGlCcMDJvcB3gGzA8ID6QLyBZcCtwRbFxS0A3rMBKwC3ALiAqABkAMR3gHPBSNYlQL4AsED8ATRAskDbQsTogENxgFdL0/+AogB1gOOA/oB/gM7pgLXAYwDChFKFT8AYjfmAXFrKTsQJDpYrgElVqcKDdgBG+wBUVBXHktuLZYBAk8iAkZ2mAFDMpUIqQOIAg+8Ak2QAVsEV2I/ogEJYx4aNIIBcJ4BaE8mAzqiAZ0B0gTxAfcCUycc+AFe6AKCAmmIAdEDAN0BmgMCEzoZRwUBjQYAB2odngETUwBLAAGWB8UHoQIAAHw1rAFLRSEKH1sAvw8AHzqRDAA="],"整":[1000,"EAsKCgQLBwQJCAsMDQ0NCwqVATvFFwD5AZoBAABYH4wBN5wBP0EbDh9fAOsbAAvgDIULANUBggEAAIQBMbQBR0kfDh9bAMsOAMUBowfFEwDlAY4BAACQATXIAU1NIQ4hWwC/FwC9CjbJAwAB7QTHAwCdAt4CwQUA7QGWAQAAVCOIATOUATs9GQohXwDrCQCvCagBxQQXAhM2GUcFAfcCvwMA3wKiCbkJAAE3twkA9QI2uQMAAR+uAZkB6gTnAYsDTyMcjAJclAP2AakSrgPxAwCSAakC0gb9AtsFYw8asASAAeAE/AK3ELAEmQQZAhE2GUcDAdsHAAliG5YBE0sASwCpA4YD8AEArAIzjAFJDE9SOZoBEVsaHiyCAVqaAVBLHI0JgANshwGAA80BxASLAYUDIwcVggEXggFjE1HeAkLOA8wBpgKUAl+kAdMQHgFOAQCFA02FCAABN5cIAAH9AQAFXhuOARNPAC8AlQrsAh8AqQFW4QKBAQoHOhErAwHTAQAHZhmKARc/AD8A0Qa8BcEETw4TRhU/AIoBowGGA/cB8wFNMxCMAXDYAboCMYUBmQYA5QGaAQAAjAE5xAFTTSMOH1sAqwoA"],"文":[1000,"BAwLCw+dDJ4NvAIR8AJbpAFvAG16ScoBDXMmGkSGAYYBrgF6WyydDcMDZokCtgPDA9oF5QKqCIEC3wVJExqoBogBnAiaA7wEkARZtAK5BcwBAABkKaABQawBSUUhDh9bANMbAB86zRYA0w8NiAGJAqAEiQP0BZcCjAe1AfkDMwsXsgEL+gFrQ1nSA06OBuYB4gTKAqYDxgNvrAI="],"断":[1000,"DQgLCwcMDwoLCQsLCwuZBsAMAhM2F0MFAUuTAwABeAEisQJXZR0B7wsdAH9pqwOCASQUdC4xCEtFAfILsQ+XAQ4PRhc/AlJJxgGfAWc9Pw4kTEzeASVokQ2zDAAJugExowEATwABoAmxAwCJA+oDRiGvAR6CARHmAiGKAxu/AQkLGJgBJMQCYqQCZF0mzwTxAQ4RVwUBwwQAhQEulQKiAY8C1gL5AbMCYysW3AGQAcwBzAI46AIBtAEBrgWfBNcKAAB8MaQBRUEhDh9XALcLAAE6hQgAyQ/eCAAAWCOEATeUAT85Gw4fWwDbCgABOrkGAO8NRWLJAYID1QKbAosBLxqkAZAB2AHsAjm2AYEDAM8F5gPAAUeoAY8BDHdeR5IBB0coED4aggE6fic0xQblBIACP4ACjQE0f1pTpgEPWyoCQE6IAW6AATs0zQGoBgYTOh1PBQHtCgAJWh+GARNDAEMAAf4LtQWpBAAAeDOgAUk9IQIPNg8nAIcLAB86/QcA"],"新":[1000,"DQ0LFgcNDwwMCwwKCgrtB9ADDg0+EUcARknOAaUBggKdAZ8BPSsWYFSMAdIBXNIBFVLRAuAI9AERlAJHYFkeT4IBM64BAF8mBkaCAZABRzDFBM8MAEVGZ94BP+cBCQIwEkQfFh4WbiBzCgEaAABUAXQDaAMZACwAGBQBEAHoBsEDAMkQpwgCCcIBNbMBAE8AAY4JzQMAgQOEBB4PdgNbDooBF/4CK6IDI88BCQ8apAEk4AJmtAJsYSrzBPsBDhNXBQGvBACFATKZArIBkQKCA/UBxwJjJxbsAY4B6AHQAkDoAgG0AQGgBZEK8wIAAFwnkAE9nAFDQR0CDzoPKwCPCwABOLUGAN8JkgIKD0IVQwJaQZoCowGTAUU/ACg+TJIBOJYBFT6LBwHQAS3cAWlEZypPei+WAQhLKARQWrQBN0K5B5MG5AEp9AFpVGsiV3o1ngEEUygIOjZ8WnQ3LK0DwgQAAIgBObwBT0UjDh9XAJMPAB84wQsAkQGXAQAAhAE1qAFLSSMOH1cA8w0AHzi9CgDVAeYGAACEATWwAUtJIw4fWwD7DQAfOLkKAA=="],"方":[1000,"BQwMHwwEpQyoDbACD+QCWZwBbwZpekfGAQtzJhZCfoIBogF2Vy6pAqsDGu0BlgGvA9oC9wLuBKsC6wNpGxTgAoYBvAPCAvQB7gJcjgMF1AGJC4MD/QF8rQO3ARYNThFDAxr7AV7hApIB2wFvLWorhgInvwEAADQiVDMYMhziASyLARAFGGAB6AEJ0AEFLQA4AEAKIQxAHGDKAUjIAhnaAekEwAQAAGgnnAE7qAFFSR0GDzoPKwCHHAAfOJUXAFePAwE36wsAATg="],"旅":[1000,"DQoKDgwMBB8LDAsNDA7hE4gICg1GDTcFAXcKAK4BAPcBAAF4AXh3iQhcCMQCHpQDKtEBGAkVSh+CAmXOAne7AT2RAuYIbSEB5wavA03JAU4gRzJnaj83C98BggKEASBIKgEgAZoG1wrOBYACG5wCWXBjGlt6ObIBAVsoBjhKdHJqPyitA/0CBsUBPo8DqgGBA74C2wL7AZEBLxCQAaIBrAHmAlD6Agz6Ag+6AYUH6QIBN7MFAAE45QMA5QFykQOpARINThE/AQrrASrHAkLVAWZ9SyFWKeoBJYsBAAAyEkojGCIYeiJbCgEcNAGAAQN4ASUATAAtFDgcUL4BMOQCEZYC7QGOBAAAVCWEATmQAUE9Gw4fXwDXDAAfOtkIALEMsAIKEUoVQwCuAcUB6gOjAqcCXSsUcFTQAeIBqAGEAjGGAfUJyQEAAFgjkAE5lAFBPR0OH1sA1wwAATqdCAD5BMsEDgtWDTcMUh+CAluyAl2PASUfEFxAyAGiAbABnAEtMukChAEiFVsSogEX4gMnigQZ4wEDGxy4AR6cA1TwAmBxKqcE1QE8pwHYAacCtALzAYwDswHtATMDFX4TzgFzK12iAnTiAsYCugHAAzOmAg=="],"无":[1000,"BCAODAyhFKwHABMAJQENAbMFABc4FV0A2QIAXACYAQIpAkwCIRokHFyOAT1cKQARkQJkE0AtASEAMY4BP+4CH9MCAI8DAM4BAN4BJFJcAVIBugYzrAQK0wEyiQOyAeUCigO7ArYFkwKnBHErHrQDhgGgBKYCqAK+AnzUAhjqAgXAAYkMwgEAAGAnoAE7qAFHRR8GDzoPKwDPFwAfOuUSAIEE+wIAAGQpoAE7rAFHSR8CD0IPKwC/GwAjOskWAA=="],"既":[1000,"DQ4ICg0MBAQEFg0fCwqhBeQLaR0Bvwq/AjXNAVIoRSZpYkEvDZsC+gFUGigqASIB4gkBgAHhA103AAF3AADGAQDfAQABeD/tCmwWgANQ3ANq9QE6GRVWK5YCjQHqAqkB1wFZyQW4DMkBbq0DoQESC1IXPwUB1QUABXYZngEXSwA/AAHsBu8BiQekAjPMAoUBlAGJAQZ3bkm2AQdnLAJQdqoBsgGeAWM8+QPCAQE5rwcAATqxB+4CATevBwABOLEH6AIBOa8HAAE6kQ/PAQoTShtbBCUoBisSjQEimwEilQETMykArwFpjwOAASwUjAEkOQhrSRQ0LKABJLABGJwBATL1CJ4BCu0BUq0D0gH5ApYDwQKOBYMC5wNhHxbcA5gBwATuAqQCqgNk6AMBkAL9BI8HCilvBQHlAwAPHA0tAIUBACgAQAAVACgAGRQYFkh+LUwxAA3lAUQPLCkBGwAnZjnuAR3DAQDfAQCSAQCSASIqTAFAAegE3QXiAgAATCd8PYABQzEdCh9bAIsNAB84xQkAddYGAACQATXEAU1VIw4fXwC3DgAfOrkKAA=="],"日":[1000,"BAQEDQ3JB6AGmRAAATmXEAABjQWZEAABOZcQALUOsAsnAO0BhAHVA7sBEgtKFTsJAbELAgmGASXCAR1bAE8AmxDkDAFqAQCRBGmpDgABOcsOAAHdCwANbi2+AR9nAFMA"],"旬":[1000,"Bw0EBA0EIQzFBpoIAWABANUDX4EHAAE5kwcAAZcGAAlyI6YBG2MAPwDZAcwE/QgAATn7CAABnwL9CAABN/sIAJ0H4gUnANUBdsEDqwESC04VPwUBswUAB3ofrgEZTwBLAKMHhAmVEgABN8cSAI0RODMAhQKGAbkDvwEaC1YXQwMOlwImwQNKywJ21QFbL2o5qgI14wEAADguWDsaQh6WAjKvARAFGnwDoAIL/AEFPQA8AEQOKRA8GlTMATzGAiSqA8sQ3gShBXUKEVIVQwL+AZsCwgWNA68DgwErErwBcOQCsAKoAuIC"],"时":[1000,"CAQEBA0KGQsMgQrmAgE59wUAATr1BbgEATn3BQABOv0FrgQBOfcFAAE6uQQA1QF2sQOpARINUhU7BQG9CQAHeh2mARlPAEMAAdwK1wZe6QNdMwABhQsABVYhngEbbwBLAAHKC+EYngECFUIdSwMBxQsAU1p1ngJHqwINDjo2UjscPhzCASi/ARABHAAArAEF9AEF2AEFLQA8ACwUARYBjAztBaECAABQJ4ABQYwBRTEfDh9bAJ8RAB86vQ0Ahwz/AagCN8gCjQGEAZEBHneKAUnGAQBrNABQUqwBkgGeAVNA"],"旺":[1000,"CQsLCwQKDQQEBK0M/Au1DAD1AZgBAABYI5ABM5gBPUUZEh9bANsQACmpBbkLAOkBmAEAAFghiAE1lAE9PRsOH1sAww8AuwPjBdUPAPkBogEAAFwjjAE5nAE/QRsOH18A/xMA9QiiDMkDAAGPDMcDAOMQ3AsBXukDXS8AAdcKAAVWI6IBGWsATwDFBpwLJwDVAXi1A6kBEg9SEzsHAY8JAAl2H6oBGU8ARwDLBLIK+QUAATn3BQAD6wP5BQABN/cFAAWHBPkFAAE39wUA"],"昌":[1000,"CAQEDQ0EBA0N4QfuCdkPAAE51w8AAe8B2Q8AATnXDwDRDYgFJwDlAXzZA7EBDgtSGTsFAc8EAAWKASG+ARtTAFMAiw/2BQFmAQCNBGWhDQABObsNAAH/BAALfiO+AR1nAEcAO5sDzRMAATfLEwABhwLdEwABN9sTAPkRsgUnAOUBfNkDswEOC04XPwUBqQUABYoBHb4BF1MAUwD3E8gGAWgBAJUEZ6kRAAE5yxEAAc0FAAl6J74BHWsARwA="],"明":[1000,"CgQEBBsSCg0EBASxEY4MtQkAATezCQABiwO1CQABObMJAAeTA70JAAE3uwkA/QfKBycA0QF6wQOtARINUhU7BQHPCgBNUm+KAkWTAg0KODJQMxo2HLYBJqsBDgEcAACcAQPYAQfEAQMpADwAJBYBGKsJlAsBFAFKgQRdQwAB/QQAeS71AY4B6wGWAtkBygO9AdsCTScUoAJs2AL0AbQBjAJApAIBnAHTDdwEAVzlA1svAAHjCQAJViGeAR1vAEsArQeuCicA1QF0sQOnAQ4NVhU7BwGfCAAJdiOmARtTAEMAywXKCfUGAAE58wYAAbUD9QYAATfzBgABuwP1BgABOfMGAA=="],"易":[1000,"CQQEDQ0ECgkfDfUH9gnpDwABOecPAAH3AekPAAE35w8AtQ2SBScA2QF2yQOrAQ4LThc/BQHdBAAFggEbtgEVSwBPAPMO9gUBYAEA6QNfxQ0AATnfDQABiwUACXIjsgEbYwA/ANUCcaUQAAE3kxEAvQQ4gQQAAR/2AdMBhgfFAr8EaR8akAJS4APUAfQC7gHBBnaVBAABH94BoQK2B5kD7wV5HxyoBIwBzAWuA6UHgAInAPkBerUDtwEWDU4RQwMqsQGSAZECvgG1AX8raiOOAiOrAQIAMB5WLxgyHMIBKocBDAUcWAXYAQfEAQMtADgARAolCkgYhAGeAXDyAcsKkgKeAVvSA7sBugSdAcMCMRsQ+AFSsAPUAcgC4gFdXokFYwoTVhU="],"昔":[1000,"CAsMBwcNDQQE2RjuCwAAXCGIATeYAT09GQ4fWwDbFwAfOMETAOED6QEAAGAjjAE5oAE/RR0CDz4PKwDjGwAfOq0XAJ8BwgUCFTobTwUBswXXAwABhgb7BBkCEzodUwUBswXLAwABhgbRAYUOAAt6JboBHWMARwAB/AYBZAEA/QNjgQwAATmXDADxCTrlAXzVA7MBDgtOFT8HAc8FAAeKARu6ARlTAFMAAfAGjQKfBQE5qw4AATqtDtQCATerDgABOA=="],"星":[1000,"CQQEDQ0LCwcLC9EHggr1DwABNfMPAAHnAfUPAAE38w8ArQ7uBCcA3QF83QOxAQ4LUhk7BQGlBAAJjgEZugEXTwBTAP8PxAUBaAEAjQRnwQ0AATfbDQAB1wQAC34hvgEdZwBHAOcE7wbJFwD9AawBAABcJZABO5gBQ0EdDh9bAPcbAKUEmAPxEADxAaIBAABYI5ABOZQBPz0dDh9fAIcVAJkIhgWBBRkCEzodTwUB8QbvAwC3BtAHzQR3DhFOEUME0gG7AbYEgQLDAksnEtQBcIwD2gIfX5UQAPkBqAEAAFwljAE7mAFBPR0OHV8A1xQA"],"春":[1000,"CgoMBAQEDQ8LDAvRC2cAB14hrgEdewBXAAHOBk0yzQNTMwCRCY4CeGGkA4MB9ANJ7QENBxuSASmuAWsPQ8oCSP4DoAKPAbIB1QHhBgE5twwAATq9DO4EATm/DAABOr0MrQIBObcMAAE63QmuAtUBcK0DoQEKBzIRKwMBkQUAB4YBH74BGVMAVwABpAbbAfAHBhVKGUcBRsUBigL5AsID0QK2BZUC9wNhHxKQA4QBnATGAtQC6gK0AfwCJbYB8QxpAABgI5ABOaQBPUEdDh9jAJsZAB843RQAlQPnAgAAYCOYATmkAUFFHQIPPg8rAOcbAB86jRcAZ6ADAABYIYwBNZQBO0EZDh9bAP8VAB846REA"],"是":[1000,"CQQEDQ0LBAsNGZEIjAr9DgABOfsOAAHXAf0OAAE3+w4AmQ3UBCcA4QF+2QOzAQ4LThc/BQGhBAAFigEbugEVUwBTAIcPugUBaAEAiQRn0QwAATXrDAAB1wQAC3ojwgEdYwBHAJcFNdUXAP0BqgEAAFwlkAE7nAFBQR8OH18AhxwA0Qw68QMAAZ8G7wM63QGaA/0FAI0CtAEAAGQnnAE9qAFHRR8OH2cA+woAywjyAY0FOwYVQhlPAEKDAaYCgwKGBNsBkwNPGxScAmrUAogCrAGaAo0Cb1xn9AGBAcwCP7ADFZUCAHgA5AIAkAMA7AICeQIBF2oNbmUBQ14ArgIAzgIAtgIAXwCqAgDKAy7KAm7uAcoBT5wB"],"昴":[1000,"DAkNGw0RCgQJDQ0EBIUDvAJwCIgDKPQDNoUCHg0ZngEvtgSlAeMCV/UB9ARlHQGTA4MDQ7EBRCBffmlLEc8B3AFwHjgkARwB1AKtFF7NAXTFA6kBDgtSFUMFAcMDAElCaeYBP+8BCQI0GkwjGh4YeiRzCgEcAABYA3wDeAEhACgAHBIBEgGKBO8IARoNcgNXEIIBF/ICKZYDG8cBAxMarAEe4AJYtAJiYSy5A8cCAhM2GUMDAf8BAl+CAa8BzgKXAd4Ec+MDIxcY6AIwwAN69AGMAWCgAQFUAcwC9wJYCg1GDTcDAZEBCgCiAQHTAQAnAAGMAskWOwE5rwcAATqPAmD1A183AAG7BwALvgE1qwEATwAB/gejB5oBAAl2IbIBG2MAPwABjAUBYgEA7QNhmQ4AATezDgCtDDjdAXbJA6kBEgtOFz8FAecDAAWGARuyARVLAE8AAf4EhQLZAwE5rxAAATqxEPIBATmvEAABOg=="],"昼":[1000,"CgwNEg0NBAQEBAuBFKQJeHOgA7kBiASBAZUCHwMTeg+2AWsnUYIDZPYDzgKHAfYB0wiHCAAHciOuARtjAEcAAYIGAWABAOkDX8kJAAE53wkAuwWSBgFMoQRfRwABowEASybBAW7RAd4B0QH2Ar8BlwJLHxDEAXDoAfIBfPgBKO4BAWYBpAGRDsMF1QFupQOhAQ4JOhEvBQG/BAAHggEfsgEZTwBPAAHYBbECxAXVAXbNA6kBEgtOGT8FAesCAAeCARe2ARNHAE8AAYAE1wGBCgE3pwsAATitC5oCATenCwABOKkOiAUBOfMQAAE69RDgAgE36xAAATj9Eu0KAABoJ6QBP6wBRU0fDh9fAJMbAB86hRYA"],"晋":[1000,"CgwLBAQMCwQEDQ3VAoAMhRUA9QGaAQAAWCGMATeYAT1BGwIPOg8rAKcZAPMBsQTlFwD5AZwBAABcI5ABNZwBPT0dCh9jAI8cAK0JpgW1AwABgQWzAwC1BoIFvQMAAYEFuwMAswz8A4QCKZgCb2hxImOGATmyAQRfKgJCQoIBZnw7MIkTGNEEdQ4TThNDApYBT+ICkwGjATMzDkRMpAHoAYMPpwftDwABN+sPAAGRAu0PAAE36w8AuQ26BScA4QF4xQOtAQ4LUhc/BQGxBQAHggEbsgEXTwBPAOsOzgYBYgEA7QNhxQ0AATfjDQABzwUAC3IjsgEbXwBDAA=="],"晓":[1000,"Cw0cDCALCgQEBA0J1R3OCRYNPgdDBtYBaYoFuQGmBoUBxwMbFxyMAzzEBboBqATkAaUBeusFpAICETYdPwMQbXTRAeQBtwHwApEBiQItOAc8AhkUKBxoaikyKQMv4QF0MSg7Fx0uLc4BF/IBHG8U2gNemgSiAuoB7gIT1AGVCl8AAGQZmAEnsAEtSRUADzYXJwPXELsBMza5DIwBEa0GAA8AJQELAbcDABEYDTUApQEALABMAhUAMAIZFBwYUIoBMVYtAA3/AVQRKCkBHwAnajeCAh3jAQD7AQCiAQCeASIyUAFEAa4ElwIAEssB/gGxAqIE0QHPAz8TGvwBQsQCngGwAboBRNwBBYABjQuQAQAAkAE3wAFNTSEOH1sA0xEAHzjdDQDnDo0CATnfBQABOu0FxgQBN+MFAAE45QWqBAE33wUAATjpAwDRAXKdA6UBDgtWEzsHAakJAgduH5oBFU8APwABxArvBWbNA2UzAAHnCgAJsgE1mwEARwABqAs="],"暂":[1000,"DgQEDQ0MBwoKChYMChAHgRegAgE3uw4AATi5DpkCATm7DgABOvUMrgTZAXbFA6sBDglOGTsFAbkEAAWGARmuARdPAE8AAdIFhwyXBQAHciO2ARtfAEMAAeAFAWABAO0DX+EMAAE5+wwAnwi2A5wBBLAEFsgFIoEDFAkb/gEr6gV1iwRHDhM6FR8DsQgvAAW2ASmfAQBLAAH4A6UDAJEB5AEGEzobTwUBqwEAAKoBAG8AYwABgAKNBWUAAHwvpAFDRR8OH1sA7woAHzrZBwCtAcADAACMATHAAUtNIQofWwCfDgAfOrUKAI8BpAEOEVYbVwg1Jh4tcosBggGbAX6PAS8xJQCrAVmHA4wBNBKcASRFBpsBRTQ0iAGYAYwBpgFwmAEhMoEX3wFGH6cBIJYBEZIDH7YDF88BBQsasAEghANY1AJgcSSlAe0CAACMATfAAU1NIwofXwCTCwABOIkHAPcEmAICCzYLJwMB8QEARy6dAZYBnQGyApEBgwI1Ixa0AVScAb4BNMQBAWIB6gLdCd0GAgW6ASWrAQBLAAGABLkDAA=="],"暑":[1000,"DA0NBAQMCgcEBA0NDZEIugMBYAEA8QNfxQwAATnfDAAB6QMACXYhtgEbYwA/AMkN7AQnAN0BcsEDpQEOCUYVNwUB0QMABYYBG7oBFUsAUwCTDIwD1Q4AATnTDgABqQHVDgABN9MOAL8FxgeZDQDtAZIBAABUIYQBMZQBOz0bAg8+DScAnxEAiwO1AekXAPUBkAEAAJwBNdABTVUjDh9bAI8cAL0K1gPdBBcCETYZQwUB9wLbAwCzBN4FlRAAATmTEAABmwGVEAABN5MQAKEO4AMnANUBdMEDqQEOCUoVNwUBjQMABYYBG7IBFUsATwD7D6IEAWABAO0DX8kOAAE35w4AAcsDAAl2IbIBG18APwDhE5wB2QPBARoNXgNHDP4D0QHKCJkCjgmzAfcENw8ewARa3AjuAYAI0AI="],"暗":[1000,"DQsMDBUKCgQEBAQEDQnlEaYNgAILmAJBZFUeT4IBNboBAV8kDkSCAYoBRzCFCsUDChFGFT8AakXKAqkBqwE/PwA0OmCSAVCUARk+pwgH7AEhhAJZWF0iUXYvqgEEVyYGMkJqUmQvKD+RBNUDWb0GANEBeJUDmwESC0ITQwUBswUAB8IBK6cBAEsAAfgF+wYAAeEFAAu2ASmjAQBHAAHSBp0NiAMAAJABN8wBS1ElDh9bAMcRAB86vQ0AXfIEAACQATfMAU1VIw4fXwCrDwAfOp0LANUBvQoBN7sKAAE4yQq8AgE5uwoAATqLBjUBOeMFAAE66QW6BAE33wUAATjlBaIEATfjBQABOKEEAM0Bcp0DowEOC1IVOwUBpwkCB24fngEXSwA/AAHCCqMGZs0DZTMAAeMKAAuyATWbAQBHAAGmCw=="],"曲":[1000,"BgcHDQ0EBJUKkA3VBB0GFTodTwUBpwy/AwCNB4AN3QQdAhU+HU8FAacMxwMAvw64CQFmAQD5A2WZEwABN78TAAHnCQANaieyAR1nAEcA+RX0CicA4QF6wQOtAQ4NUhU7BwG7CQIHfiGyARtTAEsAoxTOAc0VAAE3yxUAAZ4FzRUAATnLFQA="],"更":[1000,"Bw4NDQQEDA/lCNwDsAF5tASfAdQFWbwGI7EDAAUXjgEXqgFxG1O6BB6uB4QBugWCAtMB2AGbA4gGAWIBAO0DYcUPAAE53w8AAZcFAAd2I7IBG18AQwC1EZoGJwDZAXbJA6sBDgtOFzsFAfUEAAWGARuyARVPAE8A1w+qAeERAAE33xEAB+4C6REAATfnEQCXBYAF7RUAlQKqAQAAaCWcATuwAUFJHQYPOg8rAOsaAPULONUDAAHZBQCLAVb7AeoB1wHGA7MB3gWFAZ8ELRMY+ANSgAW4AdAC4AGEAZQCAawB"],"替":[1000,"DAwEBA0NEBAMCgoKCt0IogiIAgW8Aj+YAVUMV14/ngERYx4eNIYBaKoBXk8gG8MF0Q8AATfPDwABgQLRDwABN88PAO0MoAUnAN0BeMkDrQEOC1IXPwUBhQUAB4IBG7IBFU8ATwC7DqAGAWIBAO0DYaUNAAE5vw0AAaUFAAtyI7IBG2MAQwAlzg65BBcCET4dPwMGiwEe+wFq2wHyAbsBrgOdAdMCPyccrAJewALeAYABiAIUtgLlDLQB0QQXAhM+Gz8DBo8BHvEBas0B+gGpAboDiQHfAjUnHrQCUMgCxgF89AEQqgL9AtUCVFewAn+EA1HNARUBFXYRmgFlJ0+WAlreAvoBU8AB0xSOAqEJANEBiAEAAIQBM7ABSU0jDh1bAOMMAOENOKEJAN0BjgEAAIgBNcABTUkjDh1bAP8MAMcOvwHNCQDZAYwBAACIATe8AUlNIw4fWwCnDQD1DTrtCQDlAZIBAACMATfAAU9RIw4fWwDfDQA="],"最":[1000,"DQ0PDQQHBAwNDQQEBAS1EqQFVI8BrALJAZwDjQHoA1uVAh8DFaICIV+vAc4CTOYD0AG2ArgCU+oBkQYW6QF0mQOrAQ4PQg1DAW6lAYoDpQLeBOUBqwNLHxrAAlzEA4QCpAK0AkWoAcMXoQSMAQbQAxjQBCCgBSrhAhYJHb4CN6YHjwGXBV0OET4VHwOpBfYHAaUGqwMpAdAGlQuNCAIHugEtpwEASwABxAi1AwDVCuEBATn3CQAjOuUKjgMAAFwlkAE7mAFDRR0GDz4PKwCfHAAjOPEXAJsPdgAJdiG2ARljAD8AAeIEAWIBAPEDYcENAAE52w0A7Qs62QF4yQOtAQ4LUhc/BQGxAwAFhgEZsgEVSwBLAAHIBM0BwQMBN4sPAAE4tQWlBQE5gwcAATqFB+4BATeDBwABON0QnAUBOYsPAAE6"],"月":[1000,"BRsSBAQEiRXwCycA3QGAAdUDtwESC04XPwMBowoAUVJ3lgJHowINCjwyWDMaNh6yASirAQ4BHAAAmAEF2AEFwAEDKQA4ACgYARbjDegKARIBTqkEX08AAfEEAHUm7QF+6QGCAtcBsgO/AcsCSyMQ/AFurAL0AZgBigI4ngIBlgHVAfQE+Q0AATn3DQABgwP5DQABOfcNAAuRA4EOAAE5/w0A"],"有":[1000,"BwwPCgQEBBupAdYK2RYAlQKsAQAAZCWgATuwAUNFHwIPPg8rAM8bAMkKjAOJBWEKET4TTwFuiwHaAqcC0gOXAtYE8wH3AlcjFqACbtgDmgLoArgCgAK8AgOXBAHpCAAFWiGqARt3AFMAAfQInQF+8QJDlwK3Ap0OAAE3mw4AAfACnQ4AATmbDgABtQSdDgABOZsOAPkLqgUrAN0BgAHhA7cBEg1aG0MFAbEGAE1Oc4YCRZMCCwo6IlYvGjIcmgEomwEOARoAAIQBA7wBBaQBAyUANAAgFAEW"],"期":[1000,"DQoKBwcLDAQEBAQEGhChAdgKjQ0ApQGIAQAAaDWMAUk1HwofVwDTDwBfwwbBDQC9AZgBAAB4O5wBUT0hDh9XAMMQANUC5Am1BBkCETYZQwUBgQmzAwClB84JwQQbAhM2GUsFAf0ItwMA1wUvuQR1Dg9OFUMEsgGVAeoDzwGLAj8rEqgBYLwCpgLhBZQBhAIZrAJbeGUOXXY7rgEDXyYKOl54fmxHKssE1gWJBwABOYcHAAPtAZkHAAE3lwcA0Q6oBsEHAAE5vwcAB/0C6QcAATfnBwABjQPBBwABN78HANUFtgcnANEBdr0DqQEuHXMNAc0KAEtKb+4BQfsBCwo2HlInGCoakgEkhwEMARwAAHgDnAEDkAEDHQAwACQUARbDB5QLARQBRvEDWUMAAY8FAI0BNqMCugGVAoYD9wHXAmMrEowCkAH8Ac4CTPACAcIB"],"木":[1000,"BA4LCwvBEcoJdKMB5AKhArQD7wHoA7cBgQI7DxeKAQvmAW03VbYCduYDzgLWArYDb44CYxWWAfMBlgSvA/IF5QLrA4UBKxTcApIBsASIA5QDrgNt1AGxBACZArgDAhM6HVMFAaUNAAt2KbIBH18AWwAB1A7FDKUCAABoJ6QBPawBR00dDh9jAM8bAB86wRYA"],"未":[1000,"BQsMCwoOmQH+BuEWAJUCrgEAAGgloAE9rAFDSR8KH2MA3xsAqQLiA5ESAI0CpgEAAGAlmAE3rAFDRR0GDzoPKwDzFgDRCbYD9QQfBhM6HU8FAacNAA12J7IBHVcAWwDnAbAIsQQAAR+CAp8C3gfLA68FlwEjGsgCcKgEqAKgA84C2QakAXR37ALRAbgDqQHsA3/1ASMHF4oBDc4Bby9VtgJW8gP+Ae4C0gJ30gE="],"末":[1000,"BQsLCwoO7QL8BtkTAJUCrAEAAGQlnAE7qAFBSR8OH18AyxgA6wHUA9EWAJUCrgEAAGglnAE7sAFFSR0OHWMAyxsAkQzAA/UEHwYTOh1PBQGnDQANdieyAR1XAFsA5wGuCKUEAAEd+gGjAtIHzQOvBZcBHxjEAnCkBKwCnAPSAtkGogF0e+gC1wG4A7MB6AODAfkBJwsVggENzgFpL1W2AlryA4YC6gLYAnvWAQ=="],"本":[1000,"BQ4KCwsLyRHaCXiTAegCgQK4A9kB4AOlAfUBNQcXjgEL5gFtN1WuAm7aA7gC4gKSA3PwAX8T4gHbAsYHswTbBbcBJxLYAooBpATsAogDmANpyAHFBADJAqoDBhdCH18FAa0NAAtyH64BGWMAWwAB1A7NBpsJAABYJ4gBP5QBQz0fDh9bAPMOAB862QoApQe+CAAAaCmcAUGoAUlJHw4fXwCjGgAjOrEVAA=="],"朱":[1000,"BgsLCg4LC5kBtgbhFgCVAq4BAABoJ6ABO6wBRUkdCh9jAN8bAJkMpgf1BB8GEzodTwUBpw0ADXYnsgEdVwBbAN8B6AetBAABH4YClwLmB7cDqwWPAR8ayAJqqASeAqQDwALNBp4BeHPoAscBwAOjAewDd/kBIwsVhgEPxgFpJ1W+AlT6A/IB9gLGAnvKAe8J1gP5DQCRAqgBAABkI5gBOagBQ00dDh9jAL8TAA2OA4kFWw4TShVDAKYB1QHqA7kCrwJlLxCwAYwBnAKKAw=="],"李":[1000,"CAsZBAsLCw8P7Rq0BAAAYCGIATmcAT9FHw4dWwCrHAAbOPkXAL8GoAECFT4XPwMBowMATVJx/gFBiwIJBjQmTi8aLhiWASaXAQwBHAAAhAEDuAEFpAEDIQAoACAOARIB6AO9CMABATm3DwAfOvUTjAYAAFwhkAE5nAE/QR8OH1cAxxsAGzqJFwDzBZQCAhM6HVMHAckFAAVyG64BFV8AUwAB1gbFAs0CvgGNAcoE6wHiBbkBqwNBGxqwAk6gBNABrAPqAZEBdK0EANUBAHRL8AKBAbwDZdQDSdkBFwMXhgENrgFrK1XOATSCA37SApoBjgK4AV9s6QLbBOkBcJEDuwEWCUYJQwFmG6YCN7oCLYMBESMQSCC0AVCkAVQxIg=="],"条":[1000,"CAsNDRgODg0EuRjaBQAAYCOUATugAUFFGw4fYwCTGAAjONETAMcJ6QESDT4PQwaKAVGOA6EB5gOJAZMCLR8WzAFM6ALIAZwC1AFRXKkLReQCIcgDc+QBgwEseV5VvgEVdyQqPKIBfsIBes4BbGMsY44DCil7BwGVBQBNVmuSAj2XAgsKMCZMNxgyFqYBJKcBDAEcAACYAQXMAQW4AQUhADAAJBABFAHgBdkFjAW5AoYBxQPXARYPSglPA7YDpwLaC88C4wcvExyoBEK8B9gB0AWqAskBuAGPCjusAXukBKsBuAVnmAYzlQMHAReaARWyAXcjV5IEKPoGoAGSBZQCywHaAdEG4AEKDz4NUwKuAXXqA+UBzgSzAcMCNxsQ5AFOsAPeAdgChAJlgAGZC+sBATnLDABlOg=="],"来":[1000,"BwsMCwoODAuVAYIG8RYAmQKsAQAAaCWgATusAUVFHQ4fXwDvGwCNAYYFwRQAlQKqAQAAZCWYATusAUFFHwIPPg8rAK8ZAPEKjgP1BB8GEzodTwUBpw0ADXYnsgEdVwBbAN8BrgelBAABHYoCiwLiB50DnwWFASMawAJkqASOAqQDrgLNBpQBdGfwArUBvAOTAfADafUBHQcXggENygFtJ1O6Akz+A+AB9gKuAn+8AesKiASQAi20Andwex5pigE/xgEEYy4CRk6MAW6GATs40Q8Q2QR5DhFSE0MCngFbggOlAbcBNy8QVFK8AfoB"],"板":[1000,"CQ0NEBAEDAsKCskdwAs2GXMWtgERrgMZsgMN/gIDiwEECxq8ARrMA1TsA2blATLPB50FXI8CnAPxAtwE5wGBA0EDGaYBIc4BdxdR1gJq2gPIApICyANDqgLpBRj5AX6tA7sBEhFGDUMDUrUBjgLPArIDowKKBeUBywNPGxjQA4IB1ATuAtACwgNJ+AHHCrgDAUiBBFtDAAHZAwCFAS6xAqIBtwLmAqECswJ1KxDcAaoBzAGAAziSAwG8AQHaA+0MowMBOa8KAAE6nwcl4AEn/AFlXGUaVW4vmgEATyYCOEZ2ZnA3KsEBsAUCFTodUwUBvQ0ACWYhngEbTwBXAAHcDpkDjQRuiwL2A8EDhwOvATMYpAF68AGqAqABwgIxoAHBAwD9AZYBAACAATmsAU9FIwofXwDTCwAfOKUIAA=="],"果":[1000,"CAwKDgcNDQQEoQHeBIUXAJECpgEAAGAjmAE5rAFDSR0GDzoPKwDvGwCRCjq5BAABIZIC5wHeB9sCjwVrGxi4AlSQBOQBnAOCApEHgAF4WegCmwG0A33cA1vlARkHFX4PvgFpK1OqAkTmA8oB9gKMAoMBpgHXA8gH2QMAAYcNAgvGATW3AQBTAMcIyg0BYgEA6QNh1Q4AATfzDgABxQUACW4jsgEbXwBDALURyAYnANkBcrkDpQEOCUoVMwUBhQUAB4IBIbIBGU8ATwCbD94D1RAAATfTEAABkwLVEAABOdMQAA=="],"染":[1000,"CicLCwQPIgsKDQvBA+QHOAAsCC0aJBA0HmQ4vAFqvAK6Af0BkAE1CzInhgFvmgF5jgFxZlEPESIhMkMBGwAbSDNIQQszAC+mAUGnAQBCAGooGyAgYhp8PxBOFGcEASQAAFQAZABppAX0ARKkAiGMAUUET1o/ogEVZxgiPsoBdmsilwLbAfgBBqACK3RJEk1yObIBCWMgDjyaAXZbIsUJE6kMAAE5gwwAlQTgAp0FGQYZQhtHAwaZAXKdAp4C9QGeBMUBswNBHxjIAliAA+gBvAGKAiSaAoEGlwErAOEBeJUDowEOCT4RLwMBwQIADRgLIQBlABwANAANABQCIAYNDBwUUG4tRikADc8BUBEsKQEdAEGCAj+bAgDDAQCeAQCWASIqUgFEuxShA4UXAIkCpgEAAGAlnAE3oAFDSR0OH2MA2xsAlQo60QQAAR+WAtsB8ge9Ao8FXxsYtAJOlATOAZwD7gHdBnioAWmgBKcBiAVxvQIZBxWGARHGAXEnWbYCPvYDuAH+AvQBhwGcAa8D+gGFBRsCEzodUwMBqwYAB3odugEVXwBXAA=="],"柱":[1000,"CQsLCwwECgoLDIEN5AmVDAD1AaABAABcI4wBN5gBPz0dCh9jALMQAHmNBLkKAPUBnAEAAFQjjAE3lAE9QRsKH18A0w4AuwKFBckNAPUBngEAAFwjkAE3mAE/PRsOH1sA7xEAwQT6DbwCCYADT7QBbQhrck/CARF3JCJCkgGCAcIBdmcq5QKtA/UDAAGhCvMDALMS9AnhCADVAZgBAACEATm0AVFBIw4fVwCjDAC9BDjdAwABH3aLApYEvwOXA6sBLxaoAXr4AagCrAHCAkWKBd0EHQIVOh1TBQGzDQALah+iARdXAF8AzQOOCfQBJ4wCaWBpJll+NaoBBlcqADpCeF5yMy4="],"标":[1000,"CRYNDQwLDAsKCpEWXgBJUnP6AUP/AQkCMiZOKxgmGJYBJJsBDAEaAAB8A6wBA6ABAyEALAAgEgEQAZIH0QMA0wO/Ag4POhFLAFZhggLhAdIC1QHXAVMjFIQBbNABigKMAY4CIWzJCSe8Alv8AskBqAG3AQSVAXJZvgEJczIOUl6uAYoBsAGeAaQBS0jBA7YDAABcJZgBPaABQ0EdAg8+DysAuxEAHzj1DABF+gQAAFgjhAE1mAE/PRsOH1sAiw4AHzj5CQDjDuUD6AEn+AFpWGcaVXYxogECUygAOD52XnIzLNEBoAUCFTodUwUBuQ0AC2ofngEZUwBbAAHWDpkDgwRmjQLaA8MD+wKxAS8WlAF61AGuApABxgIpoAHRAwCRApoBAACEATu0AVFFJQofWwCnCwAfOt0HAA=="],"栏":[1000,"CQsLDAwLDAsKCqkbyAEAAGAlkAE5pAFDQR0OH18A6xMAHzilDwAF5AUAAFgjiAE1mAFBPRsKH18Aiw4AHzrxCQDdBNQHChFOFUMAlgGFAfIC+wG7AVkzDjRMdMgBbNwBKWj7CR2QAi+4Ant8fxZrdkG6AQNjLApIXpgBhgGOAUs4tQ35AgAAWCOMATeUAT9BGw4fWwD/EAAfOuEMAIMQb/QBKZgCb2RtGlt2OaoBBFcmAj5KggFuej8uyQGwBQIVOh1TBQG9DQAJZiGeARtPAFcAAdwOjQONBGaJAuIDwQP3Aq8BMxacAXzgAaoClAHCAi2eAb0DALkClgEAAIABOawBT0EjDh9XAMsLAB84mQgA"],"校":[1000,"Cg4QDAsMCwwLCgrpEJYGYKMB3AL1AdwDswG8BHe5AiUHF4oBC74BYy9NhgNSygT0AYYD6gJnhAKxCwQOEUoXSwQuS4IBtQGCAsEBsgPFAaIFvQHnA1MjHvADhgH0BI4C1AKMApgB+AEZcBHGAsgCK4gDgQGwAYkBEHt2T74BDXMsHlKeAaoB1gGgAW88kwJRDhFKEUcCrgGtAeID/QGbAlErEqgBcrgC1AJZugHpAdgDlAIXrAJZdGkaX4YBPcIBAWMqBjpKenJqPyqpCcsBAABcJYwBN5gBQUEbDh9bAPcQAB84zQwAsxD9AewBIYACX2BjHlNyNaIBAlMkAjZCdGpsNyj5Ae4EAhU6HVMFAb0NAAlqIaIBG08AWwAB3A6dA4cEaosC9gPFA4sDrwEvFpwBeugBrAKgAcYCLaAB0QMA9QGSAQAAfDesAU1FIw4fWwC/CwAfOpUIAA=="],"梅":[1000,"DR8WDAsKDQoLBAsLCgqRGP4I5QF2jQOrAS4ZewkKowIqlwNCiQJqmQFLJVoxggIjkwEAACwSQCMWJhaWASJjDAUcPAGUAQWMAQElACwARAgdDkQiWPoBNM4DEd4C7wUAiwEAMQ4KQybBATLfATrfATLNARtNIQCfAV+XA3ooFIQBIjkMb0sgSjzSATz0ATj6ASTgAQlU3QOzBdQBG+QBTVRTHkdqKZIBAEckAiw+XFJYLyBhzAP0ARvkAVksW1ZBogELVyIGKkZYVlIvHr0JjQUAAGw1lAFLNR8OH1MA6w4AATr1CwCLBogLCg86D0sCYnWqAvEB8gLVAd8BSycQgAFW3AH2AaQBjgItetEM7wYAAHA1lAFPNR8KH1cA2xEAHzj9DgABhgcAAFgjhAE3lAE/ORsKH18Anw0AATr5CAAxkQIBN88IAAE4uwiHAfQBL+gBdShvWkmeAQtXKAIyPnRiaDMq3QGiBQIVOh1TBQG9DQAJZiGeARtPAFcAAdwOmQONBGqJAt4DwQP7Aq8BLxaYAXzgAaoCmAHCAi2eAb0DAIUCigEAAHQzoAFNPR8OH1cAjwsAHziJCAA="],"正":[1000,"BQsECwsHyQLYC6EUAKECtAEAAGQnpAE9sAFHSR0OH18ArxkArQs4/QMAAfkL+wMAlw0W/RYApQK2AQAAaCekAT+0AUdNHw4fYwCXHADdDuIG+QUAlQKuAQAAZCWcAT2sAUVJHQ4fYwCLCwC7CqYCjQUbAhM+HU8HAdEH9wMA"],"此":[1000,"BiILBwcLDKkSjg3lBB8CEz4dSwUBkwsAHTgbUQDlAQBIAGwCHQIgADAMFQ4YFjheRHwdPi0AEbsCYBVALQEfADGGAT/CAh+bAgC3AgC6AQDOASZSYAFSlQieCeEDzwEaD04FSw72AUeaBGXfARkXGqgBQpQD1AHPFXKxBBsCETYZRwUBxwirAzf1BeIM2QQdAhM6HU8FAaELxwM1/QGKB6ECAPEBygEAAFgriAFFjAFNNSEKH18AwwYAzwrTBowBCswDKswENpwFRNkCJA0ZmgJL6gbJAYcFgwEiJ0cJ"],"步":[1000,"BwsLBwcMDw3VEtAGAhM2HVMFAdMDAAuCASnCAR9bADMAAfoE4QmABQAAaCWcATmsAUNJHQ4fYwCTCwABOIEGANMKsgECETYZRwUBlwS/AwAB5AS5DIABAhU+G08HAasF2wMAAf4F0QyvBAAAaCWYATuoAUFJHQYPOg8rAI8cAB84pRcAmQPhAhYRUgdPBroC2wGqBZkC/gWpAeIGU+sDEwsesAMymAaGAbgF0AHUBLgC7QHgAdcKYw4NPhFHBHpP5gKlAboDkwH7ATUbGKwBULgC1AHsAdgBRVw="],"武":[1000,"CAsLHgwHBw0LkQGGCY0XAJECqgEAAGQloAE5qAFDSR0OHWMA+xsA3QLcAs0HAPkBpAEAAFwljAE3nAFBQRsOH18A9wsAqQ2mAvUEHwIROh9LBQbZASSjA4wB9wKgArMC8QFnLBUwAh0aMCiMAYwBNUAtA1vTAmRbJGkzGUYftgEFvgEkqgE6Px6mApIB4gL8ArIBvgM++AOdBbwBhAIAsAI5hAFRAFNmO6oBDWceFjBuXooBVEcegw2bBMEEFwITMhlHAwHnBr8DG9MFigaZBBcCETIXQwUB0QWbAxOHAyicAQj0AyD4BCzYBTj9AhwJGb4CQ9YHrwHPBW8OEToZIwOJCLoGhQMA3QGiAQAATCWAATeEAUE5Gw4fWwD7BgA="],"死":[1000,"ByEKDAQMEAuhFdQLABUAKwENAcEJAB04GV0AnQIAUACAAQAlAiACMAoVECQcYKIBNWAxAA2rAmATQC8BHwAvhgE91gIduwIA3wIAvgEA2gEmVl4BUgHUCrsGBFK5AdoC9QL+A8sCwwJ5IxTIAYgBuALWAsQB5AIhoAG9F+kDDhVODVsIhgKTAdoE4QGrAkEnGoABRJgCuAGIAtgBbXLDCzkBN/cGAB04qwKPApwCEbwCVYABZxZffj/CAQVjKgY6VnaGAWhTJs0HngL5AX6pA7sBEhFCC0cFPsEB9gHhAqoDrQKaBe8B7wNNGxj0A4AB2AT6ArgC1gM5igL1DdwEAABoJ6ABPbABRU0fDh9jAKccACM6oRcA"],"殃":[1000,"CQoPEQ4KChEEDJkLngXFEACZAYYBAABkNYABRzEhDh9XAOcSAJkCvgUBWMEDV/EGAMEBes0DnwESDVITSwUBxQSrAwAB3AS/BwAB2wSbAwCpBYgIvQQbAhM6HU8FAesEAL0BlgHfAvICrwKmBesBjwRNHxqgA2CMBPgBnAKiAnDGAgGwAYUDuQIsa4gC3QHgA78B4QJFARWmARO6AWUTZ84BSKYCzgG6AeYBauYBF17LFOYG4QgA8QGUAQAAmAE3zAFRVSMOH1sA+wwA2QM6xQMAASFekwLCA9UD8wK7AS8WkAGCAcgBuAKIAdICwQTZASsA2QF0iQOrARIPPgtDBSqvAaoB3QK2AsEC9gOVAv8CaScYlAJ2+AKoAuwB0gJ86gLbA7gB/QUAATWXBgCbAc8B+AERnAJLdFkKVWo3ogEDWyIGMlpofl5HJA=="],"段":[1000,"CyAQBA4OBA0LCwsJqRaIDNkBdJUDoQEqFWMFAbUCAA8QDSEAQQAQACgADQAsACkEEAA4BBECJQAVAUgROCUBHQA95gE9/wEAnwEAkgEAigEkIkwBQAG4A+cGFAFI+QNbQwABqQEAOS6TAZIBmwGmAosB9wEzHxSYAVKQAbYBKLoBAVQBqgHVCAABN9sGAAE4iwH7BVyjAeAC8wHcA60BvARzuQIjAxWSAQ3KAWkvU4YDUsIE8AH+AugCY4gClQcOgQJ8pQO7ARIPRgtHA6oB1QHCBNcC7gbzAesEPxca6AWIAYQH4AOtAcACkQEAATezCgAjOGHMBRYNOgVDCIoBE8oCKc4CI48BDSMcbCbcAWLYAWhdNL8KuwqcAQy0BDbMBU75AioNF+YBQcoFtwGDBHUeKUcLuQiuBgAAVB+AATeQAT01GQofXwDvBwABOuUDANEB9gMAAFQhfDWMATs5Gw4fWwDnBwABOuUDAEPCAhYXewkB4wsCC7IBNcMBADsAAc4N"],"母":[1000,"BxYhCwsEDAzhCvoLiwEALQwOWT6BAkqnAk6tAk6NAidnIQCnAWe7A4ABLBSEASY9DHdLLF5YkgJYwAJMwgI4pAINavkOdYkCjAG5A8cBGgtWFUsFDtkCMocEVukCggHfAV8xckG2AifXAQAAMCZIMxY+HuYBLJ8BEAkaaAP0AQnYAQU5ADwASBApEEgibN4BRPACNPYDEbgC8QTDCAAAVCN8N4gBPTUdDh9bAPsWAAE6gRMAyQKcBgAAVCV8O4wBPzkbCh9fAOMcAB84+RgAjwLsBAE30w8AATj5A98FrAIf3AJtkAF5Amt6SboBB2sqDkZykgGuAYYBXzBZ8gSoAhvUAmOYAXUCaXZHtgELbygKQnaOAa4BggFfLg=="],"比":[1000,"BggKDgsMIrkJ6gwGGUYdUwcBO8cDAAF4ASIjpQx8EMQDQMQEWLECMA0VeiuCA4cB7gOdAZ8CVc0Btg1xIQGvC5cDV9EBXDBHGm9WRy8RzwL2AXwoSC4BJgHuCv0HqQMAAGApjAFDlAFHPSEOH18AowgAATrhAwCZE2QaD04DRw6mAlf2BIEBgwIhFxiIATTAApAByAKsAZEBVs8E1AICEzodTwUB3woAIUgdZQC9AgBcAIwBACkCIAQ0DBkOGBZAWkh4HUItABW1AmAVSC0BHwAxlgFB6gIfxwIA8wIAygEA5gEmXmABWAH+Cw=="],"气":[1000,"BQsLDAQe0RmeDAAAYCGUATekAUFJHw4fXwCTFQA9OuUPAAlpAABcIZABN5wBPUEbDh9bAIsSAB842Q0AjwnKAw4RThVDAuYBmQKGBaMDkwOLASsQqAF0wAK6AowC5gJRtgG1D8EGATffEQAjOIUPAOkBfMUDqwESC1IPNwMGaxzfAWjDAdABhwGpARUwBSwKERAkJjxeGTgxARP3AVwzLEsbIT4/lgILowEclgIuzgK+AZ4BjgI2ygIBtgE="],"水":[1000,"BRkEDw8NvRHKDAHbCwBRUneSAkefAg0GPDJUNxw2Hq4BJqsBEAEaAACYAQPUAQe8AQMpADgAKBQBFAGgDO0EHwITNhvbEPkD+QgAATnTCACVBzorAPEBfKkDtwESDUILQwNawwHeAvcCxgTBArsDcSMWsAKEAagD3gKEAowDjQnsA1j5AdgC9wLEA48ChAS9AY0CPxMVkgEL0gFzM1H+AWiSA/gBvgLCAt4BqANDmAKlCCepBK8BEg0+DUcEhgE35gKHAZYDhQHPATUjFogBUKQCzAH4AcgB"],"求":[1000,"BwsMDAsNDxnpAZ4CkAEckAR0lAWaAdkCVBUTugFf4gSVArcDrwEOK0MToQ6yDIgCBMACNZQBUwhVYkOuARNnHBoyfmSaAVZPHt8N8QOwAiPoAm+YAX0GbXpLxgEHbywSSHqUAaoBigFfNNUV0gIAAGAlkAE3pAFBRR8KH2MAqxsAHzrdFgCNBLUCEg0+D0cGdi2uAmvWAmmrASsjFmxG3AGyAbwBrgE5PusGBmDNAdgCqQLEA88B/AOJAYECLQsTkgEP0gF7K1X2AVKSA8oBtgKGAuYB4gJH6gFF/QcAU1Z1jgJHmwILCjoqVDcaMh6uASqjAQwBGgAAkAEBzAEHuAEDKQA4ACgSARYBnAztBB0CEzobSwU="],"没":[1000,"CSEEEA8OBCsMDJkVngzhAXidA6MBJhdrBQG5AgAPGA0tAHkAIABIAhEANAApAhQCOAYVAiUAGQNQEzglASEAKW478gEdzwEA0wEAngEAmgEiLlIBRgG+A8kBAAE52wcAATrvARQBSokEXUMAAaMBAEE2pQG2AasB7gKbAbcCORsS3AFc1AHOAUDSAQFaAaYBVZMGdKsBpAPzAbQEoQGgBV/1Ah0DFaIBEdIBdTNb2gI2tgSWAboD3AG2ArICW9IBrQkWmQKEAbkDyQESD0oLRwPGAdsBjgXbAr4H7wGTBTkXGJgGiAHwB+IDxQHGAs0BAAE3iw4AIzi/B+cCLAAsCiEgGBQoJEA8bHC0Ab4BjAKkAskB0AFBBzJNggHBAYYBywF2uwFSjQETHxozJmcFJQQpMEdATSxhB0MCS7IBW48BAEYAejATOCRqDLgBJn4vDioQZg4/AgEoAABIAFwA7wGWBpACCcACSYwBXQJbbj+yAQlnIBY2cm6SAWRHJI0C1gOkAgPoAkGkAV8MYWZJugERcyAiOJoBdK4BZlMm"],"泄":[1000,"CggLCwsLBAsqDAzBD6AMBhU6G08FAUWzAwABeAEizQJXaR8B4wsdAIMBbccDhAEoFnQyMQhPRQHkC5EQiAECDSoXPwMBhQoACWYflgEZSwBTAAGQC+sBDwINLhc7AwG9CgAJZh+WARlLAFMAAcgL1QnVCwAAWCWMATeYAUE9HQ4fXwCPEAABOtULAFeiAwE39wQAATjxCIwGAABMI3Q7eEExHQ4fVwCXFQAfOvERAM8X9wQoACgKHSAYFigsRFqQAbQB6AG6Ar0B+AFBBSZLWrsBWscBUrUBOo0BDx8OMR5jBScAKThJPE0wYwdFAkmuAVuPAQBCAHYuEzgkaAy6ASaAASsOJhBiDj8CASgAAEQAWADLAZQGgAIJqAJBeFUKU3I7rgEFYyASMl5gdlg/IrkC3gOUAg28AkmAAV0KW3Y7ugEHZyQWNmZqfmBDJA=="],"法":[1000,"CRgJBw0LCysMDJkW6AQOE3YRYxKFAQxiP6oClQHeApEB6gJ/owErAxj1AQAOZ3Z3TxHjAZQCAABsECUMaCbwAZAB6AGyAbABrgEtQtsG+wS4AQKIBQ64Bhq9Aw4BHaICLdIHhwH7BEmxCuwNAhM+HU8FAdcG1wMAAaoH6QSxCeQCQ6wDqQHIAakBEI8BelvSAQl7MBpKdp4BngGeAbYBkAFXPo0F5gMAAGAnmAE7qAFFQR0OH18AvxQAHzjlDwBZigUAAFwjkAE5oAFBQR0OH18A4xAAHzqpDADLFNMGLAAsCiEgGBQoJDxAaHS0AcYBjAKuAsUB3AFBBzJPeskBggHTAXLBAVaTAQ8jGjMmaQUnACc0R0BPMGEHQwJLsgFbkwEAQgB6Lhc6JGgMugEmfjMOJhBmDkMCASgAAEgAXADbAZgGjAIFvAJBiAFbAFduP7IBC2MiFjJ2aooBXEci7QLSA5gCC8gCR5ABYQZdckG6AQlnIho4dnCSAWRHJg=="],"注":[1000,"CAsLCwwEDAwr6QreCfUNAPkBqAEAAFwljAE7nAFBPRsOH18AmxIAG40EsQ0A6QGgAQAAWCOEATeUAT85GwofXwCzEQDvAYMF6Q8AgQKsAQAAXCWUATucAUNBHw4fXwCjFACpBfoNtAIP+AJXsAFvDGtmS7YBE3ckIkKeAYgBxgF6Yy6VA7sD4QMAAZcK3wMAmw7ADZgCA9QCQ6ABXQhdZkW2ARFrHh44igFwqgFkTySHArUDkAIDxAJDkAFZBFlqQ64BDWcgGjR6bJoBXk8ioQKNBjAAKAwlHhgUKCRAQGhytAHCAZACqgLFAdgBQQkyTX7FAYIBzwFyvQFWkQEPIRozJmcFJwAnNEVESyhfA0ECR7YBXZMBAEoAfi4TOCRoELABKnozECIQZg4/AgEmAABIAFgA"],"泰":[1000,"CgwOCwwKCwwLGQzpFPYGeFecA3PwA0HdAQsDG44BKaoBZQ9DvgJG9gOIApcBogGDApAGEi+LAQBOuwGiAukC1gPBAroFiwLvA18jFpADfKwEvALoAt4CyAHqAjGyAdUMdQAAWCGQATOcAT09GwofXwC3GQAfOo0VANkC/QIAAGAjlAE5oAE/RR0CDz4PKwDrGwAfOqEXAGeiAwAAjAE1zAFPUSEKH18A9xUAHzrxEQC1AqEFEg1SDz8KlgEvwgJZkwEhLxJIPLwBsgFZWvsDjQKsAyGQBG+IAnk4cV5PtgETax4+MooCkAHuAqAB0wFIywz1AYgBFswDVsQEcrUCPhEVogFH/gPJAfcCgwEGJT8R3QveBgYVPhdDBQGTBQBJSmfuATf7AQsCMB5CJxYmFIYBIocBCgEcAABwA5wBBYgBAx0AKAAgEAEQAeQFlwa9AfwBC5wCQ2hVGk96M7IBAV8kAi5KXGZUOx4="],"泽":[1000,"CQsLCw4MBCoMDO0VzgYCEzYbRwMBjwcAB3IdqgEVVwBXAAGaCMEJgQMAAGAllAE9nAFDQR8OH1sAvxQAHzr9DwBL2gMAAFQhgAE3kAE9PRsOH1sAjw8AHzqVCwCbCZoHhAGLAbwDxwHIBIEBsAVJ9QIRAxWGARGmAWcjTd4DOPYFtAGWBKoCmwHoAbEKFI0CeJ0DuQEeF4MBA7YCkQL2COsCwwZJFxikBXLEB5QD1QGIAl0AATejDQAjOKcH7wgsACgKJSAUFCQiOD5gcJwBwgH0AaQCtQHYAUEJKktuwwFuzQFivQFKjwEPIRYxHmcBJwQ1VF9MdwNZAku2AVuTAQA+AHowGzgsagi2ASaAAS8OJhBiDj8CASgAAEgAVACDApwGiAIFsAJBhAFXAlluO7IBCWcgEjJqaIIBWkcg3QLWA5gCC8QCSYwBXwZbdj+6AQlrJBY0cnCKAWJHJg=="],"浅":[1000,"CA0MDAweKwwM2R3SBBYRTgdLBtoCzwGKBpsC8ga1AfcDORMetANYiAbuAZwFygKVAuQBiQHoAQAAaB2kAS+0ATVJFwIRNhMnA7sUmwErOOUPem24BAAAaB+cAS+0ATVJGQIRNhMrAasSeSs22Q1c7wOiA4wCA8ACP5ABVwJZZj+uAQtrIBowdmiSAV5HIDU4AhM6HU8FAukBPLsDzAGDA4wDtQLJAmM0ETwCIRo0KpgBkgE9Qi0DX80CeFMwVSsbPiOuAQ3KARjCATBTHIYDhgHaA/QC+gHOA1aSBAGgArcM9QksACwMIR4UFCgkOEBseKwByAGQArQCwQHgAUEJMk96zQGCAdcBcsUBUpMBDyMaNSJpASUEKTRHPE8wYwdDAkmuAVuTAQBCAHouEzokaAy6ASZ+Mw4mEGYOPwIBKAAASABYAMsBoAaAAhGsAkt0Ww5VbjuuAQVjJAo0Xmp6XkMkpQLKA5QCC8gCSZQBXwBdaj+yAQ1rIBo4fnKWAWZLJg=="],"济":[1000,"CQsIEAsOCyoMDN0QsA38AQuQAkdgVyJRhgE1tgECXyYCRHKQAU8u+QmnAuoBtwKCCfcC1wZTDxioBXboBvwCjQH6Ac8DzQUCEzoZQwUBzwECVVqvAeoBoQGyA4kB3wItGxasAkysAsQBZNYBAWgBnAKZDB8CEz4bTwUB7wUABW4dqgETWwBPAAH6Bu8GqgV8gwGUA7MBoARviAU95QILARWCARGqAWkfT84DML4FogHiA5QCjwHcAYkNwAEAAFgliAE3lAFBPRsOH1sAmxMAHzqFDwCHFtMHLAAoCiUeGBYsKEhSiAGgAfQBmAK9AdwBQQUiQ16nAVqxAVajAT57Cx8SLx5fASUEJzRJQE8wYwdBAku6AVuLAQBGAHouEzgkahC6ASZ+Lw4mEGIOPwIBKAAARABYANsBmAaMAgW8AkGIAVsAV24/sgELYyIWMnZqigFcRyLtAtIDmAILyAJHkAFhBl1yQboBCWciGjh2cJIBZEcm"],"消":[1000,"CisMDBsMBwQEDQy5A6oDMAAsCiUgGBQoIkA8cHC0AboBlAKgAskBzgE9BzJJfr8BhgHJAXa3AVaNARMhGjEmZwElBCkwR0BNMF8HQwJLtgFblwEAQgB6Lhc4JGoMuAEmfi8QKg5qDj8CASgAAEwAWACLApoGkAIFxAJBkAFbAFlqQbIBDWsgFjR6bJYBXkck/QLOA5wCC9QCS5ABYQBdckO6AQtvJBY4fnKaAWZLJukUzwTVAXjBA60BDglSGT8DAfMGAEtKce4BQfsBCQY0HlInGiYahgEmgwEKAR4AAGQDmAEDiAEDIQAsACQUARQBuAf1BJoDCg9CD0cEckPOAq8BswFJKxRARniwAWCoARk+2wIyAhM2GUMFAc0ExwMAAZoF+Qf9CQE3ywwAATjNDMgCATnLDAABOskBywYADW4lqgEbYwBHAAHYCQFkAQDhA2P5CgABN48LANMDuASQAiO4AmeEAXECYW5BrgEHXygSQHKIAZYBfksw"],"涉":[1000,"CisMDAsNDQoHBwvlAqgDLAAsDCEgGBIkJDw+bHSsAcIBhAKsAsEB1gFBBy5NescBfs8Bcr8BTpEBDyEaMyZnBScEJzBJQE0wYwdDAkeyAV2TAQBCAHouFzooagy2ASZ+MxAmEGYOQwIBJgAATABYANMBmAaMAge4AkWIAV0CV249sgELZyIWNG5qigFgRyLdAtYDlAINzAJLjAFfBl1yP74BCWckGjZycI4BZkcm5ROXBgITOh1TBQHVAwALfimyAR9XADMAAfoExQvVAQ4PQhFLAroBzQGSBdcC3gfrAbMFKxMc1ARU1AaWAqQE8AKFAdgBhwhpDg0+D0sEYkOWApEB1gJ/wwEvIxSAAUzYAb4BpAHCASlOhQ2cBQAAiAE3uAFPSSMKH1sA9wYAATj9AgCvB54BAhEuF0MFAe0DtwMAAbgEyQqWAQITOhtLBQGZBb8DAAHqBfkIqQQAAFgliAE5kAFDPR0OH18AuxQAHzqxEAA="],"涣":[1000,"DA4rDAwMDwQMCQkECtkUwAgExwEy0wK2AZkC9gLdAeoEowHTAzcTGuQCUNgDvgGUAuABgAGEAhiyAgeyAZMOlQUoACgKJSAUFCAiNDxgcpwBvAHwAaQCrQHSAUEHJktuvwFqywFiuwFKjQELIxYxHmUFJwQnMEc8UTBjB0MCSa4BWY8BAEIAdi4bOCxoCLoBJn4vECYOYg4/AgEoAABIAFgA0wGWBowCC7QCR4QBWwpZaju2AQljIhY2amiCAWBHJM0C2AOYAg3EAkuIAWEKW3I/ugEJayQSOG5ujgFmQyTNDzUOD0oTRwLSAdMBsgTBAscCZy8QiAFcjAL2AewBngJNkAGpBvsB/QGCAcEDvwESDUoJOwFiMf4Bc5ICa4sBIzMARDJ8lgFolAEhMskE5QIBN7sMAAE4oQeBBWxzlAOrAZwEZ7UCEwMV/gElP6kBqgI2pgOmAZIC9AFTqAHhA4wF2QFypQOhAQ4LUhc7BQGzBLMDAAGOBfsJjwUAALIBAKMBAEsAAeIEsQFoqQI5MwDhCOYCATeTCAA5OMENuwYAAGw7jAFRMSMKH1cAlxYAHzrFEwA="],"深":[1000,"DAwMKgwMDAoLDAQLD8kT0gkSDVYNPwzqAXeeBMMBnwJDIxZ8QpQCtgGMAtYBbWrFBB/QAh2gA2nMAXsodVpTtgEVeyAyTM4BoAH6AZQBczaTEbkHLAAoCiUgFBQsJkRMhAGYAdwBiAKxAc4BQQUeP1KdAVanAU6bATZzCx0SKxpfBSMEKTRHQE8sYwNBBk22AVmPAQA+AHowFzYkahC4ASaAASsQJg5eDkMCASYAAEQAWAC/AZgGiAIPrAJLfF0OVXo5rgEFZyQONFpofmI/It0C1gOQAhesAld0YxpbggE3ugEBYygKOFZwbmg7KOkRiQd4gwGIA90B3AOnAe0BMQsXkgIdZ68B0gFWzgLoAfYBqAJTsAFPE8YB/wGKBpUDkwSNAScY8AFohAOKAqQCqgJdkAGdBAD9AZoCAhM2GUsFAcsIAAluH6oBGVcAUwAB4Am7BdoEcIsBLLsBWm2aASmiAQ5qPAReXTxgHHR+BWKRD3kBOdsOAAE6vQ7rBAAAXCOMAT2YAT89HQ4fXwDfEwAfOLkPAHWUBu0BdJUDwwEWC0IHOwE+HbIBTbIBS0cbIwwMJiByJHAJJg=="],"淳":[1000,"DAsNDAwqDhkECwsNBOEQrA38AQecAj9kUyJRhgEzugEBYyQGQnqIAUsqZ8kGAAd2H64BGVsAPwABtgMBXAEA2QNb3QgAATnvCADPDiiQAgXIAkWQAV0CW2ZBtgENayIWNnZumgFiSyLZAtIDlAIDzAJBnAFZCF1mQbIBEWseHjSGAW6mAWJLIi/NCTAALAolHBwWNCpYTKABmgGYAogC3QHOAUEJLj9ynwF2pwFumwFKdRMbGi0mXwUlACc4RzxLLF8HPwJLugFZjwEAQgB6MBc2JGwMtAEmeC8QJhBmDj8EASQAAEgAXADJFK4C+QF4qQO1ARYLSgk/A+IBK7YEU4cCFzsAdB78AVjgAVhFIrMBzwECEz4XQwMB7wIAT05xggJDiwILBjgmUDMcMhqeASaXAQ4BGgAAjAEDwAEFqAEDIQAsACQQARIBrgOpB7QBATnLDQAjOvEPvwEAAFwljAE5nAFBPR8OH1sA7xQAHzrBEADlAcwJAABcI4gBOZQBQUEbDh9fAI8TAB849Q4AzwHFAdUBcL0DpQEOCU4VNwUBgwIABYYBGa4BEUcATwABkgOZAYkCATmnCgABOg=="],"清":[1000,"CwoLCgcEBAwMKhsNyQrCC+kNAOkBjgEAAJQBNcQBS1UlDh9bAO8RAIcBkQORDwD1AZQBAABYH4wBM5gBPUEbDh9fAK8TALUBqgLVDADlAZABAACMATfAAU1NIwofWwDLEADxBeoD3QQZAhM+HUsHAfMEywMAjwOTA/0KAAE5+woACbsB+QoAATn3CgCTC/QKlAIDzAI/mAFbBFtmQa4BE2seHjaGAWyeAWJLIIMCqQOIAge4AkOEAVkGWW49rgEHZyASNGpoigFcQyKJApcGLAAsCiEeHBgwKlBYoAGsAYgCqgLVAeoBRQcqR26zAW69AWatAUqBAQ8fFjEiYwUnBCU0RUBNLGEDPwJJugFbkwEAQgB+LhM4JGYMtgEmei8OJg5iED8CASYAAEgAWADpFIYDKwDRAXbJA6sBDgtWFz8HAf0EAEdOZ4ICPYcCCwoyJkozGC4YogEknwEMARoAAIwBA7wBA7ABBSkAMAAkFAEWpwvIBQFeAQDVA13tCQABN4MKAAHPBgAJaiWqARtjAD8A"],"渐":[1000,"DSkMDAsHCgoKFw8HCwvNAqwDKAAoCiEeFBYkJkhQfJoB3AGOArEB0gFBBSJBUqMBVqsBTp0BOnkLGxIrGl8FIwAzUGNIeQdZAkmqAVeDAQA+AG4yEzYkagy2ASJ+LxAmDloOQwIBKAAARABYAMsBjgb4AROgAkt8Ww5VbjemAQNjIg40WmZ6Yj8k+QHmA4QCEbACTXxhClVyO7IBBV8kEjZibIYBYj8m9QTXCYgBCtwDJtgENr0CHg0XvgE10gSRAaMDWxYpSwmNB7sCAgmqAS2XAQBDAAHKB40DAJEBgAMGEzodSwMB0QIAAJoBAF8AVwABogP9A5sCAABoK5ABOT0dDh9XALcIAB866QUAWZYFAAB8L6wBQUEfCh9bALsKAB86mQcAdZQCChFSG1sGMSYeSXLfAYoB/QGKAesBM1UhAKMBW/8CggEwEpABJD0KgwFJMEB0uAF00gFs0gFUuAEZQLEL5wEOEU8FAZ8EAIEBIp0CggGbAp4CiQL7AW0zFKwBmgGgAeICJPICAbQBAYYFlQiDDQAJqgEpkwEAQwABtAmFAwAHoAEAAFAjfDeIAT81Gw4fXwCjCAABOLEEALUEuANOIacBJK4BE4IEIfMBAw8aiAEenAJWgAJYVSI="],"滞":[1000,"DgsLKAwMDA4ECwsKCQQbrRX8DAIRMhlDAwGVBAAHYhWaARNLAEsAAZAFsQS3BgITMhlLBQGfBwAJZhuWARNTAEsAAagIpw7LAygALAodHhQWKChIVIABogHgAZoCrQHgAUEHIkFOqwFWsQFKpwE6fQsdDi8aXwElCDNQYUx5B1sCSbIBWYsBAEIAdi4TOChqDLgBIn4vECYQXg4/AgEmAACMAQDjAZQGhAIPqAJJdFsSV3I3sgEFXyQONFpoelw7JO0B4gOMAhG8AlGAAV8WW3Y7ugEHZygOOGZuemQ/JLUI3wRceRSnAVpdigElkgEMXjQEUFEyYBh8cAlexQ9n3QFu/QK3ARILQgk7AU4f6gFZVxsrDAgeEFoMWAUcpQEAATmDEQABOvkQpAUGDy4ZQwUBgQQAB2YXmgETTwBPAAH+BNMHFQIRMhc/BQGVBAAHZheaARFPAEsAAZAF7RCPAQAAdDeUAU85Hw4fVwCfFQAfOLkSAPcP5wTZA1s3AAG3BAALsgExowEARwAB9gSpDgABN78MAAE4+QoAwQFwuQOjARILWhc/BQGpAgBBQmHSATfbAQkCLBpGHxYeGGogawgBHAAAUAN0AWwBGQAsABgSARAB8AI="],"满":[1000,"DSkLDA0aCwsKCwoLCwrJAqoDLAAoCiUeGBYsKkxUkAGmAfgBogLFAeIBQQUmRWKtAWa5AVanAUZ/Cx8SLyJhBSUINVBhTHcHWQJJtgFZiwEARgB2Lhc4KGoQuAEmfi8QJg5iDj8CASgAAEgAVAC3AZYGjAINrAJFhAFbClluO7IBCWckHk6+AZwBYzbNAtgDlAINwAJNiAFhClt2PboBCWsmEjZqboYBZkcm7QnvDQAJYh+WARlXADsAAdIHAVoBAK0DWd0NAAE39w0AjQw4uQFsqQOdASYXZwsBgwUAR0Zl3gE76wEJBjAaSicYIhR6InsKARwAAGABjAEFfAEdACwAIBIBFAHEBYMC4AESswF2xwKGAqkC8wGNASsekAGMAYwBqgIoxgIJugHpAgDTAaEDwAFJsAGRARh7Sk2CAQ8/JhA+Lo4BVogBMzDTAo4DFq8BggG7Av4BnwLfAYcBLxzAAcwBbMYDDYYC9QIA6wGhA7ABPZwBfRRnRkV2Cz8iEDYmeEpwLyq1C+AEAACEATu0AVNFIw4fWwDPFAAfOI0RAGfQBAYVOhtTBQGpAwAHZhWeARFTAEcAAawEzwIbAhM+HU8FAbsDAAVqF5oBEU8ASwABvgSxDWcAAIQBO7ABU0UjDh9XAKcTAB844Q8A"],"火":[1000,"BBAOEg+1B8AKmAGvARyPAooBvQFvN0YnsgEZogEYMyQ6MEBiVSJsKMABmgF0zgEPdoUWowESDz4NSwSKAUv+ArEBsgOvAesBSSMUdEzoAbQB1AG8AbABrAE9RNMH+gEGzQEW9QJezwLmAacCrgOBArYF2QH7A1kjHOQDhgHMBKoCuALSAnSCAwi0AwH2AaEFHwYVPh1PBxy9ArgB6wOIA+8CmAWDAv0DVQMVqgEP3gF1J126A2iaBMQCngK4A3awBA/YAg=="],"灾":[1000,"CAwSEA8LDxAEsRvKBhINXg0/DNIBadYDvQH7AUMrFFxA2AG0AdQBzAFdZP8FcgaTASaRAm73AfYB3wG6A8MBsgWjAfcDRR8e5ANk3ATkAcgCggKEAaACGMQCBbQBhQUbBhU+HfMIZVSHAQjZAWqhAVMzOiOqARemARgrJDYyRGJVIFAirAF0hAGcAQ1SvQgvLJ0B2AGXApAD6QH0BLcBxQNDBxeyAQ/WAW8fZYIDWPIDgAKmArIClgHYAh+yAdcDzgWoAgHEAkN4XyZhlgFB2gEDcywATIIBngFnLs0MwQL9AX61A88BFgtCBz8DQifCAV/SAVdfIScMHDQwgAEsfgUunxR2YHkIwwFuhwFbIz4XogEJjgEiHygmNGBWXRpIFowBWFxyAT6FFnUBOeMVAAE6"],"点":[1000,"CQQLBw8MDAwNDbkHpgTJEAABOccQAOEH8AahCACBAqwBAABcJZQBO5gBQ0UfDh9fAPsMANsBhAOZBRkCF0YhXwcB5QTrAwDTB5MFPQBUgwEqywG2AYMBdxtuHfIBHCc6HjRwUF0YZBDAAVKEAXT5BDbYAUPYAYkBLIEBRmOSATG2ARBTNCBGApABHogBGzzpBQ6cAivEAnuEAYEBDm1+RboBA2ssAkhmmgGSAZABTzjZBhrQAimUA3nEAYcBFHtmUb4BD3MmJlK6AaoB6gGeAXM63xC2BQFmAQD5A2WxDgABNcsOAAGZBAAHeiW2ARtjAEMAzRCaBScA3QF61QOvARILThU/BwHjAwAHggEdtgEZUwBTAA=="],"父":[1000,"BA8NDg2tE9QI/QRrCg9CE08AjgHBAcID5wKOBa0CkgffAecEPxcYjARekAaKAqwEygLsAvYC5wjeBdEEjQEKDUIRRwKGAWWiA9UBigS7AbsCPxsW5AFeiAP6AaAChgJ1uQOQAd0BkATVArQF+wGwBrEBrQM1CxWeAQvqAWU7U5oEaOoGygLqBOIDnwHOAvkIqASsAzGcBJcBmAKlAUSVAV5nzgEbiwEqMlDCAaIB9gGcAZICigGLATg="],"爻":[1000,"BA4ODg6dG/oLFhFuC2cIzgKRAaoHgQLyCMEB9wQ5ExywA0S0BrwByAXaAbAE7AGxAXC/EqMB+AUhsAhzuAWLAfwCjwGAAX0+Vb4BHXscngFElgSkAbIFrAG6BpwBywM+uQSVBawBuQHEBI8C+AW3AegGcckDGwMZpgER1gFvK1nOBEbKB/gBugWQA8MBpgKpES8OD0YRSwKqAakB9gOvAsYF8wGmB6kB0wQlExq0BWLUB8QC/ASeA6EB7gE="],"片":[1000,"BRAHDAQNkQbuDOEEGwITOh1PBQH5BAKjAV69Au4BowKqA/MBywJVJxCgApABoALeAmSIAwHKAaEKggaBBRkCEzobVwcB+QPnAwD/CBSJEQCJArQBAABgJ5gBP6ABRUUdBg86DysA+xUAM+cCxQ0AATnDDQCpCzonAOEBetkDsQESC1IXQwUB3QUAB4YBF7oBF08ATwA="],"版":[1000,"Cg0NBAoHDg8QEASNHroLOhdrFLYBDa4DEbYDCf4CAIsBBAcavAEayANO8ANg6QEw+xLLB9EBcKkDowESC1IXPwUBqwUACW4jngEbTwBHAAHUBpEBAAE5vwUAATrBCPADAABwOZQBTzUjCh9XAPMJAAE67QYAhQHOBAITOhlHBQG1BKMDAAGCBXdLAhM6HU8FAdUGALMBarsCggKPAucBbTMSmAG2AVioAwH+AQGqB/EQ2QRAzQH8Ab8C+ALzAdgDsQGZAkEHE4oBB9oBWTtN8gFa7gLeAYICnAKiAe4CJ+wB/QUc7QF4mQO1ARIPQgtHAU6xAYoCzwKiA6cC4gT1AacDVyMYqAOKAbgE/gLQAsQDSfABqwquAwFE6QNXPwABvQQAhQEqnQKmAZsC2gKDAqsCZysQ3AGWAcgB3AI88AIBuAEBwATRC5kDATeHCgABOA=="],"物":[1000,"CQsKCiEECwwLCq0PpA3lBFkOE0oVQwCmAfMBggTZAtcCbS8U2AGQAdACrAP1ApcBxQMAWr0B6gLfAoIEqwLTAm8fFuwBfPQCtgLwAdACwQSiAekDAFaTApYD+wPCBacDnwSVASMWmAOqAZwEsgOsAuQDqQT4AS8A/QGCAakDuwESDVYTRwMSmwI+rwNeswKGAcMBVytyN54CM8cBAAA6IlI3GDYc5gEwkwEOBRxkBfQBB9ABBTUAPABEDikQQBpkugFMrgI4mAOrCv4B5QsAATeXDADbCMADyQQdAhM6HU8FAb8NAAdqHZ4BF08AWwDzA8YNpQQxChM+GUMBTrcB/gHHArsBdTsQOGJM7AEsgAKvAbMGiAEOhARAiAVW0QIuDRXWAUWSBckB0wN7HidHD4kB4AalBgDJAaIBAACAAT2kAVdBJQofWwDnCQA="],"犬":[1000,"BAwLEQ/JEqIMsAIC9AJBsAFfFGNqS8YBFXceIjyeAXS6AWZXJuMQ1QOxFgCZArQBAABkJ6ABPbABR0kfDh9jAKsbAIkLkgWZBRsKNYsBBwbZASqDA3LTAvYBowKyA/cBmgXNAecDUSscxAOCAcQEpALEAsoCkAH+AiS6A4kE0wIsnQHgAaMCmAOBAvgE1QG9A08DF7YBD9IBbR9lggNq+gOcAq4CzAKWAeACH64B"],"状":[1000,"BwwLEQ8MDAudF7YMhAIJtAJDfFsKWXY/rgEJYyIGOFZqigFcTx77C4EEiQ4A8QGeAQAAWCOQATeYAT89Gw4fWwCnEgC9BqYF6QQbAhVCH0sDBv8BGrsDcv8CkgK/AuoDhwKPA2kzGpQCggHcAqACwAHMAkyCAwy8A9UDkQMciQGcAYcCnALvAagDyQGpAksDF6oBEcYBcx9p6gFgsgKUArYBwgJazAIXmAH/EvYChAIznAJ9YH8mZYoBPboBCF8uBEY6kAFiiAE7NmuHB0wUmAJI4AJitQEyFQ9KQYIC3wG7AYkBABMqJyMJvQPUC+UEHQITOh1TBQGlDQALbieqAR1XAFsA"],"玄":[1000,"BxsYCgkMDgzRGeIGEhGGAQ1rGoUBDIIBR54DqQH+A7EBrgStAbIElQH7ATcDFukBABJrbnVLEYcCmgIAAEwIaA4hCsABMMgDngHcA8YBuAPWAdwCyAFpVLMDTBIRdg9jFIkBCGozygJ7ggN3kgNnrwEjAxbpAQAKZWJ7TxH/AZQCAAB0DCUKgAEgpAJ+mAKaAdwBmgE9OpcIlwmwAQLIBAzwBRbUBhq5Aw4FHZoDNdYKlwH7BlEr2gagAQDIBATgBQyJAwgBHYYCJYIHc7cEOcEFngmYAhO4Ald8ZR5hggE7wgEFaywGOFZ2dmhDKM0IhwnUAjvEA5UBgAKfAVyRASJ3hgFDxgEAcy4eVIYBrAG+AaoB2gGaAXNAoQbqBwAAaCekAT2sAUdJHwIPPg8rAJccACM6kRcA"],"玉":[1000,"BQsEDAsLrQSoBo0RAJECrAEAAGAjnAE9rAFDSR0OH18A+xUA5QjoBYEEAAH5C/8DAJEGsAW8Ah34AmmgAXsGc35L0gEHdyoSSnqSAbIBhgFfNPcRjwXNFgChArYBAABoJ6gBP7ABR00fDh9jAOMbAMkBoAy1EwCdArQBAABoKaABO7ABR00dDh9jALsYAA=="],"现":[1000,"ByASFQQLCgvdGIIFCilrBwHxAwARIA05AMUBADwAXAAZADACGRgQEjBKOGwdOjEADYsCTBEsJQEbACduN4oCG+cBAIsCAJ4BAJoBIDZKAUAB8gSFA5AFBhU+G0MDBrEBFrkCWpMC2gHtAY4DyQH+BKUB0wNDIx7MA2CwBOQBpAKOAnS8AgzwAgHYAc8FnALdA1nZBwDZAXydA58BEgtKFT8FAaUHAAnOAS+nAQBLAAH2B5MIAAHTBwALugEtowEATwABxAivBTsBxQnHA0EBiAqLBOMJhAEO6ANA6ARUxQIuCRO6AUXaBMcBqwN9FilLDeUHxggAAGw5lAFNPR8SH1cAvwoAHzjdBwCFAd4FAABYI4ABN5ABPTkZDh9bAKMLAB84qQcA"],"珊":[1000,"CwoKCgsEBBAEEBsb9Qi0BuESAJkBhAEAAFwzhAFJLR8OH1MA/xQAqwjyBZUGAMEBigEAAHQ1qAFLQSESH1cAowkADf0DpQYAoQF+AABsMYQBRTUdDh9XAN8IAHPxBGwOlANEgARYhQIwERWSAUHSA8UBxwJ5DitLDbUB2gulAwAByQmjAz3FEa4K1QQAATfTBAC7ATgBFAE+sQNRPwAB3wUAfQ6HAlqFAtYB8wHDAWc3EHCMAVTCAgzeAgGsAeMH4AXpBAABN+cEAJ8BOAEUATyhA08/AAHpBACFARqlAnqlAo4CkQLvAW83ErABnAGYAeoCKIADAbwB4Q3qBCcAvQFsmQOdARILVhc7BQGBCwBBPmHCATnLAQkCLBZEGxYeFGYgYwgBHgAASANoA2QBGQAoABwSARKfCcwLJwC1AWqRA5sBEgtWFT8FAfUKAEM2W74BN8cBBwIoEkIfFBoUZh5fCAEeAABIA2QDYAEZACwAHBIBFA=="],"瑚":[1000,"DgQLCgsMDRAbBwoEBAQEuQfSCwHFCbcDQQGICrMD5wlwDpwDQIQEVI0CLA0TjgE/2gPFAdMCeQ4rRw2tBrwIAABwN5QBTTkhDh9XAKsJAB84yQYAlQHYBQAAVCOEATWQAT05GwofWwCPCgAfOJUGANUJ7QWhAVqxApUBLhdfCQGLBAIBWhWGAQ9HAEMAAZIF/wLtBQAHVh+OARNLADsAAaoGAU4BAIEDTa0EAAE5uwQAsQf2BgE8rQNPOwABkQYAhwEuhwKeAfMBzgLRAacCVTMS7AF44AGeAkDKAgG4AQGUBqEFALkBaJEDmQEOCU4VNwUB3QoART5l0gE53wELAjAeSCMWIhh6IHcKAR4AAGQDhAEDgAEDGQAsACAUARIBoAvXCHICFT4bSwUB9wb7AgAByAfVBM8CAAB4O6ABUT0hDh9XAPcJAB847QYAvQvBBAE3hwYAATiJBtgDATeHBgABOIkGyAMBOYcGAAE6mwSVCgE30wUAATg="],"瓷":[1000,"DQkWDAoEIw0PDCcNDgTlBDCYAQD8AwzoBBi9AhIBG+IBK+4FgwHPAz2NB+4GKjt6lQGCAaEBfpkBansnI/MCK3lCNGNOd0MV+wHwASwMiAFIMSQYFFRgbIIBbIoBXHodKJkDtQLoAQOYAi+AAUUMR1IzjgENVxYaKHpSkgFKPxq5DvIDAACYATfQAU9VIw4fYwCvGwAfOJkXAJ8D7QEBOZMLAAE64QkAsQFyxQOhARYLTg0zAT6JAUqVAQUhABkwCUUA+QIAXAA8Cg0QHCBIbB08LQADxQF4E0ghAR8AQfIBUZMCAL8DAJoCAMoBaAFwBiooaESeASl4F6wGMEWYAnf4A1f5AhkBF6IBEaIBVw9fsgIu+gKsAb4BzgErYOEBRgIRQhs/AxpXdp8BngKLAaYEdc8DLxsi0AI+mAOEAcgBlAFQogEJWo8O/AH8AQasAjGQAU8AUV49pgEPYxwWLnZakgFSRxjBAdUDOAAsCC0UJA40GlwqqAFQmAKKAd0BajUPMiOiAW+uAXOGAVsXEyodNj0BFwAfPDs4RwM3AjWOAT2LAQA2AF4qDyQgch6IAUMQKgxaDDcCASgAAFgAaADdDvQDBg86EUsBamW6AskB/gKpAdsBOycQhAFG5AHKAawB3gEtavUK3QHtAXihA8UBFglGCTsDZi3OAm+LASMjDiAmPGg4aBEkmQEAATe/DAA5OA=="],"甚":[1000,"CgsLDAwHBwQECwqBCIQFeSEBlwUZAJcBae8DfigYiAE0OQhPRwGaBZkM7wEODVIPPwbCAV3CA58B0wExKxSEAU64AvQBfYAB4QQVuAINiANRxAFrKGdWTaoBF28cMj7GAYoB7gF8ayyFCNcCAABgI5ABOaQBP0EdBg82DysA1xUAATrtEABRgA0CFT4dTwUB4wfjAwABugjrBhsCFT4dTwUB4wfXAwABugjlDZUGATfLDAABOM0MgAIBN8sMAAE48RHVAgAAWCWEAT2QAUE9Gw4fWwCrHAAfOKEYAKEBmAcAAIgBObwBT0kjDh9bAOMaACM4jRcA"],"生":[1000,"BQsLCwcMfRX9FgClArYBAABoJ6QBPbQBR00hDh1jAJccAL0DygXhEACZArABAABkJ6QBO7ABQ0kfDh9fAOcVANUB8ATtDwCZAqoBAABgIaABO6wBQ00fDh9jAL8VAK0HnASZBR0GFzodUwUB8wz/AwD/BpINoQVjChFKF0cC0gGXAuIEmwODA4cBLxCcAXKgArQC7AHgAg=="],"用":[1000,"BhAEBAQbB80EhgwBFAFKmQRdRwAB6QQAiQEuowKmAZ0C5gKFArcCay8Q3AGYAcgB4AI09gIBvgGJApgBtRIAATezEgABjATBEgABOb8SAAv9BsESAAE3vxIAkRHwBysA4QGCAd0DuQEWDVoXQwcBqwoAT0pvggJDhwINBjomUCcaLhqOASaTAQwBHAAAeAOoAQOYAQUhADQAIBYBFOsJ7ArNAwABzQwAC8YBM7MBAE8A"],"田":[1000,"BQQNDQQE1Q3AC9EDAAH/Cs8DALMKiAsBaAEA+QNnrRIAATfPEgABxQsADW4prgEdYwBPAJEV1AwnAOUBgAHBA7UBEgtOFTsHAZkLAgl+IbYBG1cARwD7EpwHrRQAATmrFAABhQWtFAABN6sUAA=="],"甲":[1000,"BQgNDQQExQ3kC/EDAAHRDAAFYiOyARt7AFsAjwqYDQFoAQCFBGfxEQABN5cSAAHjBwALciW6AR1jAEcAxRTsCCcA4QF+zQOzAQ4LThU/BQGvBwAFhgEfugEZTwBPAPMRyAGNEwABOYsTAAGEBI0TAAE3ixMA"],"申":[1000,"BQsNDQQExQ2gDYEFHQITOh9TBQGjDQALdim2ASFbAF8A7wnyCwFoAQCBBGfdEQABN/sRAAGhBwALdie6ARtjAEcAjRSqCCcA4QF+0QOzAQ4LUhc/BQHlBgAHhgEdtgEZUwBPAPMR1AGREwABN48TAAHUA5ETAAE3jxMA"],"留":[1000,"DQoNCBwMDAwEDQ0EBATdA7AHbA6AAzrkA0yBAioNF2YjygJzmgOHAecBRZUB2gVpHwHvA7sCP70BSixlggF3SxPzAfIBSBgoIgEeAa4DjQQ8Ag8qEzMDAVWnAwABdgEimRUZ5QFsmQOnASoXcwkOtwFO8QF2jQFfIVYf4gEdiwEAAC4aTiMWJhiCASBjDAUcNAGQAQWEAQElAFAALQ48HFz6ARnqAf8JJ04dowEkegnWAg/qAg2nAQEPGpABHsACTqQCUmEe9QmtAQ55VucB8gHRAc4DtwGDA0crGpQCVrACwAGMAcgBKNQBBWiTCLEB/AE1nAKBAWx/Emd2P6IBAF8qAkZWmgF+kgFDOvkQwAEBOY8LACM6mwbrDAAJdie+ARtjAEsAAeQGAWgBAIkEZ50PAAE3uw8AjQ043QF6zQOtAQ4LUhc7BQG7BQAHhgEbtgEXTwBPAAHWBuEBlwUBOe8QAAE68RDQAgE37xAAATilCsgCAbUFxwMAAbYF"],"畜":[1000,"DAsZGAoJDAsNDQQEBL0Mrg2IAgi8Ai2EAVEGV3JBugERcyIaRLYBiAFnKr0NlQQSD4IBC2cYiQEGrgEvvgRrrgVp0gVdwwIdARKlAQAOXWZZOw3DAegBAACAAQY1CNQBFugDWOwDbMQDdvACcnEu9wMhDhFuFW8QkQEMbhvOAjX+Ai+KAyWvAQkBErUBAA5dclc/CZ8B3AEAAFAIJQSAAQ6gAjiQAkrYAUhBGtsI1wSsAQCwBADMBQawBgytAwQBIZ4DI5oKXcMGMQGQBJQBAYgEAYwFAd0CAgEh7gEXpgZJ5wMlvQ441AIJsANN7AFpPG0+VaoBH3cWSkT6AY4BmgKAAYMBLv0FygQAAGAhlAE5oAE/RRsOH18AgxwAHzi1FwCvD4sMAAtuIbYBG18AQwAB9gUBYgEA8QNh8Q4AATmTDwDJDDrZAXjJA60BDgtOFz8FAckEAAWGARmuARdPAE8AAeIFnQKtBAE51xAAATrZEKICATnXEAABOv0JjAIB2QTHAwAB2gQ="],"疾":[1000,"CgsMDBELCwsKDgu1D6YNkAIAvAI5hAFXCll6P7oBC28iHkq2AZIBXy7TDs0IRBCAAk7AAmahATYVD0JB8gHbAacBgwEAESIpIwuLAfQH1AE16AF9UHUiXXI1ngEGSyYIQi6MAVaGATc05QRmAVyNBG9HAAHhAwBrHu0BcvMB5gHnAYID0wGjAlcnEqACoAGUAu4CVIQDAbwBAeQDiRWgAQAAWCOMATecAT9BGw4fYwDTFQABOJURAOMDqQZokQHwAscB1AN7/QEdAxuOAmEjmQHiAmbWA5IDc4ICpwKKBQoRThdDAY4BvQGyA4kCmwJRLxCcAXjsAdgCKbwByQyhAQAAjAE7wAFRTSUOH18Auw4AATqxCgDjAgAKpQE2pQK2Af0B/gLXAZYFtQGDBEcjHJgDVoAExAGYAtYBePQBGIoCBZYBpQnrAQAAWCOIATeUAT85HQ4fWwCrEwAfOKEPAA=="],"病":[1000,"CgsMDBELDBsNCwu1D6YNkAIAvAI5hAFXCll6P7oBC28iHkq2AZIBXy7TDs0IRBCAAk7AAmahATYVD0JB8gHbAacBgwEAESIpIwuLAfQH1AE16AF9THUiXW41ngEGTyYMQi6MAVaGATc05QRmAVyNBG9HAAHhAwBrHu0BcvMB5gHnAYID0wGjAlcnEqACoAGUAu4CVIQDAbwBAeQDiRWgAQAAWCOMATecAT9BGw4fYwDTFQABOJURAN8DjwIGowEumwKeAfEB2gLFAasCTyseuAFYyAHMAUzoARCKAgGUAeUGrQLFAXK9A6UBEgtSFT8JAZkFAEFKX+4BO/cBCQYuIkQvFCoUjgEijwEMARoAAHgDqAEDnAEDHQA0ACASARYB5AWXC6kHAAtmI6YBGVsAQwAB9AcBXgEAzQNdjQwAATmnDADlDIAEAABYIYgBNZQBPT0ZDh9bAPMSAB844Q4A9wTfA5QCOZQCiQFEeUpTpgERWygSPmaEAYoBfj8w"],"瘟":[1000,"DAsMDBELBAoEBA8EFbUPpg2QAgC8AjmEAVcKWXo/ugELbyIeSrYBkgFfLtMOzQhEEIACTsACZqEBNhUPQkHyAdsBpwGDAQARIikjC4sB9AfUATXoAX1MdSJdbjWeAQZPJgxCLowBVoYBNzTlBG4BXI0Eb0cAAeMDAGse7wFy8wHmAekBggPTAaMCVycSoAKgAZQC8AJUhAMBwAEB5AOJFaABAABYI4wBOZwBPUEdDh9jANMVAAE6lREAM7MDATmDDAABOoUQlQcAAFgtfEMtHQ4fVwDDFwAjOsEVAPsEvgQB3wTfAgAB4ASDAgAB3wTfAgAB4ASHBVi9A1fVCgC5AXjNA50BEg9OEU8FAZUEowMAAawEpwsAAasEkwMAAeQE0Q7aAQE3/wsAATiDAbgEvQNVgQgAyQFwgQORAQ4LQhE/BQHtAwAHugEjmwEASwABpgS7CAABlQQACa4BJ5sBAEMAAYIF"],"癀":[1000,"EAsMCxALBwoKDA0NDAsLBASdD6YNhAIGrAIxfE8OU3o9ugELayAaRKIBggFTKLsOzQg8ENABQoQCWIkBLhkPMje2AcEBf3MAESInIwln3gfcAUvQAZ0BEIcBZlWmAQtTMBREIpQBSowBLziZBIABAVjxA2tDAAH7AwCFATKtArYBqwL+ApECywJtKxCAAqAB8AHwAkiCAwG8AQH+A8EVngEAAFwhjAE5mAE/QRsOH1sAqxYAATrlEQDPBLkJAAC6AQCrAQBLAAGgBbUDAL0GnAEAAIwBN8ABS00jDh9fAOMTAB84/Q8AWYIDAACAATGwAUVJIQ4fWwC/EQAfOI0OAHfHA8EBaJUDmQEeFV8JAakDAAV2G6YBE0cASwABsgTzCZcEAAdqH6IBF1cAOwAB2AQBWgEAvQNZmQsAATevCwC1BecEFg9qCVsIjgExmgNV5gM9gwINDxrUASiIA3rAAooBYT7lBCWkAwmEBD+EAlE4U1ZDpgElxgEMTyZaQOoClgGXAjqVBaAJAg8uFzsFAYcDAABiAJYBAEcAdwAB0gPzAhsCDy4XOwUBhwMAAF4AkgEARwB3AAHSA/0LuwgBOYcNAAE6iQ3kAQE5hw0AATo="],"癸":[1000,"Cg4NDA0MDgQOCgzdDogDrAMT4ARbjANz0AF9NHFKUa4BG3cYYkquApoB7gKOAYYDeLcBKvEP9AYODUYJPwhqG6ICN7oCM5MBEScYbCrkAXDIAXA9KgtMDg1GC0MKlgEpugNh0wEjKxhkLtABeLgBdjUq5wUuYJ8B1AL5AcwDuwGUBIMBnQItBxOuAhtvrQHaAl6SBIYC7gL0Al+AArsNqQKMAg20Ak18XxJXejuyAQNnJgo0Wmp+YEMk6QesAYECfrEDuwESD0YLQwOGAbMB0gOzArYF7QHjA0kbGpwEjgGYBcoDfYwCoQEAATnjCQAjOvEOpwUOjQFGgQLOAd8BpgPBAc4FoQGvBD8bHLgDUKgEsgG0AsABjAHQASDoAQV+5QaWAQAAiAE1xAFNTSMOH1sA8w0AHzqFCgDNBskBAABcJZQBN6QBQUUfBg86DysAnxgAHzrREwA="],"白":[1000,"BQ0NBAQLoQSCCgFqAQCZBGnlEAABOYcRAAGXCgANdiu+AR9rAE8A9RKsCy8A+QGKAfUDxQEaDVobRwcB3QkCCYIBJ8IBI18ATwCbEewBsRMAATmvEwABnAWxEwABOa8TAJEHuAi9BVEWKX8AckO+ArEBqwFJZwAkQjycATSeAQ=="],"的":[1000,"CQ0MIA0MBAwEBNUFGQALYiWeARtfAEcAAYoLAV4BAL0DXdUFAAE34wUAiQbkAhYviwEAOimmAWmeAWdDJ3sADDQklAEkmgEJQL0S8wL9AYIBqQO7ARYNThNHAwqtAh69A0K1Amq7AVMtZjeSAjHDAQAAOCZUMxoyHN4BLo8BDgUcYAPgAQnEAQM1ADgAQAodEFAkUKoCLIAEDeYCqw8F2QF2sQOpARINUhU7BQGlCQAHeh+mARlPAEcAAcYKoQaRA6ACKcwCeYQBfRJrggFFvgEBay4GRmaWAY4BiAFTOIkLpAMBOcsJADU68QSaAgoRShdDAq4B4wHmA+0CqwJ/LxJwZswBkgKsAbQCNZgBkwalBwE59wcAATr5B8cEATf3BwABOA=="],"皆":[1000,"CwgOCQsNHwsNDQQExQmCDQIVQh1PBQE/wwMAAXYBItkCWW0hAZ8F/wIpvQFSKEMeY1ZBKw2rAuABbCQ8KAEgAcYEL6cFfArAAy68BECtAiINGboBN5IFtQGfA2HlBpYGAABYI4gBN5QBQTkbDh9fAKcIAAE4gQQAoRJKGg1iC18IfiXaAk2SA0fTARkTFpgBMLgCggGEAogBUTbrA1oGK3cHAa0EABU4D1kA4QIAXACkAQAlAkgAJRYgFlxqLUgtABHNAVwTRCcBHQAvkgE55gIXxwIAlwMAxgEA1gEgTlYBTAGqBdkB4wYWLYsBAVojjgJfXx+7AQAYJDRiOGgRKpMD5QcAC3IjrgEbYwBHAAG4BgFiAQDtA2HFDQABOd8NAMkLOtkBeMkDrQESC04XPwUBkwUABYIBHbIBFUsATwABrgb9AesEATmvDwABOrEPvAIBN68PAAE4"],"益":[1000,"CQ0NDQwPBAQLC40N7geeAUnSA6EBqgSLAacCKxcS2AFGpAPEAdgCzgFdUP0Ebw4RWhPpA3CoAxW0BGfAAn94ezJjrgEpgwEWWjyCAoQBrgKCAbICcocBLO0H7gMKEUoRQwBeM4YCgQGyAn+XATUzAEhKkAGyAXy0ASlKlw0HrAIf5AJpnAF3Am16R8IBCW8oEkZ+jgGqAYgBVzKTAfEH3QNdpQwAzQGAAeEDpQESDU4TTwUBqQTLAwABwAT3DAABvwSzAwAB+AShDgAB9wSjAwAB+ASDAgAB9wSjAwAB+AT9Dr4GAABkJZQBO6ABQUUfDh9fALMbACM65RYAsQO7CAAATCd4PYABRTEdDh9bAJ8cACM46RgA"],"盘":[1000,"DQwPBAsMCxsJBAYEBArBDNwH+AEHoAJBeFUKU2o5qgEHXyAKMFZiggFYQyD/BMYEiQRbRwAByQIAZVq/AfIBpwG2A4sB1wIvHxSoAk6sAsoBbOQBAXoBygK9DwABOdMNAAE6wQmyARYvhwEDNhWiATmaATc/E48BABQyKJ4BDTpDxQL0AQCcAjd0TwpPajumAQljIAosVlp2UD8a7Q5xAABUJ4QBO4wBQTkdDh9bAJccAB84nRgAywSGA9EBdtEDqwEODU4XPwUBzQQAR1Jn9gE/hwILAjQiTCsYKhiOASKLAQwBHAAAeAOgAQOUAQMdADAAIBQBEgGYBX3nB9EBap0DmQEOBzoRLwMBwwPLAwABkgTlAQABOdMRAAE63wFg9QNfMwABkQS/AwABkgSZDwABjQSrAwABjgTDAgABjQSrAwABjgSBEeMCAABwN5QBTzUhCh9XAPcbACM4mRkA"],"相":[1000,"CQQEBAoKCwwNDbEQoAjRCgABN88KAAGfA9EKAAE5zwoAA60D0QoAATnPCgCHD44JxQgAzQGcAQAAfDusAVU9Iw4fVwDrCwD5AzrNAwABH3qHAooEvwODA6sBMxagAXr0AaYCrAHCAlmGBdkEHQIVOh1PBQGzDQALbh+iARdXAFsAyQP8CPABJYwCY2xnElduM6IBAFMkCjpWeHZyOyrFBbQEAWYBAOUDZcUIAAE11wgAAYkMAA1qKaoBH2cATwDFCpgNJwDlAYABwQOzARINThU/BwHjCwAJfiO2ARtXAEcA"],"看":[1000,"CgwLCQQEBA4KBA2pAd4HoRcAgQKgAQAAYCOQATegAT1FHQIPPg8rAN8bAP0BrgKFEwD5AZoBAABcIZABN6ABO0EdDh9bALsXALEIjQMB+QYAC8oBN68BAFMAAYAHqQF+3QI/nwLxAd0NAAE32w0AAcUB3Q0AATnbDQAByQHdDQABOdsNAIEOxA2hA9EBRh23ASSaAhO2BSOCBhmSBgnzAgIHIuACEogGOPAFRogFTp8KrQH5AwABH74B+wKiB9UElwbBASsYjAOMAcgE9gL8ArQDmwHbA90NAAE52w0AiQw6IwDVAXK5A6UBDglGFTMFAaEGAAeGAR2yARdPAE8A"],"眚":[1000,"CgsLBwsLDQ0EBAS9GL4MAABYIYgBN5gBPT0bDh9bANMUAAE6nRAA+wqEAQ4RThU/BMIBnwHuA+8BkwJLKxSoAWrEAsQCYbABuQsRAhM2HVMFAbMF2wMAAYYG4QnZAgAAVCGIATWUAT09Gw4fWwCfEwAfOpEPAJkFWQAAYCOMATeYAT9FGw4fXwCXHAAjOPEXAOsOnQgAC3IjsgEbZwBDAAGMBwFkAQDxA2PhDAABOfsMAIULOuEBetEDsQESC04VPwUB6QUABYYBG7YBF1MATwABhAflAecBATevDwABOLEP3QMBOa8PAAE6sQ/0AQE3pw8AATg="],"真":[1000,"CQ8MBAQECw0MDM0Gngr5A2GNCgDRAYYB/QOtARINUhNLBQHRBusDAAHqBtcKAAHpBtcDAAGiB6UM0gMSMYcBCQ4/LqEBKpkBEzmLAwAMQgy0ARDEAQFW5QiTCQE3rw4AATixDt4BATevDgABOLEO3gEBN68OAAE4+RCABQAAZCOUATmoAUFJGw4fYwC/GQAfOOUUALsI8QoaEXYJWwqmAS3WA1maBEWTAhUPGOABMMgDiAH8ApYBdUDtBy/IAwnEBD24AlNcUzJJmgEpvgEIVyJ2RN4DoAHvAjyxCLwCAABkJZgBPaQBRUUfBg86DysA+xsAHzqhFwA="],"着":[1000,"Cw0NBAQECgsLCwsL8RW8BeEBft0DtQEWC1obQwUByQUCBYIBG7IBF08ASwAB6gbrCaMGAAt2JbYBG2MAQwAB8gYBHoEBKvECR7kLAAE5zwsArQvvBAE3iw0AATiRDegBATeLDQABOIkN5AEBOYsNAAE65QbkBuoB4QKCCLcEmwa1AScWgAOGAeAE7AKsA5wDbcwBvQQA8Qb0AQYPRhdDAnYx3gJ7pwEtNwBASHTAASFKmwsNjAIFqAI7dFUSU3o5vgEJZyQWRp4BjAFTLvEQ8QIAAFghhAExlAE7ORsOH1sAqxcAHzitEwDZAogDAABcI4wBNaABP0EbCh9jAL8ZAB86kRUA5QKxAgAAXCWQATmgAUNBHQ4fYwDHGwAfOJEXAA=="],"睽":[1000,"DwoLBA4KDA4NDA0NBAQEDc0Ohgf1BgDZAZABAACIATe4AU1JIw4fWwDHCgCnA60CsQ0A7QGkAQAAWCOMATmUAT89HQ4fXwC/EQBJxgjxBQABOcsFAJEEOicA5QF0kQOpAR4XcwNOlwGyAqUC3gP5AdsCWSMY8AFoyAKWAswBtALPBA34ARPwAVMwXVpDpgENWyQOPIIBggFHKpUKogJkowHgApcC1APNAY0CNwsVdg2yAWMrUe4CjAGaA8QDZ8ICkwORBuEDAAqVATaHAqIB5QHWAsMB0gSjAcsDPyce5AJMyAOuAfgBwgFs2gEU8AHVCYwFhQOVAQ4JOgU7CEoP1gEl4gElUw8jFDwglAFcjAFa7wH2AY0DjQEWG3MOPg/GAS3SASlTEScUPCR8Xnhe/wTFCYADKewDfYACiwE8gQFSV74BGXsiOj6+AYgB3gGIAfIBeGswswyICScA0QF0qQOnARILUhc7BQGXCgAHdh+iARlLAEMA6wOKBeUFAAE34wUAAdgD6QUAATnnBQABlwblBQABN+MFAOMBmAoBXgEArQNdnQQAATmrBAABkQsAC14jlgEbWwBHAA=="],"矢":[1000,"BQwPDwwLsQGWBskWAJkCsAEAAGQloAE/rAFDSR8CD0INKwC/GwDZC9oE/QMABqsBJrsCdpkC+gH9AbID3QGqBb0B7wNPIyDcA3LYBPwBxAKaAogBtgIY1ALVA+cCMGvsAc0BmAO7AeAEnwGhAz0BGbIBD8oBYxdj6gJU6gPiAa4ChgKmAYoCJ3jfCJQHrQVdChNKF0cAsgH3AaYE1QLnAmsnEIgBZPgBhAK0Aa4CF8sBpQ4AlQKqAQAAZCWcATuoAUFJHw4fYwCzEwA="],"短":[1000,"DAsLDQ0NDAQKDwwLCt0M7gvxCwD9AZwBAABYI4wBN5wBPUEbDh9fAJsQAIsC3QvNDgDxAaIBAABcJYQBN5gBQTkbCh9fAOMSAJEDkgoBWgEA0QNZnQgAATmvCAABjQQAB24hrgEZVwBDAIEKjAUnANUBcsEDpwEOC1IVPwkB1QMABYIBF6oBFUsASwCTAR3xBEUKEUYXQwBCSdYBrQH+Aa0BjwFLMwA8WmjWAVDYAYMHSuwBQfwBjQFUhQEqZ4YBPbIBCFcuCEoungFOlAEvQDXQAfUJAAE58wkA0w6wAbEIAN0BkgEAAIgBN7gBT0kjCh9bAIsMALkEnAS5AwAB7wIAZSLnAW7xAeIB6QH6AtcBmwJXJxLUAX6AApQChAGeAiiWAgGCAcUC9QKYAi3AAn18fxZtggFBvgEBYzAASFqWAY4BjAFPNpcE4AjVBEEGEUYZQwF2zwH2AscC+wFtNxKIAZABwAGIAz2fAfEEAOEBkgEAAIgBN8ABT00hDh9bAPcIAA=="],"石":[1000,"BgsEBA0LCa0ByAvFFgClArgBAABoJ6gBQbgBRUkfCh9jAOcbAKkH5QT9DwABN/sPADWlBeEPAAE53w8AmQ6YBisA6QGCAd0DuQESDV4ZQwUBqQYCB4IBHbYBF1MASwDPDOwM4QQAhgHhAZIEtwPqBfcC0wOFAR8S+AF0rAOWAtgCtALsAbgChQGNBAGVBwALygE5twEAUwABnAe1AYIB2QJB"],"码":[1000,"DAoTBBYcBAkMBAQKCr0WsAQAAIQBO7ABT0UlCh9bALsLAB86/QcAwQKSCbEBbLUDpQESC1YROwUGRx69ASLRASrPARdXRhXOAQmTAQwgajTuASjwASDYAQ1S/QEAATn3CwAjOtkG5wEGE0odWwIhLAI3HqsBKsEBKrcBEz8dAJ8BYZsDfCwSgAEmOQpvSxhANL4BMNIBHLwBBTyZCp8F3QFujQOlASoZcwUaxwKWAecCjwE7WiXuASGnAQAALCJKMxYuGNIBJn8MBRxcAdwBB7wBBS0ANAA4Ch0KUCJk1gIZngLdAQABOcMLAAE63wn1BQAJrgEzlwEAQwAB6AbRAZ4B8QEvMwC1AgDFAWiVA5kBJhlvCwHnBQAFbhuaARNHAEMAAfYG0QHBBQE5xwUAATrNBcIFATnLBQABOrEDvARmuQLuA5sE/wLXATcSlAGUAeQB7gKcAYQDLbYB0QMAlQKUAQAAlAE3yAFRTSMOH1sAnwwAHzqZCAA="],"硬":[1000,"DAsEBBUPDgoKBAQNCakN7AuNDADxAaABAABYI4QBN5gBPz0bDh9fAJsQAM0BlQT5CwABOfcLAAX/AfULAAE58wsAxwGiBQFWwQNVrQgAyQF0iQOXARILQhFDBQGLBQAFugEpnwEARwABygXnCAABrwUADbIBJ5cBAEcA3QXACL0DAAGVBgCBAULlAbYBxwHqAqcBygSBAbMDLRsWhANM5AOuAYQC0gFcggIBoAGXA/cBcG/0ApcB6ANfwAQxuQIJBRWGAROiAWsfT5IDLOoElAGuA/gBe8IB6w6gCMUHAOEBlAEAAJABOcABTU0lDh9bALMLANkDOskDAAEfWrkC0gOZBIMD1QEzFJQBlAHYAeQCkAGEAyHjAs0FAAE3ywUAA7kF1QUAATfTBQCRBKoGJwDFAWqVA5kBDgtKFTcFAasGAAVyG5oBFUMARwDHArwHAc8HAAuqATGXAQBHAAGcB9UBogHtAS8="],"碍":[1000,"DRYEBBUMCgoJDAQECgqRGkoARUZv6gFB8wEJAjIeSiMWJhaGASKLAQwBGgAAcAOYAQGIAQMdACwAIBIBEAHKBbUDAAfyAQE5mwkAATqdCYwCATebCQABOPcB5ALJA1mVBgDJAXSNA5UBEgtCEz8DAZ0EAAW+ASmjAQBHAAHcBM8GAAHJBAALtgEnmwEARwABtgUH2wiAAg+kAkl4WxZVcjmuAQdjIg4yWmp2YDsknQyKBAAAiAE3xAFRSSMOH1sA9w4AHziNCwCVA4kBAAB8NbABS0UhDh9XAOcQAB86rQ0A8xOFBAALqgExlwEAQwAB9AbRAZwB7QEtMwDNAgDBAWqVA5sBIhlzCwHzBQAHbhmaARNDAEMAAYIHwQHBBQE5zwUAATrRBcIFATfLBQABOKUDigRitwLiA5sE9wLXATcSkAGWAdwB7AKUAYQDLbQBzQMAyQKUAQAAkAE3yAFPUSMOH1sAvwwAHzi5CAA="],"示":[1000,"BQsLDQ0W1QTEC70QAJECrAEAAGglnAE7rAFDRR0OH18ArxUA7wObA/kWAJ0CtAEAAGwpoAE7sAFHSR0OH2MAgxwAzRPXAYgDRegDqwHsAa8BKJUBbmPSARF/MCZOmgGoAcoBpAHmAZgBcz7LDTjRBIcBDg0+EUsCdmHaAtcBwgPFAYcCSSMSuAFmuAKCAuQBiAK1B9QC5QMAAfUGAFFaf5ICTZsCCwI6MlozHDIcrgEotwEOARoAAJgBA9gBB8ABAyUANAAoFAES"],"祉":[1000,"CQsHBwsMCAwQBN0a4ggAAFAhhAE1iAE7ORsKH1sA5wYAATjdAgCjBuQBAhM6G0cFAY8JrwMAAeAJ2Qq0AwYVOh1LBQHbDL8DAAGyDe0GzQsAAFwrjAFFmAFJPSEOH18AhxMAHzrdDgDnFKANjAIVtAJTfGMaWX47vgEDYyYOOFpwcmg/Jv0Egw4AB1ohogEdbwBTAAHcBsUDvAFHHYACF6QCU3xdClVqOaIBA18iEjRqboIBZj8mTboDgQJ6pQPLARoLSglLA4oBiwHKA6ECxgT/Ab8CWSMSuAFY2ALWAaQC5gHcAeYBOWiVAgABOe8JACM6"],"祗":[1000,"DAwKCg4bDAsMCAwQBI0TuAH4AROYAktsXRJVdjemAQNfJAY0TmpyYDsiW+oJCg1GDTMDAXEKAK4BAO8BAAF2AXiLAYkLZBTgAla0A3LlAT4RE0ov+gGVAc4CuQHDAV+9AeILbR8BiQqLAyvNAVIkRSppXkEzD48C/AF8IkQqASQBmgmxCmgOkwEAuQI0rwJwkQKwAd0BhQFJIBEwBBkWKCZoei06LQNHuwJITxxjQx1aIdoBEMoBRj8qzgGGAfYB3AJ6kgMeuAMF3gHtCBVKH7cBILYBFfIDKaYEHYMCBwsa4AEk6ANmtANwiQEueeEEAABYJYgBN5gBPz0dDh9fAJMOAAE45QkAyxSQBogCG6ACW2hjKlmGATO6AQRfKgY2Qm5eZjMq1QSNDgAFWiGaAR1rAFMAAYoHuQO2ASNT6AEliAJfbGMOU2YzmgEAUyIKOFp0dm47KhHIA/kBeJ0DxwEaC0oLRwF+jQGqA6UCmgT/AbsCWSMQtAFawALWAYwC6AHEAegBMWjtAQABOZMJACM6"],"神":[1000,"Cg0NCwQEDAgMEAS5GYIK0QFysQOjARILUhc/BQGVBgAHch+mARlLAEcAAbQHlwn7BgAJZiOqARtbAEMAAcYHAV4BANEDXYELAAE5mwsAvQfAAwYTOh1PBQG1DQALaiWeAR1TAFMAAdwOgQiXCQE3+wsAATjxC4gDATf/CwABOP8KjgaEAhWgAlNkXyJVggE1ugECXygGNEZqYmAvJOUEgQ4AB1ofngEdbwBLAAH0BrkDuAEvP+ABG/wBUWRZDk1iL5IBAE8eDjJWZm5gNyQDwgP9AXidA8cBFg1OB0cDfosBqgOfAqIE/QGvAlknErABWsAC0gGMAuYBxAHkATVm+QEAATmbCQAjOg=="],"祷":[1000,"DA8MGAoKCwoMCAwQBNEW/AwGETobVwUuvwGqAZ0DugKZA4YE6QKPA4cBKxCgApwB/AKCA9wBpgNorAMNyAFn2wnoARmAAlFcWSZPei2qAQRTJgIwPmJSXC8k5Qq+AgorewcB9wQATU5p+gFBhwILBjImTC8YMhqaASSbAQwBHAAAiAEDwAEHqAEDIQAwACASARIBugWNA+oDAACMATW8AU1JIQofWwDzDgAfOJELAOEDvQMAAHQzpAFJPSEOH1cAswwAHzitCQB13AMAAFQhiAE1kAE9ORsOH1sAlxIAHzqZDgClAaQFAACMATnAAVFNJQ4fWwDPEAAfOuEMAM8UpgKEAhmUAlNgXypThgExtgEEXyoCMj5mVl4vJMkEhQ4ABVYhogEdawBLAAGKB7UDtgEXO/ABH4QCWWBdHlFyMaIBAlMkBjZKamJkNygbrgP9AXidA8cBGgtOCUcDeokBmgOZAooE+QGnAlcnEKgBWLQC0gGAAuIBuAHeATFmhQIAATnrCAAjOg=="],"祸":[1000,"DBsMDA0NDQQMCAsQBOkZvAbBAWypA50BDglKFTcDAZEFAElGbeYBQfcBCwY2IlAnGioaigEihwEMAR4AAHQDoAEDkAEDHQAwACAUARIBzgWPA6QCBpsBLpkCkgHzAbYCzwGPAlEvHKABYKQB0gFE6gEIhgIFjgFp3QPwATOYAnVwcwpfXjmWAQNTJApEZowBjgGGAUs0nwKEAwAJah+mARlbAD8AAYgFAVoBAMEDWcUHAAE30wcA5wHtDAALZiGmARtfAD8AAfAHAV4BAM0DXa0LAAE5xwsAtQi6BsEBZpUDlQEOCUYVLwMB0wMABXYZogEVQwBDAAHeBFW/AwE5+wgAATqLDJwEhAIVmAJNaF0mUYYBNbYBAl8qBjBCZl5aLyTRBPMNAAVaI54BG28ATwAB8ga9A7gBHwD4ATPsAXswb1pNogEJWygGOEZ0Xm4zKgeCA/0BeJ0DxwEWDVIHQwN+iwGmA58CmgT9Aa8CWSMSrAFavALUAYgC5AHAAeQBMWaZAgABOY8JACM6"],"福":[1000,"Dg0NBAsNBA0EBAwICxAElRBrAAduIZ4BGV8APwAB7AYBWgEAxQNZxQoAATnXCgDFAeYBAAduH6YBGVcAOwAB5gMBWgEAvQNZ3QcAATfrBwDdBJsEAcUF/wIAAcYFtQfmBwAAWCOMATecAT89Gw4fXwDjEAAfOMUMAIMB8QHRAXK9A6UBEgtSFzsFAbcCAAV+FaoBFUcASwAByAPBAccCATebCQABON0IhwLVAXK1A6cBDgtWFT8FAcUFAAV6HaIBFUsARwAB3gaBAqkFATebDAABOJ0M4AIBN5sMAAE49wqyCoQCGaACVWxhIlmCATO+AQBfKgo0RmxiZDMmvQT9DQAFViOiARtvAEsAAfIGuQO4ASM1hAIx+AF3MG9WS6YBDVcoCjZOcm5uMyoluAP5AXihA8cBGgtOCUcDhgGLAbIDlQKqBPUBtwJVIxK0AVTIAs4BlALgAcgB3gE5ZoUCAAE5kwkAIzo="],"禳":[1000,"FwoNDQ0NBA0NDAkEBgYKCgoKCwwICxAEuQ4YWAqoAibsAjS9ARoRF0Ib6gFbrgJtowE38QGMBGEbAdMC9wIhpQFAIFt+ZUMPwwHWAXgaQCQBGAH4AcUNPw4LOgc/CEYL0gEh4gEdVw0fFDgeiAFYfFYtILMCtgQAA1IXdhE/AC8AAdACAUQBAM0CQ7kDAAE5xwMAoQI6lQFQzQJ7DgdGEy8DAcsBAAVWE3YPNwAvAAHCApkB5wEBOd8EAAE6nwdNAANSFXYTQwArAAHkAgFEAQDNAkO1AwABOcMDAIECOp0BTsUCeQ4HRhMrAwHLAQAFWhN2DzMAMwABwgKlA7cGbHGIA7EB/ANznQIZAxVyD6IBYx9NlgNY6gOyAn/0ARkT2gGRAfIF0QHDA0EjHLwCTvgD5AGZAXjtAwDHAdAEATfnBAABOKELawYbRwUB3QOLAwABmASTAhcGIV8HAdUDjwMAAZgElQyDAwAAfC+oAUFJHQ4fWwD3EgAfONkPADmoAgAAcCuUATs5HQofVwDTDwAfOPEMAIUCpgIAAHQroAFBQRsKH1cAkxEAHziNDgCxAfQFAACMATXAAUtNIQ4fXwC7EgAfONkOAN8H8gHoAQOEAjdkTSJJejGuAQNfIgI8dnpHJpMNB/gBF4gCT1RZMk2KAS22AQhbKAAwKl5OWCcgsQT9DQAFViGeAR1nAEsAAZYHrQO0ATsbhAIj/AFrOGdWSaIBEVsmDjJOanJiMyQrhAP1AXadA8UBFgtOCUcDcokB/gKZAu4D+wGfAlsnEKQBWpwC1AHsAeQBqAHgAS1kmQIAATmvCAAjOg=="],"离":[1000,"DQsUCQsLDBsNDA0ECwvpDKINgAIIqAIrcEsOT3Y7ugELax4SQJoBelMklQbbBnJd2gLRAfoCwQGnAT8DGtUBAApZYm9HD88B9gEAAGAMGQhIJJgBfowBkgFwkAEZNsEEAOMImQR8ArADCqAEEp0CCgUdtgEhigVzjwM9M7gJAg8+F08FAaEBBgBGALoBALcBAAF2AXjZAlttIQGrAx0Ae2XHA34kFmwwLQpXSQGwA/EEGpADE4QEUaACY2hjJk2CAR1fEkoyrgKAAaYDhAH/ATSJDYUF0QF40QOvAQ4JUhc/BQGzAwBFTmf6AT+DAgkCMiJKJxYqGIYBJIsBDAEaAABsA5wBA5ABAyUALAAkFAESAf4DqwKQBQ4NPgtDCIYBSZIDiwHuA3GLAiUfGtgBOpADpAHAArYBXVJX8QaAAiGsAmV4awpfcjumAQNbJgo8YoABigF6SyzPCc0EAAt6IbIBG18ARwABhgYBZAEA/QNjyRIAATnrEgDVEK4CATeLEAABONkSzAMGEzodUwMB7QMAB3IVsgERWwBTAAHuBL0ElAIAAFwllAE7nAFFQR0OH18A0xsAHzqdFwA="],"秋":[1000,"CQwREA4MCAoNCtke6ggSD1IRPwayAV+aA68BywE/LxJIPKABogGkAbYBRVybBL4CBv8BEr8Ddv0CtgLBAsYEhQLfA2cnHuwCergDmgLgAcwCUIADAMADAYQC2QQbAhdCG88G1QJUdxC/AVqLAU8nMhuiAQ2OARwnJiYyVFhZHkAahAFeWHYBPLkG1gIUtwJ03QPsAeMCoAP7Ab0CVwcXqgET2gGNASNntgKEAbIC5ANqvAUHyAOvDM8F6AEriAJtZGseW3IzngEAUygCPEKAAW54Py5BywcABVohpgEZbwBTAAHADMkDXAffA371AaIEnQODA58BLxigAXD0AZICuAGsAjWOAdkDAJ0FmAMiDYIBA1sOsgEZ4gM1mgQngwIJCxjYASrMA3SUA3qBATSlAc8DAACAATmwAU9BIQofWwCvDAAfOv0IAA=="],"种":[1000,"CQQLDQ0KDQoIDI0PzAStDAABN6sMAKkE4gjpBB8GGUIhYwcB7QwAC2ologEbUwBTALUGhAsnAM0BcrUDpQESC1IVOwcBtQUCBXYZpgEVRwBHAMMMygYBXAEAwQNbzQoAATfjCgAB9QUACWYfogEbWwA/AI8MygXFCADZAZoBAACEATu0AVFJJQ4fVwCTDADZCKwFlQTZASINfgNjDq4BHdYDOY4EKf8BCw8Y2AEqwAN4iAN83wO9BOUDAAEfeoMCkgS1A4cDqQEvFpwBdvABpAKoAb4CYfYDyQNaAdcMAAdeH6IBGW8AUwDJA5AI8AEnjAJlaGcaWXI1pgECUyYCOkp6bnI/LA=="],"称":[1000,"CxkLDQQMDwwICgwKvRjaCAATRhs/AwHJBwBNTnHyAUGDAgsGNiZQKxoqHI4BJI8BDAEcAAB4A6wBA5gBAx0AMAAgEAESAYoIHbkCGil7AYIB3QGOA+0CgwJ7NxBgZqQBiAJ4qAIhkgGZCQuMAmm0AtsBfMUBEpkBfle6AQFrNgBWMrYBVrgBcrABN069A7IDATnXCwABOqEFsgIKE0oXPwGeAdsBsgPpApcCeTMQYGioAYoCiAGqAiWSAbEJgQP1AXqpA8kBFgtGCTsBPim2AWPGAV9XIScMGDQohgEkggEJMPsQnQPsASeEAmVgZxZVbjOaAQBTJgo4TnpqcDcsQeUHAAdWHZ4BG2sATwAB2Ay1A1oXgQR2/QGCBK8D+wKlASsWlAF27AGcAqQBtgIxlgHRAwClBaQDTiG3ASCuARfaAymCBB33AQcLGNABJsQDapQDcoEBLmHlAwAAhAE5sAFRQSEOH1cA9wsAHzq9CAA="],"移":[1000,"DQwEDA4EDA0MCgoIDA2ZGbQLMwCBAnahA7UBIhd/A44CgwKCCOEC/wVNFxrkBHLMBogDxwT8Ab0HAAE5+wcA0wF38AEGmAIveEsGTWo3qgENXyAGKlZSekpDFqEJ0QQvAIECeJ0DuwESDUILSwO+Ac0B+gSxAqIHxQHzBC0THJAGbNAHnAPzBLICjQgAATnPCACzAWuAAgmgAj90VQ5RcjeuAQdjJAYuUmB6VkMezQG2CckEUwoNPg1LBHpd8gK3AboDmwHzATMfFKQBQLACvgH4AdgBmQL7BIkEfxYZbwiGAWXGA9EBsgSzAa8CORsa7AFStAPmAdQC+AH3EtoBpQgA2QGaAQAAiAE7tAFTSSMOH1sA8wsA/QM64QMAAR92gwKSBLUDhwOpASsYmAF07AGkAqwBvgJZ/APBA1gB3QwABVohogEZbwBPALkDiAjoASOIAmNoZRpXdjOmAQJTJAA6RnZqbjsqjQHIBo0E3QEiDX4DXw6qARnOAzH+AyP3AQkLGNABJrADdIADeA=="],"稀":[1000,"DQsMDRoLBAoOCgoHDA2pC94HhQ4A5QGYAQAAVCGEATeMAT05GQofXwD3EQD9AZYFnAQRzAVVnANvoAFtFleSASVvEno40gOSAeYEkgHfAjq5A78C6QRbCg86E0sDaoUB4gKhAvIDgQLHAlkfFOgBdNgCsgLkAcACmQm/AycAuQFssQOdAQ4LUhM3BQHnAgBHOmXGATvPAQcAMhJKFxYSGFIgTwgBGgAAWAFkAR0AJAAYEAEQhwb0BMEEGwITPh1PAwH9BgAJZhueARNXAEsA+wPABsELAAE3vwsAyQE4AeMEAAdOJ5YBIWcASwABggWtAW6lAjmVB5gIrQSpARYRcgtfCt4BSeIEhwHKBWP3Ah8TGvgBKuADerADhgHcApAB5xa1BKUIAMkBkgEAAIABN6gBTUEjDh9XAMsLAPkDONUDAAEfeoEC/gO1A/sCqQErFpQBduwBpAKkAboCVfoDrQNUAdkMAAu+ATOfAQBLAK0DsgjcASH0AVtYWx5PaiuaAQBLJAYyQmpeZjMmmQGWBoUE1QEiD34DWw6qARvKAzH6AyXvAQsLGMgBKLADcvwCeA=="],"程":[1000,"DAsKCwQECgoIDA0NDe0M8AWVDADpAZYBAABYH4ABN5ABOz0bDh9bAJMQAA+/AtELAOUBlAEAAIwBN8QBT1EjDiFfAMMPAKcC9wLNDgDxAaIBAABcI4wBN5gBQT0bDh9bAOsSAO0ElAmBCgABN/8JAIEDgwLZAwABuQbXAwCLEpAJvQgAzQGQAQAAfDewAUtFIw4fWwDrCwCNBDLhAwABH3rzAZIEkQP/ApsBJxiYAWzoAY4CqAGiAknwA8kDWgHfDAAFWiGmARlvAFMAvQO6COwBJ4gCaWRpGlVyNaIBAlcmAjpKem5yNy6ZAaYGkQTbASIPggEDXw6qARfKAzGGBCX7AQsLGNABKrgDcIADeqEFdQFaAQDFA1nVCAABOeMIAAGNBAALbh+qARlbADsAsQqOBSMA0QFyvQOlAQ4LUhc7BQHNAwAFfh2qARlPAEsA"],"稳":[1000,"EA8hDAwPDQQNBAQEDAgKDQqlDcIDYHEMuQFmf1MdUiHWAQ4nMCIwWExRGEAWdFg8cAc8rQYKAhM6GTsDAbcCAA8oDU0AmQIAUACEAQAhAiAAKAgNDhwWUHAxSi0ADdUBUA80JQEdACl6M7YCF5cCANcCALIBALIBHjZKAUQBqgPdCifwAS+IAndkdxZldjueAQFXKgxEQpIBdoYBTzLfBXDgASX0AWNUYypRejGiAQZTKAg2MnJSaC8o5QKiB4UCggHJA8MBGg1GBzsBZiX+AVeOAk+DARkvADgsdHhkdiEolwG8AQIPPg9PAHJXxgKvAYYDkQHTATEjEHxA3AGyAagByAExXJEI9QEBOccIAE06kQitAt0BdsUDqQEOC04ZPwUBjQQAB4IBHbIBGU8ATwABrgWhAYsCATnXCwAjOsUMlwIBOY8NACM6nQ2kBAE3+wwAIzjzBIMC6AEhhAJdZF8WU24zngEAUyIKOE5wZmo3KE3nBwAHWh+aARdrAE8AAd4MtQNYG4kEavMBzgOhA9cCowEzFoQBcsQBlgKQAa4CKY4ByQMAhQWiAyINggEDWxCaAROqAyXWAxffAQcPGLwBJJgDZuQCanUqjQHnAwAAgAE3rAFNQSEKH1sAqwsAHzj5BwA="],"空":[1000,"CQsLDg4EBAsNDqkapAEAAFwlkAE9nAFBQR8OH2MAsxsAHzqFFwBLvgYAAFQjjAE7lAE/PRsOH18AvxUAGzipEQCHEeYGeH0QyQF6hwFnHWYf5gEeKzgeOHBSYRhkIKQBmgEXWskUgQGFAoQBxQPVASIXdwFGJc4BU94BS2MbIwwcLjR2KHQNKtsH4QUBvwXnAwABwAWZDuIFATebFwABOP0HtAKgAgbIAjl8XR5fjgFF2gEFdyoCSo4BlAFjLIkF0wO4Aw3ABF/MAoEBdIMBNmW2ASuLARZSQIIChgGyAoABvgJujwEqvwN9ngFJzgOXAaIEf6cCKRsUqAE0zAKSAaQCoAHkAZoBSTzpBJ8BDhFeEw=="],"立":[1000,"BQwPDQsLgQykDawCG9gCZZQBdQppggFHxgEHcyoWQnKKAZIBfk8yuQ6xBQoTRhlLAEph0gHxAf4BgwKWAv0BkwFvYwBQeJgBnAKUAagCeJoCKXaHDhW8AoMB9AKNAqgB8QEAvwGGAXHWAQd/PgJsTuQBeuYBjgHeAUtkiRTZBgAAaCmoAT20AUdJHw4fXwC3HAAfOqEXAKEB/goAAGQlpAE9rAFFSR8KH2MAixoAHzqFFQA="],"符":[1000,"CwwMDAoZCwsLCwoK1QWMBeUBlgHhAkEKCzoVNwMBrQYABXIfogEXVwBTAPUBugrFBH0OD1IRQwLyAdMB+gS3AuMCZSsUoAFWwAL0AaACnAKZBskClAIltAJvfHUaZ34/ugEBYywGQlKKAYYBgAFHNP8BogGZDwDRAZgBAACEATu4AVFBIwodWwDbEgC9CsAC1QQbAhVCGUMFAY8HAE9Sc4YCRZMCDQo4LlIzHDoargEqpwEMARwAAJwBA9QBB8ABAyEAOAAkEAEWhxCwDNkEaQ4RThU/ArYBuQH6A40CpwJTLxC4AXbAAuQCnQNf6AEV+AFNWFkeTXoxpgECVyYCRnKUAUcynQqqAtUEZwoRThU/Aq4BmQHGA+sB+wFLLxSUAWiIArwChQNx9AENlAJJcFkSUXY5qgEDWyIOSpYBmgFfMscNHK0FANEBjAEAAIQBN6wBSUkjCh9bAIsJAPUKOvkHAOkBlAEAAJQBN8gBT1ElCh9jAJsMAA=="],"第":[1000,"DgsKCwsLDBMKBwQEHQQN8RrEDAAAWB+IATeUAT09Gw4fWwDrCgABOrkGALsLiAEAAIQBNbQBT0kjDh9bAKcJAAE6vQUAvQkT5AEN+AFBVFEqSX4tqgEEUyYEPmJ+RyjdAbYBChFKFUcCmgGTAaYD2wHrAUUvEHxo2AGuAkGeAbsJkQLoARv0AVFIVzJNhgErpgEKUygMRFaQAT8wjQK8AQ4RThdDAr4BuQGCBI8CnwJXLxJ4TtwB1gHAAfYBPYAB8QORB4sBADUODisyhwE+iQEbLyEAowFfowN+LBSMASY9CH9HGCYwdDCAASx4CSzlC70DngLXAZIIqwK3BVEfGtQCRrgEvAG4A+IBjQF4vQQANd0EAgnOATGzAQBXAAHsCeEDAM0I0QQBN4cUACE4mRKoAgE3uxEAITjlEKcC7QFupQOpARILShE7Ax6nAYoBxwGHASlWF94BG5sBAAQuHlAvGCoWqgEmbwwBGEgBuAEDpAEFJQAsADQGFQgwElCgARWCATXSBAE39xQAIziVEwDRAXC1A6EBDglGFzcDAcECAAV+Ha4BF0sATwAB1gM="],"等":[1000,"DAwLCwoHGQsKCgsLC8kHiAOgAhHUAleYAWsCZXJFvgELayYOPnaCAaIBclsqowOOBf0SAOkBmAEAAFghhAE1lAE9ORkOH1sA/xYAqwL3A+EWAOUBmgEAAFghgAE3lAE7ORkOH1sA1xoAiwHWAo0YAOUBkgEAAIwBN8ABTU0jCh9fAPsbALEMhgS5BBkCDyoXPwUBpQPHAwDhBSPZBBkCFT4ZPwMBiQQAT1ZvigJFmwILCjYuUDMaNhyyASavAQ4BGgAAoAED3AEHxAEDJQAwACQQARaDDroMwQRrDhFKE0MCtgGlAe4D4wGXAkMrErQBZsQCtAKVAUOpBQDRAYwBAACAATW0AUtFIQofWwCHCQCtCzjpBwDpAZQBAACUATfIAU9RIwofYwCLDADfCSTYAR3oAVNIWSZNdiuiAQRLJgRGYpgBPzL5CZYC1QRpChFOFUMEogGHAaoDxQHrAT8vEogBYOwBlgK5A2vsARWIAlFgWyJRdjOmAQBXJgZKhgGaAUs2"],"签":[1000,"DQwMDAwKDg0LCgwLDAzZGYgBAABoJ5gBPbABR0UdAg8+DysAxxoAHzjNFQC/CuYEhAI7nAKJAVyHAS5tigE/wgEIWzIISjaeAVqUAT888Q1pEg9OFUMErgGTAa4D+QHvAVkzElBMqAHQAZQB6AE5cpcPH4QCO6ACiQFkiQEia4YBP7IBBF8wBEo+ngFumAFDPoUNjAIAAIgBNbQBSU0hDh9bAKsMAB843QgAb6gDiAFBrANf9AM/hAQf4QEBAxuiASu+AXcPR64CKKYEkAHKA8QBpwF2lQEJ5gFr8gTJAY4GlwHPAycXFogDTIwF0AHkA+oBjQFwqQVvEhFaFdEIhgQAAFghhAE1mAE9ORsKH18A2woAATixBgDnCpIBAACIATe0AU9JIQ4fWwC7CQABOs0FAIUIFYQCHZwCYWxrHl96O7YBAF8oBDxGfHJyQyrtAtABChFKFUcAmgGNAaID1QHvAUMvEoABZOABpgI9nAGPC7MC6AEh+AFfUF8qU34xqgEGUyoINDJuTmYvJoUE5AEKEUoTRwHKAdEBrgS7ArsCYy8SgAFYgALuAdQBkgJFjgE="],"算":[1000,"DgQEBA0NCwsKCgsLCxAL0QfCB80PAAE5yw8AAZEByQ8AATfHDwABkwHJDwABN8cPAKsBmgUBYAEA4QNf9QwAATmTDQAB/QQACW4jrgEZWwBDALUPgAYnANUBcLEDowEOCUoVNwUBzQQAB4IBGaoBFUsASwCzFJUByRcA9QGeAQAAXCOMATeUAT1FGw4fXwDrGwCZBMwLuQRjChNOE0MAsgGpAfYD6wGjAkUrEsABaMgCugKtATOBBgDRAYwBAACEATewAUtJIQ4fWwDfCQCxCzrxBgDlAZIBAACUATfIAU9RIw4fXwCPCwDrCCzQARfYAUNITyZDdieaAQZLIgQ6Wn43LKEJgAK1BFMGD0oZQwKiAYUBsgO7Ad8BNy8UiAFW9AGAAuECbeABDfQBPVRNIkVyLaYBAFMgBj5ufDso2wnNB8UEHQYTPhlDAxJZQpcBogF7ygJjqgRLpwMbFySUAzDMA3LYAZIBQLoBrQhswQQZAhE2G0cDAf0DAAdyF6IBE1MATwA="],"类":[1000,"CQ0LEQ4LCg0MC8ka9AsSEU4NPwJmKZ4CaboCaZMBKz8AVD68AZ4BsAGeAT1A2wMeAhM2GUsFAcsGAAlyHbYBFVsAVwAB2getBPsHAhNCHUMDFndaywHeAa0BqgOPAcIFcZ8EKRcgrAM+rASEAcwCmAGkAbABOMwBCXbZA9kBbG3sApMB2ANfoAQzqQINAxWKAROuAW8jV/YCNL4EnAGSA/oBe7wB1Qq0AQAAWCWMATecAUFBHQ4fXwCXHAAjOvEXAPcIxgWaAsMBzgenAtsEWxsaoAJK+APAAZgD2gGFAWqxBABlU6wDDbgEVcgCc3h3KmGuASmHARJaNooCeq4CdroCaIsBJu8K9gOYAg3QAk2YAWEIX2ZBrgEPZyAiOIoBeqYBak8o+RTfAQAAXCOQATecAT1BHQ4fXwCTGwAfOOUWAA=="],"精":[1000,"DgoKCg0EBAcLDAoKCwsbyQ2+C9kLANkBlAEAAIgBObwBTUkjDh9bALMPAAubAa0LANEBhAEAAIABMbABR0khDh9XAOsOAJcBsQGRDQDdAZABAACEATe8AU1JIw4fVwDrEAC5AZ8BAVwBALkDW+UIAAE3+wgAAdcGAAliIZ4BGVsAPwDRAfwD5QoAATfjCgAHqgLxCgABOe8KAJkDkAnNBBkCEz4dSwMB1QS7AwDfDbIFxQQdAhM2HU8DAb0NAAlmH6IBF1cAUwClA/AH6AEtiAJxZG0aW3IzogEEUyYGPE6CAWZ8NzC7B5QBwQgA1QGQAQAAhAE3tAFNSSMKH18AhwwA5QM61QMAAR927wH+A5ED6wKZASsWkAFu3AGMAqABogLjAtAF0AFTtAGjAQSFAW5TqgEFUzIQRA6SAS6OARs8kQkYgQRZDhFGFUMEYl/uAcMBf0c/DDBcYIoCsQ7/BCcAzQF2vQOpAQ4LUhU7BwH/BABHSmfmAT3zAQkGMhpKIxgiFn4kewgBHgAAYAOEAQOEAQMdACwAIBQBEg=="],"系":[1000,"CRYaGAoJDwwNDbkRSABLUm36AT+HAgkCMhpKJxgiFoYBJo8BCgEYAABsA5gBAYgBAx0ALAAgEgEOAbIE6QMAqQjuAxYPhgEJXxqFAQiGAS+uA2uSBHHCBGvCBFuHAiMBEr0BAA5hZmdHD+cB/AEAAJABDDEG3AEg9ANsgASIAdQDkgGAA4wBdTqHBBQOEXYLYxSJAQZqH8YCR/4CQ4YDO7MBEQEU0QEAClticUcP5wH6AQAAaAghCIwBFKwCUqQCZOwBZEEkrwm3BqwBAqgEBrwFDKQGEKUDCgUfjgMrhgppswY3Ff4EnAEBoAQCrAUI8QIEAx32AR/OBmGLBDGpFbQEIg2GAQJjFKYCFdoFI6YGG7YGD/8CAAci7AIUnAZElAZQqAVS9QEoowSZBuwCGdADafQBfzx7UlmyARl7ID5Q+gGoAbYClgGTATbPB9MEDg0+DUcEigFFggOVAcoDgQH7AS0fFrgBStQCxAGUAsgBUVS1CxOAAyHkA3f8AY0BPIEBVl3GARd7IjJCpgGGAd4BhAHuAXR3LA=="],"素":[1000,"DBYZGAoJDQ0MCgsKB6kRPgBJRmnuAT33AQsCMhZIJxYiFnYigwEKARoAAGQDhAEBgAEDGQAsABwQAQ4B5ALNAwCdB9gCEg9+DWcajQEErgEppgRfkgVZrgVNtwIZARClAQAOWW5ZOwu3Ad4BAAB8CC0G1AEU1ANM2ANetANo4AJgcSi3AykSDXYJWxqFAQJiFbYCL/ICK/4CI7MBCwEUkQEACkdWQzMLlwG0AQAATAghApABDrwCPLACSvgBTE0aywm3BKwBAawEBMgFBqwGDK0DBgEjrgMfqgpRswYrCdQDnAEAoAQErAUK7QIGASOGAhfiBkmDBCOhBtMDEg0+CT8IkgE3mgNj0gNR9wEZHxjEATb0AowBuAKYAV1C/Qkn7AIB6ANBnAJlaGkmWaIBKXcQSjLeAWaGAmaGAlhzHt0CqAPEAgucA03YAWs0a1JPpgEdcxw2Qt4BjAGGAnp7KsUD+AUAAJABM8QBR1EjCh9fALcWAB86vRIAjQRLAABYI4wBN5gBPT0bDh9bAN8bAB84xRcANeIEAACcATXQAU1ZJQ4fXwDXGAAfOrUUAO8EqAECEzYbUwcB3wTPAwABsgU="],"紧":[1000,"DQsNDAQLFhkYCgkNDAyNCNAMAhM6HVMFAZkEAAtyKaoBH1MALwABwAXBDDeQAYUBmAS9AcAFbYUDDQMXehO6AW0fUYIDMr4ErAGCA4gCd7oB9QcQ/QF2nQOvASIXdwX6Ac0BngeLAoMFNxca/ANa1AWuAp0ByAGBAgABOeMLACM6AWICEz4dTwUB1QQAC3orrgEfVwAzAAH+Ba0I5wwAR0Zp7gE/9wEHAjAaSCMWIhR6In8MARgAAGQDhAEAgAEDGQAsABwQAQ4B8gLNAwChB8wCFhF+C2cajQEEsgErqgRhmgVbtgVPtwIZARCpAQAOXW5dQw27AewBAAB8BjEG0AEU2ANM3ANitANo6AJmbSr/AiESDXoJWxyJAQJmGc4COY4DNaIDLcMBCwEUnQEADk1eSy8JowG+AQAAWAghBJwBEtQCRsgCWJACVk0g+wnRBKQBAIwEApwFCPgFCpEDBgUjigMh0glbhwYvG9YDmAEAkAQElAUM3QIGBSH+ARfGBkvvAyX1BskDDg1CCT8GkgE1mgNl3gNT+wEXHxrIATKAA4wBxAKYAV1CiQo39AIC9AM/pAJjcG0iWZ4BK3sOakLSAowB8gJ+owEqhQGuA7gCCZADR9wBY0BlOk2eAR9vGEI86gGEAYoCdnsq"],"紫":[1000,"DhYYGAoJDAwNCgcHDR8MwRE8AEdOZ/IBOf8BCQIuGkQnFiIUfiSLAQoBGAAAaAOMAQGIAQMdADAAHBIBDgHwAtkDANUGpgIWDX4HYxyNAQKiASOaBFeGBU+iBUevAhUBELEBAA5bXmVDDeMB8AEAAIQBBi0EiAIYzARiwAR62AN6iQEuvwISDg92C18YiQECahXCAjP6AjGKAyezAQsBFqkBAApNVlUzDb8BzAEAAFQGIQaUAQ68AkCwAkz8AU5JHIMK1QSsAQCwBAjIBQqsBhKpAwgFIaYDJaIKZ7sGN0HoA5QBAYgEAowFBt0CBAEh+gEXsgZJ7wMhuQzFAugCBdQDT/gBbUhzTle2ASF/GlJEigKSAaoChAGHAS6tAvQCuAIPiANTyAFnLGVOS6IBF28cNj7SAYYB8gF6byz/B8sDDg1CDUMKlgE3ogNn5gNT/wEXHxbMATaIA44BxAKcAWVE8QTKCQAAdDOYAUc5IQofWwCXBQABOoUCAOsEhgECES4XQwMB3QOPAxkBvAS9CWYCEz4bTwUBpwSzAxcBkAWZFP8BGg1yB1cOdhfKAi/yAiuvAQ8THJABJKwCZogCalEq0wM+BilzBwHlAwAVMA9VAMUCAFwAlAEAJQJEACUUHBRYaC1CLQARwQFYEUAnARsALYoBMdYCE7cCAP8CAMIBAMoBIEpQAUgB1gSXEP8EsAEG4AQahAYmnQMUCRmGAjGSBn+/BFMOEzoVHwM="],"累":[1000,"DRYZFwoJDQwMBA0EBA2tEUYASU5p+gE7hwIHAjAiRicWJhSKASKPAQwBGgAAcAOcAQWUAQMdADAAHBIBDgHuAuEDAI0HtgIWD4IBBVseiQECogEpngRhlgVhugVRwwIbARCpAQAOW3JbOwm3AeQBAACEAQgtBtQBFtgDUuADZrgDcOQCbHEunwMVEhNyEWcSiQEIjgEfzgND/gM54wEPARaxAQAGTVJXOw/HAdABAABUCCEChAEMpAI4mAJE5AFGQRqTCcMErAEBrAQIyAUMqAYSpQMKBSO6AyeyCmGzBjN19gOQAQH0AwDwBALNAgQBHeoBGZoGS9MDI9kFwQMODUIJPwiSATmWA23aA1n3ARsjGMQBNvgClgG4AqABXUbFCh34AgP0A0mgAm1gbzZbqgEpfxRiRsIClAHeAoQBnwEuoQL6AsQCDZgDT9ABaSxpTk2uARlzGjpA1gGKAfoBenMsvwO8BwGhBMcDAAGiBPkIANkBdskDqwESC1IVOwcB9QMABYYBG7IBE0sASwABjAWpAYUEATevEQABOLERgAIBOa8RAAE6rQHtAgALdiGyARtfAEMAAb4FAWIBAPEDYfkPAAE5lxAA"],"纠":[1000,"CQ0ICQsYGAsJCqESmAtxIQGTB8sCSbkBUjhjbn1HF68C5gFUICwoASAB2gbBBDoCETYXPwUBS8MDAAF2ASI3jQh8DrwDNqwETKUCKg0ZqgE56gTHAY8DbZ0M5AoCFTobUwUBpw0ACW4hqgEZWwBbAAHEDqsJ8QMSEXoPXxR9DmZH0gKtAZIDrwGiA50BvwE1BxbtAQAOZXZ1UxHfAZICAACAAQ4lDIQBMLQCqgGsAtAB8AHKAUFOfc4BDhNyD2cQhQEMUjfyAYMBngJ/ogJvhwElARjxAQAKZ3J5UxHfAZICAABsDh0MUCK4AYABqAGeAYQBmAEhOssF3QuQAQqIBDCIBULNAiQFFdIBQ44FuQHPA28eLUsJX8AFiAEE2AMO2AQWuQIMARm+ASvKBY8BvwNL4wH8BXQAkAME/AMGiQIEARdmGc4CSaoDV/MBKw=="],"约":[1000,"CQwgBAwYGAsJCeEWzAwKEU4ZQwK+AYkCmgSjA9MCjQEzEIQBdPgBtALIAdoCOa4B6QeBA/0BfqUDtwEWDVYTRwMKswIqvwNKswJytwFTK2Y3kgIztwEAADoiUisWLhzKASyDAQwFHlQBzAEJuAEFLQA4AEQOHRBQImCkAjyCBBHwArkBAAE5iwoAOTongQOMAjOsAn94fxprfj+2AQBfLAZIVpgBfpABQziHAoYCEhN6DV8WeQxmScoCsQGOA7MBogOhAbsBOQMY5QEADmNudVMP2wGMAgAAeA4lDIgBMrQCsAGsAtIB8AHQAUFQuQHaAQ4TdhFjDoEBEFI9/gGLAaoCjQGuAnmLASsBGOUBAApjbnVTEdsBjAIAAGwOIQpYJsQBigG4AaYBlAGkASE+kwbzC6ABCqQELqAFROUCJg0VzgFF+gS3AdcDdx4nRwn3AbwFiAEC5AMI4AQSvQIKBRnGASnKBYcBwwNHtwHwBXAAgAME4AMI/QEGBRmWASWuBH3bAkE="],"纯":[1000,"CwQICwsiCxgXCwkJ8Rr+AwE59wsAATqhAvQEAhM6GUcFAUefAwABdgEivQJVZR8B0wQZAGtLswNmIBJsMC0IT0kB2gSZDqADAABYI4QBOZQBPzkbCh9fAMMRAB86vQ0A1wHIAgITOh1PBQG7CwAfOBdNAN0BAEAAbAIhABwCMAgVDBgQNEY8YBkuLQAR7QFcE0grAR0AL4YBObYCGZMCAKsCAK4BAMoBJE5cAU4B0gzhCq0EAhM+HU8DAbMFAAdmF54BE1MARwABuAaXDCQSE3YPXxR5DlZFlgKpAc4CqQHWApkBowE3ARjZAQAOXWptSw/PAfoBAAB0EBkKcDD8AaoB9AHGAcABxAExSt0B8gEOEW4XZxB5EF5PugK9Ad4CrQGbATsDGN0BAA5bam1LDccB9gEAAGAOGQpMJJwBhgGUAaABcJoBHTrjBOULfAzEAzCwBEahAiQNE7IBQZ4EtwGDA3MaKUsLpwHGBXAGkAMU6AMg/QEQCRWeASvCBJEB4wJLtwHIBWAAxAIGjAMOzQEIBRV2I84DfZcCPw=="],"线":[1000,"ChgYCwkJDQwMDB79DaQJEhF2D2MWfQxeRb4CrQH2Aq8BjgOdAbMBOQMY3QEADl9qb0sR1wGAAgAAcBAlDIQBMKgCsAGgAs4B6AHMAUFOZdoBDhNuE2MQfQ5OO+IBjQGOAo0BlgJ7eysHFuUBAApfbm9LEdMBggIAAGgOGQpQJLABigGkAagBfKIBITyTBdELmAEOiAQ2+ARKuQIqCRPSAUv2BMEBwwNzGitLC6sBqAV8BMQDErQEGKkCDgUXugErngWLAaMDS7cBxAVkANwCALwDBuEBAgUbigEdhgRrswI18Rr9ARYPTglLBsYCywHmBZkCyga3AeMDOxceoANa4AXuAfgEyAKBAuAB4QHsAQAAbB+cAS24ATdJFwIPNhUnAfcRiQEnNp0NaDWOBAAAaB2gAS+wATdNFwIROhMnAb8PZyc25QpK3wLEA4wCBbwCQYgBVwBXbj+uAQtnIBoybmiSAVxDIEUsAhM6HUsFBt8BOK0DvAGDA+wCuQKxAmcsE0AAIRwwJpQBkgE5Qi0DW9MCcFMoXS8ZPiGyAQnGAR66ATRLHOYCjgG2A/wC5gHIA1KEBAGWAg=="],"细":[1000,"CRYEBAQYFwwJCZUNtAzdA1nFCADhAYIBpQOnARYNThdLBQHRCwAFWh+mARtvAEcAAawMiwkAAYkMAAu2ATOjAQBLAAGEDbUJDwH/CocDAAGAC4EI6QoBOZ8MAAE6lQzcBQE3nwwAATjzAdoCDhF2DWMUfQ5eRZoCqQHWAq0B6gKZAacBNwMY2QEADltmbU8PywH6AQAAcBAdCnQwjAKoAYACygHIAcQBOUrJAfIBDhFyF2cQfQ5iTboCvwHiAq0BowE7ARjZAQAKWWptSw/HAfgBAABgDBkKTCagAYQBlAGgAXSaASE88wTnC4ABDMgDMrgERqECJgkVrgFBpgS5AYcDcQoRNh8jBasByAV4BqgDFpAEIpUCFAUZrgEt7gSTAYcDS68BxgVgAMwCCJQDDtEBCAUXeiPWA32bAj0="],"终":[1000,"Cw0MCwwOBBgXDAkJ1Q32AbADAuQEM4QDUcQBYzBdRkeeARtnEGo0kgOKAZIEjAGzAjahB+gKChFKFUMAwgHjAZoE1wK/AnEzEogBYPQBggLQAaYCPZgBba8IxAILgANJrAFhAF1uRbIBD2ciKjaKAq4BywFMW7oF7AHVAcgHlwLBBT0DFZYBHZoBaxdZsgNM4gTiAZoDqAKXAbAB/QeMAYkCfKUDvQESDUYLSwOaApkCsgipA5sGbxsanANgrAWUAugD0AKFAbYBzQEAATfTCQA1OIsD0wEOE3oNXxR5DFZDngKpAdICqwHmApcBnwEzBxbpAQAOYXJzSw/bAYYCAAB0ECEMbC6AAqgB9AHIAcQBxgE1SpkB9AEOE24XYxB9EGJRsgK9AdICqwGXATkDGOUBAApfam9PEdMB/gEAAGQQGQpEJIwBhAGIAaABZJwBGTqvBOcLgAEMyAMywAREoQImCROqAUOiBMEBiwN3DhM2HSMFkwHWBXgEmAMYgAQgiQISCReiAS3aBJcB9wJPuwHSBWAAzAIGkAMOzQEIBRV2I9YDfZcCPw=="],"经":[1000,"CwsNEAQEChgYDAkKkRuYAQAAWCGIATWUAT1BGw4fXwDPEgAfOMEOAIcFvAj8Agb8AzesAl98ayJbogExewxWLvIBZJYCZpoCVHcgmQK2A6UCiAHNA8kBDg9GC0sBygGZAeIElQL+BdkBtwNHHxbsAUjIA7gBlAPSAbwC3gFpbJkCAAE39wsAIzjpCYkHAfkE3wMCAfgEzQagAQAAlAE3yAFRTSUOH1sAtw4AHzq1CgDbCLwEEhF6D18UfQ5mRc4CqQGSA6sBmgOTAb8BNQMW7QEADmV2dVMR2wGSAgAAfA4hDIABLrgCpgGoAsgB7AHIAT1KuQHUAQ4RchFjEIEBDlI3/gGDAaYCgQGqAm2HASUBFu0BAApncnlXD9sBkgIAAGwOHQpYIrwBggG0AZwBjAGaASU6gwbbC5ABCoAEMoAFRMUCJgkTxgFF+gTDAccDdQ4VNhsjBZMB0gV8BMQDDrAEFq0CDAUXtgErjgWJAZ8DSbMB3gVwAJQDAvgDCIkCBAUXZhnOAkmqA1f3AS0="],"结":[1000,"ChUEBwoLGBgLCQqBDrIF3QNdwQYA2QF6nQOdARILRhM/AwGBBQAFygErrwEATwABwgX3BgABmQUAC7oBKasBAEcAAYoGvQujBAE5hwkAATqlB9YMAhU6G08HAf8FxwMAAdIGxQeXBQAAlAE5xAFPTSMKH1sAuw8AHzi9CwDJAroEAABYIYwBNZABPT0ZDh9bAL8RAB84tQ0A3wt9EhF2D2MUfQxeQbYCowHyAqkBggORAbMBNQMY5QEADmFyc08P1wGEAgAAeBAhDHwuoAKiAZACxAHcAcIBPUrBAfABDhNyEWMQgQEOTjvyAYUBkgKDAZ4Cc38pAxjlAQAOYWpxTxHXAYQCAABsDhkKVCK0AYQBqAGeAYABmgElOsMF3wuMAQz4AzTsBEi9AigNE8IBR+oEvwG3A3ceKUsNnwHMBYABBrgDFKgEIqECEgkXtgEtigWZAZcDT7sB2AVsAOwCBsQDCO0BCAEXWhmqAkn6AlXbASs="],"给":[1000,"Cw0NDQwECxgYCwkJzRBpAAdyI6oBGV8APwABggYBXgEA1QNd0QgAATnjCADxBjrRAXS5A6kBDglOFzsDAeUEAAN+GaoBF0sASwAB+AW3AvAHUFmQAp0BzAJ/6AJhrQEhBxmaAl8rlQHWAVTqAvIBkgKeAleSAYUCEA4RThFDApoCowKCBpEDzwN7JxbgAWisA6gC7ALiAnnAAYUHjw0BOdMJAAE6iQeSCAAAVCOAATeMAT89Gw4fWwCrCgAfOrkGANsHngIOEXoTXxR5EFpJogKzAd4CtQHqAqEBowE7AxjRAQAOWWpnRw3DAe4BAABwDhkKeDSQAq4BhALOAdQBxgE5ToUCkgIOEXIZZxCBARBSO+oBjwGaAosBogJ9fysDGN0BAA5fam1LD8sB+gEAAGQOGQpUJrgBiAGsAaYBjAGgASE88wWDDHwKzAMwwARCqQIkCRe2AT2yBLEBkwNvGilLC4MBsgV4BqQDHIgEJpECFgUVpgEv3gShAfsCU5sB6gVgAMgCBpQDDs0BCAUVdiPWA32bAj8="],"统":[1000,"DCEPGBcLCQkXDAkMC9UYiAcAEwAlAQsBvQUAExwPMQCJAQAoAEQAGQIUACAKEQwcGFiOAS1ULQANhQJUETArAR8AKWo5hgIf3wEA6wEAogEAogEkNlQBRgHABv8B/QEAUza3AZ4BuQG2Aq0B+gOTAfsCNRcUsAJU+ALEAcgB1gFQ2AEBYgHuAeEDAN8FngISEXYNXxR5DFpDmgKnAdYCrwHiApcBpwE3ARbVAQAOWWZvSw/TAfwBAAB0DB0MdDCIAqoBgALKAcgBxgE5So0B9AEOEW4TZxB9DmJPugLFAeICswGfATsHFuEBAA5bam9LEcsB/AEAAGQQGQhMJqQBjAGYAaYBdKIBITzjBNMLjAEK1AMuxARAnQImCRW6AUO2BLUBlwNtFidPDXuqBXQEpAMQmAQalQIOCReyASn6BIsBhwNHwwG+BWAAyAIAlAME0QECARl2HeIDZ5sCM+0T2AIOE24TZxCFAQxyN/oCfZoDbbMBIwEU2QEACl9qd08R1wGIAgAAbAgdCFwY0AFexAFwnAFuLSh3+AKQAgm0AkeAAVsOWXY9vgEJZyIWNF5qfmA7JMsEgwasAQDQBATwBQqNAwoFH44CI4IHa7sEOcUJxgOwAivkAnegAX8IcW5JtgELZyYaTpIBngHCAZQBXzi1BPYCAABUI4gBN5QBP0EbDh9fAKMSAB86lQ4A"],"缓":[1000,"DwsMDgsKDAsEDQwYFwwKCeUS/AcauwGiAdUCqgKvAtYD/QHfAl0fFswCmAH0AvICpAGgAxHeAYUN7gIOD0YVQwKGAVu+Ar8BjwFFNxAkOlyeAVyuASlS7QQKHg1+AlsSggIRsgUZ4gUJ2wIEByD0ARCQBDKABEC4A0KhASDVAYEGAABYI4gBNZQBPz0dDh9bAMcTAB86tQ8ARY4DAACUATfIAU9RIw4fXwD7EAAfOPkMAL8L/ALgASGAAl1gXxZRajOaAQBTIgY0TnJiajcoqQUs3AEn7AFjUGMmT3YvngEGTyYATm6uAT8+qQjdBgE3/wkANTiNAQCMAaMBjATNAbQFdYkDHQcVfg+mAWcnTfICPLoEtgGOA5QCc84BmQcO+QF0kQOxASIXfwOCAoEC8gfHAoMGQxce+ARkvAbsAqkB+gHXC/4EDhF2D2MUeQ5SRYICqwG2Aq8BxgKdAZcBOQcY3QEADl1qb08PywH8AQAAcA4dDGgy9AGsAeQByAG4AcYBMUyhAf4BChNuF2cOfRBeUZoCxQG+ArcBkwE7AxjRAQAKVWJlRw+/AegBAABYDhkIQCiQAYoBgAGgAWieARU6iwTpC3gMqAM4jARMjQIoEROiAUHyA7kB4wJzBhE2HSMFswG8BWwC5AIOuAMW4QEOCRdeGbICTfYCWdMBK7MBvAVcAqACCuACDrEBCgUXZiGaA3vzAT0="],"缠":[1000,"DxgXDAkJCw0NBAQEEAwKC9ULmAkSE3YNXxR5DFJD/gGrAa4CrwHCAp0BkwE3AxjdAQAOWWZtSw/PAfYBAABsDhkMaDLoAaoB3AHMAawBxgEtStkB/gEOEW4XZxB9DlpPngLJAb4CtwGTAT8HGN0BAApZZm1LDccB9AEAAFwOHQxAJowBjAGEAagBYKIBGT6bBNMLbArwAiTEAzThASANFYYBOZ4DpQGjAmMKEzodHwWLAaQFaALkAg7AAxbpAQoFF4YBJZYEgwG/AkOzAbQFXAG0AgCAAwLFAQIBGW4dzgNhgwIvnRC6BoACA6ACOWxRGlF6OboBA2MiCkSOAYQBVyiFB/MDtQFe8QKLAQ4HQhMvAwHzBAAFaheSARU/ADsAAfYF8wbZBQAHWh2OARdPADcAAZgGAVIBAIkDUZ0IAAE1rwgA9QQ2AfcJ7wIAAfgJoQaLBQE3xwkAATjNCcgCATnLCQABOpMGwAQBRvEDWUMAAbcEAIUBOpcCxgGPApYD8QHfAmEjEJQCjgGMAsYCVOQCAbgBAboE/Q+kAQAAXCWQATecAUFFHQYPNg8rANsQAAE6gQwAzQHvBwAAhAE3uAFPTSEKH18Ajw4AHzi9CgCtAqUBAABUIYQBN5ABPT0ZDh9bALcRAB84uQ0A"],"缺":[1000,"DQ4RCAoECQ0ICwoECgzBFbYFMG+UAuUB7APLAfECSQMVqgETugFlE2faAUyuAtYBwgHwAW7qARtgzQHSBwITOh1PBQG/BQKpAW6/ApoCmwLqA+cB/wJTIxaMAmTYAvABwAGQAlCqAgGgAQGSBr0F7QLRAWyZA5sBKht7CwGzBJcDAAGMBZEE3wMAAHA5lAFRNSEOH1MA1w4AHzjxCwCTAfYEATeHCgAjOL8NgQl4ArQDDqQEFKUCDgUdwgEhpgVzlwM7uQGEBV0bAdEDpwI1pQE+GFl+YUcPswHWAUgUJCABGgGOA+0DQAINMhc3BQFT+wIAAXoBIpUNHwIPLhc/AwHhBAAFWhWGAQ9DAEcAAdIF5QHcAgAAiAE5tAFPSSMOH1sAhw4AHzi5CgDbAcgDAa8JkwMAAbAJvQWYAQAAjAE5vAFRRSMKH1sAlwoAATidBgDXAfwBChNKFT8BjgGxAYoDowLzAWMzEExWkAHgAXT6ASF8"],"罚":[1000,"DAoOCgsEGQsEBA0NBIUFOGwQ8AJAyANW8QEuFRNSKZICfeICmQHPAVG5AZ4GbR8BlQSTA1PRAVYwRRprWkUzD7sC9gGIASZIJgEeAdwDLTTBAWjpAqcBFglWF1cDIRIBS6sDAAGgASv6AvgBApwCM3hPDk9uO7IBC2ceGkCiAYYBTyyNA+8CATfjBgAjOPkazgIGFT4ZQwUB+wYATU5t+gE/gwILBjQqTC8YLhiaASabAQwBHAAAiAEDuAEFqAEFIQAwACQSARQBwAfnAn0CEz4dTwMBnwUAB2YXngETUwBHAAGkBqEE7AQBqQOfAwABqgPHAwABqQObAwABqgOZDQDVAXK5A6cBEgdKFzsFAdkCAAV+HaoBF0sATwAB8gODEeMDAAlyH64BGV8AOwABqAQBYAEA6QNfuRIAATnfEgDREscCATe/FAABOA=="],"羞":[1000,"CwQMDAkMBAsLCwsLmReoAgE33wwAIzj5DbYKBhFGF0MBcjvOAo0BowE1ZwAwNFiAAVCGARU05woHkAIHuAI/gAFdElt+Pb4BB2skDjJaaHZeQyCtDaUIuQFwvQOpARoLOg03A1/dBMsDAG22BZcDAA5FMrUBPr0BOq8BG0OrAwAYRDSyATDCASyyAQ1E5QgAATn3CwAjOtUF0AVetQLSA40EsgajA+sEkwEnGMgDoAHwBLgD7AKOBEWeApUEAPkJ3wkAAFgliAE3mAE/PR0OH18A9xcAHzjhEwBjnAoAAFghhAE3mAE7ORsOH1sA8xUAHzjlEQDlAqoDAABYJYwBN5gBP0EdDh9fAKsYAB84jRQAsQPjAgAAWCOIATmYAUFBGw4fXwCvGwAfOJEXAA=="],"考":[1000,"CBALDx8EBwoLjRDuBRYrVoEBVoMBHyshAKsBYa8DggEwFJQBKD0GiwFFJCpMfEh4DSTxC6YBAABYI4gBNZABQT0bDh9fAOMQAAE6uQwA/QXYBRINSgtHCPIBjwG+BaMC4gaLAt4H2wGfBEkTGtwDZoAHkAKIBrQC9ATCAtEBlgHDAqcJ7QFsnQOpARYLRhE/AR59ZsEBlgGDAWMfXh32ARuzAQAALB5ONxg2GuYBKo8BDgEYZAP8AQfYAQUtADQAQAYhCiwQWGpIogEZZr0BAAE5twkAITqFArwJAhMyGUsFAa8E3wMAAfwE/QaDAQAAiAE7vAFPRSUKH18ArxAAHzrZDACpCqMBAABYIYgBOZABPz0dDh9fANcbACM62RcA"],"者":[1000,"CAcLCw8NDQQE2QukDdkEGQITNhlDBQGDBdcDAMsHkgPtDAD1AZoBAABcIYgBN5wBPT0bDh9bAI8RAI8DtwK1FwD5AaABAABcIZQBO5wBPUEdDh1fAOMbAK0XtgWFBLkBFg1OB0MMggKZAboFtwLmBp8C8gfxAbsEURce+ANsoAemAqgGzgKABdoChw+HBgFiAQDtA2HVCwABOfMLAAHxBQALbiOyARtjAEMAtQ34BicA3QF4xQOtAQ4LThc/BQHRBQIFggEdsgEXSwBPAKcLpgTVDQABOdMNAAGjAtUNAAE30w0A"],"而":[1000,"Bg0bBwcMCt0GWwANbiWqARtjAEcAAfYJAWIBAPEDYYEUAAE5pxQAjRE61QF2xQOrAQ4LUhc/AwGDBwBRQnPiAUXrAQsGPBZWHxwaHGoqawgBHAAATAFoA2gBHQAsABgSARIBxgfPA/UIAAe+AS2nAQBPAAGmCbkDAPsGjQkAB7oBLaMBAE8AAcoJsQMA1QymBAAAZCegATuwAUVJHQIPPg8rAP8bAB84+RYA6wUFXkfqAZcB8gGJAW8vQwAQNCCOASCaAQk+"],"耗":[1000,"CgwhCgoKCwoMCwvNGZYNwQPDAUIdrwEcwgEdmgQ31gQrnwIJDxyAAiaoBGjcA3b/BdEByQMAABMAKwEPAa0JAB04FVEA/QEASAB4ACUCOAIpFhQSOE5AaB00LQAVhQJYE0AtASEAL349xgIbpwIAwwIAugEAzgEkTlwBUJ8RyAWhCQDRAYoBAACAATWwAUtFIQ4fWwDXDAA56AKhCAC9AX4AAHQxpAFFQR8OH1cAqwsAU9wC2QgAyQGGAQAAfDOsAUlFIQ4fWwD/CwClBPgCuQQdAhE2G0cDAcUNAAtmHaIBF0sAWwBTyAfRAwABH4IB2QGSBOsC7wKJASsWlAFk8AHyAawBhAKtBA34ASOUAmNsZxZZbjemAQBXJgY6Unp2cj8qjQXCAokKZMkBrgEAAKABL9gBQVkfAA82FSMDlw6JAWPtAskLcs0BrgEAAJwBL9gBQV0fAg82FSMD0w+XAQ=="],"肆":[1000,"DwQECw0KCgoXCQwGCgoKCuUZ6gYBOY8LACM62Qu6BAE5jwsAIzqtCOABBhM6HU8FAakNAA1qJZ4BG1MAUwAB0A7NBf0BwQFqoQObARILUhc/BQGxBAAFcheWARVDAD8AAcIFzQKNCAAAjAE3vAFNTSEOH1sAtw8AHzjVCwAJwgMAAIQBNbgBS0khCh9bAIcNAB86tQkAvQW4BQAAYC2EAT8xHQ4fUwD3EAAfOtEOALMSwwQKE2oXZwyBARBWQf4BlQGWAokBdy0DGOUBAAZZXndLEecBgAIAAGAOGQY0HGxsXH5IfBEslwPPA3AIlAMe9AMsiQIYCReaAS22BJ0B3wJV5QWCBIACO5gCiQFggwEqa4YBPbYBCF8wBEg6mgFilAE7PN8F3AjtA10zAAHLBrcDAAHMBrEHmwMAAIQBMbABR0UhCh9bAOMHAAE4jQQAyQGUAwAAgAExsAFJRR8KH18A2wcAATqJBAD9AZwDAACEATW8AU1NIQ4fWwCrCAABOLEEAM0CpwUAAIwBN8QBS00jDh9bAJsNAB84qQkA"],"能":[1000,"CxcJDA0gDRsgDQQErQvADA4TchVjEIUBDnI/7gKPAZYDgQGzASkBFtUBAA5damVHD8cB8gEAAFwMHQhYGsABbLQBfowBfiEsrwXHA5ABAOgDAOQEBsUCBAEb0gEh2gVnxwMziQiyA5gCH8ACZ4QBcw5ndkGyAQdjKApEZogBlgF+UzLJE8cHHg9yB1sMehnWAj3+Aje/ARMTFpABLLQCeIwCfFEy/wMqCi1zBQGvBAAVMBFRALUCAFQAkAEAJQIgAiwKFQwgFlh4NU4tABHjAVgTQCkBHwAtigE91gIbswIA8wIAxgEAygEiSlgBTAGyBZ0MiAUeD24DWwx2FcYCM+YCL7MBERMaiAEorAJuhAJwUSqnD4EF0QF2yQOrARILUhc/AwHvBQBNQm3iAUHzAQsCOBZQHxoeGm4obwgBHAAAUAFwA3ADHQAsABgSARIBtgbxCsAFBilzCQGZBAATLA9RAKkCAFAAiAEAJQIgADAIEQwcFlxsLUgtABHPAVgRQCkBHwAvigE7zgIZqwIA6wIAvgEAygEiQlQBTAGaBfMK6Q0AC2YhogEbXwBDAAHcCAFeAQDFA12BBwABOZMHAO0G2wMBOfsIAAE6iQmUAgE5+wgAATo="],"腊":[1000,"DQQEBwcKCg0NEAQEBBudEC6ZCgABOZcKAAGQA5kKAAE3lwoAK9IKqQQZAhEuFz8FAb8FswMA2QaKBq0EGQIRKhdDBQG/BbcDAPsJtgO5DQDRAZQBAACAATmwAU9FIw4fWwDvEAB33wK9DgDNAZYBAACAATmwAVFFIw4fWwDvEQCtDK0BIwDRAXCxA6EBDglGFTcHAdEFAAV+Ha4BF08ASwCLCugGAV4BAN0DXZkIAAE3qwgAAfkFAAluI64BG18ARwDbC9YNARQBROUDVz8AAbcEAIUBFrMCbrsC8gGpAt8BfTMQeK4BYIoDFJgDAbwByQG6BOkFAAE55wUAAZcD4QUAATffBQABowPhBQABN98FAJEE5gcnAMUBcKEDoQEOCUoVNwUB+QoASz5r3gE94wELBjYaUB8WHhhyJG8KARwAAFgBeAVsARkAMAAgFAES"],"自":[1000,"Bg0NBAQEDNUFvAoBaAEAjQRnzQ4AATnzDgAB1QoAD24ntgEhawBPAMEQ6gsnAO0BhAHdA7sBEg1WGUMHAbEKAAeCASPCAR1XAE8A5w68COEQAAE33xAAAfkC4RAAATffEAABgQPhEAABN98QAP0Fsg3NBTkGE0IXRwFqQ8ICoQGjAT9TABw4LI4BII4B"],"至":[1000,"BxgKCw0HCwvVEbgKChN+D2MUjQEKdi/eAm2eA2uuA1e/AR8BFtkBAA5jcnNPD9cBhgIAAHQMKQiMARzEAnK4AogB+AGIAUk0iwnpA7ABArgEDtgFFrwGHK0DEAUfkgM1mgqJAdMGT+EU2wQAAGgnpAE9sAFHTR8OH18A/xsAHzjlFgCPBbwKkAMp+AN9jAKPAUiFAU5ftgEbfyI6RMYBjgH2AYoBggJ8dzAN8wMCEzobTwcBlwbvAwAB7AalCqMBAABoJaABPawBR00dDh9jANMWAB860REA5QOmCQAAaCWgAT2sAUNNHQ4fXwCzGgAfOK0VAA=="],"致":[1000,"CxcJCwwLDgsMBwsMgQreCg4TahVnDoEBEFo9ogKNAbICf4sBKwEY3QEACltqcU8PywH6AQAAXAwZCEAchAFkeHxcdhksywOxA4gBBuQDFuQEIsECEgkb0gEp2gWPAccDS/UXvAQAAFwliAE3nAFDQRsKH2MAgwwAATq9BwCXAoQDBhFKGUMBlgGTAtoDqwPHApEBMw54fMQBtgKUAdwCIa4BhQrNAzLpAfoBpwPCA+0CygWhAoMEYx8UkASoAfQEsgOwAoAEJZgC8wUXSM8BiALlApADpwKoBOkB5QJTCxGmARHKAV0vT5IDigH6A5QDlgL+A0OkAqcQjQikAQjcBC6EBkCZAyIFGf4BP5IGrQGzBG0mKUcJqQeaC4QCJaACZ3RvGmF6O7IBAV8oAkBSggFyekcugQG9AwITMhtLAwGBBccDMQGABpEGgQEAAFghiAE1mAE/PRsOH1sAnw0AHzqJCQDFAsAIAABcIYwBOZgBPT0dAg86DysAlw4AHzj1CQA="],"舌":[1000,"Bg0NBAsHD+kF0gQBZAEA7QNjhQ4AATefDgAB/QQAC3YhsgEbYwA/AIEQgAYnAOEBfNkDsQEODVYXPwcB1QQABYoBG7oBFUsAUwDPDsoB3RAAATnbEACPBqIInRcAlQK0AQAAZCecAT2sAUdFHQ4fXwCLHACtDNoD6QMyAbcHAADSAQC7AQBXAKkJ+gjtA+sBIg+GAQFnFoICGY4FLdYFJeYFF98CAwseyAIaxAVQuAVc0ARg"],"舍":[1000,"BxwEDQ0EDAvZEJQMkgFjvgPHAZ4EtQHSBJMBqwIzFxiIAkSIBMgByAPeAcwC4gFBXq0FUwoTUhNfA4wBS5QDe9QDX+wDR+UBFwMfjgETsgF9Fz2yAkCuBLIBugPmAYEG4woBOcsPAAE60QyiA90BfNkDsQESDVYXPwcB1wMABYYBG7YBE0sATwAB8gT/CrMEAAl2IbYBG18AQwAB/AQBYgEA8QNhsQ0AATfLDQClB5oFAf0E5wMAAf4EnQuRAQAAXCGUATWkAT9BGwIPPg8nAL8YACM4+RMA/wLIAwAAWB+IATOQATs9GwofXwDPDQAfOskJAA=="],"艮":[1000,"CQ4ICQ0EBAQND+UI6gt5IwGFC9MDTdEBUBhLNmVqOzcN5wH8AYgBIEguASgBsgoBfpEEYy8AAXUAAOYBAPcBAAF2Z7cLfAjUAyrQBDyxAiANFcYBOcIFwQG7A2f9DqQN4QF81QOzARIJVhk/BQHJBQAJggEhtgEZUwBPAAHyBs0B4QUBN6sPAAE4pQ/wAgE3nw8AATiRD/ICATePDwABOKUV/wcSDUIHQwqeASWqA1HKA0njAR0fFqgBPOwClAHAApYBZTijCkpsrwGAA/0BkASpAYAFZ+0CHQcVlgERxgFrL1POAjaeBJgBngPeAZ4CtgJT1AE="],"艰":[1000,"DA0IBAoMDQ0EBBANBJ0Q0AtxIQH/CqsDRcEBShxnhgFvSxPbAewBfCA8KgEoAawKAaQB/QNnMwABdwAA1gEA7wEAAXj1DAABOdsKAAE6ywLRC1gK0AIioAMy1QEaERVWH5oCY94Cc8cBPZkPsgUiGWsQShWCAjuyAjeTARMTElgswAF+qAF6LSaLBmpsuQGUA68CtATRAdECMQMVfg/CAXEnVcICXKoDigKKAvgCS/YB6QTeBdUBdLUDqQEOB1IXOwUBtQUAB3ofpgEZTwBLAAHUBuUB3QIBOdsKAAE62QrrAgE51woAATrXB84E+QGEAbkDxQEeGXsJMssBpgGZA7IC/QLyA8UCgwN3JxL0AYgB2ALeAuABkAOAAaoDIdYBowaTArQDjQGkBJ8CnAKDAkzNAV5/xgEZfzgqdsIBhAKOAoQCtgLwAZcBZpEJogIBN8MJAB84"],"色":[1000,"CQ4EBBwNBAQOCaERtgsvAP0BfrUDvQEiE3sDXiv2AWeOAl2DAR83AEAugAGIAWiGAYsHLv0JAAE5wwoAuQSdAsUDAAGHBMMDAPcItQLRAwABaQA1tAEpzQEA8QoAtAEAxAEUQSQgFlxYXHAlNjEABZsClAEVeCEBIwAzmgFPngMpiwMAhwsAqgIA/gI6tgGMAQF8/RGgBysA4QF61QOvARINWhk/BQGFBAAHggEdrgEZUwBPAJsQqgWNEgABN4sSAAGzA40SAAE3ixIAuQL0CJEFTwoTPg1PAqYBjQHeA6ECwgT5AbcCUSMQpAFMxALKAZwC5gHkAe4BBd0DAd0GAADGAQCzAQBTAAHoBmlEnQNN"],"节":[1000,"BAcdBCntD3UAC9YBL8cBAF8AAYIJgQQA6QYU+QF2tQOzARILShE7AwrjAS6jAmajAV8lViPuASOnAQAANhpUKxgqHKoBJncOBRhEAbABB5wBASUAUAAlEEAeMLACDZ4C+QEAATnHFQAjOuEFpgMBrgLZBBkCEzYbTwUB3QGlBgABrgLhBBkCEzobSwUB3QHBAgCBArIBAABkJ4wBPaABRzkdCh9fAJsHAAHfAQAJbh2yARVjAEsAAZ4CowYAAesBAAtyG64BE1sASwABqALTBwAbOg=="],"芒":[1000,"BQsLCykMkQmoBoEBJQGXBh0AowF1jwSIASgYiAE2PQxTSwGeBvUS1wQAAGAlmAE9oAFDRR0OH18AjxMAATihDgDvCeAIhAIJsAJFeFsWWYIBO74BB2skEkyWAZwBWzLXBJACAaQC2QQZAhM6G0sFAdMByQcAAaQC4QQZAhM2G0sFAdMB+QEA+QGwAQAAYCeQATuYAUU9Hw4fWwDHBgAB0QEACW4brgETZwBPAAGMAscHAAHdAQAJbhmuARNjAEcAAZYC/wYAGzqhGasDAABgJZABO6ABQT0fAA8+DysAkxsAHzrVFgA="],"花":[1000,"BSALDA0piRCICdUEGwITOh1HAwGnBwAbRBdlAPECAGgAoAEALQJIAikcJBxkmgE1YDEADaECZBNEKwEfAC+WAT3+AhnXAgCjAwDOAQDmASRaXAFSrwmiBZ0BZq0DTxYbZwkB3wYABW4bqgEXVwBTANUB2grlBH8OE1IRRwSKAvUBygXZApsDbScSvAFg+AKKAsQCvgKpETL5A7sBFg9SB0sMqgKpAa4FiQLSBb8B6wI5GxqsAliABYQC2ATIAvMVpASJCAABgALVBBkCEzYbTwUBrwHdBQABgALlBBkCEzobSwUBrwH1AgD1AaQBAABcJYgBN5gBQTkdCh9fAK8HAAGfAQAJbhmuARFnAU8AAdgB2wUAAakBAAtqF64BEV8ASwAB4AHrBwA="],"苍":[1000,"BiMdBA0NJ6EHnAZdKrkDUzMAAeMEABMkFWgJaQC1BQC4AQCsAgJJAjwESA4ZDiwabHJBXC0ADesBfBNYKQEfACliNYYCHeYDDf8CAKMFAIYCALICIH5YAVoBkAWBDADhAWiRA58BDgtKDzcDAIMBHqcBQl9HF0odzgETnwEBACwaOicWKhaeAR5jCgEaQAGgAQOQAQMlAEQAGQ4gDhSoAQWiAZUBAAE56woAATqJB/wDqAFnwASZAbgFXeUCDQMVggETvgFvI1XiAjCyBKABogPmAYsBmgGJAgQKDT4RRwTCAYcB9gT5AbYGvwHXAzEXGIgDVpQF9gH4A5gCjQGMAd8FVgGAAtkEGQITOhtLBQGvAdkHAAGAAuUEGQITOhtLBQGvAf0BAPUBogEAAFgjiAE5mAE/OR0KH18AswYAAaUBAA3iASOjAQBPAAHYAdcHAAGvAQAN5gEjlwEASwAB4gHrBgAbOg=="],"苦":[1000,"BgcEDQ0LKd0N8AnNBBcCEy4XPwMBnwXXAwCvBt0DuRAAATm3EAC7AbYEAWABAPEDX7EOAAE5zw4AAdUEAAtyIbYBG18AQwCBENoFJwDdAXjFA60BDgtOFz8FAaMEAAeCAR+yARlPAE8A2xTSCLkXAP0BpAEAAGAjjAE5oAE/QR0OH2MA5xsAO5gEuQcAAZAC2QQZAhM2G08FAb8B+QYAAZAC4QQZAhM2G08FAb8BoQIA+QGoAQAAXCWMATuYAUE5HQofXwDjBgABuQEAB2obrgERawBLAAHwAfcGAAHDAQAJbhmuARNfAEsAAfwBmwcA"],"范":[1000,"BwQoDAsiGyiBD5YIwQoAATm/CgC7C5kFMAAwCiUaIBY0JGBIsAGMAbAC9AHtAcABOQkuN36TAYoBmwF6jwFWaxMZGikuVwUhBCtQSUxfB0cCP7YBUZsBAEYAeiwXLjCEARbCAUcUJgxeDjsCASYAAEwAXAAp7AaIAgjAAi2YAU8MV1pDrgETaxoaLoIBYJ4BUk8enwKtAogCBLwCMYwBUwBXakGuAQ9rIBpIzgGMAXMosQy0AQFgAQSRBGM3AAGDBwAhTBWBAQDtAwCIAQDYAQA5AjAEPAoZECgYZHo5Vi0ADe8BdBNMKwEhACVeNdoBI44DD7cCAIMEAuYBAIoCIGpgAVjpCbwHIwDNAXbJA6sBDgtSFz8FAecCAElOa/YBQf8BCwY2Ik4rGioYjgEoiwEKARwAAHADpAEDmAEDJQAwABwSARKPFrgGxQcAAYIC2QQZAhM2GUsFAbMByQYAAYIC3QQZAhMyGU8FAbMBtQIA+QGkAQAAWCGIATmUAUM9GwodXwDvBgABpwEADeYBI58BAUsAAdwBxwYAAbEBAAdqGa4BD2cASwAB5AGnBwA="],"获":[1000,"CAwKIAsOEAspgQ6MCA4NWg1HDL4CnwGKBtMB9wI7GxrAAT6sA7gBlAPiAaUBfmWHBY4BSY4DiwHOA3nvAScXGMQBPvwCuAG4AtgBYWqHBfoCmANLxAPhAcQBkQINmQEMZyLDAWqlAWc7jgFP/wIAAGxTKCISogEqcwwBGAAAbAOkAQOkAQM9AEwAJRgwHjhuFJABAVAAigFu9gGiAtwBiwJcwRMX6AEJ+AE5WEcuQ34npgECVyQGNmZuOyR/ywI0nwHUAekBtAKlAYQDdeUBKwcTpgIda6sBwgFEngKmAcIB2AF2ogIjwgHZAfACCjGDAQcKvQEqwQKCAY0CpgLdAYoErwGbA0ErHqQCVPQCxAHMAegBWJACGMQCAb4BkQnZAQAAVCOEATeUAT85Gw4fWwCvEQAfOLENANsPpAUB/AHVBBsCEzYbTwMBqwG5BQAB/AHdBBsCEzobSwMBqwH9AgDxAaABAABYI4wBOZABPTkdCh9fAKsHAAGZAQAJahmuAQ9rAUcAAdABtwUAAaMBAAlqGa4BD18ASwAB2AHnBwAbOg=="],"萃":[1000,"CQsLDAwMDQsLJ5UNsAr4AQWIAjtMSy5LjgErwgEEWyoQOFJwQyS5BZsGAhMyF0cFAdEEAAV2G7IBE1cAUwAB1AWNB4YClAIJzAJFnAFdCF1iQaoBEWsiGjiGAXCuAWJTJpUDhAEODzoPQwB6d64DzQGvAjUbGogBPMABpgF4tgEZUpMK8wH0AQ2YAkVsUxJPbjOqAQVbJAYuUl5yVj8eyQOUAQ4NPhFDBGJXogKrAYYDkQHvAS8fFrABSowCwgG4Ac4BLWDJEpUEAABcI4wBN6ABPz0bDh9fAKccAB86/RcAB4YHAABYI4wBN5gBP0EZDh9fAOcXABs4wRMAnw78AgHsAckEGQITNhtPBQGbAfkGAAHsAdEEGQITNhtPBQGbAb0CAOkBmgEAAFghgAE3lAE9ORsOH18A1wYAAYkBAAvSASGnAQBHAAG4AfcGAAGRAQAN2gEhlwEARwABwgGPBwAbOg=="],"落":[1000,"DCcEBA0EDQ4NJwwMCYEBuAuNCAAB6gHZBBkCEzYbTwMBmwHNBQAB6gHlBBkCEzobTwMBmwGNAwDxAZwBAABYIYQBN5QBPzkbCh9fALcHAAGDAQAN4gEjowEBSwABuAHLBQABjQEADeYBI5cBAEsAAcAB7wcAkQ33Cu0JAAE56wkAAcQD7QkAATfrCQDxBzgfAMkBaqEDmQEOCT4TLwMBpwMAB34ZrgEVRwBPAPcG7AnZCAABN58JAJ0IOC8AiQJ4mQO5ASIXhwEF4gL5Aa4J4wKPBlMbGqgDUugF6gHIBJ4CiwZsgAFvnAOrAYwEecgET6kCFwMVggENrgFnI036Aj6CBbgB2gOSAo8BwAET/gHNBEUKDz4PSwJyY9ICxQGaA6sB4wE7JxKYAUiQAs4B2AHiAb8LzQYwADAKJRocFDQmYEioAYoBqALwAekBvgE5CS43epEBggGbAXqLAVZrDxkeJypZBSEEK1BLTF8HRwJBtgFPmwEAQgB2LBcwLIQBFsQBQxROGHMEASYAAEwAXABRlAeEAgG4AjmUAVEIVVo9pgETZxomMIYBYpYBXEMkjwKtAoQCBbQCP4QBVQBVZjuuAQ1jIBYwcmSKAVpHIKkPiQQB/QMAC74BN6sBAEsAAe4EPSa1A1E="],"蒙":[1000,"DA0NCgocCgoKDg4EJvUbtgQODUYHPwqWARuOAzuyAzXPARMfFqABLtwCergCemUu4wT/AXRtnAOPAZQEU5kCEwMVfhGmAWsfUYYCNp4DmAGiAtoBU5YBqwGzAfYBU6oFkwGCBmmDAxkXHuQCMLwFoAHUBMgBvQFqPRDWAUHKBHeOBVm/AhkXIKQCKsgEjAH4A6YBpQFUTyqcAlG4AuEBcO8BOscBYzdCKY4CH8cBAAIsJj4nFh4QpgEgYwwBGkgDwAEFsAEDLQAgADAGDQw0ICSUASq+AZIBxAGDAU6RBGLOAVPSBH+6BV3zAhsbHJADPLwFtgHlAWDBBAD1AtICAACIATG4AUdNIQofXwCzDgAfOt0KAKkHPwAAkAE1xAFJUSMOH18AvxkAIzrJFQBdogPtAXSZA8EBFg1CBT8DXiOiAmFzHyMOECIkXiRcCSKTE1hcawapAX5vYxdeFdoBIB82GjZwTGESZBioAWwLRLkVVQE5xxUAATrxA/gBAdYB0QQZAhM2G08FAYUBpQUAAdYB3QQZAhM6G08FAYUB4QIA6QGWAQAAjAE5xAFPTSUSH1sA8wYAAWcAC9oBH6MBAUsAAZYBowUAAW8ADd4BIZsBAEcAAaABqwcAGzo="],"蒿":[1000,"CwsNDQQNDQQNChsmnQ3SCuwBCoACJVxBHkV+M7IBBWMiAjJmZD8aGaMKAAdqH6YBFVcAOwABlAMBWAEAvQNXsQYAATnDBgDBBDrJAWilA5sBDglGFTcDAd0BAAd6G6IBF0cASwAB8gLFAd0BATmPCAABOhWKBAAJdh+yARlbAD8AAYIDAV4BAOEDXf0JAAE3kwoA6Qc40QFssQOdAQ4JRhMzBQHbAQAJehuyARdLAFMAAfAC/QHnAQE38wsAATivAuMGAAt2Ia4BGVsAQwAB5gUBYgEA7QNh5REAATeHEgD9Ep4GAACUATfIAU1RIw4fXwDPGgAjOM0WAGvTBM0Bds0DqwEOCU4ZQwUBjQMASUZp6gE/8wEJAjQaTiMYGhZ2KHMKARoAAFQAfAV0AR0AKAAgEgEOAdgD2w+IBwHgAcUEGQITOhtLAwGRAeUHAAHgAckEFwITNh1PAwGRAbkCAOUBlgEAAJABN8gBUUkjCh9bANMGAAF7AAvSAR+fAQBHAAGoAeMHAAGDAQAL1gEflwEARwABsAGLBwAbOA=="],"蓝":[1000,"DAsLDAwLCQQGBAQKJrEOwgkCEzofUwMBvwQACWYbogEVUwBDAAHMBacBUwYROh9TAwG5AwAHYhuaARFPAD8AAcAE4Q/tAfwBEaQCTXhhCllyO6oBB18iDjZacn5mQySJApwCChFOF0MCkgG7AaIDqwKDAmMvDlxaoAHmAYgBggIlgAGlCVUAAFglhAE9kAFDOR0KH18AjwsAATrtBgDTAbkE1QFsmQOZAQoJOhEvAwHRA88DAAGgBLUBAAE3gxIAATirAmD1A183AAGfBLsDAAGgBIUQAAGdBKsDAAGeBPsCAAGdBKsDAAGeBOER6wIAAHA3lAFPNSEKH1sAyxwAIzjxGQCXEuoLAeIBuQQXAhM2G08FAZMB9QYAAeIBxQQXAhM2G08FAZMB/QIA6QGWAQAAkAE3xAFRSSMKH1sAlwcAAYEBAA3WAR2XAQFHAAGwAfMGAAGJAQAN1gEfjwEAQwABuAHTBwAbOA=="],"藏":[1000,"FgoLCwoLCAsdDAoEBAoKBAQQCgwKBAT1GuAMAACIATm8AU9NIw4fXwDbGwAfOoUYAMMCvAECEzobSwMBlwIAB24ZqgETUwBHAAGYA6sEFQIROhlLBQHNAgAHahWmARFTAEsAAcoDgwP5AwYRQhlXBwGhAQoAfgDDAQABdgF4hQJfTRcBxQIhAHdd7wJ2IBJ0Ki0IR0MBxgKVCFvpAlkzAAF3AACSAQCfAQABePEBPUUTAfMFIQBvWdcCchwSdCgxBks/AfAFmQ2iAwIROh1HBQCtASjJAnynAvAB8QHFAU8kETACGRgkImh4LTgpAz+dAlhFJFEnF0YnzgEE0gE2SyL+AXC+AqoCogHqAjqWAwPeAZUKiwMOE0oVQwKCAZUCwgObA+4EmwKXA10rGvQDsgGwBcYEbZgD8xOvAwZxUvEB5gHfAd8BWzccfGZo3AEY3gEBZJ0FAAE31wYAIziZB/YBATe7BAABOK0OswQAAGApiAE9NRsKH1cAzwcAATr5BABl+AYAAGQriAE5OR0KH1cAmwcAATq9BAAR/QMBpQKLAgABpgKNAvwDAYcCiwIAAYgC3wf+AQFCyQNVPwABsQMAaSLzAYIB8wGaAuMB8wFdLxSoAYIBlAGuAiS6AgGWAQGyA4kVgAEAAHQxoAFFPSEOH1cA2xQAATq5EQCvCdsDkQFIsQJxHhNXCQHtAQAFVhNuES8AMwAB4gKBBsYF3AEA3AE3LEtSO54BEVscCi5uYDscrwS/BwE5vwYAATrBBoYCATe/BgABOA=="],"藤":[1000,"EQwMGQsNCwsLDBoKChAEBAQmuRWAAqQCC/ACRcABXyhbRkWeARVnGDI6xgF24gFsayahBpIBBg1GEz8ERhv2AU9zIScKHCY4ZDRgDR6LAskDAD86V7oBLccBCQIiEjofEBYQXhxfCAEaAABIAVgDXAERACwAHA4BEAHeBIEEGQITNhdHBeMJywNUCrACKvQCOMEBHhEVYi+2AokB1wFVDilDCdEIyAZoLdACRYQDJ7UBCQEVZg9+WxtFqgEotgJo6gGCAUtMzwfhAbwBGcABRzRJNj12H5IBDD8kDDgydCsma5AGxAEZ0AFJRE8qQ24ljgEGSyIMPFqCATcsvQ5BCg9KEz8Cajv+AXFzJTsSPDyEAawBNVinATMKE0YXQwFm4QHiAsUC7gPZAb8CSSsY8AKUAdwDzgM5vgKzCmO9AWydA50BEgtSFz8DAZUIAEE6Y8oBN88BCQIsFkYfFBoYZh5nCgEcAACAAQOUAQUhACwAGBIBFAHaCIUTwwIAAIQBMbgBR0kfDh9XANsRAB86kQ4AjQHUAgAAdCugAT1BHQofWwCLEAAfOIkNAIsW9AEBQMEDUz8AAekDAGke5wF26QH+AdkB3wFZMxSUAXx4ngIgrgIBlAEB6gOtBtkFATfvBAABOPEE9AIBN+cEAAE47QTmAgE36wQAATipBKgCAdYBzQQZAhM2G0sFAYUBnQYAAdYB1QQZAhM6G0sFAYUBgQMA5QGWAQAAkAE5xAFPTSMKH18AlwcAAWkAC9oBH6MBAEcAAZYBmwYAAXEAC94BI5cBAEsAAaIBzwcAGzg="],"虎":[1000,"CgQSIwcEDBAPIQuRDf4D8QYAATfvBgCbAjgBFAFKmQRdRwABbQAxLneKAYMBkgJ9wgNv0wIpExiIAj7AAowBqAGUATyQAQFAjQhuKwDhAXqVA6UBDgk+DzMDAcsCAA8kDUUA+QEARAB0AB0CIAIkCBEOHBZcfDVQKQAN6QFYETApAR8ALX47tgIhhwIAxwIAtgEAtgEiOlQBSqMF8AzpBBkCEzobTwUBmQPXAwCPCCzJFQABOccVAKkKkgK9BgD9AaABAABgI4wBN6ABP0EbAg8+DysAkwsA+wufAQEUAUqRBF1HAAGzAwB1KoMClgGJAr4C8wGXAmUnELABkgGgAcYCLNQCAaAByRW2AysA7QF2nQPDARYNQgc/AUIdwgFFzgFBVxcnDBwoPGQ0aJsMKbUEFQITOhk3AwGLAgATNA1pAM0DAHQA1AECMQJQACkSHBBYSi02LQANjwFkD0QlAR0AIU4rygEX6gIJlwIA6wMA1gEA3gEeTk4BRJsFjgG5C0K5AYQBAACEASm8AT1NGQIPNhMjAfMOVQ=="],"虽":[1000,"CAQVBAwODQ0E4RGICQHxCOcDAAHyCPsG9gPtA12lCgDZAXqhA5sBDg1CET8FAZkDAAfOASezAQBTAAHaA9cKAAHLAwAJxgEpqwEATwABuASBEIMDATenDgABOIkM1wbYAiGsA3PYAYEBLHdWUbYBFXMgNlDmAaYBigKYAXs8sxLdAcQBAOAEAIgGBvgGCtkDBAEfjgId2gU/vgdH4wQpFhE6Ex8DzQSOBAAJeiGuARlfAD8AAcYEAWIBAOkDYcUPAAE53w8A7Q061QF0xQOpARILUhU/BwGBAwAHehmyARVHAE8AAZoE3QGNAwE36xEAATg="],"蛇":[1000,"DQwMDw4gBAcNDQwLBA3tEpYN/AEZkAJZZGMiVYIBNbIBAFsqAjY6bl5kOyadC/MGGhVjDoYBMaIDb9IDadMBJR8aoAE81AKeAawCpAFhQscJzANgiwE+yQFfLSoTjgELehwfIiIsVE5RGDQUZEZIUgMogQph8QF2lQPDARYJPgk/AV4rogJrcyEjChAmJGQkaAUinwWDAgYrewcB4wYAGTwXZQDhAgBoAKABAikCKAIwChUOJBpckAExWC0AEYsCXBFAKQEdAC+OATnuAhvHAgCbAwDCAQDaASJWWAFOAeoHmQvoAQE3wwsAATiDBuYCAhM6G08FAeMCkwMAAbID6QKhAwHXBCsBXQEBzQMACaoBL5sBAEcAAYgEYQIrAgHYBMcBswUAB1IbhgEVTwAzAAH8BQFOAQD1Ak21BwABOccHAM0F7QXkAUXwAZEBUIMBKmt+O6YBCFcuCEoqngFOmgEvQpsJpQKEAQbUAxzIBCaxAhYJF7oBM7YEiQGXA1seJUsJ4QmMBgE36wgAATjFBtAEsQFe8QKLAQ4JThMzBQHXBAAFYheGARM/ADsAAdwF"],"蛊":[1000,"DAgEBAsEBgwHDA0NBM0VhATZAW6pA50BHhlvCwHfA8cDAAG2BKMCAAGvBIcDAAGwBLsCAAGvBIMDAAGwBPEP7wIAAFglgAE5jAFDOR0KH18AxxsAIzjZFwC/AZoEATmzEAABOo8CXvkDXTcAAa8EvwMAAbAE5Q7KA+gCC8QDT+ABZTRnVk2mARlrGios1gF4qgKCAbsBOJ8B1AUCETIZPwMB3wbPAxEBugfLC/MGtAEB5AQCjAYI+AYK1QMIBSPKAymaCmGPBzkqJ0sDrQWkAwAJbh+uARlXAD8AAfgDAVwBAN0DW6kPAAE3yw8ArQ040QFsqQOdAQ4JRhMzBQG7AgAFfhmqARVHAE8AAcgD6QHJAgE3+xAAATg="],"蛰":[1000,"DQwHDg0NBA0bBBAMGArRFOAB3AIBxANF/AFlUGs2VaYBI3sSUkCWAooBtgJ+hwEo5wHOBAIRMhlLBQG5BdMDFwGeBvsL3wXIAQHoBAKIBgSEBwjlAwQBI4oCG9YFO7oHQ+sEKRYROhMfA+EEqgMACXohugEbXwA/AAHQAwFgAQD1A1/BDgABOdsOAK0NOtkBdMkDqQEOC1IVNwUB/QEABYIBG7YBF0sAUwABlgO1AZ8CATe/EAABOIUG6AbYAgnIA0eEAl9cZSpPlgEjbxBCLs4BYu4BYvYBVmsikQnoAc0BaoUDlQEOB1IPLwMCWyCtAXB7aREgAyAIDQ40Oi1gMQEPvwFMISwzEx8ePeYBF4MBEvYBJOoBvAFCngIDsgFhAAE3kwkAIzitB+ABAhE6G0MDCm8mzwFyvQH2AasBrgORAc8COyccrAJaxALOAYQB7AEchAIFkAHLD4sEgAEEzAMWxAQitQIUCRnGASnKBHmbA0kKEzoXHwP1B94FCil7BwG9BQBHRmHiATnrAQcCKhpCIxgiEnIgdwgBHAAAYAOAAQF4AxkAKAAcDgEOAYwGpQWNAQAAeDOkAUc9Iw4fVwDXCwAfOs0IAA=="],"行":[1000,"Bg4NCwsLF8UIiAq5BKMBDg1CDUsGlgFbsgPVAYIEywGjAk8fFJgBULACxAGQAs4B3AHEAR3iA5kEpQEODUYNQwiKAUOGA5MBxgOHAe8BNR8YrAFO1ALOAZwCzAH3AYsGuQF6nQNLFhtjCQG9BwIHch2qARdbAFcAmQiMDaEKAPEBngEAAFwjhAE3nAE/PRkOH18Auw4A/wGVA/kMAP0BpAEAAFwjjAE5nAFBQR0OHWMAoxEAgQky4QMAAYMHAFFaeaICTasCCQY6OlQ/GjoaygEoywEQARoAAHgDvAEDyAEFpAEDJQA4ACgUARQ="],"补":[1000,"CA0LCgwIDBAE6RTYCIgDI/ADeYQCjQE8gwFWW74BGX8kNkCyAYoB5gGEAfYBdHcwwQK0BAYVOhtPBQGhDQALcieuAR1bAFcAAcoOU7cGFgtaBz8MggJb1wIvIxZkNswBogFVXvMJigWgAg/IAlGIAWcSX35DxgEHbygKOl52igFsRyapBukNAAdeI6oBHXMAVwABigfZA8QBS4MBvAIbhANhuAFxFGtiR7YBEW8iLkS2AY4B1gGCAWMyVfQDkQJ+sQPRARoLTgtPA6IBkwGSBK8CkgWJAucCWScU3AFWlAPeAdQC8gGAAvIBSWzRAQABOdcKACM6"],"被":[1000,"DQ8PDgcEBBAMCwgMDgSZEogHULkBqAKVAqQDywGMBI0BqQIvBxWSAQvSAWU3T4oCTJ4DugGuAvoBzgHKAjPYAcUGFv0BfqkDuwESEUoLQwOKAecB9gOJA8IGnwL/BFEfGvgDarAFvgKYA5YDWewBlQHMA90BcpEDvQEWC0YHOwFWN5IChwF/KScMGC4odiRyDSr/AaICAhM+HU8FAdUFuwMAAagGtQeFBgE57wsAATrNDMoDATm3DAABOvMBFAFG9QNZRwABzwMAfzKfArYBoQL+AocCzwJrKxKAApwB9AHgAkjyAgG0AQHSA9MJzgKEAhOsAlN4YRpZeju6AQNfJA42VnByaDsmvQqpBg4NUg07Blon2gFLcxszFDgwgAGQATlM3wLZCAAFViGaARtnAEsAAfwGqQOyATNd8AEhlAJdeF8CV1o1kgEDUx4WOG50jgFwQyod6APtAXiVA6sBGhl/A3KLAYIDkQKCBPEBvwJbJxjUAWr4Ao4CmAKmAkWIAZECAAE3xwgAIzg="],"西":[1000,"BR8NBBYLxRToCwATACMBDwGPBgAVIA8xAIkBACgATAAZACwALQQ0Ai0GKQARA1QPQCsBHwArajf+ARnbAQDfAQCeAQCaASQyUgFEAZYHjwO7AwBjNtcBqgHNAeYCuwGvAkkjFtwBbNAB+gE8jgIBhgEBvgO5AwCBDJMLATnfFAABOo8C2gj9A1+pEQDpAYYBrQOpARINShNDBwHRCAAFYh2uARl3AFMAAaQJ5xEAAe8IAAvGAS+vAQBTAAHmCa0XyAQAAGQnpAE7sAFDSR0OH2MApxwAIzitFwA="],"要":[1000,"Cg4QDQsNDQQEBAu9B6ICgAUPkAc/3ART4AJZiAFTEkV+LbYBA18U3gFIrgWSAfYGhgGHBDQBAFgy4AGYAeQBpgHAAZgBMTD1BEkOE14bjwEEcR46Ka4Be8YBiwHKAYMBUzH5DLICcpEBsgLdAboDowHmBHG+BkWnBBEPHrQFPLwHsAHEBJ4CgQHWAZEEAPECngEAAFwhjAE1nAE/QRkKH18AgxwAHzjRFwDzELoBAAdyIbIBG18APwABtgQBYAEA7QNflRAAATm3EACdDzrVAXTBA6kBDgtWFTsHAYUDAAV+Ga4BE0sASwABmgStAv8CATeHEwABOO0NiAUBrQW7AwABrgXrAgABrQW/AwABrgXJD6QBAABgI5QBOaQBQUUbDh9fAMcbAB84+RYA"],"覆":[1000,"EwsEBA0NBAoLDQ0NCg4PBA0NBATdE+QCDhFGEUcCigFNigSdAdcCNSMYhAJM5ALYAV1e7QTSCAGrA68DAAGsA6MDAAGrA6sDAAGsA4kNuwHJAWytA50BDglKEzcHAbcBAAV+F6YBFUMATwABxALbELECAAdyH6oBF1sAOwAB8gIBXAEA2QNb/RAAATebEQDdEaEBATeDEwABOMUUpgQAAJgBN9ABTVkjDh9jALcbAB86nRcAnw/5Bw4bZwkB4wQCB2obngEXVwBPAAG0BZEBYqkFWA4NQg0/BoIBRfYClwG6A4cB8wExIxa4AUzUAsABlALIAVFUgQSMAQ4NPgtDBn456gJzqgNf4wEfIxiwATjMApgBjAKiAVFG7QplBg06C08AYkuOApsBwgKFAbcBLSMOaD64AaQBmAG4ASlUgQwNAACAAS+wAUVNIQ4fWwCHDgBFOOUJANcIpwWAAUGUA1PwAzOgBBWRAgEBFXYTigFjF0vmAh7mBGjaA6YBmwF+lQco8QFq8QKjARYNRglLAdoBeYIFoQGaBle7Aw8XHvwCJqgFeIwErgGZAW6NAQABN58JAG04pQeCBMUBZpkDlwEOCUITLwMBjwIAB3odogEVRwBLAAGgA78GgQMAB24fpgEXVwA7AAHCAwFaAQDBA1m5CAABOcsIAK0IYwE3qwoAATitCpcBATmrCgABOg=="],"见":[1000,"AyESFeUUigYCEzobQwMBzQQAFzgTZQD9AgBsAKgBAikCMAIkDhESJCJksgFBdi0ADdkCYA88KwEhAC+WAT/6AhvTAgCrAwDOAQDeASBSVgFQAdQFoQKaBAITPhtHAwqZASKjAnKPAvYB+QG6A98BtgW/AfcDTyMc8AN26ASGAswCogKIAb4CFNgCBboBkwiuApUEY+EMAPEBigHFA60BEg1GFUcFAa0HAAneATPHAQBTAAGCCJ8NAAHhBwAL0gExuwEAVwAB2Ag="],"观":[1000,"Bg0RBB8SFbUC0gm0A5sBpASvAqQCjQJQ0QFOf74BF382NnjWAYwCngKQArICgAKTAWzxBuYB6QF8nQO3ARIPQg1HAy6/Ab4BhQPOAvUC/gPLAvMCgwEvFIACjgH0AuICgAKMA5gBmAMlwgGFAgABN/8JACM4uRjnBgopawUBrwMADyANMQClAQA0AEwAFQIsABkWGBhUiAEpVDEADfsBTBEoJwEbACVuN/oBG9sBAPMBAJYBAJ4BHi5MAUABrgS9AtIFBhc+G0MDArkBEsUCWpUCzgHtAYIDxQHuBJ8BywM/HyDEA1yoBNoBoAKIAmy8AgiAAwHiAb8FnALZA1uRBwDdAX6dA6EBEg1KEz8DAZEHAAnKAS2rAQBLAAHcB88HAAG7BwAJugErowEASwABqgg="],"规":[1000,"CCARDAsKEQ0N+RieBQopawUB/wMAESANQQDNAQBEAGAAFQI0ABUYEBAwTDBsHToxAA2LAkgPLCMBGwAjZjeGAiHnAQCPAgCWAQCWAR4yRgE+AYIF0QL0BAITPhtDAwbDASbhAo4BuQLOAosC5gTjAecDWSsejANs6APyAYQClgJkvAIQ5AIByAGDDMsFrAIt2AJ/kAGHAQJ3dku2AQdnLABQbqgBugGYAW84mQTsAgAAVCF8M4gBPTUbCh9bAOcMAB86jQkAqQHCBAAAhAE1sAFNRSEOH1cA2wsAHzidCABBkAMGEzodTwUBvQQCpwFO0wLWAb8ChgORArcCYycQxAF27AGcAny2AizAAgGcAQGSBZkTlQHNAWiFA5kBCgc6DysDAZEHAAV6HaIBF0sASwABnAj7BtsHAAtmI6YBGVcARwABpggBXAEAyQNbqQgAATm/CAA="],"解":[1000,"EAcLCgsICgsdBBsEBAQQDwShCpoBAgWOASN3ADMAAaYIwQIAS7wDChNKFUMCpgG3AdYDmwKPAlkvEqwBdrQC5AJVwAHxFaMHAACAATGwAUlFHw4fVwDvCwABOJ0IAPMEwgEOEUYXPwJme5YC0wGvAUc3EFxgiAGUAiGMAYUG7gQ+4QHuA8MCwwNdFxioAnjkAb4CEbYB/Qi9CAAAiAE5uAFLRSMOH1cA8w4AHzilCwBr3gQCEzYZRwMBzQcACWodpgEXUwBPAAHaCL0E2ATZAWiJA50BEgtGDzsDBo0BLrUBVmlTGUobwgEZgwEAACwSSiMUIhZ2HlcKARowAXwDdAEhAEgAHQwoFCyuAQ2sAb0BAAE3lwwAIziPA+UCuQFupQOfARINWhU/BwH7BwBFPmPOATvXAQkCLh5IIxYiFnoicwoBHgAAYAOEAQN4Ax0ALAAcEgEUAcQIuQGjBQE5wwgAATrFCNgCATm/CAABOsEIzAIBN78IAAE42wEUAUC9A1M/AAGZAwBpHvMBbvsB9gHrAd8BYSsSiAGKAXS2Ahy+AgGWAQGcA8UGqALVAWz9AqcBEgtKBzsBQiW6AVvKAVNfHT8ALCxYelB4FSi1AQABOf8FADk6"],"言":[1000,"BwwEDQ0MCgqhDKINlAIFuAJDgAFfFlt+P8YBB2smBjRaanZeQyKlC4cNATejDwABOOkMzgPhAXzhA7MBEg1WFz8FAd8DAAWKARm+ARVLAFMAAfoEkwvBBAAHdiO6AR1jAD8AAYwFAWIBAPUDYYENAAE5mw0AyRDICAAAYCOUATmkAT9FHwYPPg8rAIscAB86wRcAkwKxAwAAlAE30AFNVSMOH18AvxIAHzilDgDhAbYDAACYATfQAU1VJQ4fXwCzEgAfOpkOAA=="],"誉":[1000,"DQsNCg0NBAsKCgoNDAyVDfgI9AELkAI9YFMiUX4zsgEBXyQGQnqIAUss+QakAYQBXcgDgwGUBE/xAQ8HH4oBJ6oBcQ9F6gE2lgOoAcYC1gFvdv8FGooBjwHmA/MB5gS9AdcCPRsS5AFS/ALMAZgC5AE9bLUC/woAB3IhqgEZWwA/AAHQAwFeAQDdA12BDAABN58MAPUJOM0BaqUDmwEOCUITLwMBuwIAB4IBGaoBFUcATwAByAPhAZUCATnLDQABOuURrgsAAFghjAE3nAE9PR0OH1sA0xsAHzqxFwDzAr8CAACIATPIAUlNIQ4fWwDHEQAfOtUNAJ0BPwAAhAEtuAFBTR8OH18Axw8AHzqBDADxAUUAAIQBLbgBQ00fDh9fAO8PAB84qQwAzQbWCAoRThE/BGIn/gFjlgJfgwEpNwBAPHiWAXSYASU+hwkHgAIfmAJfYGkmW4YBN7oBBF8qADo6dFpsNyrjBgmIAhOwAlN8YxZddj22AQNnJgo4UnR+aEMm"],"计":[1000,"BwsLCg4KDAT9Gu4IAABgJZABO6ABQ0UfDh9fAJcSAB860Q0AvwG4BQITOh1TBQGXDQALdimuAR9bAFsAAcYO4w35C3AU/AJM5ANm+QE4FRVSK5oCiwHuAqUB2wFbrQH2CG0hAfMGjwNV1QFaMEcebVZHMw/HAvgBeCZIKAEiAbgGBTbVAWqFA6EBDgtWFVcDJRQBVb8DAAGgAccBmASwAhH0AlWsAWsUaWZLugETbyIqQKYBhAHCAX5XLL0EiQQBOYMHACM6"],"认":[1000,"Bw8RCg4KDATRFJwLHOcBkAGTA6AC1wLUA5MC3QJnBxeeAQ/CAW8nXZYCeOYC2ALCAaYDVtYDD/YBZbABBs8BHpMDggH/AsIC3wLKBLUC1wN/KxzkApgBtAPOAuQB5gJYgAMMlAMB0gHxBBsCFT4dqxG3C1wc2AJusAOSAd0BTBkRRjXuAasBwgLRAb8BcbEBhAlxIQHzBp8DVdkBXDBLHm9aSTMRzwKAAoQBKEgqASIBtAYJONUBbI0DpQEOCVYXVwMlFAFTywMAAaABvwGOBKgCEegCV6QBawxnZke2AQ9vICZAmgGEAbYBeFcuuQSBBAE3uwYAIzg="],"讨":[1000,"CAoOCgwEDBkLvQR2XBTQAlCkA2rZAToZE0Yr+gGRAcICrwG/AV3VAYwJbR8BgQePA1HRAVgwRxptWkczD8cC+gGAASRIKgEgAcIGQVa9AWjhAqsBFglSE1MDIRIBS7sDAAGgAYcCkgSgAhfYAluUAW0EY25FugELayIaQIYBggGmAXxPLqEFhwQBN9MGACM4/Qu7AawCMdgChwGIAYsBFnWCAUm2AQFbMhZAWqABlgGkAW9C+QzOBQIVPh1LAwHZCwBTVneaAkenAg0KOi5WOxw+HsIBKrcBDgEcAACsAQXoAQfUAQMpADwAKBQBFgGcDJ0GwQIAAFgniAE9kAFDOR0OH1sAtxIAHzixDgA="],"议":[1000,"CAwPDAoOCgwErQ+GDZACNbgChwGAAYUBFm92RbYBAWMsBkxiogGKAZoBTzyjAssBXKkClAPJA9gE1wLwBfUBtQNTDxWmAQOKAltLT4YDbOYEngLGA4QDogL4Az/IArEQDAYTThtDAKIBiQPuBOUEzgezA7cFgwEfFtwG6gHkB84GkQHUBL8T2QpkHPQCbtQDkAHxAUwdE1YzkgKtAeYC0QHXAW/BAf4IbR8B9waPA1HRAVgwRx5tWkcvD8MC+AGAASZEKgEgAbgGRTi9AWjZAqsBDglWE1MDIRIBS7sDAAGgAecBjAScAhPIAleUAWcAY25BtgELayIePHp8mgF0Tyz9BP8DATfDBgAjOA=="],"讯":[1000,"CQchBAoKDgoMBOURaQILwgE1twEAUwABjg3VAwCtBBLxAYQBxQO9ARIJVhNHBw5nEv8BBIkCIPkBTNMBeI0BXRMgByQKERIoNjRqHUItASPRAkBHHHcjF1oz/gEUgwEssgE84gH4AWrQAiaIAwycAwnEAcUBAAE38w0AHziJCoEEAAB8O6QBUz0lDh9XAJsMAB86hQkAsw7JBVwaxAJinAOAAdUBRhkRQi/mAaEBrgLBAbcBZ6UBjgltHwGJB48DU9EBVjBFHm1WRTMPwwL2AYQBJkgqASABzAYJONEBaIEDnwEOC1oVWwUlEgFRswMAAaAB3wGMBJgCF8gCW5QBZwJhbkOyAQtrJBo8foABmgF2Tyy5BP8DATmLBgAjOg=="],"记":[1000,"CSIEDQQKDgoMBIkN2AcBBIEEYTcAAeMFAB1QFYEBAKUEAJQBAOwBAj0CMAI8DhkOKBxghgFBXi0ADYcCbBFMKQEdACVWMeYBG54DC8MCAK8EAOoBAIoCImZYAVIBjAaNDQABN88KAAE49Qf6BOEBhAHpA70BFgtiH08FAbUFAAV+GbIBFU8ARwAB2AaNAgABN4MOACM4owfvClgUxAJYmANy0QE8FRFCL+YBlQGuArUBswFjtQGICW0hAfkGjwNT1QFYMEcea1pHLxHLAvoBgAEkRCoBIgG8Bgk20QFqhQOhARILVhVTAyUUAVW/AwABoAG/AbQEuAIV9AJduAFzEGtqTboBEXciKkSmAYwBwgGEAVsw6QOlBAE58wUAIzo="],"论":[1000,"CQwhDg4KDgoMBOUawgUaD04FSw6SAlfaBHWDAh0XGIABMKwCjAGsAqQBgQFU4wRIBil7CQGRBgAdSBV9AM0DAIABAMwBADUCMAIwChkSJBxkkgE9Yi0ADZsCaA9EKwEhACNSN9YBH/YCD6cCAOsDAN4BAPYBImJaAVQBnAelB54EVF2QAqUB0AKJAfACa7EBIwcbjgEltgFrE0XWAVjqAvIBkgKeAleSAVUCjgGLAboDrQK2BIsC0wJhHxC8AV7UAvABoAKCAtAB/gE5aPEEcQoTShW3EZ8LYBTQAlikA3LZAT4ZE0Yt9gGXAcICtwG/AWGxAY4JcR8BhQePA1HRAVgwRx5tWkcvD8cC+gGEASREKgEgAcYGCVjVAWj9Ap8BDgtWFVcDJRQBVbsDAAGgAasBnAScAhXMAleUAWcAY25DtgELZyIiPH6AAZoBdEssjQSPBAE5rwYAIzo="],"讼":[1000,"ChkKEgwNCg4KDATZFsIGDhN6FWcSeRJWWZoC0wHOAtUB3gK9AZ8BQQMagQIADmVme1MR9wGYAgAAeBIhDkwstAGUAbQBugGgAcIBfLgBIUqTBtkGhAEBoAMGgAQQuAQUmQIOCRuaAjOCB40BwwRDwQvCDR4VYjVHGQdGSJcBoAKHApQD1QH9AU0HF4oBC+oBXzND1gFomgKWAp4B9gIv+gEtCM8CpwEKE0oVQwCyAYcC/gOnA88CkQErEHx25AG4ArwB3AI5rgHNB8MIxAJTgAO7AbABsQEEjQF2WcYBBXcwEk5mpAGKAaQBmgGcAUdEoxH3AmAc3AJusAOSAeEBTh0VSjX2AakBxgLPAcMBb7kBkglxHwGPB5cDU9EBWjBHGm9aRy8PywL6AYQBJkgqASAB0AYJONUBaokDoQESC1oXVwMlEgFRvwMAAaABhwKcBLACFfQCWbABbxRpYku2ARFvIipAqgGKAcYBgAFbMN0EjwQBOZcGACM6"],"诅":[1000,"CQoPBAQKDgoMBP0bfAAAbDuQAU05Iw4fVwC/FAAfOOkRAJ8O+AztA1+hBgDNAYYB8QOvARYPThNLAwHjC98DAAH+C+sGAAH9C8cDAAG2DN0L+QcBN6MJAAE4pQmIBAE5owkAATqbC+8GWBi8AliMA3LNAT4VETot4gGXAaICtwGvAWHBAf4IcR8B9waPA1HRAVgsRxptWkcvD8cC+AGAASZEKgEgAbgGCTjVAWiBA58BDgtWFVcDJRQBVb8DAAGgAdMBkgSYAhHIAlWMAWUAX25BtgENayIePHZ6lgFwRyrxBIUEATenBgAjOA=="],"识":[1000,"CQ0MBBUKDgoMBM0VkgSEA0PUA60B4AGxARyZAXZh0gEPgwEyHk6GAaoBvgGkAdIBmAFvPm9TDg9SE0MC9gHFAf4EnwLjAlsnEpwBVrgC5AGYApICYY4B9QqkAQE5twsAATrfAugGgQRfpQcA5QGGAbkDqQESDUYTRwMBrwYACdYBL7sBAFMAAfwG3wcAAd8GAAvKAS23AQBPAAHSB7sIywpgGuACZrwDigHhAUgZE0ox/gGnAc4CxwHLAW3NAYYJcSEB+wafA1fVAVw0Rx5xWkcvEdMC/gGMASZILAEiAbwGCTjVAWqNA6MBDgleF1cDJRIBUcMDAAGgAYMCiASYAhfUAluUAWkAY25DtgEJZyIaPIIBggGmAXhLLtUE/QMBOYMGACM6"],"词":[1000,"CwQbDQ0ECgoOCgwEtRrwCwE35w4AIzjJDQDRAXzFA68BEgtSFz8FAcEKAElWaZICP58CCQouMko/FjoWxgEkvwEOARoAALABA/ABB9wBBSkAPAAsGgEYAY4LvwbzBLkBYpEDkwEOB0YTMwMBhQQAB3IXmgETQwBHAAGMBd8DiwUACWYdngEZVwA7AAHOBQFYAQCtA1fFBQABOdMFAOkFhwMBOacHAAE63QeKBwAAiAE5vAFNSSUOH1cA7wwAHzqNCQDfD50IVBSgAlLsAmq5ATgdEzopxgGPAYYCrwGfAVvFAY4JaR8BhwePA1XVAVosRxprVkczEccC+AGIASZIKgEgAcoGBTjVAWj9Ap8BDgtWFVsFIRIBUa8DAAGgAdMBjASUAhPEAlGQAWUAXW5DsgELZyIaPH54lgFuRyqVBP8DATmHBgAjOg=="],"该":[1000,"DBcLCg0LDQsKDgoMBLUVvAkOE2oVaw6FARByP94CjwGOA3+vASkDGNEBABJlggFpTw2fAfwBAABgDB0IVBq0AWasAXyIAXghLDmGA5ACEbACT3RjHluGATm+AQNnKA5QmgGkAVc4gwW5BnwBuAMAqAQGpQICARuCAROOAzvuA0GTAh/lCfkC0AIZpANjyAF1IHNiUb4BE3ciKjaKAXCiAWyyAWRTKPkE1AUSEUYJRwTuApsCpgf7AtcEeRse6AOeAYAGwgOZArgCoQfVAxYRSglLBr4C2QHeBbUC0gbPAesDRRscpANk5AWGAvQE4gL5AfAB+QGwBQAAWCWIATeYAUE9Gw4fXwDbEwAfOMkPALcVqQlgGtACZqQDgAHdAUYZEUYx7gGhAcICxwG/AWfBAYYJbR8B/QaPA1XRAVgwRR5tVkUzEcMC+AGEASZIKAEiAcAGCTjRAWiBA58BDgtaFVsFJRIBUbMDAAGgAeMBjASUAhfIAleUAWcCYXJDsgEJZyIaPH5+mgF0RyyRBP8DATmDBgAjOg=="],"详":[1000,"CwwMBwsLCwoOCgwE7RuyDA4PRhNDAn5F+gK7Ab8BTS8ALEZgrAFYrgEdRJ8JDYwCJaQCa3RxHl+CATu6AQBfLAY8VoIBbnw7MMUIiQ4ACcIBMbcBAFMAAZwL0QMAsQWLBQAAXCOMATuYAUE5HQofXwCTEwAfOvEOAFG6BAAAVCOMATmUAT85HQofXwCnEAAfOp0MANECtgQAAFgjjAE1mAE/PRkOH1sAjxIAHzj1DQDrFNkIYBDQAjysA1LdASoNE0In7gF5wgKVAbcBT7kBiAltIQH9Bo8DU9EBWixFGm1WRzMRwwL4AYQBJkgqASABwAYJSs0BaIUDnwEOC1oVWwUlEgFRswMAAaAB3wGMBJgCF8QCV5ABaQBfckOyAQlnIho8fn6WAXRLLKEE/wMBOYMGACM6"],"误":[1000,"DA4ODAsNDQQKDgoMBIkV6gM0TaQCnwH4A4cB8QIxAxemARO2AV8PZ94BNrYCogHSAboBerYBG0x97AIKhwE2+wGqAdsB0gK/Ab4EoQG7A0MnHNACUKgDsAHwAb4BZNABGOIBBXqlCbcBAABcJ5gBOaABQ0UdBg8+DysAxxMAHziBDwBdgAQAAFwjhAE1mAE9ORsKH18AxxAAHzi5DAA7wgXZAXjJA6sBDgtSFz8FAZkDAAd+G7IBGU8ATwABtgTbB6EEAAdyI7IBGV8APwAB6AQBYAEA4QNfkQkAATenCQDZCfcCATm7CwABOoMK1wdcEswCPpwDVNUBLhUTRin2AX/CApkBuwFRzQGiCWkdAZkHjwNT0QFYMEUea1ZHMw+/AvYBiAEmSCoBIAHYBgk40QFogQOdARILWhdbAyESAVGrAwABngHzAYYEnAIbzAJbkAFtAGFqQ7IBCWciHj6CAYQBogF4SzD5A/sDATfPBQAjOA=="],"说":[1000,"DAwMDCANDQQKDgoMBNkbwgwOD0oTPwJ6S+YCvQG3AUtjADhEeKgBZKoBJUTzCQ2YAh/IAmWQAXEGZ3JDsgEHYyYSQnaIAZoBgAFXLq0G1QcOf2b3AYoC2wGSBMMBvwNNKxzUAl6AA8gBsAHUATTgAQVwrQgAAA8AJQELAesDABMgDTkArQEAMABUABkCMAEdGhwWUIQBMVAxAA31AVAPLCsBHQAnbjWKAhvvAQCDAgCmAQCmASAyUAFEAeIEmQO4BMEBaJUDlwEOBzoTLwMBjQQAB3YbpgEVSwBHAAGYBbcI7wQACW4hqgEbWwA/AAG4BQFeAQDRA12tCQABN8MJAO0J6wMBOYMLAAE6uwmpBGAa2AJksAOCAd0BRBkRRjP6AZ8BxgLFAcMBZ7EBggltHwH9Bo8DVdEBWDBFGm1aRS8RxwL4AYQBJkgoASIBwAYJONEBaIEDnwEOC1oVVwUhEgFRswMAAaABjwKMBJQCF8QCWYwBZwJhckOyAQljIho8eoABlgF2SyytBIEEATmXBgAjOg=="],"请":[1000,"DQQNGwQHCwoLCg4KDAS5GcYCATmnCwABOtEBqQMAC24hrgEbXwBHAAHABwFiAQDhA2G5CQABN88JANkHOM0BeM0DqwESC04XPwUB2wQAS0pv8gFB/wELAjgeUisaJhqCASSDAQwBHAAAaAOYAQGIAQMdADAAIBIBFAGeBcEB5QEBN6cLAAE4jQjgCAITMhlHBQGpBc8DAAH2BaEJsQQAAFwjjAE3oAE/PR0OH18AlxMAHzrpDgBRiAMAAIwBN8QBT1EjCh9fANMPAB842QsA4QKMAwAAXCOIATmcAT9BGw4fXwD/EQAfOtkNALsUlwpQFrACVPQCbMUBPBkTOinSAZMBkgKxAaMBX8UBhglpHwH9Bo8DVdUBWCxFGm1WRTMRxwL4AYgBJkgoASIBwAYFONUBaP0CnwEOC1YVWwUhEgFRrwMAAaABvwGMBJQCFcQCV5ABZwJfckGyAQtnIho8enySAXJLLJEE/wMBOYsGACM6"],"读":[1000,"Dg8MDA0OCwQHCwoOCgwE2RnYCOkBdJkDvwEWC0IJPwM6JbIBXb4BV1chKw4cMDCAASx6CSznDv8C6AEEnAIthAFJDE1SO5IBEV8YFixyWJIBTEsY0QGWAuQBCJwCJ4gBRRBNTjuSARNfGBYqelKSAUhHGOEInQXgAh3EA2nsAXdAc0ZTqgEZdxwyNrIBetYBdN4BaGcqpQOuBQYPOhFTAC7vAeoB7QKqA40CrgW7AfMDORMWnARg9AS8AogCygMDuALhB68DAABcI4gBN5wBPT0bCh9fAO8TAB86zQ8A1QKmBQE5wxEAHzqJDLIEAhE2G0cDAaMEtwMAAfAE8QeHAQAAVCGMATWQAT1BGQ4fWwC3EAAfOKUMAM8ThwpYErQCPoADVMUBLBURPiXeAYEBmgKZAasBUb0BqAltHwGfB48DVdEBWjBHHmtWRzMRwwL4AYQBJkgsAR4B4gYJOM0BaIUDnwEOC1oVWwUlEgFRswMAAaABqwGMBJQCE8gCVZABYwJfbkOuAQlrIBo8fnqWAXBPKs0D/wMBOb8FACM6"],"课":[1000,"Dg0MCQ0JBAQECwoOCgwEiRWGDAGTBS8BSQEB5QcAC7oBL6cBAE8AAaIISQIrAgGUBZkDhwd4bfwCuQHUA4UB7QEnAxOKAiFXqwHWAUbSAsoB9gGCAlecAW8TtgHhAdoF2QKHBHUjGuwCggH4A+4CgQHIAd0DAOkDnAfNAXK1A6UBDgtSFz8FAfMEAAd2GaoBFUcARwABiga/DFrVA1k3AAHjBQAJsgE1nwEARwABpAbNDYkFATnDCwABOtULxgIBN9MLAAE42QvEAgE31wsAATi9DfMFAABYJYQBOZQBQTkbDh9bALsTAB84uQ8A+xTnA1gWvAJaiAN2zQE+GRNCLd4BlwGiArkBrwFhtQGGCW0fAf0GjwNV0QFYLEUabVZFLxHHAvgBhAEmSCgBIgHABgk40QFogQOfAQ4LWhVXBSESAVGzAwABoAHvAYwEnAIXyAJXmAFpAmFuQa4BC2siGjyGAYABngF0SyyZBP8DATmTBgAjOg=="],"调":[1000,"DhsEBA0KCgoMEAoOCgwEmRmKDMkBcqkDpwEOCVIXPwUB1woASUZr4gE/8wELBjIiTCcYKhiOASiDAQoBGgAAcAOcAQOQAQMhADQAIBYBFAGgC+kBAAE5ww0AATrlCLsJATfvBAABOGV/AAdaGY4BFU8ALwABvgQBTgEA+QJNzQMAATfXAwDtBIQDAAB0NZQBSzUfBh9bAIMKAB84nQcAjQGkAwAAZC+IAUMxHwofVwCLCQAfOtEGAC3MAQYRLhk/AwHnAwAArgEAYwBnAAGwBN0CzwWtAWD5Ao0BIhlrCwGVAwAFahWKARM3AD8AAZoE5wnKBgFE6QNXRwABpwUAiwEumQKmAY8C6gLzAbcCYSsQ7AGMAdgBygJE6AIBvgEBqAXvB+EKVBasAlj4AnLBAT4ZEzorzgGVAZICtwGnAV/FAYoJbR8BiQeTA1PRAVosRxprVkcvDcMC9AGIAShIKgEeAcoGCSjRAWiBA50BEgtWF18DJRIBUa8DAAGeAdcBhgSYAhnIAluMAWkAYW4/rgEJZyIaOoIBgAGeAXZLLoEE+QMBN8cFACM4"],"谋":[1000,"DgsLCwwKBAQLCgoOCgwE3RWABgIJIhMvAwHPBgAJch2mARdLAFsAAcwHwQncBgITPhtPBQGbBgAHZhueARNTAEsAAaYHvwUdBhM6G08FAbkGAAlmGZ4BE1MASwABxAfBCNEIeGGQA6MB2AN75QEhCxWGAh9XrwHSAUbSArwBggLwAVeOAVsV1gHRAY4GwwKLBGsfGPABVJAD0gG4Au4BYXb9AwCxBMACATm7CQABOrEJhAIBN6sJAAE48QulAwAAWCOEATWUAT85GwofXwCfEwAfOJ0PANECygcAAHA1nAFJOSEKH1cA2xMAHzjhEACzFukJXBa8AliMA3LNATwVET4t4gGVAaICswGvAWPBAYwJcR8BhQeTA1PRAVgwRRptWkcvD8cC9gGEASZIKgEiAcYGCTjRAWiBA58BDgtaFVcFJRIBUbcDAAGgAYMCggSYAhXIAleQAWcAX25BsgELayIaPIIBfJYBck8s5QT1AwE5gwYAIzo="],"谦":[1000,"EAsMDQoKBwcJBAQNCg4KDASdFp4EYGnIArEBmAOBAdEBJQcV9gEbS6MBmgJo7gLIAmfgAc8JjgmEAg+sAkt8XQpZbjuyAQlfIg42Xm6CAWJHJKUPQwYRShVDAk4l6gFb/gFZcyU3ADQ4aIYBZIYBITaJBusFAABoM4wBRTUdDh9XAOcUAB86nRIAF5wFAACIATe8AU9FIQofWwC/EwAfOOkPAOcCswsAB6oBL5sBAEMAAewLjQMA+wS7CwAHpgEtlwEAQwAB8guFAwAPwwauAcsBjgXHArcDcScYsAKAAbgD3AJ9sgG9AwDdCAQBN9MPACM44Q+iBAE3tw8AIzjlDQC9AWaNA5UBDgtSFTcFAYEEAAVuF5IBEz8APwABjAXfFKkHWBi4Al6EA3rJAUIZET4v1gGdAZ4CvQGrAWW9AYYJbR8B/QaPA1XRAVgsRRptVkUzEccC+AGIASZIKAEiAcAGBTjVAWj9Ap8BDgtWFVcFIRIBUbMDAAGgAbMBiASYAhXIAluQAWcAYW5BsgELayIaPH6AAZoBdEssjQT7AwE56wUAIzo="],"谷":[1000,"Bh0NDQQNDfEQpgmKAXGyA98BngTHAdYEpQGzAjUbGIgCToQE2gG4A/QBtAL4AT1q2QVZBhVWE2MDiAFZhAONAdADa+ADTekBGwMfZg2eAUleXw8tsgJIngTGAZoDgAI99ASYAyWMBH+YApMBTIcBVmPCAR2HASI+RMoBkgH2AYwBhgJ+ezDjBF0ODUIRQwR+XfICxQHSA68BjwI/IxbEAVzMAu4B+AH2AUVojQ7nDAE5gw4AATqxC7gE5QF+2QO1ARILVhc/BwH1BAAFhgEZugEXUwBPAAGSBr8JzwUAC3IjtgEbYwBDAAGcBgFiAQDxA2HNCwABOecLAA=="],"象":[1000,"DQ8NCgQEBA0KCh0NDQnZEc4L5QF0lQOvARYLSgk7AWodhgJFmgI9hwEVNwBMJKgBYogBZCkiwwRspgFh5gPTAc4EtwHLAj8fFPgBVMAD4AHgAu4BZWKNBUEGEVYRvwXrBQAHVh+mARtzAFMAAboDpQFY3QJBNwDZCvABATerCgBxOOEO7wEBOecRAAE66RGvAgE55xEAATrVD7AC0QFwwQOjARILThU3BQGZAgAHfh2uARdLAE8AAbQD6wTzBvYBX6oFqQGOBn2TAx8XHPACOMwFuAHQBOYBvQF6XSjeAUnuBJMBsgVx0wIjFx60AjbwBKgBnATEAa0BZIMBcvABU7gC1wGYAekBENsBYrEBYzNSLaYCI9MBAAA2LkYrFiISpgEmcw4BGFAB1AEHxAEDLQAoADwGEQ5EJjy4ASLqAZIB9gGPAWTJDZkBEgtCCT8KigEZ+gI5lgMzvwETJxaYAS7EAnKkAnRdLMsD4QF0iQGoA8EBpAR7oQIlAxWGAQ+2AWcvU4YCTJ4DvAGiAoYCU7QBR6oEkgKDAp4I5QL/BV8bGsgEdrAG+ALNAeIBjQQA"],"豫":[1000,"EwoKDQ0PDhYEBAwMDAkdDwkEBATJFbQErgE71gNxhgRdgwIdExrcATDIA5IBjAOmAX1S4QKbA8oBR5YEiQHWBGmnAh0PHowCNMAErgGEBNgBvQFyP6QICg8+CUsCel/eArUBrgOXAe8BMSMUpAFApAK6AeQB1AFFaNUI0QPBAWaVA5UBDglCEzMDAZ8CAAVyF6IBFUMASwABpgO7EKwC5QFuiQO5ARYJRglDAVIl7gFdggJZbx8nDjgufHx0fCEsKcEExQFm7QKrARILSgc3AUpD7gGlAXc5Lw4cNjCIASSEAQkw6wHhBgBLRnXeAUfjAQsCNhJQHxoeGG4mbwoBGgAAUAF0A2gDGQAsABwUARAB3Aa5AwCxAwABObMKACM6oQrCBAE5pwkAIzq9AacBnAIN3AJRpAFjEGFaRaYBEWMeHjyeAX6+AXJjJpkbpwUqFV8SVhWuAkXeAj+nARUXEnQwiAKGAegBggFBKpcC6wFAeegBrwHAAne1AScDE/4BH1enAZoBTsYBvAFu8AEfoAFvvASWAYEC7gXPApsFXxse8ANupATUAm3yAcEDALsEhwPUAU+UAssBiAHdARDPAVKpAU8xRimWAiPLAQACMCZAIxYeEKoBJGcKARxIA8QBBbwBAy0AIAA0BBUOMCY0sAEW4gF66AF7Xt0CqAXlAXCFA68BFgtCBz8BThvOAUXeAUNnGTMALChgaFRmHSCXBfkEAAuyATOnAQBLAAHKA2048QJFMwDdCq8CATmvDAABOpkMsAIBN5sMAAE40Qj+AQE3pwcARTg="],"貳":[1000,"DAsKCh4LDAQEBAwNDYEB1ArZFwCBApgBAABcIZABNaQBPUUbDh9jAJccAIUCgwGFCQDVAXwAAIQBL7QBQ00fDiFbAM8MAMMBe60LANkBgAEAAIwBL7wBR00hDh9bAIsPAMEP+gX5BB8CEzodTwUG1wEooQOIAfsCmAK1AvEBaygTMAAdGjAojAGOATlAKQNb1wJkWyRrMxdGH7YBBb4BJK4BPjseogKWAd4C/AKuAcADPvYDrQXgAfABCKACJYwBRQhNUjueARNfFjI81gF+YyT3C8sLnAII8AItyAFRPFc6SZIBH2sQPjLWAWjuAWBnIJcF5gORCQABN48JAAN/kQkAATmPCQAFgQGRCQABOY8JAI0BArkDfxINOgtDBqYBRYYEeZcCISMakAEqlAJ45AGCAa8CngUBWAEAvQNXwQcAATnTBwABvwQAB2ofpgEbUwA/AIUJvgUjAMkBap0DmwEOCUYVMwMBjwQABXohogEZRwBLAA=="],"贞":[1000,"BhINCwcNDaETsgcKEUYbRwAOkQE2/QF+1QGOAq8BxgONAb4FbfsDJRci4ANG6ASiAdgCxgGcAfQBKK4CBbgB2QG3BeQDAJgFSYwDdawBgQESb64BPZMBDHY80gKEAfoCfoIDbKsBJv0JlgoAAGAhiAE3oAE/QRsOH1sA4wwAATqRCACDBeYBAhM6HU8DAfUD1wMAAcYEwwSVCwALciO2ARtjAEsAAbQHAWYBAPkDZfENAAE3iw4AgQ043QF6zQOvAQ4LThU7BQHpBQIHggEdugEXUwBPAAGGBw=="],"负":[1000,"Bw0NDwQSDQ2xEK4C6AMGmAVHlAN1rAGBARJvsgE9kwEKejrSAoIBggN+/gJsqwEkvwHCCgoRPg1TAqYBf9oD/wGyBNkBqwJHHxLQAViMA4ACzAKgAl2GAdkI5QGNAoQByQPHARoNRgk/AWovogJvrgJtkwEjMwBINpgBlAGEAZYBJTDtAQABObMKAE068QjHBAoRRhtLAg6JATbvAYYBywGKAqcBwgOJAbYFae8DJRcg2ANG4ASgAdgCvgGcAegBKJ4CBa4B0QeQAd0BdrUDqQEOCUITNwMBrQUABYIBH7IBF1MAUwABwgaHDKsGAAt6I7oBHWcARwAB+gYBaAEAhQRnsQ0AATfLDQA="],"财":[1000,"BgwKGQwQFY0JsAOcAjXEAokBhAGHAQ5zekWyAQNnLApOaqYBmgGcAUtAoRDeBYoBsQKSBfUD+wO3AS8W2AGCAcQCzALgAeoCPbIBlQQAoQLiAwYVQhtHAwHvCwBRTnOCAkWPAgsKOiZQMxoyHpoBJp8BDAEcAACIAQO8AQWoAQMlADQAKBIBEgG2DM0F0wIAAEwldD14PzEdBg82DycA2w4AHzixCwCnD0AKE0IZRwAG1wEW6wJeqwLiAfEBngO7AcsCRzMgtAJoxAKGAogB3AIQwAMFogLHBJoCrQNTsQUAwQFygQOVARILRhFDBQGPBwAHtgErkwEAQwAB1AfvBQAByQcACaYBKY8BAEMAAbYI"],"责":[1000,"CAwRDQ0HCgsLtQ/WAZgEC7QFQfgCV4gBWy5PogEt1gECYyamAUjiBLIBuwNEzQOAAwYTRhlHAh5haq8B5gGZAa4DgwHCBWmXBCkXIqgDOrgEggHQApABrAGgAUC6AQlonwTLAwAJeiW6ARtjAEMAAYwFAWQBAIEEY50OAAE3uw4AiQw41QF0xQOnAQ4JShU3AwGxAwAHhgEZsgEVTwBTAAHCBJ8DkgcCEzodTwcBlwXXAwAB7AXVCrcCAACUATfMAU1NJQofXwCjFgAfOpkSAJEEbQAAXCGQATWcAT1BGw4fXwDvGwAjOMUXABGYBQAAXCOMATegAT9BGw4fXwCPGAAbOt0TAA=="],"败":[1000,"BwwQFQsMDA7VCKgDoAIj0AJplAF3AGduR7YBB2cmFkSCAZIBpgGEAVM00QLcBgYRShlHAAbLARrfAmavAt4B/QGaA9MBwwJTMx6oAnrMAqQCiAHkAhy4AwGQAtcEigKtA1O1BQDFAXL9ApUBEgtGE0MDAdkHAAe2AS2PAQBDAAGiCPcFAAGBCAALpgEnkwEAPwAB7AjdGHMAAFglkAE3mAFBPRsKH2MA/wsAATrBBwDjAo4DBhNGGUMBdo8CggPBA5sCnwEzDliCAYwBxgJg4AIRrAHZCs0DLu8B+gGtA84D6wLeBZ0ClwRhGxScA3zABLAC5ALmArwBjgMZ1gGfBilE1QH8AeUCkAOdArQE2QH9AkkLFaYBEcIBXytRqgN+igSCA5IC/AM/sAI="],"贲":[1000,"CQwRDQ0LCwsLC7UPxAGEBA+YBT/wAlWEAVcqS5IBLc4BAlsmogFG1gSsAbMDQLED0AMKEUIZQwAWfVLPAcYBqQGeA4UBwgVfowQhFyK8AzK4BHTAAo4BlAGyASjaAQmKAbcE9wMACXoltgEZYwBHAAHEBQFiAQD9A2HxDQABOYsOAIUMOtEBcLUDowEOCUIVMwMB+QMABYYBGa4BF0sAUwABigXdAvADAhEqFzsDAcMCAAVuGaYBEUsAUwABugOTCBUGESoXOwMByQIAB24VpgETTwBPAAHAA/0KzAICEz4bTwcB/wIAB3IVsgEPWwBLAAGABLkNpwMAAFQlfD2IAUE5HQ4fWwCnHAAjOskYAHeEBAAAWCGMATWUAT09Gw4fWwCbFwAbOIUTAA=="],"贴":[1000,"BwsVBwQQDBWlG8oKAABUI4ABNYgBOz0bCh9bAPcHAAE46QMAnwrnAtUDWZUGANEBepkDnQESC0YTQwMBiQYAB8YBLaMBAEsAAc4GzwYAAakGAAu2ASmnAQBHAAGaB6UJiAcGEzodTwUB7wa/AwABxAeNBtkMATerCAABOIMHrgkKE0YZRwEG1wES7QJarQLSAfMBhgO9Ab8CRy8emAJoqAKMAnjeAhTEAwGiAuUB6QaYAi3QAneYAX8Ea2ZHqgEHYyQaSIoBngGyAZIBVzrXBZAJpQNTkQUAwQFy/QKVARILShE/BQGHBwAHtgEpjwEAQwABygfLBQABwQcACaIBJ5MBAD8AAawI"],"贵":[1000,"CQwRDAcNDQ0NBLUPxAGgBAnEBTuQA1OcAVkeS5IBLc4BAGMitgFIlgWoAeMDPoUDpgMCEz4bPwMOYUaxAcoBmQGuA4UB7gVtwwQpGxzgAzjcBHzQAo4BmAGgASS0AQVmnQ3kAwAAYCGQATWoAT9BGwYPNg8rAMMcAB86+RcA6wbcBQINKhczAwHNBc8DAAGSBscE4wsACXYhugEbXwBDAAHiBAFiAQD1A2HdDQABN/cNANUMOM0BbKUDnQEOBzoTMwMBiQMABXofsgEXSwBPAAGaBMMN5AIAB3YhrgEXWwA/AAG+AwFeAQDhA12pDwABN8MPANUNOM0BaJ0DlwEOCT4VLwEBnQIABXofqgEXSwBPAAGuA+0BlwIBOfsRAAE6"],"费":[1000,"DAwRDQ0SGhELBA0EBIUPwAGYBAm8BTuIA1OUAVceSZYBL8oBAF8itgFIhgWoAdsDPukD3gIGE0YXRwIaX16pAd4BjQGiA3W2BV2TBB8XIKwDMrQEcMwCfqQBmAE8tAEFaPcDtwMACXIjsgEbYwA/AAHsBAEqbST9Ak3VDAABN+8MAPEKONEBdskDqQEOC04XOwMBhQMABYIBF7YBFUsATwABlgSrDMAEgwEALQQGIx5pJmkPJR0AlwFXhwN4LBKAASQ9CHNJFCQkdiR8BSilFJcCwQFc8QKRASIXZwUST0JZWxlGE7IBC3cAAEQ3IB4SahZPCAEcMAFsAXADHQBEABUKFAggRAU62wn+BAITNhtHAwHHAQJ3eu8B0gLXAYoFrwGPBDUXGJQDRugDtgH8AcwBWNwBAW4BlALVChkCEz4dTwUBwQYABWobqgEVVwBPAAHMB9kH1QEBN98VACM4yRQAyQFqpQOdAQ4JShMzBQHfAQAHehuiARVHAEsAAfIC/QLDAwE5nxUAATrlE+ABATmHEwABOg=="],"贼":[1000,"CRAKCgsPHRAMFfkS0AgCEzYZSwUBxwIAazbtAZIB6wGKAs8B2wFNLxKkAXqcAaACMLICAYoBAZIDkQSTAgAAWCt0Py0bCh9TAJMHAB84jQUAwQmQBQAAjAEzwAFJTSMKH18AwxAAHzrVDABb+ALUAQfsATlcSRpFZi+WAQNTIAA6enpTJPUFgQUOEUYPTwJelwGaArcCkgOlArYE/wGDA1sjGLgCbtgDoALQAsIC3AHUAjmiAesBvgQCEz4dSwUK0wEcoQNo/QLgAb8CwQFvIBkwAh0cKCh0hgEtPC0DU9ECVFccZSsRWiPmARjWAU4/LOYBmAGSAvwCigG6AyruAwGIAqcKswMGEUYZQwAG3QEO8QJOsQK2AfEB2gK9AZ8CRTMghAJmlAKAAmzcAhDMAwGqAuUB3QbsAS+QAnN0cw5hZjmWAQNXJApCXowBggGGAUM0nwWACZEDT5EEALUBbO0CjwESC0YRQwUBiQcAB6oBKYcBADsAAcwHywQAAcEHAAmeASeHAQA7AAGsCA=="],"赏":[1000,"DAwLDAcODgQNDQQRFYUPwAGYBAm8BTuIA1OUAVceSZYBL8oBAF8itgFIhgWoAdsDPqEL/AoaJ38EfjP6Ao0BuwE1NwAwNmiKAViMAR042w4DhAIPqAJPdGEWWXo5tgEFYygCNE5udmRDIqEMEAIRMhtLAwHNAtcDAAGaA60LgQOBAoIBuQPRARINQgc/A2YvwgJ3iwElHwwULChuJGwFJucUdnRzDLkBdntnF2IZ3gEmHzgaOnRQZRJcHIwBehNKoRdzATeTFwABOKUPxQHJAWqtA50BDglOEzMFAc8BAAV6GaYBE0cASwAB3AKTCcECAAdyH6oBF1sAOwABggMBXAEA0QNbmQoAATevCgCtCrMBATfDDAABON0J/wIKEUIZRwIeWWabAdYBiQGeA3OiBV/7AyEXIJwDNqAEcsQCfqQBkgFApgEJYvMHzgHpA1v9CwDZAXqhA5sBDg1CE0MDAYUDAAXKASezAQBPAAHCA7MMAAGxAwALwgEnrwEASwABoAQ="],"赤":[1000,"BwsLBxYMCw2BAewHnRcAlQKqAQAAZCOcAT2sAUFJHw4fXwCTHADFAqIDqRIAjQKmAQAAYCOcATmoAUFFHQ4fXwCLFwDVCYQD7QQXAhM6HU8HAfkE2wMA2QMYzQMAAf0GAE9Sd4YCSYcCCwI2KlQzGjIaogEmpwEMARwAAJABA8QBBbABAyEAMAAoFAESiQWiBdACOYwDlwGwAZsBCIEBelPKAQV3LhpangG8Ac4BtAFrSKMQEKkEbw4PThM/Ar4BpQGCBPMBnwJLKxS8AWrgAsYC2QWEA9EDAAaZAS6XAoYB+wGiAtsB6gO/Af8CTSsa5AJ0gAOCAqABngIkvgI="],"赭":[1000,"EAsJBwoKBAQEDQsLFQwHCgrZHugLEg9GDUsG6gK1AtYH9wPbBLMBJx78A9AB2AauBLEC2ALjCb0G0QNZMwABuwYAC7IBMZ8BAEcAAfoG7QW0BwITMhlHBQHTBKcDAAGgBYkFswEAAGQviAE/ORsOH1cAmwkAHzjhBgCVBc8BAAB8L6QBR0EhCh9bAO8NAB861QoAHYcIATnrBwABOvEHtAUBOecHAAE64QfFAgE35wcAATjBBsYCxQFuqQOhARILUhc7BQHfBQAHchmiARNDAEMAAfQG2wxU5AFJ1AGfARiDAV5VpgEJVywIRC6SAU6MASs44wUVBhNCFz8BUo0B8gH5AZ8BVzsOUHJ4rAIVlAG1Ce8FAEE6Z7YBQcMBCwIuDkYbFhoWYiBnCAEcAAB4A4wBAx0ALAAYEAESAc4H7QIAiwQABrsBKtsCkgGzAsICiwKfAm03HsQBeNQBjgJYrgIQxgIBrgGRBvIEAhM6GUcFAdMEqwMAAaAFwQbzAwAAiAE3uAFLSSMKH18Arw4AHzjdCgB52AMAAHgzqAFJQSEKH1sAgwwAHzrpCAA="],"走":[1000,"BwcHCwsMGQu5EvwGAhMyGUcFAa0G2wMAAfwG6QTuBQITPh1LBwH/BN8DAAHUBfkJoQEAAGQjmAE5qAE/RR0OH2MA8xUAHziZEQDdBMsBAABoI5wBO6wBQUkdDh9nAMsbAB844RYAwwyRAgoviwEAPpsBigK7AtYDlQL3AmUjFIQCfrACwgKcAdACFZYB8QGPAmyFAbQCpQGcA1WkBB/hAgBcAJQCALgCAqACAmEAARdyC25tB0dGAN4BAPYBAOIBAEcA9gIAugQ2ngOIAaIC8AFfvgHND4oCAABkI5wBPawBP0kfDh9jAJcLAAE6iQYA"],"赶":[1000,"CgoNCgoKBxkHCwq9DOgGAhEyGUMDAfkFAADGAQBzAG8AAcgGd4MBDi2DAQUSmQFyxwL+AasC6wFxJxZYYnDwATSCAgyAAg9wtQsrAACEATu0AVFBJQ4fVwDzBgABOpkDAMkBmgQAAIgBN8ABT0kjDh9XAIsPAB86oQsAYeQDAACEATO0AUdJIQ4fWwCvDAAfOO0IAC3CAgIRMhdHBQGXBbMDAAHiBfsCkwlojwGYAqsBhANVjAQd2QIAjAEAuAMA7AMCwAMCkQECARl6C3pnB0FuAPYCAKYDAP4CAHcA7gIAogQ2igOGAY4C8gFbwAHBE7sCAgnCAS+rAQBTAAHYCskDAJUDwQMAAFgjhAE1kAE/PRsOH1sAqw4AHzipCgBV8AUAAJABN8wBTVEjCh9fAJcMAB86kQgA"],"起":[1000,"CwQNBCEaBwoKCw8HuRCKDM0KAAE3pwoA5Qc4JwDRAXTBA6cBEg1WFz8FAYUEAAV+GaYBFUsARwDnBawB7QcAATfrBwDDATgBWgEE4QNdNwABvQQAEzAPXQDRAgBgAJgBACUCJAIsCg0OIBpUigE5WDEADYUCWBE4KQEdACuKATnWAh23AgCHAwC+AQDKASBCVAFKnwxUZI8B/AGpAdwCVdwDGbkCAHwA6AIAoAMApAMC7AICfQIBGXoNemcDQX4AngMAzgMAogMAgwEAzgIA9gM06gKGAe4B8gFPvgHZArAJvQQXAhM2GUMFAYUFuwMAhwWSA7UJANkBlAEAAIwBN8ABUU0hDh9fAJMNALMBtQKFCwDhAZoBAACMATnEAVFNJQ4fXwDvDgDxB/sC6QIA3QGiAQAAVCV8N4gBQTUbCh9fAOMGAJMGrgK5BDEKFUYbQwAOdUb1AZIB7QH2AdUBxwFTJxRsZIgB8gFAhgIMhALxBO4BvQQdAhM+HUsFAc8GqwNi"],"超":[1000,"DQ4KCgoHGQwdBA0EDQqdB5wGChVCGUcBFpkBftEChgK1AusBdSsSZGh4+AFEjgIUigIHdqEKTwAAfDmoAU1FIw4fWwC3BgABOPECAPUBugQAAJABOcABT00lDh9bALMOAB86wQoAuQHgAwAAiAE3vAFNSSMKH18Akw0AHzq5CQAVpgICETIZQwMB0wS/AwABngWPApcJbJEBoAKtAYwDV5QEHeECAIABAKQDANQDAqgDAo0BAgEZegt6awM/bgDiAgCKAwDqAgBvAPYCAKoENJIDiAGSAvYBW8YB5RGqCA5fYsMB3gHBAZIDrwHDAkcrGNgBWPgBtgF4tgEksAEFUu0GAN0BapUDowEWC0YPOwMKmwE2ywFie1cdThvWARuXAQAELhZKKxYmGJ4BImcKBRw8AaQBB5ABASUAUAAdEDQUPNABEb4BuQEAATmjDAAjOvkE1woAC3IfpgEbXwA/AAGgBQFcAQDRA1vVBgABOecGAOUGhQMBN68IAAE4wQbAA90BcrkDpwEOCU4XOwUB1wMAB34lqgEbUwBPAAGABesMZAYRMhlDAwH7BQAAxgEAbwBvAAHKBg=="],"越":[1000,"DgoOCgoKBxkKCA0LHwoKiQuQBwIRMhlDBQH3BQAAtgEAawBnAAHGBgeHAQoTRhlDARaZAXbTAu4BuQLXAXkrFFBoaPwBPJACDIwCB3bFCWcAAHw1oAFJPSEOH1cA5wUAATi9AgDJAagEAACAATO0AUlFIQ4fWwDzDAAfOr0JAJkB3gMAAHgvpAFHSR8OH1sAxwsAHzitCAAloAICETYbQwMB6wSjAwABtgWHApcJcJMBqAKxAZgDWaQEG/ECAIQBALADAOQDArgDApEBAgEZeg2CAWcDQ24A7gIAngMA8gIAewD6AgC+BDaeA4gBmgL8AV/GAZ0KU1QQnAI86AJStQEqGRM+I+IBc54ChwGfAUdnpAnJA207AAF5AAC6AQDPAQABeqkCF2UfAcMG+wJLkQFIPFNiazsR/wG6AYABKEQoARwBlAaxD8kBChFKGUMCugG/AvoF0wPLBHsvFuADkgH4BIgEfdIC4wHyAwITOh1LAwB7GI8CPJECcPUBtAG7AYEBMyARLAAVEiQgXHglMCkDP5kCSDc0XzcZNh2yAQG6AS5TILIBRvoB6AGaAaoCWtACIuACC6YB2QQt8AET4AFRKFdaQaYBC1skBjpyej8o8QKtAQAAhAE1uAFLSSEKH18A+wwAATqRCQA="],"足":[1000,"Bw0ECxgNDQThBYYMAWIBAPUDYY0OAAE3pw4AAccEAAt6IbIBG18ARwCRCNIB2QMAAf8H1wNA6QH8A8EGAJUCrAEAAGQnnAE5sAFDSR0OH2MA1wsA/wYtcIEBtAKbAagDU7AEH+0CAFQAhAIApAIAjAICYQIBF3INbm0DRVYArgIArgIAXwD6AgC+BDSqA4IBqgLsAWO6AdsBjAL1BDMGE0YZRwE2lwH6AbEC0gOJAvcCXR8UhAJ2qAKyAogBxgKtD7YHJwDdAXjJA60BDgtOFz8FAYkEAAeCAR+2ARlPAE8Atw60AYUQAAE5gxAA"],"距":[1000,"DwwEBAsLCwgJCwoHBA0EBOUYtgjRAWr9AqEBKhljCQGfBAIDaheiARNXAFcAAawFzQH9AwE58wgAATqdCfwDATfzCAABOOEJ5wYAAFwpjAFBlAFHPR8OH18AwwwAATiFCACtAeoMAABUI4gBNZABPz0dDh9fAPcLAAE61QcAhwc5bR8BqQshAIsBb8sDhgEkFngwNQpTRQGqCwG0Af0DeT8AAXcAANIBAOcBAAF47wySAckDbTMAAbEEAAmyAS+bAQBDAAHsBOcBkQuwAQi8BCioBTzNAiQJGfoBRb4FoQHzA1saKUsJ+QmqBwAAeDmgAU05IQ4fVwCXBQABOPEBANcEdAINJhMzAwGJBeMCKQHwBcEHhgIBkweLAzUBygf1AuwDxQFqnQObARIJShU3BQHRAwIFchmaARFDAEcAAdwEpQHRAwE9nwcAAT6hB9IDATmnBwABOg=="],"跟":[1000,"EQ0IBAoMDQwEBAkLCgcEDQQEmRHQC2kdAf8KhwNDvQFKIGeGAW1LEdcB6gFwHjwqASQBqgoBpAHhA2MzAAF3AADOAQDbAQABeOEKAAE5kwgAATqHA7sLYAjQAiSkAzLdARwJFVIfmgJn5gJ5xwE9qQ6uBSIZYxBKFfYBP6ICPYsBFRMSVCy8AXqkAXgxJuMFcmS5AfwCuwKEBOUBsQI7BxV2D7IBYStPngJihgOaAvoB+gJH8AGVBOAFyQFwrQOjASYZdw0BtwUACXYdogEZSwBDAAHWBnndAgE5jwgAATqRCOkCATmPCAABOv8OsAbFA2k3AAHDBAAJqgEvlwEARwAB/gTPAasLqAEMsAQ0mAVKzQIqDRfuAUmqBbUB4wNnGilLCZkJtAcAAHg3mAFPPSEKH1sAswUAATiZAgDHBHQCDSYTMwMBjQXbAikB9AWVB5gCAZMHjwMzAcgHnQPoA70BaJUDlwEOCUoVNwUByQMAA3IXmgETQwBDAAHQBK0B0QMBPYsHAAE+mQfSAwE3lwcAATg="],"路":[1000,"DgQEDg0VCwQEDQQHCgsJ8Q8czQkAATnLCQDxAbYLuQcAATfrBwC1BjgrAPUBdpUDswESDUYNRwH6AZsC4ge3A48GbxsamANgiAWYAsAD0gLfBYABiAGZAdwD6wGwBaMBvQMtBxWKAReSAWUbU5YDTq4E6AHuArICe7QBswKjBgFe6QNdiQUA2QF8oQOdARINQhE/AwHHBAAFygErswEAUwABiAW/BQAB2QQACb4BKasBAE8ArQPWDtUEXw4RRhdHAroB2wGeBLMCzwJfKxLYAYIB8AKIA4cNRqUHAAE3owcAAacDpQcAATejBwDFBZgEJwDBAWqdA5sBDgdOFTcFAckDAgVyGZoBE0MAQwCTA3SZAwABrQeXAzWHBPAFvQMVAg0mEzMDAYkF2wIpqQXmBKkCAM0BnAEAAHw7rAFTPSUOH1sA6wUAiwebBJQBDKQENsAFTu0CKhEX7gFB1gWzAf8DbxopRwklrA0BWskDWS8AAbMEAAmyATGbAQBHAA=="],"蹇":[1000,"EwkEBA0NFwoECw0NBwcECg0KCgr1CvACAAu+ATOjAQBPAAHCAukBdIUCLzcA2Qr1AQE3hwwAATiJDPYBATmHDAABOq0KAMkBaJ0DmQEOBz4TMwMB3wEAB3YdqgEXRwBPAAHwAtcHwQMKE0oVQwBKS6oCjwHmA3XnAicfGJQCOtgCmAG8AaoBJVKZAY0BlAE3lAMzxAQPhQMAYACsAgDQAgC4AgJpAAEZYgtaVQM7TgD6AQCiAgD+AQBTAJYDAL4EMpYDfpsBdKkO2AEAAJABMcQBR00hDh9bAPcJAAE45QUAkwTSAQHfA7sDFAHMA1/qCegBBJACLWRHFkl2M6oBB18eFjqCAXJHJMEM1wHdAXKNA7sBEgtGBzsDUiWGAlNzGScOGDAwjAENLOsUbIQBlQFSywF3JVIXzgEWIzQaMGRKVRRUFnxyEz79EdcBAg8qFzsFAdUDwwMAAZwE7wMVAg8qFzsFAdcDvwMAAaAE3RFSATebFwABOKEJ2wSiAXX6A7MB3gR9rwIlHxrgATKcA4wBxAKiAVVUpQsEhAE9qANV8AM34QELARdyD44BZR9N3gEuigN6tgKcAWNgmQS2AgAAcCecATlBHQ4fWwCXFAAjOq0RAOEBmAIAAHgppAE9QR0OH1cAhxUAHzj5EQDVA+cBAACEAS24AUNNHw4fVwCXGwAfOsUXAA=="],"身":[1000,"CAQJBAwEBA8bgRaYCwE5xw0AATrHAWKRBGEzAAH5BgABzgEDtwEAUwABgAexD9sGATfvEwAjOPkQtggGF1IbQwEuGYoBQ4oBQzMX5wEAFDgwrAERQMUIxQYBOeMNAAE64Q2aAgE54w0AATqVFu0BFg1KB0cM+gGjAboFtwLyBpECrgjVAfMEPxseuARe4AeKAsAGvgL8BN4C0QGuAdcGygLhAX7VA7UBEgtSFT8HAesJAElSaY4CPZcCCwoyKkgzFjIWogEkpwEOARgAAIwBA8gBBbQBAyUAOAAkFgEWAb4K"],"转":[1000,"DAcKCwoKGA8YDQQLCq0KawIJugExqwEASwABoAe5AwCRAe4CBhM6HUsDAckCAACuAQBrAF8AAZwDkwaZBpwBCrAEKsQFPPUCIAkZ3gE9wgWjAYMEaR4nRwntCKgGAAB0LaQBQ0EfCh9bAKcKAB84mQcAUbAFAACIATHAAUlJIQofWwD/CwAfOKEIAH2aAgoRUhtbBjEmGjlerQF2xwF6ywFyuQErQx0ApwFhnwOIATAUlAEmPQiLAUk0QoABvgGEAdYBeNgBXLoBFT75EZ8IgQJ8pQPLARYNQgdDA147lgKTAaoCjQGHATMjDkRElAG0AYQBtgEhQCPWBw4RUhlXBikmFkFSyQFq6QFu7wFq1QErUSEAqwFhnwOEASwUkAEmPQyDAUs4THTcAXz+AWz8AVTYARFKlwTrCrADDcAEW9ACeYwBfx5jogEtfxRWQo4ChAHCAnraAmqfASK5CtoCATf/BwAjOPEJ5gMAAFQhfDWMATs5GwofXwCHEAAfOp0MAHGABAAAiAEztAFLSSEOH1sA8w0AHzipCgA="],"载":[1000,"DAcKDAoKFgcPDB0KC/ULdQAHsgErmwEARwABzAWZAwCRAcoBAhM6HU8FAbMBAACeAQBjAFsAAYYC4wf1A7QBAoQFGLQGIrEDFAkbogIx2gaBAesEURITOhUfA+0LogUAAIABM7gBS0kfDh9XAJMMAB86yQgAmQG0AwAAhAExvAFFSSEKH18A2w4AHziNCwDbAZgBDhNWF1sIPSQmK36FAZYBlwGOAYkBNy8hAJ8BU/cCigEwEpwBIkEInwFDODCcAZQBnAGgAYABkgElMqEFsAQCEz4bSwcB0wOrAwABpgTRFo0GDg9GD0sCbpEBwgKlAsYDjwLqBOMBmwNPHxjIAmb8A4oC9AK0AvQBwgJJngGnAt4EhAIGvAIvnAFNFFNSQ6IBF2cYIiyOAWKqAVhPHEsaBhM6HUsFCvUBKMMDkAGBA7ACpQKFAlswETACHRwwKIABjgEtPi0DS8MCZEsoUysXQiveAQLqAThfIr4Cev4C5gK+AcgDOpYEAawC3wNxAACAATesAUtBIw4fVwC/DQAfOJkKALUOawAAXCOIATmUAUFBHQ4fWwCnHAAfOo0YAA=="],"较":[1000,"DA4QDAwMCwcKCwoKGKURmAZUpQHEAvcBvAOzAZwEfbECKQcTigELvgFjL03yAliiBPYB3gLsAl+EAq0LGA4PShdLBCZNfrcB7gHJAZYDxwH6BMEB0wNXHx7MA4oBxASWArwCkAKIAf4BFXATqALEAif4AnmwAYUBDHd2T74BC28oHlCaAaQBygGYAWs65wE3DhFKF0MCogGnAcIDgwKDAlEzEGhOvAHKAZQB6AE1eOkB3gOMAhuoAl9kaSZfigE5wgEEYywAOj50Xmw7KtkIzQEAAFwliAE3nAFBQR0OH18Anw8AHzr5CgCPD6ULAgmyAS+jAQBHAAGsB6UDAJEB7gIGEzodSwMBxQIAAJoBAF8AVwABlgOjBpsGmAEKnAQsrAU66QIkBRnWAT2iBaEB6wNrHiVHC7EImgYAAGQplAE7OR0KH1cA6wkAHzqdBwB1qgUAAIQBN7wBT0kjDh9XAPMLAB86mQgAWawCDhFSGVcEMSYaOWKrAXLJAX7LAXa5AStFIQCnAVuTA4YBMBKUASQ9CocBSTRCgAG8AYQB1gF82AFcugEZQA=="],"辛":[1000,"BwwHDQsLCwzpDKoNhAIRqAJNbFsiV4oBNboBAGMoBjJKZF5eMyT5BI8OAAnSATW/AQBXAAHoB+0DAMkHmAMGE0oVQwJaN/4BiQGaAocBiwE1MwA8SHi0AWi4ASFM5QTiAQAAZCWcATmsAUFJHw4fYwC3GAAfOs0TAK0CpQYAAGAlnAE5qAFBSR8OH2MA8xgAHzqNFADVA9YEAABkI5wBPawBQUkdDh9jAJscAB84qRcAtxDcA5gCLbQCeXR7ImuOAT/CAQRnLAZGTpABbogBPzg="],"辞":[1000,"DQsIDQwLCgoNBw0NCwTlEpoN/AEPkAJJWFUuUYYBMb4BBGMqBEJmjAFDLMEE7w0AB1onogEfdwBPAAHiB8kDALkFngMKEUIVQwJKM9IBgQHqAYcBbzk3ADBIZLABWLQBIUj3Bw3gATH0AXNQbypbdjOmAQZTKARAMoIBTnwvMJELwQUAAFQjhAE1jAE9OR0OH1sA0w4AHzrhCgCVAq4EAACMATnEAVNJIw4fWwCvEAAfOMEMALUBsAUAAIgBN7QBTUkhCh9bAJcPAB86yQsA1xPJCwAJbh+mARtfAD8AAYYGAVwBAMUDW8UGAAE5zwYAiQQcAgC2AQCrAQBPAAHqBrkDMA37BtEBcLEDowEOC1IVPwcBtQQABX4ZogEVRwBHAAHKBYUF8AYiC34DXxC6ARn+Ay+uBCOLAgkPGugBJvADbrgDdI0BMLEB7wMAAFQjiAE3jAE/OR0OH1sAxw0AHzrNCQCZAb0HATnPCAABOg=="],"辰":[1000,"CAkOCxALDg0L8QhodAiYAx6IBCyNAhgNF54BMdIEqwH3AlmtAsIHcSEBxQXTA1PhAVIcTTZtckE3C+8BlAKQAR5QKgEgAfgEhQ70AwAAXCWQATegAT9FHQ4fXwDzEQAfOrUNAOcR2gIBSpkEXUcAAb8DAIkBLr8CngHJAtYCtQKrAnsrDswBtgG0AZoDMKQDAcIBAcIDvRWqAQAAYCWYATuoAUNFHQ4fXwCnFgABOqkRANsGmQVYqwHMAv8BzAO1AbAEd7kCJQMVrgIfZ6sBngJAygOoAdYC6AHqAbQCQ9ABiQz3ARINPgtHCH4dzgJL6gJJqwEfIxZ0PIACkgHkAZABSTL5AeoBAABgIZQBN6ABP0UbDh9fAKsXAAE4xRIA"],"边":[1000,"BhIfBCUMC5UVgA0CEzYbTwUBnQECeyqTAooBmQKOAoUCvgPfAcsCUScUpAJ+1AKwApgBygIsyAIBkgEB7AH9B78D9QF4qQOxARINShFDBQ6LAj7dAnrJAWcrXin2ASezAQAANhpQLxouGroBKn8MBRpQAcQBB6gBAykAMABAChkKNBhMvgEwxgIN5gF5AAE54w4AIzqHA6MHOAA8CyURnAFPnANVyAQhmQMAwAIAsAQGvQIKAReKARGeAXMTTX4A3gIA+gIApwEAjgMAkgRG8gKaAaMBeiYeQgEnGyofogFxvgGDAUs5EB87EccChAJ4HJQCTogCSswBMo8EwAq0AiXwAnWgAX0Ec3ZHwgEJcygeSo4BmAGyAZIBWzr1BdsKuwNDAd4FjwQAFzrpAwDlAZgB5QPDARYNWhVXBw=="],"迁":[1000,"Bg4HCyUMC8UctAsmDYIBAV8S+gEZngUt1gUf1wIFCx7oARqABEboA1SoA1aVASSrA5ELAgnCATOrAQBTAAG+CckDRqkFvQIAAGAnkAE7oAFDQR8OH18AtxMAHzr5DgCrEa0FOAA8DSkPnAFHoANN0AQfnQMAxAIAvAQIxQIIAReKAQ+iAXUPS4YBAOICAIIDAKsBAJYDAJYEQvICkgGjAXQmHEYBIxsmHYoBa6IBeT81DBs3EcMC+gFoHIACSPABRLwBLpcEygqkAinYAneUAXsAb3JFtgEHayYaSoIBmAGmAZABUzqFBuUKtwNDAdQF7wMAFzrJAwDlAZQB4QPBARYLXhVTBw=="],"过":[1000,"BgwZCyUMC8kMtAisAjHEAn98hQEib4YBQ7YBAlswDjxOlgGCAZoBZz7VDdoEAhVCG0cDAaUJAE1ScYYCQZcCCwo0Lk43GjYYrgEoqwEOARoAAJwBA9QBB8ABAyUAOAAoEgEWAeoJjQbrAQAAVCl8QYgBSTUfDh9bAPsSAB84nQ8AlxKjBzwAOA0pEaABVZwDXcQEJaEDALwCALwEBsECCgEZigENlgFxD0mGAQDmAgD+AgCrAQCOAwCWBEr6Ap4BowF+Jh4+AyMZKiGeAXWyAYcBRzkQHzsRwwL4AXAgkAJWgAJQxAE2swSwCrACJ+gCdaABfQBxckm+AQlvKB5KjgGaAbIBkgFXOKEG0Qq3Az0ByAWTBAAXOvEDAOEBlAHlA8EBGg1eFVMH"],"运":[1000,"CBgJDQwLJQwL3RWaBw4RchFjEoEBDlY9/gGNAaoCjwGyAn+PASsDGtkBABJlhgFvUwufAYICAABoDh0MXCbMAY4BuAGqAZgBpgElQOsF5wSkAQLMBBDsBRyNAw4JG5ICK5oHhwG/BEWVCtwEzAJFlAOpAbABowEEiQF2U84BB3MuGkhqmAGOAZYBngGMAUs+rQS8AwAAYCWYAT2kAUNFHwYPOg8rAP8SAB86oQ4AJcoEAABgJZQBO6QBQ0EdDh9fAOsOAB84oQoAuw+9CTQAPAspEaABSaQDUdAEHZkDAMgCAMwEBs0CCAEXggEPkgFnD0OOAQDyAgCGAwC3AQCSAwCeBED6AowBpwFwJhxCAx8ZJh2GAWeWAXM7NRAZNxGvAuQBZBrsAUzoAUasATCPBNYKqAIn2AJ1nAF/Bm1ySb4BB28oGkqCAZgBogGQAVM69QXxCqcDQQHaBcsDABc4pQMA3QGSAdkDvQESDV4VVwc="],"近":[1000,"BwwQBwslDAvBHMALTh2zASbCAQ+GBBmyBBOHAgEHGugBIIAEXNQDYJUBJtcH+QEGCTYNJwMB9QIAZSrpAZYB7wG+AtcBjwJXIxaoAYABoAGkAiisAgGOAQHiA+ELvwoAB8YBK7MBAE8AAfYGzQMAjQKsAQAAYCWMATekAUFBHQ4fWwDfDgABOoEKAMsRzQU4ADgNJRGkAVOoA1nMBCOlAwDEAgDEBAbRAggBFYoBD5YBbQ9HigEA8gIAggMAswEAlgMAogRG/gKYAaMBeiYePgEjGyYhlgFxogF/QzkQGzcRvwLuAWwe/AFU9AFQuAE09wPECrQCJ/QCc6gBfwxzbkm6AQtvJCZKmgGeAcIBlAFbOuEF3wqnAz8BzAXrAwAXOskDAN0BkAHVA70BEgteFVcH"],"返":[1000,"CAsMJQ0EEA8NrQiIArMDIQG+BfsDABc42QMA4QGUAd0DvwEWC14XUwW3BfIFrAIn5AJ3nAF9AG92R7oBCW8oGkqKAZgBrgGQAVc8sQSpCjgAPAslE6QBUaADXdQEI6UDAMgCAsAEBMkCCgEXhgEPngFvD0mGAQDuAgCCAwCvAQCaAwCiBEj+ApwBowF6JiA+Ax8bJiN6cY4Bfzc7EBkzE8cC8gFgHugBVOQBULQBNOEJ5gTYA1HoBLkB3AK1AXyZATZpugEffyJeUqICuAHSAroB2gKqAZsBRP0I6gEBN+cKACM4lwGwAgFGhQRZQwABsQIAYy7pAZ4B8wHOAuMBmwJZIxLAAYQBsAGsAjCyAgGMAQGyArUKmwL9AXyxA7cBFg9CDUMDesUBxgPRAtIF/wGPBE0bGpQDYqwEoALcAuICScYBiQW+AkIZYxjKARPOAx3OAxOaAwWXAQIHHMwBHPADVJgEZoECNA=="],"还":[1000,"BwoJDAslDAv1F7YL9gGZAsIHzQP/BJkBJxa0AnKIBLACkAPMAnmeAaEEANMBiwMSH3cHAb0GAgm+AS3LAQBHAAHeB50Fc8wCIZgDc8ABgQEQdW5PwgELdyYqTLoBoAHaAZIBZzqVBIAFAABcJZABOZwBQUEdDh9bAOsSAB86tQ4AqxGjCTwAOA0pEaABU6ADW8gEI6UDAMQCAMQEBsUCCAEXhgEPngFvD0mGAQDuAgCCAwCrAQCSAwCiBEj2ApwBowF8Jh5CASMbKiGWAXOqAYUBRzkQHTsRwwL2AXAgiAJU+AFQwAE0gwS4CqwCJ+QCd5wBfQBvdkm6AQdvKBpIigGaAa4BkAFXPPEF1wqzAz8BzgX7AwAXONkDAOEBlAHdA78BFgteF1MF"],"这":[1000,"Bw8MCgskDAvZDIoI7ANJuAWtAcADrwHsAaMBPIUBSleuARN3HlZQhgKsAcYCrAHuAqAB9gKMAbMBOPkDmAWYAg3EAlGAAWUWXX5BwgEFayYKOlpyggFoRyaxCo8DYoUC3gOpA8oGuQL/BF8XGPQDepAFxgLkAo4DOeQBjQSwAQAAYCGUATeoAUFBHQ4fXwC7EgAfOukNALcRwQc4ADwLKRGgAVGkA1ncBCGtAwDIAgDMBAjRAggBF44BD54BcRNHhgEA8gIAigMAswEAmgMApgRG/gKWAasBfEI4QzkmIYYBb5YBfTs7EBk3E8cC9AFkHvgBTuwBULQBMpcEvAqwAinoAnWgAX8Ab3JHugEJbyoeRo4BnAG2AZABUzr9BdkKswM/Ac4F+wMAFzjZAwDdAZQB4QO/ARYLXhdTBQ=="],"进":[1000,"Bw4LCwsnDAvFEoINBhM6HUsDAb8FAKEBigGRAsoC4QGnAlUrEuQBlAGUAegCAd4BAZIGxQsbAhM6HU8FAYcLAAtmH54BG08ATwABpAy1Bt8FAABYJYABO4wBQTkdDh9fAIsUAB84nRAAffAEAABUI3w5iAE/ORsOH1sAqxIAHzjNDgDbEZ0HPAA4CykTcEOUAlP0AivwAw/FAgDEAgLEBATFAggBFYYBEZoBbxNJhgEA7gIAggMAqwEAvgIAzgMm0gJS/gGIAXNgIiBCAycbJiGaAXOmAYMBRzkQHTsRwwL2AWwgiAJS/AFQwAE0gwS0CqwCJ+QCdZwBfwBvdke6AQlvKBpKigGaAa4BkAFXOvEF0QqzAz8ByAX7AwAXONkDAOEBlAHdA78BFgteF1MF"],"远":[1000,"BwshCwslDAvdEbYIBp0BVpEC0gHlAfICuQGjAkcXGIACeOABlgI0wAIHsgHNCQQADQAnAQ0BqwQAEyANPQCxAQA0AFQAFQAgAhwKEQ4cGliQATFaLQANjQJQEzQrAR0ALW45kgId9wEAhwIAqgEApgEkOlABSgGoBaEGtAEAAGAnkAE9oAFHQR0KH18A5xMAHzilDwAD1gQAAFwnlAE5nAFDQR0OH18Ayw8AHziVCwDrD7UJPAA8DSUPpAFLtANT5AQdsQMA0AIA0AQE0QIKAReOAQ+iAXMTSYYBAPYCAJIDALMBAKIDAK4EQoIDlAGnAXYqHkIBHxsiIXprigF3OzkQGTMRxwL0AWAa7AFM4AFIrAEy1wPKCqgCKdQCd5QBewBvckW2AQdrJhpKggGYAaYBkAFTOr0F5QqfAz8B0AXHAwAXOqUDANkBkAHRA70BFgtaFVcH"],"连":[1000,"CAsXCwsLJQwL+RiOCAAAVCOMATeQAT89HQ4fXwCTDgAfOo0KAIcD2gUOEVYZVwY1KCo9lgHNAa4B5wGqAdUBP0shALcBY7MDkAE0FJwBKkEImwFJPDyQAaoBlAHCAYwBwAFopAEhOLkHlwQCEz4dTwMBswcACXIdqgEVWwBPAAHGCLUI9wMAAFgjjAE5nAFBPR0OH18AzxMAHzqxDwCNAfIHAABgJ5ABO6ABRUEdDh9fANMSAB84lQ4A9xCtCDgAPAslEagBT6gDV9wEIaUDANQCANgEBtUCCAEXhgEPlgFpD0OWAQD2AgCOAwC/AQCaAwCmBESGA5IBqwF4Jh5CBR8XJiOGAWuWAXk3NxAZMxO3AuQBYB7sAVDkAU60ATKHBNoKoAIp0AJ3lAF9AGtuRbYBCWsmGkp+mAGmAZABUzrxBfUKuwNBAdwFqwMAFzqJAwDhAZQB5QPBARYNXhVTBw=="],"迟":[1000,"CA0QDQQEJQwLsRLuBsADRbAEqwGwArEBUJkBUmnOAReDAShCUtoBrgGSAq4BpgKcAZMBPo8FrAUBXJEEb0cAAasDAGkq5wGSAesBtgLVAY8CVyMSqAF8lAGgAiisAgGSAQGsA9EKANUBdskDqwESC1IVPwcBiQQABX4ZsgEVSwBLAAGgBa0B6wMBN7cKAAE4tQrsAwE5nwoAATrHB6UJPAA4DSkRoAFVnANdzAQlpQMAvAIAvAQGyQIKARWKARGeAXMPS4IBAOoCAP4CAKsBAJIDAKIESvICoAGjAX4mIEIDIxsqIZ4BdbIBhwFHOxAfOxHLAv4BdCCMAlSEAlDEATb/A6gKtAIn6AJzoAF9AHNyR8IBCW8oHkqOAZgBrgGSAVc66QXFCrcDQQHCBYsEABc65QMA5QGUAeEDwQEWC1oVVwc="],"退":[1000,"CwoJDQ0NBAQNJgwLgQzqAnAM/AIm2AM2+QEeCRdWH6YCZf4Cd9sBPbkCwgoBF8MDAAFSAVgBANkDV4UIAAE5gwlEbSMBqwnjAiutAVA4X2Z7QxWvAtoBaCQwKgEiAdQIlRHlBg4LPgU/CE4R9gErggIrXxEjFDwokAFwhAFsLSSbCGOcAzWUBI0BnAKbAViHAUJdtgEbeyA+SNoBmAGOApgBngKGAYMBNJ0HvgEBN8sKAAE4zQqyAgE3ywoAATjNCKoC1QF0wQOpARILUhU7BQG1BAAFeh+yARlLAEsAAdQF1w/fCTgAPAslE5gBUZADV8wEH6UDALwCALgEBsUCCgEZhgEPlgFrC0eKAQDmAgD6AgCvAQCyAgDCAyTOAlL+AYIBd1oiIEIFIxkmIZYBb54BfUM3DBszE78C8AFsHoACUPQBTrgBMqMEwAqoAifgAneYAX0Eb3JHvgEHZyYeSIYBmgGuAZIBUzqJBt0KtwNBAdAF4wMAEzq5AwDlAZQB4QPBARYNWhVXBw=="],"选":[1000,"CQogCwsHCyUMC7USlAcauwHiAaEC1gPPAYcDQxMYlAJanALcAWiIAgWcAfUIBgAPACUBCwGtAwAPHA01AJkBADAARAIVADAAGRYYFlCKATFUMQAN/QFQDygpAR0AKWo5+gEd3wEA8wEAngEAmgEgMk4BRAGoBLEFpAQAAFgjiAE5lAE/PR0OH18Alw4AHzqJCgCvBvIBChFGGUMAcqkB3gKTAtcBXTcQcHqoAdYCJa4BzQkcAhM+HU8FAakFvwMAAfwF5QjDBAAAWCWIATeUAUFBHQ4fWwCbEgAfOoEOAOsRjwU4ADwLJQ+gAUGsA0vYBBuhAwDIAgDQBATRAgoBF4YBDZoBbQ9DjgEA8gIAjgMAtwEAkgMAogQ8+gKGAacBbCocQgMfGSIfdl2CAW03MRAZLxO7AuYBZBrcAULYAUKkASyLBOYKrAIn4AJ1mAF/Am92R74BB28oGkqCAZgBpgGQAVM6gQaFC58DPwHwBeMDAA86tQMA2QGQAdEDvQESC14VUwc="],"透":[1000,"DggQCBwEBAwOCQoHJgwL5RSuBrEBaKUDnwEeE54BFcoBCV8CM2qJA0UOGTpNPk0XGyEApwFVhwOIATAQnAEiQQaTAUMgHkhaPF4RHL8CAEbpAZYEwwLbA1sbGsgCdpwCvgIZvAHhCd0BzQFg+QKXASYXbwcihQGKAa0BeyVOFdoBF48BAAAmGkQvFi4WwgEicwoFHEwD1AEHtAEDJQAwADwGFQYwElCKAR1q1QEAATmPBQABOjneAQE30woAIziVCtgDdEmAA3fMA1HhARMDFe4BHUOhAdYBNNoCjAGGAr4BW3SNB+ABIgt6A1cShgITugUf9gUJ2wIECyD4ARCYBDKIBD68A0ShAR77BLMDxgGdAboF6QG3A0sfHKACWsAD+AGBAYYB/QMAgQeYAQAAmAE50AFPVSMOH1sAkxQAHzj5DwD/A/kCAAfCASWrAQBPAAGKBcEDAO8NxQk4ADwNJRGgAVOcA1fYBB2xAwDMAgDQBAbRAgYBFYYBD5YBaxNFjgEA8gIAigMAtwEAvgIAzgMk2gJQhgKAAXdcJh5CAx8ZJiGOAW2eAXs/NxAbMxO7AuwBaBz0AVDwAU60ATSvBMoKnAIpzAJzkAF7CmtuQ7YBBWsmFkh6lAGWAYwBTziVBuUKnwM/AdAF2wMAFzq5AwDZAZABzQO9ARILXhVTBw=="],"途":[1000,"CRYMDQoLGCUMC7EV+gIARUZn6gE/9wEJAjAWRCcYHhJ+JH8KARoAAGADiAEDgAEDHQAsABgUARAB3AXJAwDFAZ0DqAId3AJlnAF1BGluRbIBCWskFkSGAYwBtgGCAV8wuwVJDg0+DUMEWjv+AXm2Am2rAScjFnRAzAGiAZQBqgEtRN0J8AMAAIgBL7QBQ00hDh9bAO8LAB86pQgAsQV3AABYH4gBNZwBO0EbDh9jAOMSAB86zQ4A0wTKBXZnrgPdAaoEvwG7AjsTEvABVKAD8gHAAooCTXTlBFUKD0ITWwXYAXOoBaUBjQMfAxtSD2ZLOlkLK+ICWKYEmgK3DsUINAA8CykPpAFJqANP0AQdlQMAzAIA0AQGzQIIAReCAQ2SAWkTQ44BAPICAIYDALsBAJIDAJ4EQPoCiAGnAXAqHEIDHxcmH4YBY5IBcz81EBk3Ea8C5AFkHOwBSOgBRqwBLqsE1gqoAiXcAnGYAX0Gb3ZJvgEHbyoaSH6WAaIBjAFPOpEG8QqzA0EB2gXPAwATOKkDAOEBlAHdA78BFg1eFVMH"],"通":[1000,"CxsMDwQHBAQNJgwLiRiKCckBcrkDpwEOCVIXPwUBzQUAQz5fzgE51wEJAi4SRBMWFhRWIlsIARoAADwDUABMARUAKAAYEgEOAZoGqwqUAuwCB8QDMegBQzhJRj2OASGqAQpHIlI6vgJ6gwIumQmcAfkBeKUDxQEaDUIHPwFuIboCRcoCO4sBFSMQUCa4AWCgAWQxJs0BAAE5iw4AIzq1Cr0KAAWyASmbAQBHAAHYB5kDAMEEsQQBObsMAAE6vQyaAgE5uwwAATrNAaUFAAlqIaYBG1sAQwABhggBYAEAzQNf0QoAATfnCgDXB5kGPAA4CyURpAFTqANZ0AQjpQMAyAIAyAQG0QIIARWGAQ+aAW0TR4oBAO4CAIYDALMBAJoDAKYERvoCmAGnAXomHj4DHxkmI4oBcZoBfTs5CAsSFxcJwwLuAWge8AFS7AFQtAE0pwTACqgCJ+ACd5gBfQBvbke+AQdrJhpIigGaAaoBkgFTOpEG3wqnAz0BzgXvAwAXOs0DANkBkAHVA70BEgteFVMH"],"速":[1000,"CiUMCwkLDQQNCw39BqoCOAA4CykRpAFRpANZ2AQfpQMAzAIA0AQG0QIIARWGARGWAWkPR5IBAPYCAIYDALcBAJoDAKYERIIDlgGjAXgmHkIDIxkiIY4BbZ4BfT83EBszE7sC7AFkHvgBTuwBTrgBNI8EzgqoAinUAneUAXsAb3JFtgEHayYaSoIBmAGmAZABUzr1BesKnwM9AdQF2wMAFzq5AwDZAZAB0QO9ARILXhVXB4UNO7oBxwHOBbEC0wNpIxq0AnbIA8oCgQGqAYkEAM0BrgYGEzodTwUBoQsACXIjpgEbVwBTAAHCDIsDrQcAC3IdqgEbWwA/AAH8AwFcAQDVA1uBCwABOZcLALkLmQIBOYsNAAE6jQvUAtEBcr0DpwEOC1YVOwUBuQIAB3obqgEXSwBLAAHUA4ECigMAAFwjlAE1oAE/QRsOH18AhxMAHzjNDgCrA+UF3AIXuANh5AF1OG9KUa4BF3ceMjSqAXLGAW7SAWJfJg=="],"逢":[1000,"CycMCwoKCg0ODQsEwQb8ATgAQAklD5gBP7ADQ+gEGa0DANACAOQEBNUCDAEZhgENngFvD0OSAQCCAwCSAwC/AQC2AgDSAyDaAkaOAnB7TiYcQgMjFx4fblt6ZzMxCA0SExcHtwLmAVwY3AE+zAE8nAEo9wOAC7wCJ/ACe5wBgwECdXpLygEHcywWTIIBngGuAZYBXzqlBqsLswMHAc4FrwMAFzaNAwDhAZgB4QPBARYLXhdXB50QowEAAIwBM7gBR00jCh9fALsPAB863QsAnQNJAACQATXEAUtRIQ4fWwC/EgAfOMkOACeqBAAAhAEvtAFDSSEKH1sA4w4AHzqdCwA7sAWBAnSVA68BJhd/BboCzQGuCJUCnwU9GxzoAkCABbgB9APoAY0BgAHPBzGMAVPAA3usBFXcBDGxAgkDF3oRlgFhG02KAyyuBY4BmgTYAasBmgGZBtgBCg0+DU8CjgFfjgO9AdYDnwH3ATMfEqgBRMACxAGMAtoBUWaBBvcFAhEuFz8DAfEFAAduG6YBE1MAUwAB8gaJB/oDATfvCQBNOA=="],"遁":[1000,"DAwKDRANDQQEBCUMC6kYigsKL4cBCw49Lp0BMpUBEzmvAgAEQAKwAQDAAQNSmQdbAACQATfEAUtRIw4fXwCPEAAfOJUMAN0DoAJKHasBIuoBE+4EJ54FGbcCAw8e2AEW1ANA0ANIjANIjQEgjwr7AQYJNgsnAwH5AgBjIukBeu0BigLbAesBWSsWgAGCAXCmAhisAgGMAQHkA+kHzQoACWYfogEZWwA/AAHUBgFaAQC9A1mtBwABN78HAKUFOM0BbqUDnwEOCUoVNwUBqQUAB3oZogEVSwBHAAG6BvUBnwUBOZMJAAE6lQnkAQE3kwkAATiVCeIBATmTCQABOqcK2wM0ADwJJQ+gAUWwA0vQBBuZAwDMAgDUBATNAgoBGX4LkgFpD0OWAQDyAgCOAwC3AQCSAwCeBD7+AoYBpwFqKhpCASMZIhuKAWGaAW8/MRQdOw+rAuQBZBr0AUbkAUKwASqPBO4KmAIrzAJ3kAF7AGdqR64BBWcmGkaGAZgBogGOAU869QWJC6cDPwHkBc8DABc4rQMA3QGUAdUDvQESDV4XVwU="],"遥":[1000,"DwwLCw0ICwoMCwsEBCUMC9UQkAvoAR34AVlYYSpPejGqAQRTKAQ0MmpSYjMk2QtBDg9SEUMEfk2yApEBowEzLxBITKAB5AFBcO8MR+wBGfwBUVRZKkt+L64BAlMoBkZulAE3NNERakYdswEklgIR2gUhjgYT7wIACyCAAhSwBDqoBETcA0StAR6fCekIAhU+G0sFAUWrAwABeAEiwQJRbR0BmQIRAHtNuwNkJBR4MjEIT0UBmgLVDdIEAACIATnAAU9NJQ4fWwDvDQABOukJAOsFVgoPOg1LAoYBU5oDnQHjATErElQsmAF6eIgBIT7FD58EAg82GUMDAdkCAAVqF6YBEU8ATwAB0gOpAoYCAABYI4wBN5gBPz0bCh9fAIMTAB844Q4AqwP8AQHDBbcDAAHEBcEHqQUBOcMLAAE68wYKNAA8CSkPoAFJrANR1AQdnQMA0AIA1AQE0QIIARV+D5IBZQtBmgEA8gIAkgMAuwEAlgMAogQ+ggOKAacBbiYaQgEfGSIdggFljgFvOzMQGzMRqwLeAWAa6AFK3AFIqAEuowTiCpgCK8wCd5ABewJrbkWyAQdnJBZKfpgBogGQAVM6jQb7CqcDQQHeBccDABM6nQMA3QGSAdkDvQESDV4VVwc="],"避":[1000,"EQsMChAHDQ0EBAQKCgoNJQwL0RWSDdABF+QBSUhNKkVyKZ4BAk8mBD5aggE7LOUHoQMKD0YXQwBGQeIBqQF3ST8AHDw0lAEwlgERPt8EDcgBO6gBeQRnbj+aAQBHKgxKNqYBJzyvCo4CAT7BA1E/AAGBAgBnGoUCapsC5gGLAscBcTMSeKABYOACFNwCAZgBAYQC6Q/LCgAHsgErnwEARwABmgadAwDPCuYEtQFghQORAQ4JThM3BQGHAwAFZhWSARM/AD8AAY4EBdMFsQFc7QKJAQ4HQhMvAwGNBAAHZheSARM7ADsAAZAF0QHfAwE55wQAATrhBKAGATnHBQABOskFlAMBOccFAAE6kRDjAwAAfDGkAUdFHw4fWwCXCwAfOP0HALUBzQEAAHg1pAFJRSEOH1cApwoAHzqNBwClAZ4HAAB0MaABRz0hDh9XAIcKAB84hQcAhwyzCQAHUhuGARNHADMAAboFAUwBAO0CS9kDAAE56wMAzwf1AzQAPAklD6gBR7QDTdwEHaEDANQCAOQEBuECCgEZggENjgFjEz+aAQCCAwCWAwDDAQCWAwCqBDyGA4QBrwFsJhhCARsXIh12X3ZtNzEUGTMPqwLWAVwa1AFG0AFGnAEswwPcCogCJbACbYQBcQpjaj2qAQVjJBJAcooBigGCAUs0rQX3CocDOwHeBZsDABc6+QIA0QGKAb0DtQESDV4VUwU="],"部":[1000,"CgsNCwwVDAQKBCjZBpoN9AENjAJFYFUuTYYBM7YBBF8mBEJqigFHKoEKwQMGD0YZRwQ2L74BgQHiAYcBczkjCihOTLwBOK4BDTjFA7MCAABYI4wBN5wBPz0bCh9fAMcQAB84nQwAtQG2BQAAWCOMATeUAT09GQIPOg8rAL8PAB84pQsAlwnJBdkDWdUEANEBdpUDmwEOC0YRPwUBswQABcYBK6cBAE8AAfYEjwUAAecEAAu2ASmjAQBLAAHYBUW+BeABL/gBcVBvKld+M6YBBlcqBDwmgAFSeDMwgQqhCQE3uwgAATi9DYIM+QNzNwAB3QwAB1IfogEddwBPAAGkDeEIAAE55wYAATrRBAD1AXTJA9EBJhmPAQE2L54Bf7IBhQG6AX1TMYgCRcACrwGYAbkBAVUEmQGuAqkB+wIDADIabh8WGhJuGlMKARhMANABADEAOAApDDQOODgBMgBwvgHmAdsBaig6WJ4BVK4BSKIBFT4="],"都":[1000,"DAQEBAkKCgcNKQ8ECvUF6gXFBwABNcMHAAGTAsEHAAE5vwcAA5UCxQcAATnDBwDnAdQFAVjNA1cfAAHPBgALugEznwEATwC/AoAMyQgAwQGQAQAAgAE3qAFNQSEOH1sA4wsAiwGnAqUNANEBjgEAAIQBN7QBS0UjDh9bAOMQAJEF0gXNBBkCEz4dSwMB6wS7AwCBBusBJwDRAXKxA6MBDglSFzcFAeMFAAV6G6YBF0sASwDFDYINKwDtAXTNA9EBKheHAQE2L5IBf6IBhwGuAXtPMfQBR6wCrwGIAbkBAVMElQGiAq0B5wIDACIKShZAEw4WEmoaQwYBHEAAsAEAMQA0ACUMMAwwOAEyAGyeAeoBvwFoJDpIngFIrgE8oAHjCqYBgQR9Dg1KD0sGjgGLAZYDpwKKBJsCkgX5AYsDXScWzAJwvASgAtADvgLgAsQCvQYu5QYAATnjBgDfAToBdvUDdTMAAd0MAAdWIaIBG3cASwA="],"酉":[1000,"BiENBAQWDIUU9gsAEQAhAQ8B/wQAExwPMQB9ACQASAAVABQANAINAhQCOAQVBCUAEQVQDzwpARsAKWYz7gEXzwEA1wEAkgEAlgEiLk4BQAH8BeMCkQMAVy6zAaIBrwHSApsBmwI9HxbAAVi8AdIBMOIBAXQBkAO5AwChC5MJATf3EgABOPESqQIBOe8SAAE61wLGCfEDXaUQAOkBhgGtA6kBEg1KFUcHAbMJAAViHaoBGXcATwABiArnEAAB3QkACcIBM6sBAE8AAdYKzRaGBAAAZCWgAT2wAUNJHQIPPg8rAPcbACM49RYA"],"里":[1000,"BwsMDQ0EBASFASWBFwChArYBAABoJ6QBP7ABRUkfDh9jAI8cAL0C4AOZEgCRAqoBAABoI5gBPawBQUkfBg86DysAixcA6RK8CScA4QF80QOxAQ4LUhc/BQGRBgAJhgEbtgEXUwBPAJ8SsAcBZgEAhQRluQ8AATnXDwAB3wYACXYnugEdZwBHANUB5AT5EQABN/cRAAHTAvkRAAE39xEAtQe+BvEDAAG7DO8DAA=="],"重":[1000,"CQwLCw4EBAQNDckB/Am1FgCFAp4BAABgI5QBNaQBP0UdAg0+DysAgxsA1QHRB6ETAPkBmAEAAGAhkAE1nAE9RRsOH18A1xcA3wLlAY0XAJ0CtgEAAGQnpAE/sAFFSR8KH2cAjxwAoRaMDpkDzQFGH7cBKIYCEY4FIcoFFd4FC9sCBAcizAIQ0AU2vAVE4ARKlwirAeEDAAGTDN8DALcGuATZEAABOdcQAAHIAt0QAAE52xAAqQ++AiMA2QF4zQOtARILThc/BQH7AwAHggEdtgEZTwBPAMcRnAUBYgEA+QNhyQ4AATfjDgABvQQACXojtgEbYwBDAA=="],"野":[1000,"DQsNDQ0EBAwEBBYPDgTFAaIErQoA4QGaAQAAVCN8NYwBPTUbCh9fAI8OAH/RAoABCLADIKwELPAENsECHAkZigJBvgaxAd8EcQ4TNhknA2v2DAFWAQChA1WNCQABOaMJAAHjBQAJXh2WARlTADsAtQrgBicA1QF0uQOpAQ4LUhU/BQH3BAAJdiGqAR9PAEsA0wjWA9EKAAE3zwoABY8CzQoAATfLCgClDowEsAIHgANLvAFnJGVWTa4BFW8cKkK2AYAB4gFybyaPAdABuQoAATeTCgDXAZ8EyQwAATmjDADhBCbNAwABmQYAT1J/hgJNiwILAjwqWC8aLhymASinAQ4BGgAAjAEFxAEDrAEDJQA0ACgSARKBBqgGLwDxAXihA8cBFgtCBz8DPi/GAXPSAW1jJScMIDpElAE0kAFrjgUvAIUCfrEDzwEmE3sBaiu2Al/SAlOTAR0fDlAusAF+nAF88xEwpQMAAc0KowMz"],"量":[1000,"DAQEDQ0EBA0NCwsLBLkI3grRDgABOc8OAAGTAdEOAAE5zw4A5QzQAycA2QF2yQOrAQ4LUhk7BQH3AgAFggEXtgEVSwBPAPcOjgQBYAEA7QNf+QwAATmTDQABrwMACXYhsgEZXwBDALEBsQP9DwABN/sPAAGdAf0PAAE5+w8A8Q3kAysA3QF62QOxAQ4LWhs/BQH/AgIFhgEZtgEVRwBPAM8PnAQBYgEA9QNhyQ0AATnnDQABywMACXYhtgEbYwA/AKsEiAaBFwDtAZgBAABYIYgBNZABPUEZDh9bAJMbAD/nB6kXAP0BpAEAAFwjlAE3nAFDQRsKH2MA3xsAkQKcAv0SAPEBnAEAAFghjAE1mAE/ORsOH1sAjxcA5Qm6BckDAAH1BscDAA=="],"金":[1000,"BwoLCwQMDB31B9wH8QkA7QGWAQAAlAE5zAFPVSMOH18A/w0AiwWnAt0TAIECpAEAAGAjlAE5pAFDPRsOH1sAoxgA5wHzBKEWAJkCtAEAAGQnoAE9sAFFSSEOH2MAnxsA0Qu6COkDAAGXCOcDAPcGwASIAjWcAoEBYH8yZ5IBO74BCGMyBEY2kAFSiAE3Ov0OFvUEcQ4RThU/BKIBYfYCtwGvAUEvEDA6ZKIBaLIB8wPYCJIBccYD5QGiBNMB1gSrAacCOxcY/AFShATkAcADgALAAv4BQW7hBV8GE1oTYwWMAVuIA5EB1ANx6ANX5QEfAx9mDaIBSWpfDy+mAlCeBNABogOIAg=="],"钱":[1000,"Cw0MCwweCgoOCwsOyR3uBBIRSgtLBq4CxQGqBZcClga9AcsDPxMehANcoAXyAbwExgLpAdoBnQHiAQAAaB2kAS+wATVNGQIPNhEnA48QgQErNrULXjGMBAAAaB2cAS+0ATdNFw4jWwPrDmkrOJkKSu8CxAOIAgW4AkGIAVcCV2o/rgELayASMm5okgFcQyKZATYCEzodTwUC3QE4rQO4AYMD7AK7AqUCazATPAAhHDQolAGQATlCLQVfzwJ0VyhfLxdCIbIBCcYBHroBNksg3gKQAa4D/ALmAcoDUoIEAZQCswWJAQAAiAE7uAFRSSMKH1sAmwkAATilBQDvBKEKbBaMA17sA3yBAkIZE1ozrgKdAYoDvQHrAWe1AZAJcR8BiwefA1XNAVYsQxZpUkUvD8sC7AGIASZMLAEgAdIG1QXnAQAAUCOAATeMAT81Gw4fWwCTDAAfOrEIAHWqBAAAWCF8OYwBPT0bDh9fALMJAB86yQUAE5wEVnGiAoUC3gL7AbMBYScMSFCIAdoBeOgBXNgBFVCZBT0GE0IZ"],"锋":[1000,"Dg0ODAQKCwoLCgoOCgoOkRXwDAYPOg9LAV5nkgLNAd4CrwHLAT8rEHxIxAHOAYwB6AElbB2hAnhfjAOPAewDYawEPZkCDwMXeg2aAWUjSeYCNOYEnAHKA+wBiwGqAbEHTvkBdJUDsQEeF38DggLlAcYHvQKzBUkbHqgEaIwG4AKpAeIBpQEAATfDCABFOPUIiwUAAIQBNcABSUkjDh9bAOcOAB86kQsA5QLPAgAAVB+IATeQATs9Gw4fXwCbEQAfOqENABX+AgAAiAEztAFJRSEOH1cAsw0AHzjtCQAzigMCETYZSwUBiwcAB2obogEVUwBLAAGUCIMJsgUAAIABN7QBS0UjDh9bAOcHAB86rQQA4wOrClwYxAJekAN8zQFCGRNCL94BmwGqAr0BrwFlUZQJbSEBnwfrAj+1AWBEOxBpNk8rFbsDyAGEATRILgEcAegGrQXBAQAAgAE3sAFPRSEOH1sAjwsAHzrZBwB56AMAAIQBN7ABT0UjDh9XAOMIAB86qQUAe/4DQmfuAecBsgLZAasBTysMREp0xAFg0gFAxgENSvEEUQYTPhc="],"错":[1000,"Dg0NBAQHBwoKCgoOCgoOnRFlAAtqI6oBGV8AQwABhgcBXgEA0QNdtQgAATnHCADVBjrVAXKxA6UBDgtOFTsFAd0FAAd6G64BF0cASwAB9gbxAcMFATmrCgABOq0K7gIBN58KAAE4yQr8CQYRNhlDBQGdBa8DAAHqBYMCFwIRNhlHBQGdBacDAAHqBcELswEAAIABO6QBU0EhDh9bAJMQAB869QwAoQLrAQAAgAE7qAFRQSUOH1cA2xEAHzqxDgCXELwEAAB8L6wBQ0khCh9bAJ8IAEU6iQQA+wOlClgWuAJaiANyyQE+GRM+Ld4BlQGiArUBrwFhdY4JaR0BmQfbAkWtAV5EOwxpNksjFasDxgF4MkQsARwB6AaxBfMBAAB8N6wBTUEhDh9bAPcKAB861QcAaZgEAAB8N7ABT0UhDh9bAMMIAB84lQUAD/wDVmuaAvEB5gLjAccBVScQVEqoAc4BjAHcAWzQARVO4QRbBhNGFw=="],"长":[1000,"Bg4PCwsJDrUP4gZwnwGIA/kBgAS5AcwEgwG5AisHF5YBCdIBZzdT/gJc3gSGAq4D8gJ3/gGtC8wEEg1GBz8KrgE/xgODAY4EgQG2BG+fAikfGPABQuADqgHEA7gB+AKwAYEBTJ0EzwQAAGQnlAE7pAFHSR0OH18A2xsAIzqFFwCbDJAGAg8+F0cDAZ0BBgBSAMoBAMcBAAF4AXhT0wyEAQ7IAzi8BE61AioJE6IBQd4E1QGXA3mhAaINfSMB8QqvA2HtAWg8TRZ9WlEzE48DjgKIASxIMAEkAbQK"],"问":[1000,"Bw0NBAwLBBvNEZoIzQFuqQOfARILThU3BQHnBAAFdhuiARVHAEsAAfoF9wTtBQAJah+mARtbAD8AAbQGAVoBAMEDWcEGAAE3zwYAzQbzAwE5owgAATrDBbgJqAIT6AJXoAFtCGtuR7oBDW8iFkKOAYYBsgF6Xyy1ApcCBhc+H1sHAacLAAtuI6YBG1sAUwAB0gyBFzIBN+MMACM4kQsA1QF4vQOrAQ4LVhk7AwGVCgBLSnGCAkWTAgsGOCpSMxgyHKYBJqMBDgEaAACQAQPIAQWwAQUlADQAKBgBFgHaCg=="],"闰":[1000,"CAwLBBsECwoL3QWsDYgCC7wCR4gBXQBZZj+qAQtnHhY2dm6WAWZHIskBkwICF0IfXwUBswsAC2YhngEZWwBLAAHYDOEXVgE3gw0AIziBDADJAXa5A6kBEgtSFTsFAckKAEtKa/4BQ4cCCwY0KlAvGDIaqgEmmwEMARwAAIwBBcQBA7ABAyUANAAoFgEWAYwL6wf9AgH7BscDAAH8Br0HpwUAAFwpjAE/nAFHOR8KH18AsxAAHzqJDACdAe4EAACEATu0AVFJJQ4fXwDLDQAfOokKANEBxgQAAFghgAE1kAE/ORsOH1sAww4AHzrRCgA="],"间":[1000,"CQQEBA0JDAsEG8EThAMBN/MHAAE4hQj8BQE39wcAATj9B/ECATnvBwABOpEG8gLJAWiFA5cBCgc2ES8DAaEGAAdyJ6IBH1MASwABwAfXCFa9A1UPAAGpBwAJugE1owEASwAB6gffA6wErAIV5AJdpAFtCGlqR7oBDW8iIkKSAYYBrgF8Wy69ApMCBhdCH18HAa0LAAtqI6oBG1sAUwAB2Az9FkgBN+MMACM4rQsA1QF8xQOvARILThc/BQGpCgBNUnGCAkWTAgsGOCpSMxgyHqIBJqcBDgEaAACQAQPIAQWwAQUlADgAJBYBFgHwCg=="],"防":[1000,"CAwMHwQMBAopkRGcDZgCG7QCZWxtKmGSATvKAQZnLgg8OnpmbkcqsQOLAw7pAXqtA6YC9wKyBLMCywNxGxTAAowBhAPIAsQB7gJEjgMD0gGVCNMC+QF6pQO1ARILThFDBRaZAlL7Ao4B3QFvL2IrhgIprwEAADQeUisYLhrGAS5/DAEaVAPMAQW0AQUtADQAQAohCkAeXNIBROQCEfYBsQEAATfTBwAZOMkIkAQAAFgljAE7mAFDPR8CDzoPKwCbEgAfOvUNAMMOgAIBOeMGAAE6ywFc7QNbNwAB/wwABVIjngEbbwBPAAHGDZ0GAO0BcrkDzQEWC1ILRwEyLYoBd54Bf54BeU8t5AFDmAKnAYABrwEBUwCRAYoCowHXAgMALhpsFxQWEl4aRwYBGjwAqAEAJQA0ACUMLAwsNgEwAGqOAd4BrwFiIDhEmgFIpAE4nAEROg=="],"阳":[1000,"BigKBAQEFukIlAwvAPkBeNED1wEqG4sBAEY72gGjAeoBoQFvPeQBP5QCpQGEAbEBAU8EXXaNAY4CTecBAwA2GnIbFhIQYhxDCAEYNACcAQAhADgAJQwsDCw0AS4AZIIB2AGjAWIkNkyUAUikATyYAa8GOgFe8QNdMwAB/QwAB1IjogEbbwBTANEBxg3pBgABOecGALkLpQXRCwABOc8LAAmhBbULAAE3swsA4wHaCwFg+QNflQcA8QGMAbUDrwEWD1IVQwcB7wsAB2IjrgEbdwBPAAHSDN8HAAGtDAALxgE3qwEATwA="],"阴":[1000,"CCkKBAQEBBsRiQmUDC8A+QF4zQPXASoZhwEBNi2SAXWiAX2uAXVTLfQBQbACqQGIAbEBAVEAkQGiAqcB5wIFACIKTBpCExAWEGIaQwgBGjwArAEAKQA8ACEKLA4sNAEuAGiSAdoBtwFiIDhIlgFIpgE4mgHLBjoBXvEDXTMAAf0MAAdWI54BG28AUwDRAcYN6QYAATnnBgDhDDSJCgABN4cKAAGLA4kKAAE5hwoAB5cDlQoAATeTCgC5CM4HJwDNAXrFA60BEg1WFTsFAdEKAE1Ob/oBRY8CCwY4KlIvGDIcogEmmwEMARwAAIgBA8ABBawBAyUANAAoFgEW+wmWCwEUAUqBBF1HAAG7BQCVAUahAvIBiwLqA+MBowNXIxKMAmTEAt4BsAH6ATiYAgGYAQ=="],"阻":[1000,"ByoKBAQECg7NCJQMKwDxAXTJA9EBFgtWDUcBQjvOAaEB2gGfAWs71AE/iAKjAYABrQEBTwBdbokBggJN4wEBACIKSBJADw4WEloaPwYBGjQAiAEAIQA4ACEKKAwoNAEsAGR21gGTAWAgNkiUAUCiATyWAZMGOAFe8QNdMwAB/QwAB1YjngEbbwBTANEBxg3pBgABOecGAOEM2wPdCAABN9sIAA/VA/kIAAE39wgA9wbpA8kRAK0BkgEAAHA5lAFPMSEOH1MAoxQAhQTcDAFe1QNd5QUAxQGAAd0DpwEmHY8BCwHxC78DAAGODLMGAAGNDKsDAA=="],"附":[1000,"CBkMCgwoCgQNwReGDdkEGwIVQh1LBQHFCwBRRnXyAUX7AQ0COiZYJxwmHooBKIMBDAEcAABsA5wBA4wBAx0AMAAgEAESzwqYB5EBXo0DSQoNNhM3AwHtCAAHYiWSARtXAE8A+QPWCp0KALEBlAEAAHA5lAFPNSMOHVMA/wwAObUB+AE5mAJ/ZH0eY3Y9rgEEVywGRk6SAWqOATc6ownsBC8A7QFyuQPLARYNUgtHAT45vgGnAc4BowFjPcQBQ/gBpQF4rQEBTwCNAfYBpQHDAgMALhZuExYWEFYaNwgBGDAAfAAdADgAHQooDCQ2AS4AZmrcAYMBYhw2QJYBQKQBLJgBxwU4AVzlA1s3AAGHDQAFViGWAR1rAE8A3QHODeEFAAE33wUA/QrAAekEZwoPOhVLAGpzxgKLAq4D+QGLAl8nFLQBeJgCrgLIAbQC"],"际":[1000,"CBYNDQsLBAonmRZiAE1OdYICSYcCCwI4JlAnGioYlgEokwEMARoAAHwDqAEDnAEDHQAwACQSARIBjAfZAwDvA7kCDg86FUsCTmXiAeUBtgLdAccBVycSdHKgAZICaJYCFWz1CSOwAlvcAscBlAG7AQ6VAYIBWcoBAW82AFA+rgFurAGGAaABR0jFA7YDAABgJ6ABP6gBRUUfDh9jAM8SAB846Q0AVYIFAABcJZABOZwBQUEbDh9fAOsNAB84uQkAxww6ATnjBgABOs8BWt0DWTMAAYENAAVSIZYBG28ASwABxg2BBgDtAXCtA8sBKheHAQA+Ob4BmQHOAZsBYzfMAT+AApsBeKUBAU0EiwH+AZsBvwIDAC4WZhcWFhBSHD8GARg0AIQBACEAOAAhDCQMJDIBKgBkdswBjwFeIDREjAE8nAE0kAENNg=="],"陈":[1000,"ChYMCwoKCxgECibxFmgATU518gFL+wEJAjYeUicaJhqOASaLAQwBGgAAdAOcAQOQAQMdADAAIBIBEAGiBcUDAIEBuwG0Aj3cApUBlAGXAQZ/fkvGAQVrMBJYdrYBqgGsAVdI6wQvDhNKFUMErgGvAd4DhwKTAlUrFKQBcrAC2AJZugHlCeoDBhM6G08FAZ8CAADGAQB7AGsAAfYC3QbRAQAAkAE3wAFPTSEOH18A5w0AHzj5CQC5AtIFAABgIZQBN6QBPUEbDh9fAIMSAB84uQ0A5wKCAg4TVhlbBjUoJjl2qwGSAccBngHLAZIBtQEzPxkAhwFLrwOGASwQhAEqPQiTAUlAQJwBuAGkAdIBlAHSAXi2ASE+6waVAQE50wYAATrLAVrdA1kzAAGBDQAFUiGaARtrAEsAAcYN6QUA6QFwsQPLASYXhwEAQjm+AZ8BzgGbAV85zAE//AGdAXinAQFNAI0B9gGbAcMCAwAsFmoXFC4iexABGDQAhAEAIQA4ACEKJAwkNAEsAGR20AGLAV4cNECQAUCeATCQARE4"],"降":[1000,"Cw0MDAQLChQLBAop8RCSC7ABd6wEqQGgBVnZAgUBF3IlZmkHP84CJtYEogHiA/IBowGYAfEExAEKD0oXQwDaAa8BqgT/AacCTysUgAFIgALIAeAB7AFRfKEG3QH9AXadA7MBHhd/A5IC5wH6B6sCywU9FxzABGC0BtICtQHeAckBAAE3twcAITjVCfsHAABQIXw1hAE9ORkKH1sAow8AATipCwB5/gMAAIABM6wBSUUhDh9XAO8PAB86wQwAvwa/AQ4RUhdXCC0mChkqWy5dFx0dAIcBUYsDdigUfCY1BntDGCI4bjByDSDJCqICAhM2GUcDAZ8HAAduHaIBF1cAUwABqgjfCZwFATnXBgABOrsBWuUDWTcAAYENAAVSIZoBG2sATwABxg3hBQDtAXK9A80BJhmLAQAuLYYBd5oBf54BdUsvyAFDhAKlAXyvAQFRAJEB+gGlAcsCAQAgCkYSPBMOEhJWGj8GARo0AIgBACEAOAAhCiQMLDgBLgBodtwBkwFkHDZImAE8pgE0mgEROg=="],"除":[1000,"CQoLFgwKBCcMGaEOmgjtBwDdAYoBAACMATO8AUtRIw4dXwDPCwDfAoEClQ0A6QGcAQAAVCOEATeMAT09GQ4fXwCLEQDZBvICvQMAAbsHAElGc+YBRfMBCQI0Fk4nFh4aggEifwwBHAAAYAOMAQN8Ax0AMAAcEgES9QTEA7ACOewCjQGcAY0BBHdySboBB28sGlCSAa4BugGmAVdE/xT2BwFg8QNfMwAB/QwAB1IhogEdbwBTAMEBxg3dBgABN9sGAO0EOC8A8QF0vQPNARYNUgtHAUI7zgGnAeIBpwFjO8QBQfwBpwF4rwEBUQCPAfoBpQHDAgMAMBpuExQWEFYcPwYBGjAAhAEAGQA8ACEKUBgBWgBmatwBiwFkIDhIlgFMpAE4mAHZBZ8HmQRvFhtrBlJNqgKpAfIClQHPATMfGJABSuwBxAGsAcwBsQe2CIIBgwHCA/MBpgTJAZ8CQxsUrAFIzAK6AZgC0gHIAc4BJViJBUkGEUYRUwN4XYgDiQHIA1vRAR8DG4oBFaoBeRNHqgJe3gOmAg=="],"随":[1000,"DSMNGSYECQsMBAQECQu9DvoBOAA8CyUPrAFb/ANFjQMB1AEAnAME2QEGARdiC2plB0VaAPYBAIICAHMAkgIA9gJAkgKEAXdkOjBDMSIbggFhigFrNy0MGTMRpwLgAWAY6AFC2AFApAEqvQrgCgYRRhlHAVKLAZIC/wGCA9cB9wFHLxKcAVr0AfoBpAGkAiWUAaEFowS1AWaZA5kBEgtSFT8FAa8FAEE6XbYBN8MBBwIsEkAXGBYUWh5TCgEcAABkA3gBHQA8AAEeAfgFkxKYA90BaqEDvwEmF4sBATo7sgGnAcIBqQFfPZgCZ/gBhwIBdwCRAeIBmwGzAgMAKhZiExQWEE4WOwYBHDAAfAAdADgAHQokDCg6ATAAamrcAYMBZhw2QJYBQKQBMJoBDTipAQABOYMFAAE69wFq2QNpNwABgQ0ACbIBOZ8BAEsAAcYN4Q3JCosDFwGWBcMCABc6oQIA0QGKAcUDtQEWC1oVVwf7A54G4AE99AGDAVh7ImNyOZ4BBlMoAEY+lAFakAEzOokPyQcBOY8GAAE6kQaEAgE3jwYAATiVBoICATmPBgABOpUBqwcADaoBN48BAEcAAcoHhQFktQI7MwDpBbwDAABUJYgBN4wBPzkbCh9fAOcNAB846QkA"],"难":[1000,"CwsNEQQECQsKCgoMzROkDfwBH5QCXWBlJleCATO2AQJbKApUfqoBRz6vEbMEnAOLAYgEkQKMAvcBRMUBUnm+ARV7MipwvgH6AYIC+AGeAugBhwFijQaYAt0Bdo0DrwESD0ILQwUitQGWAf8CmgLtAs4DxwLfAoMBKxTsAY4ByALaAtQBggN0jgMZwAGhAQABOf8HACM6xRZpAe8JrwMAAfAJ2wP1CgALwgE3pwEATwABwgrRAcIBoQI1MwD5CscIAABYI4ABNZABPz0bDh9bALMOAAE6mQoAgQHWBAAAgAE5rAFPSSMOH1sAnw0AATjJCQDRAawEAACAATmsAVFJIw4fWwCfDQABOMkJAJkCogQAAIQBN7wBT0UjCh9bAO8NAAE6+QkA8wW0AgoRShdDAq4B7QHuA4UDqwKHATMQdGzcAaACvAHAAjmgAQ=="],"雀":[1000,"CwsLCgQKCgsKDA0PsQ/UB+ABA+wBMVBBJkGCASmmAQJXIAY0VmYzIL0DuAUCE0IbSwUB4wMABW4TpgEPVwBXAAHgBJ8H0QaFBF83AAHdBgAFWiGiARt3AFMAAaIHyQwJAYkGwwMAAYoGkQnjAgAAjAE1xAFJSSEKH18A7xIAATjlDgDVAYQDAACMATPAAUtRIQ4fXwDfEgABONkOAMkD4wIAAFwhiAEzmAE9QRsOH1sA8xQAATqxEABJhgcAAJQBNcgBTVEjDh9bAKsTAAE6iQ8A9wGcBtQCFbADYdgBdyxxVlW2ARdzIDZM3gGYAYYCjAGDATKXCXsSDT4NQwSGAUH2AocBvgN58wEnHxi4AUTMArIBjAK8AVFQrRC/AhINRgdDDNYBYdYEuQHeBZsBugZzwwMdExyUAzr4BaQBmAXGAZwE2gG1AXA="],"雨":[1000,"CAwMDAcbDQwMuQfkB/wBD6gCS3hbDlVuNaoBBVskCjJeaIIBXkciGZ8DhAITqAJVeF0SV245rgEDWyQKNmJufmRHJoMGxgexFwCRAqIBAABgI5wBOagBP0kdBg86DysAmxwArQwq1QMAAb8MAgnCATe3AQBTAPkKwAonANkBetEDsQESCVIXPwUB6QcATU5rhgJBjwILBjYmTDMYLhiaASibAQwBGgAAgAEDvAEFpAEDJQA4ACAUARbbFbYIAWQBAPEDY/kSAAE5mxMAAcMJAA1uJa4BHWMARwCpD5QJhAINrAJJfFkCU2Y5pgEFWyASMnJmigFeRyQxnQOAAhekAlFwXxJTcjWqAQFfJAo0Wmx6Yj8i"],"雪":[1000,"DQQEBAQEBwsODgQEBA3hGpIKATmjFgABOp0UxwMBOZcGAAE6sQXgAQE3rwUAATizBt0BATnLBgABOrkG4AEBN78FAAE47QrZAgAHxgErswEAUwAB8gbRAwDBBqABAABgIZQBOZwBPUUdDh9bAIMWAB84vREA0QP9Ae0BeKEDxQESDUYHOwFaNZ4ChQF/LSMMFDAgdiB0BSrvFHxwewy/AX5/ZxtmG9YBGic2HjZsTlkWbBygAZIBE1r5Eo0LATf3EgAjOK0TrgIBOdsRACM6kRKoAgE3wxIAIzj9EADdAXrNA7EBEgtSFT8FAdsEAAd+H7YBGVMASwAB/gU="],"雷":[1000,"DgQNDQQEBAQEBAQHCw4OuRHyBAGHBccDAAGIBf8E1wUAC3YhrgEbXwBDAAGoBgFiAQDpA2G1DwABN88PAJ0NONkBdsUDqQEOC1YXOwcBgwUABYIBG64BFUsATwABnAbFAasCATeTEQABOJkRvwIBOZcRAAE6wRSWCgE53xYAATr9E6UDATeLBgABONUFygEBN88FAAE4jwbLAQE5iwYAATqRBsoBATnbBQABOtkK2wICB8YBKa8BAFMAAdYG0QMA4QaWAQAAWCOMATOcATs9GwofXwCnFgAfOoESAKED6QHtAXadA8MBEgtCCT8BWjGiAnd/JSMMGCwgbCBsCSbfFGpodQC3AX57YxdiGdYBHCM0GjZoSl0UbBygAYgBE1I="],"需":[1000,"DwcLDQ4ECQcHGQ0KBAQEBKUR0gYAB8YBKbMBAE8AAfQFzQMAlQeYAQAAXCGIATWcAT1BGw4fXwDDFgAfOqESAKED4QHlAXSVA78BJhVvAVYzkgKBAXsrJwwULiRyIHIFKP8VZmhvHLUBZnlXHVob4gEYJzQeNGROWRhcHowBiAEXTNEXYwE5ixcAATrFDcsEQiOyAVu+AVdTH7cBABw2QJQBDS7JB/kFAAe2ASOfAQBLAAHMBKUDAKsGuQQCBbIBJ58BAEsAAegEpQMAlQkAxQFwuQOjAQ4LThU3BQHjAgBLQmvWAT/fAQkCNBJSFxgeGF4mWwgBHAAAcAGAAQUdAEAAASIBqAPfD/cEAAtuHaYBG1sAOwABvgUBXgEA0QNdrREAATnLEQDJEqIDAACUATXIAU1VIQ4fWwCPGwAjOIUXACPaAQE39wUAATi5BbIBATm3BQABOocGrwEBOZMGAAE6jQawAQE5xwUAATo="],"震":[1000,"EQoODQwQCgoLBAQEBAQHCg0O2Qg8bAbsAhrQAybxARQFGVobogJT7gJl0wEzuQLwBHUhAf0C3wNNxQFKGEUyY2I5MwvjAfIBmAEiVCgBGgG+AoUGAJQBjQGkBKsBzAVXkQMPAxWCAROiAWkjUfoCMtIElgGqA/QBe74B5Qu/ARINQgtDCpIBIaIDQ8MBFysYXCbAAWSwAWQ1JNcTvgMBSpEEXUcAAYcCAFMuywGmAdEB1gK/AZ8CSyMUxAFwtAH+ATSEAgF4AYgCgRbdAQAAmAE3zAFNUSMKH2MA6xYAHzjZEgC3AcgCAACQATXIAUtNIw4fWwDPEAAfOtUMAJUE1gIAAFwjkAE5mAE/QR0OH1sAjxYAATrBEQCJBIoEATn3FgABOtkTyQIBN/cFAAE4pQWYAQE3nwUAATjjBZMBATmvBgABOqkGlgEBN68FAAE4kQqBAgAFwgElswEATwABnAXJAwCRB4wBAACQATPMAU1VIQ4fWwCDFgAfOPURAPUCvQHdAWyFA7UBFgtCBzsDUieCAl9zHSsOHDQ4lAEJMvsUSlhhApsBemdbEVoTwgEiGzQSMmxEWRJcEogBYAs6"],"霜":[1000,"EgQEBAQEBwoMDgkLCgwNBAQEDekbtgoBOfsWAAE66RPnAgE5nwYAATrZBaQBATnXBQABOocGqwEBN7cGAAE4rQasAQE56wUAATr1CokCAgfCASmzAQBPAAHaBc0DAP0GjgEAAJABNdABTVUjDh9bAMMWAB86rRIAuQPZAd0BcIkDuwEqE2sBUin+AWNvHycOGDYsmAEJNJsVZlhpCqUBfmtjFV4TxgEcHzQaMmxEWRJkFqQBcAtG5QTvBoYBuwGaBKUC+wJrJxroAXS0ArwCTaQB4QMA3QHiAQIROhlHBQHxBgAHah2aARNTAE8AAfgH5QVxAACIATW4AUlNIw4fWwCHDQAfOrEJAH+fAfQBDZwCR3hTBlNmN54BB1ciCjJiZIYBWEse1Q6+AtkBeMEDqwESC04XPwUB4wUABX4brgEVSwBPAAH6BokCzQUBOYMJAAE6iQn8AQE3gwkAATiBCfABATeDCQABOM0B5QQAC24hpgEZXwA/AAGQBwFeAQDNA139BgABN48HAA=="],"露":[1000,"GAQEBAQJBwoNDgQOBAwNBgoLBA0EBA0NBNUYpAgBOasGAAE65wUCATmnBgABOoUSlAEBN+8FAAE45wUEATn7BQABOvUMqwoACbIBNZsBAEcAAcIDbTzhAkUzAJcC0AUCBb4BJ68BAFMAAeQEyQMA5QaQAQAAlAE3zAFNUSEKH18AgxYAHzj1EQDNA7cB2QFuhQO1ARINRgc7AVIligJbbxsnDBg0PI4BDTCjFVZcZQahAYIBa2MRYhPOASgbOBI4eEphEFwSmAFcBzq5F1UBObMXAAE6iROvBOEBZukCnQESDUoJQwOGAr0BjgeVAscERSMcuAJArAS4AawD4AF9eqECAwE30wcATTg7RZABX+ADe9wERbkCDQEVag+GAVsbQ84DQKIF4AGzAcYBjQSuAQYNOg1LAGZJogKZAdoCf78BKycShAE67AGaAbwBrgE5UtcLswQGH1MHAc0CuwIVAZ4D9Qg+AABwK5wBQT0dCh9bAOcEAAE41QEA6wmvApwBBKgEFrwFIvUCEgkd8gEp0gVz/wNHIiVHB8EHgAYBkwTvAhkBrgSVEL8CuQFg/QKLAQoJOg8nAwGrAgAHdheaARVHAEcAAawD1QEAATeXBwABOPUGmQIBOZcHAAE6qwugBAAFXhuSARVLADMAAfoCAU4BAIkDTZ0FAAE5rwUA/QM6rQFc9QKLAQ4FQhMvAwHnAQAFbhWOARE7AD8AAeQCsQGHAgE3kwcAATg="],"青":[1000,"CA0EBAcLCwobmQemBgFiAQDpA2HVDAABOe8MAAHPBgANbiOyARtjAEMAqQHkBcEOAAE3vw4AAb0BwQ4AATm/DgCZBaIL6QQXAhM6HU8FAfME1wMAxwqEBJkUAPUBmAEAAFwhiAE3mAE9QRkOH18AsxgAkwKpA8EXAPUBnAEAAFghkAE3nAE9PR0KHWMA4xsA/QKuAvURAO0BkgEAAJQBN8gBTVEjDh9bAP8VAJEQlwMnANUBds0DrQEOC04XPwMB/QQARVJnhgI/kwILBjQmSDcYLhieASSjAQwBGgAAiAEDwAEFtAEDJQAwACQUARQ="],"靛":[1000,"EQwLBBkNBAcKCgoNFQoECgQOoRHaC1BzDJ0BWluKASWKAQpaMARMSTJcGoQBchVQoQPKAfQBF4QCTVBZLk+KAS+2AQRbLAhGXo4BPzDzB+sIATmbCAABOrEG0gHBAW61A6EBEgtWFTsHAesEAENCYdYBOd8BCQIsGkYjFh4WbiBzCAEcAACQAQOkAQMpAEQAASIBuAXnBOsGAAleHZYBGVcAOwABrgcBVgEAoQNVkQYAATejBgCtBvMCATebCAABOPkGuAoCEzobRwUBkQW3AwAB4AXRBsMEAACAATOwAUlJIQ4fWwDLDQAfOo0KAD3uAgAAdC2kAUFBIQ4fVwCnCwAfOqEIAJUC7AIAAIABM7ABR0kjDh9XANsMAB86oQkA3QmFBgoTRhlHARqPAYIBqQKeAo0ChwJlIxSQAXqQAbgCKMYCD44BmQLhAmB/pAKHAaADM5kCADwAyAEAzAEASQABFVIJTmcFQy4AlgEAlgEAMwCqAgC2A1aaAt4BS8wBsQnOAgAAfDWwAUtFIw4fWwCTBgABOMECALcBnAMB8weXA2QBkAeNBpoBAACMATO8AUlNIw4fXwCLDQAfOK0JAJUD9gIBOdsLAAE64QkAyQFm5QKrARILRgc7AUYh1gFlSx0zCgggGFwQXgke"],"非":[1000,"CAQLDAsLBAQLzQueAwE36wkAIzjBDdwJAhM6H08FAZcNAAt2K7oBIV8AWwAByg71D+kEAABYJYwBOZgBQT0dAg8+DysAywgAATqRBADVAqMCAABkKZgBP6QBR0EhCh9jANcJAAE63QQA0QGsCAAAXCeUATuYAUNBHQ4fXwD/CAABOKkEALcMpQMBN8sIACM4sQmmAwE3xwkAIziBFMYCBhM6H08FAY0NAAt6K7YBH2MAWwABwA4="],"靠":[1000,"Dw0NCwoKCgQECwQECgoKC7kV0gjRAXDBA6MBDglSFTcFAc8BAAWCAReuARNHAE8AAdwCpwzBAgAJdh22ARlbADsAAYQDAV4BAOUDXYUOAAE3nw4AjQK4BAYNOg1LAooBT4oDmwHTAS0nEGhCvAHMATFY0QsHBhM+H0sDAesCAADSAQCDAQBvAAHAA7EMlwIAAJQBM9ABS1EjCh9jAOMaAB862RYAR+oCAACQATXMAU9VIw4fWwCrEwA9OsEOAO0B5wQBOasQAAE6sQTJBQE53wkAIzqpDa4EAhM+HU8FAZkGAAlyG6YBFVsAUwABqge5AekCATePCAAjOLUI2gEBOZMJACM6qRdbAACAATG0AUVJIQofXwCPCQABOrEFAIUDWwAAkAE1wAFJTSMOH1sA2woAATjNBgBhzgQAAJABNcQBS00hCh9fAOcJAAE61QUA3wJ2AhM6HVMFAZkGAAluG6oBFVsATwABqgc="],"面":[1000,"CAwVBAQECgQEiQHkC4kXAJ0CrAEAAGQloAE7rAFFTR0GDzoPKwCLHAD5AacCAWKBBGHZEADtAYoBuQOtARYLShdDBQGJCQAJ3gE1swEAUwAB4AmXEQABswkACcoBMbMBAFMAyQjAB4UHAAE5gwcAAbkChQcAATeDBwDPBrkCkRQAATmPFADRB+oL0QUAYkH+AY8BggKHAWstRwAQMhiKARySAcsCqwK5AwAB4wi3AwCVB+QIuQMAAeMItwMA"],"革":[1000,"CQsMBwsLBA0NBH2OAqEXAJkCqgEAAGQlnAE7rAFBSR8OH18AmxwARdoJjRYAhQKkAQAAZCOUATeoAUNFGwIPPg8rAN8aANELuwHlAwABqQoACc4BNbsBAFcA4wTSDsUEFwIRNhtLBQGBBAAHbh2qARVXAEcA/QmKBcUEFwIRMhtLBQH3AwAHch2qARVXAEcAqwiYAYkKAAE3hwoAmwXRAQFiAQD1A2HRDgABN+8OAAGpAwAJeiG2ARlfAD8A+RCoBCcA3QF4zQOvAQ4LUhU/BQHpAgAFggEdsgEXTwBTAJsPkgH5EAABOfcQAA=="],"音":[1000,"CQsNDAwLDQ0EBPEMqg2EAgOkAjtwUxpPfjm6AQNnIhJCkgGGAUssgQydAw4RRhNDBFIv7gFthgJvfy07ADhAdJ4BZKABIUKjCweIAiOcAm1obyZhhgE5wgEEXywAPkJ+Xno3MIkS7QEAAGQnmAE7qAFDRR0GDzoPKwDHGwAfOOkWAHn8BAAAYCOUATmgAUFBHQ4fXwDrGAAjOq0UAL8C2wXpAX7ZA7UBEgtSFzsHAaMFAAmGASW6AR1bAE8AAdYG1wqTBgALciOyARtnAEMAAeAGAWQBAPUDY/EMAAE5jw0A1QzVBAE5+w4AATr9DswCATn7DgABOg=="],"顶":[1000,"CBEMDQ0KCwsWzReICAITPhtDBQazAR6xAo4B+wHWAssB6gSdAfMDOx8gjANG6AOwAYAC0gFgggIMtgIBuAGFAv8F7AIV1ANh8AF3RHNOV7YBH3scSkqOAp4BqgKSAYcBNqcEFgALbiOuARtfAEcAAcIHAWIBAN0DYbUJAAE3xwkA6Qc4zQFunQOfAQ4JRhMzAwH7BQAHehuiARVPAEcAAYoH/wHmAkZBtgGRAb4BgQFXLUsACC4QigEMkAEFPNEIoAEAAFwjjAE3oAE/QRsOH2MAqxAAHzr9CwC7DlwAAFQhhAE3kAE/PRsKH1sA8wsAHzrtBwA1zwoAS0p38gFL+wEJAjYiUiMYKhqKASaLAQoBHAAAcAOYAQOQAQMdADAAIBQBFAHICskDAA=="],"顺":[1000,"CREMDQ0KCgsLDtEYmAgGEzobQwMGtwEasQJ6/wGqAs8BngSjAbcDOyMe3AJKpAOwAdwB1gFYhgIIuAIBvAGVAo8GvAIfjANryAF3JG1WTaoBEWseNkbSAZwB6gGOAW826wMGAAlaHZIBGVcAOwAB2gcBWAEAoQNX0QgAATfrCADlBjjBAWqVA5sBDgdKEzMFAZUGAAVyG54BFUMARwABogc30gJGP7oBiwG+AX9XK0sACC4QhAEQjgEBONEGlAEAAJQBN8gBT1EjCh9jAP8OAB86/QoA1wpEAhM2GUcFAacMAAtWG4IBGUMAQwABuA1PbwINLhk7AwG3CgAJThl2EzsAPwABtAsrPAYTNh1LBQHZBgCvAWa7Au4BjQLTAXE3EqgBtAFkqAMB/gEBrAc="],"须":[1000,"CQsLCxENDQwKC9kO6AQOEUINSwKaApMCigbVAq8EZRMerAOOAbAEmgO1AawC+QPEAg4PRgtDBJoCswHWBZcCnwNdIxrIAoQB/APoAsUB3AGFBLYCEg9CBz8EpgKRAb4F/QHzAlsfGqQCgAH4A9YC0QG8AZ0PsQUKE0YXRwEOvQEquQKeAfkB0gLFAeIEkQHjAzMjIPwCROADpAGIAs4BcIQCGMQCBcoBjwK7BQAJbiGmARlbAEMAAZIHAV4BAM0DXdUIAAE35wgAsQc4yQFsnQObAQ4JRhMzBQHtBQIHchumARdLAEcAAf4GywOJB+gCF8wDaewBezh5Tle6ARt7HkJO/gGkAaIClgGHATjVAswJRjW6AXm+AW1TJU8ADCgMcgx6ATDVB6gBAABcI4wBN6ABQUEdDh9fALsQAB86iQwA"],"颐":[1000,"DhEMDQ0KCgQVBAQLCAsK4RiKCAITOh1DAwazARaxAnb9AZYCzQGGBKMBnwM9JyLMAkacA6wB1AHWAVCEAgi4AgG8AdEB+wW8AiGIA23EAXckbVJLqgETayA2Rs4BnAHuAY4BbzijAwQACVofjgEXTwA3AAHEBwFUAQCJA1PNBwABN98HALkGOLUBYvkCjwEOCUYVMwMBgQYAB2oZjgETPwA/AAGKB58B5gI+QaYBjwGuAYMBTy1PAAguEIoBEJIBATqRB4wBAACMATW8AUtNIQ4fXwDbDQAfOv0JAJMOywcBjwTrAgEBkgTDAtAE9QJJ3QIApQFg1QKBARILPhFDAwGNBAAHmgEhewA3AAHKBJcDAAG3BAAHjgEjfwA3AAGWBbkFpgMBuwPvAgEBvgPdBJcHATebBgABOIMDiAdZGwGrCx0Ae2OHA34gEnQqLQhLQQGsCwF+rQNfNwABdwAAtgEAuwEAAXipCpoBAABUI4gBNZQBPTkbDh9bALcLAAE6lQcA3QOZCgAAgAE3rAFPQSMKH1sA9wwAATqxCQA="],"题":[1000,"DxANDQwKCw0aCwQKBAQNDdkYwAgKEUIZQwAGkQEi+QFmywHmAaEBngN9ywIrIyKsAkbEArABiAHsARy2AgHOAdcBlQUAB1YbigEXTwAzAAHIBgFQAQD9Ak+ZBwABN6sHAJEGOLUBYPkCjQEOCUoTLwMBpwUAB2YXkgEVPwA/AAGuBoMD9QWoAgn0AknAAWUoYU5LpgEXZxg2PsIBft4BdGsq2QKiCEI1qgF1rgFtUyNLAAgmDHIMdgUwxQa0AQAAWCOMATeYAUFBGw4fXwCLDgAfOukJAIcSxQcCFUIdRwMSfX6LAvoB7wHXAVcjFmxocIoCJJgCD3zJAasBcHusApUBoANLoAQX6QIAbADEAgD4AgD4AgLIAgB1AgEVfg+CAW0DQ3IA6gIAlgMA8gIAcwD6AgC6BDCaA36iAuIBZ7ABuQmwAQAAVCN8N4wBPzUZDh9bAPcGAAE48QIAe84CAf8FpwN6AYYF6QWWAQAAjAE3wAFRTSUKH1sAqw4AHzq9CgCRAeoBATnPBwABOt0HjgIBOdsHAAE6mQHzAgAJah+mARlXAD8AAcwFAVgBAMEDV6kGAAE5uwYAnQQ6zQFyvQOnAQ4LWhk/BQGDBAAFehmiARVLAEcAAZwF"],"风":[1000,"BQ0NIAQQ0QnYCcADmwHABK0CtAKHAmTNAUZ7ugEZfzQ6du4BiAK2ApACygL8AZsBaoUMKA4RShVDAqoBiQLWA6sDzgTJAucCeS8SiAKSAdwDiAP4AtQDbf4BsQTGAfUBiAHNA8EBEglWE0cHEoMBCrkCHLsCVJUCnAHDAXkhJAkoChEUKDREch1CKQEn3wJQSxR3KxdqNZYCKIMBMroBROYB+gGCAc4CLoYDAJoDCcgBzQEAATebEAABOIsCFAFOpQRhSwAB0wUAiwEylwKqAYcC8gLrAccCXysQ5AGGAdQBwAI45AIBvAEB1gU="],"馈":[1000,"Dg0NEAwHChUEDg8ECg4ImRC0AQALah+qARlbADsAAYAFAVwBAMUDW90JAAE37wkA1Qc4yQFuqQOfAQ4LThU/BQGXAwAFdhmiARFHAEcAAaQEe8kBChNCF0cAEmFGrQGuAZMBygJ7sgRjrwMjGyKkA0DgA5IB4AGyAUTeAQmKAfkB6wLUAgvIA0v8AWdUazZRlgEjcxRWQJ4CjgHCAoIBiwEsxQKoCwIPNhk/BQHJBacDAAGUBrkI2wQAAJABN8wBTU0jBh9jALMTAB84sQ8A0wzyBK0DU90IAL0BbPkCjQEODT4PQwMBvwIABbIBI5cBAEcAAfYCjwkAAe0CAAmqASWXAQA/AAHWA50NqQIBN6MLAAE4rwa4Aw4RNgtPAk552gGVApICiQKfAWUvDDhSaNQBWOoBQOYBFWSZBd0C3QFwhQOrARILSgk3ATonlgFlrgFjVyE3ACAwLIgBKIYBBSrZAQABN/sGAC04S4MKWBa8AlSIA3LNAToZEUYr4gGTAaoCtQGvAV21AawIZR8BuwbrAj3JAU4gRSZlXj8zDYcC9gFwHjwmASAB7AWNBDgCDy4XOwMBU5sDAAF4ASI="],"首":[1000,"CQwMCg0NDQQEBNUHmg2UAhXEAleAAWkSX3o/wgEFZyYOPGZ4ggFwPyq3BvUCjRcAmQKsAQAAZCWkATusAUNNHQYPOg8rAI8cAOELOMEFAF454gF37gFvayVDAAwoCHQMfNEGtgOJBU0KEUYVQwBWLe4Ba4oCa4MBKzsANDxwlgFgmAGzDe0EAWYBAIkEZakNAAE3xw0AAZUIAAt2J7YBHWcATwDFD6AJJwDlAX7RA7MBEgtOFz8FAfEHAAeGAR+6ARlTAE8Azw3CAdEPAAE3zw8AAYgD0Q8AATnPDwAB/gLRDwABN88PAA=="],"马":[1000,"BgwRBBYdBOUTugQAAGAlmAE5qAFBRR0GDzoPKwCHFQAfOq0QAM0CoAnJAXzxA7cBEgtSEz8FBkMeswEqxwEuwQETU6oBL8sCGiiIAUS4AjSkAg1q6QEAATmTEgAjOoEJ1QEGE04dWwIlLAoxMqkBOr0BOq8BGz0hAKsBa8MDhAEsFIgBKj0KgwFLID5EvAFAzgEwtgEFOOEQkQWBAny1A7kBFgtKE0MDEukBTsECggG9AWsrYieGAiHLAQIAMiJKOxg2HOYBLI8BDAEYaAH4AQfMAQUtAFwAMRRUJGjqAh2uAoECAAE3qxIAATg="],"验":[1000,"DQsMDQwKDQ4RCwQWHgT1Gn4AAFwhkAE3mAFBPRsOH18A9xEAHzrVDQCTB6wG2AFT9AGrAVSZAR53bkOmAQBTLAhYOsIBXroBM07tCz8KEUoVQwBmhQHuAYkCkgLtAZsBYTcOSG6MAaQCiAG4AjGSAYcLY9gBU/ABrQFUmwEieXZBngECUy4IWDLAAV68ATNOvQnYAgAAfC+oAUdBHwYfXwCTCgAfOPUGAA+WBWh5gAPHAdgDkwHlASsHG4IBHaIBXRM71gFM4gLcAY4CigJXjgF5Fnp5+gKDAuYD6wGjAlMjEpwBUJgCzAHkAdwBrAHUATFa4QRPChFGE7sNM6UBZp0DmwESDVYRPwMGUyLzASb/ARdrPhG6AQuHAQokgAE0qgIklgIJYosIgQlYBrwCHogDKM0BFgkVai3OAo8B7wFXHilHCYUIgAsBOcMIACM6wQX/AQoTThtbAikoBi8SjwEWowEelwEPOSUAkwFX6wJ0LBB8JDUKY0sUNiSgARiyARSiAQU04QWzBM0BZu0CmQEqGXMFCr8BKo0CQrMBYm1DHU4h0gEhfwAAKhZEGxIeFHoeUwoBHjABgAEFeAEhAFAAKRI0GEigATSoAhHkAeUBAAE5qwcAATo="],"高":[1000,"CgwEDQ0EDQ0NGwuVDKoNkAIGwAIxjAFTBldyQboBDW8eFjJiXIoBUksc1QfJCwE5qwgAATrNBqQCyQFqoQObAQ4JRhU3BQGrAgAHehuiARVHAEsAAb4D8wSbAwAJbh+mARdTAD8AAd4DAVgBAMEDV8kGAAE32wYAlQjuAwE35wsAATidCqQC1QF2zQOrAQ4JUhc7BQGlAgAFhgEZsgETSwBPAAG4A88IhwMAB3ohrgEbYwA/AAHOAwFgAQDlA1/pCQABN/sJAOME/QkAC3IjsgEbXwBHAAGABwFiAQD5A2H9EgABOaMTAP0ROtEBdtEDrQEOC1IVOwcBnwQASU5p+gFBgwIJBjQeTisYJhiKASaLAQoBGgAAcAOcAQGQAQMhADAAIBQBEgHqBKUBhAcAAGQloAE7sAFDSR8OH18A4xsAHzrlFgA="],"鬼":[1000,"CiEWCgsODQ0NBATFEr4FABEAIwENAZcEABlAEXEAxQMAfADMAQAxAiwCMAoVDiQaVHo5UCkAEecBYBFAJwEfACuOATeKAxn7AgDjAwDSAQDeASBWUgFKAYwF4QmvAQ4RZhFnEn0IPim2AWW+AVtXHQcYtQEABk1eWz8LpwHOAQAASAoZBjAcXHhEgAERKuMBywJQAfgBAKACCpEBBgUZNhPSATf+AT+DAR3JA84C4AEt0AFvGGdaRZ4BB08mCDIualJiLyb3BdIHAu0BUqMD6gHlAs4DoQLyBdsBrwRHGxa4A2bQBPYB7AKkArwB0AI4gAMH2AG5BdwBDhlWFT8ARhu6AUe6AUVLGasBABQqPG48dBUu3QiRAtkBeMUDrQEOC1IVOwcBkwUAB4IBG7IBF08ASwABsAaPDpMGAAlyJbYBG2MAQwAB4AYBZAEA9QNj2Q8AATn3DwDxD5sCATfrEQABOO0R3QIBOesRAAE6"],"鸡":[1000,"DAwKDRAECAsKHAQEHpkSpArsARWIAk1cVyJNei+mAQJXJAYwPmBaWjMgkQTBBgAAhAE1vAFLRSMKH18ApwsAHzrdBwCXEsoGpAOVAZgEoQKcAoMCTMcBUnu6ARV/NDJ0zgGAApIChgKmAvQBiwFm6QboAe0BfKEDuQEaGXsFMr0BsgH/AsYC7QL6A8UC9wJ/Kxb8AYoB7ALaAvQBggOMAZIDIcIBfQABOZsIACM61QygAekDXzsAAXcAAMoBAN8BAAF4xQJJaR0BhQYhAIcBbbsDhAEkFnguMQpTRwGIBr0JgAIWLYcBA0YhzgFZTx+jAQAMNBicAQk6pQenCOUBcJUDqQEqGXMFEsMBTocCggGfAV8jWiHmAR+bAQAAMB5MJxYqFq4BJm8MARpIAbgBBaQBBSkAWAAlFEgeZJoCHfoBkQEAATfvCgABOJUJtgYBOfMIAAE60QcA4QFsmQOlARYLRhE/Awq/ATLxAWKFAVcfTh/WAR2PAQAALhJOIxYiGH4gWwwBGDABgAEDfAElACwAMAYRCDQaPPABEfQB"],"默":[1000,"EAwNCwsLCg8KCgQNDREMDwuBDuAKAg0+GUMCLi2iAYcBUzsvCBQyIH4geAUob4gBAdMEJwFpAQHPAwIJsgEvnwEATwABigRtAisCAdQE3wa1CKwBBPQEEKAGHK0DDgUbogIr3gZv2wRFIiVLB5EHUMgBI9ABWURZIk1uKZYBBEckDEpanAFDON0DTsQBD9wBPUxHHkFmK44BAEsgADpmdkcm8wVjxAFLjAGRASJ1hgFBsgEGRzQwVgy4ARdIkwIVZJEBJtUBXzUqFZIBC4oBGh8kJjBMVFUaNBRoTkhYByzxAZQJoAE/kAF3DGFGO3YFOyAESkasAS8+7QivBAAAgAEvtAFFSSEOH1sA8w0AHzq1CgClAvwBATmHCwABOp0JwgStAVz1AokBDglOFzcDAbsEAAdiF4YBEzsAOwABxAWDCK8FAAdSG4oBEUcANwAB5gUBTgEA+QJN+QgAATmPCQDJE4IBBhVGH0cDBokCGsUDcv0ClgK5AvYD/QGbA2MzHKQCePAClALEAcgCVIADEMQDAYoCuQRp7AEfgAJfYGEWU3I1ogECVyQCNkZyZmozKEeJBCS/AaABrQL4AekBwAK1AcUBRQsVigEH7gFdQ1OaAWbKAeABdpYCQt4CC+ABpQSoAQAAVB+EATeMATs9Gw4fWwCjDQAfOq0JAA=="],"鼎":[1000,"EA0ECwgLBAkNCw0NBAQEBATJGMgDzQFsqQOdAQ4JRhM3BwHHAwAFfhemARVHAE8AAdQE5QEAATfvBwABOLsM5AdpHwGRBh0AjwFl2wN8LBaEATA1CktJAZYGtQQeAhE2Fz8DAU23AwABeAEi/QSdCApbTrMBtgGjAd4CjQGbAjkrHPgBXNgBxgE40gEFbNkGAAE5rwoAIzrxD8oC+QNfLwABowYAC8IBN68BAFMAAegG0wYAxQFqmQObAQ4JRhMzBQHVBQAHdhumARVHAEMAAeYGiRKWBgIPKhU7AwG1BgAJch2mARdTAFcAAboH8wVKzQFupQOhAQ4HThc3BQGHBQAFdheiARdHAEsAAZgGlwbXBQAJah+eARlXAD8AAZwGAVoBALkDWYUIAAE5lwgA5QfVBAE51wkAATrZCd4BATnXCQABOvUPxwMBOfcHAAE6pwYAATm7BwABOsEPogUBN9cJAAE4"],"齐":[1000,"BgsKDgsRC90Mpg2EAga0Ai98TwpTdj22AQ1vIhZAqgGCAV8qkQypAtIB4QHaBq0CugmpAecFJQ8a9AQ+7AfAAagFkgKVAbYBlwscsAGNAbwEvwHoBXXQBju9AwkDF5IBE64BbR9TwgQowgemAc4FqgLTAewBkRG+AQAAaCOgATu0AUNJHQ4fXwDjGgAfOtEVAIcK1wUAEzYZRwMB3wECXW61AaYCoQGaBH+zAysXFqwCOPAChgHEAZoBTKIBAVQBrAKxDyUCETIZRwUB8QUAB3IbsgEVWwBTAAH6Bg=="],"龙":[1000,"BSENDAsRjRSkCQARACsBDQHPBwAdQBdlAN0CAFwAmAEELQIoATAMFRIoHmikATVkLQARswJkEUArAR8ALY4BN/ICGdsCAJMDAMoBAOYBJFpaAVABzgjhC4sCEhNKCUsEpgL5Ab4F8QLCBokC7wNdGxqYA3zEBbwC0ASgA+UBjgKHBsAErAIJ5AJJqAFhDGNmRboBE28iIjiaAXi2AWxXKNkIhQIAAGgnnAE9rAFFSR8OH2MAoxsAHzqxFgDzB9wDABVCG0sFBs8BJpcDmgH9AuYC3QKSBbECiwR/LxyUA5gB8APQAowC5gJk/gIQlAMB0gE="],"！":[1000,"AgwR5QcJggEArgFYAT4APrABWoUBAIQBALABWQE9AD2uAVe/AeoDS74COqYBQt4BGpQBATQAVKgBVH0AfACoAVMBUwAzFpMBQt0BO6UBT70C"],"（":[1000,"ARS1HYQN3gFf7gKBAtoBzwIB2QEA2QHcAc8C8AKBAuEBXzsl2gFCkgOwAcIC5gG6AaQCAbYBALYBvAGkAsQC5gGUA7AB3QFC"],"）":[1000,"ARSpAqoN3AFBlAOvAcQC5QG8AaMCAbUBALUBugGjAsIC5QGSA68B2wFBOybkAWDsAoIC3AHQAgHaAQDaAdoB0ALqAoIC4wFg"],"，":[1000,"ARKhBVUSRcoBpQHvAT1FO/ABNqACrgGAAcgBAVoAZs4BcJsBAJYBALYBYwE/AEGQAVHQAS0="],"－":[1000,"AQTBG7AF3xcAAWDhFwA="],"：":[1000,"AgwMrQgykgEAygFoAUYASswBaJUBAJwBAMgBZwFJAEXGAWebAYYGkgEAygFmAUYASswBapUBAJwBAMgBaQFJAEXGAWU="],"；":[1000,"AgwUrQi4BpIBAMoBZgFGAErMAWqVAQCcAQDIAWkBSQBFxgFl9wPPCDM63AE2+AF+MW4xQ4YCMPIBcAFGAEjIAWSZAQBcAIgBE0UdJCsYQQEvALUB/gLzAQ=="],"？":[1000,"AgwroQYZfgCiAVQBOgA+pAFUgQEAgAEAqAFTAT0AOaYBU8cB0gMONBZoATAANDhWlAFagQE4dDKEAVgwWAE0AHzmAYoB1wEASgBuBXIPWxHpAUImgQFSkwFWR2oTRwBKAHIeJyYUnAHkA74BmQMArAIAgANVuAGZAQFnAGv6Aa8BowJdogEzsgFFSkkHNw97"]}};

}
defs["utils/tags.js"] = function (module, exports, require) {
// 结果标签：梅花、六壬、小六壬的结果页都能打标签，往昔里按标签找。
// 只用下面这几个自带标签，不让用户自定义（Xik 2026-12-09）；自定义的旧标签仍留在记录上，可以取消
// 梅花、六壬本身已由往昔顶上的分段选择区分，相当于自带的标签，不放进这里。
const BUILTIN_TAGS = ['感情', '事业', '钱财', '健康', '学业', '出行', '寻物']
// 改过名的自带标签：旧记录上的旧名读进来时换成新名（Xik 2026-12-10：“财运”改“钱财”，避开运势类字眼）
const RENAMED_TAGS = { 财运: '钱财' }
const CUSTOM_TAGS_KEY = 'pblossom_custom_tags_v1'
const MAX_TAG_LENGTH = 8
// 每卦只放一个标签：七个自带标签基本覆盖了所问之事，一卦一类，往昔里找起来也清楚（Xik 2026-12-10；原为三个）。
// 以前存下多个标签的旧记录不动，照常显示和筛选
const MAX_TAGS = 1

// 去空白、去重、限长；非字符串丢掉
function cleanTags(list) {
  const out = []
  ;(Array.isArray(list) ? list : []).forEach((t) => {
    if (typeof t !== 'string') return
    const raw = t.trim().slice(0, MAX_TAG_LENGTH)
    const s = RENAMED_TAGS[raw] || raw
    if (s && out.indexOf(s) < 0) out.push(s)
  })
  return out
}

// 可选标签：自带的在前，用户自定义的在后
function tagCatalog(custom) {
  return BUILTIN_TAGS.concat(cleanTags(custom).filter((t) => BUILTIN_TAGS.indexOf(t) < 0))
}

// 往昔里出现过的标签，按可选标签的次序排，目录里没有的（自定义后又删掉的）排在最后
function usedTags(items, catalog) {
  const used = []
  ;(items || []).forEach((it) => cleanTags(it && it.tags).forEach((t) => { if (used.indexOf(t) < 0) used.push(t) }))
  const order = (t) => { const i = catalog.indexOf(t); return i < 0 ? catalog.length : i }
  return used.sort((a, b) => order(a) - order(b))
}

function toggleTag(list, tag) {
  const tags = cleanTags(list)
  const i = tags.indexOf(tag)
  if (i >= 0) tags.splice(i, 1)
  else tags.push(tag)
  return tags
}

// 单选：点没选的标签就只留它一个（替换掉原有的），点已选的就取消它
function selectTag(list, tag) {
  const tags = cleanTags(list)
  return tags.indexOf(tag) >= 0 ? tags.filter((t) => t !== tag) : [tag]
}

module.exports = { BUILTIN_TAGS, RENAMED_TAGS, CUSTOM_TAGS_KEY, MAX_TAG_LENGTH, MAX_TAGS, cleanTags, tagCatalog, usedTags, toggleTag, selectTag }

}
defs["utils/cast-code.js"] = function (module, exports, require) {
// PBC（PBCode，卦码）：一卦的永久、唯一标识。规范见仓库 docs/cast-code-spec.md。
// 只记“这一卦是什么”（起卦参数），不记“怎么解”；问事、标签、反馈（原名应验）是可选附注。
// 本文件里的字段号、方法号、标签位一经发布永不改含义，只能往后加。

const VERSION = 1
const HRP = 'pb'
const PREFIX = 'PB'
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford Base32
const BECH32M_CONST = 0x2bc830a3
const CHECK_LEN = 6
const MAX_UVARINT_BYTES = 9

// 方法登记表（§3.3）
const METHODS = {
  1: { name: 'meihua', required: [1, 3], allowed: [1, 2, 3] },
  2: { name: 'xiaoliuren', required: [1], allowed: [1, 2, 3] },
  3: { name: 'liuren', required: [1], allowed: [1, 2, 4, 5] },
}
const METHOD_ID = { meihua: 1, xiaoliuren: 2, liuren: 3 }

// 字段号（§3.1、§3.2）
const F = { METHOD: 0, TIME: 1, OFFSET: 2, NUMBERS: 3, LONGITUDE: 4, LIUREN_OVERRIDES: 5, QUESTION: 64, TAGS: 65, CUSTOM_TAG: 66, ACCURACY: 67 }
const KNOWN_IDENTITY = [0, 1, 2, 3, 4, 5]
const DEFAULT_OFFSET = 480
const MAX_OFFSET = 18 * 60
const MAX_LONGITUDE = 18000
const MAX_QUESTION = 30
const MAX_CUSTOM_TAG = 8
const MAX_TAGS = 3
// 标签位的永久顺序，不随 tags.js 的展示顺序变
// 第 2 位原名“财运”，2026-12-10 改名“钱财”，位的含义不变；编码时旧名照样落在第 2 位
const TAG_BITS = ['感情', '事业', '钱财', '健康', '学业', '出行', '寻物']
const TAG_ALIASES = { 财运: '钱财' }
// 反馈（原名应验）：第 1、2、3 值依次是符合、部分、不符（原为挺准、半准、不准，2026-12-10 改名，含义不变）
const ACCURACY = ['符合', '部分', '不符']
const ACCURACY_ALIASES = { 挺准: '符合', 半准: '部分', 不准: '不符' }
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

class CastCodeError extends Error {
  constructor(code, message, extra) {
    super(message)
    this.name = 'CastCodeError'
    this.code = code
    if (extra) Object.assign(this, extra)
  }
}
const fail = (code, message, extra) => { throw new CastCodeError(code, message, extra) }

// ---------- 整数 ----------
function isUint(n) { return Number.isSafeInteger(n) && n >= 0 }
function zigzag(n) {
  if (!Number.isSafeInteger(n)) fail('range', '整数超出范围')
  return n >= 0 ? n * 2 : -n * 2 - 1
}
function unzigzag(v) { return v % 2 === 0 ? v / 2 : -(v + 1) / 2 }

function writeUvarint(out, n) {
  if (!isUint(n)) fail('range', '整数超出范围')
  while (n >= 0x80) { out.push((n % 0x80) + 0x80); n = Math.floor(n / 0x80) }
  out.push(n)
}
function readUvarint(bytes, pos) {
  let value = 0
  let scale = 1
  for (let i = 0; i < MAX_UVARINT_BYTES; i++) {
    if (pos + i >= bytes.length) fail('truncated', '数据不完整')
    const b = bytes[pos + i]
    value += (b & 0x7f) * scale
    if (!Number.isSafeInteger(value)) fail('range', '整数超出范围')
    if (b < 0x80) {
      if (i > 0 && b === 0) fail('noncanonical', '整数不是最短写法')
      return { value, next: pos + i + 1 }
    }
    scale *= 0x80
  }
  fail('range', '整数过长')
}
// 值里只能恰好装着若干个 uvarint
function readUvarints(bytes) {
  const out = []
  let pos = 0
  while (pos < bytes.length) { const r = readUvarint(bytes, pos); out.push(r.value); pos = r.next }
  return out
}
function uvarintBytes(list) { const out = []; list.forEach((n) => writeUvarint(out, n)); return out }

// ---------- 文字 ----------
function nfc(s) { return typeof s.normalize === 'function' ? s.normalize('NFC') : s }
function utf8Encode(str) {
  const out = []
  for (const ch of str) {
    const c = ch.codePointAt(0)
    if (c >= 0xd800 && c <= 0xdfff) fail('text', '文字里有无效字符')
    if (c < 0x80) out.push(c)
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63))
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
  }
  return out
}
function utf8Decode(bytes) {
  let s = ''
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i]
    let n, c, min
    if (b < 0x80) { n = 0; c = b; min = 0 } else if (b >= 0xc2 && b < 0xe0) { n = 1; c = b & 31; min = 0x80 } else if (b >= 0xe0 && b < 0xf0) { n = 2; c = b & 15; min = 0x800 } else if (b >= 0xf0 && b < 0xf5) { n = 3; c = b & 7; min = 0x10000 } else fail('text', '文字不是合法 UTF-8')
    for (let k = 1; k <= n; k++) {
      const x = bytes[i + k]
      if (x === undefined || (x & 0xc0) !== 0x80) fail('text', '文字不是合法 UTF-8')
      c = c * 64 + (x & 63)
    }
    if (c < min || c > 0x10ffff || (c >= 0xd800 && c <= 0xdfff)) fail('text', '文字不是合法 UTF-8')
    s += String.fromCodePoint(c)
    i += n + 1
  }
  return s
}
function charCount(s) { return Array.from(s).length }
function cleanText(s, max, what) {
  const t = nfc(String(s == null ? '' : s).trim())
  if (charCount(t) > max) fail('too-long', `${what}超过 ${max} 字`, { limit: max })
  return t
}
function checkStoredText(bytes, max, what) {
  const s = utf8Decode(bytes)
  if (!s) fail('noncanonical', `${what}为空`)
  if (nfc(s) !== s) fail('noncanonical', `${what}不是规范的 Unicode 写法`)
  if (s !== s.trim()) fail('noncanonical', `${what}首尾有空白`)
  if (charCount(s) > max) fail('too-long', `${what}超过 ${max} 字`, { limit: max })
  return s
}
function compareBytes(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]
  return a.length - b.length
}

// ---------- 时间：本地钟面时间 ↔ 1970-01-01 00:00:00 起的秒数（前推格里历，有公元 0 年） ----------
function wallSeconds(t) {
  const { y, mo, d, h = 0, mi = 0, s = 0 } = t || {}
  if (![y, mo, d, h, mi, s].every(Number.isInteger)) fail('time', '开始时间无效')
  const date = new Date(0)
  date.setUTCFullYear(y, mo - 1, d)
  date.setUTCHours(h, mi, s, 0)
  const ms = date.getTime()
  const back = wallParts(ms / 1000)
  if (!Number.isFinite(ms) || back.y !== y || back.mo !== mo || back.d !== d || back.h !== h || back.mi !== mi || back.s !== s) fail('time', '开始时间无效')
  return ms / 1000
}
function wallParts(sec) {
  const date = new Date(sec * 1000)
  if (!Number.isFinite(date.getTime())) fail('time', '开始时间无效')
  return { y: date.getUTCFullYear(), mo: date.getUTCMonth() + 1, d: date.getUTCDate(), h: date.getUTCHours(), mi: date.getUTCMinutes(), s: date.getUTCSeconds() }
}

// ---------- 二进制层 ----------
// cast → 字段表 [{num, bytes}]，已按规范形式排好
function castToFields(cast, identityOnly) {
  if (!cast || typeof cast !== 'object') fail('input', '缺少卦的信息')
  const methodId = METHOD_ID[cast.method]
  if (!methodId) fail('method', '不认识的方法')
  const spec = METHODS[methodId]
  const fields = []
  const put = (num, bytes) => fields.push({ num, bytes })

  put(F.METHOD, uvarintBytes([methodId]))
  put(F.TIME, uvarintBytes([zigzag(wallSeconds(cast.time))]))

  const offset = cast.offset == null ? DEFAULT_OFFSET : cast.offset
  if (!Number.isInteger(offset) || Math.abs(offset) > MAX_OFFSET) fail('range', '时区偏移无效')
  if (offset !== DEFAULT_OFFSET) put(F.OFFSET, uvarintBytes([zigzag(offset)]))

  if (cast.numbers != null) {
    if (spec.allowed.indexOf(F.NUMBERS) < 0) fail('field', '这种方法不用报数')
    const nums = cast.numbers.map(Number)
    if (nums.length !== 3 || !nums.every(isUint)) fail('numbers', '报数必须是三个非负整数')
    put(F.NUMBERS, uvarintBytes(nums))
  } else if (spec.required.indexOf(F.NUMBERS) >= 0) fail('numbers', '缺少报数')

  if (cast.longitude != null && cast.longitude !== '') {
    if (spec.allowed.indexOf(F.LONGITUDE) < 0) fail('field', '这种方法不用经度')
    const lon = Math.round(Number(cast.longitude) * 100)
    if (!Number.isInteger(lon) || Math.abs(lon) > MAX_LONGITUDE) fail('range', '经度无效')
    put(F.LONGITUDE, uvarintBytes([zigzag(lon)]))
  }

  const ov = cast.overrides || {}
  const mg = ov.monthGeneral ? ZHI.indexOf(ov.monthGeneral) + 1 : 0
  const hb = ov.hourBranch ? ZHI.indexOf(ov.hourBranch) + 1 : 0
  const nm = ov.nobleMode === 'day' ? 1 : ov.nobleMode === 'night' ? 2 : 0
  if ((ov.monthGeneral && mg === 0) || (ov.hourBranch && hb === 0) || (ov.nobleMode && nm === 0)) fail('overrides', '手动改动无效')
  if (mg || hb || nm) {
    if (spec.allowed.indexOf(F.LIUREN_OVERRIDES) < 0) fail('field', '这种方法没有手动改动')
    put(F.LIUREN_OVERRIDES, uvarintBytes([mg, hb, nm]))
  }

  if (!identityOnly) {
    const q = cleanText(cast.question, MAX_QUESTION, '备注')
    if (q) put(F.QUESTION, utf8Encode(q))

    const tags = []
    ;(cast.tags || []).forEach((t) => {
      const c = cleanText(t, MAX_CUSTOM_TAG, '标签')
      const s = TAG_ALIASES[c] || c
      if (s && tags.indexOf(s) < 0) tags.push(s)
    })
    if (tags.length > MAX_TAGS) fail('too-many', `标签最多 ${MAX_TAGS} 个`)
    let mask = 0
    const custom = []
    tags.forEach((t) => { const bit = TAG_BITS.indexOf(t); if (bit >= 0) mask += 2 ** bit; else custom.push(utf8Encode(t)) })
    if (mask) put(F.TAGS, uvarintBytes([mask]))
    custom.sort(compareBytes).forEach((b) => put(F.CUSTOM_TAG, b))

    if (cast.accuracy) {
      const a = ACCURACY.indexOf(ACCURACY_ALIASES[cast.accuracy] || cast.accuracy) + 1
      if (!a) fail('accuracy', '反馈只能是符合、部分、不符')
      put(F.ACCURACY, uvarintBytes([a]))
    }
  }
  return fields
}

function fieldsToBytes(fields) {
  const out = []
  fields.forEach((f) => { writeUvarint(out, f.num); writeUvarint(out, f.bytes.length); f.bytes.forEach((b) => out.push(b)) })
  return out
}

// 字节流 → 字段表；检查排序、重复、截断
function bytesToFields(bytes) {
  const fields = []
  let pos = 0
  while (pos < bytes.length) {
    const n = readUvarint(bytes, pos)
    const len = readUvarint(bytes, n.next)
    if (len.next + len.value > bytes.length) fail('truncated', '数据不完整')
    const value = bytes.slice(len.next, len.next + len.value)
    const prev = fields[fields.length - 1]
    if (prev) {
      if (n.value < prev.num) fail('noncanonical', '字段顺序不对')
      if (n.value === prev.num && (n.value !== F.CUSTOM_TAG || compareBytes(prev.bytes, value) >= 0)) fail('noncanonical', '字段重复')
    }
    fields.push({ num: n.value, bytes: value })
    pos = len.next + len.value
  }
  return fields
}

// 字段表 → cast；逐条核对规范形式
function fieldsToCast(fields) {
  if (!fields.length || fields[0].num !== F.METHOD) fail('method', '缺少方法')
  const one = (f) => { const v = readUvarints(f.bytes); if (v.length !== 1) fail('noncanonical', '字段长度不对'); return v[0] }
  const methodId = one(fields[0])
  const spec = METHODS[methodId]
  if (!spec) fail('unsupported', '这个 PBC 来自更新的版本，请更新小程序', { field: 0 })
  const cast = { method: spec.name }
  const seen = new Set()
  let lossy = false // 含有不认识的附注信息：重新编码时会丢掉
  const tags = []

  fields.slice(1).forEach((f) => {
    const num = f.num
    if (num < 64 || num >= 128) {
      if (KNOWN_IDENTITY.indexOf(num) < 0) fail('unsupported', '这个 PBC 来自更新的版本，请更新小程序', { field: num })
      if (spec.allowed.indexOf(num) < 0) fail('field', '这种方法不该有这个字段', { field: num })
    }
    seen.add(num)
    switch (num) {
      case F.TIME: cast.time = wallParts(unzigzag(one(f))); break
      case F.OFFSET: {
        const v = unzigzag(one(f))
        if (v === DEFAULT_OFFSET) fail('noncanonical', '写出了默认的时区偏移')
        if (Math.abs(v) > MAX_OFFSET) fail('range', '时区偏移无效')
        cast.offset = v
        break
      }
      case F.NUMBERS: {
        const v = readUvarints(f.bytes)
        if (v.length !== 3) fail('numbers', '报数必须是三个数')
        cast.numbers = v
        break
      }
      case F.LONGITUDE: {
        const v = unzigzag(one(f))
        if (Math.abs(v) > MAX_LONGITUDE) fail('range', '经度无效')
        cast.longitude = v / 100
        break
      }
      case F.LIUREN_OVERRIDES: {
        const v = readUvarints(f.bytes)
        if (v.length !== 3 || v[0] > 12 || v[1] > 12 || v[2] > 2) fail('overrides', '手动改动无效')
        if (!v[0] && !v[1] && !v[2]) fail('noncanonical', '写出了全为自动的手动改动')
        cast.overrides = {
          monthGeneral: v[0] ? ZHI[v[0] - 1] : null,
          hourBranch: v[1] ? ZHI[v[1] - 1] : null,
          nobleMode: v[2] === 1 ? 'day' : v[2] === 2 ? 'night' : null,
        }
        break
      }
      case F.QUESTION: cast.question = checkStoredText(f.bytes, MAX_QUESTION, '备注'); break
      case F.TAGS: {
        const mask = one(f)
        if (!mask) fail('noncanonical', '写出了空的标签')
        // 不认识的标签位来自更新的版本：附注信息，跳过
        TAG_BITS.forEach((t, i) => { if (Math.floor(mask / 2 ** i) % 2) tags.push(t) })
        if (mask >= 2 ** TAG_BITS.length) lossy = true
        break
      }
      case F.CUSTOM_TAG: {
        const t = checkStoredText(f.bytes, MAX_CUSTOM_TAG, '标签')
        if (TAG_BITS.indexOf(t) >= 0) fail('noncanonical', '自带标签应写在位图里')
        tags.push(t)
        break
      }
      case F.ACCURACY: {
        const a = one(f)
        if (a < 1 || a > 3) fail('accuracy', '反馈无效')
        cast.accuracy = ACCURACY[a - 1]
        break
      }
      default: lossy = true // 不认识的附注字段：跳过，重新编码时也不写回
    }
  })
  spec.required.forEach((num) => { if (!seen.has(num)) fail('field', '缺少必填字段', { field: num }) })
  if (tags.length) {
    // 位图里的标签按位序，自定义的接在后面
    const builtin = TAG_BITS.filter((t) => tags.indexOf(t) >= 0)
    cast.tags = builtin.concat(tags.filter((t) => TAG_BITS.indexOf(t) < 0))
    if (cast.tags.length > MAX_TAGS) fail('too-many', `标签最多 ${MAX_TAGS} 个`)
  }
  return { cast, lossy }
}

// ---------- 文字层：Crockford Base32 + bech32m 校验 ----------
function polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  values.forEach((v) => {
    const top = chk >>> 25
    chk = (((chk & 0x1ffffff) << 5) ^ v) >>> 0
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk = (chk ^ GEN[i]) >>> 0
  })
  return chk
}
function hrpExpand(hrp) {
  const out = []
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5)
  out.push(0)
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31)
  return out
}
function checksum(symbols) {
  const mod = polymod(hrpExpand(HRP).concat(symbols, [0, 0, 0, 0, 0, 0])) ^ BECH32M_CONST
  const out = []
  for (let i = 0; i < CHECK_LEN; i++) out.push((mod >>> (5 * (5 - i))) & 31)
  return out
}
function verify(symbols) { return polymod(hrpExpand(HRP).concat(symbols)) === BECH32M_CONST }

function bytesTo5(bytes) {
  const out = []
  let acc = 0
  let bits = 0
  bytes.forEach((b) => {
    acc = ((acc << 8) | b) & 0xfff
    bits += 8
    while (bits >= 5) { bits -= 5; out.push((acc >> bits) & 31) }
  })
  if (bits) out.push((acc << (5 - bits)) & 31)
  return out
}
function fiveToBytes(symbols) {
  const out = []
  let acc = 0
  let bits = 0
  symbols.forEach((v) => {
    acc = ((acc << 5) | v) & 0xfff
    bits += 5
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 0xff) }
  })
  if (bits >= 5 || ((acc << (8 - bits)) & 0xff)) fail('noncanonical', 'PBC 末尾的补齐位不对')
  return out
}

function bytesToText(bytes) {
  const symbols = [VERSION].concat(bytesTo5(bytes))
  return PREFIX + symbols.concat(checksum(symbols)).map((v) => ALPHABET[v]).join('')
}

// §5.3 输入预处理：只在这里容错
function normalizeInput(text) {
  let s = String(text == null ? '' : text)
  if (typeof s.normalize === 'function') s = s.normalize('NFKC')
  s = s.toUpperCase().replace(/[\s\-‐-―−﹘﹣－​-‍⁠﻿]/g, '')
  return s.replace(/O/g, '0').replace(/[IL]/g, '1')
}

// 校验失败时找“只错一个字符就能对上”的位置，只提示，不纠正
function locateTypo(symbols) {
  const hits = []
  for (let i = 0; i < symbols.length && hits.length < 2; i++) {
    const orig = symbols[i]
    for (let v = 0; v < 32; v++) {
      if (v === orig) continue
      symbols[i] = v
      if (verify(symbols)) { hits.push(i); break }
    }
    symbols[i] = orig
  }
  return hits.length === 1 ? hits[0] : -1
}

function textToBytes(text) {
  const s = normalizeInput(text)
  if (s.slice(0, PREFIX.length) !== PREFIX) fail('prefix', '不是 PBC')
  const body = s.slice(PREFIX.length)
  if (body.length < 1 + CHECK_LEN + 1) fail('length', 'PBC 太短')
  const symbols = []
  for (let i = 0; i < body.length; i++) {
    const v = ALPHABET.indexOf(body[i])
    if (v < 0) fail('char', `第 ${PREFIX.length + i + 1} 个字符不是 PBC里会有的字符`, { position: PREFIX.length + i })
    symbols.push(v)
  }
  if (!verify(symbols)) {
    const at = locateTypo(symbols.slice())
    fail('checksum', at >= 0 ? `PBC 校验不通过，可能是第 ${PREFIX.length + at + 1} 个字符（不算连字符）抄错了` : 'PBC 校验不通过，可能抄错了', { position: at >= 0 ? PREFIX.length + at : -1 })
  }
  if (symbols[0] !== VERSION) fail('version', '这个 PBC 来自更新的版本，请更新小程序')
  return fiveToBytes(symbols.slice(1, symbols.length - CHECK_LEN))
}

// ---------- 对外接口 ----------
// cast → 规范形式的卦码（不带分隔符）。identity: true 时只编卦本身
function encode(cast, options) {
  const identityOnly = Boolean(options && options.identity)
  return bytesToText(fieldsToBytes(castToFields(cast, identityOnly)))
}

// 卦码 → { cast, code, identity }。不规范、不认识的一律抛 CastCodeError
function decode(text) {
  const bytes = textToBytes(text)
  const fields = bytesToFields(bytes)
  const { cast, lossy } = fieldsToCast(fields)
  const code = encode(cast)
  // 带着不认识的附注信息时，code 会比原文短（附注被丢掉），这是规范要求；
  // 除此之外原文必须本来就是规范形式（逐条检查之外再兜一次底）
  if (!lossy && normalizeInput(text) !== code) fail('noncanonical', 'PBC 不是规范写法')
  return { cast, code, identity: encode(cast, { identity: true }) }
}

// 只取身份码：判断是不是同一卦用它
function identityOf(text) { return decode(text).identity }

// 显示用：每 5 个字符一个连字符
function format(code, group) {
  const n = group || 5
  const s = String(code)
  const parts = []
  for (let i = 0; i < s.length; i += n) parts.push(s.slice(i, i + n))
  return parts.join('-')
}

// 小程序码的 scene（≤32 个字符）：身份字节流的 base64url，不带前缀和校验
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
function toScene(cast) {
  const bytes = fieldsToBytes(castToFields(cast, true))
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0)
    const chars = Math.min(4, Math.ceil(((bytes.length - i) * 8) / 6))
    for (let k = 0; k < chars; k++) out += B64[(n >> (18 - 6 * k)) & 63]
  }
  return out
}
function fromScene(scene) {
  const s = String(scene || '')
  if (s.length % 4 === 1) fail('length', '小程序码参数无效')
  const bytes = []
  for (let i = 0; i < s.length; i += 4) {
    const chunk = s.slice(i, i + 4)
    let n = 0
    for (let k = 0; k < 4; k++) {
      const v = k < chunk.length ? B64.indexOf(chunk[k]) : 0
      if (v < 0) fail('char', '小程序码参数无效')
      n = (n << 6) | v
    }
    const count = chunk.length - 1
    for (let k = 0; k < count; k++) bytes.push((n >> (16 - 8 * k)) & 0xff)
  }
  const fields = bytesToFields(bytes)
  if (fields.some((f) => f.num >= 64)) fail('noncanonical', '小程序码参数里不能有附注')
  const { cast } = fieldsToCast(fields)
  // 补齐位不为 0 等写法，重新编码后对不上，一并拒收
  if (toScene(cast) !== s) fail('noncanonical', '小程序码参数不是规范写法')
  return cast
}

// ---------- 和往昔记录互转 ----------
const pad = (n) => String(n).padStart(2, '0')
function parseDateTime(dateStr, timeStr) {
  const d = String(dateStr || '').match(/^(-?\d{1,6})-(\d{1,2})-(\d{1,2})$/)
  const t = String(timeStr || '').match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/)
  if (!d || !t) fail('time', '开始时间无效')
  return { y: Number(d[1]), mo: Number(d[2]), d: Number(d[3]), h: Number(t[1]), mi: Number(t[2]), s: Number(t[3] || 0) }
}
function dateStrOf(t) { return `${t.y}-${pad(t.mo)}-${pad(t.d)}` }
function timeStrOf(t) { return `${pad(t.h)}:${pad(t.mi)}${t.s ? `:${pad(t.s)}` : ''}` }

// 往昔记录（serializeHistoryItem 的格式）→ cast
function fromRecord(record) {
  if (!record) fail('input', '缺少记录')
  const annotations = { tags: record.tags || [], accuracy: record.accuracy || null }
  if (record.type === 'xiaoliuren') {
    const input = record.xlrInput || {}
    return Object.assign({ method: 'xiaoliuren', time: parseDateTime(input.dateStr, input.timeStr), numbers: input.nums || null, question: input.question || '' }, annotations)
  }
  if (record.type === 'liuren') {
    const input = record.liurenInput || {}
    return Object.assign({
      method: 'liuren',
      time: parseDateTime(input.dateStr, input.timeStr),
      longitude: input.longitude == null || input.longitude === '' ? null : input.longitude,
      overrides: input.overrides || null,
      question: input.question || '',
    }, annotations)
  }
  const m = String(record.timestamp || '').match(/^(\d{1,6})-(\d{1,2})-(\d{1,2}) (\d{1,2}:\d{1,2}(?::\d{1,2})?)$/)
  if (!m) fail('time', '开始时间无效')
  return Object.assign({ method: 'meihua', time: parseDateTime(`${m[1]}-${m[2]}-${m[3]}`, m[4]), numbers: record.inputNums, question: record.note || '' }, annotations)
}

// cast → 各方法的排盘输入。梅花给出钟面时刻的毫秒数，直接交给 performDivination(nums, wallMs)
function toInput(cast) {
  const t = cast.time
  const base = { question: cast.question || '', tags: cast.tags || [], accuracy: cast.accuracy || null, offset: cast.offset == null ? DEFAULT_OFFSET : cast.offset }
  if (cast.method === 'meihua') {
    return Object.assign(base, { method: 'meihua', nums: cast.numbers.slice(), wallMs: wallSeconds(t) * 1000, timestamp: `${dateStrOf(t)} ${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}` })
  }
  if (cast.method === 'xiaoliuren') {
    return Object.assign(base, { method: 'xiaoliuren', dateStr: dateStrOf(t), timeStr: timeStrOf(t), nums: cast.numbers ? cast.numbers.slice() : null })
  }
  return Object.assign(base, {
    method: 'liuren',
    dateStr: dateStrOf(t),
    timeStr: timeStrOf(t),
    longitude: cast.longitude == null ? null : cast.longitude,
    overrides: cast.overrides || { monthGeneral: null, hourBranch: null, nobleMode: null },
  })
}

module.exports = {
  CastCodeError,
  encode,
  decode,
  identityOf,
  format,
  normalizeInput,
  toScene,
  fromScene,
  fromRecord,
  toInput,
  MAX_QUESTION,
  TAG_BITS,
  // 测试用：直接拼字节、拼文字，造不规范的样例
  _internal: { polymod, hrpExpand, BECH32M_CONST, fieldsToBytes, bytesToFields, bytesToText, textToBytes, castToFields, utf8Encode, utf8Decode, wallSeconds, wallParts },
}

}
defs["utils/features.js"] = function (module, exports, require) {
// 只在一边打开的功能开关。小程序这边关着，网页同步时由 web/scripts/web-wording.mjs 改成打开。
// 梅花的结论卡（分数、走势、三句白话）与应期卡：小程序 2026-12-10 因“运势预测”被下架，申诉未过，
// Xik 2026-12-11 决定小程序先不出这两块，只做排盘；网页照常保留。以后要恢复，把这里改成 true 即可。
module.exports = {
  SHOW_VERDICT: true,
  // 梅花物象（八卦万物属类）：Xik 2026-12-11 定只放网页，疾病、官讼这些类本身就在断事，小程序不放
  SHOW_WUXIANG: true,
}

}
defs["data/faq.js"] = function (module, exports, require) {
const FAQ_DATA = [
  {
    "question": "【重要】使用建议说明",
    "answer": [
      "· 先想清楚：心里有一件具体的事，再开始",
      "· 静心取数：数字随手取，不挑不改",
      "· 一事一盘：同一件事只排一次，反复排只会更乱",
      "· 理智看待：结果和解读都只作参考，决定在你自己",
      "---本系统仅为工具，请仔细查看本页说明---",
      "Bug与功能反馈 (WeChat)：wjsgzzlll"
    ]
  },
  {
    "question": "【新手】如何开始？",
    "answer": [
      "心里想好一件具体的事，在「启新」页的三个格子里各填一个正整数，点「开始」就能看到结果。",
      "数字可以这样取：",
      "· 随手翻书，取三个页码",
      "· 心里最先浮现的三个数",
      "· 眼前看到的数字，比如时间、门牌",
      "「小六壬」也可以三格都空着，直接按当前时间。"
    ]
  },
  {
    "question": "【新手】如何看「梅花」？",
    "answer": [
      "---注意：切勿过分相信AI解读！---",
      "点击结果页右上角的「…」，选择「复制文字」，把结果文本和下面的提示词一起发给 AI。",
      "--------",
      "请按梅花易数分析我贴出的 PBlossom 排盘。若缺少明确问题、事情阶段或我的处境，先问最多 3 个关键问题，再解卦。",
      "1. 核对数字、开始时间、本卦、动爻、互卦和变卦；有矛盾先指出，不擅改原盘。",
      "2. 指出不动的经卦为体、动爻所在经卦为用，解释体用生克。数字卦先看体用，再用月令校准体、用及生克体之卦的旺衰；月令用于判断生克力度，不单独下结论。",
      "3. 按本卦→变卦→互卦展开：本卦看当前，变卦看后势，互卦补中间过程。互卦上下经卦分别参照本卦体卦看作用，不机械沿用软件标出的互卦体用。",
      "4. 以本卦动爻辞辅助解释具体情境，引用时核实原文、给白话译意并联系所问；不凭卦名字面断事。互、变同位爻辞如有必要再看，注明是参考，不当作新的动爻。",
      "5. 先回答所问的主要倾向，再给关键证据、最强反证、结论会改变的条件及 2～3 条建议。应期结合事情的现实尺度、生克、卦气与动静；说明推法，不只凭变卦或卦数硬定日期，证据不足时给宽窗口或明确不能定时。",
      "用简明中文，术语随文解释；区分已知事实、传统推断与不确定处，不为迎合经历改断，不编造引文或保证结果。",
      "我的问题、当前进展和处境：（填写）",
      "--------",
      "在提示词最后写上你想问的事和近况，写得越具体，解读越有针对性。也可以同时问两三个 AI，对照着看。"
    ]
  },
  {
    "question": "「梅花」的结论和应期如何得出？",
    "webOnly": true,
    "answer": [
      "---注意：结论与应期仅供参考！---",
      "规则来自《梅花易数》，分数和权重是本系统自定的，原书没有，请结合实际情况判断。"
    ]
  },
  {
    "question": "【新手】如何用「时令」看四柱？",
    "answer": [
      "---注意：切勿过分相信AI解读！---",
      "先在「时令」页选到自己的出生日期，并确定出生时辰。",
      "点击「时令」页右上角的「…」，选择「复制文字」，把八字信息和下面的提示词一起发给 AI。",
      "--------",
      "请按子平八字分析我贴出的四柱，围绕我关心的主题给出自己的主判断和依据。资料不足时先问最多 3 个关键问题。",
      "1. 确认采用的四柱；已有命盘不必重排。若需排盘或涉及节气、子时边界，再核出生时间、地点、时区与换日口径。",
      "2. 从月令、根气、透藏、十神配置和全局寒暖燥湿入手，分别检查格局、扶抑、调候及必要的从化、病药条件。说清用神在本盘解决什么问题，不数五行定强弱，不把有合当合化、有冲当灾。",
      "3. 综合给出最合理的命局结构与喜忌，说明为什么采用这一解释、最强异议是什么。不同分析路线有冲突时作出取舍，不罗列各派后把判断推回给我。",
      "4. 只分析与问题有关的岁运：逐字放回原局，交代引动了什么关系、成立条件及利弊，不漏掉已有的刑冲合害。缺排运资料先补问，不编顺逆、起运岁数；不把干支直接翻译成必然事件、唯一职业或固定性格。",
      "5. 仅在我要求择日时，按事情、地点、可选时段和命局比较候选日期，说明取舍，不只按喜用五行选日。",
      "用简明中文，给主结论、关键证据、最强异议及可改变结论的条件。先给盘面判断，再单列经历对照，不把事后吻合算验证；不编引文，区分传统解释与现实事实。",
      "我的四柱/出生资料、所问主题：（填写；排运或择日再补相关资料）",
      "--------",
      "在提示词最后写上你想问的事和近况，写得越具体，解读越有针对性。也可以同时问两三个 AI，对照着看。"
    ]
  },
  {
    "question": "【测试】如何使用「六壬」？",
    "answer": [
      "---注意：切勿过分相信AI解读！---",
      "这是测试版：大部分情况已核对无误，个别排法仍可能有出入。",
      "在「启新」页切换到「六壬」，打开「真太阳时」完成校准，然后点击「开始」。",
      "点击结果页右上角的「…」，选择「复制文字」，把结果文本和下面的提示词一起发给 AI。",
      "--------",
      "请按大六壬分析我贴出的 PBlossom 排盘。先明确所问的一件事、当前进展和我的处境；不足时先问最多 3 个关键问题。",
      "1. 核对日干支、月将、占时、贵人、旬空及四课三传。若有矛盾或排法分歧，说明位置和采用的口径，不擅改原盘。",
      "2. 说明取三传、发用的实际依据；结合四课、日干日支及问事类神分析主客关系。交代为什么这样定位我方、对方和事情，不把某个天将或课名直接当成结论。",
      "3. 沿初、中、末传梳理起因、变化与后势，结合生克、六亲、天将、旺衰、空亡等实际参与判断的证据，说明关键阻力、助力及相反信号的权重。不因单一符号就断破财、疾病或人物品德。",
      "4. 先回答所问，给主判断、最强反证、成立条件和 2～3 条建议。应期交代推法、触发条件与现实时间尺度；证据不足就给宽窗口或说明无法确定，不硬凑日期。",
      "用简明中文，术语随文解释；不确定的规则或引文先核查，无法核实就说明。区分事实、传统推断与不确定处，不作绝对保证。",
      "我的问题、当前进展和处境：（填写）",
      "--------",
      "在提示词最后写上你想问的事和近况，写得越具体，解读越有针对性。也可以同时问两三个 AI，对照着看。"
    ]
  },
  {
    "question": "如何寻找合适的AI解读？",
    "answer": [
      "---注意：切勿过分相信AI解读！---",
      "AI 越强，解读通常越可靠。我自己用下来，推荐：",
      "· 国内：DeepSeek",
      "· 国外：ChatGPT",
      "使用时打开「深度思考」和「联网搜索」，解读会更严谨。"
    ]
  },
  {
    "question": "「往昔」的记录保存在哪里？",
    "answer": "记录只保存在本机（微信或浏览器的本地缓存）。清除缓存或更换设备后，记录会丢失，重要的结果请及时导出。"
  },
  {
    "question": "什么是 PBC？",
    "answer": [
      "PBC（PBCode，卦码）是一卦的编号，一行字母和数字，开头是 PB1。下面这条是一个示例（水天需，带一句问事和「事业」标签），复制后在往昔「⋯」里选「从剪贴板导入」，就能看到这一卦：",
      "---",
      "PB100-0G208-5WTTY-9C8D0-C1GC0-8380P-YF95T-WJZ8Q-VXWKB-K9DC7-9M6WY-F6XEX-2ZSKS-CHN3J-BH2Q7-QAZYZ-F4CX2-1VVSC-GMVMT-3EQ5H-2MM20-82Y2Q-JZ4",
      "---",
      "· 记什么：占法、起卦时间、所报的数，以及你记下的问事和标签。盘面不存在码里，导入时按这些重新排出，所以同一个码在哪里打开都是同一卦。",
      "· 怎么拿到：结果页右上角「⋯」里的「复制 PBC」；往昔「⋯」里的「复制全部 PBC」，或「导出全部记录」存成一个 txt，每行一条。",
      "· 怎么导回：复制 PBC 后，在往昔「⋯」里选「从剪贴板导入」，一次可以导入多条；往昔里已有的同一卦不会重复。",
      "· 用来做什么：发给别人，对方导入后看到的是同一卦；也可以当备份，清缓存或换设备前先导出。"
    ]
  }
]

module.exports = FAQ_DATA

}
defs["utils/liuren-display.js"] = function (module, exports, require) {
const { makeGanzhiParts, elementTextClass, yinYangClass } = require('./elements.js')

function makeLiurenParts(text, options = {}) {
  return makeGanzhiParts(text).map((part) => {
    if (options.emptyPrefix && part.text === '空') {
      return Object.assign({}, part, { className: 'lr-empty-mark' })
    }
    return part
  })
}

function buildLiurenDisplayData(result) {
  const lr = result.liuren
  const cal = result.calendar

  const ganzhiText = cal.ganzhi.replace(/[年月日时]/g, '')
  const liurenGanzhiParts = makeLiurenParts(ganzhiText)
  const liurenPillars = ganzhiText.split(/\s+/).filter(Boolean).map((pillar) => makeLiurenParts(pillar))

  const liurenLessonsReversed = (lr.fourLessons || []).slice().reverse().map((item) =>
    Object.assign({}, item, {
      upperParts: makeLiurenParts(item.upper),
      lowerDisplay: item.subject || item.lower,
      lowerParts: makeLiurenParts(item.subject || item.lower),
      upperColorClass: elementTextClass(item.upperElement),
      lowerColorClass: elementTextClass(item.lowerElement),
    })
  )

  const liurenThreeTransmissions = (lr.threeTransmissions || []).map((item) =>
    Object.assign({}, item, {
      displayParts: makeLiurenParts(item.display, { emptyPrefix: item.isEmpty }),
      colorClass: item.isEmpty ? 'lr-tc-empty' : elementTextClass(item.element),
    })
  )

  const liurenCourseTypesStr = (lr.courseTypes || []).join(' / ') || '未识别'
  const generals = lr.twelveGenerals || []
  const byEarth = {}
  generals.forEach((item) => { byEarth[item.earth] = item })

  const gridPos = {
    巳: [1, 1], 午: [2, 1], 未: [3, 1], 申: [4, 1],
    辰: [1, 2], 酉: [4, 2],
    卯: [1, 3], 戌: [4, 3],
    寅: [1, 4], 丑: [2, 4], 子: [3, 4], 亥: [4, 4],
  }
  const cellOrder = ['巳', '午', '未', '申', '辰', '酉', '卯', '戌', '寅', '丑', '子', '亥']

  const liurenPlateItems = [{
    isCenter: true,
    gridStyle: 'grid-column-start:2;grid-column-end:4;grid-row-start:2;grid-row-end:4;',
    centerText: lr.monthGeneral + '临' + lr.hourBranch,
    centerParts: makeLiurenParts(lr.monthGeneral + '临' + lr.hourBranch),
  }]

  cellOrder.forEach((earth) => {
    const item = byEarth[earth] || { earth, heaven: '', general: '', heavenElement: '' }
    const pos = gridPos[earth]
    liurenPlateItems.push(Object.assign({}, item, {
      isCenter: false,
      gridStyle: 'grid-column-start:' + pos[0] + ';grid-row-start:' + pos[1] + ';',
      // 天盘的字也标阴阳（地支按第一个藏干）
      heavenColorClass: `${elementTextClass(item.heavenElement)} ${yinYangClass(item.heaven)}`.trim(),
    }))
  })

  return {
    liurenGanzhiParts,
    liurenPillars,
    liurenLessonsReversed,
    liurenThreeTransmissions,
    liurenCourseTypesStr,
    liurenPlateItems,
  }
}

module.exports = { buildLiurenDisplayData }

}
defs["utils/elements.js"] = function (module, exports, require) {
const { HEXAGRAMS_DATA } = require('../data/hexagrams.js')

const HEX_DATA = HEXAGRAMS_DATA
const ZHI_ELEMENTS = HEX_DATA.dizhi
const GANZHI_ELEMENTS = Object.assign({}, HEX_DATA.tiangan, HEX_DATA.dizhi)

const ELEMENT_LINE_CLASS = {
  金: 'line-gold',
  木: 'line-wood',
  水: 'line-water',
  火: 'line-fire',
  土: 'line-earth',
}

const ELEMENT_TEXT_CLASS = {
  金: 'gz-gold',
  木: 'gz-wood',
  水: 'gz-water',
  火: 'gz-fire',
  土: 'gz-earth',
}

function elementLineClass(element) {
  return ELEMENT_LINE_CLASS[element] || 'line-earth'
}

function elementTextClass(element) {
  return ELEMENT_TEXT_CLASS[element] || 'gz-plain'
}

// 阴阳：天干按本身；地支看它的第一个藏干（本气），如子藏癸为阴、亥藏壬为阳。圆点的外圈阳白阴黑
const YANG_CHARS = '甲丙戊庚壬寅辰巳申戌亥'
const YIN_CHARS = '乙丁己辛癸子丑卯午未酉'

function yinYangClass(char) {
  if (YANG_CHARS.indexOf(char) >= 0) return 'gz-yang'
  if (YIN_CHARS.indexOf(char) >= 0) return 'gz-yin'
  return ''
}

function makeGanzhiParts(ganzhiText) {
  return String(ganzhiText || '').split('').map((char, index) => {
    const element = GANZHI_ELEMENTS[char]
    const yy = yinYangClass(char)
    return {
      key: `gz-${index}`,
      text: char,
      className: yy ? `${elementTextClass(element)} ${yy}` : elementTextClass(element),
    }
  })
}

module.exports = {
  ZHI_ELEMENTS,
  GANZHI_ELEMENTS,
  ELEMENT_LINE_CLASS,
  ELEMENT_TEXT_CLASS,
  elementLineClass,
  elementTextClass,
  yinYangClass,
  makeGanzhiParts,
}

}
defs["data/hexagrams.js"] = function (module, exports, require) {
module.exports = { HEXAGRAMS_DATA: {"trigrams":{"1":{"name":"乾","symbol":"☰","element":"金","nature":"天","yao":[1,1,1]},"2":{"name":"兑","symbol":"☱","element":"金","nature":"泽","yao":[1,1,0]},"3":{"name":"离","symbol":"☲","element":"火","nature":"火","yao":[1,0,1]},"4":{"name":"震","symbol":"☳","element":"木","nature":"雷","yao":[1,0,0]},"5":{"name":"巽","symbol":"☴","element":"木","nature":"风","yao":[0,1,1]},"6":{"name":"坎","symbol":"☵","element":"水","nature":"水","yao":[0,1,0]},"7":{"name":"艮","symbol":"☶","element":"土","nature":"山","yao":[0,0,1]},"8":{"name":"坤","symbol":"☷","element":"土","nature":"地","yao":[0,0,0]}},"tiangan":{"甲":"木","乙":"木","丙":"火","丁":"火","戊":"土","己":"土","庚":"金","辛":"金","壬":"水","癸":"水"},"dizhi":{"子":"水","丑":"土","寅":"木","卯":"木","辰":"土","巳":"火","午":"火","未":"土","申":"金","酉":"金","戌":"土","亥":"水"},"wuxing":{"sheng":{"金":"水","水":"木","木":"火","火":"土","土":"金"},"ke":{"金":"木","木":"土","土":"水","水":"火","火":"金"},"colors":{"金":"\u001b[93m","木":"\u001b[92m","水":"\u001b[94m","火":"\u001b[91m","土":"\u001b[33m"}},"hexagrams":{"1-1":{"name":"乾为天","number":1},"1-2":{"name":"天泽履","number":10},"1-3":{"name":"天火同人","number":13},"1-4":{"name":"天雷无妄","number":25},"1-5":{"name":"天风姤","number":44},"1-6":{"name":"天水讼","number":6},"1-7":{"name":"天山遁","number":33},"1-8":{"name":"天地否","number":12},"2-1":{"name":"泽天夬","number":43},"2-2":{"name":"兑为泽","number":58},"2-3":{"name":"泽火革","number":49},"2-4":{"name":"泽雷随","number":17},"2-5":{"name":"泽风大过","number":28},"2-6":{"name":"泽水困","number":47},"2-7":{"name":"泽山咸","number":31},"2-8":{"name":"泽地萃","number":45},"3-1":{"name":"火天大有","number":14},"3-2":{"name":"火泽睽","number":38},"3-3":{"name":"离为火","number":30},"3-4":{"name":"火雷噬嗑","number":21},"3-5":{"name":"火风鼎","number":50},"3-6":{"name":"火水未济","number":64},"3-7":{"name":"火山旅","number":56},"3-8":{"name":"火地晋","number":35},"4-1":{"name":"雷天大壮","number":34},"4-2":{"name":"雷泽归妹","number":54},"4-3":{"name":"雷火丰","number":55},"4-4":{"name":"震为雷","number":51},"4-5":{"name":"雷风恒","number":32},"4-6":{"name":"雷水解","number":40},"4-7":{"name":"雷山小过","number":62},"4-8":{"name":"雷地豫","number":16},"5-1":{"name":"风天小畜","number":9},"5-2":{"name":"风泽中孚","number":61},"5-3":{"name":"风火家人","number":37},"5-4":{"name":"风雷益","number":42},"5-5":{"name":"巽为风","number":57},"5-6":{"name":"风水涣","number":59},"5-7":{"name":"风山渐","number":53},"5-8":{"name":"风地观","number":20},"6-1":{"name":"水天需","number":5},"6-2":{"name":"水泽节","number":60},"6-3":{"name":"水火既济","number":63},"6-4":{"name":"水雷屯","number":3},"6-5":{"name":"水风井","number":48},"6-6":{"name":"坎为水","number":29},"6-7":{"name":"水山蹇","number":39},"6-8":{"name":"水地比","number":8},"7-1":{"name":"山天大畜","number":26},"7-2":{"name":"山泽损","number":41},"7-3":{"name":"山火贲","number":22},"7-4":{"name":"山雷颐","number":27},"7-5":{"name":"山风蛊","number":18},"7-6":{"name":"山水蒙","number":4},"7-7":{"name":"艮为山","number":52},"7-8":{"name":"山地剥","number":23},"8-1":{"name":"地天泰","number":11},"8-2":{"name":"地泽临","number":19},"8-3":{"name":"地火明夷","number":36},"8-4":{"name":"地雷复","number":24},"8-5":{"name":"地风升","number":46},"8-6":{"name":"地水师","number":7},"8-7":{"name":"地山谦","number":15},"8-8":{"name":"坤为地","number":2}}} }

}
defs["utils/share.js"] = function (module, exports, require) {
const SHARE_FLAG = '1'

const INDEX_PATH = '/pages/index/index'

function encodeShare(value) {
  return encodeURIComponent(value == null ? '' : String(value))
}

function decodeShare(value) {
  try { return decodeURIComponent(value || '') } catch (e) { return value || '' }
}

function buildSharePath(params) {
  const safeParams = params || {}
  const query = Object.keys(safeParams)
    .filter(key => safeParams[key] !== undefined && safeParams[key] !== null && safeParams[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeShare(safeParams[key])}`)
    .join('&')
  return `${INDEX_PATH}${query ? '?' + query : ''}`
}

function parseShareNumbers(value) {
  return String(value || '').split(/[,.]/).map(Number).filter(n => Number.isFinite(n))
}

function parseShareOverrides(options, branches) {
  const zhi = branches || []
  const mg = decodeShare(options && options.mg)
  const hb = decodeShare(options && options.hb)
  const nm = decodeShare(options && options.nm)
  return {
    monthGeneral: zhi.indexOf(mg) >= 0 ? mg : null,
    hourBranch: zhi.indexOf(hb) >= 0 ? hb : null,
    nobleMode: nm === 'day' || nm === 'night' ? nm : null,
  }
}

module.exports = {
  SHARE_FLAG,
  INDEX_PATH,
  encodeShare,
  decodeShare,
  buildSharePath,
  parseShareNumbers,
  parseShareOverrides,
}

}
defs["utils/season-share.js"] = function (module, exports, require) {
// 时令分享图：与 iOS 版 SeasonShareCard 同一版式。固定宽度 380，按 3 倍分辨率绘制。
// 跟随系统外观：深色模式下出深色底、浅色字的图（model.dark），配色与页面的深色模式一致。
// 只负责在 Canvas 2D 上画，取图和分享在页面里做。

const WIDTH = 380
const PAD = 30
// 宋体字按字形轮廓画出来（见 canvas-text.js），不依赖画布上的字体注册
const { setFont, measureText, fillText, inkBox } = require('./canvas-text.js')
const shareCode = require('./share-code.js')

const PALETTES = {
  light: {
    paper: '#F5F4F1', ink: '#121211', subtle: '#7C7B76', hairline: '#E3E1DB',
    glass: 'rgba(255,255,255,0.58)', glassEdge: 'rgba(255,255,255,0.85)', shadow: 'rgba(18,18,17,0.07)',
    gold: '#B3903F', wood: '#5E8C6A', water: '#4E7A9B', fire: '#C25B45', earth: '#8F7658',
  },
  dark: {
    paper: '#0E0E0D', ink: '#F2F1EE', subtle: '#8D8C87', hairline: '#2B2B29',
    glass: 'rgba(34,34,32,0.58)', glassEdge: 'rgba(255,255,255,0.08)', shadow: 'rgba(0,0,0,0.3)',
    gold: '#D0B06B', wood: '#8DBB99', water: '#82AACB', fire: '#E3806A', earth: '#B59C7C',
  },
}

// 当前配色。两张图的绘制代码都直接读这两个对象，画之前用 usePalette 切换
const COLORS = {}
const ELEMENT_COLORS = {}

function usePalette(dark) {
  const p = dark ? PALETTES.dark : PALETTES.light
  Object.assign(COLORS, {
    paper: p.paper, ink: p.ink, subtle: p.subtle, hairline: p.hairline,
    glass: p.glass, glassEdge: p.glassEdge, shadow: p.shadow, dark: !!dark,
  })
  Object.assign(ELEMENT_COLORS, {
    'gz-gold': p.gold, 'gz-wood': p.wood, 'gz-water': p.water, 'gz-fire': p.fire, 'gz-earth': p.earth,
  })
}
usePalette(false)

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

// 底色 + 几团很淡的主题色光晕（对应 iOS 的 MeshGradient）。分享图和结果导出图共用，背景始终一致。
// 默认黑色主题下用黑色晕染会显得脏，改用与页面背景游光相同的几种浅色
// 与页面背景同一组游光（位置、大小照 index.wxss 的 .light-0..4：直径 130vw 的圆、边缘渐隐），
// glows 是五团游光的颜色（utils/ambient.js）。没有传 glows 时用下面的旧画法
function drawAmbient(ctx, fw, fh, glows) {
  const vw = fw / 100
  const vh = fh / 100
  const r = 65 * vw
  const centers = [
    [10 * vw, 35 * vw],
    [fw - 5 * vw, 20 * vh + 65 * vw],
    [25 * vw, fh - 25 * vw],
    [fw - 20 * vw, fh - 10 * vh - 65 * vw],
    [65 * vw, 35 * vh + 65 * vw],
  ]
  centers.forEach(([x, y], i) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, glows[i])
    g.addColorStop(1, glows[i].replace(/[\d.]+\)$/, '0)'))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, fw, fh)
  })
}

function drawBackdrop(ctx, fw, fh, accent, glows) {
  ctx.fillStyle = COLORS.paper
  ctx.fillRect(0, 0, fw, fh)
  if (glows && glows.length >= 5) { drawAmbient(ctx, fw, fh, glows); return }
  // 光晕大小按宽度算：长图不会被整片染色，只在上、中、下几处带一点颜色
  const glow = (gx, gy, r, a, tint = accent) => {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r)
    g.addColorStop(0, rgba(tint, a))
    g.addColorStop(1, rgba(tint, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, fw, fh)
  }
  // 深色底上光晕要更淡，与页面深色模式的游光浓度（16%，浅色为 30%）同比例
  const k = COLORS.dark ? 0.55 : 1
  if (accent.toUpperCase() === PALETTES.light.ink || accent.toUpperCase() === PALETTES.dark.ink) {
    // 浓度与页面背景游光相同，只是淡淡一层
    glow(fw, 0, fw * 0.8, 0.3 * k, '#C7E4FF')
    glow(fw * 0.62, fh * 0.45, fw * 0.65, 0.24 * k, '#E3C7FF')
    glow(0, fh, fw * 0.75, 0.3 * k, '#FFE6C7')
  } else {
    glow(fw, 0, fw * 0.7, 0.08 * (COLORS.dark ? 1.4 : 1))
    glow(fw * 0.62, fh * 0.45, fw * 0.55, 0.12 * (COLORS.dark ? 1.4 : 1))
    glow(0, fh, fw * 0.6, 0.06 * (COLORS.dark ? 1.4 : 1))
  }
}

// 一张卡片：与页面上的玻璃卡片同一样式——半透明白底、细白边、一层很淡的投影、大圆角
function drawPanel(ctx, x, y, w, h, r = 20) {
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }
  ctx.save()
  ctx.shadowColor = COLORS.shadow
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = COLORS.glass
  path()
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = COLORS.glassEdge
  ctx.lineWidth = 0.8
  path()
  ctx.stroke()
  ctx.restore()
}

// 宽字距的小标签：逐字绘制，字距 tracking
function drawTracked(ctx, text, x, y, tracking, align = 'left') {
  const chars = String(text).split('')
  const widths = chars.map(c => measureText(ctx, c))
  const total = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1)
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x
  if (align === 'center') {
    // 居中按首字墨迹左边到末字墨迹右边（tests/poster-geometry.cjs 把关）
    const k0 = inkBox(ctx, chars[0]), k1 = inkBox(ctx, chars[chars.length - 1])
    if (k0 && k1) cx = x - (k0.l + total - widths[widths.length - 1] + k1.r) / 2
  }
  ctx.textAlign = 'left'
  chars.forEach((c, i) => {
    fillText(ctx, c, cx, y)
    cx += widths[i] + tracking
  })
  return total
}

// 五行标记，与页面同样画法：圆点阳实心、阴空心（r 是圆点半径）；
// 爻线按所标字的字号 size 定比例（与页面一致）：长 0.64 字、粗 0.24 字，圆头，阴爻两截各 43%、断口 14%。
// vertical 用于行内小标，竖着画
function drawMark(ctx, cx, cy, r, color, yin, elementStyle, vertical = false, size = r / 0.16) {
  ctx.fillStyle = color
  if (elementStyle === 'line') {
    const len = size * 0.64, th = size * 0.24, start = (vertical ? cy : cx) - len / 2
    const seg = (from, l) => {
      if (vertical) pill(ctx, cx - th / 2, from, th, l)
      else pill(ctx, from, cy - th / 2, l, th)
    }
    if (yin) { seg(start, len * 0.43); seg(start + len * 0.57, len * 0.43) } else seg(start, len)
    return
  }
  ctx.beginPath()
  if (yin) {
    const lw = Math.max(1.2, r * 0.45)
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.arc(cx, cy, r - lw / 2, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

// 圆头矩形（两端半圆），填当前 fillStyle
function pill(ctx, x, y, w, h) {
  const r = Math.min(w, h) / 2
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
  ctx.fill()
}

// 干支部件的类名形如“gz-fire gz-yin”：前一半是五行，后一半是阴阳
function markOf(className) {
  const names = String(className || '').split(' ')
  return { tone: ELEMENT_COLORS[names[0]], yin: names.indexOf('gz-yin') >= 0 }
}

const hasMark = (elementStyle) => elementStyle === 'dot' || elementStyle === 'line'

// 一柱干支：每个字下面一枚五行标记（圆点或爻线，按设置；单色不画）
function drawPillar(ctx, parts, cx, top, size, elementStyle) {
  // 圆点半径约为字号的 16%，与结果导出图一致
  const dotR = size * 0.16
  setFont(ctx, size, 700)
  const gap = 2
  const widths = parts.map(p => measureText(ctx, p.text))
  const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, parts.length - 1)
  let x = cx - total / 2
  // 整柱按墨迹居中，标记对准各字的墨迹中心
  const inks = parts.map(p => inkBox(ctx, p.text))
  if (inks.every(Boolean)) x = cx - (inks[0].l + total - widths[widths.length - 1] + inks[inks.length - 1].r) / 2
  ctx.textBaseline = 'top'
  parts.forEach((p, i) => {
    const { tone, yin } = markOf(p.className)
    ctx.fillStyle = COLORS.ink
    fillText(ctx, p.text, x, top)
    if (hasMark(elementStyle) && tone) drawMark(ctx, inks[i] ? x + (inks[i].l + inks[i].r) / 2 : x + widths[i] / 2, top + size * 1.18 + dotR + 1, dotR, tone, yin, elementStyle, false, size)
    x += widths[i] + gap
  })
  return hasMark(elementStyle) ? size * 1.18 + dotR * 2 + 2 : size * 1.18
}

// 模糊字形的替身：每个字一团灰色径向渐变，下面藏干行一条更淡的
function drawVeil(ctx, cx, top, count, size) {
  const blob = (x, y, rx, ry, a) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / rx)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, rgba(COLORS.subtle, a))
    g.addColorStop(1, rgba(COLORS.subtle, 0))
    ctx.fillStyle = g
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2)
    ctx.restore()
  }
  const step = size + 2
  for (let i = 0; i < count; i++) {
    blob(cx + (i - (count - 1) / 2) * step, top + size * 0.55, size * 0.75, size * 0.7, 0.22)
  }
  blob(cx, top + size * 1.18 + 10 + 22, size * 1.1, 12, 0.1)
}

// “不看”的眼睛图标（与页面上隐去时柱时的图标一致）
function drawEyeOff(ctx, cx, cy, s) {
  ctx.save()
  ctx.strokeStyle = COLORS.subtle
  ctx.lineWidth = 1.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - s, cy)
  ctx.quadraticCurveTo(cx, cy - s * 1.15, cx + s, cy)
  ctx.quadraticCurveTo(cx, cy + s * 1.15, cx - s, cy)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - s * 0.85, cy + s * 0.85)
  ctx.lineTo(cx + s * 0.85, cy - s * 0.85)
  ctx.stroke()
  ctx.restore()
}

// 先按内容排出高度，再画
function measureHeight(model) {
  let y = PAD
  y += 14            // SEASONS 行
  y += 16 + 50       // 日期
  y += 6 + 18        // 星期、农历
  y += 22 + 2        // 短横线
  y += 30 + 110 + 14 // 四柱（放在一张卡片里，下边留 14）
  if (model.trueSolar) y += 14 + 14  // 真太阳时紧贴在四柱卡片下面
  y += (model.trueSolar ? 20 : 30) + shareCode.HEIGHT
  return y
}

// 转发卡片的图片按 5:4 显示，其他比例会被裁掉；这里给出能完整放下卡片的 5:4 画幅
function shareFrame(model) {
  const height = measureHeight(model)
  const width = Math.max(WIDTH, Math.ceil(height * 1.25))
  return { width, height: Math.ceil(width / 1.25) }
}

// frame：整张画布的尺寸。比卡片宽时内容居中，底色和光晕铺满整张画布，不会出现接缝
function drawSeasonCard(ctx, model, frame) {
  usePalette(model.dark)
  const height = measureHeight(model)
  const accent = model.accent
  const fw = frame ? frame.width : WIDTH
  const fh = frame ? frame.height : height

  drawBackdrop(ctx, fw, fh, accent, model.glows)

  ctx.save()
  ctx.translate((fw - WIDTH) / 2, (fh - height) / 2)
  let y = PAD
  ctx.textBaseline = 'top'

  setFont(ctx, 10, 700)
  // 文字一律墨色或灰色；主题色只给短横线、五行圆点这类图形
  ctx.fillStyle = COLORS.subtle
  drawTracked(ctx, '时令 · SEASONS', PAD, y + 2, 2)
  setFont(ctx, 11, 500)
  ctx.fillStyle = COLORS.subtle
  ctx.textAlign = 'right'
  fillText(ctx, model.termLine, WIDTH - PAD, y + 1)
  ctx.textAlign = 'left'
  y += 14

  y += 16
  setFont(ctx, 42, 700)
  ctx.fillStyle = COLORS.ink
  fillText(ctx, model.dateText, PAD, y)
  y += 50

  y += 6
  setFont(ctx, 14)
  ctx.fillStyle = COLORS.subtle
  fillText(ctx, model.subtitle, PAD, y)
  y += 18

  y += 22
  ctx.fillStyle = rgba(accent, 0.75)
  ctx.fillRect(PAD, y, 32, 2)
  y += 2

  // 四柱：放在一张卡片里，细线分栏
  y += 30
  drawPanel(ctx, PAD - 12, y - 14, WIDTH - PAD * 2 + 24, 110 + 28)
  const colW = (WIDTH - PAD * 2) / 4
  model.pillars.forEach((p, i) => {
    const cx = PAD + colW * i + colW / 2
    if (i > 0) {
      ctx.fillStyle = COLORS.hairline
      ctx.fillRect(PAD + colW * i, y + 4, 0.5, 104)
    }
    setFont(ctx, 10, 500)
    ctx.fillStyle = COLORS.subtle
    ctx.textAlign = 'center'
    fillText(ctx, p.label, cx, y)
    ctx.textAlign = 'left'

    const glyphTop = y + 12 + 12
    if (p.hidden) {
      // 隐去时柱：不画真实的字（手机画布不支持 ctx.filter 模糊，画了就能看清），
      // 用几团柔和的灰色光晕代替模糊后的字形，再盖一枚“不看”图标
      drawVeil(ctx, cx, glyphTop, p.parts.length, 32)
      drawEyeOff(ctx, cx, glyphTop + 34, 10)
      return
    }
    const used = drawPillar(ctx, p.parts, cx, glyphTop, 32, model.elementStyle)
    setFont(ctx, 15, 500)
    ctx.fillStyle = COLORS.subtle
    ctx.textAlign = 'center'
    drawTracked(ctx, p.stems, cx, glyphTop + used + 12, 6, 'center')
  })
  y += 110 + 14

  if (model.trueSolar) {
    y += 14
    setFont(ctx, 12)
    ctx.fillStyle = COLORS.subtle
    fillText(ctx, model.trueSolar, PAD, y)
    y += 14
  }

  // 品牌与小程序码同组排列，保持与结果图一致。
  y += model.trueSolar ? 20 : 30
  shareCode.drawFooter(ctx, WIDTH, y, model.shareCode, model.dark)
  ctx.restore()

  return height
}

module.exports = {
  PALETTES, WIDTH, measureHeight, shareFrame, drawSeasonCard, drawBackdrop, drawPanel, drawVeil, drawEyeOff, usePalette, COLORS, ELEMENT_COLORS, drawMark, markOf, hasMark }

}
defs["utils/result-share.js"] = function (module, exports, require) {
// 起卦结果导出图：与 iOS 版 ResultShareCard 同一套内容——结果 + 备注 / 问事 + 落款。
// 版式与时令分享图一致：大标题 + 短线，细线分栏。
// 梅花宽 740、六壬宽 600，都排成双栏，图片接近方形，不会过长。
// 大标题直接排在背景上，其余各块内容各放在一张玻璃卡片里（与页面上的卡片同一样式）。
// 跟随系统外观深浅，按 3 倍分辨率绘制。先“空画”一遍量出高度，再真正画。

const MEIHUA_WIDTH = 740
// 没有结论与应期时（小程序暂不出这两块，见 utils/features.js）只剩左栏：改成单栏窄图，免得右边空一大块
const MEIHUA_SOLO_WIDTH = 420
const COL_GAP = 14
const LIUREN_WIDTH = 600
// 小六壬内容少，画幅收窄，分事两两并排，免得两侧大片留白（2026-12-10 由 480 收到 400）
const XLR_WIDTH = 400
const INSET = 24
// 宋体字按字形轮廓画出来，见 canvas-text.js
const SERIF = 'serif-canvas'
// 备注、问事是用户自己写的字，内嵌字体不一定有，用系统字体

// 配色与时令分享图共用，随 model.dark 切换深浅
const { drawBackdrop, drawPanel, drawVeil, drawEyeOff, usePalette, COLORS: C, ELEMENT_COLORS, drawMark, markOf, hasMark } = require('./season-share.js')
const { yinYangClass } = require('./elements.js')
const { setFont, measureText, fillText, coversText, inkBox } = require('./canvas-text.js')
const shareCode = require('./share-code.js')
const { drawPlot } = require('./yq-plot.js')

const ELEMENT_CLASS = { 金: 'gz-gold', 木: 'gz-wood', 水: 'gz-water', 火: 'gz-fire', 土: 'gz-earth' }

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// 画笔：dry 为 true 时只量尺寸不落墨，用来先算出整张图的高度
class Painter {
  constructor(ctx, dry, model) {
    this.ctx = ctx
    this.shareCode = model.shareCode
    this.dark = model.dark
    this.dry = dry
    this.accent = model.accent
    // 文字一律墨色或灰色（与页面同一规则）；主题色只给圆点、短横线这类图形
    this.style = model.elementStyle
  }

  font(size, weight = 400, family = SERIF) {
    setFont(this.ctx, size, weight, family === SERIF ? undefined : family)
  }

  width(text) { return measureText(this.ctx, String(text)) }

  // 当前字号下这段字的墨迹外框（相对左上起点）；走系统字体时为 null。居中一律按墨迹，不按字宽（tests/poster-geometry.cjs 把关）
  ink(text) { return inkBox(this.ctx, String(text)) }

  text(str, x, y, { size = 14, weight = 400, color = C.ink, align = 'left', family = SERIF } = {}) {
    this.font(size, weight, family)
    const w = this.width(str)
    if (!this.dry) {
      this.ctx.fillStyle = color
      this.ctx.textBaseline = 'top'
      this.ctx.textAlign = 'left'
      const k = align === 'center' ? this.ink(str) : null
      const sx = align === 'right' ? x - w : align === 'center' ? (k ? x - (k.l + k.r) / 2 : x - w / 2) : x
      fillText(this.ctx, String(str), sx, y)
    }
    return w
  }

  // 一行里大小不同的字按竖直中心对齐：midY 是这一行的中线（字形中心约在字号一半处）
  // 按墨迹的上下中心对齐（宋体字墨迹偏下，按字号一半估会低一两个像素）；量不到墨迹时退回字号一半
  textMid(str, x, midY, opts = {}) {
    const size = opts.size || 14
    this.font(size, opts.weight || 400, opts.family || SERIF)
    const k = this.ink(str)
    return this.text(str, x, k ? midY - (k.t + k.b) / 2 : midY - size / 2, opts)
  }

  // 宽字距小标签
  eyebrow(str, x, y, { color = C.subtle, weight = 600, align = 'left', size = 10 } = {}) {
    this.font(size, weight)
    const chars = String(str).split('')
    const ws = chars.map(c => this.width(c))
    const total = ws.reduce((a, b) => a + b, 0) + 2 * Math.max(0, chars.length - 1)
    let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x
    if (align === 'center') {
      // 居中按首字墨迹左边到末字墨迹右边
      const k0 = this.ink(chars[0]), k1 = this.ink(chars[chars.length - 1])
      if (k0 && k1) cx = x - (k0.l + total - ws[ws.length - 1] + k1.r) / 2
    }
    if (!this.dry) {
      this.ctx.fillStyle = color
      this.ctx.textBaseline = 'top'
      this.ctx.textAlign = 'left'
      chars.forEach((c, i) => { fillText(this.ctx, c, cx, y); cx += ws[i] + 2 })
    }
    return total
  }

  rect(x, y, w, h, color) {
    if (this.dry) return
    this.ctx.fillStyle = color
    this.ctx.fillRect(x, y, w, h)
  }

  dot(cx, cy, r, color) {
    if (this.dry) return
    this.ctx.fillStyle = color
    this.ctx.beginPath()
    this.ctx.arc(cx, cy, r, 0, Math.PI * 2)
    this.ctx.fill()
  }

  panel(x, y, w, h) {
    if (!this.dry) drawPanel(this.ctx, x, y, w, h)
  }

  roundRect(x, y, w, h, r, color) {
    if (this.dry) return
    const ctx = this.ctx
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
    ctx.fill()
  }

  // 一组干支（或单字）：字下一枚五行标记（圆点或爻线，带阴阳），单色不画。返回占用高度
  glyphs(parts, cx, top, size, { muted = false, dotRatio = DOT_RATIO } = {}) {
    this.font(size, 700)
    const gap = 2
    const ws = parts.map(p => this.width(p.text))
    const total = ws.reduce((a, b) => a + b, 0) + gap * Math.max(0, parts.length - 1)
    let x = cx - total / 2
    // 整组按墨迹居中：首字墨迹左边到末字墨迹右边的中点落在 cx 上
    const inks = parts.map(p => this.ink(p.text))
    if (inks.every(Boolean)) x = cx - (inks[0].l + total - ws[ws.length - 1] + inks[inks.length - 1].r) / 2
    // 圆点半径约为字号的 16%（直径约三成二，与页面上的比例接近；页面约四成，图片里字排得更密，稍小一点）
    const dotR = Math.max(2.4, size * dotRatio)
    parts.forEach((p, i) => {
      const { tone, yin } = markOf(p.className)
      const color = muted ? rgba(C.subtle, 0.6) : C.ink
      if (!this.dry) {
        this.ctx.fillStyle = color
        this.ctx.textBaseline = 'top'
        this.ctx.textAlign = 'left'
        fillText(this.ctx, p.text, x, top)
      }
      // 标记对准这个字的墨迹中心
      const mx = inks[i] ? x + (inks[i].l + inks[i].r) / 2 : x + ws[i] / 2
      if (hasMark(this.style) && tone && !muted && !this.dry) drawMark(this.ctx, mx, top + size * 1.2 + dotR + 1, dotR, tone, yin, this.style, false, size)
      x += ws[i] + gap
    })
    return size * 1.2 + (hasMark(this.style) ? dotR * 2 + 3 : 0)
  }

  // 行内五行小标：字 + 右侧标记；字是一个干支时也标阴阳。标记中心对齐字的墨迹中心
  // （以前按字号的 0.49 估，实际墨迹中心在约 0.62 处，标记偏高两三个像素，2026-12-11 改为实量）
  tag(text, element, x, y, size) {
    const tone = ELEMENT_COLORS[ELEMENT_CLASS[element]]
    const yin = yinYangClass(text) === 'gz-yin'
    this.font(size, 500)
    const k = this.ink(text)
    const my = y + (k ? (k.t + k.b) / 2 : size * 0.62)
    if (this.style === 'line') {
      // 爻线竖着画在字的左边
      const markW = size * 0.24
      if (tone && !this.dry) drawMark(this.ctx, x + markW / 2, my, 0, tone, yin, 'line', true, size)
      const w = this.text(text, x + markW + 3, y, { size, weight: 500, color: C.ink })
      return w + (tone ? markW + 3 : 0) + 3
    }
    const w = this.text(text, x, y, { size, weight: 500, color: C.ink })
    if (this.style === 'dot' && tone && !this.dry) drawMark(this.ctx, x + w + 6, my, 3, tone, yin, 'dot', true)
    return w + (this.style === 'dot' ? 12 : 0)
  }

  // tag() 占的宽度（不画）
  tagWidth(text, size) {
    this.font(size, 500)
    const w = this.width(text)
    return this.style === 'line' ? w + size * 0.24 + 6 : this.style === 'dot' ? w + 12 : w
  }

  // 文字自动换行（逐字断行），返回占用高度
  wrap(str, x, y, maxW, { size = 16, lineHeight = 1.6, color = C.ink, family = SERIF } = {}) {
    // 整段有缺字形的字（用户写的问事、备注）就整段用系统衬线体，免得同一段里有的行是宋体字形、有的行是系统字
    if (family === SERIF && !coversText(400, str)) family = '"PBlossomSerif", serif'
    this.font(size, 400, family)
    const lines = []
    String(str).split('\n').forEach((para) => {
      let line = ''
      for (const ch of para) {
        if (line && this.width(line + ch) > maxW) { lines.push(line); line = ch } else line += ch
      }
      lines.push(line)
    })
    lines.forEach((l, i) => this.text(l, x, y + i * size * lineHeight, { size, color, family }))
    return lines.length * size * lineHeight
  }
}

// 只量高度，不画
function heightOf(p, fn) {
  const dry = p.dry
  p.dry = true
  const h = fn()
  p.dry = dry
  return h
}

// 卡片：先空画量出内容高度，画卡片，再在卡片里画内容。fn(top) 在 top 处画内容并返回内容高度；
// minH 让卡片至少这么高（内容在卡片里上下居中）。返回卡片高度
const PANEL_PAD = 18
const DOT_RATIO = 0.16
const CARD_GAP = 14
function box(p, x, y, w, fn, minH = 0, alignTop = false) {
  const contentH = heightOf(p, () => fn(y + PANEL_PAD))
  const h = Math.max(contentH + PANEL_PAD * 2, minH)
  p.panel(x, y, w, h)
  fn(alignTop ? y + PANEL_PAD : y + (h - contentH) / 2)
  return h
}

// 细线
function rule(p, x, y, w) {
  p.rect(x, y, w, 0.5, C.hairline)
}

// 大标题 + 副标题 + 一小段主题色短线（与时令分享图的日期区一致）
function hero(p, x, y, w, title, subtitle) {
  p.text(title, x, y, { size: 40, weight: 700, color: C.ink })
  let h = 50
  if (subtitle) {
    h += 6
    h += p.wrap(subtitle, x, y + h, w, { size: 14, lineHeight: 1.5, color: C.subtle, family: SERIF })
  }
  h += 20
  p.rect(x, y + h, 32, 2, rgba(p.accent, 0.75))
  return h + 2
}

// 小节标题：主题色小标题 + 右侧宽字距英文
// 卡片小标题：与梅花的“结论 · VERDICT”“应期 · TIMING”同一写法（2026-12-10 统一）
const HEAD_H = 12 + 14
function heading(p, x, y, w, title, caption) {
  p.eyebrow(`${title} · ${caption}`, x, y)
  return HEAD_H
}

// 四柱：细线分栏（与时令分享图一致）
function pillarsRow(p, pillars, x, y, w, size = 28) {
  const colW = w / pillars.length
  let h = 0
  pillars.forEach((parts, i) => {
    const cx = x + colW * i + colW / 2
    p.text(['年', '月', '日', '时'][i], cx, y, { size: 10, weight: 500, color: C.subtle, align: 'center' })
    h = Math.max(h, 12 + 10 + p.glyphs(parts, cx, y + 22, size))
  })
  for (let i = 1; i < pillars.length; i++) p.rect(x + colW * i, y + 4, 0.5, h - 4, C.hairline)
  return h
}

// 顶行：与时令分享图一致——左边宽字距小标签，右边时间
// 细线胶囊小标签（生克、用户标签共用），返回宽度
// filled：用户标签（感情、学业…）画成墨色实底纸色字，与页面的 kind-tag 一致；其余小标签仍是细边框
function pillTag(p, str, px, mid, size = 11, filled = false) {
  p.font(size, 400)
  const tw = p.width(str) + size + 1, h = size + 5, r = h / 2, top = mid - h / 2
  if (!p.dry) {
    p.ctx.save()
    p.ctx.beginPath()
    p.ctx.moveTo(px + r, top); p.ctx.arcTo(px + tw, top, px + tw, top + h, r); p.ctx.arcTo(px + tw, top + h, px, top + h, r)
    p.ctx.arcTo(px, top + h, px, top, r); p.ctx.arcTo(px, top, px + tw, top, r); p.ctx.closePath()
    if (filled) { p.ctx.fillStyle = C.ink; p.ctx.fill() }
    else { p.ctx.strokeStyle = C.subtle; p.ctx.globalAlpha *= 0.35; p.ctx.lineWidth = 1; p.ctx.stroke() }
    p.ctx.restore()
  }
  p.textMid(str, px + (size + 1) / 2, mid, filled ? { size, color: C.paper } : { size })
  return tw
}

// 顶行：左边类型小标签，右边时间；这一卦的用户标签胶囊排在时间正下方，靠右（Xik 2026-12-09）。
// 有标签时顶行多占一行高，下面的内容跟着下移
function topLine(p, width, label, right, tags = []) {
  p.eyebrow(label, INSET + 6, INSET + 2, { color: C.subtle, weight: 700 })
  p.text(right, width - INSET - 6, INSET + 1, { size: 11, weight: 500, color: C.subtle, align: 'right' })
  if (!tags.length) return INSET + 14 + 18
  const mid = INSET + 1 + 11 + 6 + 15 / 2
  let tx = width - INSET - 6
  ;[...tags].reverse().forEach((t) => {
    p.font(10, 400)
    tx -= p.width(t) + 11
    pillTag(p, t, tx, mid, 10, true)
    tx -= 6
  })
  return mid + 15 / 2 + 14
}

// 与时令导出图共用同一组品牌与小程序码落款。
function signature(p, width, y) {
  if (!p.dry) shareCode.drawFooter(p.ctx, width, y, p.shareCode, p.dark)
  return y + shareCode.HEIGHT
}

// 问事：所问之事一段；没写时淡淡写“暂无”（梅花海报的问事固定占左栏一格，版式不随有没有问事而变）
function noteBlock(p, x, y, w, label, note) {
  p.eyebrow(label, x, y)
  const h = 12 + 12
  return h + (note ? p.wrap(note, x, y + h, w, { size: 16 }) : p.wrap('暂无', x, y + h, w, { size: 16, color: C.subtle }))
}

// ── 梅花（宽 740，双栏） ──

function hexColumn(p, card, cx, y) {
  let cy = y
  p.eyebrow(card.title, cx, cy, { color: C.ink, weight: 700, align: 'center' })
  cy += 12 + 14
  p.text(card.name, cx, cy, { size: 20, weight: 600, align: 'center' })
  cy += 26 + 16
  const barW = 52, barH = 5
  // 爻线左边只有“体”，右边是动爻圆点加“用”，右边更宽：整组往左挪 4，右边的“用”不越过栏间细线（Xik 2026-12-11）
  const lx = cx - 4
  card.lines.forEach((line, i) => {
    if (line.roleLabel === '体') p.text('体', lx - barW / 2 - 6, cy - 3.5, { size: 11, weight: 500, color: C.ink, align: 'right' })
    if (line.isYang) {
      p.roundRect(lx - barW / 2, cy, barW, barH, 2.5, C.ink)
    } else {
      const half = (barW - 8) / 2
      p.roundRect(lx - barW / 2, cy, half, barH, 2.5, C.ink)
      p.roundRect(lx + barW / 2 - half, cy, half, barH, 2.5, C.ink)
    }
    let rx = lx + barW / 2 + 5
    if (line.isChanging) { p.dot(rx + 2.5, cy + barH / 2, 2.5, p.accent); rx += 8 }
    if (line.roleLabel === '用') p.text('用', rx, cy - 3.5, { size: 11, weight: 500, color: C.ink })
    cy += barH + 8 + (i === 2 ? 4 : 0)
  })
  cy += 14 - 8
  p.text(card.relationDesc, cx, cy, { size: 17, weight: 600, color: C.ink, align: 'center' })
  return cy + 22 - y
}

// 一组“键 + 五行字”横排，居中画在 cx；items 为 [键, 五行字, 后缀(可选)]，箭头连着的写成 [键, 字, null, 变后的字]
function roleLine(p, items, cx, y, gap) {
  const keyW = (k) => { p.font(12, 400); return p.width(k) + 5 }
  const tagW = (t) => p.tagWidth(t, 16)
  const arrowW = () => { p.font(14, 400); return p.width('→') + 8 }
  const relW = (r) => { p.font(15, 500); return p.width(r) + 5 }
  const widthOf = ([k, t, rel, to]) => keyW(k) + tagW(t) + (to ? arrowW() + tagW(to) : 0) + (rel ? relW(rel) : 0)
  const total = items.reduce((a, it) => a + widthOf(it), 0) + gap * (items.length - 1)
  let x = cx - total / 2
  items.forEach(([k, t, rel, to, el, toEl]) => {
    p.text(k, x, y + 3, { size: 12, color: C.subtle }); x += keyW(k)
    x += p.tag(t, el || t, x, y, 16)
    if (to) { p.text('→', x + 2, y + 1, { size: 14, color: C.subtle }); x += arrowW(); x += p.tag(to, toEl || to, x, y, 16) }
    if (rel) { p.text(rel, x + 5, y + 1, { size: 15, weight: 500 }); x += relW(rel) }
    x += gap
  })
}

// 三栏下面一块：体卦只写一次，用卦写出本卦到变卦的变化；体互、用互紧跟其后；四令对体卦的关系两卦相同，列一次
function hexFoot(p, m, cx, y, cw) {
  const [ben, bian, hu] = m.cards
  let cy = y
  p.rect(cx + 8, cy, cw - 16, 0.5, C.hairline)
  cy += 16
  // 体、用写卦名，色条表示五行（与页面、体互用互一致）；旧数据没有卦名时退回写五行
  const nm = (c, k) => c[k + 'Name'] || c[k + 'Element']
  const yong = nm(bian, 'yong') !== nm(ben, 'yong') ? ['用', nm(ben, 'yong'), null, nm(bian, 'yong'), ben.yongElement, bian.yongElement] : ['用', nm(ben, 'yong'), null, null, ben.yongElement]
  roleLine(p, [['体', nm(ben, 'ti'), null, null, ben.tiElement], yong], cx + cw / 2, cy, 28)
  cy += 20 + 10
  // 体互、用互紧跟体用一行，与页面一致
  if (hu && hu.lingData) {
    roleLine(p, hu.lingData.map((l) => [l.label, l.zhi, l.rel, null, l.element]), cx + cw / 2, cy, 28)
    cy += 20 + 10
  }
  cy += 8
  const cellW = (cw - 16) / 4
  ben.lingData.forEach((l, i) => {
    const mid = cx + 8 + cellW * i + cellW / 2
    p.text(l.label, mid, cy, { size: 13, color: C.subtle, align: 'center' })
    p.tag(l.zhi, l.element, mid - p.tagWidth(l.zhi, 22) / 2, cy + 18, 22)
    p.text(l.rel, mid, cy + 50, { size: 15, weight: 500, align: 'center' })
  })
  cy += 50 + 18
  return cy - y
}

// 整卦结论（与页面的结论卡同一版式，Xik 2026-12-10 选定的时间线版）：分数 + 档位 + 走势胶囊，五段分数条，一句话，
// 走势曲线（分数写在点上方，下面标段名、卦名、体用），三段解读各一行，声明
// grow：右栏较矮时多出的高度，大部分让走势图长高（曲线起伏跟着变大），剩下的少量平分给各块之间，卡片不空（Xik 2026-12-10：太空）
function verdictBlock(p, c, x, y, w, grow = 0) {
  let cy = y
  p.eyebrow('结论 · VERDICT', x, cy)
  cy += 12 + 14
  const sw = p.text(c.score, x, cy, { size: 40, weight: 700 })
  p.text('/ 5', x + sw + 6, cy + 22, { size: 13, color: C.subtle })
  p.font(13, 400)
  p.text(c.grade, x + sw + 6 + p.width('/ 5') + 14, cy + 15, { size: 21, weight: 600 })
  // 走势胶囊：主题色淡底、墨色字，靠右，与档位字竖直居中
  if (c.trend) {
    p.font(12, 500)
    const tw = p.width(c.trend) + 18, th = 22, tm = cy + 15 + 11
    p.roundRect(x + w - tw, tm - th / 2, tw, th, th / 2, rgba(p.accent, 0.12))
    p.textMid(c.trend, x + w - tw / 2, tm, { size: 12, weight: 500, align: 'center' })
  }
  cy += 48 + 6
  // 五段分数条，像五根爻；最后一段按小数部分填
  const gap = 4, segW = (w - gap * 4) / 5
  for (let i = 0; i < 5; i++) {
    const sx = x + i * (segW + gap), f = Math.max(0, Math.min(1, Number(c.score) - i))
    p.roundRect(sx, cy, segW, 5, 2.5, C.hairline)
    if (f > 0) p.roundRect(sx, cy, Math.max(5, segW * f), 5, 2.5, p.accent)
  }
  const chartGrow = c.curve ? Math.min(grow, 110) : 0, sp = (grow - chartGrow) / 7
  cy += 5 + 14 + sp
  cy += p.wrap(c.text, x, cy, w, { size: 15, lineHeight: 1.6 }) + 14 + sp
  if (c.curve) {
    cy += 22 // 留出写分数的地方
    const PH = 70 + chartGrow
    const X = (q) => x + q.x * w, Y = (q) => cy + 5 + (1 - q.y) * (PH - 10) // 上下各留 5，与页面 10/140rpx 同比例
    if (!p.dry) {
      const ctx = p.ctx
      ctx.save()
      ctx.strokeStyle = rgba(C.subtle, 0.6)
      ctx.lineWidth = 1
      if (ctx.setLineDash) ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(x, cy + PH / 2); ctx.lineTo(x + w, cy + PH / 2); ctx.stroke()
      if (ctx.setLineDash) ctx.setLineDash([])
      ctx.strokeStyle = p.accent
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      c.curve.samples.forEach((q, i) => (i ? ctx.lineTo(X(q), Y(q)) : ctx.moveTo(X(q), Y(q))))
      ctx.stroke()
      c.curve.points.forEach((q) => {
        ctx.fillStyle = p.accent
        ctx.beginPath(); ctx.arc(X(q), Y(q), 4.5, 0, Math.PI * 2); ctx.fill()
      })
      ctx.restore()
    }
    // 分数写在点上方；点比相邻点明显低时写在下方，免得被曲线穿过（与页面同一规则）
    c.curve.points.forEach((q, k) => p.text(c.stages[k].scoreText, X(q), q.below ? Y(q) + 8 : Y(q) - 7 - 15, { size: 15, weight: 600, align: 'center' }))
    cy += PH + 12 + (c.curve.low ? 22 : 0)
    // 三点下方：段名 + 卦名，再下一行体用关系
    c.stages.forEach((st, k) => {
      const mid = X(c.curve.points[k])
      p.font(14, 600); const lw = p.width(st.label)
      p.font(11, 400); const nw = p.width(st.name)
      const sx = mid - (lw + 4 + nw) / 2
      p.textMid(st.label, sx, cy + 8, { size: 14, weight: 600 })
      p.textMid(st.name, sx + lw + 4, cy + 8, { size: 11, color: C.subtle })
      p.text(st.rel, mid, cy + 20, { size: 10, color: C.subtle, align: 'center' })
    })
    cy += 34 + 13 + sp
  }
  // 三段解读：一段一行，前面写段名
  p.rect(x, cy, w, 0.5, C.hairline)
  cy += 10 + sp
  c.stages.forEach((st, k) => {
    p.font(15, 600)
    const lw = p.width(st.label) + 8
    p.text(st.label, x, cy + 4, { size: 15, weight: 600 })
    cy += p.wrap(st.text, x + lw, cy + 4, w - lw, { size: 15, lineHeight: 1.6 }) + 8 + (k < 2 ? sp : 0)
  })
  cy += 6 + sp
  const notes = (c.fromBian ? ['*纯乾、纯坤无互卦，以变卦代替。'] : []).concat(['*仅供参考，请结合实际情况判断。'])
  notes.forEach((n) => { cy += p.wrap(n, x, cy, w, { size: 12, color: C.subtle }) + 2 })
  return cy - y
}

// 物象：每卦一组，左边卦（键 + 卦名，只在第一行），中间类名，右边原文（自动换行），现代引申淡色另起一行。
// 卦、类名、原文首行按同一条中线排（与页面一致）
const WX_SRC = '原文出自《梅花易数·八卦万物属类》；「今」为现代引申，仅供参考。'
function wuxiangBlock(p, wx, x, y, w) {
  let cy = y
  // 小标题与页面同一写法；图上没有切换胶囊，右边写明是哪个标签、哪一方面
  p.eyebrow('类象 · IMAGERY', x, cy)
  p.text(`${wx.tag}${wx.aspect ? ' · ' + wx.aspect : ''}`, x + w, cy - 1, { size: 11, weight: 500, color: C.subtle, align: 'right' })
  cy += 12 + 14
  const whoW = 86, catW = 40, gap = 12
  const tx = x + whoW + catW + gap, tw = w - whoW - catW - gap
  const size = 15, lh = 1.6
  wx.groups.forEach((g, gi) => {
    if (gi > 0) { p.rect(x, cy + 2, w, 0.5, C.hairline); cy += 14 }
    g.rows.forEach((r, ri) => {
      const mid = cy + size * lh / 2
      if (ri === 0) {
        const kw = p.textMid(g.key, x, mid, { size: 11, color: C.subtle })
        p.font(16, 500)
        const k = p.ink(g.name)
        p.tag(g.name, g.el, x + kw + 5, k ? mid - (k.t + k.b) / 2 : mid - 16 * 0.62, 16)
      }
      p.textMid(r.cat, x + whoW, mid, { size: 12, color: C.subtle })
      p.font(size, 400)
      const k = p.ink(r.text.slice(0, 1))
      const top = k ? mid - (k.t + k.b) / 2 : mid - size * 0.62
      cy = top + p.wrap(r.text, tx, top, tw, { size, lineHeight: lh })
      if (r.modern) cy += p.wrap(`今：${r.modern}`, tx, cy, tw, { size: 12, lineHeight: 1.6, color: C.subtle })
      cy += 6
    })
  })
  cy += 4
  cy += p.wrap(WX_SRC, x, cy, w, { size: 11, color: C.subtle })
  return cy - y
}

// 脚注只说仅供参考、结合实际（Xik 2026-12-10：不写“算准”之类）
const YQ_NOTE = '*仅供参考，请结合实际情况判断。'

// 应期：与页面应期卡同一套内容——中心日一句、今日、时间条、前三段（名次、逐日日期、干支、生克标签，相对可能性）。
// 海报里横跨两栏：标题行下一行左写中心日、右写今日，前三段并排三列
function yingqiBlock(p, q, x, y, w) {
  let cy = y
  p.eyebrow('应期 · TIMING', x, cy)
  cy += 12 + 18
  p.textMid(q.centerText, x, cy + 8, { size: 15 })
  p.font(16, 600)
  const tw = p.width(q.today)
  p.textMid(q.today, x + w, cy + 8, { size: 16, weight: 600, align: 'right' })
  p.textMid(q.nowKey || '今日', x + w - tw - 8, cy + 8, { size: 13, color: C.subtle, align: 'right' })
  cy += 16 + 14
  // 时间条：与页面同一套——每天一根竖条，前三段着主题色并在峰顶标名次，今天在窗口里就画虚线
  const st = q.strip
  if (st) {
    const markH = 16, plotH = 56, n = st.bars.length, bw = w / n
    const base = cy + markH + plotH
    // 柱子、曲线、今日虚线与圆点：与页面同一份画法（utils/yq-plot.js），先画在离屏画布上（挖缝要擦成透明），再贴回
    if (!p.dry) {
      const top = cy + markH, S = 3, PAD = 6
      const opts = { x: PAD, top: PAD, w, h: plotH, colors: { ink: C.ink, subtle: C.subtle, hairline: C.hairline, accent: p.accent },
        m: { barGap: 1.2, barR: 1.5, line: 1.4, gap: 1.4, dotR: 3, hair: 0.5, dashW: 1, dash: [3, 3] } }
      const off = typeof wx !== 'undefined' && wx.createOffscreenCanvas
        ? wx.createOffscreenCanvas({ type: '2d', width: Math.ceil((w + PAD * 2) * S), height: Math.ceil((plotH + PAD * 2) * S) }) : null
      if (off) {
        const o = off.getContext('2d'); o.scale(S, S)
        drawPlot(o, st, opts)
        p.ctx.drawImage(off, x - PAD, top - PAD, Math.ceil((w + PAD * 2) * S) / S, Math.ceil((plotH + PAD * 2) * S) / S)
      } else drawPlot(p.ctx, st, Object.assign({}, opts, { x, top, cut: false }))
    }
    st.marks.forEach((mk) => {
      if (!p.dry && mk.past) { p.ctx.save(); p.ctx.globalAlpha = 0.3 }
      p.textMid(String(mk.rank), x + w * mk.at / 100, cy + 6, { size: 12, weight: 600, align: 'center' })
      if (!p.dry && mk.past) p.ctx.restore()
    })
    const ay = base + 12
    if (st.start) p.textMid(st.start, x, ay, { size: 11, color: C.subtle })
    if (st.end) p.textMid(st.end, x + w, ay, { size: 11, color: C.subtle, align: 'right' })
    ;(st.ticks || []).forEach((t) => p.textMid(t.text, x + w * t.at / 100, ay, { size: 9, color: C.subtle, align: 'center' }))
    cy = ay + 14
    if (st.curve) {
      p.textMid('柱子高：这时更可能有结果　曲线高：这时对你更顺', x, cy + 8, { size: 10, color: C.subtle })
      cy += 16
    }
  }
  p.rect(x, cy, w, 0.5, C.hairline)
  cy += 14
  // 三列等宽，与页面同一结构：名次与百分数一行，下面逐日“日期”和“干支 [生克]”；间距只用 4 / 8 / 16 三档
  const gap = 24, cw = (w - gap * (q.picks.length - 1)) / q.picks.length
  const HEAD = 22, DATE = 18, SUB = 18, DAY_GAP = 8
  // 每段：起止一行，下面段内每个单位一行“干支 [生克]”；行数按最长的那段
  const lines = Math.max(...q.picks.map((pk) => pk.days[0].gzs.length))
  const colH0 = DAY_GAP + DATE + lines * (4 + SUB)
  const colH = HEAD + colH0
  q.picks.forEach((pk, i) => {
    const px = x + (cw + gap) * i
    if (!p.dry && pk.past) { p.ctx.save(); p.ctx.globalAlpha = 0.45 }
    const hm = cy + HEAD / 2
    // 名次：主题色实心小圆，与百分数分开
    if (!p.dry) { p.ctx.save(); p.ctx.fillStyle = p.accent; p.ctx.beginPath(); p.ctx.arc(px + 9, hm, 9, 0, Math.PI * 2); p.ctx.fill(); p.ctx.restore() }
    p.textMid(String(pk.rank), px + 9, hm, { size: 11, weight: 600, color: C.paper, align: 'center' })
    p.textMid(pk.pctText, px + 18 + 8, hm, { size: 18, weight: 600 })
    const d = pk.days[0], top = cy + HEAD + DAY_GAP
    p.textMid(d.date, px, top + DATE / 2, { size: 14, weight: 600 })
    d.gzs.forEach((g, k) => {
      const sm = top + DATE + 4 + k * (4 + SUB) + SUB / 2
      const dx = px + p.textMid(g.gz, px, sm, { size: 12, color: C.subtle }) + 4
      pillTag(p, g.rel, dx, sm)
    })
    if (!p.dry && pk.past) p.ctx.restore()
    if (i > 0) p.rect(px - gap / 2, cy, 0.5, colH, C.hairline)
  })
  cy += colH
  // 与页面应期卡底下同一句注释（Xik 2026-12-10：应期很难准）
  cy += 14
  cy += p.wrap(YQ_NOTE, x, cy, w, { size: 12, color: C.subtle })
  return cy - y
}

function drawMeihua(p, m) {
  // 双栏，图片接近方形：大标题横跨两栏；左栏四柱、三卦，右栏结论；应期、备注各放进当时较矮的一栏
  const solo = !m.conclusion
  const W = solo ? MEIHUA_SOLO_WIDTH : MEIHUA_WIDTH, x = INSET + 6, w = W - (INSET + 6) * 2
  const colW = solo ? W - INSET * 2 : (W - INSET * 2 - COL_GAP) / 2
  const cols = [INSET, INSET + colW + COL_GAP]
  let y = topLine(p, W, '梅花 · MEIHUA', m.timestamp, m.tags || [])
  y += 16
  const [ben, bian, hu] = m.cards
  y += hero(p, x, y, w, ben.name, `${bian.title} ${bian.name}　${hu.title} ${hu.name}`)
  y += 24
  // 两栏底边对齐：先量出每栏的卡片高度，较矮一栏的最后一张卡片拉长到与另一栏齐平
  const blocks = [[], []]
  const add = (k, fn) => blocks[k].push((top) => fn(cols[k] + PANEL_PAD, top, colW - PANEL_PAD * 2))
  add(0, (cx, top, cw) => pillarsRow(p, m.pillars, cx, top, cw))
  // 三卦并排，细线分栏（“圆点为动爻”的说明 2026-12-10 按 Xik 去掉）
  add(0, (cx, top, cw) => {
    const hw = cw / 3
    let hexH = 0
    m.cards.forEach((c, i) => { hexH = Math.max(hexH, hexColumn(p, c, cx + hw * i + hw / 2, top + 4)) })
    m.cards.forEach((c, i) => { if (i > 0) p.rect(cx + hw * i, top + 8, 0.5, hexH - 8, C.hairline) })
    const fy = top + 4 + hexH + 18
    return fy + hexFoot(p, m, cx, fy, cw) - top
  })
  let grow = 0
  if (m.conclusion) add(1, (cx, top, cw) => verdictBlock(p, m.conclusion, cx, top, cw, grow))
  const cardH = (fn) => heightOf(p, () => fn(0)) + PANEL_PAD * 2
  const colH = (k) => blocks[k].reduce((sum, fn) => sum + cardH(fn), 0) + CARD_GAP * Math.max(0, blocks[k].length - 1)
  // 问事固定在左栏三卦下面；左栏较矮时由问事卡拉长补齐，字靠上，不把三卦卡撑出上下空白
  add(0, (cx, top, cw) => noteBlock(p, cx, top, cw, '备注 · NOTE', m.note))
  // 右栏较矮且结论有走势图：差额给走势图，右栏不再拉长留白
  if (m.conclusion && m.conclusion.curve && colH(1) < colH(0)) grow = colH(0) - colH(1)
  const tall = Math.max(colH(0), colH(1))
  blocks.forEach((list, k) => {
    let cy = y
    const extra = tall - colH(k)
    list.forEach((fn, i) => {
      const last = i === list.length - 1
      const h = cardH(fn) + (last ? extra : 0)
      cy += box(p, cols[k], cy, colW, fn, h, last && k === 0) + CARD_GAP
    })
  })
  // 应期横跨两栏，前三段并排
  let by = y + tall + CARD_GAP
  if (m.conclusion && m.conclusion.yingqi) {
    const bw = W - INSET * 2
    by += box(p, INSET, by, bw, (top) => yingqiBlock(p, m.conclusion.yingqi, INSET + PANEL_PAD, top, bw - PANEL_PAD * 2)) + CARD_GAP
  }
  // 物象横跨整幅，放在最下面（只在网页有，见 utils/features.js）
  if (m.wuxiang && m.wuxiang.groups && m.wuxiang.groups.length) {
    const bw = W - INSET * 2
    by += box(p, INSET, by, bw, (top) => wuxiangBlock(p, m.wuxiang, INSET + PANEL_PAD, top, bw - PANEL_PAD * 2)) + CARD_GAP
  }
  return signature(p, W, by - CARD_GAP + 30)
}

// ── 六壬（宽 600，双栏：左天地盘 + 排盘信息，右四课 + 三传，两栏底边对齐） ──

function plate(p, m, x, top, w) {
  const cell = w / 4
  const pos = { 巳: [0, 0], 午: [1, 0], 未: [2, 0], 申: [3, 0], 辰: [0, 1], 酉: [3, 1], 卯: [0, 2], 戌: [3, 2], 寅: [0, 3], 丑: [1, 3], 子: [2, 3], 亥: [3, 3] }
  // 外框与外圈格子的分隔线；中间 2×2 留空
  for (let i = 0; i <= 4; i++) {
    const inner = i === 2
    p.rect(x, top + cell * i, inner ? cell : w, 0.5, C.hairline)
    if (inner) p.rect(x + cell * 3, top + cell * i, cell, 0.5, C.hairline)
    p.rect(x + cell * i, top, 0.5, inner ? cell : w, C.hairline)
    if (inner) p.rect(x + cell * i, top + cell * 3, 0.5, cell, C.hairline)
  }
  m.plate.forEach((g) => {
    const at = pos[g.earth]
    if (!at) return
    const cx = x + cell * at[0] + cell / 2
    const cy = top + cell * at[1]
    // 天将、天盘字（带五行点）、地盘字三行，按格子高度排开。
    // 原先天盘字的圆点紧贴下面的地盘字（实测间距 0），天将和天盘字上移、地盘字下移，四段留白大致相等（Xik 2026-12-10）
    p.text(g.general, cx, cy + cell * 0.05, { size: 10, color: C.subtle, align: 'center' })
    // 天地盘格子里排得紧，圆点小一号
    p.glyphs([{ text: g.heaven, className: g.heavenColorClass }], cx, cy + cell * 0.25, 20, { dotRatio: 0.12 })
    p.text(g.earth, cx, cy + cell * 0.815, { size: 9, color: rgba(C.subtle, 0.8), align: 'center' })
  })
  p.eyebrow('月将临时辰', x + w / 2, top + w / 2 - 22, { align: 'center' })
  p.text(m.center, x + w / 2, top + w / 2 - 4, { size: 24, weight: 700, color: C.ink, align: 'center' })
  return w
}

function lessons(p, m, x, top, w) {
  const colW = w / 4
  let h = 0
  m.lessons.forEach((l, i) => {
    const cx = x + colW * i + colW / 2
    let cy = top
    p.text(l.general, cx, cy, { size: 11, color: C.subtle, align: 'center' })
    cy += 14 + 8
    cy += p.glyphs(l.upperParts, cx, cy, 28) + 8
    p.rect(cx - 13, cy, 26, 0.5, C.hairline)
    cy += 8
    cy += p.glyphs(l.lowerParts, cx, cy, 28) + 8
    p.text(l.relation, cx, cy, { size: 11, color: C.subtle, align: 'center' })
    cy += 14 + 8
    p.eyebrow(l.name, cx, cy, { align: 'center' })
    h = Math.max(h, cy + 12 - top)
  })
  return h
}

function transmissions(p, m, x, top, w, rowH = 50, size = 26) {
  let cy = top
  m.transmissions.forEach((t, i) => {
    const mid = cy + rowH / 2
    // 左右的小字对准干支大字的竖直中心（大字下面挂着五行条，按整组居中时小字会偏下；Xik 2026-12-10）
    const tm = mid - size * 0.2
    p.eyebrow(t.name, x, tm - 6, { size: 11 })
    p.textMid(t.sixRelative, x + 50, tm, { size: 14 })
    p.glyphs(t.displayParts, x + 50 + 44 + 28, mid - size * 0.7, size, { muted: t.isEmpty })
    p.textMid(`${t.general}将 · 临${t.earth}`, x + w, tm, { size: 12, color: C.subtle, align: 'right' })
    cy += rowH
    if (i < m.transmissions.length - 1) p.rect(x, cy, w, 0.5, C.hairline)
  })
  return cy - top
}

function infoRows(p, m, x, top, w, gap = 10) {
  let cy = top
  m.info.forEach(([k, v]) => {
    if (k) p.eyebrow(k, x, cy + 2, { size: 11 })
    cy += p.wrap(v, x + 46, cy, w - 46, { size: 13, lineHeight: 1.45, family: SERIF }) + gap
  })
  return cy - gap - top
}

function drawLiuren(p, m) {
  const W = LIUREN_WIDTH, x = INSET + 6, w = W - (INSET + 6) * 2
  const bx = INSET, bw = W - INSET * 2
  let y = topLine(p, W, '六壬 · LIUREN', m.stamp, m.tags || [])
  y += 16
  y += hero(p, x, y, w, m.title, m.subtitle)
  y += 24

  // 四柱在左，时间在右，中间一条竖线
  y += box(p, bx, y, bw, (top) => {
    const px = bx + PANEL_PAD, pw = bw - PANEL_PAD * 2
    const leftW = pw * 0.56
    const pH = pillarsRow(p, m.pillars, px, top, leftW)
    const tx = px + leftW + 24
    const tH = m.timeLines.length * 21
    p.rect(tx - 12, top + 4, 0.5, Math.max(pH, tH) - 4, C.hairline)
    let ty = top + Math.max(0, (pH - tH) / 2)
    m.timeLines.forEach((line) => { p.text(line, tx, ty, { size: 13, color: C.subtle }); ty += 21 })
    return Math.max(pH, tH)
  }) + CARD_GAP

  // 双栏：左天地盘 + 起课，右四课 + 三传，每块一张卡片；两栏底边对齐
  const colW = (bw - CARD_GAP) / 2
  const lx = bx, rx = bx + colW + CARD_GAP
  const cw = colW - PANEL_PAD * 2
  const lcx = lx + PANEL_PAD, rcx = rx + PANEL_PAD
  const plateBox = top => heading(p, lcx, top, cw, '天地盘', 'PLATE') + plate(p, m, lcx, top + HEAD_H, cw)
  const infoBox = gap => top => heading(p, lcx, top, cw, '起课', 'DETAILS') + infoRows(p, m, lcx, top + HEAD_H, cw, gap)
  const lessonBox = top => heading(p, rcx, top, cw, '四课', 'LESSONS') + lessons(p, m, rcx, top + HEAD_H, cw)
  const transBox = (rowH, size) => top => heading(p, rcx, top, cw, '三传', 'TRANSMISSIONS') + transmissions(p, m, rcx, top + HEAD_H, cw, rowH, size)
  const content = fn => heightOf(p, () => fn(0))
  const pad2 = PANEL_PAD * 2
  const measureLeft = gap => content(plateBox) + content(infoBox(gap)) + pad2 * 2 + CARD_GAP
  const measureRight = (rowH, size) => content(lessonBox) + content(transBox(rowH, size)) + pad2 * 2 + CARD_GAP
  // 两栏不一样高时不留大片空白：较短的一栏把自己的模块放大来补齐
  // 右栏短：三传每行加高、字放大（有上限）；左栏短：起课各行拉开。还差的高度由下面那张卡片撑高补齐
  let rowH = 50, size = 26, infoGap = 10
  const baseLeft = measureLeft(infoGap)
  const baseRight = measureRight(rowH, size)
  const rows = m.transmissions.length || 1
  if (baseLeft > baseRight) {
    rowH = Math.min(86, 50 + (baseLeft - baseRight) / rows)
    size = Math.min(34, 26 + (rowH - 50) * 0.25)
  } else if (baseRight > baseLeft) {
    infoGap = Math.min(24, 10 + (baseRight - baseLeft) / Math.max(1, m.info.length - 1))
  }
  const colH = Math.max(measureLeft(infoGap), measureRight(rowH, size))
  // 左栏
  const plateH = box(p, lx, y, colW, plateBox)
  box(p, lx, y + plateH + CARD_GAP, colW, infoBox(infoGap), colH - plateH - CARD_GAP)
  // 右栏
  const lessonH = box(p, rx, y, colW, lessonBox)
  box(p, rx, y + lessonH + CARD_GAP, colW, transBox(rowH, size), colH - lessonH - CARD_GAP)
  y += colH

  if (m.note) {
    y += CARD_GAP
    y += box(p, bx, y, bw, top => noteBlock(p, bx + PANEL_PAD, top, bw - PANEL_PAD * 2, '备注 · NOTE', m.note))
  }
  return signature(p, W, y + 30)
}

// ── 小六壬（宽 600）：落宫、白话与起课三宫，诗诀，分事断，问事 ──
function drawXiaoliuren(p, m) {
  const W = XLR_WIDTH, x = INSET + 6, w = W - (INSET + 6) * 2
  const bx = INSET, bw = W - INSET * 2, cx = bx + PANEL_PAD, cw = bw - PANEL_PAD * 2
  const pl = m.palace
  let y = topLine(p, W, '小六壬 · XIAOLIUREN', m.stamp, m.tags || [])
  y += 22
  // 落宫：大字宫名，下面五行六神，再一句白话（与结果页顶部同序）
  p.text(pl.name, x, y, { size: 64, weight: 700, color: C.ink })
  y += 80
  p.text(`${pl.element} · ${pl.god} · ${pl.gist}`, x, y, { size: 15, color: C.subtle, family: SERIF })
  y += 34
  y += p.wrap(pl.plain, x, y, w, { size: 22, lineHeight: 1.4, color: C.ink })
  y += 18
  p.rect(x, y, 32, 2, rgba(p.accent, 0.75))
  y += 26
  // 各类事：两两并排成两列，小标题在上、白话在下；列间、行间各一条细线
  y += box(p, bx, y, bw, (top) => {
    const gap = 28, colW = (cw - gap) / 2
    let h = 0
    for (let i = 0; i < pl.advice.length; i += 2) {
      if (i) { p.rect(cx, top + h, cw, 0.5, C.hairline); h += 14 }
      const pair = pl.advice.slice(i, i + 2)
      const rowH = Math.max(...pair.map((a, k) => {
        const ax = cx + k * (colW + gap)
        p.eyebrow(a.key, ax, top + h, { size: 11 })
        return 20 + p.wrap(a.text, ax, top + h + 20, colW, { size: 18, lineHeight: 1.4 })
      }))
      if (pair.length > 1) p.rect(cx + colW + gap / 2, top + h, 0.5, rowH, C.hairline)
      h += rowH + 14
    }
    p.text(m.castText || '', cx, top + h + 2, { size: 11, color: C.subtle })
    return h + 16
  })
  if (m.note) {
    y += CARD_GAP
    y += box(p, bx, y, bw, top => noteBlock(p, cx, top, cw, '备注 · NOTE', m.note))
  }
  return signature(p, W, y + 30)
}

// ── 转发卡片图（5:4，400×320）：只放最要紧的几样——卦名或课体、一句副标题、三卦或三传 ──
// 聊天里的转发卡片很小，字和图形都放大、留白多一点；内容整体在画幅里上下居中

const CARD_W = 400
const CARD_H = 320

function miniHex(p, card, cx, top) {
  let cy = top
  p.eyebrow(card.title, cx, cy, { color: C.ink, weight: 700, align: 'center' })
  cy += 12 + 14
  const barW = 46, barH = 4.5
  card.lines.forEach((line, i) => {
    if (line.isYang) {
      p.roundRect(cx - barW / 2, cy, barW, barH, 2.5, C.ink)
    } else {
      const half = (barW - 8) / 2
      p.roundRect(cx - barW / 2, cy, half, barH, 2.5, C.ink)
      p.roundRect(cx + barW / 2 - half, cy, half, barH, 2.5, C.ink)
    }
    if (line.isChanging) p.dot(cx + barW / 2 + 7, cy + barH / 2, 2.5, p.accent)
    cy += barH + 5 + (i === 2 ? 3 : 0)
  })
  cy += 8
  p.text(card.name, cx, cy, { size: 15, weight: 600, align: 'center' })
  return cy + 20 - top
}

function miniTransmission(p, t, cx, top) {
  let cy = top
  p.eyebrow(t.name, cx, cy, { color: C.ink, weight: 700, align: 'center' })
  cy += 12 + 14
  cy += p.glyphs(t.displayParts, cx, cy, 34, { muted: t.isEmpty }) + 10
  p.text(`${t.sixRelative} · ${t.general}将`, cx, cy, { size: 13, color: C.subtle, align: 'center' })
  return cy + 16 - top
}

function cardBody(p, m) {
  const x = INSET + 6, w = CARD_W - (INSET + 6) * 2
  // 三卦或三传放在一张卡片里；卡片内边距比导出图小一点，转发卡片的画幅有限
  const bx = INSET, bw = CARD_W - INSET * 2, pad = 12
  const row = (items, draw) => (top) => {
    const cx = bx + pad, cw = bw - pad * 2, colW = cw / 3
    let h = 0
    items.forEach((it, i) => { h = Math.max(h, draw(it, cx + colW * i + colW / 2, top)) })
    for (let i = 1; i < 3; i++) p.rect(cx + colW * i, top + 4, 0.5, h - 8, C.hairline)
    return h
  }
  const inBox = (y, fn) => {
    const h = heightOf(p, () => fn(0)) + pad * 2
    p.panel(bx, y, bw, h)
    fn(y + pad)
    return h
  }
  let y = 0
  if (m.kind === 'xiaoliuren') {
    const pl = m.palace
    y += hero(p, x, y, w, pl.name, pl.plain)
    y += 18
    return y + inBox(y, (top) => {
      let h = 0
      pl.advice.slice(0, 3).forEach((a) => {
        p.eyebrow(a.key, bx + pad, top + h + 3, { size: 11 })
        p.text(a.text, bx + pad + 46, top + h, { size: 14 })
        h += 24
      })
      return h - 6
    })
  }
  if (m.kind === 'liuren') {
    y += hero(p, x, y, w, m.title, m.subtitle)
    y += 18
    return y + inBox(y, row(m.transmissions, (t, cx, top) => miniTransmission(p, t, cx, top)))
  }
  const [ben] = m.cards
  y += hero(p, x, y, w, ben.name, `${ben.relationDesc}　体${ben.tiElement} 用${ben.yongElement}`)
  y += 14
  return y + inBox(y, row(m.cards, (c, cx, top) => miniHex(p, c, cx, top)))
}

function drawResultCard(ctx, model) {
  usePalette(model.dark)
  drawBackdrop(ctx, CARD_W, CARD_H, model.accent, model.glows)
  const p = new Painter(ctx, false, model)
  const label = { liuren: '六壬 · LIUREN', xiaoliuren: '小六壬 · XIAOLIUREN' }[model.kind] || '梅花 · MEIHUA'
  topLine(p, CARD_W, label, model.kind === 'meihua' ? model.timestamp : model.stamp, model.tags || [])
  const bodyH = heightOf(p, () => cardBody(p, model))
  const top = INSET + 14
  const offset = top + Math.max(0, (CARD_H - top - bodyH) / 2)
  ctx.save()
  ctx.translate(0, offset)
  cardBody(p, model)
  ctx.restore()
}

// 时令的转发卡片图（5:4，与结果的转发卡片同一版式）：日期 + 星期农历，四柱放在一张卡片里。
// 比“分享图片”那张更紧凑：不写真太阳时和落款，藏干字小一点
function calendarBody(p, m) {
  const x = INSET + 6, w = CARD_W - (INSET + 6) * 2
  const bx = INSET, bw = CARD_W - INSET * 2, pad = 12
  let y = 0
  y += hero(p, x, y, w, m.dateText, m.subtitle)
  y += 14
  const draw = (top) => {
    const cx = bx + pad, cw = bw - pad * 2, colW = cw / 4
    let h = 0
    m.pillars.forEach((pl, i) => {
      const mid = cx + colW * i + colW / 2
      p.text(pl.label, mid, top, { size: 10, weight: 500, color: C.subtle, align: 'center' })
      const gTop = top + 18
      let gh
      if (pl.hidden) {
        gh = 30 * 1.2 + 9
        if (!p.dry) { drawVeil(p.ctx, mid, gTop, pl.parts.length, 30); drawEyeOff(p.ctx, mid, gTop + 22, 9) }
      } else {
        gh = p.glyphs(pl.parts, mid, gTop, 30)
        p.eyebrow(pl.stems, mid, gTop + gh + 8, { size: 12, weight: 500, align: 'center' })
      }
      h = Math.max(h, 18 + gh + 8 + 14)
    })
    for (let i = 1; i < 4; i++) p.rect(cx + colW * i, top + 4, 0.5, h - 8, C.hairline)
    return h
  }
  const h = heightOf(p, () => draw(0)) + pad * 2
  p.panel(bx, y, bw, h)
  draw(y + pad)
  return y + h
}

function drawCalendarCard(ctx, model) {
  usePalette(model.dark)
  drawBackdrop(ctx, CARD_W, CARD_H, model.accent, model.glows)
  const p = new Painter(ctx, false, model)
  topLine(p, CARD_W, '时令 · SEASONS', model.termLine)
  const bodyH = heightOf(p, () => calendarBody(p, model))
  const top = INSET + 14
  ctx.save()
  ctx.translate(0, top + Math.max(0, (CARD_H - top - bodyH) / 2))
  calendarBody(p, model)
  ctx.restore()
}

function widthFor(model) {
  return model.kind === 'meihua' ? (model.conclusion ? MEIHUA_WIDTH : MEIHUA_SOLO_WIDTH) : model.kind === 'xiaoliuren' ? XLR_WIDTH : LIUREN_WIDTH
}

function drawResult(ctx, model, dry) {
  usePalette(model.dark)
  const p = new Painter(ctx, dry, model)
  const width = widthFor(model)
  if (!dry) drawBackdrop(ctx, width, model.height || 2000, model.accent, model.glows)
  return model.kind === 'liuren' ? drawLiuren(p, model) : model.kind === 'xiaoliuren' ? drawXiaoliuren(p, model) : drawMeihua(p, model)
}

function measureHeight(ctx, model) {
  return Math.ceil(drawResult(ctx, model, true))
}

module.exports = {
  YQ_NOTE, widthFor, measureHeight, drawResult, drawResultCard, drawCalendarCard, CARD_W, CARD_H,
  // 只给 tests/poster-geometry.cjs 用：包一层画笔，记下哪些字要居中
  _Painter: Painter }

}
defs["utils/yq-plot.js"] = function (module, exports, require) {
// 应期时间条（柱子 + 顺逆曲线 + 今日虚线与圆点）的画法，页面和导出图共用这一份。
// 画在一张透明的画布层上：页面直接用 <canvas>，导出图先画在离屏画布上再贴回。
// 曲线穿过柱子的地方用“擦除”在柱子上挖一道透明缝（露出下面的卡片），不在柱子上的地方不留边。
// 页面原先用 SVG 遮罩做这道缝，微信按低分辨率栅格化遮罩，边缘发虚（Xik 2026-12-09 实机），所以改用画布。
const { curveSegments } = require('./meihua-yingqi.js')

function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h))
  ctx.beginPath()
  ctx.moveTo(x, y + h)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h)
  ctx.closePath()
}

// st：divination 里的 strip（bars、todayAt、curve.ys / nowY / pastAt）
// o：{ x, top, w, h } 画的区域；colors：{ ink, subtle, hairline, accent }；
//    m：尺寸 { barGap, barR, line, gap, dotR, hair, dashW, dash }，页面和导出图各按自己的比例给；
//    cut 为 false 时不挖缝（画布不是单独一层、擦除会擦穿底图时）
function drawPlot(ctx, st, o) {
  const { x, top, w, h, colors: C, m } = o
  const n = st.bars.length, bw = w / n, base = top + h
  const X = (u) => x + u * bw, Y = (v) => top + h * v / 100
  // 柱子：其余日子淡灰，名次柱主题色；已过去的再淡一层
  st.bars.forEach((b, k) => {
    const bh = Math.max(2, h * b.h / 100)
    ctx.save()
    ctx.globalAlpha = b.past ? (b.rank ? 0.3 : 0.1) : (b.rank ? 1 : 0.32)
    ctx.fillStyle = b.rank ? C.accent : C.subtle
    rr(ctx, x + k * bw + m.barGap / 2, base - bh, bw - m.barGap, bh, m.barR)
    ctx.fill()
    ctx.restore()
  })
  const cv = st.curve
  const hasDot = cv && st.todayAt >= 0 && cv.nowY >= 0
  const dx = x + w * st.todayAt / 100, dy = hasDot ? Y(cv.nowY) : 0
  const trace = () => {
    const ys = cv.ys
    ctx.beginPath(); ctx.moveTo(X(0), Y(ys[0])); ctx.lineTo(X(0.5), Y(ys[0]))
    curveSegments(ys).forEach((g) => ctx.bezierCurveTo(X(g[2]), Y(g[3]), X(g[4]), Y(g[5]), X(g[6]), Y(g[7])))
    ctx.lineTo(X(n), Y(ys[n - 1]))
  }
  // 挖缝：曲线两侧各 m.gap，圆点外一圈 m.gap
  if (cv && o.cut !== false) {
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = m.line + m.gap * 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    trace(); ctx.stroke()
    if (hasDot) { ctx.beginPath(); ctx.arc(dx, dy, m.dotR + m.gap, 0, Math.PI * 2); ctx.fill() }
    ctx.restore()
  }
  // 底线
  ctx.fillStyle = C.hairline
  ctx.fillRect(x, base - m.hair, w, m.hair)
  // 今日虚线在下，圆点压在上面
  if (st.todayAt >= 0) {
    ctx.save(); ctx.strokeStyle = C.subtle; ctx.lineWidth = m.dashW
    if (ctx.setLineDash) ctx.setLineDash(m.dash)
    ctx.beginPath(); ctx.moveTo(dx, top); ctx.lineTo(dx, base); ctx.stroke(); ctx.restore()
  }
  if (cv) {
    // 曲线和今日圆点用主题色：展示类的图一律主题色（Xik 2026-12-10），与柱子靠两侧挖的缝分开
    // 以今天为界：已过去的那段与已过的名次柱同样淡（0.3）
    const px = x + w * (cv.pastAt || 0) / 100
    ;[[x - m.line * 4, px, 0.3], [px, x + w + m.line * 4, 1]].forEach(([a, b, alpha]) => {
      if (b <= a) return
      ctx.save(); ctx.beginPath(); ctx.rect(a, top - m.line * 4, b - a, h + m.line * 8); ctx.clip()
      ctx.globalAlpha = alpha; ctx.strokeStyle = C.accent; ctx.lineWidth = m.line; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      trace(); ctx.stroke(); ctx.restore()
    })
    if (hasDot) { ctx.save(); ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(dx, dy, m.dotR, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
  }
}

module.exports = { drawPlot }

}
defs["utils/meihua-yingqi.js"] = function (module, exports, require) {
// 梅花应期：起卦后若干天（或月、年）内，哪几段最可能“见分晓”，给前三段和相对可能性。
// 单位：卷三《占卜克应之诀》“远者以全卦之数为年期，近者为月期，又近者为日期”——同一个数 N，按事情远近取日、月或年，
// 由用户自己选（神秘学 2026-12-09 答复：原书按所问之事本身多久见结果定单位，App 不替人猜；三种不并列）。
// 规则与系数全部出自神秘学《梅花应期算法.md》（Agent-WorkSpace/玄学学习/，2026-12-09 第一版），
// 每项在那份文档里标了“原文 / 推断”。这里只实现，不改口径。
// 原典不讲择日（《先天后天论》反对拿历书神煞辅助断卦），这里找的是“较可能见分晓的日子”，方向由整卦分定，不是“对你有利的日子”。
const { TRIGRAM_ELEMENT, relation, stateOf } = require('./meihua-score.js')

// 数法与生克的相对分量：S = A^γ × (1 + R)。γ 越大越接近“只看数法”（卦数加时数），越小越看日辰生克。
// 2026-12-09 Xik 定：数法定“大约哪天”，生克只在附近挑具体哪一天。依据是原书的分工——应期天数原书明文用卦数加时数，
// 生克管吉凶与“应在哪一类日子”——不是凑原书 5 例（γ=3 碰巧命中 4 例，但其中 4 例应期就等于卦数加时数，不足为凭）。
// 取 3：试算 6 卦，前三名都落在中心前后约一周内；取 2 时仍有被生克拉到中心 8 天外的。等攒够真实占例再回测这一个数
const NUM_WEIGHT = 3

const W = { 旺: 1, 相: 0.5, 休: -0.25, 囚: -0.5, 死: -1 }
const GAN_ELEMENT = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }
const ZHI = '子丑寅卯辰巳午未申酉戌亥'
const ZHI_ELEMENT = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' }
// 先天数（卦数）
const XIANTIAN = { 乾: 1, 兑: 2, 离: 3, 震: 4, 巽: 5, 坎: 6, 艮: 7, 坤: 8 }
// 卦气日的日支（《先天后天论》并《八卦类象》时序，乾兑并入申；“坤为戌亥”疑为误抄，不取）
const TRIGRAM_ZHI = { 乾: '戌亥申', 兑: '酉申', 震: '卯寅', 巽: '辰巳寅卯', 离: '午', 坎: '子', 艮: '丑寅', 坤: '未申' }

// 日支（或日干）对体卦的关系在三种走向下的取值：卦吉找生体比和日，卦凶找克体日，居中两头都找
const R_LANE = {
  吉: { 生体: 1, 比和: 0.8, 体克: 0.4, 体泄: 0, 克体: -0.5 },
  凶: { 生体: -0.5, 比和: -0.3, 体克: 0, 体泄: 0.5, 克体: 1 },
  平: { 生体: 0.8, 比和: 0.5, 体克: 0.3, 体泄: 0.3, 克体: 0.8 },
}
const LEAN = { 生体: '偏顺', 比和: '偏顺', 体克: '偏顺', 体泄: '偏阻', 克体: '偏阻' }
const K_STEM = 0.15 // 日干辅助
const K_B = 0.4 // 卦气日加分
const LAYER_WEIGHT = { yong: 1, tiHu: 0.6, yongHu: 0.6, bian: 0.4 } // 用即成、互渐成、变稍迟
const SIGMA_LEFT = 0.55, SIGMA_RIGHT = 0.45 // 动静未知时数法核左右宽度（对数尺度）
const MERGE = 0.8 // 相邻日 S ≥ 峰值 × 0.8 并入同一段
const SHOW_CAP = 0.5 // 单项显示最多 50%

function laneOf(score) {
  const s = Number(score)
  if (s >= 3.2) return '吉'
  if (s <= 1.9) return '凶'
  return '平'
}

// input: {
//   ti, layers: { yong, tiHu, yongHu, bian }  单卦名
//   upper, lower  本卦上下卦名（算卦数）
//   hourZhi       起卦时辰地支
//   score         整卦分（App 实际显示的值）
//   unit          'day' | 'month' | 'year'，默认 day
//   dayInfo(d)    第 d 个单位（0 = 起卦当天、当月、当年）的 { gzDay, gzMonth, date: 'YYYY-MM-DD' }
//                 按月时 gzDay 填月柱，按年时填年柱；gzMonth 是这一单位的月令（按年时为 null，不计旺度）
//   originMonth   起卦当月的月柱（定 τ 用）；不给就取 dayInfo(0).gzMonth
// }
// 窗口：日 28–60 天；月 12–36 个月；年 12–24 年（月、年两项是神秘学的推断：地支 12 个一轮，少于 12 看不全）
const WINDOW = { day: [28, 60], month: [12, 36], year: [12, 24] }
// 按月、按年窗口固定（Xik 2026-12-09 定）：起卦这个月到明年这个月共 13 个月，起卦这年起往后 5 年共 6 年。
// 数法中心 N 常常超出这个窗口（N 为 3–28），超出时数法不参与排序，窗口里只按生克排（推断），文案照实写中心在窗口外
const FIXED = { month: 12, year: 5 }
// 生克这一层的打分（不含数法）：干支对体卦的关系按走向取值，乘月令旺度，加日干（或月干、年干）与卦气加分
function makeScorer(input) {
  const tiEl = TRIGRAM_ELEMENT[input.ti]
  const lane = laneOf(input.score)
  const r = R_LANE[lane]
  const want = lane === '吉' ? ['生体', '比和'] : lane === '凶' ? ['克体'] : ['生体', '比和', '克体']
  const qiTrigrams = Object.keys(LAYER_WEIGHT)
    .map((k) => ({ name: input.layers[k], weight: LAYER_WEIGHT[k] }))
    .filter((t) => t.name && t.name !== input.ti && want.indexOf(relation(TRIGRAM_ELEMENT[t.name], tiEl)) >= 0)
  const score = (gz, gzMonth) => {
    const gan = gz.charAt(0), zhi = gz.charAt(1)
    const zhiEl = ZHI_ELEMENT[zhi], ganEl = GAN_ELEMENT[gan]
    const rel = relation(zhiEl, tiEl)
    const m = gzMonth ? 1 + 0.2 * W[stateOf(ZHI_ELEMENT[gzMonth.charAt(1)], zhiEl)] : 1
    let B = 0
    qiTrigrams.forEach((t) => {
      const el = TRIGRAM_ELEMENT[t.name]
      B += t.weight * (0.4 * (ganEl === el ? 1 : 0) + 0.6 * (TRIGRAM_ZHI[t.name].indexOf(zhi) >= 0 ? 1 : 0))
    })
    B = Math.min(1, B)
    return { rel, R: r[rel] * m + K_STEM * r[relation(ganEl, tiEl)] + K_B * Math.min(1, B) }
  }
  return { tiEl, lane, qiTrigrams, score }
}

// 顺逆分：这段时间（日、月、年）对体卦顺不顺，与应期分是两回事（神秘学 2026-12-09 答复）。
// 应期分按卦的走向找“见分晓”的日子，卦凶时克体日反而得分最高；顺逆分不分走向，只看对体有利不利：
// 1) 干支对体卦：生体 +1，比和 +0.5，体克 0，体泄 −0.5，克体 −1（《占卜克应之诀》“生体及比和之年月为吉期，克体之年月为不吉之期”），
//    乘月令旺度（与应期分同一个调法）；
// 2) 时令（只在有月令时算）：体卦宜旺（《衰旺论》）；生体的卦宜当令、克体的卦宜乘衰（《十应目论·复明时令之应》）。
// 系数 0.5、0.3 是推断，只定大小次序；按日铺开是推断（原文日应只看起卦当天）
const SHUN = { 生体: 1, 比和: 0.5, 体克: 0, 体泄: -0.5, 克体: -1 }
function makeShun(input) {
  const tiEl = TRIGRAM_ELEMENT[input.ti]
  const others = Object.keys(LAYER_WEIGHT)
    .map((k) => ({ el: TRIGRAM_ELEMENT[input.layers[k]], weight: LAYER_WEIGHT[k] }))
    .filter((t) => t.el)
  return (gz, gzMonth) => {
    const zhiEl = ZHI_ELEMENT[gz.charAt(1)]
    if (!gzMonth) return SHUN[relation(zhiEl, tiEl)]
    const monthEl = ZHI_ELEMENT[gzMonth.charAt(1)]
    let T = SHUN[relation(zhiEl, tiEl)] * (1 + 0.2 * W[stateOf(monthEl, zhiEl)])
    T += 0.5 * W[stateOf(monthEl, tiEl)]
    others.forEach((t) => {
      const rel = relation(t.el, tiEl)
      if (rel === '生体') T += 0.3 * t.weight * W[stateOf(monthEl, t.el)]
      else if (rel === '克体') T -= 0.3 * t.weight * W[stateOf(monthEl, t.el)]
    })
    return T
  }
}

// 第二层（神秘学 2026-12-09 答复，【推断】）：按月时在选出的月里挑日子，按年时在选出的年里挑月份。
// 原书“克体卦气之月日”把月、日连写，能容下“先定月、再定日”的读法，但原书没明说；这一层只用生克，不再用数法
// （数法在上一层已用掉）。同分的全部列出，不硬挑一天；最多 3 个。不给百分数，也不能和“按日”的结果比高低
function innerBest(input, candidates) {
  const { score } = makeScorer(input)
  const scored = candidates.map((c) => Object.assign({}, c, score(c.gz, c.gzMonth)))
  if (!scored.length) return []
  const top = Math.max(...scored.map((x) => x.R))
  return scored.filter((x) => x.R >= top - 1e-9).slice(0, 3)
}

function computeYingqi(input) {
  const { tiEl, lane, qiTrigrams, score } = makeScorer(input)
  const shun = makeShun(input)
  const N = XIANTIAN[input.upper] + XIANTIAN[input.lower] + ZHI.indexOf(input.hourZhi) + 1
  const c = N // 动静未知，按“立”取原数
  const unit = WINDOW[input.unit] ? input.unit : 'day'
  // 按日：窗口至少要盖住中心再多两个单位；按月、按年：固定窗口，含起卦当月（当年）
  const first = FIXED[unit] ? 0 : 1
  const last = FIXED[unit] || Math.max(c + 2, Math.min(WINDOW[unit][1], Math.max(WINDOW[unit][0], Math.ceil(2 * c) + 2)))
  const beyond = c > last
  // 卦气日取“落实这件事的卦”：吉取生体或比和的，凶取克体的，平两类都取；与体卦同一个单卦的不取（见 makeScorer）

  const today = input.dayInfo(0)
  const monthTi = W[stateOf(ZHI_ELEMENT[(input.originMonth || today.gzMonth).charAt(1)], tiEl)]
  const tau = 0.8 * (1 - 0.2 * monthTi)

  const list = []
  for (let d = first; d <= last; d++) {
    const info = input.dayInfo(d)
    // 日支五行在当日月令下的旺度；按年没有月令，不调
    const { rel, R } = score(info.gzDay, info.gzMonth)
    const sigma = d <= c ? SIGMA_LEFT : SIGMA_RIGHT
    // 当月（当年）d=0 按半个单位算；中心在窗口外时数法不参与
    const A = beyond ? 1 : Math.exp(-Math.pow(Math.log(Math.max(d, 0.5) / c), 2) / (2 * sigma * sigma))
    list.push({ i: list.length, d, date: info.date, end: info.end || info.date, range: info.range, gz: info.gzDay, rel, S: Math.pow(A, NUM_WEIGHT) * (1 + R), T: shun(info.gzDay, info.gzMonth) })
  }

  const total = list.reduce((sum, x) => sum + Math.exp(x.S / tau), 0)
  list.forEach((x) => { x.q = Math.exp(x.S / tau) / total })

  // 前三段：取最高日，相邻一天 S 够高就并入；同分早者在前。按月、年只并入较高的一个邻居，免得一段盖住大半年
  const order = list.slice().sort((a, b) => b.S - a.S || a.d - b.d)
  const used = {}
  const picks = []
  for (const peak of order) {
    if (picks.length === 3) break
    if (used[peak.d]) continue
    used[peak.d] = true
    let merged = [list[peak.i - 1], list[peak.i + 1]].filter((x) => x && !used[x.d] && x.S >= MERGE * peak.S)
    if (unit !== 'day' && merged.length > 1) merged = [merged[0].S >= merged[1].S ? merged[0] : merged[1]]
    merged.forEach((x) => { used[x.d] = true })
    const q = peak.q + merged.reduce((sum, x) => sum + x.q, 0)
    picks.push({
      date: peak.date, d: peak.d, gz: peak.gz, rel: peak.rel, lean: LEAN[peak.rel],
      end: peak.end, range: peak.range,
      i: peak.i,
      merged: merged.sort((a, b) => a.d - b.d).map((x) => ({ i: x.i, d: x.d, date: x.date, end: x.end, range: x.range, gz: x.gz, rel: x.rel })),
      q, shown: Math.min(q, SHOW_CAP),
    })
  }
  // 段的份额含并入的邻日，按份额重排，免得第二名的百分数比第三名小
  picks.sort((a, b) => b.q - a.q || a.d - b.d)

  const notes = []
  if (lane === '凶') notes.push('这一卦偏不利，下面的日子更可能是不利的一面见分晓。')
  if (lane === '吉' && !qiTrigrams.length) notes.push('卦中无生体之卦，应期偏迟。')
  if (monthTi === -1) notes.push('体卦在月令中偏弱，应期只作参考。')

  return {
    lane, unit, N, center: c, centerDate: input.dayInfo(c).date, beyond, days: list.length, tau, picks, notes,
    today: { gz: today.gzDay, rel: relation(ZHI_ELEMENT[today.gzDay.charAt(1)], tiEl) },
    list,
  }
}

// 顺逆曲线：每个单位一个点（x 为该格正中，单位“格”；y 为 0–100，0 在顶上），转成三次贝塞尔，
// 页面（SVG）和海报（canvas）画同一条线。用单调三次插值（Fritsch–Carlson）：两点之间不会冲过两端的值，
// 线始终在点的高低范围之内，不会越出图表上下边（Catmull-Rom 会过冲）
function curveSegments(ys) {
  const n = ys.length
  if (n < 2) return []
  const d = []
  for (let i = 0; i < n - 1; i++) d.push(ys[i + 1] - ys[i])
  const m = ys.map((_, i) => {
    // 两端切线放平：曲线在首尾格中点之外接一段水平线延到图的两边，接口处不起折角
    if (i === 0 || i === n - 1) return 0
    return d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  })
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  const segs = []
  for (let i = 0; i < n - 1; i++) {
    const x0 = i + 0.5, x1 = i + 1.5
    segs.push([x0, ys[i], x0 + 1 / 3, ys[i] + m[i] / 3, x1 - 1 / 3, ys[i + 1] - m[i + 1] / 3, x1, ys[i + 1]])
  }
  return segs
}

// 曲线在横坐标 x（单位“格”，0 到 n）处的高度。各段贝塞尔的控制点横向等距，横坐标随参数 t 线性变化，
// 所以 t 就是 x 在这一段里的位置，直接代入纵向公式即可；首尾格中点以外是水平延长线
function curveAt(ys, x) {
  const n = ys.length
  if (n < 2 || x <= 0.5) return ys[0]
  if (x >= n - 0.5) return ys[n - 1]
  const g = curveSegments(ys)[Math.min(n - 2, Math.floor(x - 0.5))]
  const t = x - g[0], u = 1 - t
  return u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7]
}

module.exports = { computeYingqi, innerBest, laneOf, makeShun, curveSegments, curveAt, NUM_WEIGHT, SHUN }

}
defs["utils/meihua-score.js"] = function (module, exports, require) {
// 梅花易数整卦结构分（满分 5 分，保留一位小数）：体用、互卦、变卦与四令旺衰为主，本卦动爻的爻辞只占小权重（w爻 0.15）。
// 规则、出处、权重与算例见 Agent-WorkSpace/玄学学习/梅花易数整卦打分法.md（2026-12-09 设计稿）。
// 吉凶方向和权重次序依《梅花易数》原文（体用总诀、体用互变之诀、衰旺论等）；所有数字都是自定，原书没有数字。

const TRIGRAM_ELEMENT = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' }
const GENERATES = { 金: '水', 水: '木', 木: '火', 火: '土', 土: '金' }
const CONTROLS = { 金: '木', 木: '土', 土: '水', 水: '火', 火: '金' }

// 关系分 S（从体卦看）：生体 +2　比和 +1.5　体克 +1　泄 −1　克体 −2；与体卦是同一个单卦时比和打八折
const REL_SCORE = { 生体: 2, 比和: 1.5, 体克: 1, 体泄: -1, 克体: -2 }
const SAME_TRIGRAM = 0.8
// 各层权重：用最紧，互次之（体互重于用互），变又次之
const WEIGHTS = { ben: 0.42, tiHu: 0.18, yongHu: 0.12, bian: 0.28 }
// 旺相休囚死：体卦对某一令
const STATE_W = { 旺: 1, 相: 0.5, 休: -0.25, 囚: -0.5, 死: -1 }
const ENV_WEIGHTS = { 年: 0.04, 月: 0.4, 日: 0.12, 时: 0.04 }
const NEG_SCALE = 0.3 // 受克部分乘 (1 − 0.3·W月)：体旺受克伤轻，体衰受克伤重
const FINAL = 0.3 // 终局修正：变克体 −0.3，变生体或比和 +0.3
const CAP = 3.8 // 本卦用克体或变卦克体时，最高 3.8
const SCALE = 2 // 分数 = 2.5 + 2.5·tanh(T / 2)
// 爻辞：只取本卦动爻的断辞分 Y（−2…+2，见 Agent-WorkSpace/玄学学习/爻辞断辞打分.md）。
// 依据《占卜总决》“先看《周易》爻辞”，又因《先天后天论》“先天卦断吉凶，止以卦论，不甚用《易》之爻辞”
// （数字起卦属先天），取打分文档区间 0.15–0.45 的下限：Y=±2 时总分只挪约半档。
// Xik 2026-12-09 定：原 0.30 时，地风升变泰（用克体、初六“允升，大吉”）现状段 1.7，反比结果段体泄的 1.3 高
const YAO_WEIGHT = 0.15 // T' = T + 0.15·Y
const YAO_NOW = 0.35 // “现状”段加 0.35·Y（= 0.15 ÷ 0.42）；过程、结果两段不加
const YAO_CAP = -1.5 // 爻辞断凶（Y ≤ −1.5）时也封顶 3.8：“虽用爻不克，不能掩其凶也”

// 五档：名字不用“凶”字（神秘学拟；“蹇，难也，险在前也”出自蹇卦《彖传》，“滞”取停滞不畅）
const GRADES = [
  { min: 4.2, name: '大顺' },
  { min: 3.2, name: '顺' },
  { min: 2.0, name: '平' },
  { min: 1.0, name: '滞' },
  { min: -Infinity, name: '蹇' },
]

// 三段解读：现状看本卦，过程看互卦，结果看变卦（《体用总诀》“用卦为事，互卦为事之中间，变卦为事之终”）。
// 文案由神秘学按《体用总诀》的吉凶方向写定，2026-12-09
const STAGE_TEXT = {
  ben: {
    生体: '形势在帮你，条件对你有利',
    比和: '你和此事步调一致，阻力小',
    体克: '你占主动，推得动，但要用力',
    体泄: '你付出在先，收获还没跟上',
    克体: '此事压着你，处境较吃力',
  },
  bian: {
    生体: '最终得到助力，结果对你有利',
    比和: '最终平稳收场，大体如愿',
    体克: '结果争得到，要靠自己用力',
    体泄: '最终付出多、所得少',
    克体: '最终受制，难完全如愿',
  },
}
// 月令旺衰对“现状”的补充（旺相休囚死五态出自后人贾双萍，原书只分旺、衰）
// 总评：本卦体用定吉凶方向（《体用总诀》），月令旺衰定自身力量（《衰旺论》“体宜旺不宜衰”）。
// 只说“此事”“你”，问事业、感情、财、健康、出行都能套；年日时只进分数，不进断语。神秘学第四轮，2026-12-09
const SUMMARY = {
  生体: { 旺: '事情顺着你，你又正当力足，宜放手去做', 相: '事情顺着你，又有外力托底，大可推进', 休: '事情顺着你，只是自身偏耗，量力而行', 囚: '事情顺着你，但力气不够，借人之力为好', 死: '事情虽顺着你，自身却最弱，养足再动' },
  比和: { 旺: '你与此事合拍，自身力足，顺势可成', 相: '你与此事合拍，又有托底，平稳可成', 休: '你与此事合拍，只是精力偏耗，宜稳不宜快', 囚: '你与此事合拍，但力量不够，慢慢来', 死: '你与此事合拍，可自身太弱，宜守不宜进' },
  体克: { 旺: '你能掌控此事，力量又足，主动出手为宜', 相: '你能掌控此事，又有托底，用力可得', 休: '你能掌控此事，但已有消耗，别拖太久', 囚: '想掌控此事，力气却不够，宜收着用', 死: '想掌控此事，自身太弱，硬做反伤自己' },
  体泄: { 旺: '你为此事付出多，好在力足，撑得住', 相: '你为此事付出多，有外力托着，尚可支撑', 休: '付出多，自身又在耗，留意别透支', 囚: '付出多而力不足，少投入，看清再说', 死: '付出多而自身最弱，宜及时收手' },
  克体: { 旺: '此事压着你，好在你力足，顶得住', 相: '此事压着你，幸有外力相助，可以化解', 休: '此事压着你，自身又耗，宜避开锋芒', 囚: '此事压着你，力量不够，宜退一步守', 死: '此事压力大，自身又最弱，宜守待时' },
}
// 互卦合成一句：五种关系归成助（生体、比和）、控（体克）、耗（体泄）、阻（克体）四类，按体互、用互的类别组合
const HU_CLASS = { 生体: '助', 比和: '助', 体克: '控', 体泄: '耗', 克体: '阻' }
function huSummary(a, b) {
  const set = [HU_CLASS[a], HU_CLASS[b]]
  const has = (k) => set.indexOf(k) >= 0
  const both = (k) => set[0] === k && set[1] === k
  if (both('助')) return { tag: '双重助力', text: '中途两边都有助力，越走越顺' }
  if (both('阻')) return { tag: '双重阻力', text: '中途阻力重，处处受压' }
  if (has('助') && has('阻')) return { tag: '有助有阻', text: '中途有助也有阻，走走停停' }
  if (has('阻') && has('耗')) return { tag: '克耗并存', text: '中途既费力又受阻，最辛苦' }
  if (has('助')) return { tag: '偏顺', text: '中途大体顺，但自己要出些力' }
  if (has('阻')) return { tag: '顶阻前行', text: '中途有阻力，你顶得住，但要硬扛' } // 阻 + 控
  return { tag: '自力推进', text: '中途主要靠自己撑，累但走得动' }
}

// 某五行对体卦五行的关系
function relation(el, tiEl) {
  if (el === tiEl) return '比和'
  if (GENERATES[el] === tiEl) return '生体'
  if (CONTROLS[el] === tiEl) return '克体'
  if (GENERATES[tiEl] === el) return '体泄'
  return '体克'
}

// 体卦在某一令（地支五行）下的五态
function stateOf(lingEl, tiEl) {
  return { 比和: '旺', 生体: '相', 体泄: '休', 体克: '囚', 克体: '死' }[relation(lingEl, tiEl)]
}

const mapScore = (t) => 2.5 + 2.5 * Math.tanh(t / SCALE)
const round1 = (x) => Math.floor(x * 10 + 0.5 + 1e-9) / 10

function gradeOf(score) {
  return GRADES.find((g) => score >= g.min)
}

// input: { ti, yong, tiHu, yongHu, bianYong } 都是单卦名（乾兑离震巽坎艮坤），
//        ling: { 年, 月, 日, 时 } 是各令地支的五行；yao（可省）为本卦动爻的断辞分 Y
function scoreMeihua(input) {
  const tiEl = TRIGRAM_ELEMENT[input.ti]
  const layerS = (tri) => {
    const rel = relation(TRIGRAM_ELEMENT[tri], tiEl)
    const s = REL_SCORE[rel] * (rel === '比和' && tri === input.ti ? SAME_TRIGRAM : 1)
    return { rel, s }
  }
  const layers = {
    ben: layerS(input.yong),
    tiHu: layerS(input.tiHu),
    yongHu: layerS(input.yongHu),
    bian: layerS(input.bianYong),
  }
  const states = {}
  Object.keys(ENV_WEIGHTS).forEach((k) => { states[k] = stateOf(input.ling[k], tiEl) })
  const W = (k) => STATE_W[states[k]]

  // 受克（负分）部分乘 (1 − 0.3·W月)：体旺受克伤轻，体衰受克伤重。总分和三段分都用这一条
  const negScale = 1 - NEG_SCALE * W('月')
  const weigh = (parts) => parts.reduce((a, [w, sv]) => a + w * sv * (sv < 0 ? negScale : 1), 0)
  const core = weigh(Object.keys(WEIGHTS).map((k) => [WEIGHTS[k], layers[k].s]))
  const env = Object.keys(ENV_WEIGHTS).reduce((a, k) => a + ENV_WEIGHTS[k] * W(k), 0)
  const bianRel = layers.bian.rel
  const final = bianRel === '克体' ? -FINAL : bianRel === '生体' || bianRel === '比和' ? FINAL : 0
  const Y = typeof input.yao === 'number' ? input.yao : 0
  const T = core + env + final + YAO_WEIGHT * Y
  const raw = mapScore(T)
  const capped = (layers.ben.rel === '克体' || bianRel === '克体' || Y <= YAO_CAP) && raw > CAP
  const score = round1(capped ? CAP : raw)
  const grade = gradeOf(score)

  // 阶段分（只作展示，不进总分）：初 本卦，中 互卦，终 变卦，环境只计月、日；受克部分与总分同样加重
  // 现状段的爻辞加分单独记下（basePart 体用、yaoPart 爻辞），只供核对，界面不显示（Xik 2026-12-09）
  const env0 = ENV_WEIGHTS.月 * W('月') + ENV_WEIGHTS.日 * W('日')
  const hu = huSummary(layers.tiHu.rel, layers.yongHu.rel)
  const benT = weigh([[1, layers.ben.s]]) + env0
  const benBase = round1(mapScore(benT)), benScore = round1(mapScore(benT + YAO_NOW * Y))
  const stages = [
    { key: 'ben', label: '现状', name: '本卦', rel: layers.ben.rel, text: `${STAGE_TEXT.ben[layers.ben.rel]}。`, score: benScore, basePart: benBase, yaoPart: round1(benScore - benBase) },
    { key: 'hu', label: '过程', name: '互卦', rel: `${layers.tiHu.rel}·${layers.yongHu.rel}`, text: `${hu.text}。`, score: round1(mapScore(weigh([[0.6, layers.tiHu.s], [0.4, layers.yongHu.s]]) + env0)) },
    { key: 'bian', label: '结果', name: '变卦', rel: layers.bian.rel, text: `${STAGE_TEXT.bian[layers.bian.rel]}。`, score: round1(mapScore(weigh([[1, layers.bian.s]]) + env0 + final)) },
  ]
  const first = stages[0].score, last = stages[2].score
  // 走势：初段与终段差 1 分以上且一好一坏才算转折（《体用总诀》“用吉变凶者，先吉后凶”，名字去掉“凶”字）
  let trend
  if (Math.abs(first - last) >= 1 && (first - 2.5) * (last - 2.5) < 0) trend = first > last ? '先顺后阻' : '先阻后顺'
  else if (stages.every((s) => s.score >= 2.5)) trend = '一路顺'
  else if (stages.every((s) => s.score < 2.5)) trend = '一路多阻'
  else trend = '平稳' // 界面写作“走势 平稳”

  const tags = [hu.tag]
  if (states.月 === '死' && Object.keys(layers).some((k) => layers[k].rel === '克体')) tags.push('自身偏弱又受制')

  return { score, grade: grade.name, text: `${SUMMARY[layers.ben.rel][states.月]}。`, T, raw, capped, layers, states, stages, trend, tags, tiElement: tiEl }
}

// 走势曲线：现状、过程、结果三点（横向 1/6、1/2、5/6，纵向 分数/5，向上为正），单调三次插值连成平滑曲线，
// 不会在两点之间冲过头。页面与海报共用同一组采样点
const TREND_X = [1 / 6, 1 / 2, 5 / 6]
function trendCurve(scores, n = 96) {
  const ys = scores.map((v) => Math.max(0, Math.min(5, v)) / 5)
  const h = TREND_X[1] - TREND_X[0]
  const d = [(ys[1] - ys[0]) / h, (ys[2] - ys[1]) / h]
  const mid = d[0] * d[1] <= 0 ? 0 : (2 * d[0] * d[1]) / (d[0] + d[1])
  const m = [d[0], mid, d[1]]
  const samples = []
  for (let i = 0; i <= n; i++) {
    const x = TREND_X[0] + (TREND_X[2] - TREND_X[0]) * (i / n)
    const k = x < TREND_X[1] ? 0 : 1
    const t = (x - TREND_X[k]) / h
    const t2 = t * t, t3 = t2 * t
    const y = (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1]
    samples.push({ x, y })
  }
  return { points: TREND_X.map((x, i) => ({ x, y: ys[i] })), samples }
}

module.exports = { trendCurve, SUMMARY, scoreMeihua, huSummary, relation, stateOf, TRIGRAM_ELEMENT }

}
defs["utils/ambient.js"] = function (module, exports, require) {
// 背景游光的颜色：页面背景（--glow0..4）和分享图、导出图的底色共用这一套，两边看起来一致。
// 默认（黑）主题用几个互不相邻的低饱和色相，其他主题围绕主题色的色相小幅展开

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgbToHsv(rgb) {
  const [r, g, b] = rgb.map(v => v / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
    if (h < 0) h += 1
  }
  return [h, max ? d / max : 0, max]
}
function hsvToRgb(h, s, v) {
  const i = Math.floor(h * 6), f = h * 6 - i
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  const table = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]]
  return table[((i % 6) + 6) % 6].map(x => Math.round(x * 255))
}
// 背景游光的颜色：默认（黑）主题用几个互不相邻的低饱和色相，其他主题围绕主题色的色相小幅展开

// 返回五团游光的颜色（带浓度的 rgba 字符串）；accent 是 ACCENTS 里的一项
function ambientGlows(accent, isDark) {
  let tints
  if (accent.id === 'ink') {
    tints = [0.58, 0.09, 0.75, 0.50, 0.85].map(h => hsvToRgb(h, 0.22, 1))
  } else {
    const [h, s, v] = rgbToHsv(hexToRgb(accent.light))
    const sat = Math.min(0.55, Math.max(0.22, s * 0.55))
    let offsets = [0, -0.05, 0.05, -0.09, 0.09]
    // 暗的橙棕色（赭石这类土色）一提亮就成了橙色，再往红色一侧偏就和珊瑚撞色。
    // 所以这类颜色：饱和度降到约四分之三、色相略向黄偏，并且只往黄绿一侧散开——沙色为主，另一种取鼠尾草绿
    if (v < 0.7 && h > 0.05 && h < 0.14) {
      offsets = [0, 0.06, 0.13, -0.01, 0.2]
      tints = offsets.map(d => hsvToRgb(((h + 0.02 + d) % 1 + 1) % 1, sat * 0.75, 1))
    } else {
      tints = offsets.map(d => hsvToRgb(((h + d) % 1 + 1) % 1, sat, 1))
    }
  }
  const alpha = isDark ? 0.16 : 0.3
  return tints.map(rgb => `rgba(${rgb.join(',')},${alpha})`)
}

module.exports = { hexToRgb, rgbToHsv, hsvToRgb, ambientGlows }

}
defs["utils/calendar.js"] = function (module, exports, require) {
const { LUNAR_DAYS, LUNAR_MONTHS_BASE64 } = require('./calendar-data.js')
const { ZHONGQI_DATA, SOLAR_TERM_DATA } = require('./solar-term-data.js')

const GAN_LIST = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const ZHI_LIST = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
const WEEK_LABELS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const MONTH_LABELS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const DAY_PREFIX = ['初', '十', '廿', '三']
const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const HOUR_START_MAP = {
  甲: 0,
  己: 0,
  乙: 2,
  庚: 2,
  丙: 4,
  辛: 4,
  丁: 6,
  壬: 6,
  戊: 8,
  癸: 8,
}
const ZQ_NAMES = ['春分', '谷雨', '小满', '夏至', '大暑', '处暑', '秋分', '霜降', '小雪', '冬至', '大寒', '雨水']
const SOLAR_TERM_NAMES = [
  '春分', '清明', '谷雨', '立夏', '小满', '芒种',
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
]
const JIE_NAMES = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒']
const MONTH_BRANCH_BY_JIE = {
  立春: '寅',
  惊蛰: '卯',
  清明: '辰',
  立夏: '巳',
  芒种: '午',
  小暑: '未',
  立秋: '申',
  白露: '酉',
  寒露: '戌',
  立冬: '亥',
  大雪: '子',
  小寒: '丑',
}
const MONTH_START_GAN_BY_YEAR_GAN = {
  甲: 2,
  己: 2,
  乙: 4,
  庚: 4,
  丙: 6,
  辛: 6,
  丁: 8,
  壬: 8,
  戊: 0,
  癸: 0,
}
const MG_BY_ZQ_NAME = {
  春分: 0, 谷雨: 1, 小满: 2, 夏至: 3, 大暑: 4, 处暑: 5,
  秋分: 6, 霜降: 7, 小雪: 8, 冬至: 9, 大寒: 10, 雨水: 11,
}
const ZHONGQI_ITEMS = ZHONGQI_DATA.map((row) => {
  const parts = row.split('|')
  const name = parts[0]
  const timeText = parts[1]
  const nums = timeText.match(/\d+/g).map(Number)
  return {
    name,
    timeText,
    time: Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], 0),
  }
})
const SOLAR_TERM_ITEMS = SOLAR_TERM_DATA.map((row) => {
  const parts = row.split('|')
  const name = parts[0]
  const timeText = parts[1]
  const nums = timeText.match(/\d+/g).map(Number)
  return {
    name,
    timeText,
    time: Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4], 0),
  }
})

// 内部一律用“钟面时间”计算：把年月日时分秒按 UTC 编成毫秒数（下称 wall），不经过设备时区。
// 用户输入的就是北京时间的钟面读数，按本地 Date 算会让设备时区的夏令时混进来：
// 中国 1986–1991 年夏天（以及 1940 年代、1919 年）、设备在有夏令时的地区时，日柱和农历日期会差一天。
// 对外的函数既接受 Date（读它的本地年月日时分秒），也接受 wall 毫秒数。
const DAY_MS = 86400000
const BEIJING_OFFSET_MS = 8 * 3600000

function toWall(date) {
  if (typeof date === 'number') return date
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
}

function wallParts(wall) {
  const d = new Date(wall)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), week: d.getUTCDay() }
}

function formatWallDateTime(wall) {
  const p = wallParts(wall)
  return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`
}

// 农历：每个农历月一个字节（见 calendar-data.js），首次用到时展开成各月的起始天数，查某天用二分
let lunarMonths = null

function getLunarMonths() {
  if (!lunarMonths) {
    const bytes = new Uint8Array(wx.base64ToArrayBuffer(LUNAR_MONTHS_BASE64))
    const starts = new Array(bytes.length)
    let day = 0
    for (let i = 0; i < bytes.length; i++) {
      starts[i] = day
      day += bytes[i] & 0x40 ? 30 : 29
    }
    lunarMonths = { bytes, starts }
  }
  return lunarMonths
}

// 自 1900-01-01 起第 offset 天的农历月、日；超出表的范围时按表的首尾那天算
function lunarAt(offset) {
  const { bytes, starts } = getLunarMonths()
  const o = Math.min(Math.max(offset, 0), LUNAR_DAYS - 1)
  let lo = 0, hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= o) lo = mid
    else hi = mid - 1
  }
  const b = bytes[lo]
  return { month: b & 0x0f, day: o - starts[lo] + 1, isLeap: (b & 0x80) > 0 }
}

// 日干支按天数推算：1900-01-01 甲戌
function dayGanZhi(offset) {
  return `${GAN_LIST[((offset % 10) + 10) % 10]}${ZHI_LIST[((offset + 10) % 12 + 12) % 12]}`
}

function pad(num) {
  return String(num).padStart(2, '0')
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDateTime(date) {
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatTermShort(timeText) {
  const nums = timeText.match(/\d+/g)
  if (!nums || nums.length < 5) return timeText
  return `${nums[1]}.${nums[2]} ${nums[3]}:${nums[4]}`
}

// wall 是北京时间的钟面读数，减 8 小时得到真实时刻
function getSolarLongitude(wall) {
  const d = (wall - BEIJING_OFFSET_MS - Date.UTC(2000, 0, 1, 12, 0, 0)) / DAY_MS
  const L = (280.46646 + 0.9856474 * d) % 360
  const M = ((357.52911 + 0.98560028 * d) % 360) * Math.PI / 180
  const C = 1.914602 * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  return ((L + C) % 360 + 360) % 360
}

function signedAngleDiff(longitude, target) {
  return ((longitude - target + 540) % 360) - 180
}

function findSolarTermTime(aroundWall, targetLongitude, direction) {
  let hi
  let lo
  if (direction < 0) {
    hi = aroundWall
    while (signedAngleDiff(getSolarLongitude(hi), targetLongitude) > 0) hi -= DAY_MS
    lo = hi
    hi += DAY_MS
  } else {
    lo = aroundWall
    while (signedAngleDiff(getSolarLongitude(lo), targetLongitude) < 0) lo += DAY_MS
    hi = lo
    lo -= DAY_MS
  }

  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2
    if (signedAngleDiff(getSolarLongitude(mid), targetLongitude) >= 0) hi = mid
    else lo = mid
  }
  return hi
}

function getZhongqiInfo(date) {
  const baseTime = Math.floor(toWall(date) / 60000) * 60000
  let prev = null
  let next = null
  for (let i = 0; i < ZHONGQI_ITEMS.length; i++) {
    const item = ZHONGQI_ITEMS[i]
    if (item.time <= baseTime) prev = item
    if (item.time > baseTime) {
      next = item
      break
    }
  }
  if (prev && next) {
    return {
      prevName: prev.name,
      nextName: next.name,
      prevTime: prev.timeText,
      nextTime: next.timeText,
      prevText: `${prev.name} ${prev.timeText}`,
      nextText: `${next.name} ${next.timeText}`,
      sectorIndex: MG_BY_ZQ_NAME[prev.name],
    }
  }

  const lon = getSolarLongitude(baseTime)
  const idx = Math.floor(lon / 30)
  const prevTarget = idx * 30
  const nextTarget = ((idx + 1) % 12) * 30
  const prevTime = formatWallDateTime(findSolarTermTime(baseTime, prevTarget, -1))
  const nextTime = formatWallDateTime(findSolarTermTime(baseTime, nextTarget, 1))
  return {
    prevName: ZQ_NAMES[idx],
    nextName: ZQ_NAMES[(idx + 1) % 12],
    prevTime,
    nextTime,
    prevText: `${ZQ_NAMES[idx]} ${prevTime}`,
    nextText: `${ZQ_NAMES[(idx + 1) % 12]} ${nextTime}`,
    sectorIndex: idx,
  }
}

function getSolarTermInfo(date) {
  const baseTime = Math.floor(toWall(date) / 60000) * 60000
  let prev = null
  let next = null
  for (let i = 0; i < SOLAR_TERM_ITEMS.length; i++) {
    const item = SOLAR_TERM_ITEMS[i]
    if (item.time <= baseTime) prev = item
    if (item.time > baseTime) {
      next = item
      break
    }
  }
  if (prev && next) {
    return {
      prevName: prev.name,
      nextName: next.name,
      prevTime: prev.timeText,
      nextTime: next.timeText,
      prevShort: formatTermShort(prev.timeText),
      nextShort: formatTermShort(next.timeText),
      prevText: `${prev.name} ${prev.timeText}`,
      nextText: `${next.name} ${next.timeText}`,
      sectorIndex: SOLAR_TERM_NAMES.indexOf(prev.name),
    }
  }

  const lon = getSolarLongitude(baseTime)
  const idx = Math.floor(lon / 15)
  const prevTarget = idx * 15
  const nextTarget = ((idx + 1) % 24) * 15
  const prevTime = formatWallDateTime(findSolarTermTime(baseTime, prevTarget, -1))
  const nextTime = formatWallDateTime(findSolarTermTime(baseTime, nextTarget, 1))
  return {
    prevName: SOLAR_TERM_NAMES[idx],
    nextName: SOLAR_TERM_NAMES[(idx + 1) % 24],
    prevTime,
    nextTime,
    prevShort: formatTermShort(prevTime),
    nextShort: formatTermShort(nextTime),
    prevText: `${SOLAR_TERM_NAMES[idx]} ${prevTime}`,
    nextText: `${SOLAR_TERM_NAMES[(idx + 1) % 24]} ${nextTime}`,
    sectorIndex: idx,
  }
}

function getGanzhiYearByLichun(wall) {
  const year = wallParts(wall).y
  const lichun = SOLAR_TERM_ITEMS.find((item) => item.name === '立春' && item.timeText.indexOf(`${year}-`) === 0)
  const effectiveYear = lichun && wall < lichun.time ? year - 1 : year
  const offset = ((effectiveYear - 1984) % 60 + 60) % 60
  return `${GAN_LIST[offset % 10]}${ZHI_LIST[offset % 12]}`
}

function getCurrentJie(wall) {
  const baseTime = wall
  let prev = null
  for (let i = 0; i < SOLAR_TERM_ITEMS.length; i++) {
    const item = SOLAR_TERM_ITEMS[i]
    if (item.time > baseTime) break
    if (JIE_NAMES.indexOf(item.name) >= 0) prev = item
  }
  if (prev) return prev
  return null
}

function getGanzhiMonthByJie(wall, yearGz, fallbackMonthGz) {
  const jie = getCurrentJie(wall)
  if (!jie) return fallbackMonthGz
  const branch = MONTH_BRANCH_BY_JIE[jie.name]
  if (!branch) return fallbackMonthGz
  const yearGan = yearGz.charAt(0)
  const startGan = MONTH_START_GAN_BY_YEAR_GAN[yearGan]
  if (typeof startGan !== 'number') return fallbackMonthGz
  const monthBranches = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑']
  const offset = monthBranches.indexOf(branch)
  if (offset < 0) return fallbackMonthGz
  return `${GAN_LIST[(startGan + offset) % 10]}${branch}`
}

function getDayLabel(day) {
  if (day === 10) return '初十'
  if (day === 20) return '二十'
  if (day === 30) return '三十'
  const prefix = DAY_PREFIX[Math.floor((day - 1) / 10)]
  const suffix = DAY_LABELS[(day - 1) % 10]
  return `${prefix}${suffix}`
}

function getMonthLabel(month, isLeap) {
  const label = `${MONTH_LABELS[month - 1]}月`
  return isLeap ? `闰${label}` : label
}

// 自 1900-01-01 起的第几天
function getOffset(wall) {
  const p = wallParts(wall)
  return Math.floor((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(1900, 0, 1)) / DAY_MS)
}

// 23:00 及以后（晚子时）的日柱按次日计
function getGanzhiDayOffset(wall) {
  return getOffset(wallParts(wall).h >= 23 ? wall + DAY_MS : wall)
}

function getCalendarInfo(date) {
  const wall = toWall(date)
  const parts = wallParts(wall)
  const offset = getOffset(wall)
  const dayOffset = getGanzhiDayOffset(wall)
  const { month, day, isLeap } = lunarAt(offset)
  const gzDay = dayGanZhi(dayOffset)
  // 年、月干支按立春、各节算；节气表覆盖 1898–2201，月干支的兜底值（表前无节）实际用不到
  const gzYear = getGanzhiYearByLichun(wall)
  const gzMonth = getGanzhiMonthByJie(wall, gzYear, '')
  const jieqi = getSolarTermInfo(wall)

  return {
    solarDate: `${parts.y}-${pad(parts.m)}-${pad(parts.d)}`,
    week: WEEK_LABELS[parts.week],
    lunar: `${getMonthLabel(month, isLeap)}${getDayLabel(day)}`,
    gzYear,
    gzMonth,
    gzDay,
    jieqiPrev: jieqi.prevText,
    jieqiNext: jieqi.nextText,
    jieqiPrevName: jieqi.prevName,
    jieqiNextName: jieqi.nextName,
    jieqiPrevShort: jieqi.prevShort || formatTermShort(jieqi.prevTime),
    jieqiNextShort: jieqi.nextShort || formatTermShort(jieqi.nextTime),
  }
}

// 农历月、日的数字（小六壬起课用）；23 点起的晚子时按次日算，与日柱一致
function getLunarMonthDay(date) {
  const wall = toWall(date)
  return lunarAt(getGanzhiDayOffset(wall))
}

function getHourGanZhi(dayGan, hourIndex) {
  const start = Object.prototype.hasOwnProperty.call(HOUR_START_MAP, dayGan) ? HOUR_START_MAP[dayGan] : 0
  const ganIndex = (start + hourIndex) % 10
  return `${GAN_LIST[ganIndex]}${ZHI_LIST[hourIndex]}`
}

module.exports = {
  lunarAt,
  dayGanZhi,
  pad,
  formatDate,
  formatDateTime,
  getZhongqiInfo,
  getSolarTermInfo,
  getCalendarInfo,
  getHourGanZhi,
  getLunarMonthDay,
  toWall,
  wallParts,
}

}
defs["utils/calendar-data.js"] = function (module, exports, require) {
// 农历表（1900-01-01 至 2100-12-31，共 73414 天）。原为逐日 5 字节的表，2026-12-09 为缩小小程序包改成每个农历月一个字节，
// 由 scripts/pack_lunar_calendar.cjs 生成；tests/lunar-calendar.cjs 把它还原成原表并用原表的 SHA-256 核对。
// 每字节：第 7 位闰月，第 6 位大月（30 天），低 4 位月份。1900-01-01 是十二月初一
module.exports = { LUNAR_DAYS: 73414, LUNAR_MONTHS_BASE64: 'TAFCAwRFBkdIiElKC0wBQgMERQZHCElKSwxBAkMEBUYHSAlKS0wBQgNEBYVGBwhJSgtMQUIDRAUGRwgJSksMQUIDREUGB0gJSgtMAUJDBMQFRgdICUoLTAFCA0QFRkcISQpLDEECA0RFBkcISUoLTAFCggNEBUYHSElKC0wBQgMERQZHCElKSwxBAkMEBUaGB0hJCktMQQJDBAVGBwhJSgtMQUIDRAUGRwgJSgtMQUIDRAXFBkcICUoLTEECQ0QFRgdICUoLDEFCA0QFRkcISQpLDEECgkMERUYHSEkKSwxBAgNEBUYHSEkKS0wBQgMERQYHx0gJSktMAUIDBEUGB0gJSktMQQJDBAVGBwhJCktMQQJDRAWFRgcISQpLTAFCQwRFBkcICUoLTAFCQwRFRgdICUoLDEECQwTERQZHSAlKC0wBAkMERQZHSAlKSwxBAgNEBUYHSAlKS0wBQoIDRAUGRwhJSktMAUIDBEUGB0gJSktMAUJDBAVGhgdICUpLDEFCA0QFRgcISQpLDEFCQwRFBkcICUoLTAFCQwRFxQZHCEkKC0wBQgNERQZHCElKC0wBAkMERQZHSAlKSwxBAgPDBAVGRwhJSksMQQIDRAUGRwhJSksMQUIDBEUGB8cISUoLTEFCAwRFBgdICUoLTEFCA0QFRgcISQpLDEFCA0RFBsYHCEkKSwxBAkNEBUYHSAlKC0wBQgNEBUZHCEkKSwxBAkMExAVGB0hJCktMAQJDBAVGB0hJSgtMQQIDRAUGRwhJSgtMQUKCA0QFBkcISQpLTEECQwRFBgdICUoLTEECQ0QFRgeHSAlKC0wBQkMERUYHCEkKSwxBAkNEBUYHSAlKC0wBQgNEBcUGR0gJSgtMAUIDBEVGB0hJCksMQQJDBAVGB0hJCktMAUIDwwQFRgdICUpLTAFCA0QFBkcISQpLTEECQwRFBgdIiEkKSwxBQkMERQYHSAlKC0wBQkMERQZHCEkKSwxBAkMERUaGRwhJCksMQQJDBEUGR0gJSgtMAUIDBEUGR0gJSksMQQJDBIRFBkcISUpLDEECQwQFRgdICUpLTAFCA0QFBkcICUpLDEFCQ4NEBQZHCAlKSwxBQgNERQYHSAlKC0wBQgNERQZHh0gJSgtMAUIDRAVGRwhJCksMQQIDRAVGRwhJSgtMAUIDBEWFRgdISUoLTAFCAwRFBkcISUoLTEECQwQFRgcISUoLTEFCA0SEBUYHCElKC0xBQgNEBQZHCAlKC0xBQgNEBUYHSIgJSgtMQQJDRAVGB0gJSgsMQQJDRAVGRwhJCksMQQIDRAVGxgdISQpLDEECA0QFRgdISQpLTAFCAwRFBgdISQpLTEECQwSERQYHSAlKS0xBAkMEBUYHCEkKS0xBAkNEBQZHCAlKiktMAUJDBEUGRwgJSgtMAUJDBEVGB0gJSgsMQQJDBEVGhkdICUoLDEECQwRFBkdICUpLDEECA0QFRgdICUpLTAFCAwRFhQZHCElKS0wBQgMERQYHSAlKS0wBQkMEBUYHCEkKS0wBQkODRAVGBwhJCksMQUJDBEUGRwgJSgtMAUJDBEUGR0iICUoLTAFCA0RFBkcISUoLDEECQwRFBkdICUpLDEECA0QFhUZHCElKC0xBAgNEBQZHCElKSwxBQgMERQYHSAlKSwxBQgNEhEUGB0gJSgtMQUIDRAVGBwhJCksMQUIDREUGRwgJSgtMAUKCQ0QFRgdICUoLTAFCA0QFRkcISQpLDEECQwRFBkeHSEkKS0wBAkMEBUYHSElKC0xBAgNEBQZHCElKC0xBQgMERYUGRwhJCktMQQJDBEUGB0gJSgtMQQJDRAVGBwhJCksMQQJDRIRFBkcISQpLDEECQwRFRgdICUoLTAFCA0QFRgdISYlKC0wBQgMERQZHSEkKSwxBAkMEBUYHSEkKS0wBQgNEBQbGB0gJSktMAUIDRAUGRwhJCktMQQJDBEUGB0gJCktMAUJDRIRFBgdICUoLTAFCQwRFBkcISQpLDEECQwRFRgdICUoLTAFCggNERQZHSAlKC0wBQgMERQZHSAlKSwxBAkMEBUaGRwhJSksMQQJDBAVGBwhJSksMQUIDRAUGRwgJSksMQUJDBEWFBkcICUpLDEFCA0QFRgdICQpLTAFCA0RFBkcISQpLDAFCQ4NEBUZHCEkKSwxBAgNEBUZHCElKC0wBQgMERQZHCElKS4tMAUIDBEUGRwhJSgtMQQJDBAVGBwhJSgtMQUIDRAUGxgcISQpLTEFCA0QFBkcICUoLTEFCA0QFRgdICQpLDEFCA0RFhUYHSAlKCwxBAkNEBUYHSEkKSwwBQgNEBUZHCElKC0wBQoIDRAVGB0hJCktMAUIDBEUGB0hJCktMQQJDBAVGB4dICUpLTEECQwQFRgcISQpLTEECQwRFBkcICUoLTEECQ0QFxQZHCAlKC0wBQkMERUYHSAkKSwxBAkMERUYHSEkKSwwBQgPDBEUGR0gJSksMQQIDRAUGR0gJSktMAUIDBEUGB0iISUpLTAFCAwRFBgdICUpLTAFCQwQFRgcISQpLTAFCQwRFBsYHCEkKSwxBQkMERQZHCAlKC0wBQkMERQZHSAkKSwxBAkMExAVGRwhJSgsMQQJDBEUGRwhJSksMQQIDRAUGRwhJSksMQUIDg0QFBkcISUpLDEFCAwRFBgdICUpLDEFCA0QFRgeHSAlKC0xBQgNEBUYHCEkKSwxBQgNERQZHCAlKC0wBQgNERYVGB0gJSgtMAUIDRAVGRwhJCksMQQJDBAVGRwhJSgtMAUIDRIQFRgdISUoLTAFCA0QFBkcISUoLTEECQwRFBgdIiEkKS0xBAkMERQYHSAlKC0xBAkNEBUYHCEkKSwxBAkNEBUaGRwhJCksMQQJDBEVGB0gJSgtMAUIDRAVGB0hJCksMQQJDBIRFBkdISQpLDEECQwQFRgdISQpLTAFCA0QFBkcISQpLTEECQ4NEBQZHCAlKS0wBQkMERQYHSAkKS0wBQkNEBQZHh0gJCktMAUJDBEUGRwhJCksMQQJDBEVGB0gJSgtMAUIDBEXFBkdICUoLTAFCAwRFBkdICUpLDEECQwQFRgdICUpLTAFCA0SEBUYHCElKSwxBQgNEBQYHSAlKSwxBQkMERQYHSIgJSksMQUIDRAVGB0gJCksMQUIDREUGRwhJCksMAUJDBEUGxkcISQpLDAFCA0QFRkcISUoLTAFCAwRFBkcISUpLDEECQwSERQYHSElKC0xBAkMEBQZHCElKC0xBQgNEBQYHSAlKC0xBQoJDRAUGRwgJSgtMQUIDRAVGB0gJCksM' }

}
defs["utils/solar-term-data.js"] = function (module, exports, require) {
// 节气、中气表（1898–2201，北京时间，到分钟）。原为两份明文数组，2026-12-09 为缩小小程序包压成紧凑编码，
// 由 scripts/pack_solar_terms.cjs 生成，还原后与原表逐字相同（tests/solar-terms.cjs 用原表的 SHA-256 核对）。
// 节气按小寒起循环；首条明文，之后每两位字符是与上一条相差的分钟数减 21000
const NAMES = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至']
const FIRST = "小寒|1898-01-05 14:24"
const CODE = 'DREGFyH4KlNaQcTRV1X4ZNZ4ZkYsWzUpRvO9L0JNGpE6DgDGDIENFpH/KbNfQVTVVwX6ZNZ4ZpYpW9UjR7O1L/JEGyEwDoC7DREDFyH0KmNVQfTMV5XyZVZzZuYmW9UlR4O5L6JIGsE0DiDADLEHFtH6KhNdQZTVVyX8ZLZ8ZkYvW1UrRyO+L4JMGrE3DgDDDIELFpH8KdNdQXTSVzX2ZQZzZrYlW/UhR9O2MCJGG2EyDqC8DSECFxHyKkNTQdTLV4XyZRZ0ZqYpW6UpR1O+L6JOGsE6DhDFDIELFoH7KbNcQUTUVuX8ZLZ8ZmYuW5UpR3O7L8JJGvE2DkDCDMEIFtH5KgNZQZTPV1XyZSZwZuYjXAUhR8O2MAJGGzEyDpC+DSEEFzH2KkNXQcTNV0X0ZNZ2ZlYrW2UrRyPAL4JQGrE8DgDGDHEMFoH9KZNeQTTUVuX5ZKZ5ZmYqW8UnR6O6MBJJG0EzDoC+DPEDFuH0KiNUQcTLV4XxZUZxZuYkW+UkR6O4L+JKGwE1DmDADNEGFuH2KgNZQYTRVyX5ZMZ6ZlYuW1UrRyO/L3JPGrE6DhDGDJENFpH8KaNcQTTSVvX2ZMZ1ZpYnW+UjR8O3MCJGG1EyDrC9DTEDFyHyKkNSQbTJV2XvZSZxZsYoW8UpR4O9L8JNGsE4DiDCDKEIFqH5KdNbQUTTVuX6ZJZ8ZlYwW4UsR2O/L8JMGuE2DiDBDKEHFqH4KdNaQXTQVzX0ZQZxZtYkXBUiR+O3MDJHG2EyDpC8DRECFwHyKjNTQcTLV1XyZQZ0ZnYrW4UrR1PBL7JSGtE9DhDGDHEKFmH5KXNaQPTSVsX6ZJZ6ZnYtW7UrR6O9MBJMG0E2DoDADOEEFsH0KdNTQXTJV0XwZTZxZwYlXCUkR+O5MCJJGzE1DoC/DQEEFvH0KhNUQYTMVxX1ZLZ4ZlYvW3UuR1PCL5JRGsE8DhDHDIENFnH8KZNcQQTRVrX1ZJZ1ZnYoW+UmR+O7MEJKG4E0DrC+DREDFwHyKiNRQaTIV1XtZRZvZsYmW+UnR8O+MAJOGyE4DmDBDMEGFqH3KcNXQVTQVuX5ZJZ7ZkYwW3UtR2PBL7JQGvE7DiDFDJEKFnH6KZNaQUTQVwX1ZOZzZsYlXAUiR+O3MEJHG3EzDsC9DTEDFyHxKjNSQaTIV2XwZQZzZqYqW7UqR3PAL7JRGuE7DiDGDIEKFnH5KYNZQQTRVrX5ZIZ8ZmYwW7UuR6PAL/JOGxE3DlDADLEFFqH1KcNVQVTLVzXxZSZyZwYnXDUmSBO6MEJJG1EyDpC8DPEAFuHxKhNSQZTKVzX0ZNZ3ZoYvW6UvR3PEL8JTGtE9DgDGDGEKFkH5KWNZQOTQVqX3ZIZ4ZnYsW9UqR/O+MGJNG4E3DrC/DPEDFsHwKdNPQVTGVyXtZSZvZvYnXCUoR/O/MDJOG1E5DoDBDNEEFrHyKbNSQSTLVtX1ZJZ6ZmYxW6UwR4PEL9JTGvE9DiDHDIEKFmH5KXNZQPTOVrXzZKZzZqYnXBUmSBO7MGJKG5E0DsC+DSEDFwHxKhNQQYTFVzXtZOZvZqYnW+UqR7PCMAJTGyE8DlDEDKEHFoH2KYNWQPTOVqX2ZHZ5ZkYvW6UvR6PDMBJSGzE8DlDEDJEHFnH1KYNVQSTLVvXxZPZyZtYmXDUkSBO6MGJKG5E0DsC9DREBFvHvKgNPQYTHVzXxZOZ1ZpYsW7UtR4PCL9JSGvE+DiDHDIELFmH5KVNYQNTOVoX3ZGZ5ZmYtW9UsR9O/MEJOG2E4DpDBDOEEFrHzKbNRQUTGVwXtZQZwZvYnXEUpSCO9MGJMG2E1DpC9DOEBFsHwKcNRQVTJVvXzZLZ5ZnYyW7UyR5PHL+JUGvE9DgDFDFEJFjH4KVNYQOTPVrX1ZJZ2ZpYrXAUqSBO+MIJNG5E2DrC+DPEAFtHuKeNNQWTFVzXsZRZwZuYnXBUrR/PCMEJTG2E7DoDCDLEEFnHxKWNRQOTKVpX1ZIZ7ZmYzW8UzR7PHMBJWGzE/DkDGDJEHFkH0KUNTQMTKVrXxZMZ0ZuYpXFUpSEO9MJJLG6E1DtC9DSEAFvHuKeNMQWTDVxXtZOZyZrYrW/UvR9PGMBJVGxE+DlDGDJEJFmH3KVNVQMTLVmX0ZEZ3ZkYvW8UwR+PFMGJUG3E8DpDDDMEGFoHyKYNRQQTGVtXsZOZuZuYmXEUpSEO/MKJOG7E3DtC+DQD/FtHtKcNNQUTGVvXwZMZ2ZnYvW8UxR6PHL/JXGxFADjDIDHEKFjH3KUNWQLTOVoX1ZHZ2ZnYsW+UrR/PAMGJPG5E4DsDBDQEDFtHwKcNOQUTDVwXrZQZuZvYmXDUpSBPAMGJRG3E6DpDBDNEDFpHwKZNQQPTHVrXyZHZ5ZnYyW8U1R7PJMAJXGxE/DiDGDGEIFiH1KTNVQLTMVpXzZKZ1ZsYrXEUqSFO/MJJNG6E1DsC8DPD+FtHsKdNLQWTDVyXsZQZxZtYqXCUuR/PGMDJVG1E9DlDEDJEFFlHyKUNRQLTJVnX0ZFZ5ZkYyW8UyR+PIMFJXG3E/DoDFDKEFFkHxKTNPQMTFVqXtZMZxZvYpXHUqSGPAMMJOG9E3DuC9DRD+FsHrKaNKQRTCVtXtZMZ0ZrYvXAUzR+PJMCJXGyFADkDHDHEIFkH1KSNUQJTLVkX0ZDZ3ZmYuW/UvSBPFMIJSG6E6DrDCDOEDFqHwKZNOQQTDVtXpZOZtZtYnXEUqSGPCMLJSG8E6DsC/DOEAFpHsKZNLQPTEVrXvZIZ2ZnYyW8U1R9PMMDJaGzFCDkDIDGEHFhH0KQNTQITKVnXzZIZ2ZqYtXCUsSFPAMLJPG8E5DtC/DQEAFrHtKaNKQTTBVwXqZQZwZuYqXDUtSCPDMHJUG3E8DpDEDMEFFnHwKVNPQKTHVmXxZEZ5ZlYzW8U1R+PLMEJYG2FADmDHDIEIFjHzKSNRQJTGVoXuZJZyZuYrXHUsSJPBMNJQG8E3DtC8DQD9FrHqKaNJQSTBVvXrZOZyZtYuXDUzSBPKMFJZG0E/DkDFDHEFFiHyKSNSQJTKVlX0ZEZ4ZlYxW+UzSBPIMJJXG5E+DqDDDLEEFlHvKUNNQMTDVrXrZNZvZuYoXHUrSIPCMOJTG/E7DvC/DPD+FpHpKWNHQOS/VrXsZKZ1ZqYyXAU2SAPNMEJcG1FDDlDJDHEHFhHyKONRQFTIViXyZFZ4ZoYwXDUwSFPFMLJTG7E7DsDADPECFpHtKYNKQQS/VtXoZNZuZvYoXGUtSGPGMKJVG7E8DrDCDNECFoHuKVNMQLTDVmXtZEZ1ZlYxW9U3R/PNMGJdG3FDDnDIDHEHFhHyKPNQQHTGVkXvZGZzZqYrXGUtSJPDMOJSG/E5DvC+DQD9FqHoKZNGQRS+VuXqZOZwZuYsXDUxSDPIMHJYG3FADnDFDKEEFkHwKSNOQITHVkXyZEZ4ZlYyW9U0R/PKMHJYG4FADoDGDKEGFkHxKSNNQJTDVoXrZKZwZuYqXHUsSJPDMPJRG/E5DuC+DPD9FpHoKYNGQOS+VqXqZLZ0ZrYyXDU3SCPOMHJbG1FCDkDGDFEGFfHxKNNPQFTIViXyZFZ4ZoYyXDU0SFPJMMJWG7E8DqDBDLEAFlHrKUNJQNTAVrXpZOZvZwYpXJUuSKPGMPJVG/E8DtDADOD/FmHpKTNHQJS/VnXrZGZ2ZnYzW/U5SBPQMIJfG5FGDnDKDHEHFeHwKLNNQCTEVgXvZEZ1ZqYvXHUySKPHMQJUHAE8DvDADQD+FoHpKVNFQMS8VrXmZNZuZwYsXIUySIPKMMJYG7E/DrDEDLEDFlHuKSNLQITDViXuZBZ2ZkYzW+U3SCPOMJJdG5FEDpDIDIEHFiHyKPNOQGTDVkXrZGZvZsYpXHUuSLPFMTJVHCE8DwC/DQD9FpHmKWNEQOS8VqXoZLZwZsYuXEU1SFPOMJJdG6FDDoDHDIEFFgHvKNNNQETGViXxZEZ4ZmYzXAU1SDPLMKJZG7FADrDEDLEEFkHuKRNLQJTAVpXpZMZvZwYqXJUtSKPEMPJUG/E8DvDADQD/FpHoKVNFQLS8VnXpZHZ0ZpYyXCU4SDPQMHJfG3FFDmDIDGEHFfHxKLNOQCTEVgXvZDZ3ZpYxXGU1SJPKMPJWG+E7DsC/DND9FmHoKUNGQMS8VrXnZOZvZxYrXLUxSLPKMPJYG9E+DqDBDKD+FkHpKRNIQITBVkXtZFZ2ZmY0W/U6SCPRMJJgG5FGDnDJDGEFFeHvKKNMQCTCVhXtZFZzZsYtXIUxSMPIMUJWHEE8DyC/DPD7FmHkKSNBQJS4VpXkZMZwZwYvXIU3SJPOMNJdG8FDDpDGDJECFhHrKMNJQBTBVfXuZCZ4ZnY1XCU5SFPQMMJcG7FDDpDGDJEFFhHuKONJQFS/VkXoZIZuZuYqXLUvSOPIMUJWHDE8DyC/DQD9FoHlKUNBQKS5VmXlZGZwZpYwXDU5SGPSMMJiG7FIDoDKDHEFFeHuKJNLQATCVeXuZAZ2ZnYyXDU3SJPNMQJaHAFBDtDDDMEAFjHpKQNFQHS8VoXmZMZuZwYrXLUwSMPJMSJYHAE/DvDBDOD/FmHnKSNFQIS8VkXqZEZ1ZmYzXBU5SDPSMJJgG5FHDoDLDHEHFfHwKLNLQBTCVeXsZDZ0ZqYvXHU0SMPKMTJXHCE9DwDADOD8FmHmKSNCQJS5VoXkZMZvZwYuXLU2SNPOMQJcG+FBDqDDDJD/FhHpKONHQDTBVhXtZDZ5ZmY2XCU8SGPSMMJgG7FFDnDHDGEDFeHtKKNKQCTBViXrZHZyZuYtXLUxSPPKMVJYHFE9DzC/DQD6FmHjKRM+QIS3VmXkZJZwZtYwXHU5SKPSMPJiG+FHDrDJDIEEFdHrKINHP+S/VbXtZAZ3ZoY2XFU6SKPRMQJdG/FDDsDFDLEBFhHpKNNEQES7VjXlZJZuZxYsXOUzSQPLMVJZHDE+DwDADPD8FnHlKSNCQHS5VkXlZEZxZoYyXDU7SGPVMMJjG8FIDpDKDHEGFdHuKJNKP+TBVcXrZAZ0ZmYxXFU3SMPOMUJcHEFBDwDBDND9FjHkKPNBQGS4VmXjZLZtZxYsXMU0SOPOMUJdHCFCDuDDDMD+FhHmKNNDQDS8VhXqZDZ3ZnY1XCU7SFPUMLJiG7FHDpDJDHEGFcHuKINJP/S/VfXqZFZyZsYvXKUzSPPKMVJYHEE+DyDADRD8FmHjKRM+QHS0VlXhZJZuZuYvXKU5SMPSMRJgG/FFDsDGDIECFeHpKKNFP/S9VbXsY/Z3ZnY3XEU+SKPUMQJhG9FFDpDFDHEBFdHpKKNFQCS8VhXnZIZvZwYuXOU0SSPMMYJaHGE+DxC/DOD5FlHhKQM+QHS2VlXkZGZwZqYyXFU7SJPWMPJlG+FKDqDKDHEEFcHrKGNGP7S/VZXsY/Z2ZnY0XFU6SNPRMVJfHEFEDwDEDMD+FhHkKLM/QCS2ViXiZJZuZxYuXPU2SSPPMXJcHFFCDxDBDOD9FjHkKNM/QDS3VgXmZDZ0ZoY2XEU/SHPXMOJkG9FIDpDKDGEGFcHtKHNJP9S/VbXqZAZzZpYxXJU3SQPOMXJcHHFADzDBDPD8FkHjKPM9QFS0VkXgZIZrZvYtXLU4SQPSMWJhHEFGDvDFDLD/FfHmKKNCP+S7VcXqY/Z3ZmY3XEU+SJPWMQJkG/FIDqDJDHEDFbHqKHNFP+S8VfXoZGZxZvYvXNU1SSPMMYJaHHE/DzC/DQD7FlHhKQM9QGS0VjXiZIZuZtYxXIU6SLPVMQJjG/FIDrDJDJEDFeHqKHNFP8S9VZXrY+Z2ZnY2XGU9SNPUMUJhHCFEDtDEDJD/FdHmKJNBQAS3VhXjZIZuZyYvXRU2SWPPMaJdHGFADxC/DMD5FiHfKNM9QDS2ViXlZFZzZqY2XGVASKPZMQJmG+FKDpDJDEEDFZHqKENGP6S+VaXrZAZ1ZpYzXJU6SRPSMYJfHHFEDyDDDND7FhHgKKM7QASxVhXfZIZtZxYuXPU4STPTMZJiHHFGDyDEDND9FgHiKIM9P8S1VbXlY/Z1ZoY4XHVBSLPaMRJnG/FKDrDKDGEEFaHpKENEP5S7VZXmZCZxZsYxXOU4SUPQMbJeHIFBDzDADQD6FkHhKOM7QESxVhXeZGZqZtYuXKU6SQPWMVJmHDFJDvDIDJECFdHoKGNDP7S5VYXoY8Z0ZlY1XEU/SMPYMUJnHDFJDuDHDIEBFbHmKFNBP8S4VdXjZFZvZvYuXQU2SVPQMbJeHKFBD1DADPD6FjHeKNM6QCSzVhXjZGZwZrY0XHU+SLPXMRJmG/FKDrDKDHEEFbHqKENFP5S8VYXqY/Z2ZoY1XIU8SPPUMWJgHFFEDxDEDMD+FfHkKJM9P+SzVfXfZHZsZxYvXRU4SWPTMbJgHIFDDyDCDMD7FgHhKJM8P/S0VcXkZCZzZqY4XJVDSNPbMTJoG/FKDpDJDDEBFYHoKBNEP5S7VaXoZBZ0ZsY0XOU7SVPUMcJgHJFCDyDBDMD5FgHfKKM6QBSwVhXfZIZrZwYvXOU7STPWMaJmHHFIDyDGDLD+FdHiKFM9P5S2VXXmY+Z1ZnY5XGVCSOPcMVJpHDFMDuDJDHEBFZHlKBM/P3S2VZXjZDZwZvYyXSU6SYPTMfJfHMFCD1DBDQD4FjHdKLM4QASvVfXfZFZtZtYyXMU/SQPaMVJoHDFLDsDKDHECFbHoKENCP4S5VWXnY8Z1ZlY3XHU/SQPYMYJnHGFJDwDHDKD/FdHjKFM9P7SzVbXfZEZrZvYuXRU4SYPTMfJiHNFFD2DCDPD5FhHeKJM3P+SxVcXhZCZxZqY2XIVCSNPcMUJpHCFNDrDLDGECFYHoKANCP2S6VWXpY+Z1ZpY2XLU9SSPVMaJiHIFFDyDEDND8FgHgKJM6P+SwVeXdZGZrZwYuXQU5SVPVMbJjHIFGDzDFDND8FgHhKIM7P7SzVZXjY9Z0ZnY4XIVDSOPdMVJqHCFMDrDJDEEBFXHmKANBP2S4VXXlZAZxZuYzXRU9SZPUMfJhHMFCD0C/DND3FfHcKJM3P/SvVgXfZHZsZwYxXOU+STPaMZJoHFFKDuDHDID+FaHjKCM+P3S3VXXnY8Z3ZmY5XIVCSQPbMYJpHGFMDwDJDHEAFYHiKAM8P2SxVYXgZCZuZwYxXTU7SaPVMhJjHOFFD3DCDQD4FgHbKHM0P8SsVcXcZDZvZtY2XNVESSPdMXJrHDFNDsDKDGEBFYHmJ/NAP0S3VUXmY8Z0ZpY3XMVCSUPaMcJmHJFHDyDEDLD8FdHhKFM6P7SvVbXcZEZpZwYuXRU6SZPXMgJlHNFHD2DEDND6FgHdKHM4P7SwVYXgY/ZxZnY3XIVESQPgMXJuHFFPDtDMDEECFVHlJ9M+PzS3VUXlY+ZzZsY0XQU+SYPXMgJkHMFGD2DCDOD5FeHcKHM1P9SsVfXcZHZsZwYxXQU9SVPYMcJmHJFJDyDHDLD+FdHhKEM7P4SzVWXkY9Z1ZnY6XIVESQPeMXJrHEFNDvDKDHEBFXHkJ/M9P0SyVWXgZAZuZvYzXTU9ScPXMiJkHOFFD3DADPD2FgHaKHM0P8SrVdXbZEZuZvY1XPVDSVPfMaJrHGFMDtDIDGD+FXHiJ/M9P0S2VUXmY8Z2ZoY6XLVESUPeMcJqHJFLDwDHDID8FZHgKBM4P3SvVZXdZDZrZwYwXTU7SbPXMjJlHQFID4DEDQD4FfHaKGMzP4SsVYXcZAZvZqY4XLVGSSPhMZJvHFFRDuDMDFECFVHjJ8M8PwS0VQXkY7ZzZqY4XQVCSZPbMgJnHNFHD1DDDND6FdHdKEM1P6SrVbXaZEZqZwYwXSU9SaPZMgJnHMFJD0DFDMD7FeHeKFM4P4SwVWXgY8ZyZmY4XJVFSRPhMZJuHHFQDuDMDGEBFVHjJ8M8PxSzVSXhY9ZvZsYyXSU+SbPZMkJmHRFHD4DDDPD3FeHZKFMxP7SpVbXaZEZsZwYzXQVBSXPcMdJrHIFMDxDIDID9FZHgJ/M6PzSzVTXlY7Z2ZoY7XKVGSTPfMaJrHHFNDvDJDHD/FYHiJ/M5P0SwVVXeZAZsZwYxXUU8SdPXMkJlHQFGD4DCDQD3FfHaKFMyP6SpVZXaZBZtZtY2XPVGSWPhMcJvHGFPDtDKDDD/FUHhJ7M7PwS0VQXlY7Z1ZpY7XPVGSZPfMhJrHMFKDzDEDJD5FYHbKBM0P3SsVaXbZEZrZyYxXUU+SdPbMjJpHQFJD2DEDND3FdHZKDMzP2SsVXXeY+ZxZqY6XLVHSTPkMbJxHIFTDwDNDGEAFUHhJ4M5PtSwVPXhY6ZyZrY3XTVCSdPdMlJpHRFKD5DEDPD4FdHZKCMwP2SnVXXXZDZqZyYzXUVCScPeMiJrHMFMDzDHDLD8FaHdKBM2P0SuVSXgY6Z0ZnY7XLVJSUPkMcJwHJFQDwDKDGEAFWHiJ9M6PxSvVSXdY9ZrZtYxXTU+SePaMnJoHTFJD6DEDQD3FfHYKEMxP4SoVYXYZBZqZtY0XPVESXPiMeJwHKFRDxDKDHD+FVHgJ7M5PvSxVQXjY6Z1ZoY7XNVGSXPhMfJtHMFNDzDIDID8FYHdJ+M2PzStVWXcZCZsZxYxXVU+SdPYMlJmHQFID4DDDPD4FeHZKFMxP4SqVXXbY/ZvZrY5XNVISUPjMbJxHHFRDuDMDFEAFTHhJ5M6PsSxVOXhY5ZzZqY6XRVGSdPfMlJrHPFKD1DEDKD4FZHYKAMxP1SoVXXYZEZqZzYzXXVCSfPeMkJsHOFLD0DDDJD3FZHZJ/MyP0SsVUXfY9ZzZpY9XMVLSWPmMeJyHJFSDvDMDDD+FSHfJ4M3PsSuVPXfY7ZvZtY1XUVBSfPdMoJqHVFKD7DEDPD3FcHWKAMtP0SjVWXWZBZqZwY0XUVFScPjMjJwHNFQDzDKDID8FWHcJ6M0PtSsVNXfY4Z0ZoY9XPVLSZPmMhJxHMFQDyDKDGD9FVHeJ6M1PvSrVSXaY+ZrZvYyXWVAShPcMoJqHUFKD6DDDPD2FeHXKDMvP2SnVVXYY+ZsZrY2XPVHSYPlMgJzHMFUDxDNDGD/FTHeJ4M2PrSuVMXgY3ZzZnY6XPVIScPjMlJvHRFPD3DIDLD6FXHaJ8MwPxSnVVXXZCZpZzYyXXVBSgPdMnJrHSFLD4DFDND4FbHYKAMvP0SoVUXcY8ZxZrY7XOVKSXPmMdJzHJFTDwDNDFEAFTHhJ4M4PrSuVNXeY5ZwZqY3XTVFSfPeMoJrHTFLD6DEDOD4FbHYKBMuP0SkVWXUZBZpZxYzXXVESgPiMmJvHPFOD0DGDJD4FXHZJ7MzPvSsVPXfY6ZzZpY+XPVNSZPpMhJ0HMFSDwDKDED8FSHcJ3M1PtStVQXdY+ZtZvY1XWVCShPeMqJrHWFLD7DDDOD1FcHUKAMsP0SkVWXWZBZrZvY2XTVHScPlMiJzHOFUDzDMDID9FTHbJ2MzPoSrVKXeY3Z0ZoY9XRVMScPnMlJyHQFSD1DKDID8FVHaJ5MvPtSmVQXXY+ZrZxY0XaVDSkPfMqJsHVFKD5DDDOD1FbHWJ/MtPzSlVTXYY8ZuZrY6XQVMSZPpMhJ1HMFUDxDMDFD+FSHfJ2M2PpStVKXdY2ZwZoY3XSVGSfPjMpJwHVFPD6DHDMD5FYHXJ8MtPwSjVTXUY/ZoZwYyXXVDSiPhMpJwHUFOD4DHDLD3FXHWJ7MuPuSoVPXbY6ZyZpY+XPVNSZPpMgJ2HMFVDxDNDED/FRHdJ1M0PqSrVNXdY6ZvZsY3XVVEShPfMpJsHVFLD6DEDPD2FcHVKAMsPzSiVUXUZAZpZwY1XWVHSePlMlJyHPFRD0DKDID6FUHaJ4MwPqSqVKXdY2ZzZoY+XRVPScPrMlJ1HQFSDzDKDFD7FRHaJ2MwPrSnVPXYY9ZsZxY1XbVESmPhMtJtHXFLD7DCDMDzFZHSJ+MpPySjVUXWY/ZtZuY6XTVLSdPqMkJ3HOFVDzDNDFD9FQHbJ0MyPmSqVIXdY1ZyZoY8XSVKSgPmMpJ0HVFSD5DKDLD6FWHXJ5MrPsSiVPXSY+ZoZyYzXbVFSlPjMtJwHWFOD7DFDND2FZHUJ8MqPuSjVPXXY5ZwZqY9XSVPSdPsMkJ4HNFXDxDNDED+FQHdJ0M0PoSrVJXcY3ZvZqY4XUVHSjPjMsJvHXFOD7DFDOD2FaHVJ+MrPxSiVTXSZAZnZwYzXWVGSiPkMqJzHUFTD4DJDKD5FUHWJ4MtPrSmVLXbY3ZxZoY+XQVPScPsMlJ5HQFXDzDNDGD8FQHaJzMwPoSnVLXaY7ZuZwY2XaVFSlPhMtJtHYFMD7DEDOD0FaHSJ9MpPxSgVTXVY/ZsZwY4XWVLSfPoMlJ2HPFTD0DLDGD8FSHaJ1MxPmSpVHXcY0ZyZoY9XSVOSfPqMoJ1HTFTD2DKDID6FSHYJ2MuPqSjVNXUY8ZpZxY1XcVGSoPkMvJxHYFND7DCDMDzFXHQJ7MnPvShVQXVY8ZuZsY9XUVQSfPuMmJ6HPFXDyDNDCD8FNHZJxMwPlSpVIXdY2ZxZqY6XVVKSiPnMtJzHXFSD7DHDMD3FWHTJ4MpPsSfVQXRY/ZnZyY0XaVHSlPlMtJ0HXFSD7DJDMD3FVHTJ2MoPpSgVJXXY2ZvZqY/XSVSSfPvMnJ7HRFYD0DODFD+FPHaJwMvPjSmVGXYY3ZtZtY5XZVJSnPlMwJxHZFOD8DEDOD0FYHSJ8MnPvSeVRXRY9ZoZwY1XYVKSjPqMqJ3HUFVD2DLDID6FSHYJ1MtPnSlVHXZYzZwZlY9XQVPSfPtMpJ6HUFYD3DODHD8FRHYJzMtPmSkVJXVY5ZpZwY0XaVGSoPlMwJyHaFPD+DFDODzFYHQJ6MlPuSeVQXTY9ZsZuY7XVVOSgPtMmJ6HQFXD0DNDGD8FQHZJyMvPkSoVHXcY0ZyZpY9XTVNShPoMrJ0HWFSD5DJDKD5FVHWJ4MqPrShVNXTY9ZoZyY0XcVHSoPlMvJyHZFQD7DFDMD0FWHRJ4MnPqSgVMXVY4ZvZrY/XVVTSgPyMoJ8HRFZDyDODCD7FMHYJvMuPjSmVHXaY3ZwZtY8XZVMSoPoMwJ0HaFPD8DEDLDzFVHPJ4MlPsSdVRXRZAZpZzY2XcVKSnPpMuJ3HXFVD5DJDJD3FTHSJ0MoPlShVGXXY0ZxZoZAXTVSShPwMqJ9HUFbD3DPDGD9FPHXJvMrPiShVFXTY3ZqZvY4XcVLSrPnM0JzHcFQD+DEDPDyFYHOJ5MjPrSaVOXPY8ZpZvY6XZVPSlPvMrJ8HUFXD2DMDGD6FQHXJxMtPjSlVFXYYyZxZmY9XSVQSiPuMsJ6HXFWD5DMDID6FSHWJ0MqPnSgVKXSY6ZmZwY0XbVHSpPmMzJ0HdFSD/DGDODzFWHOJ3MkPpScVMXRY5ZsZsY8XVVRSiPwMqJ+HTFbD1DPDFD8FNHXJuMsPgSlVDXaYzZxZrY9XXVNSmPqMuJ1HZFSD7DHDMD1FVHSJ2MmPqScVOXQY+ZnZzY2XdVJSpPoMvJ1HZFSD6DIDLD1FVHSJ1MnPnSeVHXUY1ZuZpY/XUVTShPyMqJ+HTFbD0DPDED8FMHYJuMsPgSjVEXWY0ZtZtY5XcVNSrPqM0J1HdFQD9DDDMDxFUHNJ2MiPqSbVOXPY+ZpZxY5XcVOSpPuMvJ8HXFXD4DKDGD2FPHSJvMpPiSiVFXYYzZyZoZAXTVTSiPxMsJ9HXFaD4DODHD6FOHVJvMoPiSfVHXSY4ZpZxY3XdVKSsPoM1J1HfFSEADHDPDyFVHMJ2MgPnSYVKXOY5ZqZuY9XZVUSmPzMtJ/HVFbD2DPDFD7FMHWJtMqPeSiVBXXYxZxZpZAXXVSSnPvMwJ6HaFVD6DJDJD3FRHSJzMnPmSdVKXPY7ZnZyY1XfVKSsPqM1J3HdFTD+DHDNDzFVHOJ1MjPmSbVHXRY1ZsZpY+XUVUSjP0MsKBHWFeD3DRDFD8FMHWJrMqPeShVBXWYzZtZrY8XaVOSqPsM0J4HeFTD/DHDNDzFUHNJ0MiPnSZVLXOY9ZoZzY4XdVOSqPtMxJ6HZFWD7DKDJD2FSHRJxMmPjSfVEXVYzZwZpZAXUVVSiPzMrJ/HVFbD2DPDGD8FNHXJuMqPhSgVDXTY2ZqZuY5XdVMStPqM2J3HfFREADFDNDxFUHLJ2MfPnSYVKXNY7ZoZwY7XcVSSqPzMxJ/HYFaD3DNDED4FLHSJsMnPfSgVBXYYyZxZpZBXXVUSnPyMxJ+HZFZD5DLDHD2FOHRJuMlPiSdVHXQY6ZoZzY3XfVLSuPrM3J3HgFUEADHDODyFUHLJ0MePkSXVGXOY2ZqZsY+XXVVSmP1MuKCHYFeD4DRDGD8FMHVJqMnPbSfU9XUYvZuZqY+XZVTSrPxM0J7HdFWD9DIDLD1FRHPJxMiPkSYVIXMY6ZmZyY3XgVNSuPuM2J7HdFWD9DIDKD0FRHOJyMjPkSbVFXRYzZtZnY/XUVVSkP1MuKCHXFeD4DQDFD8FLHWJrMpPeSgVBXTYyZrZsY5XbVNStPsM3J5HhFVEBDHDODxFTHKJzMdPmSVVJXMY7ZmZyY5XdVRSrPyMyJ/HbFaD6DNDHD3FOHQJsMkPeSdVBXVYyZyZpZCXXVWSmPzMvJ/HYFaD4DODFD5FNHTJsMmPgSdVDXRY4ZpZyY5XhVNSvPrM4J3HgFSEADFDODwFVHLJzMePlSVVHXMY3ZpZuY9XbVVSqP2MxKCHZFdD4DPDED5FLHSJqMmPbSeU+XUYwZvZpZBXZVXSrP1M1J/HdFYD8DJDHDzFOHMJuMhPhSYVHXNY6ZoZ0Y4XiVPSxPvM6J8HhFWD/DHDMDwFRHJJwMePjSXVFXPY1ZsZrZAXXVXSnP3MwKFHZFgD5DSDFD7FKHUJoMmPZSdU9XTYwZtZrY9XcVSSuPwM5J8HiFXEBDJDNDzFSHKJwMdPhSTVFXJY5ZlZzY5XhVSSwPzM4J/HfFaD9DLDJD1FPHOJtMhPeSZU/XRYxZuZpZBXXVZSoP4MxKDHaFeD4DPDFD6FKHTJqMnPcSdVBXQY0ZpZuY5XfVOSwPuM6J7HjFVEDDGDPDxFTHKJyMcPjSTVHXJY3ZmZuY6XbVTSrP2MzKEHcFfD7DQDHD5FMHQJqMjPaScU8XTYvZvZnZCXXVXSpP2M0KBHcFbD8DMDID2FNHPJrMhPeSZVDXOY4ZnZzY5XiVPSxPuM6J6HhFVEADHDNDwFTHJJyMcPjSVVFXNY1ZqZtY+XaVXSoP3MwKEHYFeD4DQDED7FKHTJpMmPZSdU9XTYvZtZqY/XcVUSuP0M3J/HgFYD+DIDJDyFOHKJtMdPgSUVFXKY5ZmZ0Y5XjVSSzP0M7J/HhFZD+DIDJDwFNHJJrMdPeSWVBXQYzZvZrZDXZVaSpP6MyKHHaFgD4DQDCD5FHHQJmMjPYSbU+XSYyZsZuY9XgVSSyPxM7J9HkFYEDDIDODwFSHHJuMZPfSPVDXGY3ZlZxY7XgVVSwP2M4KEHgFeD+DODJD3FMHNJpMfPZSWU6XPYtZtZoZDXaVbSsP7M1KGHdFeD7DODGD4FKHPJoMiPaSXU/XMY0ZnZwY6XjVRS0PyM+J9HlFXEDDGDODvFSHHJxMaPiSSVEXJY1ZmZtY7XbVXSrP5M0KHHdFhD7DSDGD6FKHRJnMjPYSbU7XSYtZtZnZAXZVWStP2M4KDHiFdD/DNDJD1FNHLJqMcPdSTVCXKY3ZmZzY4XkVRSzPzM8J/HlFZECDIDNDxFQHIJtMbPeSTVBXNYzZsZtZBXbVaSpP6MyKHHaFgD4DSDDD7FIHSJmMkPYSbU8XRYwZtZtY+XfVVSxPzM6J/HiFYEBDIDMDyFQHJJuMaPfSQVEXGY3ZkZyY6XiVUSzP2M8KDHhFcD/DLDJDzFNHKJqMdPaSWU8XPYuZuZpZDXaVdSsP9M2KIHdFgD6DPDDD2FGHOJlMgPXSZU+XPYzZqZwY9XiVTS2PzM/J+HnFYEDDHDNDuFQHEJuMXPfSPVEXHY3ZmZwY8XfVXSuP5M3KGHgFgD+DQDID4FKHOJmMfPWSXU4XPYsZuZoZDXaVbStP7M4KGHgFfD+DODID1FKHMJnMcPYSSU+XIY0ZmZyY7XlVTS4P0NBKAHmFYEEDHDNDuFQHFJtMYPdSQVBXIYzZpZtZAXcVbStP9M2KJHcFiD6DRDDD4FHHPJlMiPVSaU5XQYtZtZpZAXdVXSxP3M8KCHkFcEBDLDLDyFNHIJqMZPbSQVAXGY1ZjZyY4XjVTS1P2M+KEHmFdEDDLDMDyFOHHJpMZPZSRU8XLYvZsZpZDXaVdStP+M1KKHdFiD7DRDED4FGHPJjMgPUSXU6XOYwZsZuY+XiVWS1P0M/J/HmFZEDDHDNDwFQHFJtMYPeSOVCXFY2ZkZyY6XiVWSyP5M6KGHgFfD+DODID2FLHLJoMdPXSWU5XOYsZtZoZDXbVdSuP+M5KJHgFhD8DPDED1FGHMJjMdPWSUU8XKYzZnZyY8XmVVS5P3NDKCHpFZEEDHDMDtFOHCJqMUPdSNVBXIY1ZoZwZAXfVbSwP9M5KLHfFjD8DRDFD3FGHMJiMePTSXU3XQYtZvZpZEXdVbSxP7M7KHHkFfEBDODKD0FMHIJmMYPXSOU8XFYzZjZzY6XmVVS4P4NCKEHoFd'
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const p2 = (n) => (n < 10 ? '0' : '') + n

function text(name, ms) {
  const d = new Date(ms)
  return `${name}|${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}

const n = FIRST.split('|')[1].match(/\d+/g).map(Number)
let t = Date.UTC(n[0], n[1] - 1, n[2], n[3], n[4])
const SOLAR_TERM_DATA = [FIRST]
for (let i = 0; i < CODE.length; i += 2) {
  t += (21000 + B64.indexOf(CODE[i]) * 64 + B64.indexOf(CODE[i + 1])) * 60000
  SOLAR_TERM_DATA.push(text(NAMES[SOLAR_TERM_DATA.length % 24], t))
}
// 中气：从 1898-12-22 冬至起取节气表里的中气，表尾再接 1 条
const ZQ = '冬至大寒雨水春分谷雨小满夏至大暑处暑秋分霜降小雪'
const ZHONGQI_DATA = SOLAR_TERM_DATA.slice(23).filter((r) => ZQ.includes(r.slice(0, 2))).concat(["冬至|2201-12-22 16:20"])

module.exports = { SOLAR_TERM_DATA, ZHONGQI_DATA }

}
defs["utils/divination.js"] = function (module, exports, require) {
const { getCalendarInfo, getHourGanZhi, toWall, wallParts, pad } = require('./calendar.js')
const { HEXAGRAMS_DATA } = require('../data/hexagrams.js')
const { ZHI_ELEMENTS, elementLineClass, yinYangClass, makeGanzhiParts } = require('./elements.js')
const { scoreMeihua, huSummary, trendCurve, relation, TRIGRAM_ELEMENT } = require('./meihua-score.js')
const { computeYingqi, curveAt } = require('./meihua-yingqi.js')
const YAO_SCORES = require('./yao-score-data.js')
const features = require('./features.js')
const wanxiang = require('./wanxiang.js')

const HEX_DATA = HEXAGRAMS_DATA
const YAO_TO_NUM = {}

Object.keys(HEX_DATA.trigrams).forEach((key) => {
  const yao = HEX_DATA.trigrams[key].yao
  YAO_TO_NUM[yao.join('-')] = Number(key)
})

const WUXING_SHENG = HEX_DATA.wuxing.sheng
const WUXING_KE = HEX_DATA.wuxing.ke

function normalizeNumber(num, maxVal) {
  const result = num % maxVal
  return result === 0 ? maxVal : result
}

function getTrigramInfo(num) {
  return HEX_DATA.trigrams[String(num)]
}

function getHexName(upperNum, lowerNum) {
  const key = `${upperNum}-${lowerNum}`
  const hexagram = HEX_DATA.hexagrams[key]
  return hexagram && hexagram.name ? hexagram.name : `${getTrigramInfo(upperNum).name}${getTrigramInfo(lowerNum).name}`
}

function analyzeRelation(ti, yong) {
  if (ti === yong) return '体用比和'
  if (WUXING_SHENG[ti] === yong) return '体生用'
  if (WUXING_SHENG[yong] === ti) return '用生体'
  if (WUXING_KE[ti] === yong) return '体克用'
  if (WUXING_KE[yong] === ti) return '用克体'
  return '关系持平'
}

function makeRelationParts(desc) {
  if (!desc) return [{ text: desc, bold: false }]
  const BOLD = ['克', '生', '比和']
  const cleaned = desc.replace(/\s+/g, '')
  if (cleaned === '体用比和') {
    return [{ text: '体用', bold: false }, { text: '比和', bold: true }]
  }
  for (var i = 0; i < BOLD.length; i++) {
    var word = BOLD[i]
    var idx = cleaned.indexOf(word)
    if (idx >= 0) {
      var parts = []
      if (idx > 0) parts.push({ text: cleaned.slice(0, idx), bold: false })
      parts.push({ text: word, bold: true })
      var after = cleaned.slice(idx + word.length)
      if (after) parts.push({ text: after, bold: false })
      return parts
    }
  }
  return [{ text: cleaned, bold: false }]
}

function normalizeRelationDesc(text) {
  if (!text) return text
  var cleaned = text.replace(/\s+/g, '')
  if (cleaned.indexOf('比和') >= 0) return '体用比和'
  if (cleaned.indexOf('体') >= 0 && cleaned.indexOf('用') >= 0 && cleaned.indexOf('生') >= 0) {
    return cleaned.indexOf('体') < cleaned.indexOf('用') ? '体生用' : '用生体'
  }
  if (cleaned.indexOf('体') >= 0 && cleaned.indexOf('用') >= 0 && cleaned.indexOf('克') >= 0) {
    return cleaned.indexOf('体') < cleaned.indexOf('用') ? '体克用' : '用克体'
  }
  return cleaned
}

function analyzeLingRelation(zhi, ti) {
  const zhiElement = ZHI_ELEMENTS[zhi]
  if (zhiElement === ti) return '比和'
  if (WUXING_SHENG[zhiElement] === ti) return '生体'
  if (WUXING_SHENG[ti] === zhiElement) return '体泄'
  if (WUXING_KE[zhiElement] === ti) return '克体'
  if (WUXING_KE[ti] === zhiElement) return '体克'
  return ''
}

function getRelationClass(rel) {
  if (rel === '生体' || rel === '比和') return 'ling-rel-strong'
  return 'ling-rel-soft'
}

function makeLingData(calendarInfo, hourGz, tiElement) {
  const pillars = [
    { label: '年', value: calendarInfo.gzYear },
    { label: '月', value: calendarInfo.gzMonth },
    { label: '日', value: calendarInfo.gzDay },
    { label: '时', value: hourGz },
  ]

  return pillars.map((item) => {
    const zhi = item.value.charAt(1)
    const element = ZHI_ELEMENTS[zhi]
    return {
      label: item.label,
      zhi,
      element,
      elementClass: elementLineClass(element),
      yyClass: yinYangClass(zhi),
      rel: analyzeLingRelation(zhi, tiElement),
    }
  })
}

function makeLines(yaoLines, changeYao, tiPos, upper, lower) {
  const lines = []

  for (let index = 5; index >= 0; index -= 1) {
    let roleLabel = ''
    if (index === 4) roleLabel = tiPos === 'upper' ? '体' : '用'
    if (index === 1) roleLabel = tiPos === 'lower' ? '体' : '用'
    const trigram = index >= 3 ? upper : lower

    lines.push({
      key: `line-${index}`,
      isYang: yaoLines[index] === 1,
      isChanging: changeYao === index + 1,
      roleLabel,
      lineClass: elementLineClass(trigram.element),
      sideName: trigram.name,
      sideElement: trigram.element,
      sideNature: trigram.nature,
    })
  }

  return lines
}

function makeCard(key, title, upperNum, lowerNum, yaoLines, changeYao, tiPos, calendarInfo, hourGz) {
  const upper = getTrigramInfo(upperNum)
  const lower = getTrigramInfo(lowerNum)
  const tiElement = tiPos === 'upper' ? upper.element : lower.element
  const yongElement = tiPos === 'upper' ? lower.element : upper.element

  return {
    key,
    title,
    name: getHexName(upperNum, lowerNum),
    upperNum,
    lowerNum,
    upperSymbol: upper.symbol,
    lowerSymbol: lower.symbol,
    upperName: upper.name,
    lowerName: lower.name,
    upperElement: upper.element,
    lowerElement: lower.element,
    upperNature: upper.nature,
    lowerNature: lower.nature,
    upperText: `${upper.name}${upper.element} ${upper.nature}`,
    lowerText: `${lower.name}${lower.element} ${lower.nature}`,
    tiElement,
    yongElement,
    // 体、用的卦名：页面和导出图上体用一行写卦名，五行由色条表示（与体互、用互同一写法）
    tiName: tiPos === 'upper' ? upper.name : lower.name,
    yongName: tiPos === 'upper' ? lower.name : upper.name,
    relationDesc: analyzeRelation(tiElement, yongElement),
    relationParts: makeRelationParts(analyzeRelation(tiElement, yongElement)),
    relationClass: elementLineClass(tiElement),
    lines: makeLines(yaoLines, changeYao, tiPos, upper, lower),
    lingData: makeLingData(calendarInfo, hourGz, tiElement).map((item) =>
      Object.assign({}, item, { relClass: getRelationClass(item.rel) })
    ),
  }
}

// ── 互卦：体互、用互各自对本卦体卦的影响 ──
// 互卦取本卦二至四爻为下互、三至五爻为上互；与体卦同一侧的是体互，另一侧是用互（体卦上下位置全程不变）。
// 体互、用互各自重新取五行，分别与【本卦体卦】的五行比生克，不在互卦内部比，也不沿用本卦用卦。
// 纯乾、纯坤没有互卦，取变卦代替；别的卦不适用。

function relationToTi(el, ti) {
  if (el === ti) return '比和'
  if (WUXING_SHENG[el] === ti) return '生体'
  if (WUXING_SHENG[ti] === el) return '体生'
  if (WUXING_KE[ti] === el) return '体克'
  if (WUXING_KE[el] === ti) return '克体'
  return ''
}

const HU_MEANING = {
  生体: '中间过程有助力，托着自己往前走',
  比和: '中间过程与自己同气，走得平稳',
  体生: '中间过程要自己付出，耗力',
  体克: '中间过程自己占主动，能把控，但要费力',
  克体: '中间过程有阻力，压着自己',
}

// 体互、用互合起来的综合：与结论卡同一套名字（utils/meihua-score.js 的 huSummary，助、控、耗、阻四类组合）
function huStrength(a, b) {
  const key = (r) => (r === '体生' ? '体泄' : r)
  const h = huSummary(key(a), key(b))
  return { text: h.tag, meaning: h.text }
}

// 体互与用互之间的生克（次要信息，与主线冲突时以主线为准）
function huInner(tiEl, yongEl) {
  if (tiEl === yongEl) return { text: '体互用互比和', meaning: '中间过程内部平稳', good: true }
  if (WUXING_SHENG[yongEl] === tiEl) return { text: '用互生体互', meaning: '内部有助力，阻力偏弱', good: true }
  if (WUXING_KE[tiEl] === yongEl) return { text: '体互克用互', meaning: '体互占主动，阻力可被化解', good: true }
  if (WUXING_SHENG[tiEl] === yongEl) return { text: '体互生用互', meaning: '内部是体互在供给用互', good: false }
  return { text: '用互克体互', meaning: '内部用互压着体互', good: false }
}

// 纯乾、纯坤没有互卦（“互其变卦”）：直接拿变卦的上下卦当互卦，体位当体互、用位当用互。Xik 2026-12-09 定为唯一读法
function makeHuCard(benLines, bianUpper, bianLower, bianLines, tiPos, benTiElement, calendarInfo, hourGz) {
  const pure = benLines.every((v) => v === benLines[0])
  let upperNum = bianUpper, lowerNum = bianLower, lines = bianLines
  if (!pure) {
    const lowerLines = [benLines[1], benLines[2], benLines[3]]
    const upperLines = [benLines[2], benLines[3], benLines[4]]
    lowerNum = YAO_TO_NUM[lowerLines.join('-')]
    upperNum = YAO_TO_NUM[upperLines.join('-')]
    lines = lowerLines.concat(upperLines)
  }
  // 互卦没有动爻
  const card = makeCard('hu', '互卦', upperNum, lowerNum, lines, 0, tiPos, calendarInfo, hourGz)
  const upper = getTrigramInfo(upperNum)
  const lower = getTrigramInfo(lowerNum)
  const tiHu = tiPos === 'upper' ? upper : lower
  const yongHu = tiPos === 'upper' ? lower : upper
  const tiRel = relationToTi(tiHu.element, benTiElement)
  const yongRel = relationToTi(yongHu.element, benTiElement)
  const strength = huStrength(tiRel, yongRel)
  const inner = huInner(tiHu.element, yongHu.element)
  const mainBad = /阻|克耗|自力/.test(strength.text)
  const mainGood = /助力|偏顺/.test(strength.text)
  const row = (label, tri, rel) => ({ label, zhi: tri.name, element: tri.element, elementClass: elementLineClass(tri.element), rel, relClass: getRelationClass(rel) })
  return Object.assign(card, {
    // 栏里：中间一行写综合强度，两个标签写体互、用互的五行，下面两行写它们各自对本卦体卦的关系
    relationDesc: strength.text,
    relationParts: [{ text: strength.text, bold: true }],
    relationClass: elementLineClass(benTiElement),
    tiElement: tiHu.element,
    yongElement: yongHu.element,
    roleKeys: ['体互', '用互'],
    lingData: [row('体互', tiHu, tiRel), row('用互', yongHu, yongRel)],
    huDetail: {
      fromBian: pure,
      benTi: `${tiPos === 'upper' ? '上' : '下'}卦`,
      benTiElement,
      rows: [
        { key: 'ti', label: '体互', name: tiHu.name, element: tiHu.element, rel: tiRel, meaning: HU_MEANING[tiRel] || '' },
        { key: 'yong', label: '用互', name: yongHu.name, element: yongHu.element, rel: yongRel, meaning: HU_MEANING[yongRel] || '' },
      ],
      summary: strength.text,
      summaryMeaning: strength.meaning,
      inner: inner.text,
      innerMeaning: inner.meaning,
      innerConflict: (inner.good && mainBad) || (!inner.good && mainGood),
    },
  })
}

function formatRelWithElements(desc, tiEl, yongEl) {
  if (desc === '体用比和') return `体(${tiEl})用(${yongEl})比和`
  return desc.replace('体', `体(${tiEl})`).replace('用', `用(${yongEl})`)
}

function formatLingRel(rel, zhi, zhiEl, tiEl) {
  switch (rel) {
    case '生体': return `${zhi}(${zhiEl})生体(${tiEl})`
    case '克体': return `${zhi}(${zhiEl})克体(${tiEl})`
    case '体泄': return `体(${tiEl})生${zhi}(${zhiEl})`
    case '体克': return `体(${tiEl})克${zhi}(${zhiEl})`
    case '比和': return `${zhi}(${zhiEl})比和体(${tiEl})`
    default:     return `${zhi}(${zhiEl}) ${rel}`
  }
}

function makeReport(result) {
  const lineLabels = ['上', '五', '四', '三', '二', '初']
  const ganzhiItems = result.ganzhiText ? result.ganzhiText.split(/\s+/) : []
  const reportGanzhi =
    ganzhiItems.length === 4
      ? `${ganzhiItems[0]}年 ${ganzhiItems[1]}月 ${ganzhiItems[2]}日 ${ganzhiItems[3]}时`
      : result.ganzhiText

  const noteHeader = result.note ? `【备注】：${result.note}\n--------------------------------------------------\n` : ''

  const sections = result.cards.map((card) => {
    const tiEl = card.tiElement || ''
    const yongEl = card.yongElement || ''
    const linesText = card.lines
      .map((line, index) => {
        const lineText = line.isYang ? '━━━━━━━━━━━━' : '━━━━━  ━━━━━'
        const mark = line.isChanging ? ' ●' : '  '
        const note = line.roleLabel ? `${line.roleLabel}${card.huDetail ? '互' : '卦'}：${line.sideElement}` : ''
        const row = `${lineLabels[index]}爻  ${lineText}${mark}    ${note}`
        return index === 2 ? row + '\n─────────────────────────' : row
      })
      .join('\n')
    const roleSuffix = card.huDetail ? '互' : '卦'
    const upperRole = card.lines[1] && card.lines[1].roleLabel ? `${card.lines[1].roleLabel}${roleSuffix}` : ''
    const lowerRole = card.lines[4] && card.lines[4].roleLabel ? `${card.lines[4].roleLabel}${roleSuffix}` : ''
    const upperRoleText = upperRole ? ` [${upperRole}：${card.upperElement}]` : ''
    const lowerRoleText = lowerRole ? ` [${lowerRole}：${card.lowerElement}]` : ''
    const ling = card.lingData
      .map((item) => `${item.label}令关系：${formatLingRel(item.rel, item.zhi, item.element, tiEl)}`)
      .join('\n')
    const head = [
      `[${card.title}：${card.name}]${card.huDetail && card.huDetail.fromBian ? '（纯乾、纯坤无互卦，取变卦）' : ''}`,
      linesText,
      `上卦：${card.upperSymbol || ''} ${card.upperName}${card.upperNum}(${card.upperNature})${upperRoleText}`,
      `下卦：${card.lowerSymbol || ''} ${card.lowerName}${card.lowerNum}(${card.lowerNature})${lowerRoleText}`,
    ]
    const hu = card.huDetail
    if (hu) {
      // 复制只写客观的生克关系，不写“占主动、要费力”这类解读和“偏顺”这类综合判断
      return head.concat(
        hu.rows.map((r) => `${r.label}：${r.name}(${r.element}) 对本卦体卦(${hu.benTiElement})：${r.rel}`),
        [`体互与用互：${hu.inner}`]
      ).join('\n')
    }
    return head.concat([`体用关系：${formatRelWithElements(card.relationDesc, tiEl, yongEl)}`, ling]).join('\n')
  })

  const numsText = result.inputNums ? `数字：${result.inputNums.join(' ')}` : ''

  return [
    `${noteHeader}开始时间：${result.timestamp}`,
    `四柱八字：${reportGanzhi}`,
    numsText,
    '--------------------------------------------------',
    sections.join('\n\n'),
    '--------------------------------------------------',
  ].join('\n') // 复制出去的只有卦象本身和客观的生克关系；结论分、解读、走势、应期这些判断都不放进来
}

function decorateResult(result) {
  if (!result) return result
  const next = Object.assign({}, result)
  if (!next.ganzhiParts && next.ganzhiText) {
    next.ganzhiParts = makeGanzhiParts(next.ganzhiText)
  }
  if (!next.historyPillars && next.ganzhiText) {
    next.historyPillars = next.ganzhiText.split(/\s+/).filter((item) => item)
  }
  if (next.historyPillars) {
    next.pillarParts = next.historyPillars.map((pillar) => makeGanzhiParts(pillar))
  }
  if (next.cards) {
    next.cards = next.cards.map((card) =>
      Object.assign({}, card, {
        relationDesc: normalizeRelationDesc(card.relationDesc),
        relationParts: makeRelationParts(normalizeRelationDesc(card.relationDesc)),
        lingData: (card.lingData || []).map((item) =>
          Object.assign({}, item, {
            elementClass: item.elementClass || elementLineClass(item.element),
            yyClass: card.huDetail ? '' : yinYangClass(item.zhi),
          })
        ),
      })
    )
  }
  // 结论与应期只在开关打开时算（小程序关，网页开，见 utils/features.js）；关着时连旧记录里存的也清掉
  if (next.cards && next.cards.length === 3 && features.SHOW_VERDICT) next.conclusion = makeConclusion(next.cards, next)
  else delete next.conclusion
  // 物象只在网页有（utils/wanxiang.js）；按标签预先排好体、用两行，标签一换页面直接取
  const wxg = next.cards && next.cards.length ? wanxiang.byTag(next.cards[0], next.cards[1]) : null
  if (wxg) {
    next.wuxiang = wxg
    // 页面上要把七个标签都排进类象卡（叠在一起，卡片高度不随点选变），给一份按标签次序的列表
    next.wuxiangList = Object.keys(wxg).map((tag) => ({ tag, aspects: wxg[tag] }))
  } else { delete next.wuxiang; delete next.wuxiangList }
  if (next.cards && next.cards.length && next.cards[0].lines) {
    next.reportText = makeReport(next)
  }
  return next
}

// 整卦结论：本卦、互卦、变卦与四令合成的结构分（规则见 utils/meihua-score.js）
function makeConclusion(cards, result = {}) {
  const [ben, bian, hu] = cards
  if (!ben.lines || !hu || !hu.huDetail) return null
  const tiUpper = ben.lines[1] && ben.lines[1].roleLabel === '体'
  const pick = (card, ti) => (tiUpper === ti ? card.upperName : card.lowerName)
  const ling = {}
  ;(ben.lingData || []).forEach((l) => { ling[l.label] = l.element })
  if (!['年', '月', '日', '时'].every((k) => ling[k])) return null
  // 本卦动爻：lines 自上而下排，第 i 个是自下数第 6 − i 爻
  const idx = ben.lines.findIndex((l) => l.isChanging)
  let yao = null
  if (idx >= 0) {
    const pos = 6 - idx
    const yang = ben.lines[idx].isYang
    const row = YAO_SCORES[`${ben.upperNum}-${ben.lowerNum}`]
    const entry = row && row[pos - 1]
    const num = yang ? '九' : '六'
    const name = pos === 1 ? `初${num}` : pos === 6 ? `上${num}` : `${num}${'二三四五'[pos - 2]}`
    if (entry) yao = { name, score: entry[0], words: entry[1] }
  }
  const r = scoreMeihua({
    ti: pick(ben, true),
    yong: pick(ben, false),
    tiHu: hu.huDetail.rows[0].name,
    yongHu: hu.huDetail.rows[1].name,
    bianYong: pick(bian, false),
    ling,
    yao: yao ? yao.score : 0,
  })
  return {
    score: r.score.toFixed(1),
    grade: r.grade,
    text: r.text,
    trend: r.trend,
    monthState: r.states.月,
    stages: r.stages.map((s) => Object.assign({}, s, { scoreText: s.score.toFixed(1) })),
    // 走势曲线：页面用一张 SVG 作遮罩（-webkit-mask），底色取 var(--accent)，换主题色和深浅色时自动跟随；
    // 绘图区按 550×140rpx 画（卡片内宽 = 750 − 页边 56×2 − 卡片内边距 44×2）。海报用同一组点画线
    curve: (() => {
      const PW = 550, PH = 140, PAD = 10
      const cv = trendCurve(r.stages.map((s) => s.score), 48)
      const X = (q) => (q.x * PW).toFixed(1), Y = (q) => (PAD + (1 - q.y) * (PH - PAD * 2)).toFixed(1)
      const path = cv.samples.map((q, k) => `${k ? 'L' : 'M'}${X(q)} ${Y(q)}`).join('')
      const dots = cv.points.map((q) => `<circle cx='${X(q)}' cy='${Y(q)}' r='9'/>`).join('')
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${PW} ${PH}'><path d='${path}' fill='none' stroke='#000' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/>${dots}</svg>`
      const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`
      return {
        samples: cv.samples,
        low: cv.points.some((q, k) => [cv.points[k - 1], cv.points[k + 1]].some((o) => o && o.y - q.y > 0.15)),
        // 分数一般写在点的正上方；点比相邻的点明显低时（低谷、末尾下跌），曲线会从上方经过，就写在点下方。
        // numStyle 是点在绘图区里的位置（百分比）；low 为真时页面给绘图区下方多留地方
        points: cv.points.map((q, k) => {
          const nb = [cv.points[k - 1], cv.points[k + 1]].filter(Boolean)
          const below = nb.some((o) => o.y - q.y > 0.15)
          return Object.assign({}, q, {
            label: r.stages[k].label,
            below,
            numStyle: `left: ${(q.x * 100).toFixed(2)}%; top: ${((PAD + (1 - q.y) * (PH - PAD * 2)) / PH * 100).toFixed(2)}%; ` +
              (below ? 'transform: translate(-50%, 0); margin-top: 16rpx' : 'transform: translate(-50%, -100%); margin-top: -14rpx'),
          })
        }),
        maskStyle: `-webkit-mask-image: ${url}; mask-image: ${url}`,
      }
    })(),
    fromBian: hu.huDetail.fromBian,
    // 动爻一行：爻位 · 断辞，无断辞写“爻辞无断辞”（所加的分不显示）
    yao: yao ? { name: yao.name, words: yao.words || '爻辞无断辞' } : null,
    yingqi: makeYingqi(result, {
      ti: pick(ben, true),
      layers: { yong: pick(ben, false), tiHu: hu.huDetail.rows[0].name, yongHu: hu.huDetail.rows[1].name, bian: pick(bian, false) },
      upper: ben.upperName, lower: ben.lowerName,
      score: r.score.toFixed(1),
    }),
  }
}

// 应期：从起卦那天往后逐日（或逐月、逐年）查干支，交给 meihua-yingqi 排前三段。单位由用户临时切换（result.yqUnit，不存进往昔，打开都是日）
// 按月：第 d 个月取公历第 mo+d 月 20 日的月柱——节多在公历 4–8 日交，20 日必在这个节月里；显示按公历月份，与节月首尾差几天
// 按年：第 d 年取 y+d 年 7 月 1 日的年柱（已过立春）
const YQ_UNITS = ['day', 'month', 'year']
const YQ_WORD = { day: '天', month: '个月', year: '年' }
const YQ_NOW = { day: '今日', month: '本月', year: '今年' }
const YQ_GZ_SUFFIX = { day: '日', month: '月', year: '年' }

// 公历 yy 年 mm 月 20 日所在的节月：从交节那天到下一个节的前一天。日子按正午取月柱（交节时刻在当天之内的误差不计）
function jieRange(yy, mm) {
  const gzAt = (dd) => getCalendarInfo(Date.UTC(yy, mm - 1, dd, 12, 0, 0)).gzMonth
  const gz = gzAt(20)
  let s = 20
  while (s > -20 && gzAt(s - 1) === gz) s--
  let e = 20
  while (e < 60 && gzAt(e + 1) === gz) e++
  const ps = wallParts(Date.UTC(yy, mm - 1, s, 12, 0, 0)), pe = wallParts(Date.UTC(yy, mm - 1, e, 12, 0, 0))
  return { gz, start: `${ps.y}-${pad(ps.m)}-${pad(ps.d)}`, end: `${pe.y}-${pad(pe.m)}-${pad(pe.d)}`, text: `${ps.m}.${ps.d}–${pe.m}.${pe.d}` }
}

function makeYingqi(result, base) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(result.timestamp || '')
  const parts = (result.ganzhiText || '').split(/\s+/)
  const hourGz = parts[3] || ''
  if (!m || !hourGz) return null
  const unit = YQ_UNITS.indexOf(result.yqUnit) >= 0 ? result.yqUnit : 'day'
  const y = +m[1], mo = +m[2], d0 = +m[3]
  const iso = (yy, mm, dd) => `${yy}-${pad(mm)}-${pad(dd)}`
  const dayInfo = (d) => {
    if (unit === 'month') {
      // 按节月：取公历 mo+d 月 20 日所在的节月，起止是它的节气交接日（如 12.7–1.4），不是公历整月
      const r = jieRange(y, mo + d)
      return { gzDay: r.gz, gzMonth: r.gz, date: r.start, end: r.end, range: r.text }
    }
    if (unit === 'year') {
      const wall = Date.UTC(y + d, 6, 1, 12, 0, 0)
      return { gzDay: getCalendarInfo(wall).gzYear, gzMonth: null, date: iso(y + d, 1, 1), end: iso(y + d, 12, 31) }
    }
    const wall = Date.UTC(y, mo - 1, d0 + d, 12, 0, 0)
    const info = getCalendarInfo(wall)
    const p = wallParts(wall)
    return { gzDay: info.gzDay, gzMonth: info.gzMonth, date: iso(p.y, p.m, p.d) }
  }
  const yq = computeYingqi(Object.assign({}, base, { hourZhi: hourGz.charAt(1), dayInfo, unit, originMonth: parts[1] }))
  // “约几天后”和“今日”都从看的这一天（今天）算，不从起卦那天算；往昔里的旧卦，应期可能已经过去
  const nowP = wallParts(result.viewedAt || toWall(new Date()))
  const todayIso = iso(nowP.y, nowP.m, nowP.d)
  // 图上和三列里的日期，日、月、年用同一套点号写法（Xik 2026-12-09：要统一）：
  // 按日“1.23”，一段“12.30–12.31”；按月“2027.12”，一段写节气起止“2.4–4.4”；按年“2031”，一段“2028–2029”
  const label = (date) => {
    const yy = +date.slice(0, 4), mm = +date.slice(5, 7)
    if (unit === 'year') return `${yy}`
    if (unit === 'month') return `${yy}.${mm}`
    return `${mm}.${+date.slice(8, 10)}`
  }
  const spanText = (seg) => {
    const a = seg[0], b = seg[seg.length - 1]
    if (seg.length === 1) return a.range || label(a.date)
    if (unit === 'month') return `${a.range.split('–')[0]}–${b.range.split('–')[1]}`
    return `${label(a.date)}–${label(b.date)}`
  }
  // 标题是一句话，日期照说话的习惯写“12月27日”“2027年3月”“2031年”
  const sayDate = (date) => {
    const yy = +date.slice(0, 4), mm = +date.slice(5, 7)
    if (unit === 'year') return `${yy}年`
    if (unit === 'month') return yy === nowP.y ? `${mm}月` : `${yy}年${mm}月`
    return `${mm}月${+date.slice(8, 10)}日`
  }
  const pct = (q) => `${Math.round(q * 1000) / 10}%`
  const top = yq.picks.length ? yq.picks[0].q : 1
  const unitsFrom = (date) => {
    const yy = +date.slice(0, 4), mm = +date.slice(5, 7)
    if (unit === 'year') return yy - nowP.y
    if (unit === 'month') return (yy * 12 + mm) - (nowP.y * 12 + nowP.m)
    return Math.round((Date.UTC(yy, mm - 1, +date.slice(8, 10)) - Date.UTC(nowP.y, nowP.m - 1, nowP.d)) / 86400000)
  }
  const toCenter = unitsFrom(yq.centerDate)
  const centerLabel = sayDate(yq.centerDate)
  // 中心超出固定窗口（按月一年、按年五年）：照实说，下面的排名只按生克
  // 按月、按年窗口是固定的（一年、五年，Xik 定）；卦数加时数落在窗口外时不写那个数（如“约25年后”），只说在看哪段
  const centerText = yq.beyond ? `今后${unit === 'year' ? '五年' : '一年'}里，较可能有结果的三段`
    : toCenter > 0 ? `约${toCenter}${YQ_WORD[unit]}后，${centerLabel}前后`
    : toCenter === 0 ? `${centerLabel}前后，就是${{ day: '今天', month: '这个月', year: '今年' }[unit]}`
      : `${centerLabel}前后，已过去${-toCenter}${YQ_WORD[unit]}`
  const nowInfo = getCalendarInfo(Date.UTC(nowP.y, nowP.m - 1, nowP.d, 12, 0, 0))
  const nowGz = unit === 'year' ? nowInfo.gzYear : unit === 'month' ? nowInfo.gzMonth : nowInfo.gzDay
  const nowRel = relation(ZHI_ELEMENTS[nowGz.charAt(1)], TRIGRAM_ELEMENT[base.ti])
  const isPast = (x) => (x.end || x.date) < todayIso
  const isNow = (x) => x.date <= todayIso && todayIso <= (x.end || x.date)
  // 时间条：窗口里每个单位一根竖条，高低是相对可能性；前三段着色、在这一段正中上方标名次，今天在窗口里就标出位置
  const maxQ = Math.max(...yq.list.map((x) => x.q))
  const rankOf = {}
  yq.picks.forEach((p, i) => [p].concat(p.merged).forEach((x) => { rankOf[x.d] = i + 1 }))
  const n = yq.list.length
  const nowIdx = yq.list.findIndex(isNow)
  // 今天的位置像进度条：不对准当前这一格的正中，而是按这一格已经过去多少放（按日按钟点，按月、按年按天数）
  const dayNo = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000
  const nowFrac = (() => {
    if (nowIdx < 0) return 0.5
    const x = yq.list[nowIdx], hour = (nowP.h + nowP.mi / 60) / 24
    if (unit === 'day') return hour
    const a = dayNo(x.date), b = dayNo(x.end || x.date) + 1
    return Math.min(1, Math.max(0, (dayNo(todayIso) + hour - a) / (b - a)))
  })()
  const nowX = nowIdx + nowFrac
  const todayAt = nowIdx >= 0 ? Math.round(nowX / n * 10000) / 100 : -1
  // 顺逆曲线：同一窗口里每格的顺逆分（单调插值，线不会冲出点的范围），中线为“平”，上顺下逆；刻度至少 ±1.5，免得小起伏被放大成大起大落。
  // 首尾格中点外接水平线到图的两边，今天落在哪里都有曲线经过；圆点的高度取曲线在今天位置的真实高度，线一定穿过圆心
  const shunMax = Math.max(1.5, ...yq.list.map((x) => Math.abs(x.T)))
  const ys = yq.list.map((x) => Math.round((50 - x.T / shunMax * 38) * 10) / 10) // 12–88，上下留出线宽
  const nowY = nowIdx >= 0 ? Math.round(curveAt(ys, nowX) * 100) / 100 : -1
  // 柱子、曲线、挖缝都由画布画（utils/yq-plot.js，页面与导出图共用）；这里只给数据
  // 曲线以今天为界：已经过去的部分和过去的柱子一样变淡
  const pastX = nowIdx >= 0 ? nowX : yq.list.every(isPast) ? n : 0
  const strip = {
    curve: { ys, pastAt: Math.round(pastX / n * 10000) / 100, nowY },
    bars: yq.list.map((x) => ({ h: Math.max(4, Math.round(x.q / maxQ * 100)), rank: rankOf[x.d] || 0, past: isPast(x) })),
    marks: yq.picks.map((p, i) => {
      const ds = [p].concat(p.merged)
      const mid = (Math.min(...ds.map((x) => x.i)) + Math.max(...ds.map((x) => x.i))) / 2
      return { rank: i + 1, at: Math.round((mid + 0.5) / n * 1000) / 10, past: ds.every(isPast) }
    }),
    todayAt,
    // 图上每一格的数据：电脑上鼠标移过、手机上手指按住滑过时显示（Xik 2026-12-10）。
    // 可能性是这一格在整个窗口里占的份额（柱子高）；顺逆按曲线的同一刻度分三档（曲线高）
    points: yq.list.map((x, k) => {
      const t = x.T / shunMax
      return {
        say: (isNow(x) ? '今天，' : '') + sayDate(x.date),
        gz: x.gz + YQ_GZ_SUFFIX[unit],
        rel: x.rel,
        // 单格的份额；下面三列写的是整段（可能含相邻两三格）的合计，所以写明“这天”，免得对不上
        pct: '可能性 ' + (x.q < 0.0005 ? '不到0.1%' : pct(x.q)),
        lean: t > 0.2 ? '较顺' : t < -0.2 ? '较阻' : '平',
        rank: rankOf[x.d] || 0,
        past: isPast(x),
        y: ys[k],
      }
    }),
    // 按月：节月从节气那天起，交界处不好猜，每个交界都写上那天的日期（如“2.4”），不写首尾。按日、按年只写首尾（年的交界人人知道是立春）。
    // 日、月、年都不在图下写“今日 / 本月 / 今年”：虚线和圆点已标出现在（Xik 2026-12-09：同一设计要统一）
    ticks: unit === 'month' ? yq.list.slice(1).map((x, k) => ({ at: Math.round((k + 1) / n * 1000) / 10, text: x.range.split('–')[0] })) : [],
    start: unit === 'month' ? '' : label(yq.list[0].date),
    end: unit === 'month' ? '' : label(yq.list[n - 1].date),
  }
  return {
    unit,
    lane: yq.lane,
    days: yq.days,
    strip,
    centerText,
    nowKey: YQ_NOW[unit],
    today: `${nowGz}${YQ_GZ_SUFFIX[unit]}，${nowRel}`,
    picks: yq.picks.map((p, i) => {
      const seg = [p].concat(p.merged).sort((a, b) => (a.date < b.date ? -1 : 1))
      return {
      rank: i + 1,
      // 整段都在今天之前：整条变淡（标题已写“已过去多久”，不再逐条标）
      past: seg.every(isPast),
      // 每段一格：起止写在一起，下面把段里每一天（月、年）的干支和生克都列出来，按先后排。
      // 段长不同（一到三个单位）时只按本视图里最长的那段排高，不再留固定空格；不再写星期、月内日子这类小字（Xik 2026-12-09：数据太多）
      days: [{ key: p.date, date: spanText(seg), gzs: seg.map((x) => ({ gz: x.gz, rel: x.rel })) }],
      // 封顶时写“50%+”：字体里没有“≥”，不能打包进去
      pctText: pct(p.shown) + (p.q > p.shown ? '+' : ''),
      bar: Math.max(6, Math.round(p.q / top * 100)),
      }
    }),
  }
}

function performDivination(inputNumbers, at) {
  // Date 沿用设备钟面；数字沿用 calendar 的 wall 约定，供无界面的计算入口跨时区使用。
  const wall = typeof at === 'number' ? at : toWall(at === undefined ? new Date() : new Date(at.getTime()))
  if (!Number.isFinite(wall)) throw new Error('开始时间无效')
  const parts = wallParts(wall)
  const n1 = normalizeNumber(inputNumbers[0], 8)
  const n2 = normalizeNumber(inputNumbers[1], 8)
  const n3 = normalizeNumber(inputNumbers[2], 6)

  const currentHour = parts.h
  // 晚子时（23 点）的日柱由 getCalendarInfo 自己按次日计，这里不能再加一天
  const calendarInfo = getCalendarInfo(wall)
  const hourIndex = currentHour === 23 ? 0 : Math.floor((currentHour + 1) / 2) % 12
  const hourGz = getHourGanZhi(calendarInfo.gzDay.charAt(0), hourIndex)
  const timestamp = `${parts.y}-${pad(parts.m)}-${pad(parts.d)} ${pad(parts.h)}:${pad(parts.mi)}:${pad(parts.s)}`
  const ganzhiText = `${calendarInfo.gzYear} ${calendarInfo.gzMonth} ${calendarInfo.gzDay} ${hourGz}`

  const benUpper = n1
  const benLower = n2
  const benUpperInfo = getTrigramInfo(benUpper)
  const benLowerInfo = getTrigramInfo(benLower)
  const benLines = benLowerInfo.yao.concat(benUpperInfo.yao)

  const bianLines = benLines.slice()
  bianLines[n3 - 1] = bianLines[n3 - 1] === 1 ? 0 : 1
  const bianLower = YAO_TO_NUM[bianLines.slice(0, 3).join('-')]
  const bianUpper = YAO_TO_NUM[bianLines.slice(3).join('-')]

  const tiPos = n3 >= 4 ? 'lower' : 'upper'
  const benCard = makeCard('ben', '本卦', benUpper, benLower, benLines, n3, tiPos, calendarInfo, hourGz)
  const cards = [
    benCard,
    makeCard('bian', '变卦', bianUpper, bianLower, bianLines, n3, tiPos, calendarInfo, hourGz),
    makeHuCard(benLines, bianUpper, bianLower, bianLines, tiPos, benCard.tiElement, calendarInfo, hourGz),
  ]

  const result = {
    id: Date.now(),
    timestamp,
    ganzhiText,
    ganzhiParts: makeGanzhiParts(ganzhiText),
    historyPillars: ganzhiText.split(/\s+/),
    note: '',
    // 存用户输入的原数（如 22 33 44），不存取余后的数；起卦计算用上面的 n1、n2、n3
    inputNums: [0, 1, 2].map((i) => Number(inputNumbers[i])),
    reportText: '',
    cards,
  }

  result.reportText = makeReport(result)
  return result
}

function recalculateFromStored(storedItem) {
  const inputNums = storedItem.inputNums
  if (!inputNums || inputNums.length < 3) return decorateResult(storedItem)

  const n1 = normalizeNumber(inputNums[0], 8)
  const n2 = normalizeNumber(inputNums[1], 8)
  const n3 = normalizeNumber(inputNums[2], 6)

  const parts = (storedItem.ganzhiText || '').split(/\s+/).filter(Boolean)
  const calendarInfo = { gzYear: parts[0] || '', gzMonth: parts[1] || '', gzDay: parts[2] || '' }
  const hourGz = parts[3] || ''

  const benUpper = n1
  const benLower = n2
  const benUpperInfo = getTrigramInfo(benUpper)
  const benLowerInfo = getTrigramInfo(benLower)
  const benLines = benLowerInfo.yao.concat(benUpperInfo.yao)

  const bianLines = benLines.slice()
  bianLines[n3 - 1] = bianLines[n3 - 1] === 1 ? 0 : 1
  const bianLower = YAO_TO_NUM[bianLines.slice(0, 3).join('-')]
  const bianUpper = YAO_TO_NUM[bianLines.slice(3).join('-')]

  const tiPos = n3 >= 4 ? 'lower' : 'upper'
  const benCard = makeCard('ben', '本卦', benUpper, benLower, benLines, n3, tiPos, calendarInfo, hourGz)
  const cards = [
    benCard,
    makeCard('bian', '变卦', bianUpper, bianLower, bianLines, n3, tiPos, calendarInfo, hourGz),
    makeHuCard(benLines, bianUpper, bianLower, bianLines, tiPos, benCard.tiElement, calendarInfo, hourGz),
  ]

  const result = Object.assign({}, storedItem, {
    yqUnit: undefined, // 旧记录存过的应期单位不再沿用，打开都从日开始
    inputNums: inputNums.slice(0, 3).map(Number), // 原数照存照显，只在计算时取余
    ganzhiParts: makeGanzhiParts(storedItem.ganzhiText || ''),
    historyPillars: (storedItem.ganzhiText || '').split(/\s+/).filter(Boolean),
    cards,
  })
  // 与启新走同一套装饰：结论卡、阴阳标记、报告文字都按当前规则重算，往昔打开的梅花结果页与启新一致
  return decorateResult(result)
}

module.exports = {
  performDivination,
  decorateResult,
  recalculateFromStored,
  makeGanzhiParts,
}

}
defs["utils/yao-score-data.js"] = function (module, exports, require) {
// 由 scripts/build_yao_scores.py 从《爻辞断辞打分.json》（神秘学，2026-12-09）生成，勿手改。
// 键：上卦数-下卦数；值：初到上六爻各 [分, 断辞关键词]，乾坤第七项为用九、用六。只存分数与断辞，不存爻辞原文
module.exports = {"1-1":[[-1,"勿用"],[1,"利"],[0,"厉，无咎"],[0.5,"无咎"],[1,"利"],[-0.5,"有悔"],[1.5,"吉"]],"1-2":[[0.5,"往无咎"],[1,"贞吉"],[-2,"凶"],[1.5,"终吉"],[-1,"贞厉"],[2,"元吉"]],"1-3":[[0.5,"无咎"],[-1,"吝"],[0,""],[1.5,"吉"],[0,""],[0.5,"无悔"]],"1-4":[[1,"往吉"],[1,"利"],[-0.5,"灾"],[0.5,"无咎"],[0.5,"喜"],[-1.5,"眚，无攸利"]],"1-5":[[0,"贞吉，见凶"],[-0.5,"无咎，不利"],[-0.5,"厉，无大咎"],[-2,"凶"],[0,""],[0,"吝，无咎"]],"1-6":[[1,"有言，终吉"],[0.5,"无眚"],[1,"贞厉，终吉"],[1,"贞吉"],[2,"元吉"],[0,""]],"1-7":[[-1.5,"厉，勿用"],[0,""],[1,"厉，吉"],[1.5,"吉"],[1,"贞吉"],[1.5,"无不利"]],"1-8":[[1.5,"贞吉，亨"],[0.5,"小人吉大人否"],[-0.5,"羞"],[0.5,"无咎，祉"],[1.5,"吉"],[0.5,"喜"]],"2-1":[[-1,"为咎"],[0.5,"勿恤"],[-1.5,"凶，无咎"],[0.5,"悔亡"],[0.5,"无咎"],[-2,"凶"]],"2-2":[[1.5,"吉"],[1.5,"吉，悔亡"],[-2,"凶"],[0.5,"喜"],[-1,"厉"],[0,""]],"2-3":[[0,""],[1,"征吉，无咎"],[-2,"征凶，贞厉"],[1.5,"悔亡，吉"],[0,""],[0,"征凶，居贞吉"]],"2-4":[[1,"贞吉"],[0,""],[1,"利"],[-0.5,"贞凶，何咎"],[1.5,"吉"],[0,""]],"2-5":[[0.5,"无咎"],[1.5,"无不利"],[-2,"凶"],[1,"吉，吝"],[0.5,"无咎"],[-1.5,"凶，无咎"]],"2-6":[[0,""],[0,"利，征凶，无咎"],[-2,"凶"],[0.5,"吝，有终"],[1,"利"],[1,"征吉"]],"2-7":[[0,""],[0,"凶，居吉"],[-0.5,"往吝"],[1,"贞吉，悔亡"],[0.5,"无悔"],[0,""]],"2-8":[[0.5,"勿恤，往无咎"],[2,"吉，无咎，利"],[-0.5,"无攸利，往无咎"],[2,"大吉，无咎"],[0.5,"无咎，悔亡"],[0.5,"无咎"]],"3-1":[[0.5,"无咎"],[0.5,"无咎"],[0,"亨，弗克"],[0.5,"无咎"],[1.5,"吉"],[2,"吉，无不利"]],"3-2":[[0.5,"悔亡，无咎"],[0.5,"无咎"],[1,"有终"],[0,"厉，无咎"],[0.5,"悔亡，何咎"],[1,"往则吉"]],"3-3":[[0.5,"无咎"],[2,"元吉"],[-2,"凶"],[0,""],[1.5,"吉"],[0.5,"无咎"]],"3-4":[[0.5,"无咎"],[0.5,"无咎"],[0,"小吝，无咎"],[2,"利，吉"],[0,"贞厉，无咎"],[-2,"凶"]],"3-5":[[1,"利，无咎"],[1.5,"吉"],[1,"悔，终吉"],[-2,"凶"],[1,"利"],[2,"大吉，无不利"]],"3-6":[[-1,"吝"],[1,"贞吉"],[0,"征凶，利涉"],[1.5,"贞吉，悔亡，赏"],[2,"贞吉，无悔，吉"],[0.5,"无咎"]],"3-7":[[-0.5,"灾"],[0,""],[-1,"贞厉"],[0,""],[0.5,"誉"],[-2,"凶"]],"3-8":[[1,"贞吉，无咎"],[1,"贞吉，福"],[0.5,"悔亡"],[-1,"贞厉"],[1.5,"悔亡，勿恤，往吉"],[0.5,"厉，吉，无咎，贞吝"]],"4-1":[[-1.5,"征凶"],[1,"贞吉"],[-1,"贞厉"],[1,"贞吉，悔亡"],[0.5,"无悔"],[0,"无攸利，艰则吉"]],"4-2":[[1,"征吉"],[1,"利"],[0,""],[0,""],[1.5,"吉"],[-1.5,"无攸利"]],"4-3":[[0.5,"无咎"],[1.5,"吉"],[0.5,"无咎"],[1.5,"吉"],[2,"庆，誉，吉"],[-2,"凶"]],"4-4":[[1.5,"吉"],[-1,"厉"],[0.5,"无眚"],[0,""],[-1,"厉"],[-1.5,"征凶，无咎，有言"]],"4-5":[[-2,"贞凶，无攸利"],[0.5,"悔亡"],[-1,"羞，贞吝"],[0,""],[0,"妇人吉夫子凶"],[-2,"凶"]],"4-6":[[0.5,"无咎"],[1,"贞吉"],[-1,"贞吝"],[0,""],[1.5,"吉"],[1.5,"无不利"]],"4-7":[[-2,"凶"],[0.5,"无咎"],[-2,"凶"],[-1,"无咎，往厉，勿用"],[0,""],[-2,"凶，灾，眚"]],"4-8":[[-2,"凶"],[1,"贞吉"],[-0.5,"悔，有悔"],[0,""],[0,""],[0.5,"无咎"]],"5-1":[[1.5,"何其咎，吉"],[1.5,"吉"],[0,""],[0.5,"无咎"],[0,""],[-2,"贞厉，征凶"]],"5-2":[[1.5,"吉"],[0,""],[0,""],[0.5,"无咎"],[0.5,"无咎"],[-2,"贞凶"]],"5-3":[[0.5,"悔亡"],[1,"贞吉"],[0,"悔厉吉，终吝"],[2,"大吉"],[1.5,"勿恤，吉"],[1.5,"终吉"]],"5-4":[[2,"利，元吉，无咎"],[2,"贞吉，吉"],[0.5,"无咎"],[1,"利"],[2,"元吉"],[-2,"凶"]],"5-5":[[1,"利"],[1.5,"吉，无咎"],[-1,"吝"],[0.5,"悔亡"],[2,"贞吉，悔亡，有终"],[-2,"贞凶"]],"5-6":[[1.5,"吉"],[0.5,"悔亡"],[0.5,"无悔"],[2,"元吉"],[0.5,"无咎"],[0.5,"无咎"]],"5-7":[[0,"厉，有言，无咎"],[1.5,"吉"],[-0.5,"凶，利御寇"],[0.5,"无咎"],[1.5,"吉"],[1.5,"吉"]],"5-8":[[0,"无咎，君子吝"],[1,"利"],[0,""],[1,"利"],[0.5,"无咎"],[0.5,"无咎"]],"6-1":[[1,"利，无咎"],[1,"有言，终吉"],[0,""],[0,""],[1,"贞吉"],[1.5,"终吉"]],"6-2":[[0.5,"无咎"],[-2,"凶"],[0.5,"无咎"],[1,"亨"],[1.5,"吉"],[-1.5,"贞凶，悔亡"]],"6-3":[[0.5,"无咎"],[0,""],[0,"小人勿用"],[0,""],[0.5,"福"],[-1,"厉"]],"6-4":[[1,"利"],[0,""],[-0.5,"往吝"],[2,"吉，无不利"],[0,"小贞吉大贞凶"],[0,""]],"6-5":[[0,""],[0,""],[0.5,"福"],[0.5,"无咎"],[0,""],[2,"元吉"]],"6-6":[[-2,"凶"],[0,""],[-1,"勿用"],[0.5,"无咎"],[0.5,"无咎"],[-2,"凶"]],"6-7":[[0.5,"誉"],[0,""],[0,""],[0,""],[0,""],[2,"吉，利"]],"6-8":[[1.5,"无咎，吉"],[1,"贞吉"],[0,""],[1,"贞吉"],[1.5,"吉"],[-2,"凶"]],"7-1":[[0.5,"厉，利"],[0,""],[1,"利"],[2,"元吉"],[1.5,"吉"],[1,"亨"]],"7-2":[[0.5,"无咎"],[0,"利贞，征凶"],[0,""],[0.5,"喜，无咎"],[2,"元吉"],[1.5,"无咎，贞吉，利"]],"7-3":[[0,""],[0,""],[1,"贞吉"],[0,""],[1,"吝，终吉"],[0.5,"无咎"]],"7-4":[[-2,"凶"],[-1.5,"征凶"],[-2,"贞凶，勿用"],[1.5,"吉，无咎"],[1,"居贞吉"],[1.5,"厉，吉，利"]],"7-5":[[1,"无咎，厉，终吉"],[-0.5,"不可贞"],[0,"小有悔，无大咎"],[-1,"吝"],[0.5,"誉"],[0,""]],"7-6":[[0,"利用刑人往吝"],[1.5,"吉"],[-1.5,"勿用，无攸利"],[-1,"吝"],[1.5,"吉"],[0,"不利，利御寇"]],"7-7":[[1,"无咎，利"],[0,""],[-1,"厉"],[0.5,"无咎"],[0.5,"悔亡"],[1.5,"吉"]],"7-8":[[-2,"贞凶"],[-2,"贞凶"],[0.5,"无咎"],[-2,"凶"],[1.5,"无不利"],[0,""]],"8-1":[[1,"征吉"],[0,""],[1,"无咎，有福"],[0,""],[2,"祉，元吉"],[-1.5,"勿用，贞吝"]],"8-2":[[1,"贞吉"],[2,"吉，无不利"],[0,"无攸利，无咎"],[0.5,"无咎"],[1.5,"吉"],[1.5,"吉，无咎"]],"8-3":[[-0.5,"有言"],[1.5,"吉"],[0,"不可疾贞"],[0,""],[1,"利"],[0,""]],"8-4":[[2,"无祗悔，元吉"],[1.5,"吉"],[0,"厉，无咎"],[0,""],[0.5,"无悔"],[-2,"凶，灾，眚"]],"8-5":[[2,"大吉"],[1,"利，无咎"],[0,""],[1.5,"吉，无咎"],[1,"贞吉"],[1,"利"]],"8-6":[[-2,"凶"],[1.5,"吉，无咎"],[-2,"凶"],[0.5,"无咎"],[0,"利无咎，贞凶"],[0,"小人勿用"]],"8-7":[[1.5,"吉"],[1,"贞吉"],[2,"有终，吉"],[1.5,"无不利"],[1.5,"利，无不利"],[1,"利"]],"8-8":[[0,""],[1.5,"无不利"],[1,"有终"],[0.5,"无咎"],[2,"元吉"],[0,""],[1,"利"]]}

}
defs["utils/wanxiang.js"] = function (module, exports, require) {
// 梅花的物象（《梅花易数》八卦万物属类，另附现代引申）：只在网页出现（utils/features.js 的 SHOW_WUXIANG）。
// 结果页体用一行下面，按这一卦的备注标签只列相关几类（如寻物看方道、静物）；点卦名在卡片里展开这一卦的整张属类表。
// 数据由神秘学会话按原书整理（data/wanxiang.js），原文与现代引申分开存、分开显示。
const features = require('./features.js')

let DATA = null
function data() {
  if (!DATA) DATA = require('../data/wanxiang.js')
  return DATA
}

// 一卦在若干类下的物象：[{ cat, text, modern }]，没有的类跳过
function rowsOf(name, cats) {
  const t = data().trigrams[name]
  if (!t) return []
  return (cats || Object.keys(t)).map((cat) => {
    const v = t[cat]
    if (!v) return null
    return { cat, text: typeof v === 'string' ? v : v.text || '', modern: (v && v.modern) || '' }
  }).filter((r) => r && (r.text || r.modern))
}

// 每个自带标签、每个方面下体、用、变用几行；同一卦只列一次，键合写（如体、用同为震写“体·用”）。
// 变卦的用卦也列：卷二各占多以变卦看后势、失物所在。结果里只存这一小份，整张表点开时再算
function byTag(ben, bian) {
  if (!features.SHOW_WUXIANG || !ben || !ben.tiName) return null
  const who = []
  const add = (key, name, el) => {
    if (!name) return
    const hit = who.find((w) => w.name === name)
    if (hit) hit.key += '·' + key
    else who.push({ key, name, el })
  }
  add('体', ben.tiName, ben.tiElement)
  add('用', ben.yongName, ben.yongElement)
  if (bian && bian.yongName && bian.yongName !== ben.yongName) add('变', bian.yongName, bian.yongElement)
  // 每个标签分几方面（如感情：对方、婚事、往来），各取一两类；只有 cats 的旧格式当成一个方面
  const out = {}
  const tags = data().tags || {}
  Object.keys(tags).forEach((tag) => {
    const aspects = tags[tag].aspects || [{ name: '', cats: tags[tag].cats || [] }]
    out[tag] = aspects.map((a) => ({
      name: a.name,
      // plain：只显示原文、不带现代引申（如学业下的求名，现代引申是职业，放在学业里会误导）
      groups: who.map((w) => Object.assign({}, w, { rows: rowsOf(w.name, a.cats || []).map((r) => (a.plain ? Object.assign({}, r, { modern: '' }) : r)) })),
    }))
  })
  return out
}

function fullTable(name) {
  return features.SHOW_WUXIANG ? rowsOf(name) : []
}

module.exports = { byTag, fullTable }

}
defs["data/wanxiang.js"] = function (module, exports, require) {
// 《梅花易数·八卦万物属类》：text 为原文（维基文库《梅花易數/卷一》，通行三卷录入本，revid 13881655，2026-12-11 取用；繁转简，经神秘学会话校订 88 处并按文意重断标点（并列用顿号，分句用分号）），
// modern 为现代引申（贾双萍体系，经神秘学会话精简到每类两三个词，非原书）。tags 为备注标签下“看哪方面”的小选项（神秘学按卷二各占篇拟定，第一个为默认），每个方面只对应一类：两类的拆成两个方面（性情、场所），“等人”只留人物。
// 只在网页用（utils/wanxiang.js、utils/features.js 的 SHOW_WUXIANG）。
module.exports = {
 "trigrams": {
  "乾": {
   "天时": {
    "text": "天、冰、雹、霰",
    "modern": "晴冷、冰雪"
   },
   "地理": {
    "text": "西北方、京都、大郡、形胜之地、高亢之所",
    "modern": "大城市、高大建筑"
   },
   "人物": {
    "text": "君、父、大人、老人、长者、官宦、名人、公门人",
    "modern": "父亲、长辈、有权有钱者"
   },
   "人事": {
    "text": "刚健武勇、果决、多动少静、高上下屈",
    "modern": "刚健威严、骄傲专横"
   },
   "身体": {
    "text": "首、骨、肺",
    "modern": "头脑、胸肺、骨"
   },
   "时序": {
    "text": "秋、九十月之交、戌亥年月日时、金年月日时"
   },
   "动物": {
    "text": "马、天鹅、狮、象"
   },
   "静物": {
    "text": "金玉、宝珠、圆物、水果、刚物、冠、镜",
    "modern": "珠宝、钟表、高档车"
   },
   "屋舍": {
    "text": "公廨、楼台、高堂、大厦、驿舍、西北向之居",
    "modern": "政府机关、办公室"
   },
   "家宅": {
    "text": "秋占宅兴隆；夏占有祸；冬占冷落；春占吉利"
   },
   "婚姻": {
    "text": "贵官之眷、有声名之家；秋占宜成；冬夏占不利"
   },
   "饮食": {
    "text": "马肉、珍味、多骨、肝肺、干肉、水果、诸物之首、圆物、辛辣之物"
   },
   "生产": {
    "text": "易生；秋占生贵子；夏占有损；坐宜向西北"
   },
   "求名": {
    "text": "有名；宜随朝内任、刑官、武职、掌权、天使、驿官；宜西北方之任",
    "modern": "管理者、政府军队"
   },
   "谋旺": {
    "text": "有成；利公门；宜动中有财；夏占不成；冬占多谋少遂"
   },
   "交易": {
    "text": "宜金玉珍宝珠贵货；易成；夏占不利"
   },
   "求利": {
    "text": "有财；金玉之利、公门中得财；秋占大利；夏占损财；冬占无财"
   },
   "出行": {
    "text": "利于出行；宜入京师、利西北之行；夏占不利"
   },
   "谒见": {
    "text": "利见大人、有德行之人；宜见官贵；可见"
   },
   "疾病": {
    "text": "头面之疾、肺疾、筋骨疾、上焦疾；夏占不安",
    "modern": "老病、硬性疾病、腿疾"
   },
   "官讼": {
    "text": "健讼；有贵人助；秋占得胜；夏占失理"
   },
   "坟墓": {
    "text": "宜向西北、宜乾山气脉、宜天穴、宜高；秋占出贵；夏占大凶"
   },
   "方道": {
    "text": "西北"
   },
   "五色": {
    "text": "大赤色、玄色"
   },
   "姓字": {
    "text": "带金旁者、商音、行位一四九"
   },
   "数目": {
    "text": "一、四、九"
   },
   "五味": {
    "text": "辛、辣"
   }
  },
  "兑": {
   "天时": {
    "text": "雨泽、新月、星",
    "modern": "小雨、潮湿"
   },
   "地理": {
    "text": "泽、水际、缺池、废井、山崩破裂之地、其地为刚卤",
    "modern": "湖河、水井、公园"
   },
   "人物": {
    "text": "少女、妾、歌妓、伶人、译人、巫师",
    "modern": "说唱从业者"
   },
   "人事": {
    "text": "喜悦、口舌、谗毁、谤说、饮食",
    "modern": "活泼、口舌是非"
   },
   "身体": {
    "text": "舌、口喉、肺、痰、涎",
    "modern": "口舌喉牙、肺"
   },
   "时序": {
    "text": "秋八月、酉年月日时、二四九月日"
   },
   "静物": {
    "text": "金刀、金类、乐器、废物、缺器",
    "modern": "餐具、玻璃制品、金属饰品"
   },
   "动物": {
    "text": "羊、泽中之物"
   },
   "屋舍": {
    "text": "西向之居、近泽之居、败墙壁宅；户有损",
    "modern": "饭店、娱乐场所、首饰店"
   },
   "家宅": {
    "text": "不安；防口舌；秋占喜悦；夏占家宅有祸"
   },
   "饮食": {
    "text": "羊肉、泽中之物、宿味、辛辣之味"
   },
   "婚姻": {
    "text": "不成；秋占可成、有喜、主成婚之吉；利婚少女；夏占不利"
   },
   "生产": {
    "text": "不利；恐有损胎或则生女；夏占不利；宜坐向西"
   },
   "求名": {
    "text": "难成；因名有损；利西之任；宜刑官、武职、伶官、译官",
    "modern": "教师、翻译"
   },
   "求利": {
    "text": "无利有损；财利主口舌；秋占有财喜；夏占破财"
   },
   "出行": {
    "text": "不宜远行；防口舌或损失；宜西行；秋占宜行有利"
   },
   "交易": {
    "text": "难利；防口舌；有争竞；夏占不利；秋占有交易之财"
   },
   "谋旺": {
    "text": "难成；谋中有损；秋占有喜；夏占不遂"
   },
   "谒见": {
    "text": "利行西方；见有咒诅"
   },
   "疾病": {
    "text": "口舌、咽喉之疾、气逆喘疾、饮食不飧",
    "modern": "外伤手术、贫血"
   },
   "坟墓": {
    "text": "宜西向；防穴中有水；近泽之墓；夏占不宜；或葬废穴"
   },
   "官讼": {
    "text": "争讼不已；曲直未决；因讼有损；防刑；秋占为体得理胜讼"
   },
   "姓字": {
    "text": "商音、带口带金字旁姓氏、行位四二九"
   },
   "数目": {
    "text": "四、二、九"
   },
   "方道": {
    "text": "西"
   },
   "五色": {
    "text": "白"
   },
   "五味": {
    "text": "辛、辣"
   }
  },
  "离": {
   "天时": {
    "text": "日、电、虹、霓、霞",
    "modern": "晴热、干旱、闪电"
   },
   "地理": {
    "text": "南方、干亢之地、窖灶、炉冶之所、刚燥厥地、其地面阳",
    "modern": "名胜古迹"
   },
   "人物": {
    "text": "中女、文人、大腹、目疾人、甲胄之士",
    "modern": "军人"
   },
   "人事": {
    "text": "文画之所、聪明才学、相见虚心、书事",
    "modern": "聪明好学、性急冲动"
   },
   "身体": {
    "text": "目、心、上焦",
    "modern": "眼、心脏、血液"
   },
   "时序": {
    "text": "夏五月、午火年月日时、三二七日"
   },
   "静物": {
    "text": "火、书、文、甲胄、干戈、槁衣、干燥之物、赤色之物",
    "modern": "书报文件、合同证券、字画"
   },
   "动物": {
    "text": "雉、龟、鳖、蟹、螺、蚌"
   },
   "屋舍": {
    "text": "南舍之居、阳明之宅、明窗、虚室",
    "modern": "学校、文化场馆、医院"
   },
   "家宅": {
    "text": "安稳、平善；冬占不安；克体主火灾"
   },
   "饮食": {
    "text": "雉肉、煎炒、烧炙之物、干脯之体、热肉"
   },
   "婚姻": {
    "text": "不成；利中女之婚；夏占可成；冬占不利"
   },
   "生产": {
    "text": "易生；产中女；冬占有损；坐宜向南"
   },
   "求名": {
    "text": "有名；宜南方之职、文官之任、宜炉冶亢场之职",
    "modern": "文艺、证券、媒体"
   },
   "求利": {
    "text": "有财；宜南方求；有文书之财；冬占有失"
   },
   "谋旺": {
    "text": "可以谋旺；宜文书之事"
   },
   "交易": {
    "text": "可成；宜有文书之交易"
   },
   "出行": {
    "text": "可行；宜动向南方、就文书之行；冬占不宜行；不宜行舟"
   },
   "谒见": {
    "text": "可见南方人；冬占不顺；秋见文书考案才士"
   },
   "官讼": {
    "text": "易散；文书动；辞讼明辨"
   },
   "疾病": {
    "text": "目疾、心疾、上焦热病；夏占伏暑、时疫",
    "modern": "发烧炎症、烫烧伤、血压"
   },
   "坟墓": {
    "text": "南向之墓、无树木之所、阳穴；夏占出文人；冬占不利"
   },
   "姓字": {
    "text": "徵音、带次及立人旁姓氏、行位三二七"
   },
   "数目": {
    "text": "三、二、七"
   },
   "方道": {
    "text": "南"
   },
   "五色": {
    "text": "赤、紫、红"
   },
   "五味": {
    "text": "苦"
   }
  },
  "震": {
   "天时": {
    "text": "雷",
    "modern": "雷雨、地震"
   },
   "地理": {
    "text": "东方、树木、闹市、大途、竹林、草木茂盛之所",
    "modern": "山林野地、菜地茶地、机场"
   },
   "人物": {
    "text": "长男",
    "modern": "带头人"
   },
   "人事": {
    "text": "起动、怒、虚惊、鼓噪、多动少静",
    "modern": "多动直率、性急易怒"
   },
   "身体": {
    "text": "足、肝、发、声音",
    "modern": "足腿、肝、神经"
   },
   "时序": {
    "text": "春三月、卯年月日时、四三八月日"
   },
   "静物": {
    "text": "木竹、萑苇、乐器（属竹木者）、花草繁鲜之物",
    "modern": "花木、鞭炮、乐器音响"
   },
   "动物": {
    "text": "龙、蛇"
   },
   "屋舍": {
    "text": "东向之居、山林之处、楼阁",
    "modern": "剧院、邮电局"
   },
   "家宅": {
    "text": "宅中不时有虚惊；春占吉；秋占不利"
   },
   "饮食": {
    "text": "蹄、肉、山林野味、鲜肉、果酸味、菜蔬"
   },
   "婚姻": {
    "text": "可、有成；声名之家、利长男之婚；秋占不宜婚"
   },
   "求利": {
    "text": "山林竹木茶货之利；动处求财"
   },
   "求名": {
    "text": "有名；宜东方之任、施号发令之职、掌刑狱之官、竹茶木税课之任、或闹市司货之职",
    "modern": "广告电台、文体演艺"
   },
   "生产": {
    "text": "虚惊、胎动不安；头胎必生男；坐宜东向；秋占必有损"
   },
   "疾病": {
    "text": "足疾、肝经之疾、惊怖不安",
    "modern": "狂躁多动、咳嗽、咽喉病"
   },
   "谋旺": {
    "text": "可旺、可求；宜动中谋；秋占不遂"
   },
   "交易": {
    "text": "利于成交；秋占难成；动而可成；山林木竹茶货之利"
   },
   "官讼": {
    "text": "健讼；有虚惊；行移取勘反复"
   },
   "谒见": {
    "text": "可见；在山林之人；利见宜有声名之人"
   },
   "出行": {
    "text": "宜行；利于东方、利山林之人；秋占不宜行；但恐虚惊"
   },
   "坟墓": {
    "text": "利于东向、山林中穴；秋不利"
   },
   "姓字": {
    "text": "角音、带木姓人、行位四八三"
   },
   "数目": {
    "text": "四、八、三"
   },
   "方道": {
    "text": "东"
   },
   "五味": {
    "text": "酸味"
   },
   "五色": {
    "text": "青、绿、碧"
   }
  },
  "巽": {
   "天时": {
    "text": "风",
    "modern": "大风"
   },
   "地理": {
    "text": "东南方之地、草木茂秀之所、花果菜园",
    "modern": "森林、花圃"
   },
   "人物": {
    "text": "长女、秀士、寡妇之人、山林仙道之人",
    "modern": "僧尼、气功师"
   },
   "人事": {
    "text": "柔和、不定、鼓舞、利市三倍、进退不果",
    "modern": "柔和细心、反复多疑"
   },
   "身体": {
    "text": "肱、股、气、风疾",
    "modern": "头发、呼吸道、肠胆"
   },
   "时序": {
    "text": "春夏之交、三五八之时月日、辰巳月日时"
   },
   "静物": {
    "text": "木香、绳、直物、长物、竹木、工巧之器",
    "modern": "股票、绳索管带、邮件"
   },
   "动物": {
    "text": "鸡、百禽、山林中之禽、虫"
   },
   "屋舍": {
    "text": "东南向之居、寺观楼台、山林之居"
   },
   "家宅": {
    "text": "安稳利市；春占吉；秋占不安"
   },
   "饮食": {
    "text": "鸡肉、山林之味、蔬果酸味"
   },
   "婚姻": {
    "text": "可成；宜长女之婚；秋占不利"
   },
   "生产": {
    "text": "易生；头胎产女；秋占损胎；宜向东南坐"
   },
   "求名": {
    "text": "有名；宜文职有风宪之力、宜为风宪、宜茶果竹木税货之职；宜东南之任",
    "modern": "商人、技术人员、文教设计"
   },
   "求利": {
    "text": "有利三倍；宜山林之利；秋占不利；竹货木货之利"
   },
   "交易": {
    "text": "可成；进退不一；利山林交易、山林木茶之利"
   },
   "谋旺": {
    "text": "可谋旺；有财可成；秋占多谋少遂"
   },
   "出行": {
    "text": "可行；有出入之利；宜向东南行；秋占不利"
   },
   "谒见": {
    "text": "可见；利见山林之人、利见文人秀士"
   },
   "疾病": {
    "text": "股肱之疾、风疾、肠疾、中风、寒邪、气疾",
    "modern": "感冒风湿、抽筋、忧郁症"
   },
   "姓字": {
    "text": "角音、草木旁姓氏、行位五三八"
   },
   "官讼": {
    "text": "宜和；恐遭风宪之责"
   },
   "坟墓": {
    "text": "宜东南方向、山林之穴、多树木；秋占不利"
   },
   "数目": {
    "text": "五、三、八"
   },
   "方道": {
    "text": "东南"
   },
   "五味": {
    "text": "酸味"
   },
   "五色": {
    "text": "青、绿、碧、洁白"
   }
  },
  "坎": {
   "天时": {
    "text": "月、雨、雪、霜、露",
    "modern": "雨雪、寒冷"
   },
   "地理": {
    "text": "北方、江湖、溪涧、泉井、卑湿之地（沟渎、池沼、凡有水处）",
    "modern": "江河湖海"
   },
   "人物": {
    "text": "中男、江湖之人、舟人、盗贼",
    "modern": "病人、劳务者"
   },
   "人事": {
    "text": "险陷卑下、外示以柔、内序以利、漂泊不成、随波逐流",
    "modern": "外柔内刚、城府深"
   },
   "身体": {
    "text": "耳、血、肾",
    "modern": "肾、膀胱、免疫系统"
   },
   "时序": {
    "text": "冬十一月、子年月日时、一六月日"
   },
   "静物": {
    "text": "水带子、带核之物、弓轮、矫揉之物、酒器、水具",
    "modern": "饮料调料、汤药、排水设备"
   },
   "屋舍": {
    "text": "向北之居、近水、水阁、江楼、茶酒长器、宅中湿地之处",
    "modern": "酒吧浴池、地下室"
   },
   "饮食": {
    "text": "豕肉、酒、冷味、海味、汤、酸味、宿食、鱼、带血、掩藏、有带核之物、水中之物、多骨之物"
   },
   "家宅": {
    "text": "不安；暗昧；防盗"
   },
   "婚姻": {
    "text": "利中男之婚；宜北方之婚；辰戌丑未月婚不可"
   },
   "生产": {
    "text": "难产有险；宜次胎；中男；辰戌丑未月有损；宜北向"
   },
   "求名": {
    "text": "艰难；恐有灾险；宜北方之任、鱼盐河泊之职",
    "modern": "医生、水产商人"
   },
   "求利": {
    "text": "有财失；宜水边财；恐有失陷；宜鱼盐酒货之利；防阴失、防盗"
   },
   "交易": {
    "text": "不利成交；恐防失陷；宜水边交易、宜鱼盐酒货之交易、或点水人之交易"
   },
   "谋旺": {
    "text": "不宜谋旺；不能成就；秋冬占可谋旺"
   },
   "出行": {
    "text": "不宜远行；宜涉舟、宜北方之行；防盗；恐遇险陷溺之事"
   },
   "谒见": {
    "text": "难见；宜见江湖之人、或有水旁姓氏之人"
   },
   "疾病": {
    "text": "耳痛、心疾、感寒、肾疾、胃冷、水泻、痼冷之病、血病",
    "modern": "血液病、消渴症"
   },
   "官讼": {
    "text": "不利；有阴险；有失；因讼失陷"
   },
   "坟墓": {
    "text": "宜北向之穴、近水傍之墓；不利葬"
   },
   "姓字": {
    "text": "羽音、点水旁之姓氏、行位一六"
   },
   "数目": {
    "text": "一、六"
   },
   "方道": {
    "text": "北"
   },
   "五味": {
    "text": "咸、酸"
   },
   "五色": {
    "text": "黑"
   }
  },
  "艮": {
   "天时": {
    "text": "云、雾、山岚",
    "modern": "多云、转折天气"
   },
   "地理": {
    "text": "山径路、近山城、丘陵、坟墓、东北方",
    "modern": "山地、矿山、墓地"
   },
   "人物": {
    "text": "少男、闲人、山中人",
    "modern": "独生子、僧道"
   },
   "人事": {
    "text": "阻隔、守静、进退不决、反背、止住、不见",
    "modern": "憨厚守信、固执"
   },
   "身体": {
    "text": "手指、骨、鼻、背",
    "modern": "鼻、背、关节"
   },
   "时序": {
    "text": "冬春之月、十二月丑寅年月日时、七五十数月日、土年月日时"
   },
   "静物": {
    "text": "土石、瓜果、黄物、土中之物",
    "modern": "岩石、门、家具"
   },
   "动物": {
    "text": "虎、狗、鼠、百兽、黔喙之物"
   },
   "家宅": {
    "text": "安稳；诸事有阻；家人不睦；春占不安"
   },
   "屋舍": {
    "text": "东北方之居、山居近石、近路之宅",
    "modern": "仓库、停车场、监狱"
   },
   "饮食": {
    "text": "土中物味、诸兽之肉、墓畔竹笋之属、野味"
   },
   "婚姻": {
    "text": "阻隔难成、成亦迟；利少男之婚；春占不利；宜对乡里婚"
   },
   "求名": {
    "text": "阻隔无名；宜东北方之任、宜土官山城之职",
    "modern": "保安、公检法"
   },
   "求利": {
    "text": "求财阻隔；宜山林中取财；春占不利、有损失"
   },
   "生产": {
    "text": "难生、有险阻之厄；宜向东北；春占有损"
   },
   "交易": {
    "text": "难成；有山林田土之交易；春占有失"
   },
   "谋旺": {
    "text": "阻隔难成；进退不决"
   },
   "出行": {
    "text": "不宜远行；有阻；宜近陆行"
   },
   "谒见": {
    "text": "不可见；有阻；宜见山林之人"
   },
   "疾病": {
    "text": "手指之疾、脾胃之疾",
    "modern": "脾胃病、结石肿瘤、麻木"
   },
   "官讼": {
    "text": "贵人阻滞；官讼未解；牵连不决"
   },
   "坟墓": {
    "text": "东北之穴、山中之穴；春占不利；近路旁有石"
   },
   "数目": {
    "text": "五、七、十"
   },
   "方道": {
    "text": "东北"
   },
   "五色": {
    "text": "黄"
   },
   "五味": {
    "text": "甘"
   }
  },
  "坤": {
   "天时": {
    "text": "云阴、雾气",
    "modern": "阴天、潮湿"
   },
   "地理": {
    "text": "田野、乡里、平地、西南方",
    "modern": "乡村田野、老家"
   },
   "人物": {
    "text": "老母、后母、农夫、乡人、众人、大腹人",
    "modern": "母亲、劳动者"
   },
   "人事": {
    "text": "吝啬、柔顺、懦弱、众多",
    "modern": "温厚柔顺、迟缓"
   },
   "身体": {
    "text": "腹、脾、胃、肉",
    "modern": "腹部、脾胃"
   },
   "时序": {
    "text": "辰戌丑未月、未申年月日时、八五十月日"
   },
   "静物": {
    "text": "方物、柔物、布帛、丝绵、五谷、舆釜、瓦器",
    "modern": "衣物布料、容器、箱包"
   },
   "动物": {
    "text": "牛、百兽、牝马"
   },
   "屋舍": {
    "text": "西南向、村居、田舍、矮屋、土阶、仓库",
    "modern": "农舍平房、仓库"
   },
   "家宅": {
    "text": "安稳；多阴气；春占宅舍不安"
   },
   "饮食": {
    "text": "牛肉、土中之物、甘味、野味、五谷之味、芋笋之物、腹脏之物"
   },
   "婚姻": {
    "text": "利于婚姻；宜税产之家、乡村之家、或寡妇之家；春占不利"
   },
   "生产": {
    "text": "易产；春占难产、有损、或不利于母；坐宜西南方"
   },
   "求名": {
    "text": "有名；宜西南方或教官、农官守土之职；春占虚名"
   },
   "交易": {
    "text": "宜利交易；宜田土交易、宜五谷、利贱货、重物、布帛；静中有财；春占不利"
   },
   "求利": {
    "text": "有利；宜土中之利、贱货重物之利；静中得财；春占无财；多中取利"
   },
   "谋旺": {
    "text": "利求谋；邻里求谋、静中求谋；春占少遂；或谋于妇人"
   },
   "出行": {
    "text": "可行；宜西南行、宜往乡里行、宜陆行；春占不宜行"
   },
   "谒见": {
    "text": "可见；利见乡人、宜见亲朋或阴人；春不宜见"
   },
   "疾病": {
    "text": "腹疾、脾胃之疾、饮食停伤、谷食不化",
    "modern": "慢性病、劳累病、妇科病"
   },
   "官讼": {
    "text": "理顺；得众情；讼当解散"
   },
   "坟墓": {
    "text": "宜向西南之穴、平阳之地、近田野、宜低葬、春不可葬"
   },
   "姓字": {
    "text": "宫音、带土姓人、行位八五十"
   },
   "数目": {
    "text": "八、五、十"
   },
   "方道": {
    "text": "西南"
   },
   "五味": {
    "text": "甘"
   },
   "五色": {
    "text": "黄、黑"
   }
  }
 },
 "tags": {
  "感情": {
   "aspects": [
    {
     "name": "对象",
     "cats": [
      "人物"
     ]
    },
    {
     "name": "婚姻",
     "cats": [
      "婚姻"
     ]
    },
    {
     "name": "性格",
     "cats": [
      "人事"
     ]
    },
    {
     "name": "约会",
     "cats": [
      "谒见"
     ]
    },
    {
     "name": "时间",
     "cats": [
      "时序"
     ]
    }
   ]
  },
  "事业": {
   "aspects": [
    {
     "name": "职位",
     "cats": [
      "求名"
     ]
    },
    {
     "name": "项目",
     "cats": [
      "谋旺"
     ]
    },
    {
     "name": "面试",
     "cats": [
      "谒见"
     ]
    },
    {
     "name": "方向",
     "cats": [
      "方道"
     ]
    },
    {
     "name": "时间",
     "cats": [
      "时序"
     ]
    },
    {
     "name": "合作",
     "cats": [
      "交易"
     ]
    }
   ]
  },
  "钱财": {
   "aspects": [
    {
     "name": "收入",
     "cats": [
      "求利"
     ]
    },
    {
     "name": "买卖",
     "cats": [
      "交易"
     ]
    },
    {
     "name": "时间",
     "cats": [
      "时序"
     ]
    }
   ]
  },
  "健康": {
   "aspects": [
    {
     "name": "病症",
     "cats": [
      "疾病"
     ]
    },
    {
     "name": "部位",
     "cats": [
      "身体"
     ]
    },
    {
     "name": "就医",
     "cats": [
      "谒见"
     ]
    },
    {
     "name": "生育",
     "cats": [
      "生产"
     ]
    },
    {
     "name": "时间",
     "cats": [
      "时序"
     ]
    }
   ]
  },
  "学业": {
   "aspects": [
    {
     "name": "录取",
     "cats": [
      "谋旺"
     ]
    },
    {
     "name": "面试",
     "cats": [
      "谒见"
     ]
    },
    {
     "name": "状态",
     "cats": [
      "人事"
     ]
    },
    {
     "name": "去向",
     "cats": [
      "方道"
     ]
    },
    {
     "name": "时间",
     "cats": [
      "时序"
     ]
    }
   ]
  },
  "出行": {
   "aspects": [
    {
     "name": "行程",
     "cats": [
      "出行"
     ]
    },
    {
     "name": "方向",
     "cats": [
      "方道"
     ]
    },
    {
     "name": "天气",
     "cats": [
      "天时"
     ]
    },
    {
     "name": "归期",
     "cats": [
      "时序"
     ]
    },
    {
     "name": "地方",
     "cats": [
      "地理"
     ]
    }
   ]
  },
  "寻物": {
   "aspects": [
    {
     "name": "方向",
     "cats": [
      "方道"
     ]
    },
    {
     "name": "建筑",
     "cats": [
      "屋舍"
     ]
    },
    {
     "name": "户外",
     "cats": [
      "地理"
     ]
    },
    {
     "name": "物品",
     "cats": [
      "静物"
     ]
    },
    {
     "name": "谁拿",
     "cats": [
      "人物"
     ]
    }
   ]
  }
 }
}

}
defs["utils/liuren.js"] = function (module, exports, require) {
// miniprogram/utils/liuren.js
// 六壬排盘逻辑 — JavaScript port of web/logic_liuren.py

const calendarUtils = require('./calendar.js')

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

const WUXING = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
}
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }

const GAN_HOME = {
  甲: '寅', 乙: '辰', 丙: '巳', 丁: '未', 戊: '巳',
  己: '未', 庚: '申', 辛: '戌', 壬: '亥', 癸: '丑',
}
const NOBLE_DAY_NIGHT = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
}
const GENERAL_ORDER = ['贵', '蛇', '雀', '合', '勾', '龙', '空', '虎', '常', '玄', '阴', '后']
const XUN_EMPTY = {
  甲子: '戌亥', 甲戌: '申酉', 甲申: '午未', 甲午: '辰巳', 甲辰: '寅卯', 甲寅: '子丑',
}
const YANG = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 子: 1, 寅: 1, 辰: 1, 午: 1, 申: 1, 戌: 1 }
const XING = {
  寅: '巳', 巳: '申', 申: '寅',
  丑: '戌', 戌: '未', 未: '丑',
  子: '卯', 卯: '子',
  辰: '辰', 午: '午', 酉: '酉', 亥: '亥',
}
const CHONG = {
  子: '午', 丑: '未', 寅: '申', 卯: '酉', 辰: '戌', 巳: '亥',
  午: '子', 未: '丑', 申: '寅', 酉: '卯', 戌: '辰', 亥: '巳',
}
const GAN_HE = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' }
const SANHE_NEXT = {
  申: '子', 子: '辰', 辰: '申',
  亥: '卯', 卯: '未', 未: '亥',
  寅: '午', 午: '戌', 戌: '寅',
  巳: '酉', 酉: '丑', 丑: '巳',
}
const YIMA = {
  申: '寅', 子: '寅', 辰: '寅',
  寅: '申', 午: '申', 戌: '申',
  亥: '巳', 卯: '巳', 未: '巳',
  巳: '亥', 酉: '亥', 丑: '亥',
}
const MENG = { 寅: 1, 申: 1, 巳: 1, 亥: 1 }
const ZHONG = { 子: 1, 午: 1, 卯: 1, 酉: 1 }
const REL = { same: '兄弟', resource: '父母', output: '子孙', wealth: '妻财', officer: '官鬼' }

// 月将 by solar longitude sector (0=春分sector, 1=谷雨sector, ...)
const MG_BY_SECTOR = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥']
const ZQ_NAMES = ['春分', '谷雨', '小满', '夏至', '大暑', '处暑', '秋分', '霜降', '小雪', '冬至', '大寒', '雨水']

const ELEMENT_CLASS = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'gold', 水: 'water' }

// ── Helpers ───────────────────────────────────────────────────────────────────

function pad(n) { return String(n).padStart(2, '0') }

function zhiAt(idx) { return ZHI[((idx % 12) + 12) % 12] }

// ── True Solar Time ───────────────────────────────────────────────────────────

// 时间都是钟面时间的 wall 毫秒数（见 calendar.js），不经过设备时区
function equationOfTime(wall) {
  // Spencer 1971 approximation, returns minutes
  const start = Date.UTC(new Date(wall).getUTCFullYear(), 0, 0)
  const doy = Math.floor((wall - start) / 86400000) // day of year (1-based)
  const B = Math.PI / 180 * (360 / 365) * (doy - 81)
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)
}

function toTrueSolarTime(wall, longitude) {
  const corrMin = (longitude - 120.0) * 4.0 + equationOfTime(wall)
  return Math.trunc(wall + corrMin * 60000)
}

// ── Solar Longitude & Month General ──────────────────────────────────────────

function getSolarLongitude(wall) {
  // Simplified VSOP87, accurate to ~0.5°; wall is Beijing clock time
  const d = (wall - 8 * 3600000 - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000
  const L = (280.46646 + 0.9856474 * d) % 360
  const M = ((357.52911 + 0.98560028 * d) % 360) * Math.PI / 180
  const C = 1.914602 * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  return ((L + C) % 360 + 360) % 360
}

function getMonthGeneralInfo(date) {
  const info = calendarUtils.getZhongqiInfo ? calendarUtils.getZhongqiInfo(date) : null
  const idx = info ? info.sectorIndex : Math.floor(getSolarLongitude(date) / 30)
  return {
    monthGeneral: MG_BY_SECTOR[idx],
    prevQiName: info ? info.prevText : ZQ_NAMES[idx],
    nextQiName: info ? info.nextText : ZQ_NAMES[(idx + 1) % 12],
  }
}

// ── Hour Branch ───────────────────────────────────────────────────────────────

function getHourBranch(wall) {
  const h = new Date(wall).getUTCHours()
  if (h === 23) return '子'
  return ZHI[Math.floor((h + 1) / 2) % 12]
}

// ── Xun & Hidden Stems ────────────────────────────────────────────────────────

function getXun(dayGz) {
  const gi = GAN.indexOf(dayGz[0])
  const zi = ZHI.indexOf(dayGz[1])
  return '甲' + zhiAt(zi - gi)
}

function getHiddenStems(dayGz) {
  const xun = getXun(dayGz)
  const startZi = ZHI.indexOf(xun[1])
  return GAN.map((gan, i) => ({
    stem: gan,
    branch: zhiAt(startZi + i),
    ganzhi: gan + zhiAt(startZi + i),
  }))
}

function stemForBranch(branch, hiddenStems) {
  const item = hiddenStems.find(h => h.branch === branch)
  return item ? item.stem : ''
}

// ── Heaven-Earth Plate ────────────────────────────────────────────────────────

function buildPlate(monthGeneral, hourBranch) {
  const gi = ZHI.indexOf(monthGeneral)
  const hi = ZHI.indexOf(hourBranch)
  const plate = []
  const skyByEarth = {}
  const earthBySky = {}
  for (let i = 0; i < 12; i++) {
    const earth = ZHI[i]
    const sky = zhiAt(gi + i - hi)
    skyByEarth[earth] = sky
    earthBySky[sky] = earth
    plate.push({ earth, heaven: sky, heavenElement: WUXING[sky] })
  }
  return { plate, skyByEarth, earthBySky }
}

// ── Relations ─────────────────────────────────────────────────────────────────

function relation(upper, lower) {
  const ue = WUXING[upper], le = WUXING[lower]
  if (ue === le) return '比和'
  if (KE[ue] === le) return '上克下'
  if (KE[le] === ue) return '下贼上'
  if (SHENG[ue] === le) return '上生下'
  if (SHENG[le] === ue) return '下生上'
  return '无涉'
}

function relativeToDay(dayGan, branch) {
  const de = WUXING[dayGan], be = WUXING[branch]
  if (de === be) return REL.same
  if (SHENG[be] === de) return REL.resource
  if (SHENG[de] === be) return REL.output
  if (KE[de] === be) return REL.wealth
  if (KE[be] === de) return REL.officer
  return ''
}

// ── Four Lessons ──────────────────────────────────────────────────────────────

function buildFourLessons(dayGz, skyByEarth) {
  const dg = dayGz[0], db = dayGz[1]
  const fL = GAN_HOME[dg], fU = skyByEarth[fL]
  const sL = fU, sU = skyByEarth[sL]
  const tL = db, tU = skyByEarth[tL]
  const foL = tU, foU = skyByEarth[foL]
  return [
    ['壹', dg, fL, fU], ['貳', fU, sL, sU],
    ['叁', db, tL, tU], ['肆', tU, foL, foU],
  ].map(([name, subject, lower, upper]) => ({
    name, subject, lower, upper,
    lowerElement: WUXING[subject], upperElement: WUXING[upper],
    upperElementClass: ELEMENT_CLASS[WUXING[upper]],
    relation: relation(upper, subject),
  }))
}

// ── Three Transmissions ───────────────────────────────────────────────────────

// 涉害：从发用之神所临的地盘往前数到它的本家，起点和本家都不算，只数中间各位；
// 每位的地支和寄在该位的天干，凡克这个神的（受克）各算一重，重数多者为深（《六壬大全》卷七
// “辰加寅只算卯一重，未计辰中乙”；《袖中金》“以受克神往前数至本位止，遇地所克深多者”）。
// 2026-12-10 前曾连起点、本家一起数，且上克下改数神克地，720 课里 15 课三传与《大全》默认读法不同；
// 改后与神秘学参考实现（Xik/.agents/skills/liuren）全表一致，卷九至十二干上 42 例合 41 例（Xik 2026-12-10）
const STEMS_AT_BRANCH = {}
Object.keys(GAN_HOME).forEach((g) => { (STEMS_AT_BRANCH[GAN_HOME[g]] = STEMS_AT_BRANCH[GAN_HOME[g]] || []).push(g) })

function harmDepth(course) {
  const start = ZHI.indexOf(course.lower)
  const home = ZHI.indexOf(course.upper)
  const upperEl = WUXING[course.upper]
  const hit = (el) => KE[el] === upperEl
  let total = 0
  for (let k = (start + 1) % 12; k !== home; k = (k + 1) % 12) {
    const earth = ZHI[k]
    if (hit(WUXING[earth])) total += 1
    ;(STEMS_AT_BRANCH[earth] || []).forEach((g) => { if (hit(WUXING[g])) total += 1 })
  }
  return total
}

function selectByShehai(candidates, relationName, dayIsYang) {
  const scored = candidates.map(c => ({ c, depth: harmDepth(c) }))
  const maxDepth = Math.max(...scored.map(x => x.depth))
  let pool = scored.filter(x => x.depth === maxDepth).map(x => x.c)
  const meng = pool.filter(c => MENG[c.lower])
  if (meng.length) {
    pool = meng
  } else {
    const zhong = pool.filter(c => ZHONG[c.lower])
    if (zhong.length) pool = zhong
  }
  const preferredNames = dayIsYang ? ['壹', '貳'] : ['叁', '肆']
  const preferred = pool.filter(c => preferredNames.indexOf(c.name) >= 0)
  return (preferred.length ? preferred[0] : pool[0]).upper
}

function selectInitial(candidates, dayIsYang, relationName) {
  if (candidates.length === 1) return { initial: candidates[0].upper, extra: null }
  const matched = candidates.filter(c => Boolean(YANG[c.upper]) === dayIsYang)
  if (matched.length === 1) return { initial: matched[0].upper, extra: '比用' }
  const pool = matched.length ? matched : candidates
  return { initial: selectByShehai(pool, relationName, dayIsYang), extra: '涉害' }
}

function buildThreeTransmissions(dayGz, lessons, skyByEarth, hiddenStems) {
  const dg = dayGz[0], db = dayGz[1], dayIsYang = Boolean(YANG[dg])
  const courseTypes = []
  const fuyin = ZHI.every(z => skyByEarth[z] === z)
  const fanyin = ZHI.every(z => skyByEarth[z] === CHONG[z])
  const earthBySky = {}
  Object.keys(skyByEarth).forEach(earth => { earthBySky[skyByEarth[earth]] = earth })

  let initial, middle, final
  if (fuyin) {
    courseTypes.push('伏吟课')
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      const r = selectInitial(beike, dayIsYang, '下贼上')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (yuanshou.length) {
      const r = selectInitial(yuanshou, dayIsYang, '上克下')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else {
      initial = dayIsYang ? GAN_HOME[dg] : db
    }
    // 中传取初传所刑；初传自刑时取另一边的上神（初传是干上神就取支上神，反之取干上神）。
    // 末传取中传所刑；中传自刑，或刑回初传（如子卯相刑），取中传之冲
    middle = XING[initial] !== undefined ? XING[initial] : initial
    if (middle === initial) middle = initial === lessons[0].upper ? lessons[2].upper : lessons[0].upper
    final = XING[middle] !== undefined ? XING[middle] : middle
    if (final === middle || final === initial) final = CHONG[middle]
    if (middle === initial) courseTypes.push('自任')
  } else if (fanyin) {
    courseTypes.push('返吟课')
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      const r = selectInitial(beike, dayIsYang, '下贼上')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
      middle = CHONG[initial]
      final = CHONG[middle]
    } else if (yuanshou.length) {
      const r = selectInitial(yuanshou, dayIsYang, '上克下')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
      middle = CHONG[initial]
      final = CHONG[middle]
    } else {
      initial = YIMA[db]
      middle = lessons[2].upper
      final = lessons[0].upper
      courseTypes.push('井栏射')
    }
  } else {
    const beike = lessons.filter(c => c.relation === '下贼上')
    const yuanshou = lessons.filter(c => c.relation === '上克下')
    if (beike.length) {
      courseTypes.push('重审课')
      const r = selectInitial(beike, dayIsYang, '下贼上')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (yuanshou.length) {
      courseTypes.push('元首课')
      const r = selectInitial(yuanshou, dayIsYang, '上克下')
      initial = r.initial; if (r.extra) courseTypes.push(r.extra)
    } else if (GAN_HOME[dg] === db) {
      // 干支同位（甲寅、庚申、丁未、己未、癸丑）四课只有两课，无克时取八专，先于遥克：
      // 阳日干上神顺数三位、阴日第四课上神逆数三位为初传，中末都取干上神
      courseTypes.push('八专课')
      initial = dayIsYang ? zhiAt(ZHI.indexOf(lessons[0].upper) + 2) : zhiAt(ZHI.indexOf(lessons[3].upper) - 2)
      middle = lessons[0].upper
      final = lessons[0].upper
    } else {
      const de = WUXING[dg]
      const haoshi = lessons.filter(c => KE[de] === WUXING[c.upper])
      const hushi = lessons.filter(c => KE[WUXING[c.upper]] === de)
      if (haoshi.length || hushi.length) {
        courseTypes.push('遥克课')
        if (hushi.length) {
          courseTypes.push('蒿矢')
          const r = selectInitial(hushi, dayIsYang, '上克下')
          initial = r.initial; if (r.extra) courseTypes.push(r.extra)
        } else {
          courseTypes.push('弹射')
          const r = selectInitial(haoshi, dayIsYang, '下贼上')
          initial = r.initial; if (r.extra) courseTypes.push(r.extra)
        }
      } else {
        const distinct = {}
        lessons.forEach(c => { distinct[`${c.lower}-${c.upper}`] = true })
        const count = Object.keys(distinct).length
        if (count === 4) {
          courseTypes.push('昴星课')
          initial = dayIsYang ? skyByEarth.酉 : earthBySky.酉
          middle = dayIsYang ? lessons[2].upper : lessons[0].upper
          final = dayIsYang ? lessons[0].upper : lessons[2].upper
        } else if (count === 3) {
          courseTypes.push('别责课')
          initial = dayIsYang ? skyByEarth[GAN_HOME[GAN_HE[dg]]] : SANHE_NEXT[db]
          middle = lessons[0].upper
          final = lessons[0].upper
        } else {
          courseTypes.push('八专课')
          initial = dayIsYang ? zhiAt(ZHI.indexOf(lessons[0].upper) + 2) : zhiAt(ZHI.indexOf(lessons[3].upper) - 2)
          middle = lessons[0].upper
          final = lessons[0].upper
        }
      }
    }
    if (courseTypes.indexOf('昴星课') < 0 && courseTypes.indexOf('别责课') < 0 && courseTypes.indexOf('八专课') < 0) {
      middle = skyByEarth[initial]
      final = skyByEarth[middle]
    }
  }

  const transmissions = [initial, middle, final].map((branch, i) => {
    const stem = stemForBranch(branch, hiddenStems)
    return {
      name: ['初传', '中传', '末传'][i],
      branch, stem,
      ganzhi: stem ? stem + branch : branch,
      display: stem ? stem + branch : '空' + branch,
      isEmpty: !stem,
      element: WUXING[branch],
      sixRelative: relativeToDay(dg, branch),
    }
  })
  return { transmissions, courseTypes }
}

// ── Twelve Generals ───────────────────────────────────────────────────────────

function buildTwelveGenerals(dayGan, hourBranch, skyByEarth, forcedMode) {
  const isDay = forcedMode === 'day' ? true
              : forcedMode === 'night' ? false
              : ['卯', '辰', '巳', '午', '未', '申'].indexOf(hourBranch) >= 0
  const nobleBranch = NOBLE_DAY_NIGHT[dayGan][isDay ? 0 : 1]
  const nobleEarth = ZHI.find(e => skyByEarth[e] === nobleBranch) || nobleBranch
  const reverse = ['巳', '午', '未', '申', '酉', '戌'].indexOf(nobleEarth) >= 0
  const ni = ZHI.indexOf(nobleBranch)
  const generalsBySky = {}
  for (let offset = 0; offset < 12; offset++) {
    const sky = zhiAt(reverse ? ni - offset : ni + offset)
    generalsBySky[sky] = GENERAL_ORDER[offset]
  }
  const generals = ZHI.map(earth => ({
    earth, heaven: skyByEarth[earth],
    heavenElement: WUXING[skyByEarth[earth]],
    heavenElementClass: ELEMENT_CLASS[WUXING[skyByEarth[earth]]],
    general: generalsBySky[skyByEarth[earth]] || '',
  }))
  return { generals, mode: isDay ? '昼贵' : '夜贵', nobleBranch, nobleEarth, generalsBySky }
}

// ── Report Text ───────────────────────────────────────────────────────────────

function buildReport(data) {
  const { calendar: cal, liuren: lr, question } = data
  const hidden = lr.hiddenStems.map(h => `${h.stem}遁${h.branch}`).join('　')
  const plateLine = lr.heavenEarthPlate.map(x => `${x.heaven}临${x.earth}`).join('　')
  const genLine = lr.twelveGenerals.map(x => `${x.earth}宫：${x.general}将，天盘${x.heaven}`).join('　')
  const lessonLines = lr.fourLessons.map(x =>
    `${x.name}：${x.subject}上${x.upper}，${x.relation}，下类=${x.lowerElement}，上神=${x.upperElement}`
  )
  const transLines = lr.threeTransmissions.map(x =>
    `${x.name}：${x.sixRelative} ${x.display} ${x.general || ''}，地盘=${x.earth || x.branch}，五行=${x.element}${x.isEmpty ? '，旬空' : ''}`
  )
  return [
    '【六壬排盘】',
    `备注：${question || '[暂未填写]'}`,
    `北京时间：${cal.solar}`,
    `真太阳时：${cal.trueSolarTime ? cal.trueSolarTime + '　东经' + cal.longitude.toFixed(2) + '°' : '无法获取'}`,
    '',
    '【时间信息】',
    `农历：${cal.lunar}`,
    `干支：${cal.ganzhi}`,
    `中气：${cal.jieqiPrev}；${cal.jieqiNext}`,
    '',
    '【排盘信息】',
    `月将：${lr.monthGeneral}将（${lr.monthGeneralOverridden ? '覆写' : '系统'}）`,
    `占时：${lr.hourBranch}时${lr.hourBranchOverridden ? '（覆写）' : ''}`,
    `贵人：${lr.nobleMode} ${lr.nobleBranch}，落地盘 ${lr.nobleEarth}${lr.nobleModeOverridden ? '（覆写）' : ''}`,
    `旬遁：${lr.xun}旬，${lr.emptyBranches}空`,
    `日柱遁干：${hidden}`,
    `课体：${lr.courseTypes.length ? lr.courseTypes.join('、') : '未识别'}`,
    '',
    '【天地盘】',
    '天盘/地盘：' + plateLine,
    '',
    '【十二天将】',
    genLine,
    '',
    '【四课】',
    ...lessonLines,
    '',
    '【三传】',
    ...transLines,
  ].join('\n')
}

// ── Main Entry ────────────────────────────────────────────────────────────────

function performLiuren(params) {
  const { dateStr, timeStr, question, longitude, overrides = {} } = params
  // dateStr: 'YYYY-MM-DD', timeStr: 'HH:MM[:SS]'
  const [yr, mo, dy] = dateStr.split('-').map(Number)
  const [hr, mi, se = 0] = timeStr.split(':').map(Number)
  const dtInput = Date.UTC(yr, mo - 1, dy, hr, mi, se)

  // Apply TST if longitude provided
  let dt = dtInput
  let trueSolarTimeStr = null
  if (longitude != null) {
    dt = toTrueSolarTime(dtInput, longitude)
    const p = calendarUtils.wallParts(dt)
    trueSolarTimeStr = `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`
  }

  const hourBranch = overrides.hourBranch || getHourBranch(dt)

  // Calendar info from TST date/time; keep seconds so jieqi boundaries are precise.
  const calInfo = calendarUtils.getCalendarInfo(dt)
  const dayGz = calInfo.gzDay
  const hourIdx = ZHI.indexOf(hourBranch)
  const hourGz = calendarUtils.getHourGanZhi(dayGz[0], hourIdx)

  // Month general
  const mgInfo = getMonthGeneralInfo(dt)
  const monthGeneral = overrides.monthGeneral || mgInfo.monthGeneral

  // Compute plate, lessons, transmissions, generals
  const hiddenStems = getHiddenStems(dayGz)
  const xun = getXun(dayGz)
  const { plate, skyByEarth, earthBySky } = buildPlate(monthGeneral, hourBranch)
  const fourLessons = buildFourLessons(dayGz, skyByEarth)
  const { transmissions, courseTypes } = buildThreeTransmissions(dayGz, fourLessons, skyByEarth, hiddenStems)
  const { generals, mode, nobleBranch, nobleEarth, generalsBySky } = buildTwelveGenerals(dayGz[0], hourBranch, skyByEarth, overrides.nobleMode || null)

  // Attach generals and earth to lessons and transmissions
  for (const lesson of fourLessons) {
    lesson.general = generalsBySky[lesson.upper] || ''
  }
  for (const t of transmissions) {
    t.general = generalsBySky[t.branch] || ''
    t.earth = earthBySky[t.branch] || t.branch
  }

  const solarStr = `${yr}-${pad(mo)}-${pad(dy)} ${pad(hr)}:${pad(mi)}:${pad(se)}`
  const lunarStr = `${calInfo.lunar} ${hourBranch}时`
  const ganzhiStr = `${calInfo.gzYear}年 ${calInfo.gzMonth}月 ${dayGz}日 ${hourGz}时`

  const data = {
    question: (question || '').trim(),
    calendar: {
      solar: solarStr,
      trueSolarTime: trueSolarTimeStr,
      longitude: longitude != null ? Math.round(longitude * 100) / 100 : null,
      lunar: lunarStr,
      jieqiPrev: mgInfo.prevQiName,
      jieqiNext: mgInfo.nextQiName,
      ganzhi: ganzhiStr,
    },
    liuren: {
      monthGeneral,
      monthGeneralOverridden: Boolean(overrides.monthGeneral),
      hourBranch,
      hourBranchOverridden: Boolean(overrides.hourBranch),
      nobleMode: mode,
      nobleModeOverridden: Boolean(overrides.nobleMode),
      nobleBranch,
      nobleEarth,
      xun,
      emptyBranches: XUN_EMPTY[xun] || '',
      hiddenStems,
      heavenEarthPlate: plate,
      fourLessons,
      threeTransmissions: transmissions,
      twelveGenerals: generals,
      courseTypes,
    },
  }
  data.reportText = buildReport(data)
  return data
}

module.exports = { performLiuren }

}
defs["utils/xiaoliuren.js"] = function (module, exports, require) {
// 小六壬（六壬时课）
// 底本：《玉匣记》杂占篇“李淳风六壬时课”（维基文库本），五行、六神与《事林广记》壬集卷七一致。
// 考证见神秘学会话《小六壬考证》（2026-12-09）。
// 起法【原文】：正月起大安数到本月，月上起初一数到本日，日上起子时数到本时，落在哪宫就以哪宫推占。
// 只看落宫；三宫生克、初中末、六亲五星是现代说法，不做。不打分，也不标吉凶（Xik 2026-12-09：不给人定吉凶），只写一句白话。
// 闰月按本月数，晚子时（23 点起）按次日子时，与梅花、六壬的日柱一致（推断，原文未写）。

const calendarUtils = require('./calendar.js')

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

// gist 是各宫的三字提要，按传统口诀，只有赤口原作“官事凶”，2026-12-10 改为“防口舌”（Xik：界面不出现吉凶字眼）。
// poem 是《玉匣记》本诗诀（转简体；赤口首句原作“赤日主口舌”，“日”当为“口”之误），只作出处，不显示（Xik 2026-12-09：不要口诀）。
// advice 是按诗句译成的白话建议，界面只显示它（神秘学 2026-12-09 逐条核过）。不写方位行：原文没给宫的方位，按五行推会自相矛盾；
// 去哪儿只写在具体事项里（失物往南等）。不写应期：原文“凡谋事主一五七”没说单位
const PALACES = [
  { name: '大安', element: '木', god: '青龙', gist: '身不动', plain: '安稳，宜守。',
    poem: ['大安事事昌', '求谋在神方', '失物去不远', '宅舍保安康', '行人身未动', '病者主无妨', '将军回田野', '仔细与推详'],
    advice: [['失物', '没走远，就在附近'], ['行人', '还没动身'], ['疾病', '不要紧'], ['家宅', '平安']] },
  { name: '留连', element: '水', god: '玄武', gist: '事难成', plain: '拖延纠缠，一时难成。',
    poem: ['留连事难成', '求谋日示明', '官事只宜缓', '去者未回程', '失物南方见', '急讨方称心', '更须防口舌', '人口且平平'],
    advice: [['求谋', '一时看不清，再等等'], ['失物', '往南找，要抓紧'], ['行人', '走了还没回'], ['官事', '宜缓，别急着办']] },
  { name: '速喜', element: '火', god: '朱雀', gist: '人便至', plain: '喜讯来临。',
    poem: ['速喜喜来临', '求财向南行', '失物申未午', '逢人路上寻', '官事有福德', '病者无祸侵', '田定六畜吉', '行人有信音'],
    advice: [['求财', '往南去求'], ['失物', '往南、西南找，路上问人'], ['行人', '会有消息'], ['疾病', '无大碍'], ['官事', '有转圜']] },
  { name: '赤口', element: '金', god: '白虎', gist: '防口舌', plain: '口舌是非，防争执。',
    poem: ['赤口主口舌', '官非切要防', '失物急去寻', '行人有惊慌', '鸡犬多作怪', '病者出西方', '更须防咒诅', '恐怕染瘟癀'],
    advice: [['失物', '赶紧去找'], ['行人', '会有惊慌事'], ['官事', '防官非'], ['留意', '防口舌争执']] },
  { name: '小吉', element: '木', god: '六合', gist: '人来喜', plain: '和合有助，好商量。',
    poem: ['小吉最吉昌', '路上好商量', '阴人来报喜', '失物在坤方', '行人立便至', '交关甚是强', '凡事皆和合', '病者祷上苍'],
    advice: [['交易', '往来顺，买卖旺'], ['求人', '好商量'], ['失物', '往西南找'], ['行人', '马上就到']] },
  { name: '空亡', element: '土', god: '勾陈', gist: '信音稀', plain: '容易落空，音信稀。',
    poem: ['空亡事不长', '阴人小乖张', '求财无利益', '行人有灾殃', '失物寻不见', '官事有刑场', '病人逢暗鬼', '禳解保安康'],
    advice: [['求财', '难有收获'], ['失物', '不易找回'], ['行人', '路上不顺'], ['官事', '防受罚']] },
]

// 时辰序：子=0 … 亥=11；23 点起为子时
function hourIndexOf(h) { return h === 23 ? 0 : Math.floor((h + 1) / 2) % 12 }

// 纯算法：农历月、日（从 1 数）、时辰序 → 三宫序号
function castIndexes(month, day, hourIndex) {
  const m = (month - 1) % 6
  const d = (m + day - 1) % 6
  const t = (d + hourIndex) % 6
  return { month: m, day: d, hour: t }
}

const MONTH_LABEL = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const DAY_LABEL = (n) => n <= 10 ? `初${['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n - 1]}`
  : n < 20 ? `十${['一', '二', '三', '四', '五', '六', '七', '八', '九'][n - 11]}`
    : n === 20 ? '二十' : n < 30 ? `廿${['一', '二', '三', '四', '五', '六', '七', '八', '九'][n - 21]}` : '三十'

// 报数：三个正整数，返回 [a, b, c]；不合规返回 null
function cleanNums(nums) {
  if (!Array.isArray(nums) || nums.length !== 3) return null
  const n = nums.map(Number)
  return n.every((x) => Number.isInteger(x) && x >= 1) ? n : null
}

// 两种起法：报三个数（a+b+c−2 落宫，大安为 1），或按农历月、日、时（《玉匣记》）。
// dateStr: YYYY-MM-DD，timeStr: HH:MM[:SS]（钟面时间，报数时只作记录时间）
function performXiaoliuren({ dateStr, timeStr, question = '', nums = null }) {
  const [y, mo, d] = String(dateStr).split('-').map(Number)
  const [h, mi, s] = String(timeStr || '00:00').split(':').map(Number)
  const wall = Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0)
  if (!Number.isFinite(wall)) throw new Error('开始时间无效')
  const lunar = calendarUtils.getLunarMonthDay(wall)
  const hourIndex = hourIndexOf(h || 0)
  const n = cleanNums(nums)
  const idx = n ? castIndexes(n[0], n[1], n[2] - 1) : castIndexes(lunar.month, lunar.day, hourIndex)
  const palace = PALACES[idx.hour]
  const lunarText = `${lunar.isLeap ? '闰' : ''}${MONTH_LABEL[lunar.month - 1]}月${DAY_LABEL(lunar.day)} ${ZHI[hourIndex]}时`
  const pad = (n) => String(n).padStart(2, '0')
  const solar = `${y}-${pad(mo)}-${pad(d)} ${pad(h || 0)}:${pad(mi || 0)}`
  const labels = n ? n.map(String) : [`${lunar.isLeap ? '闰' : ''}${MONTH_LABEL[lunar.month - 1]}月`, DAY_LABEL(lunar.day), `${ZHI[hourIndex]}时`]
  const steps = [
    { key: 'month', label: labels[0], palace: PALACES[idx.month].name },
    { key: 'day', label: labels[1], palace: PALACES[idx.day].name },
    { key: 'hour', label: labels[2], palace: palace.name },
  ]
  // 结果页只写一行起法，不展开三宫
  const castText = n ? `报数 ${n.join(' · ')}` : `农历 ${lunarText}`
  const reportText = [
    '【小六壬】',
    `时间：${solar}（农历${lunarText}）`,
    question ? `备注：${question}` : '',
    `起课：${n ? `报数 ${n.join(' ')}，` : ''}${steps.map((x) => `${x.label}${n ? ' ' : ''}${x.palace}`).join(' → ')}`,
    `落宫：${palace.name} ${palace.element} ${palace.god}`,
    ...palace.advice.map(([k, v]) => `${k}：${v}`),
    n ? '' : '依《玉匣记》李淳风六壬时课',
  ].filter(Boolean).join('\n')
  return {
    question,
    solar,
    lunar: lunarText,
    by: n ? 'num' : 'time',
    nums: n,
    castText,
    steps,
    palace: { index: idx.hour, name: palace.name, element: palace.element, god: palace.god, gist: palace.gist, plain: palace.plain, advice: palace.advice.map(([k, v]) => ({ key: k, text: v })) },
    reportText,
  }
}

module.exports = { PALACES, castIndexes, cleanNums, hourIndexOf, performXiaoliuren }

}
defs["pages/index/ui.wxs"] = function (module, exports, require) {
// 只做展示用的小换算，避免为了显示格式在 JS 里多存一份数据

var ELEMENT_CLASS = { '金': 'gz-gold', '木': 'gz-wood', '水': 'gz-water', '火': 'gz-fire', '土': 'gz-earth' }

function tabIndex(tab) {
  if (tab === 'history') return 1
  if (tab === 'calendar') return 2
  if (tab === 'help') return 3
  return 0
}

function pillarLabel(i) {
  return ['年', '月', '日', '时'][i] || ''
}

function elClass(element) {
  return ELEMENT_CLASS[element] || 'gz-plain'
}

// 这里不用正则：WXS 对正则的支持和 JS 不完全一致，日期时间都按固定位置截取
// 日期 "YYYY-MM-DD"、时间 "HH:MM:SS"、时间戳 "YYYY-MM-DD HH:MM[:SS]"

function num(text) {
  return parseInt(text, 10)
}

function longDate(dateStr) {
  var t = dateStr ? '' + dateStr : ''
  if (t.length < 10) return ''
  return t.substring(0, 4) + '年' + num(t.substring(5, 7)) + '月' + num(t.substring(8, 10)) + '日'
}

function hm(timeStr) {
  var t = timeStr ? '' + timeStr : ''
  if (t.length < 5) return '--:--'
  return t.substring(0, 5)
}

// 往昔列表右上角的时间：M月D日 HH:MM
function shortStamp(text) {
  var t = text ? '' + text : ''
  if (t.length < 16) return t
  return num(t.substring(5, 7)) + '月' + num(t.substring(8, 10)) + '日 ' + t.substring(11, 16)
}

// 节气文字 "霜降 2026-10-23 17:37" → "10.23 17:37"
function termShort(text) {
  var t = text ? '' + text : ''
  var i = t.indexOf(' ')
  if (i < 0) return ''
  var stamp = t.substring(i + 1)
  if (stamp.length < 16) return ''
  return num(stamp.substring(5, 7)) + '.' + num(stamp.substring(8, 10)) + ' ' + stamp.substring(11, 16)
}

function termName(text) {
  var t = text ? '' + text : ''
  var i = t.indexOf(' ')
  return i < 0 ? t : t.substring(0, i)
}

function liurenNote(locating, longitudeText, attempted) {
  if (locating) return '定位中…'
  if (longitudeText) return '东经 ' + longitudeText + '°'
  if (attempted) return '未能定位，将使用北京时间'
  return '按所在经度校正时间'
}

function calendarNote(locating, tst, longitude) {
  if (locating) return '定位中…'
  if (tst) return longitude != null ? hm(tst) + ' · 东经 ' + longitude.toFixed(2) + '°' : hm(tst)
  return '北京时间 · 按所在经度换算'
}

function advLabel(index, options, suffix) {
  if (!index) return '系统'
  return options[index] + suffix
}

// 往昔筛选：types 为选中的类型（meihua / liuren），sel 为选中的标签；各自空着就不按它筛。
// 类型之间、标签之间取“任一”，类型与标签同时满足
// 物象的“看哪方面”：记下的序号超出这一标签的选项数时退回第一个
function pickIdx(list, i) {
  if (!list || !list.length) return 0
  return i >= 0 && i < list.length ? i : 0
}

// 类象卡：所有标签、所有方面叠在同一格里，这一层要不要显示（标签对、方面对）
function wxOn(r, tag, ai, akey, aidx) {
  if (!r || !r.tags || !r.tags.length || r.tags[0] !== tag) return false
  var list = r.wuxiang && r.wuxiang[tag]
  if (!list) return false
  var want = akey === (r.id || r.timestamp) + tag ? aidx : 0
  return ai === pickIdx(list, want)
}

// 还没选标签（或选的是自定义标签，没有类象）
function wxNone(r) {
  return !(r && r.tags && r.tags.length && r.wuxiang && r.wuxiang[r.tags[0]])
}

function hasTag(tags, tag) {
  if (!tags) return false
  for (var i = 0; i < tags.length; i++) if (tags[i] === tag) return true
  return false
}



// 往昔筛选：占法单选（一条记录只有一种占法），标签取“全部”（交集），两者同时满足
// 记录的年份：梅花看 timestamp，六壬、小六壬看 solar，都是 "2026-12-09 …" 开头
function itemYear(item) {
  var t = '' + ((item.type === 'liuren' || item.type === 'xiaoliuren' ? item.solar : item.timestamp) || '')
  return t.substring(0, 4)
}

function matches(item, types, sel, years, accs) {
  if (types && types.length && !hasTag(types, item.type || 'meihua')) return false
  if (years && years.length && !hasTag(years, itemYear(item))) return false
  if (accs && accs.length && !hasTag(accs, item.accuracy || '')) return false
  if (sel && sel.length) {
    for (var i = 0; i < sel.length; i++) if (!hasTag(item.tags, sel[i])) return false
  }
  return true
}

// 往昔一行的类型名
function kindLabel(type) {
  // 往昔卡片左上角只留英文（Xik 2026-12-10）
  return type === 'liuren' ? 'LIUREN' : type === 'xiaoliuren' ? 'XIAOLIUREN' : 'MEIHUA'
}

function countMatching(items, types, sel, years, accs) {
  var n = 0
  for (var i = 0; i < items.length; i++) if (matches(items[i], types, sel, years, accs)) n++
  return n
}

// 当前主题色（深色模式取深色版本），给开关这类只能在属性里写颜色的原生组件用
function accentHex(options, id, isDark) {
  for (var i = 0; i < options.length; i++) {
    if (options[i].id === id) return isDark ? options[i].dark : options[i].light
  }
  return isDark ? '#F2F1EE' : '#121211'
}

// 往昔备注按字数截断：超过 n 个字时留 n-1 个字加省略号（n = 10 减标签数）。
// 不用 CSS 省略号，是因为它按盒子宽度截，省略号后面会空出一截，右边对不齐。
function clip(text, n) {
  if (!text) return ''
  return text.length > n ? text.substring(0, n - 1) + '…' : text
}

// 结论卡五段分数条：第 i 段（0 起）填多少，百分比
function segFill(score, i) {
  var f = parseFloat(score) - i
  return (f <= 0 ? 0 : f >= 1 ? 100 : Math.round(f * 100)) + '%'
}

// 反馈滑块的 class：位置取当前选的，没选时停在上次的位置（只淡出、不滑回最左）；
// 颜色只在选中时给；jump 为真（从没选到选中）时不滑、原地放大淡入
function accThumb(acc, last, jump) {
  var opts = ['符合', '部分', '不符']
  var i = opts.indexOf(acc || last)
  var cls = i === 1 ? 'seg-thumb-2' : i === 2 ? 'seg-thumb-3' : ''
  var on = opts.indexOf(acc)
  if (on >= 0) cls += ' acc-thumb-on acc-thumb-' + on
  if (jump) cls += ' acc-jump'
  return cls
}

// 应期图的手指操作（Xik 2026-12-10）：先看方向——横着滑就逐格看数据，并挡住页面的上下滚动，免得想看数据时页面跟着走；
// 竖着滑就照常滚页面、不选中；几乎没动就松开，算点了一下。WXS 里返回 false 会阻止默认行为（滚动）和冒泡
function yqStart(e) {
  var t = e.touches[0]
  var st = e.instance.getState()
  st.x = t.clientX
  st.y = t.clientY
  st.dir = 0
}

function yqMove(e, owner) {
  var t = e.touches[0]
  var st = e.instance.getState()
  if (!st.dir) {
    var dx = Math.abs(t.clientX - st.x)
    var dy = Math.abs(t.clientY - st.y)
    if (dx < 6 && dy < 6) return
    st.dir = dx > dy ? 1 : 2
  }
  if (st.dir === 2) return
  owner.callMethod('onYqScrub', { x: t.clientX })
  return false
}

function yqEnd(e, owner) {
  var st = e.instance.getState()
  var t = e.changedTouches[0]
  if (!st.dir && t) owner.callMethod('onYqTap', { x: t.clientX })
  else if (st.dir === 1) owner.callMethod('onYqScrubEnd', {})
  st.dir = 0
}

function yqCancel(e, owner) {
  var st = e.instance.getState()
  if (st.dir === 1) owner.callMethod('onYqScrubEnd', {})
  st.dir = 0
}

module.exports = {
  wxOn: wxOn,
  wxNone: wxNone,
  pickIdx: pickIdx,
  yqStart: yqStart,
  yqMove: yqMove,
  yqEnd: yqEnd,
  yqCancel: yqCancel,
  accThumb: accThumb,
  segFill: segFill,
  clip: clip,
  kindLabel: kindLabel,
  accentHex: accentHex,
  tabIndex: tabIndex,
  elClass: elClass,
  pillarLabel: pillarLabel,
  longDate: longDate,
  hm: hm,
  shortStamp: shortStamp,
  termShort: termShort,
  termName: termName,
  liurenNote: liurenNote,
  calendarNote: calendarNote,
  advLabel: advLabel,
  hasTag: hasTag,
  matches: matches,
  countMatching: countMatching,
}

}
const cache = {}
function dirname(p) { return p.slice(0, p.lastIndexOf('/') + 1) }
function norm(p) { const out = []; p.split('/').forEach((s) => { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s) }); return out.join('/') }
function load(id) {
  if (cache[id]) return cache[id].exports
  if (!defs[id]) throw new Error('module not found: ' + id)
  const module = { exports: {} }
  cache[id] = module
  defs[id](module, module.exports, (spec) => { let p = norm(dirname(id) + spec); if (!/\.(js|wxs)$/.test(p)) p += '.js'; return load(p) })
  return module.exports
}
window.__mp = { require: load }
})()
