"""Local game launcher; Python 3.9+, standard library only."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit
import webbrowser

ROOT = Path(__file__).resolve().parent


class GameHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def json_response(self, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        request = urlsplit(self.path)
        games_root = ROOT / 'script files'
        if request.path == '/api/games':
            try:
                games = [{'name': entry.name} for entry in games_root.iterdir()
                         if entry.is_dir() and entry.resolve().is_relative_to(games_root.resolve())]
            except FileNotFoundError:
                games = []
            except OSError:
                self.send_error(500, 'Cannot read script files')
                return
            self.json_response({'games': sorted(games, key=lambda game: game['name'].casefold())})
            return
        if request.path == '/api/launch':
            name = parse_qs(request.query).get('game', [''])[0]
            if not name or name in ('.', '..') or '/' in name or '\\' in name:
                self.send_error(400, 'Invalid game name')
                return
            folder = games_root / name
            entry = folder / 'index.html'
            ready = (folder.is_dir() and entry.is_file()
                     and folder.resolve().is_relative_to(games_root.resolve())
                     and entry.resolve().is_relative_to(folder.resolve()))
            self.json_response({'ready': ready, 'url': '/script%20files/' + quote(name, safe='') + '/index.html' if ready else None})
            return
        if not Path(self.translate_path(self.path)).resolve().is_relative_to(ROOT):
            self.send_error(403)
            return
        super().do_GET()

    def do_HEAD(self):
        if not Path(self.translate_path(self.path)).resolve().is_relative_to(ROOT):
            self.send_error(403)
            return
        super().do_HEAD()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=0, help='Local port; 0 selects a free port')
    parser.add_argument('--no-browser', action='store_true', help='Print URL without opening browser')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.port), partial(GameHandler, directory=str(ROOT))) as server:
        url = 'http://127.0.0.1:' + str(server.server_port) + '/'
        print('Game library: ' + url, flush=True)
        print('Keep this window open. Press Ctrl+C to stop.', flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
