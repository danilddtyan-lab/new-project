"""Loopback HTTP regression checks for local preview."""

from http.client import HTTPConnection
from threading import Thread
import unittest

from backend import Handler, ThreadingHTTPServer


class PreviewHandler(Handler):
    def log_message(self, *_):
        pass


class PreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), PreviewHandler)
        cls.addClassCleanup(cls.server.server_close)
        cls.worker = Thread(target=cls.server.serve_forever)
        cls.worker.start()
        cls.addClassCleanup(cls.worker.join)
        cls.addClassCleanup(cls.server.shutdown)

    def request(self, method, path):
        connection = HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        try:
            connection.request(method, path)
            response = connection.getresponse()
            return response.status, response.getheader("Content-Type"), response.read()
        finally:
            connection.close()

    def test_preview_serves_assets_with_browser_media_types(self):
        for path, mime in [
            ("/manifest.webmanifest", "application/manifest+json"),
            ("/data/audio/veloburo-intro.ogg", "audio/ogg"),
            ("/data/terrain/cycling-routes.geojson", "application/geo+json"),
        ]:
            with self.subTest(path=path):
                self.assertEqual(self.request("HEAD", path), (200, mime, b""))
                status, content_type, body = self.request("GET", path)
                self.assertEqual((status, content_type), (200, mime))
                self.assertTrue(body)


if __name__ == "__main__":
    unittest.main()
