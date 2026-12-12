// 网页版运行时：让小程序的页面逻辑（mp/bundle.js）原样跑在浏览器里。
// 这里实现小程序用到的那一部分 wx 接口和 Page()，界面用 Vue 渲染 mp/view.js 里由 WXML 转成的模板。
// 网页专有的部分（侧边栏、弹窗、图片预览）也在这里。
(function () {
  const { createApp, reactive, nextTick } = Vue
  const STORE_PREFIX = 'pblossom:'
  const root = () => document.getElementById('app')
  // 安卓版（Capacitor 壳）在 runtime 之前放好 window.PBHost，把复制、保存、震动、深浅色交给系统；
  // 网页上没有它，下面每处都照原来的浏览器做法
  const host = window.PBHost || null
  const PUBLIC_URL = 'https://wjsgzz.github.io/PBlossom/'
  // 分享链接：结果页带卦码（打开即同一卦），其他页面带原来的分享参数；在本机或宿主里生成的也指向能打开的网址
  const shareLink = () => {
    const page = window.__page
    const base = host && host.publicURL ? host.publicURL : /^https?:\/\/(localhost|127\.)/.test(location.origin) ? PUBLIC_URL : location.origin + location.pathname
    const query = String(new URLSearchParams(page.getShareLinkParams()))
    return base + (query ? '?' + query : '')
  }
  // 最近一次是用鼠标、手指还是键盘操作的：菜单据此决定要不要先把焦点放在第一项
  let lastPointer = 'mouse'
  document.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse' }, true)
  document.addEventListener('keydown', () => { lastPointer = 'keyboard' }, true)

  // ── 小弹层：提示、加载、对话框、操作菜单、图片预览 ─────────────────────────

  function layer(className, html) {
    const el = document.createElement('div')
    el.className = className
    // 弹出层挂在 body 下，拿不到页面上的主题色，这里抄一份
    const app = document.querySelector('.app')
    if (app) el.style.setProperty('--accent-rgb', getComputedStyle(app).getPropertyValue('--accent-rgb'))
    el.innerHTML = html
    document.body.appendChild(el)
    // 先逼浏览器把初始样式（透明、上移）算出来，再加 on：只靠隔一帧，有的浏览器（手机上尤其）来不及算初始样式，
    // 气泡就没有落下、淡入，直接出现（Xik 2026-12-12 发现顶部提示没动画）
    el.getBoundingClientRect()
    requestAnimationFrame(() => el.classList.add('on'))
    return el
  }
  function closeLayer(el) {
    if (!el || el._closing) return
    el._closing = true
    el.classList.remove('on')
    el._removeTimer = setTimeout(() => { if (el._closing) el.remove() }, 260)
  }
  const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  let toastEl = null
  let toastTimer = null
  function toast(title, duration, loading) {
    const alive = toastEl && document.contains(toastEl)
    // 同一句话还在（或正在淡出）：不重新计时，等它消失后再点才会重新出现
    if (alive && !loading && toastEl._title === title) return
    clearTimeout(toastTimer)
    const html = `${loading ? '<span class="web-spinner"></span>' : ''}<span>${escapeHtml(title)}</span>`
    // 换了一句话：就地换字、停在显示状态，不删掉重来
    if (alive) {
      toastEl._closing = false
      clearTimeout(toastEl._removeTimer)
      toastEl.querySelector('.web-toast-box').innerHTML = html
      toastEl.classList.add('on')
    } else {
      toastEl = layer('web-toast', `<div class="web-toast-box lg">${html}</div>`)
    }
    toastEl._title = loading ? '' : title
    if (!loading) {
      const el = toastEl
      toastTimer = setTimeout(() => closeLayer(el), duration || 1500)
    }
  }

  function modal(opts) {
    const showCancel = opts.showCancel !== false
    const el = layer('web-mask', `
      <div class="web-dialog lg" role="dialog" aria-modal="true">
        ${opts.title ? `<div class="web-dialog-title">${escapeHtml(opts.title)}</div>` : ''}
        ${opts.content ? `<div class="web-dialog-text">${escapeHtml(opts.content)}</div>` : ''}
        <div class="web-dialog-actions">
          ${showCancel ? `<button class="web-dialog-btn" data-r="cancel">${escapeHtml(opts.cancelText || '取消')}</button>` : ''}
          <button class="web-dialog-btn web-dialog-ok" data-r="confirm" style="${opts.confirmColor ? `color:${opts.confirmColor}` : ''}">${escapeHtml(opts.confirmText || '确定')}</button>
        </div>
      </div>`)
    const done = (confirm) => {
      closeLayer(el)
      const res = { confirm, cancel: !confirm }
      if (opts.success) opts.success(res)
      if (opts.complete) opts.complete(res)
    }
    el.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]')
      if (r) done(r.dataset.r === 'confirm')
      else if (e.target === el && showCancel) done(false)
    })
    const ok = el.querySelector('.web-dialog-ok')
    setTimeout(() => ok && ok.focus(), 50)
  }

  // 记下最近一次点击的按钮，操作菜单就贴着它弹出
  let lastTrigger = null
  let lastTriggerAt = 0
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.circle-btn, button, [role="button"], .row')
    if (el) { lastTrigger = el; lastTriggerAt = Date.now() }
  }, true)

  // 操作菜单（wx.showActionSheet）：不学手机从底部弹出，而是贴着点的按钮弹出一个小菜单，
  // 右边与按钮对齐，下方放不下就往上弹；点菜单外面或按 Esc 关闭。电脑和手机网页上一样
  // 菜单每一项前面一枚线条小图标（24 格、1.8 粗、圆头，和页面里复制图标同一种笔画），按文字认（Xik 2026-12-11）
  const MENU_ICONS = (() => {
    const p = (d) => `<path d="${d}"/>`
    const copy = '<rect x="8.5" y="8.5" width="11" height="11" rx="2.6"/>' + p('M15.5 8.5V6.6a2.1 2.1 0 0 0-2.1-2.1H6.6a2.1 2.1 0 0 0-2.1 2.1v6.8a2.1 2.1 0 0 0 2.1 2.1h1.9')
    const text = '<rect x="5" y="3.5" width="14" height="17" rx="2.6"/>' + p('M8.5 8.5h7M8.5 12h7M8.5 15.5h4')
    const code = copy // 复制 PBC 用复制图标
    const image = '<rect x="3.5" y="5" width="17" height="14" rx="2.6"/><circle cx="9" cy="10" r="1.6"/>' + p('M4 17l4.5-4.5 3 3 3.5-3.5 5 5')
    const download = p('M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14')
    const exportUp = p('M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v4.4a2.1 2.1 0 0 0 2.1 2.1h9.8a2.1 2.1 0 0 0 2.1-2.1V13')
    const file = p('M13.5 3.5H7.1A2.1 2.1 0 0 0 5 5.6v12.8a2.1 2.1 0 0 0 2.1 2.1h9.8a2.1 2.1 0 0 0 2.1-2.1V8.5z') + p('M13.5 3.5v5h5M12 11.5v6M9.5 15l2.5 2.5 2.5-2.5')
    const clip = '<rect x="5" y="5" width="14" height="15.5" rx="2.6"/><rect x="9" y="3" width="6" height="4" rx="1.4"/>' + p('M12 10.5v6M9.5 14l2.5 2.5 2.5-2.5')
    // 复制给 AI：对话气泡
    const ai = p('M5 6.6A2.1 2.1 0 0 1 7.1 4.5h9.8A2.1 2.1 0 0 1 19 6.6v7.3a2.1 2.1 0 0 1-2.1 2.1H11l-4 3.5V16h0a2.1 2.1 0 0 1-2-2.1z') + p('M9 9.5h6M9 12.5h4')
    const link = p('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1') + p('M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1')
    return {
      '复制给 AI': ai, '复制文字': text, '复制 PBC': code, '复制全部 PBC': copy, '导出图片': image, '分享图片': image,
      '下载记录': download, '保存记录': download, '导出全部记录': exportUp,
      '从文件导入': file, '从剪贴板导入': clip, '分享链接': link,
    }
  })()
  const menuIcon = (label) => {
    const body = MENU_ICONS[label]
    return body ? `<svg class="web-popover-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>` : ''
  }

  function actionSheet(opts) {
    const anchor = lastTrigger && Date.now() - lastTriggerAt < 800 && document.contains(lastTrigger) ? lastTrigger : null
    const el = layer('web-popover-layer', `
      <div class="web-popover lg" role="menu">${opts.itemList.map((t, i) => `<button class="web-popover-item" role="menuitem" data-i="${i}">${menuIcon(t)}<span>${escapeHtml(t)}</span></button>`).join('')}</div>`)
    const menu = el.querySelector('.web-popover')
    const gap = 8
    const vw = window.innerWidth
    const vh = window.innerHeight
    const mw = menu.offsetWidth
    const mh = menu.offsetHeight
    let left
    let top
    let origin
    if (anchor) {
      const r = anchor.getBoundingClientRect()
      left = Math.min(Math.max(12, r.right - mw), vw - mw - 12)
      const below = r.bottom + gap + mh <= vh - 12
      top = below ? r.bottom + gap : Math.max(12, r.top - gap - mh)
      origin = `${below ? 'top' : 'bottom'} right`
    } else {
      left = (vw - mw) / 2
      top = (vh - mh) / 2
      origin = 'center'
    }
    menu.style.left = `${left}px`
    menu.style.top = `${top}px`
    menu.style.transformOrigin = origin
    const close = (i) => {
      document.removeEventListener('keydown', onKey)
      closeLayer(el)
      if (i >= 0) { if (opts.success) opts.success({ tapIndex: i }) } else if (opts.fail) opts.fail({ errMsg: 'cancel' })
      if (opts.complete) opts.complete()
    }
    const onKey = (e) => { if (e.key === 'Escape') close(-1) }
    document.addEventListener('keydown', onKey)
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]')
      close(b ? Number(b.dataset.i) : -1)
    })
    // 打开时焦点给第一项（方便键盘操作）；鼠标移到哪一项，焦点就跟到哪一项——
    // 否则有的浏览器（如 Safari）把第一项的焦点也画成高亮，和鼠标悬停的那一项同时亮两个
    // 手机上用手指点开的菜单不这样做：手指没有“悬停”，先亮的第一项和手指划过时跟着亮的项都像是选中了
    menu.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      const b = e.target.closest('.web-popover-item')
      if (b && document.activeElement !== b) b.focus({ preventScroll: true })
    })
    if (lastPointer === 'mouse' || lastPointer === 'keyboard') setTimeout(() => { const first = menu.querySelector('button'); if (first) first.focus({ preventScroll: true }) }, 0)
  }

  // 小程序里这一步是微信自带的图片菜单（转发、保存）；网页上显示图片，可以下载或复制
  function imageViewer(url) {
    const el = layer('web-mask web-mask-image', `
      <div class="web-image">
        <img src="${url}" alt="分享图片">
        <div class="web-image-actions lg">
          <button class="web-image-btn" data-a="save">${host ? '保存或分享' : '下载图片'}</button>
          ${!host && navigator.clipboard && window.ClipboardItem ? '<button class="web-image-btn" data-a="copy">复制图片</button>' : ''}
          <button class="web-image-btn" data-a="link">复制链接</button>
        </div>
      </div>`)
    // 不设“关闭”按钮：点图片和按钮以外的任何地方、或按 Esc 就关掉
    const onKey = (e) => { if (e.key === 'Escape') { closeLayer(el); document.removeEventListener('keydown', onKey) } }
    document.addEventListener('keydown', onKey)
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]')
      if (!b) {
        if (!e.target.closest('img, .web-image-actions')) { closeLayer(el); document.removeEventListener('keydown', onKey) }
        return
      }
      if (b.dataset.a === 'save' && host && host.saveImage) { host.saveImage(url); return }
      if (b.dataset.a === 'save') {
        const a = document.createElement('a')
        a.href = url
        a.download = `PBlossom-${new Date().toISOString().slice(0, 10)}.png`
        a.click()
      }
      // 海报上放不了链接：发完图顺手把链接贴在后面，对方点开就是同一卦（Xik 2026-12-12）
      if (b.dataset.a === 'link') { wx.setClipboardData({ data: shareLink(), success: () => toast('链接已复制') }); return }
      if (b.dataset.a === 'copy') {
        try {
          const blob = await (await fetch(url)).blob()
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          toast('已复制图片')
        } catch (err) { toast('复制失败') }
      }
    })
  }

  // ── 选择器查询：select(...).boundingClientRect() / scrollOffset() / node() / fields() ─────

  function selectorQuery() {
    const reqs = []
    const q = {
      in() { return q },
      select(sel) {
        const pick = (fn) => (cb) => { reqs.push({ sel, fn, cb }); return q }
        return {
          boundingClientRect: pick((el) => el.getBoundingClientRect()),
          scrollOffset: pick((el) => ({ scrollTop: el.scrollTop, scrollLeft: el.scrollLeft })),
          fields: (opts, cb) => pick((el) => {
            const r = el.getBoundingClientRect()
            return { node: nodeOf(el), width: r.width, height: r.height }
          })(cb),
          node: pick((el) => ({ node: nodeOf(el) })),
        }
      },
      exec(cb) {
        requestAnimationFrame(() => {
          const res = reqs.map(({ sel, fn, cb: one }) => {
            const el = root().querySelector(sel)
            const v = el ? fn(el) : null
            if (one) one(v)
            return v
          })
          if (cb) cb(res)
        })
      },
    }
    return q
  }
  // 存一个文本文件（往昔「导出 PBC 文件」）：手机上交给系统分享面板（可「存储到文件」、发给别人），
  // 电脑上直接下载。iPhone 桌面网页 App 里直接下载会打开一个没有返回键的预览页，所以手机优先走分享
  function saveTextFile({ name, data, success, fail }) {
    const blob = new Blob([data], { type: 'text/plain;charset=utf-8' })
    if (host && host.saveFile) { host.saveFile(blob, name); if (success) success(); return }
    const file = typeof File === 'function' ? new File([blob], name, { type: 'text/plain' }) : null
    const touch = matchMedia('(pointer: coarse)').matches
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(() => success && success(), (err) => fail && fail({ errMsg: err && err.name === 'AbortError' ? 'cancel' : 'fail' }))
      return
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    if (success) success()
  }

  // FAQ 的高度和定位同步推进，避免原生 smooth 在内容尚未展开时被截断后补滚。
  let faqScrollFrame = 0
  function cancelFaqScroll() { cancelAnimationFrame(faqScrollFrame); faqScrollFrame = 0 }
  function scrollFaqTo(top) {
    cancelFaqScroll()
    const el = root().querySelector('.content-scroll')
    if (!el) return
    const from = el.scrollTop
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420
    const start = performance.now()
    // 与答案高度共用 cubic-bezier(.32,.72,0,1)，避免两个独立缓动互相追赶。
    const ease = (x) => {
      let lo = 0, hi = 1, t = x
      for (let i = 0; i < 12; i++) {
        const bx = 3 * (1 - t) ** 2 * t * .32 + t ** 3
        if (bx < x) lo = t; else hi = t
        t = (lo + hi) / 2
      }
      return 3 * (1 - t) ** 2 * t * .72 + 3 * (1 - t) * t * t + t ** 3
    }
    const frame = (now) => {
      if (!el.isConnected) return
      const progress = duration ? Math.min(1, (now - start) / duration) : 1
      const target = from + (top - from) * (progress === 1 ? 1 : ease(progress))
      el.scrollTop = Math.max(0, Math.min(target, el.scrollHeight - el.clientHeight))
      faqScrollFrame = progress < 1 ? requestAnimationFrame(frame) : 0
    }
    faqScrollFrame = requestAnimationFrame(frame)
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    document.addEventListener(type, cancelFaqScroll, { passive: true })
  }

  // scroll-view 的节点有 scrollTo；画布节点就是 canvas 元素本身
  function nodeOf(el) {
    if (el.tagName === 'CANVAS') {
      el.createImage = () => new Image()
      return el
    }
    return {
      scrollTo({ top, animated }) { cancelFaqScroll(); el.scrollTo({ top, behavior: animated ? 'smooth' : 'auto' }) },
    }
  }

  // ── 画布字体 ──
  // 导出图片的文字由小程序的 canvas-text.js 画：宋体字按预先导出的轮廓画，轮廓里没有的字和备注、问事
  // 用画布的 font 交给系统字体（serif / sans-serif）。网页有完整的宋体，把这两个系统字体名前面加上 PBlossomSerif
  const canvasFont = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font')
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', {
    configurable: true,
    get() { return canvasFont.get.call(this) },
    set(value) { canvasFont.set.call(this, String(value).replace(/(\dpx) (sans-serif|serif)$/, '$1 "PBlossomSerif", $2')) },
  })

  // ── wx ─────────────────────────────────────────────────────────────────────

  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const themeListeners = new Map()

  // ── 深色模式：跟随系统 / 浅色 / 深色（选项在小程序的“外观”里，选择与小程序存在同一个键下） ──
  // 系统的深浅色由浏览器的 prefers-color-scheme 告诉网页：macOS、iOS、安卓，以及 Windows 10/11
  // （设置 → 个性化 → 颜色 → 应用模式）上的 Chrome、Edge、Firefox 都支持，系统切换时网页跟着变。
  // 小程序的颜色由 .app.dark 切换；网页自己的样式（玻璃、弹层）写在“系统是深色”的媒体查询里，
  // 手动选浅色或深色时，把这些条件改成恒真或恒假；选回跟随系统就还原
  const APPEARANCE_KEY = STORE_PREFIX + 'pblossom_appearance'
  let appearance = 'system'
  try {
    // 旧网页版存在 pblossom:appearance（不是 JSON），搬到小程序的键下
    const old = localStorage.getItem(STORE_PREFIX + 'appearance')
    if (old) { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(old)); localStorage.removeItem(STORE_PREFIX + 'appearance') }
    appearance = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || '"system"')
  } catch (e) {}
  if (!['system', 'light', 'dark'].includes(appearance)) appearance = 'system'
  const effectiveDark = () => appearance === 'dark' || (appearance === 'system' && darkQuery.matches)
  const themeOf = () => (effectiveDark() ? 'dark' : 'light')
  const DARK_COND = /\(\s*prefers-color-scheme:\s*dark\s*\)/
  const darkRules = new WeakMap() // 规则 → 原来的条件
  function applyAppearance() {
    for (const sheet of document.styleSheets) {
      let rules
      try { rules = sheet.cssRules } catch (e) { continue }
      for (const rule of rules) {
        if (!(rule instanceof CSSMediaRule)) continue
        if (!darkRules.has(rule)) {
          if (!DARK_COND.test(rule.media.mediaText)) continue
          darkRules.set(rule, rule.media.mediaText)
        }
        const original = darkRules.get(rule)
        // (min-width: 0px) 恒真；(max-width: -1px) 不成立，整条条件为假
        rule.media.mediaText = appearance === 'system' ? original : original.replace(DARK_COND, effectiveDark() ? '(min-width: 0px)' : '(max-width: -1px)')
      }
    }
    // 浏览器自带的控件（日期选择、滚动条）也跟着深浅
    document.documentElement.style.colorScheme = appearance === 'system' ? 'light dark' : themeOf()
    if (host && host.onTheme) host.onTheme(effectiveDark())
  }
  if (host && host.onTheme) darkQuery.addEventListener('change', () => host.onTheme(effectiveDark()))
  function setAppearance(mode) {
    appearance = mode
    applyAppearance()
    themeListeners.forEach((fn) => fn(true))
  }
  applyAppearance()
  const ok = (opts, res) => { if (opts && opts.success) opts.success(res); if (opts && opts.complete) opts.complete(res) }
  const fail = (opts, err) => { if (opts && opts.fail) opts.fail(err); if (opts && opts.complete) opts.complete(err) }

  window.wx = {
    scrollFaqTo,
    saveTextFile,
    cancelFaqScroll,
    getStorageSync(key) {
      try { const v = localStorage.getItem(STORE_PREFIX + key); return v == null ? '' : JSON.parse(v) } catch (e) { return '' }
    },
    setStorageSync(key, value) {
      try { localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)) } catch (e) {}
    },
    removeStorageSync(key) { try { localStorage.removeItem(STORE_PREFIX + key) } catch (e) {} },
    setClipboardData(opts) {
      const done = () => ok(opts, {})
      if (host && host.copyText) { host.copyText(opts.data).then(done, () => fail(opts, {})); return }
      if (navigator.clipboard) navigator.clipboard.writeText(opts.data).then(done, () => fallbackCopy(opts.data) ? done() : fail(opts, {}))
      else if (fallbackCopy(opts.data)) done()
      else fail(opts, {})
    },
    getClipboardData(opts) {
      if (host && host.readText) { host.readText().then((data) => ok(opts, { data }), (err) => fail(opts, err)); return }
      if (!navigator.clipboard || !navigator.clipboard.readText) { fail(opts, { errMsg: 'unsupported' }); return }
      navigator.clipboard.readText().then((data) => ok(opts, { data }), (err) => fail(opts, err))
    },
    showToast(opts) { toast(opts.title, opts.duration); ok(opts, {}) },
    showLoading(opts) { toast(opts.title || '加载中', 0, true) },
    hideLoading() { if (toastEl) closeLayer(toastEl) },
    showModal: modal,
    showActionSheet: actionSheet,
    showShareMenu() {},
    showShareImageMenu(opts) { imageViewer(opts.path); ok(opts, {}) },
    previewImage(opts) { imageViewer(opts.urls[0]); ok(opts, {}) },
    nextTick(cb) { nextTick(cb) },
    createSelectorQuery: selectorQuery,
    createOffscreenCanvas({ width, height }) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      return canvas
    },
    canvasToTempFilePath(opts) {
      opts.canvas.toBlob((blob) => blob ? ok(opts, { tempFilePath: URL.createObjectURL(blob) }) : fail(opts, {}), 'image/png')
    },
    getMenuButtonBoundingClientRect() { return WEB_CAPSULE },
    getAppBaseInfo() { return { theme: themeOf() } },
    onThemeChange(cb) {
      // 系统切换只在“跟随系统”时生效；手动切换（force）总是通知
      const fn = (force) => { if (force === true || appearance === 'system') cb({ theme: themeOf() }) }
      themeListeners.set(cb, fn)
      darkQuery.addEventListener('change', fn)
    },
    offThemeChange(cb) {
      const fn = themeListeners.get(cb)
      if (fn) darkQuery.removeEventListener('change', fn)
      themeListeners.delete(cb)
    },
    getLocation(opts) {
      if (!navigator.geolocation) { fail(opts, { errMsg: 'unsupported' }); return }
      navigator.geolocation.getCurrentPosition(
        (p) => ok(opts, { latitude: p.coords.latitude, longitude: p.coords.longitude }),
        (err) => fail(opts, { errMsg: err.message }),  // 小程序那边弹「定位失败」，网页同一句，不分原因
        { timeout: 10000, maximumAge: 600000 })
    },
    base64ToArrayBuffer(b64) {
      const bin = atob(b64)
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      return bytes.buffer
    },
    loadFontFace(opts) { ok(opts, {}) },
    vibrateShort() { if (host && host.vibrate) host.vibrate() },
  }
  function fallbackCopy(text) {
    const t = document.createElement('textarea')
    t.value = text
    t.style.position = 'fixed'
    t.style.opacity = '0'
    document.body.appendChild(t)
    t.select()
    let done = false
    try { done = document.execCommand('copy') } catch (e) {}
    t.remove()
    return done
  }

  // 页面顶部留白按“胶囊按钮”的位置算；网页上没有胶囊，给一个与手机上相近的位置
  // 小程序页头让出右上角胶囊按钮的位置（胶囊下沿 + 18px）。网页没有胶囊：电脑照旧；手机屏幕短，顶上少留一点（Xik 2026-12-12）
  const WEB_CAPSULE = window.matchMedia('(max-width: 899px)').matches
    ? { top: 8, bottom: 22, left: 0, right: 0, width: 0, height: 14 }
    : { top: 14, bottom: 40, left: 0, right: 0, width: 0, height: 26 }

  // ── Page() ─────────────────────────────────────────────────────────────────

  let pageDef = null
  window.Page = (def) => { pageDef = def }

  // setData 的路径写法：'a.b'、'a[0].b'
  function setPath(target, path, value) {
    const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.')
    let obj = target
    for (let i = 0; i < keys.length - 1; i++) {
      if (obj[keys[i]] == null) obj[keys[i]] = /^\d+$/.test(keys[i + 1]) ? [] : {}
      obj = obj[keys[i]]
    }
    obj[keys[keys.length - 1]] = value
  }

  function boot() {
    const mp = window.__mp
    mp.require('pages/index/index.js')
    const u = mp.require('pages/index/ui.wxs')
    const def = pageDef
    const raw = JSON.parse(JSON.stringify(def.data))
    const state = reactive(raw)

    const page = { _shareCodePath: new URL('assets/miniprogram-code.jpg', document.baseURI).href }
    // 网页导出图底部放网页二维码（Xik 2026-12-12）：小程序下架期间小程序码扫出来是停用页，而且它只能进首页。
    // 结果页编成 ?pbc=<卦码>，扫了就和“从剪贴板导入”一样排出同一卦、存进往昔；时令等没有卦码的，用分享链接。
    // 码永远指向公开网址，不管图是在哪里生成的
    page._ownShareCode = (model) => {
      if (!window.qrcode) return null
      const params = page.getShareLinkParams()
      // 纠错取 L：码点少一圈、每格更大，缩小后也扫得出；海报是屏幕图，不怕污损
      const qr = window.qrcode(0, 'L')
      if (params.pbc) {
        // 卦码全是大写字母和数字，单独按“字母数字模式”编（每字 5.5 位，按字节是 8 位），
        // 同样一模一样的内容，码从 49 格缩到 41 格，每格大约大 1.2 倍（2026-12-12）。参数名用 qr，统计里记成扫码
        qr.addData(PUBLIC_URL + '?qr=', 'Byte')
        qr.addData(params.pbc, 'Alphanumeric')
      } else {
        const query = String(new URLSearchParams(params))
        qr.addData(PUBLIC_URL + (query ? '?' + query : ''), 'Byte')
      }
      qr.make()
      const n = qr.getModuleCount(), cell = 8, quiet = 0
      const c = document.createElement('canvas')
      c.width = c.height = (n + quiet * 2) * cell
      const g = c.getContext('2d')
      g.fillStyle = model.dark ? '#FFFFFF' : '#000000'
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell)
      return c
    }
    Object.keys(def).forEach((k) => { if (k !== 'data') page[k] = typeof def[k] === 'function' ? def[k].bind(page) : def[k] })
    page.data = raw
    page.setData = function (patch, cb) {
      Object.keys(patch || {}).forEach((k) => {
        if (/[.[]/.test(k)) setPath(state, k, patch[k])
        else state[k] = patch[k]
      })
      // 小程序的回调在新数据渲染完以后才执行；这里等 Vue 更新完 DOM，再强制浏览器把样式算一遍，
      // 否则“先关掉过渡瞬移、回调里再开过渡滑走”这类两步会被浏览器合成一次变化（节气条圆点会倒着滑）
      if (cb) nextTick(() => { void document.body.offsetWidth; cb() })
    }
    page.createSelectorQuery = selectorQuery
    // 页面方法里的 setData 都走 page.setData（onLoad 里会再包一层，见 page-factory.js）
    Object.keys(def).forEach((k) => { if (typeof def[k] === 'function') page[k] = def[k].bind(page) })

    const app = createApp({
      // 小程序里模板可以用页面初始数据里没写的字段，之后 setData 再补上；Vue 第一次在 setup 里找不到某个名字，
      // 就记成“不是页面数据”，以后补上了也不会更新。这里让模板认为页面数据里什么名字都有（还没值就是 undefined），
      // u、$mp 这些全局的名字除外
      setup() {
        return new Proxy(state, {
          getOwnPropertyDescriptor(target, key) {
            const own = Reflect.getOwnPropertyDescriptor(target, key)
            if (own || typeof key !== 'string' || key === 'u' || key[0] === '$' || key[0] === '_') return own
            return { value: undefined, writable: true, enumerable: false, configurable: true }
          },
        })
      },
      // 侧边栏放进 .app 里面，才能用到主题色等变量
      template: `<div class="mp-root">${window.__mpView.replace(/<\/div>$/, SIDEBAR + '</div>')}</div>`,
    })
    app.config.globalProperties.u = u
    app.config.globalProperties.$mp = {
      st(style) { return typeof style === 'string' ? style.replace(/(-?\d*\.?\d+)rpx/g, 'calc($1 * var(--rpx))') : style },
      ev(name, $event, dataset, id) {
        const fn = page[name]
        if (typeof fn !== 'function') { console.warn('missing handler', name); return }
        let value
        if ($event && typeof $event === 'object' && 'target' in $event && $event instanceof Event) {
          value = $event.target && 'value' in $event.target ? $event.target.value : undefined
        } else value = $event
        const target = { dataset, id }
        const detail = { value }
        if ($event instanceof Event && $event.type === 'scroll') {
          detail.scrollTop = $event.target.scrollTop
          detail.scrollHeight = $event.target.scrollHeight
          detail.clientHeight = $event.target.clientHeight
        }
        fn({ type: name, currentTarget: target, target, detail })
      },
    }
    app.directive('mp-focus', {
      mounted(el, b) { if (b.value) setTimeout(() => el.focus(), 0) },
      updated(el, b) { if (b.value && !b.oldValue) el.focus() },
    })
    app.component('mp-picker', PICKER)
    app.component('mp-switch', SWITCH)
    // 长按：按住 500 毫秒，或者在电脑上点右键
    app.directive('longpress', LONGPRESS)
    app.mount('#app')
    window.__page = page
    // 状态栏颜色跟着 App 里选的深浅色走（Xik 2026-12-12）：只按系统深浅的两条 theme-color 在“App 里选深色、系统是浅色”时会对不上
    const syncThemeColor = () => {
      const el = document.querySelector('.app')
      if (!el) return
      const paper = getComputedStyle(el).getPropertyValue('--paper').trim() || '#F5F4F1'
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.removeAttribute('media'); m.setAttribute('content', paper) })
    }
    const appEl = document.querySelector('.app')
    if (appEl) new MutationObserver(syncThemeColor).observe(appEl, { attributes: true, attributeFilter: ['class'] })
    syncThemeColor()
    // 三个数字格的键盘（Xik 2026-12-12）：
    // 空格子里按删除 → 回到前一格并删掉它最后一位；空格、逗号、句点 → 换到下一格（和键盘上的“下一项”一样）；
    // 上下方向键不让它把数字加一减一（type=number 的默认行为）；满三位不再收数字
    document.addEventListener('keydown', (e) => {
      const t = e.target
      if (!t || !t.classList || !t.classList.contains('tile-input')) return
      const tiles = [...t.closest('.tiles').querySelectorAll('.tile-input')]
      const index = tiles.indexOf(t)
      const xlr = page.data.calcMethod === 'xiaoliuren'
      if (e.key === 'Backspace' && !t.value && index > 0) {
        e.preventDefault()
        page[xlr ? 'onXlrDigitBack' : 'onCalcDigitBack'](index)
      } else if ([' ', ',', '.', '，', '。', '、'].includes(e.key)) {
        e.preventDefault()
        if (index < 2) page[xlr ? 'focusXlrDigit' : 'focusCalcDigit'](index + 1)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault()
      // type=number 不认 maxlength：满三位后不再收数字，免得藏着的第四位让下一次删除看着没反应
      else if (/^[0-9]$/.test(e.key) && t.value.length >= 3) e.preventDefault()
    })

    // 网页上没有微信的转发，结果页的“⋯”菜单多一项“复制链接”：链接带上与小程序转发相同的参数，打开就进入这一卦
    // 导出图片里的备注、问事：小程序只内嵌了界面用到的字，画布上这些用户自己写的字交给系统字体；
    // 网页有完整字体（见 web.css），画之前先把这些字要用的字体载好，画布里也写成宋体
    const exportResultImage = page.exportResultImage
    page.exportResultImage = async (...args) => {
      const model = typeof page._resultModel === 'function' ? page._resultModel() : null
      // 类象原文也不在小程序内嵌的字里，一并先载好
      const wx = model && model.wuxiang ? model.wuxiang.groups.map((g) => g.rows.map((r) => r.text + r.modern).join('')).join('') : ''
      const text = (model && model.note || '') + wx
      if (text && document.fonts) {
        try { await document.fonts.load('16px "PBlossomSerif"', text) } catch (e) {}
      }
      return exportResultImage.apply(page, args)
    }
    // 网页上还能把这一卦存成 .txt（内容与“复制文字”相同，可以再从文件导入）
    // 菜单项与小程序一致（复制 PBC、复制文字、导出图片），再加网页专有的下载记录、复制链接；
    // 还没存进往昔的结果没有 PBC，就不显示这一项（同小程序）
    page.openResultMenu = () => {
      // 「复制给 AI」交给结果页右上角的 Ask AI 按钮，菜单里不再重复（Xik 2026-12-12）
      // 复制 PBC 放在复制文字上面（Xik 2026-12-12）
      const actions = page.getCurrentCastRecord() ? [['复制 PBC', () => page.copyCastCode()]] : []
      actions.push(['复制文字', () => page.copyResult()])
      actions.push([host ? '保存记录' : '下载记录', () => downloadCurrentResult()])
      actions.push(['导出图片', () => page.exportResultImage()])
      // 分享链接：手机上交给系统分享面板（微信、信息、备忘录……），对方打开就是这一卦；
      // 电脑上没有分享面板，复制链接（Xik 2026-12-11：原来叫「复制链接」）
      actions.push(['分享链接', () => {
        const url = shareLink()
        const copy = () => wx.setClipboardData({ data: url, success: () => toast('链接已复制') })
        if (!host && navigator.share && matchMedia('(pointer: coarse)').matches) {
          navigator.share({ title: 'PBlossom', url }).catch((err) => { if (!err || err.name !== 'AbortError') copy() })
        } else copy()
      }])
      actionSheet({
        itemList: actions.map((a) => a[0]),
        success: ({ tapIndex }) => { const a = actions[tapIndex]; if (a) a[1]() },
      })
    }

    // 小程序打不开外部网页，只能复制链接；网页版点“关于”卡片直接在新标签页打开 GitHub 仓库
    page.openGithubRepo = () => window.open('https://github.com/WJSGZZ/PBlossom', '_blank', 'noopener')
    // 小程序复制微信号时由微信自己弹“内容已复制”；网页没有这个系统提示，自己弹一个
    page.copyContact = (e) => {
      const value = e.currentTarget.dataset.value
      if (value) wx.setClipboardData({ data: value, success: () => toast('微信号已复制') })
    }

    // 提示：网页用自己的提示条（样子与小程序画的气泡相同）；复制成功网页没有微信那个系统提示，也在这里弹
    page.showCustomToast = (text, duration) => toast(text, duration)
    page.showCopiedToast = (text) => toast(text || '已复制')

    // 应期图：鼠标移过就显示、移出就收起。手指（或笔）与小程序一致：先看方向——横着滑逐格看数据
    // （.yq-plot 设了 touch-action: pan-y，横滑时浏览器不会上下滚页面）；竖着滑交给浏览器滚动、不选中；
    // 几乎没动就松开算点一下，点已选中的那格收起；按到图外任何地方也收起
    let yqPointer = null
    const yqFrac = (plot, e) => { const r = plot.getBoundingClientRect(); return (e.clientX - r.left) / r.width }
    document.addEventListener('pointermove', (e) => {
      const plot = e.target.closest && e.target.closest('.yq-plot')
      if (e.pointerType === 'mouse') {
        if (plot) page._yqPickAt(yqFrac(plot, e))
        else if (page.data.yqPick && !yqPointer) page._yqClear()
        return
      }
      const p = yqPointer
      if (!p || e.pointerId !== p.id) return
      if (!p.dir) {
        const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y)
        if (dx < 6 && dy < 6) return
        p.dir = dx > dy ? 'h' : 'v'
      }
      if (p.dir === 'h') page._yqPickAt(yqFrac(p.plot, e))
    })
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return
      const plot = e.target.closest && e.target.closest('.yq-plot')
      if (!plot) { if (page.data.yqPick) page._yqClear(); return }
      yqPointer = { id: e.pointerId, plot, x: e.clientX, y: e.clientY, dir: '' }
    })
    document.addEventListener('pointerup', (e) => {
      const p = yqPointer
      if (!p || e.pointerId !== p.id) return
      yqPointer = null
      if (p.dir) return
      const f = yqFrac(p.plot, e)
      if (page.data.yqPick && page.data.yqPick.i === page._yqIndexAt(f)) page._yqClear()
      else page._yqPickAt(f)
    })
    document.addEventListener('pointercancel', (e) => { if (yqPointer && e.pointerId === yqPointer.id) yqPointer = null })

    // 外观里的“深色模式”：网页先把自己样式里的深色条件改好（小程序判断深浅时要问它），
    // 小程序再存好选择、换上 .app.dark
    const selectAppearance = page.selectAppearance
    page.selectAppearance = (e) => {
      setAppearance(e.currentTarget.dataset.id)
      selectAppearance.call(page, e)
    }

    // ── 从文件导入卦例（网页专有）：文件内容与“复制文字”导出的文本相同（旧网页版导出的 .txt 也是这种格式），
    //    解析直接复用小程序的“从剪贴板导入”。可以在往昔的“⋯”菜单里选文件，也可以把文件拖进网页 ──
    async function importFiles(files) {
      const list = [...files].filter((f) => /\.(txt|text|md)$/i.test(f.name) || f.type.startsWith('text/'))
      if (!list.length) { toast('请选 .txt 文件'); return }
      // 几个文件合成一次计数：只数新增、更新的，往昔里已有的不算（与小程序同一套计数，Xik 2026-12-12）
      const realBegin = page._importBegin, realToast = page._importToast, realShow = page.showCustomToast
      const realClip = wx.getClipboardData
      realBegin.call(page)
      page._importBegin = () => {}
      page._importToast = () => {}
      page.showCustomToast = () => {}  // 逐个文件的提示不弹，最后合成一句
      try {
        for (const f of list) {
          const text = await f.text()
          wx.getClipboardData = (o) => o.success({ data: text })
          page.importFromClipboard()
        }
      } finally {
        wx.getClipboardData = realClip
        page._importBegin = realBegin
        page._importToast = realToast
        page.showCustomToast = realShow
      }
      const st = page._importStats || {}
      if (st.added || st.updated) page.switchTab({ currentTarget: { dataset: { tab: 'history' } } })
      page._importToast()
    }
    function pickFiles() {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.txt,.text,.md,text/plain'
      input.multiple = true
      input.onchange = () => importFiles(input.files)
      input.click()
    }
    // 在小程序菜单（从剪贴板导入、复制全部 PBC）的基础上加网页专有的文件导入、导出；
    // “复制全部 PBC”与小程序同一份逻辑，两边的记录可以互相整段搬过去
    page.openHistoryMenu = () => actionSheet({
      itemList: ['从文件导入', '从剪贴板导入', '复制全部 PBC', '导出全部记录'],
      success: ({ tapIndex }) => {
        if (tapIndex === 0) pickFiles()
        if (tapIndex === 1) page.importFromClipboard()
        if (tapIndex === 2) page.copyAllCastCodes()
        if (tapIndex === 3) exportAllRecords()
      },
    })

    // ── 导出（网页专有）：结果页的「下载记录」存这一卦的 .txt，内容与“复制文字”相同，下载后还能从文件导入 ──
    function recordFileName(r) {
      const liuren = r.type === 'liuren'
      const input = r.liurenInput || {}
      const when = liuren ? `${input.dateStr || ''} ${input.timeStr || ''}` : String(r.timestamp || '')
      const name = liuren ? r.title : (r.cards && r.cards[0] && r.cards[0].name) || ''
      const base = `${liuren ? '六壬' : '梅花'} ${name} ${when}`.replace(/:/g, '.').replace(/[\\/*?"<>|]/g, '-').replace(/\s+/g, ' ').trim()
      return `${base}.txt`
    }
    function saveFile(blob, name) {
      if (host && host.saveFile) { host.saveFile(blob, name); return }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
    function downloadCurrentResult() {
      // 文字取“复制文字”那一份：借用一下剪贴板接口把它接住
      let text = ''
      const realCopy = wx.setClipboardData
      wx.setClipboardData = (o) => { text = o.data }
      try { page.copyResult() } finally { wx.setClipboardData = realCopy }
      if (!text) return
      const d = page.data
      const id = d.liurenMode ? d.liurenResult && d.liurenResult._historyId : d.currentResult && d.currentResult.id
      const record = id != null ? page.findHistoryRecord(id) : null
      saveFile(new Blob([text], { type: 'text/plain;charset=utf-8' }), record ? recordFileName(record) : `PBlossom ${today()}.txt`)
    }
    // 导出全部记录：和小程序同一份（page.exportCastFile），一个 .txt、每行一条 PBC，可以再从文件导入（Xik 2026-12-11）。
    // 原来是每条记录的文字各存一个 .txt 再打成 zip
    function exportAllRecords() { page.exportCastFile() }
    // 拖文件进网页
    let dragDepth = 0
    let dropHint = null
    const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files')
    window.addEventListener('dragenter', (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      if (dragDepth++ === 0) dropHint = layer('web-drop', '<div class="web-drop-box lg">松开即可导入卦例<small>支持复制文字导出的 .txt 文件</small></div>')
    })
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault() })
    window.addEventListener('dragleave', (e) => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; closeLayer(dropHint) } })
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth = 0
      closeLayer(dropHint)
      importFiles(e.dataTransfer.files)
    })

    const query = Object.fromEntries(new URLSearchParams(location.search))
    // 分享链接只用一次：进入后把地址栏的参数去掉，刷新时不会再导入一次
    // 扫导出图的码进来是 ?qr=卦码，和 ?pbc= 一样导入
    if (query.qr && !query.pbc) query.pbc = query.qr
    if (query.s || query.pbc) history.replaceState(null, '', location.pathname)
    page.onLoad(query)
    if (page.onShow) page.onShow()
    if (page.onReady) page.onReady()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && page.onShow) page.onShow()
      if (document.visibilityState === 'hidden' && page.onHide) page.onHide()
    })
    // Safari 可能忽略 viewport 的缩放限制；只拦缩放，不吞掉单指滚动和正常连点。
    for (const type of ['gesturestart', 'gesturechange']) {
      document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
    }
    const preventPinch = (e) => { if (e.touches.length > 1) e.preventDefault() }
    document.addEventListener('touchstart', preventPinch, { passive: false })
    document.addEventListener('touchmove', preventPinch, { passive: false })
    document.addEventListener('dblclick', (e) => {
      if (matchMedia('(pointer: coarse)').matches) e.preventDefault()
    })
    // 往昔只存在本机浏览器里：申请持久存储，浏览器清理空间或长时间没打开时不自动删掉（Safari、Chrome 都支持；不弹窗，拿不到也照常用）
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
    // 手机横屏：看手机报告的屏幕方向（不看可见区域的宽高，竖屏弹出键盘时可见区域也会变得比高还宽），
    // 只管手机（短边小于 600），平板、电脑照常横着用
    const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
    const syncOrientation = () => {
      const type = screen.orientation && screen.orientation.type
      const landscape = type ? type.startsWith('landscape') : Math.abs(window.orientation || 0) === 90
      document.documentElement.classList.toggle('landscape-phone', landscape && isPhone())
    }
    syncOrientation()
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', syncOrientation)
    window.addEventListener('orientationchange', syncOrientation)
    window.addEventListener('resize', syncOrientation)
    // 手机上弹出输入法时，有的浏览器（iOS Chrome）把可见高度缩短，按高度算的整页缩放跟着变小、底栏顶到键盘上面（Xik 2026-12-11）。
    // 输入框获得焦点时把高度冻结在键盘弹出前的值，并藏起底栏；离开输入框再恢复
    const root = document.documentElement
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;top:0;left:-9px;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none'
    document.body.appendChild(probe)
    const typing = () => {
      const a = document.activeElement
      return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)
    }
    document.addEventListener('focusin', () => {
      if (!typing() || !matchMedia('(pointer: coarse)').matches || root.classList.contains('kb-open')) return
      root.style.setProperty('--vis-h', `${probe.offsetHeight}px`)
      root.classList.add('kb-open')
    })
    // 输入法弹出后，把正在打字的输入框滚到输入法上方（Xik 2026-12-12：别的软件都这样）。
    // 页面高度冻结着，浏览器自己不会让开；看可见区域（visualViewport）比输入框底边矮多少，就把所在的滚动区往上推多少。
    // 输入框在页面最底下时滚动区没得可推，打字期间在滚动区末尾垫一段输入法那么高的空白（--kb-h，web.css）
    const vv = window.visualViewport
    let revealFrame = 0
    const reveal = () => {
      revealFrame = 0
      const a = document.activeElement
      if (!vv || !typing() || !root.classList.contains('kb-open')) return
      root.style.setProperty('--kb-h', `${Math.max(0, Math.round(window.innerHeight - vv.height))}px`)
      const scroller = a.closest('.content-scroll, .history-scroll')
      if (!scroller) return
      const r = a.getBoundingClientRect()
      const top = vv.offsetTop + 56 // 顶上留出页头
      const bottom = vv.offsetTop + vv.height - 20
      const delta = r.bottom > bottom ? r.bottom - bottom : r.top < top ? r.top - top : 0
      if (!delta) return
      // 整页按比例缩小时，屏幕上的一像素不等于滚动区的一像素
      const scale = scroller.getBoundingClientRect().height / (scroller.offsetHeight || 1) || 1
      scroller.scrollTop += delta / scale
    }
    // 用定时器合并，不用 requestAnimationFrame：页面不在前台重绘时它会被推迟，第一下就慢了
    const scheduleReveal = () => { if (!revealFrame) revealFrame = setTimeout(reveal, 16) }
    if (vv) {
      vv.addEventListener('resize', scheduleReveal)
      vv.addEventListener('scroll', scheduleReveal)
    }
    // 输入法有时先弹出、有时后弹出（换输入框时不再变高），焦点落定后再补看两次
    document.addEventListener('focusin', () => {
      if (!root.classList.contains('kb-open')) return
      scheduleReveal()
      setTimeout(scheduleReveal, 300)
      setTimeout(scheduleReveal, 600)
    })
    // 在两个输入框之间切换时不松开，等焦点落定再看
    document.addEventListener('focusout', () => setTimeout(() => {
      if (typing()) return
      root.classList.remove('kb-open')
      root.style.removeProperty('--vis-h')
      root.style.removeProperty('--kb-h')
    }, 100))
  }

  // 电脑上的侧边栏：只有 logo 和图标，帮助放在最下面；手机上用小程序那条底部页签栏
  const SIDEBAR = `
    <nav class="web-sidebar" aria-label="页面">
      <img class="web-sidebar-logo" src="assets/logo.svg" alt="PBlossom">
      <button v-for="(tab, i) in navTabs.slice(0, 3)" :key="tab.key" :class="['web-side-btn', u.tabIndex(activeTab) === i ? 'on' : '']"
        :aria-label="tab.label" @click="$mp.ev('switchTab', null, { tab: tab.key }, '')">
        <span :class="'icon web-side-icon icon-tab-' + tab.key"></span>
      </button>
      <button :class="['web-side-btn web-side-bottom', activeTab === 'help' ? 'on' : '']" aria-label="常见问题"
        @click="$mp.ev('switchTab', null, { tab: 'help' }, '')">
        <span class="icon web-side-icon icon-tab-help"></span>
        <span v-if="showFaqDot" class="web-side-badge"></span>
      </button>
    </nav>`

  // <picker>：把透明的原生控件盖在内容上，点内容就弹出系统的日期、时间或列表选择
  const PICKER = {
    props: ['mode', 'range', 'value', 'start', 'end', 'fields'],
    emits: ['change'],
    computed: {
      kind() { return this.mode === 'date' ? (this.fields === 'month' ? 'month' : 'date') : this.mode === 'time' ? 'time' : 'selector' },
    },
    methods: {
      open(e) {
        const input = this.$refs.input
        if (input && input.showPicker) { try { input.showPicker(); e.preventDefault() } catch (err) {} }
      },
      change(e) {
        const v = e.target.value
        if (!v) return
        this.$emit('change', this.kind === 'selector' ? Number(v) : v)
      },
    },
    template: `
      <div class="mp-picker" @click="kind !== 'selector' && open($event)">
        <slot></slot>
        <select v-if="kind === 'selector'" class="mp-picker-native" :value="value" @change="change">
          <option v-for="(t, i) in range" :key="i" :value="i">{{ t }}</option>
        </select>
        <input v-else ref="input" class="mp-picker-native" :type="kind" :value="value" :min="start" :max="end" @change="change" tabindex="-1">
      </div>`,
  }

  // 轻量 checkbox 开关：业务状态通过 checked 回传，保留键盘操作与异步回退。
  const SWITCH = {
    props: ['checked', 'color'],
    emits: ['change'],
    data() { return { label: '开关' } },
    watch: { checked(v) { this.$refs.input.checked = !!v } },
    mounted() {
      this.label = this.$el.closest('.row')?.querySelector('.row-title')?.textContent.trim() || '开关'
    },
    template: `<label class="mp-switch" :class="{ 'mp-switch-monochrome': !color || ['#121211', '#F2F1EE'].includes(color.toUpperCase()) }" :style="{ '--switch-accent': color || 'var(--accent)' }"><input ref="input" type="checkbox" role="switch" :aria-label="label" :checked="!!checked" @change="$emit('change', $event.target.checked)" @keydown.enter.prevent="$refs.input.click()"><span class="mp-switch-track" aria-hidden="true"><span class="mp-switch-thumb"></span></span></label>`,
  }

  const LONGPRESS = {
    mounted(el, b) {
      let timer = null
      let fired = false
      // 鼠标用右键（contextmenu），手指和触控笔才按住计时
      const start = (e) => {
        fired = false
        if (e.pointerType === 'mouse') return
        timer = setTimeout(() => { fired = true; el.dispatchEvent(new CustomEvent('longpress')) }, 500)
      }
      const cancel = () => clearTimeout(timer)
      el.addEventListener('pointerdown', start)
      el.addEventListener('pointerup', cancel)
      el.addEventListener('pointerleave', cancel)
      el.addEventListener('pointercancel', cancel)
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); if (!fired) el.dispatchEvent(new CustomEvent('longpress')) })
      // 长按触发后，松手时的那次点按不再打开记录
      el.addEventListener('click', (e) => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false } }, true)
    },
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
