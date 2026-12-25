// 这里只保存配置数据。修改后刷新 index.html 即可生效，无需构建或启动服务器。
window.SUDOKU_CONFIG = Object.freeze({
  size: 9,         // 每行/列的格数，支持 4、6、9、12、16
  boxRows: 3,      // 每个宫的行数
  boxCols: 3,      // 每个宫的列数；boxRows * boxCols 必须等于 size
  cellSize: 52,    // 单元格最大显示尺寸（像素），支持 32–80；小屏自动缩小
  clueRatio: 0.5   // 目标已知数字比例，支持 0.35–0.8；为保证唯一解，实际可能更多
});
