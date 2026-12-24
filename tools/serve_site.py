"""Preview the static introduction on loopback with seekable MP4 playback."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
import re

SITE = Path(__file__).resolve().parents[1] / "docs" / "site"


class PreviewHandler(SimpleHTTPRequestHandler):
    """Handle a single byte range for local films, using normal HTTP for other files."""

    def send_head(self):
        path = Path(self.translate_path(self.path))
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        if (
            not match
            or not any(match.groups())
            or path.suffix != ".mp4"
            or path.parent != SITE / "media"
            or not path.is_file()
        ):
            return super().send_head()

        # Browsers request bytes=0- when opening a clip, then seek by byte offset.
        size = path.stat().st_size
        first, last = match.groups()
        start = int(first) if first else max(0, size - int(last))
        end = min(int(last), size - 1) if first and last else size - 1
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None

        count = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(count))
        self.end_headers()
        # Bound the response to exactly the requested bytes.
        with path.open("rb") as stream:
            stream.seek(start)
            return BytesIO(stream.read(count))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    handler = partial(PreviewHandler, directory=str(SITE))
    with ThreadingHTTPServer(("127.0.0.1", parser.parse_args().port), handler) as server:
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        server.serve_forever()
