/* 数独规则与生成器；不依赖 DOM，可单独通过 Node.js 验证。 */
(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.SudokuEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SIZES = [4, 6, 9, 12, 16];

  function validateConfig(config) {
    if (!config || typeof config !== 'object') throw new Error('未加载配置文件，请保留完整的两个目录及其相对位置。');
    const { size, boxRows, boxCols, cellSize, clueRatio } = config;
    if (!SIZES.includes(size)) throw new Error('size 必须为 4、6、9、12 或 16。');
    if (![boxRows, boxCols].every(v => Number.isInteger(v) && v >= 2) || boxRows * boxCols !== size) {
      throw new Error('boxRows 和 boxCols 必须是至少为 2 的整数，且乘积等于 size。');
    }
    if (!Number.isFinite(cellSize) || cellSize < 32 || cellSize > 80) throw new Error('cellSize 必须在 32–80 之间。');
    if (!Number.isFinite(clueRatio) || clueRatio < 0.35 || clueRatio > 0.8) throw new Error('clueRatio 必须在 0.35–0.8 之间。');
    const timings = config.animationDurations;
    if (!timings || typeof timings !== 'object' || Array.isArray(timings)) throw new Error('请在配置文件中提供 animationDurations 动画时长对象。');
    const animationDurations = {};
    for (const name of ['boardEntrance', 'screenShake', 'completionCheck', 'buttonTransition']) {
      if (!Number.isFinite(timings[name]) || timings[name] < 0) throw new Error('animationDurations.' + name + ' 必须是大于等于 0 的有限数字（毫秒）。');
      animationDurations[name] = timings[name];
    }
    return Object.freeze({ size, boxRows, boxCols, cellSize, clueRatio, animationDurations: Object.freeze(animationDurations) });
  }

  function symbol(value) { return value <= 9 ? String(value) : String.fromCharCode(55 + value); }
  function shuffled(values, random) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  const range = n => Array.from({ length: n }, (_, i) => i);
  function boxIndex(row, col, config) {
    return Math.floor(row / config.boxRows) * (config.size / config.boxCols) + Math.floor(col / config.boxCols);
  }

  // 返回 0、1、2（2 表示至少两个解）；预算耗尽返回 -1，调用方必须保留原线索。
  function countSolutions(input, config, nodeLimit = 6000) {
    const { size } = config;
    if (input.length !== size * size) return 0;
    const board = input.slice(), rows = Array(size).fill(0), cols = Array(size).fill(0), boxes = Array(size).fill(0);
    const fullMask = (1 << size) - 1;
    for (let i = 0; i < board.length; i++) {
      const v = board[i];
      if (!Number.isInteger(v) || v < 0 || v > size) return 0;
      if (!v) continue;
      const r = Math.floor(i / size), c = i % size, b = boxIndex(r, c, config), bit = 1 << (v - 1);
      if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
    }
    let nodes = 0, exhausted = false;
    function search() {
      if (++nodes > nodeLimit) { exhausted = true; return 0; }
      let best = -1, bestMask = 0, smallest = size + 1;
      for (let i = 0; i < board.length; i++) {
        if (board[i]) continue;
        const r = Math.floor(i / size), c = i % size, b = boxIndex(r, c, config);
        const mask = fullMask & ~(rows[r] | cols[c] | boxes[b]);
        let bits = mask, count = 0;
        while (bits) { bits &= bits - 1; count++; }
        if (!count) return 0;
        if (count < smallest) { best = i; bestMask = mask; smallest = count; }
        if (count === 1) break;
      }
      if (best < 0) return 1;
      const r = Math.floor(best / size), c = best % size, b = boxIndex(r, c, config);
      let total = 0;
      while (bestMask && total < 2 && !exhausted) {
        const bit = bestMask & -bestMask;
        bestMask ^= bit;
        board[best] = 32 - Math.clz32(bit);
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        total += search();
        rows[r] ^= bit; cols[c] ^= bit; boxes[b] ^= bit; board[best] = 0;
      }
      return Math.min(2, total);
    }
    const total = search();
    return exhausted ? -1 : total;
  }

  function generate(config, random = Math.random) {
    const { size, boxRows, boxCols, clueRatio } = config;
    const rows = shuffled(range(size / boxRows), random).flatMap(b => shuffled(range(boxRows), random).map(r => b * boxRows + r));
    const cols = shuffled(range(size / boxCols), random).flatMap(b => shuffled(range(boxCols), random).map(c => b * boxCols + c));
    const digits = shuffled(range(size).map(v => v + 1), random);
    const solution = rows.flatMap(r => cols.map(c => digits[(boxCols * (r % boxRows) + Math.floor(r / boxRows) + c) % size]));
    const puzzle = solution.slice(), target = Math.ceil(size * size * clueRatio);
    let clues = puzzle.length;
    for (const index of shuffled(range(puzzle.length), random)) {
      if (clues <= target) break;
      const old = puzzle[index]; puzzle[index] = 0;
      if (countSolutions(puzzle, config) === 1) clues--;
      else puzzle[index] = old;
    }
    return { puzzle, solution };
  }

  function conflicts(board, config) {
    const { size } = config, invalid = new Set();
    const groups = Array.from({ length: size * 3 }, () => new Map());
    board.forEach((value, index) => {
      if (!value) return;
      const row = Math.floor(index / size), col = index % size;
      for (const group of [groups[row], groups[size + col], groups[2 * size + boxIndex(row, col, config)]]) {
        if (group.has(value)) { invalid.add(index); invalid.add(group.get(value)); }
        else group.set(value, index);
      }
    });
    return invalid;
  }
  return { validateConfig, generate, countSolutions, conflicts, symbol };
});
