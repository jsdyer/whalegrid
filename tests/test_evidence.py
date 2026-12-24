"""Independent checks on the scope and units of the published data."""
from pathlib import Path
import json,unittest
class Data(unittest.TestCase):
    def test_published_values(self):
        text=(Path(__file__).resolve().parents[1]/'web/data.js').read_text()
        data=json.loads(text.split('=',1)[1].strip().removesuffix(';'))
        self.assertTrue(data)
        urls=[n['source_url']for n in data['notices']]
        assert len(urls)==len(set(urls)) and all(url.startswith('https://www.dfo-mpo.gc.ca/') for url in urls)
        assert all(len(n['issued'])==10 for n in data['notices'])
        assert data['geom']
