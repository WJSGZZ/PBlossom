<!-- 顶部徽章 / 版本号 -->
<p align="center">
  <img src="./assets/logo.svg" width="200" alt="PBlossom Logo"/>
</p>

<h1 align="center">PBlossom</h1>
<p align="center"><em>Ancient Wisdom, Modern Elegance</em></p>

<p align="center">
  <a href="https://github.com/WJSGZZ/PBlossom/releases"><img src="https://img.shields.io/badge/Version-3.5-8A2BE2?style=flat-square" alt="Version 3.5"/></a>
  <img src="https://img.shields.io/badge/Platform-Web%20%7C%20Mini%20Program-7C9CAE?style=flat-square" alt="Platform Web and Mini Program"/>
  <a href="https://wjsgzz.github.io/PBlossom/"><img src="https://img.shields.io/badge/Web-打开网页版-DA7756?style=flat-square&logo=googlechrome&logoColor=white" alt="Web"/></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-228B22?style=flat-square&logo=github&logoColor=white" alt="License"/></a>
</p>

---

<p>
PBlossom 是一款将传统易理逻辑与现代数字化技术相结合的探索工具：梅花易数起卦、小六壬、大六壬排盘、干支时令查询。
网页版还会按公开的规则给出结论和应期；排出的结果可以一键复制，或存成一行卦码（PBC）分享，交给 AI 解读，让普通用户也能零门槛接触千年智慧。
</p>

<p align="center">
  <a href="#开始使用">开始使用</a> &nbsp;|&nbsp;
  <a href="#功能简介">功能简介</a> &nbsp;|&nbsp;
  <a href="#ai-与-agent-调用">AI 与 Agent 调用</a> &nbsp;|&nbsp;
  <a href="#界面展示">界面展示</a> &nbsp;|&nbsp;
  <a href="#本地运行与开发">本地运行与开发</a> &nbsp;|&nbsp;
  <a href="#名称与-logo-设计">名称与 Logo 设计</a> &nbsp;|&nbsp;
  <a href="#温馨提示">温馨提示</a> &nbsp;|&nbsp;
  <a href="#许可">许可</a>
</p>

