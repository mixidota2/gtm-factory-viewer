"""Exercise real urllib redirect dispatch without sockets or network access."""
import importlib.util
import io
import json
import pathlib
import re
import tempfile
import unittest
import urllib.error
import urllib.request
import urllib.response
from email.message import Message
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location(
    'security_transport_target', ROOT / 'demand-security-refresh/check.py'
)
CHECK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CHECK)
BUILD_OPENER = urllib.request.build_opener
OFFICIAL = 'https://www.npa.go.jp/final.pdf'


class FakeTransport(urllib.request.BaseHandler):
    """Only the HTTP transport is replaced; redirect handling stays real."""
    handler_order = 100

    def __init__(self, responses):
        self.responses = responses
        self.seen = []

    def https_open(self, request):
        self.seen.append(request.full_url)
        code, location, body = self.responses.get(
            request.full_url, (200, None, b'outside response')
        )
        headers = Message()
        if location is not None:
            headers['Location'] = location
        response = urllib.response.addinfourl(
            io.BytesIO(body), headers, request.full_url, code
        )
        response.msg = 'OK' if code == 200 else 'Redirect or error'
        return response

    http_open = https_open

    def build_opener(self, *handlers):
        return BUILD_OPENER(urllib.request.ProxyHandler({}), self, *handlers)


