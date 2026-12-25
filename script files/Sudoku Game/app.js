(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let config;
  try {
    if (!window.SudokuEngine) throw new Error('未加载 engine.js，请检查游戏目录文件是否完整。');
    config = SudokuEngine.validateConfig(window.SUDOKU_CONFIG);
  } catch (error) {
    $('error-panel').hidden = false;
    $('error-panel').textContent = '无法启动游戏：' + error.message;
    return;
  }
  const { size, boxRows, boxCols, cellSize, animationDurations } = config;
  document.documentElement.style.setProperty('--button-transition-duration', animationDurations.buttonTransition + 'ms');
  let puzzle = [], solution = [], values = [], history = [], selected = 0;
  let startedAt = 0, finishedAt = 0, checked = false;
  const cells = [], keypadButtons = [];
  const board = $('board');
  const boardScroll = board.parentElement;
  const app = document.querySelector('.app');
  const completionCheck = $('completion-check');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let boardEntrance = null, screenShake = null, completionEntrance = null;
  board.style.setProperty('--size', size);
  board.style.setProperty('--cell-size', cellSize + 'px');
  board.style.setProperty('--cell-font', Math.max(16, Math.round(cellSize * 0.44)) + 'px');
  board.setAttribute('aria-rowcount', size);
  board.setAttribute('aria-colcount', size);
  $('board-label').textContent = size + ' × ' + size + ' 数独';
  $('rules').textContent = '在每行、每列，以及每个 ' + boxRows + ' × ' + boxCols + ' 宫内，填入 ' + Array.from({ length: size }, (_, i) => SudokuEngine.symbol(i + 1)).join('、') + '，且不重复。';

  for (let row = 0; row < size; row++) {
    const rowElement = document.createElement('div');
    rowElement.className = 'board-row'; rowElement.setAttribute('role', 'row');
    for (let col = 0; col < size; col++) {
      const index = row * size + col, cell = document.createElement('button');
      cell.type = 'button'; cell.className = 'cell'; cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-rowindex', row + 1); cell.setAttribute('aria-colindex', col + 1);
      if (col && col % boxCols === 0) cell.classList.add('box-left');
      if (row && row % boxRows === 0) cell.classList.add('box-top');
      cell.addEventListener('click', () => select(index));
      rowElement.appendChild(cell); cells.push(cell);
    }
    board.appendChild(rowElement);
  }
  for (let value = 1; value <= size; value++) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = SudokuEngine.symbol(value);
    button.setAttribute('aria-label', '填入 ' + SudokuEngine.symbol(value));
    button.addEventListener('click', () => enter(value));
    $('keypad').appendChild(button); keypadButtons.push(button);
  }
  $('keypad').style.setProperty('--key-cols', size <= 9 ? 3 : 4);

  function status(message) { $('status').textContent = message; }
  function scaleIn(element, duration) {
    return element.animate([
      { transform: 'scale(3)', opacity: 0 },
      { transform: 'scale(1)', opacity: 1 }
    ], { duration, easing: 'ease-out' });
  }
  function playScreenShake() {
    if (reducedMotion.matches || animationDurations.screenShake === 0) return;
    screenShake = app.animate([
      { transform: 'translate(0, 0)' },
      { transform: 'translate(-2px, 1px)' },
      { transform: 'translate(2px, -1px)' },
      { transform: 'translate(-1px, 0)' },
      { transform: 'translate(1px, 1px)' },
      { transform: 'translate(0, 0)' }
    ], { duration: animationDurations.screenShake, easing: 'linear' });
  }
  function playBoardEntrance() {
    if (boardEntrance) boardEntrance.cancel();
    if (screenShake) screenShake.cancel();
    boardEntrance = null; screenShake = null;
    boardScroll.classList.remove('is-entering');
    if (reducedMotion.matches || typeof board.animate !== 'function') return;
    if (animationDurations.boardEntrance === 0) { playScreenShake(); return; }
    // 入场时暂时放开滚动容器的裁剪，让整个棋盘从三倍大小缩入。
    boardScroll.classList.add('is-entering');
    const entrance = scaleIn(board, animationDurations.boardEntrance);
    boardEntrance = entrance;
    entrance.onfinish = () => {
      if (boardEntrance !== entrance) return;
      boardEntrance = null;
      boardScroll.classList.remove('is-entering');
      playScreenShake();
    };
  }
  function select(index, focus = true) {
    selected = index; render();
    if (focus) cells[index].focus();
  }
  function render() {
    const invalid = SudokuEngine.conflicts(values, config);
    const row = Math.floor(selected / size), col = selected % size;
    let filled = 0;
    cells.forEach((cell, index) => {
      const value = values[index], r = Math.floor(index / size), c = index % size;
      if (value) filled++;
      const wrong = invalid.has(index) || (checked && value !== 0 && value !== solution[index]);
      cell.textContent = value ? SudokuEngine.symbol(value) : '';
      cell.classList.toggle('given', !!puzzle[index]);
      cell.classList.toggle('selected', index === selected);
      cell.classList.toggle('related', r === row || c === col || (Math.floor(r / boxRows) === Math.floor(row / boxRows) && Math.floor(c / boxCols) === Math.floor(col / boxCols)));
      cell.classList.toggle('same-value', !!value && value === values[selected]);
      cell.classList.toggle('invalid', wrong);
      cell.setAttribute('aria-invalid', String(wrong));
      cell.setAttribute('aria-selected', String(index === selected));
      cell.setAttribute('aria-readonly', String(!!puzzle[index]));
      cell.setAttribute('aria-label', '第 ' + (r + 1) + ' 行，第 ' + (c + 1) + ' 列，' + (value ? SudokuEngine.symbol(value) : '空白') + (puzzle[index] ? '，固定数字' : '') + (wrong ? '，有误' : ''));
      cell.tabIndex = index === selected ? 0 : -1;
    });
    const percent = Math.round(filled / values.length * 100);
    $('progress').value = percent; $('progress-label').textContent = percent + '%';
    $('filled-label').textContent = filled + ' / ' + values.length + ' 已填';
    $('undo').disabled = history.length === 0;
    $('erase').disabled = !!puzzle[selected] || !!finishedAt;
    keypadButtons.forEach(button => { button.disabled = !!puzzle[selected] || !!finishedAt; });
    $('hint').disabled = !!finishedAt;
    const complete = filled === values.length && invalid.size === 0;
    const showCompletion = complete && completionCheck.hidden;
    completionCheck.hidden = !complete;
    if (!complete && completionEntrance) {
      completionEntrance.cancel(); completionEntrance = null;
    } else if (showCompletion && animationDurations.completionCheck > 0 && !reducedMotion.matches && typeof completionCheck.animate === 'function') {
      completionEntrance = scaleIn(completionCheck, animationDurations.completionCheck);
    }
    $('completion-indicator').classList.toggle('is-complete', complete);
    $('completion-message').textContent = complete ? '已正确完成答题' : '尚未完成答题';
    if (complete) {
      if (!finishedAt) finishedAt = Date.now();
      status('完成了！每个数字都找到了自己的位置。');
      keypadButtons.forEach(button => { button.disabled = true; });
      $('erase').disabled = true; $('hint').disabled = true;
    }
    updateTimer();
  }
  function updateTimer() {
    const seconds = Math.floor(((finishedAt || Date.now()) - startedAt) / 1000);
    $('timer').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function enter(value) {
    if (finishedAt) return;
    if (puzzle[selected]) { status('这是固定数字，请选择一个空白格。'); return; }
    if (values[selected] === value) return;
    history.push({ index: selected, previous: values[selected] });
    values[selected] = value; checked = false;
    status(''); render(); cells[selected].focus();
  }
  function startNew() {
    status('正在准备新题目…');
    const generated = SudokuEngine.generate(config);
    puzzle = generated.puzzle; solution = generated.solution;
    restart();
  }
  function restart() {
    values = puzzle.slice(); history = []; checked = false; finishedAt = 0; startedAt = Date.now();
    selected = Math.max(0, values.indexOf(0));
    status('选择一个空格，开始你的思考。'); render();
    playBoardEntrance();
  }
  function undo() {
    const last = history.pop(); if (!last) return;
    values[last.index] = last.previous; finishedAt = 0; checked = false;
    status('已撤销上一步。'); select(last.index);
  }
  $('erase').addEventListener('click', () => enter(0));
  $('undo').addEventListener('click', undo);
  $('check').addEventListener('click', () => {
    checked = true;
    const wrong = values.filter((value, i) => value && value !== solution[i]).length;
    status(wrong ? '发现 ' + wrong + ' 处错误，已用红色标出。' : '目前填写的数字都正确，继续加油。');
    render();
  });
  $('hint').addEventListener('click', () => {
    if (finishedAt) return;
    const target = !puzzle[selected] && values[selected] !== solution[selected] ? selected : values.findIndex((value, i) => value !== solution[i]);
    if (target < 0) return;
    selected = target; enter(solution[target]);
    if (!finishedAt) status('已为你填入一个正确数字，可撤销这次提示。');
  });
  $('new-game').addEventListener('click', () => {
    if (history.length && !finishedAt && !window.confirm('开始新题会清除当前进度，是否继续？')) return;
    startNew();
  });
  $('reset').addEventListener('click', () => {
    if (history.length && !window.confirm('重新开始会清除本题填写的数字，是否继续？')) return;
    restart();
  });
  board.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    let target = selected;
    const row = Math.floor(selected / size), col = selected % size;
    if (event.key === 'ArrowLeft') target = row * size + Math.max(0, col - 1);
    else if (event.key === 'ArrowRight') target = row * size + Math.min(size - 1, col + 1);
    else if (event.key === 'ArrowUp') target = Math.max(0, row - 1) * size + col;
    else if (event.key === 'ArrowDown') target = Math.min(size - 1, row + 1) * size + col;
    else if (event.key === 'Home') target = row * size;
    else if (event.key === 'End') target = row * size + size - 1;
    else if (['Backspace', 'Delete', '0'].includes(event.key)) { event.preventDefault(); enter(0); return; }
    else {
      const key = event.key.toUpperCase();
      const value = /^[1-9]$/.test(key) ? Number(key) : /^[A-G]$/.test(key) ? key.charCodeAt(0) - 55 : 0;
      if (value && value <= size) { event.preventDefault(); enter(value); }
      return;
    }
    event.preventDefault(); select(target);
  });
  $('game').hidden = false;
  startNew(); setInterval(updateTimer, 1000);
})();
