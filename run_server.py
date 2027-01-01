from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


site_directory = Path(__file__).resolve().parent
handler = partial(SimpleHTTPRequestHandler, directory=str(site_directory))
server = ThreadingHTTPServer(("127.0.0.1", 8000), handler)

print("Serving the website at http://127.0.0.1:8000 (press Ctrl+C to stop)")

try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nServer stopped.")
finally:
    server.server_close()