class SecurityTransport(unittest.TestCase):
    def test_known_year_end_copy_requires_shared_text_and_source(self):
        values = [1711608, 1742401, 1747413, 1847062, 1950261]
        source = [CHECK.REPORT + '#page=8']
        for label in ['年末に警備対象となっている場所','その年の末に警備の対象だった場所']:
            prose = '2024年末の1,847,062か所から2025年末の1,950,261か所へ約5.6%増。'+label+'。世帯数や新規契約数ではありません。'
            claim = {'text': prose, 'source_urls': source}
            self.assertEqual(CHECK.check_viewer_observation(claim, claim, values), '5.6')
            for changed in [prose.replace(label,'その年に契約した世帯'),prose.replace('5.6','4.6')]:
                bad = dict(claim,text=changed)
                with self.assertRaisesRegex(ValueError,'Published observation differs'):
                    CHECK.check_viewer_observation(bad,bad,values)
            with self.assertRaisesRegex(ValueError,'Claim/theme/source linkage differs'):
                CHECK.check_viewer_observation(claim,dict(claim,text=prose+'。'),values)
            with self.assertRaisesRegex(ValueError,'Claim/theme/source linkage differs'):
                CHECK.check_viewer_observation(claim,dict(claim,source_urls=[]),values)

    def test_operator_rows_preserve_probable_denominator_and_compare_prose(self):
        years = 'Ｒ３ Ｒ４ Ｒ５ Ｒ６ Ｒ７'
        page8 = years + '\n機械警備業者数は令和７年12月末現在、512業者で、前年より30業者\n減少\n対 象 施 設 数 3,262,011 3,296,399 3,231,699 3,423,470 3,525,422'
        page9 = years + '\n１業者当たりの対象施設数 5,713 5,939 5,897 6,316 6,886'
        computed = CHECK.operator_totals(page8,page9)
        self.assertEqual(computed['operators'],[542,512])
        self.assertEqual(computed['facilities_per_operator'],[6316,6886])
        with self.assertRaisesRegex(ValueError,'do not agree'):
            CHECK.operator_totals(page8,page9.replace('6,886','6,885'))
        overview = json.loads(re.search(rb'<script id="snapshot-data" type="application/json">(.*?)</script>', (ROOT.parent.parent/'index.html').read_bytes(), re.S)[1])
        claim = next(row for row in overview['claims'] if row['claim_id']=='theme-4-text')
        CHECK.check_operator_observation(claim,computed)
        with self.assertRaisesRegex(ValueError,'Published operator observation differs'):
            CHECK.check_operator_observation(dict(claim, text=claim['text'].replace('6,886','6,885')),computed)
        with self.assertRaisesRegex(ValueError,'locator differs'):
            CHECK.check_operator_observation(dict(claim, source_locators={}),computed)

    def fetch_with(self, transport, url=CHECK.LIST):
        with patch.object(urllib.request, 'build_opener', transport.build_opener):
            return CHECK.fetch(url)

    def test_registered_origin_success_has_receipt(self):
        transport = FakeTransport({CHECK.LIST: (200, None, b'official')})
        raw, receipt = self.fetch_with(transport)
        self.assertEqual(raw, b'official')
        self.assertEqual(receipt, {'http_status': 200, 'final_url': CHECK.LIST})
        self.assertEqual(transport.seen, [CHECK.LIST])

    def test_all_supported_redirect_codes_stay_on_official_origin(self):
        for code in (301, 302, 303, 307, 308):
            with self.subTest(code=code):
                transport = FakeTransport({
                    CHECK.LIST: (code, '/final.pdf', b''),
                    OFFICIAL: (200, None, b'%PDF-fixture'),
                })
                raw, receipt = self.fetch_with(transport)
                self.assertEqual(raw, b'%PDF-fixture')
                self.assertEqual(receipt['final_url'], OFFICIAL)
                self.assertEqual(transport.seen, [CHECK.LIST, OFFICIAL])

    def test_invalid_redirects_are_rejected_before_destination_request(self):
        targets = (
            'https://other.invalid/report.pdf',
            '//other.invalid/report.pdf',
            'http://www.npa.go.jp/report.pdf',
            'https://www.npa.go.jp:444/report.pdf',
            'https://www.npa.go.jp.attacker.invalid/report.pdf',
            'https://user@www.npa.go.jp/report.pdf',
            'https://user:password@www.npa.go.jp/report.pdf',
        )
        for code in (301, 302, 303, 307, 308):
            for target in targets:
                with self.subTest(code=code, target=target):
                    transport = FakeTransport({CHECK.LIST: (code, target, b'')})
                    with self.assertRaises(ValueError):
                        self.fetch_with(transport)
                    self.assertEqual(transport.seen, [CHECK.LIST])

    def test_second_hop_is_checked_before_request(self):
        transport = FakeTransport({
            CHECK.LIST: (302, OFFICIAL, b''),
            OFFICIAL: (302, 'https://other.invalid/return-to-official', b''),
        })
        with self.assertRaises(ValueError):
            self.fetch_with(transport)
        self.assertEqual(transport.seen, [CHECK.LIST, OFFICIAL])

    def test_invalid_initial_url_never_reaches_transport(self):
        targets = (
            'https://other.invalid/report.pdf',
            'http://www.npa.go.jp/report.pdf',
            'https://www.npa.go.jp:444/report.pdf',
            'https://www.npa.go.jp:bad/report.pdf',
            'https://user@www.npa.go.jp/report.pdf',
            'https://www.npa.go.jp/\nreport.pdf',
        )
        for target in targets:
            with self.subTest(target=target):
                transport = FakeTransport({})
                with self.assertRaises(ValueError):
                    self.fetch_with(transport, target)
                self.assertEqual(transport.seen, [])

    def test_standard_https_port_is_allowed(self):
        target = 'https://www.npa.go.jp:443/report.pdf'
        transport = FakeTransport({target: (200, None, b'official')})
        self.assertEqual(self.fetch_with(transport, target)[0], b'official')

    def test_redirect_cycle_stops(self):
        transport = FakeTransport({CHECK.LIST: (302, CHECK.LIST, b'')})
        with self.assertRaises(urllib.error.HTTPError):
            self.fetch_with(transport)
        self.assertGreater(len(transport.seen), 1)
        self.assertLess(len(transport.seen), 12)
        self.assertEqual(set(transport.seen), {CHECK.LIST})

    def test_non_success_status_is_not_accepted(self):
        for code in (204, 404, 500):
            with self.subTest(code=code):
                transport = FakeTransport({CHECK.LIST: (code, None, b'not data')})
                with self.assertRaises((ValueError, urllib.error.HTTPError)):
                    self.fetch_with(transport)

    def test_oversized_body_is_rejected(self):
        transport = FakeTransport({CHECK.LIST: (200, None, b'x' * (16 * 1024 * 1024 + 1))})
        with self.assertRaisesRegex(ValueError, 'size limit'):
            self.fetch_with(transport)

    def test_run_records_redirect_failure_without_adopting_bytes(self):
        transport = FakeTransport({CHECK.LIST: (302, 'https://other.invalid/', b'')})
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            html = root / 'viewer.html'
            html.write_text('<html>input</html>')
            with patch.object(urllib.request, 'build_opener', transport.build_opener):
                code = CHECK.run(html, root / 'result')
            result = json.loads((root / 'result/result.json').read_text())
            self.assertEqual(code, 3)
            self.assertEqual(result['status'], 'review_required_or_failed')
            self.assertEqual(len(result['receipts']), 1)
            self.assertNotIn('verified', result)
            self.assertFalse(result['publish_allowed'])
            self.assertFalse(result['update_applied'])
            self.assertFalse((root / 'result/list.html').exists())
            self.assertEqual(transport.seen, [CHECK.LIST])


if __name__ == '__main__':
    unittest.main()
