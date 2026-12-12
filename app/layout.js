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
      // 类象卡跟内容变高变矮：分栏按它各层高度的中间值算（steady），点选时分栏不变、别的卡不动；占几行仍按实际高度
      const steady = heights.map((h, i) => h + wxSpare(kids[i]))
      // 有类象卡的梅花页各卡位置都写在 web.css 里（上两栏、下整行），不分栏、不拉长
      const wxPage = !!stack.querySelector(':scope > .wx-card')
      if (isResult(stack) && !wxPage) balance(kids, steady, stack)
      // 占几行按实际高度（拉长过的按拉长后的高度）
      kids.forEach((el) => { el.style.gridRowEnd = `span ${Math.max(1, Math.ceil((el.getBoundingClientRect().height + GAP) / ROW))}` })
      // 有类象卡的结果页不拉长卡片：拉长量会随类象的点选变化，卡片跟着变大小
      if (isResult(stack) && !stack.querySelector(':scope > .wx-card')) alignBottoms(kids, heights)
    })
  }

  // 类象卡分栏时按多高算，减去当前这一层的高度（各层都在 .wx-stack 里，只有当前一层占位置）
  function wxSpare(el) {
    if (!el.classList.contains('wx-card')) return 0
    const layers = [...el.querySelectorAll('.wx-stack > .wx-layer, .wx-stack > .wx-full')]
    if (!layers.length) return 0
    const cur = layers.find((l) => getComputedStyle(l).position !== 'absolute')
    // 按最高、最低两层的中间值分栏：哪一层显示，两栏底边差都不超过两层高度差的一半（按最高层算会差出整个高度差）
    const hs = layers.filter((l) => !l.classList.contains('wx-full')).map((l) => l.offsetHeight)
    const mid = (Math.max(...hs) + Math.min(...hs)) / 2
    return mid - (cur ? cur.offsetHeight : 0)
  }

  // 结果页（梅花、六壬、小六壬）：两栏底边对齐，较矮一栏的最后一张卡片拉长（同海报的做法）。
  // 反馈卡只有一行开关，拉长了不好看，就拉长它上面那张
  function isResult(stack) {
    return stack.querySelector(':scope > .hex-card, :scope > .info-card, .xlr-meta') !== null
  }
  // 结果页没在 web.css 里指定栏的卡片（结论、时序、反馈等），按先后放进当时较矮的一栏，两栏高度尽量接近。
  // 卡片长高（如三卦卡加了物象）时自动换栏，不用每加一块内容就重排一次（Xik 2026-12-11：右栏只剩三卦卡、被拉长出一大块空白）
  function balance(kids, heights, stack) {
    const colH = [0, 0]
    const free = []
    const col = []
    kids.forEach((el, i) => {
      if (el.dataset.free) el.style.gridColumn = ''
      if (!el.offsetParent) return
      const fixed = getComputedStyle(el).gridColumnStart
      if (fixed === 'auto' || el.dataset.free) { el.dataset.free = '1'; free.push(i) }
      else if (fixed === '1' || fixed === '2') { col[i] = Number(fixed) - 1; colH[col[i]] += heights[i] + GAP }
    })
    // 能换栏的卡片不多（梅花至多四张），把每种分法都试一遍，取两栏高度差最小的
    const tryMask = (mask) => {
      const h = colH.slice()
      free.forEach((i, k) => { h[(mask >> k) & 1] += heights[i] + GAP })
      return h
    }
    // 有类象卡时，较矮一栏若有结论或时序卡，差出的高度能分到卡里几段之间（见下面），只按四分之一计；
    // 没有这两张卡的分法，差多少就是页底空多少，按全数计。取代价最小的
    const hasWx = !!stack.querySelector(':scope > .wx-card')
    const cost = (mask) => {
      const h = tryMask(mask)
      const d = Math.abs(h[0] - h[1])
      if (!hasWx) return d
      const shortCol = h[0] < h[1] ? 0 : 1
      const soft = kids.some((el, i) => kids[i].matches('.verdict-card') && (col[i] === shortCol || (free.includes(i) && ((mask >> free.indexOf(i)) & 1) === shortCol)))
      return soft ? d / 4 : d
    }
    let best = null
    for (let mask = 0; mask < 1 << free.length; mask++) {
      const d = cost(mask)
      if (!best || d < best.d - 1) best = { d, mask }
    }
    if (!best) return
    // 同一个结果里沿用上一次的分法，除非新分法明显更平（差 48px 以上）：高度差一两个像素时不来回换栏
    const key = `${kids.length}:${(stack.querySelector(':scope > .hex-card, :scope > .info-card') || stack).textContent.slice(0, 40)}`
    const prev = stack.dataset.balKey === key ? Number(stack.dataset.balMask) : -1
    if (prev >= 0 && prev < 1 << free.length && cost(prev) <= best.d + 48) best = { d: cost(prev), mask: prev }
    stack.dataset.balKey = key
    stack.dataset.balMask = String(best.mask)
    free.forEach((i, k) => { col[i] = (best.mask >> k) & 1; kids[i].style.gridColumn = String(col[i] + 1) })
    // 有类象卡时，底边对齐也按这份（类象按中间高度算的）高度来拉：拉长量对这一卦固定，点选时不变。
    // 只拉结论、时序卡（多出的高度分到卡里几段之间）；矮的一栏没有这两张就不拉
    if (!stack.querySelector(':scope > .wx-card')) return
    const h = tryMask(best.mask)
    const shortCol = h[0] < h[1] ? 0 : 1
    const pick = kids.map((el, i) => i).filter((i) => col[i] === shortCol && kids[i].matches('.verdict-card'))
    const diff = Math.abs(h[0] - h[1])
    if (!pick.length || diff < 2) return
    pick.forEach((i) => {
      const el = kids[i], extra = diff / pick.length, hh = heights[i] + extra
      el.dataset.stretch = '1'
      el.style.minHeight = `${hh}px`
      el.style.setProperty('--grow', `${extra}px`)
    })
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
    // 三卦卡、类象卡内容固定，拉长只会在下面空一块；反馈、备注，六壬的天地盘、四课、三传同理
    const stiff = (i) => kids[i].classList.contains('hex-card') || kids[i].classList.contains('wx-card') || kids[i].querySelector('.acc-seg, .note-input, .plate, .lessons, .trans-row')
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
