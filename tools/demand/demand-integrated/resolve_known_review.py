"""Keep each scope decision bound to the reviewed publication bytes."""
import copy
import datetime
import hashlib
import json

LANDING = 'https://www.cfa.go.jp/policies/hoiku/hoiku-dx'
REPORT = 'https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/20c04744-1b32-456d-99f1-f510aa191d61/6093ad2c/20250423_policies_hoiku_hoiku-dx_11.pdf'
EFFECT = 'https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/e4b817c9-5282-4ccc-b0d5-ce15d7b5018c/3748a05e/20261117_policies_hoiku_250.pdf'
LANDING_HASHES = frozenset((
    'c2fc2244e3a23b20b67cfea31b7cf23efc68747075bb90dddf6f73f0d383332b',
    '4d165112dff4e8123c5976d52e08fe1895b6075ca933a9ac58778d1789fc1aad',
))
REPORT_HASH = '20901e704d045eb007eb3aa9f1fdb2af5e889671b55f8085e7c98ba62523349a'
EFFECT_HASH = '765e45efdb62e6c56fedc6f46d8873639be3b5faa893780bd04c0943c023a5b4'


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def resolve(discovery, out, list_fetcher, pdf_fetcher):
    result = copy.deepcopy(discovery)
    checks = {
        LANDING: (
            'known-review.json',
            'The landing and linked report (PDF page 4) review municipal workflows, datasets and masters, not the MURC facility adoption survey.',
            (
                ('review-landing.html', LANDING, list_fetcher, LANDING_HASHES),
                ('review-report.pdf', REPORT, pdf_fetcher, {REPORT_HASH}),
            ),
        ),
        EFFECT: (
            'known-effect-review.json',
            'PDF page 1: 1,305 facilities that already installed systems under specified grants report their outcomes. This is not an all-facility adoption survey.',
            (('review-effect.pdf', EFFECT, pdf_fetcher, {EFFECT_HASH}),),
        ),
    }
    for item in result['records']:
        if item['url'] not in checks or item['classification'] != 'unreviewed_possible_report':
            continue
        name, basis, expected = checks[item['url']]
        evidence = {'status': 'pending', 'replacement_accepted': False, 'basis': basis, 'receipts': []}
        item['scope_review'] = evidence
        try:
            for filename, url, fetcher, hashes in expected:
                receipt = {'url': url, 'started_at': now()}
                evidence['receipts'].append(receipt)
                raw, meta = fetcher(url)
                receipt.update(meta, sha256=hashlib.sha256(raw).hexdigest(), finished_at=now())
                (out / filename).write_bytes(raw)
                if (receipt.get('http_status') != 200 or receipt.get('final_url') != url
                        or receipt['sha256'] not in hashes):
                    raise ValueError('Reviewed content changed or acquisition unconfirmed: ' + url)
            item['classification'] = 'reviewed_different_study_exact_content'
            evidence['status'] = 'different_study_not_replacement'
        except Exception as exc:
            evidence.update(status='review_required_or_failed', error=str(exc))
        (out / name).write_text(json.dumps(evidence, ensure_ascii=False, indent=2), encoding='utf-8')
    kinds = [i['classification'] for i in result['records']]
    result['new_candidate_count'] = kinds.count('unreviewed_possible_report')
    if 'unsupported_link_review_required' in kinds:
        result['status'] = 'unsupported_links_review_required'
    elif result['new_candidate_count']:
        result['status'] = 'new_links_require_review'
    elif result['registered_report_found']:
        result['status'] = 'no_new_matching_report_link_in_checked_list'
    else:
        result['status'] = 'incomplete_list_review_required'
    return result
