(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const localFile = location.protocol === 'file:';
  let directory = null, busy = false;
  const folders = new Map();
  function message(text, error = false) {
    $('message').textContent = text;
    $('message').classList.toggle('error', error);
  }
  function controls() {
    $('game-select').disabled = busy || !folders.size;
    $('launch-game').disabled = busy || !$('game-select').value;
    $('refresh-games').disabled = busy;
    $('choose-folder').disabled = busy;
  }
  function showGames(games) {
    const previous = $('game-select').value;
    folders.clear(); $('game-select').replaceChildren();
    games.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')).forEach(game => {
      folders.set(game.name, game.handle || null);
      const option = document.createElement('option');
      option.value = game.name; option.textContent = game.name;
      $('game-select').appendChild(option);
    });
    if (!games.length) {
      const option = document.createElement('option'); option.value = ''; option.textContent = '暂无游戏';
      $('game-select').appendChild(option);
    } else if (folders.has(previous)) $('game-select').value = previous;
    $('game-count').textContent = '共 ' + games.length + ' 款游戏';
    controls();
  }
  async function api(path) {
    const response = await fetch(path, { cache: 'no-store' });
    if (!response.ok) throw new Error('无法读取游戏目录，请通过 start-game.bat 启动游戏大厅。');
    return response.json();
  }
  async function refresh() {
    busy = true; controls(); message('正在读取游戏目录…');
    try {
      if (localFile) {
        if (!directory) { showGames([]); message('请先选择本页面旁的 script files 文件夹，或使用 start-game.bat 自动加载。'); return; }
        const games = [];
        for await (const [name, handle] of directory.entries()) if (handle.kind === 'directory') games.push({ name, handle });
        showGames(games);
      } else {
        const data = await api('api/games'); showGames(data.games);
      }
      message(folders.size ? '选择游戏后，点击启动游戏。' : 'script files 中还没有游戏文件夹。');
    } catch (error) { showGames([]); message(error.message, true); }
    finally { busy = false; controls(); }
  }
  $('choose-folder').hidden = !localFile || typeof window.showDirectoryPicker !== 'function';
  $('choose-folder').addEventListener('click', async () => {
    try {
      const selected = await window.showDirectoryPicker({ mode: 'read' });
      if (selected.name !== 'script files') { message('请选择与本页面同一 game 目录中的 script files 文件夹。', true); return; }
      directory = selected; await refresh();
    } catch (error) { if (error.name !== 'AbortError') message('无法读取该文件夹，请重试，或通过 start-game.bat 启动。', true); }
  });
  $('refresh-games').addEventListener('click', refresh);
  $('game-select').addEventListener('change', () => { message(''); controls(); });
  $('launch-game').addEventListener('click', async () => {
    const name = $('game-select').value;
    if (!name || busy) return;
    busy = true; controls(); message('正在检查游戏入口…');
    try {
      let url;
      if (localFile) {
        try { await folders.get(name).getFileHandle('index.html'); }
        catch (error) {
          if (error.name === 'NotFoundError' || error.name === 'TypeMismatchError') { message('该游戏还在开发中'); return; }
          throw error;
        }
        url = 'script%20files/' + encodeURIComponent(name) + '/index.html';
      } else {
        const data = await api('api/launch?game=' + encodeURIComponent(name));
        if (!data.ready) { message('该游戏还在开发中'); return; }
        url = data.url;
      }
      location.href = url;
    } catch (error) { message('启动失败，请刷新列表后重试。' + (localFile ? ' 请确认选择的是本页面旁的 script files 文件夹。' : ''), true); }
    finally { busy = false; controls(); }
  });
  if (localFile) $('help').textContent = '推荐双击 start-game.bat，自动读取全部游戏目录。直接打开本页时，请在支持目录选择的浏览器中选择本页旁的 script files 文件夹。';
  refresh();
})();
