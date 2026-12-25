# 数独游戏

无依赖的离线网页游戏。无需安装 Node.js、Python 或启动服务器，也不会访问外部网络。

## 运行

下载整个仓库的 ZIP 并解压（GitHub 的 Code → Download ZIP），保留以下两个目录的相对位置，然后用本地浏览器双击打开本目录的 `index.html`。
不要只下载 HTML，也不要在 ZIP 预览中直接打开。

```text
game/
├─ script files/
│  └─ Sudoku Game/
│     ├─ index.html
│     ├─ styles.css
│     ├─ engine.js
│     ├─ app.js
│     └─ README.md
└─ configuration files/
   └─ Sudoku Game Configuration/
      ├─ config.js
      └─ README.md
```

## 尺寸设置

编辑 `configuration files/Sudoku Game Configuration/config.js`，保存后刷新页面。
配置文件说明包含 4×4、6×6、9×9、12×12、16×16 的完整组合。
`size` 控制行列格数，`boxRows` / `boxCols` 控制每个宫的形状，`cellSize` 控制显示大小。

同一配置文件中的 `animationDurations` 集中设置棋盘入场、画面抖动、绿色 ✔ 入场及按钮背景过渡的时长，单位为毫秒。
默认依次为 500、150、200、120；任意一项设为 0 可关闭该动画。保存后刷新页面即可生效。

## 操作

- 点击格子后用右侧数字按钮或键盘输入；固定数字不能修改。
- 方向键移动，Home / End 移到当前行首尾，Delete / Backspace / 0 清除。
- 10–16 用字母 A–G 表示；键盘输入不区分大小写。
- Ctrl / ⌘ + Z 撤销；提示也可以撤销。
- 同行、同列或同宫的重复数字会标红；“检查答案”可检查其他错误。
- “重新开始本题”保留题目、清除输入；“开始新游戏”生成另一题。
- 每道题都经过唯一解检查。提示会填入正确答案；填满并符合规则后停止计时。

游戏进度只保存在当前页面内存中，刷新或关闭页面会重新生成题目。大棋盘在窄屏上可横向滚动。

## 生成策略

先打乱合法完整棋盘的数字和行列，再逐格移除数字；仅在确认仍有唯一解时保留移除结果。
求解器有每次检查的搜索预算，达到预算时保留该数字，因此低线索比例在大棋盘上可能无法达到。
线索比例代表目标留白量，不等同于严格的人工解题难度等级。