## 开始使用
- **网页**：https://wjsgzz.github.io/PBlossom/ （电脑、手机浏览器都能用）
- **小程序**：微信搜索 **PBlossom**
- **AI / Agent**：[通过参数链接计算](#ai-与-agent-调用)，获取 JSON 排盘结果。

网页版与小程序是同一套代码：排盘算法、界面和导出图片都与小程序一致；结论、应期和梅花物象只在网页版显示。记录只保存在你自己的浏览器里，不会上传。

## 功能简介
- **今朝** (Present)：三种方法任选，默认按当前时间，也可在高级设置中指定日期和时间，复现历史卦例。
  - **梅花**：三个数起卦，推演本卦、变卦、互卦，以及它们与年月日时干支的生克关系。
  - **小六壬**：按时间或三个数落宫。
  - **六壬**（Beta）：大六壬排盘，支持真太阳时校正，给出天地盘、四课、三传与课体。
- **结论与应期**（网页版）：梅花和六壬各给一个 0–5 分的结论，画出现状、过程、结果三段走势，并列出较可能见分晓的几个时段；六壬另看快慢、已过未过、新旧，梅花另有八卦物象。算法写在常见问题里，仅供参考。
- **标签与反馈**：每一卦可以选一个标签（感情、事业、钱财、健康、学业、出行、寻物）、写一句备注，事后再记下“符合 / 部分 / 不符”。
- **往昔** (History)：梅花、小六壬、六壬的记录统一保存；可按方法、年份、反馈、标签筛选，也能搜索备注、卦名和标签。手机上长按、电脑上右键点按可删除。
- **卦码 PBC**：一卦对应一行以 `PB1` 开头的字母和数字，含问事、标签和反馈。复制给别人，对方在往昔里“从剪贴板导入”就能看到同一卦；全部记录也能一次复制或导出成 .txt，电脑上可以直接把 .txt 拖进网页导入。
- **时令** (Seasons)：任选日期时间，查看四柱干支、藏干、节气与月历，支持真太阳时。
- **常见问题** (FAQ)：使用说明、AI 解读提示词、算法说明，以及主题色、五行标记、深色模式（跟随系统 / 浅色 / 深色）等外观设置。
- **导出与分享**：结果和时令都能导出为图片；网页版还可以复制一条链接，对方打开就能看到同一卦。

## AI 与 Agent 调用

打开参数链接即可取得 JSON 排盘结果，每次独立计算，不保存记录。

> **工具要求**：需要能执行 JavaScript 的浏览器工具；普通 HTTP fetch 无法取得动态计算结果。

| 计算示例 | 返回内容 |
| --- | --- |
| [梅花：1、2、3](https://wjsgzz.github.io/PBlossom/compute.html?type=meihua&numbers=1,2,3) | 四柱、卦象与动爻 |
| [六壬：当下](https://wjsgzz.github.io/PBlossom/compute.html?type=liuren) | 四课、三传与课体 |
| [万年历：当下](https://wjsgzz.github.io/PBlossom/compute.html?type=calendar) | 农历、四柱与节气 |

**时间**：默认取浏览器当下时刻。需要指定起卦时间时，在链接后追加带时区的参数，例如：

```text
&datetime=2026-10-25T14:30:00%2B08:00
```

**读取**：等待页面完成计算，读取 `#result` 文本或 `window.pblossomResult`，以 `ok` 判断成功与否。

[完整说明 → 参数规则、时区处理与连续调用](compute.md)

## 界面展示
示例统一使用 2026-10-25 14:30：梅花取 **8、1、1**（地天泰，初爻动），六壬取同一时刻（重审课）；往昔里是几条演示记录。

### 电脑
侧边导航，双栏排版。

<div align="center">
  <img width="1280" src="pictures/web/calc.jpg" alt="今朝：输入 8、1、1，高级设置收起"/>
  <p><strong>今朝</strong></p>
<table>
  <tr>
    <td align="center" valign="top"><img src="pictures/web/meihua.jpg" width="420" alt="梅花结果：地天泰，含结论、应期与物象"/></td>
    <td align="center" valign="top"><img src="pictures/web/liuren.jpg" width="420" alt="六壬结果：重审课，含结论与应期"/></td>
  </tr>
  <tr>
    <td align="center"><strong>梅花结果</strong></td>
    <td align="center"><strong>六壬结果</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="pictures/web/history.jpg" width="420" alt="往昔"/></td>
    <td align="center"><img src="pictures/web/calendar.jpg" width="420" alt="时令"/></td>
  </tr>
  <tr>
    <td align="center"><strong>往昔</strong></td>
    <td align="center"><strong>时令</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="pictures/web/faq.jpg" width="420" alt="常见问题"/></td>
    <td align="center"><img src="pictures/web/dark.jpg" width="420" alt="深色模式下的时令"/></td>
  </tr>
  <tr>
    <td align="center"><strong>常见问题</strong></td>
    <td align="center"><strong>深色模式</strong></td>
  </tr>
</table>
</div>

### 手机
底部导航，排版与小程序一致。

<div align="center">
<table>
  <tr>
    <td align="center" valign="top"><img src="pictures/phone/calc.jpg" width="190" alt="手机今朝"/></td>
    <td align="center" valign="top"><img src="pictures/phone/meihua.jpg" width="190" alt="手机梅花结论与应期"/></td>
    <td align="center" valign="top"><img src="pictures/phone/liuren.jpg" width="190" alt="手机六壬结论"/></td>
    <td align="center" valign="top"><img src="pictures/phone/history.jpg" width="190" alt="手机往昔：筛选与搜索"/></td>
  </tr>
  <tr>
    <td align="center"><strong>今朝</strong></td>
    <td align="center"><strong>梅花结论</strong></td>
    <td align="center"><strong>六壬结论</strong></td>
    <td align="center"><strong>往昔搜索</strong></td>
  </tr>
</table>
</div>

### 导出图片
结果和时令都能一键导出成图片，直接发给朋友或交给 AI 解读；备注、标签也会一起排进图里，底部附小程序码。

<div align="center">
<table>
  <tr>
    <td align="center" valign="top"><img src="pictures/export/meihua.jpg" width="260" alt="梅花导出图"/></td>
    <td align="center" valign="top"><img src="pictures/export/liuren.jpg" width="260" alt="六壬导出图"/></td>
    <td align="center" valign="top"><img src="pictures/export/calendar.jpg" width="260" alt="时令导出图"/></td>
  </tr>
  <tr>
    <td align="center"><strong>梅花</strong></td>
    <td align="center"><strong>六壬</strong></td>
    <td align="center"><strong>时令</strong></td>
  </tr>
</table>
</div>

## 本地运行与开发
网页版是纯静态网页，不需要服务器端程序。在仓库目录里起一个静态服务器即可：

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

目录说明：
- `mp/`：由小程序生成的页面逻辑、界面模板和样式，不要手改；小程序更新后运行 `node scripts/sync-miniprogram.mjs <小程序目录>` 重新生成。网页与小程序不同的几处用词和开关写在 `scripts/web-wording.mjs`，网页版本号也在这里。
- 访问统计用 [GoatCounter](https://www.goatcounter.com)（`app/stats.js`）：只报打开的是首页还是哪类分享链接、来源网站和屏幕宽度，不用 Cookie，不报问事等任何记录内容；站点代码为空时完全不加载。
- 网页引用的文件都带按内容算的版本号（`?v=…`），同步时自动更新；只改了 `app/` 里的文件时，提交前运行一次 `node scripts/stamp-assets.mjs`，否则浏览器可能继续用旧缓存。
- `app/`：网页专有的部分，包括微信接口的浏览器实现、电脑版侧边栏与两栏排版、液态玻璃效果。
- `assets/`、`vendor/`：字体、Logo 和 Vue 3（各自的许可见文末）。

## 名称与 Logo 设计

PBlossom 是 Plum Blossom（梅花）的简写，来源于“梅花易数”。

Logo 实际上是一个珊瑚橙
<a title="珊瑚橙 #DA7756"><img src="pictures/color-coral.svg" width="18" alt="#DA7756"/></a>
<code>#DA7756</code>
的“P”与灰褐色
<a title="灰褐色 #B1ADA1"><img src="pictures/color-taupe.svg" width="18" alt="#B1ADA1"/></a>
<code>#B1ADA1</code>
的“B”上下重叠在一起，代表着 Plum Blossom（梅花）。
<div align="center">
  <img src="./assets/logo.svg" width="500" alt="Logo"/>
</div>

## 温馨提示
目前市面上最强的 AI 在玄学 / 神秘学领域犯错的几率在 50% 左右。**请勿过分相信 AI 给出的结果！**

## 许可
代码以 [MIT 许可](LICENSE) 开放，可以自由使用、修改和分发，保留版权声明即可。

**PBlossom 这个名字和 Logo 不在许可范围内**：`assets/logo.svg` 及其衍生的图形、配色组合，未经同意不得用于其他项目、产品或宣传，也不得用来让人以为某个版本出自本项目。基于本项目修改发布的版本，请换用自己的名字和标志。

内嵌字体取自思源宋体（Noto Serif SC），按 [SIL Open Font License 1.1](assets/fonts/OFL.txt) 分发；Vue 3 为 MIT 许可；导出图上的二维码由 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（Kazuhiko Arase，MIT 许可，版权声明保留在文件开头）生成；网页开关使用原生 checkbox 与 CSS 动效。仓库中保留的 [Puppertino](https://github.com/codedgar/Puppertino) 参考代码按 [MIT 许可](vendor/puppertino/LICENSE) 分发，见 [组件说明](vendor/puppertino/README.md)。
