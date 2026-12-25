// 这里只保存配置数据。修改后刷新 index.html 即可生效，无需构建或启动服务器。
window.SUDOKU_CONFIG = Object.freeze({
  size: 9,         // 每行/列的格数，支持 4、6、9、12、16
  boxRows: 3,      // 每个宫的行数
  boxCols: 3,      // 每个宫的列数；boxRows * boxCols 必须等于 size
  cellSize: 52,    // 单元格最大显示尺寸（像素），支持 32–80；小屏自动缩小
  clueRatio: 0.5,  // 目标已知数字比例，支持 0.35–0.8；为保证唯一解，实际可能更多
  // 所有动画时长，单位：毫秒（1000 毫秒 = 1 秒）；设为 0 可关闭对应动画。
  animationDurations: Object.freeze({
    boardEntrance: 500,    // 棋盘入场：三倍缩至正常大小，同时淡入
    screenShake: 150,      // 棋盘入场结束后的轻微画面抖动
    completionCheck: 200,  // 完成答题后，绿色 ✔ 的缩小淡入
    buttonTransition: 120 // 所有按钮背景颜色的过渡
  })
});
