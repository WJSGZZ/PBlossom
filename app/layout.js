// 电脑上（宽于 1100px）的两栏排版：各页的卡片分到左右两栏（分栏写在 web.css），
// 两栏各自从上往下排，互不牵连——用 4px 一行的网格，按每张卡片的实际高度设置它占几行（瀑布流）。
(function () {
  const wide = window.matchMedia('(min-width: 1100px)')
  const ROW = 4
  const GAP = 24

  function layout() {
    document.querySelectorAll('.page > .stack').forEach((stack) => {
      const kids = [...stack.children]
      // 只有瀑布流的页面（行高 4px 的网格）才按高度设置跨行
      if (!wide.matches || getComputedStyle(stack).gridAutoRows !== `${ROW}px`) {
        // 窗口从电脑宽度缩回手机宽度：拉长、分栏都撤掉，恢复卡片本来的高度（以前只撤了跨行，卡片还留着拉长的高度）
        kids.forEach((el) => {
          el.style.gridRowEnd = ''
          if (el.dataset.stretch) { delete el.dataset.stretch; el.style.minHeight = ''; el.style.removeProperty('--grow') }
          if (el.dataset.free) { delete el.dataset.free; el.style.gridColumn = '' }
        })
        return
      }
      // 先去掉上一轮的拉长，量出每张卡片本来的高度
      kids.forEach((el) => { if (el.dataset.stretch) { delete el.dataset.stretch; el.style.minHeight = ''; el.style.removeProperty('--grow') } })
      const heights = kids.map((el) => el.getBoundingClientRect().height)
      if (isResult(stack)) balance(kids, heights)
      kids.forEach((el, i) => { el.style.gridRowEnd = `span ${Math.max(1, Math.ceil((heights[i] + GAP) / ROW))}` })
      if (isResult(stack)) alignBottoms(kids, heights)
    })
  }

  // 结果页（梅花、六壬、小六壬）：两栏底边对齐，较矮一栏的最后一张卡片拉长（同海报的做法）。
  // 反馈卡只有一行开关，拉长了不好看，就拉长它上面那张
  function isResult(stack) {
    return stack.querySelector(':scope > .hex-card, :scope > .info-card, .xlr-meta') !== null
  }
  // 结果页没在 web.css 里指定栏的卡片（结论、时序、反馈等），按先后放进当时较矮的一栏，两栏高度尽量接近。
  // 卡片长高（如三卦卡加了物象）时自动换栏，不用每加一块内容就重排一次（Xik 2026-12-11：右栏只剩三卦卡、被拉长出一大块空白）
  function balance(kids, heights) {
    const colH = [0, 0]
    const free = []
    kids.forEach((el, i) => {
      if (el.dataset.free) el.style.gridColumn = ''
      if (!el.offsetParent) return
      const fixed = getComputedStyle(el).gridColumnStart
      if (fixed === 'auto' || el.dataset.free) { el.dataset.free = '1'; free.push(i) }
      else if (fixed === '1' || fixed === '2') colH[Number(fixed) - 1] += heights[i] + GAP
    })
    // 能换栏的卡片不多（梅花至多三四张），把每种分法都试一遍，取两栏高度差最小的；差不多时靠前的放左栏
    let best = null
    for (let mask = 0; mask < 1 << free.length; mask++) {
      const h = colH.slice()
      free.forEach((i, k) => { h[(mask >> k) & 1] += heights[i] + GAP })
      const d = Math.abs(h[0] - h[1])
      if (!best || d < best.d - 1) best = { d, mask }
    }
    if (best) free.forEach((i, k) => { kids[i].style.gridColumn = String(((best.mask >> k) & 1) + 1) })
  }

  // 两栏底边对齐：较矮一栏多出的高度平分给这一栏里能拉长的几张卡（每张卡里怎么分见 web.css），
  // 不全堆在一张卡上（Xik 2026-12-11：备注卡被拉出一大块空白）。三卦、类象、反馈、备注卡拉长后都只会空出一块，一律不拉
  function alignBottoms(kids, heights) {
    const cols = new Map()
    kids.forEach((el, i) => {
      if (!el.offsetParent) return
      const r = el.getBoundingClientRect()
      const key = Math.round(r.left)
      const c = cols.get(key) || { bottom: 0, items: [] }
      c.bottom = Math.max(c.bottom, r.bottom)
      c.items.push(i)
      cols.set(key, c)
    })
    if (cols.size !== 2) return
    const [a, b] = [...cols.values()]
    const short = a.bottom < b.bottom ? a : b
    const target = Math.max(a.bottom, b.bottom)
    if (target - short.bottom < 2) return
    // 三卦卡、类象卡内容固定，拉长只会在下面空一块；反馈、备注同理
    const stiff = (i) => kids[i].classList.contains('hex-card') || kids[i].classList.contains('wx-card') || kids[i].querySelector('.acc-seg, .note-input')
    // 只拉长能把空白均匀分开的卡（结论、时序）；矮的一栏里没有这种卡，就让两栏底边差一点，不在卡片里留一块空白
    const pick = short.items.filter((i) => !stiff(i))
    if (!pick.length) return
    const extra = {}
    pick.forEach((i) => { extra[i] = 0 })
    const set = (i) => {
      const el = kids[i], h = heights[i] + extra[i]
      el.dataset.stretch = '1'
      el.style.minHeight = `${h}px`
      el.style.setProperty('--grow', `${Math.max(0, extra[i])}px`)
      el.style.gridRowEnd = `span ${Math.max(1, Math.ceil((h + GAP) / ROW))}`
    }
    const bottomOf = () => Math.max(...short.items.map((i) => kids[i].getBoundingClientRect().bottom))
    // 先按份平分，再按 4px 一行的网格把零头补齐、超出的退回去
    const share = (target - short.bottom) / pick.length
    pick.forEach((i) => { extra[i] = share; set(i) })
    const last = pick[pick.length - 1]
    for (let k = 0; k < 6; k++) {
      const d = target - bottomOf()
      if (Math.abs(d) <= 0.5) break
      extra[last] = Math.max(0, extra[last] + (d > 0 ? Math.min(d, ROW) : -ROW))
      set(last)
    }
  }

  let pending = false
  const schedule = () => {
    if (pending) return
    pending = true
    requestAnimationFrame(() => { pending = false; layout() })
  }
  const ro = new ResizeObserver(schedule)
  const seen = new WeakSet()
  new MutationObserver(() => {
    document.querySelectorAll('.page > .stack > *').forEach((el) => { if (!seen.has(el)) { seen.add(el); ro.observe(el) } })
    schedule()
  }).observe(document.getElementById('app'), { childList: true, subtree: true })
  wide.addEventListener('change', schedule)
  window.addEventListener('resize', schedule)
  schedule()
})()
