// 访问统计：GoatCounter（https://www.goatcounter.com，开源、不用 Cookie、不收集个人信息）。
// 网页是静态的，统计由访客浏览器向 GoatCounter 报一次“有人打开了”，后台在 GoatCounter 网站看。
//
// 只报这几样：打开的是首页还是哪一类分享链接、从哪个网站点进来、屏幕宽度。
// 分享链接的地址里带着用户写的问事，绝不能报上去：路径由这里自己给（/share/梅花 这类），
// count.js 还会附带地址栏的查询串，所以等 runtime.js 把分享参数清掉之后才报；万一没清掉就不报。
//
// 不想把自己的访问算进去：在自己常用的浏览器里打开一次 https://wjsgzz.github.io/PBlossom/#toggle-goatcounter，
// 弹出提示后这台浏览器就不再计数；再打开一次恢复。本机 localhost、127.0.0.1 的访问 count.js 本来就不计。
;(function () {
  const CODE = 'wjsgzz' // GoatCounter 站点代码（注册时起的名字）；空着就完全不加载统计
  if (!CODE) return

  const query = new URLSearchParams(location.search)
  const KINDS = { meihua: '梅花', liuren: '六壬', xlr: '小六壬', calendar: '时令' }
  // 带卦码进来的（?pbc=卦码，卦码里有用户的备注）：扫导出图的码记成 /scan，点分享链接记成 /link，卦码本身不报
  const path = query.get('pbc') ? (query.get('src') === 'qr' ? '/scan' : '/link') : query.get('s') ? `/share/${KINDS[query.get('p')] || '其他'}` : '/'

  window.goatcounter = { no_onload: true }
  const count = () => {
    if (/[?&](q|pbc)=/.test(location.search)) return
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: 'PBlossom' })
  }
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://gc.zgo.at/count.js'
  script.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`
  // 页面全部脚本跑完（分享参数已清）再报；count.js 加载失败或被拦就什么都不做，不影响使用
  script.onload = () => (document.readyState === 'complete' ? count() : window.addEventListener('load', count, { once: true }))
  document.head.appendChild(script)
})()
