"""Static dev server for the frontend with caching disabled.

Same as `python3 -m http.server 5500`, but sends `Cache-Control: no-store`, so the
browser always loads the latest JS/CSS modules during development.
Usage: python3 serve.py [port]   (default 5500)
"""

import functools
import http.server
import sys
from pathlib import Path


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    handler = functools.partial(NoCacheHandler, directory=str(Path(__file__).resolve().parent))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Serving frontend on http://127.0.0.1:{port}/ (no-cache)")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
