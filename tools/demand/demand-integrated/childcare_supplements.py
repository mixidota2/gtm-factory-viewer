"""Review two new sources without replacing either historical childcare survey."""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata

REGISTERED = {
    "closing": "214ec28e10c7325984cd5e11ab6f83024031330a98c1a4f903051df9b531b0ae",
    "subsidy": "765e45efdb62e6c56fedc6f46d8873639be3b5faa893780bd04c0943c023a5b4",
}
PAGES = {"closing": (28, 44), "subsidy": (1, 2, 8)}

def expect(text, pattern):
    match = re.search(pattern, text, re.M)
    if not match:
        raise ValueError("Missing registered source field: " + pattern)
    return match

def parse(text):
    c, m = text["closing", 28], text["closing", 44]
    s, t, u = (text["subsidy", n] for n in (1, 2, 8))
    total = int(expect(c, r"全クラブ数\(令和7年:([0-9,]+)\)").group(1).replace(",", ""))
    municipalities = int(expect(m, r"全国の市町村\(([0-9,]+)市町村\)").group(1).replace(",", ""))
    expect(m, r"令和7年5月1日現在")
    rows = {}
    for label, key in [("導入している", "adopted"), ("導入していない", "not_adopted"), ("その他", "other")]:
        n, pct = expect(c, rf"^\s*{label}\s+([0-9,]+)\s*\(([0-9.]+)%\)",).groups()
        n = int(n.replace(",", ""))
        if (Decimal(n)*100/Decimal(total)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP) != Decimal(pct):
            raise ValueError("Adoption total/percentage mismatch")
        rows[key] = {"count": n, "percent": pct}
    if sum(x["count"] for x in rows.values()) != total:
        raise ValueError("Adoption categories do not sum to total")
    expect(s, r"令和8年5月29日\(金\)~令和8年7月17日\(金\)")
    expect(s, r"家庭庁長官通知.*によりシステムを導入した保育所等")
    replies = int(expect(s, r"([0-9,]+)施設\(保育所").group(1).replace(",", ""))
    rates = {
        key: expect(s, pattern).group(1)
        for key, pattern in {
            "work_hours": r"業務時間を削減できたと回答した施設は([0-9.]+)%",
            "overtime": r"残業時間を縮減できたと回答した施設は([0-9.]+)%",
            "cost": r"費用面を削減できたと回答した施設は([0-9.]+)%",
        }.items()
    }
    if expect(t, r"業務時間を削減できたと回答した施設は、([0-9.]+)%").group(1) != rates["work_hours"]:
        raise ValueError("Work-time rate differs across pages")
    expect(t, r"^\s*21\s*[~～−-]\s*30分\s+238\s*$")
    if expect(u, r"費用面を削減できたと回答した施設は、([0-9.]+)%").group(1) != rates["cost"]:
        raise ValueError("Cost rate differs across pages")
    costs = {
        "printing": int(expect(u, r"園だより等の印刷コストの削減\s+([0-9]+)").group(1)),
        "maintenance": int(expect(u, r"システムのランニングコスト\s+([0-9]+)").group(1)),
    }
    expect(u, r"費用面を削減できたと回答した施設のうち")
    return {
        "closing": {"period": "2025-05-01", "municipalities": municipalities, "clubs": total, "rows": rows},
        "subsidy": {"period": ["2026-05-29", "2026-07-17"], "respondents": replies, "percent": rates, "cost_reducers_multiple_answers": costs},
    }

def verify(pdfs):
    if set(pdfs) != set(REGISTERED):
        raise ValueError("Both exact registered supplemental PDFs are required")
    text = {}
    for source, path in pdfs.items():
        if hashlib.sha256(path.read_bytes()).hexdigest() != REGISTERED[source]:
            raise ValueError("Source bytes changed: " + source)
        for page in PAGES[source]:
            raw = subprocess.check_output(["pdftotext", "-f", str(page), "-l", str(page), "-layout", str(path), "-"], timeout=35, text=True)
            text[source, page] = unicodedata.normalize("NFKC", raw)
    return parse(text)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--closing", required=True, type=Path)
    parser.add_argument("--subsidy", required=True, type=Path)
    print(json.dumps(verify(vars(parser.parse_args())), ensure_ascii=False, indent=2))

SOURCE_URLS = {
    "closing": (
        "https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/"
        "69799c33-85cb-44f6-8c70-08ed3a292ab5/c253a682/"
        "20251222_policies_kosodateshien_houkago-jidou_80.pdf"
    ),
    "subsidy": (
        "https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/"
        "e4b817c9-5282-4ccc-b0d5-ce15d7b5018c/3748a05e/"
        "20261117_policies_hoiku_250.pdf"
    ),
}
ARTICLE_SCOPE = {
    8: ("jp-gakudo-ict-halfway.md", "closing"),
    12: ("jp-nursery-ict-halfway.md", "subsidy"),
}
FIELDS = ("title", "summary", "text")
AMENDMENT_REGISTER = Path(__file__).with_name("childcare-article-amendments.json")
REVIEW_PATHS = {i: Path(__file__).with_name(f"{name}-review-2026-12-09.json")
                for i, name in [(8, "gakudo"), (12, "nursery")]}

def childcare_review(index):
    review = json.loads(REVIEW_PATHS[index].read_text())
    expected_claims = {f"{ARTICLE_SCOPE[index][0][:-3]}-{k}" for k in
                       ("observation", "interpretation", "value_hypothesis", "judgment_change")}
    if (set(review) != {"schema_version", "review_id", "article_fields", "claims"}
            or review["schema_version"] != 1 or set(review["article_fields"]) != set(FIELDS)
            or set(review["claims"]) != expected_claims
            or any(set(x) != {"original", "reviewed"} for x in review["claims"].values())
            or any(not re.fullmatch(r"[a-f0-9]{64}", x) for x in
                   list(review["article_fields"].values()) +
                   [h for pair in review["claims"].values() for h in pair.values()])):
        raise ValueError("Invalid exact childcare review")
    return review

def reviewed_childcare_claims(legacy, current, amendments):
    """Admit only a complete exact card bundle of a source-verified article revision."""
    approved = {}
    for index in REVIEW_PATHS:
        review = childcare_review(index)
        if not all(amendments.get(f"/markets/{index}/{field}", {}).get("current_hash") ==
                   review["article_fields"][field] for field in FIELDS):
            continue
        bundle = {}
        for i, old in enumerate(legacy["claims"]):
            ident = old["claim_id"]
            if ident not in review["claims"]:
                continue
            pair = review["claims"][ident]
            if i >= len(current["claims"]) or digest(old) != pair["original"] or digest(current["claims"][i]) != pair["reviewed"]:
                break
            bundle[f"/claims/{i}"] = review["review_id"]
        if len(bundle) == len(review["claims"]):
            approved.update(bundle)
    return approved


def matches_any_registered_revision(current):
    records = json.loads(AMENDMENT_REGISTER.read_text())["entries"]
    return any(
        i < len(current["markets"])
        and current["markets"][i].get("id") == expected[0]
        and digest(current["markets"][i].get(f)) in {
            records[f"/markets/{i}/{f}"]["current_hash"], review["article_fields"][f]
        }
        for i, expected in ARTICLE_SCOPE.items()
        for review in [childcare_review(i)]
        for f in FIELDS
    )


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()

def registered_amendments(legacy, current, pdfs, historical_urls):
    """Admit exactly two recorded editorial transitions after original-source checks."""
    location = AMENDMENT_REGISTER
    registered = json.loads(location.read_text())
    entries = registered.get("entries")
    paths = {f"/markets/{i}/{f}" for i in ARTICLE_SCOPE for f in FIELDS}
    if registered.get("schema_version") != 1 or set(registered) != {"schema_version", "entries"} or set(entries or {}) != paths:
        raise ValueError("Invalid two-article amendment register")
    matches = {}
    reviews = {i: childcare_review(i)["article_fields"] for i in REVIEW_PATHS}
    revised = {i for i, hashes in reviews.items() if
               all(digest(current["markets"][i].get(f)) == h for f, h in hashes.items())}
    for i, expected in ARTICLE_SCOPE.items():
        old, new = legacy["markets"][i], current["markets"][i]
        article, source = expected
        if old["id"] != article or new["id"] != article:
            raise ValueError("Registered article identity changed")
        for field in FIELDS:
            path = f"/markets/{i}/{field}"
            row = entries[path]
            if (
                set(row) != {"historical_hash", "current_hash", "article_id", "supplemental_source"}
                or (row["article_id"], row["supplemental_source"]) != expected
                or any(re.fullmatch(r"[a-f0-9]{64}", row[k]) is None for k in ("historical_hash", "current_hash"))
                or digest(old[field]) != row["historical_hash"]
            ):
                raise ValueError("Unregistered amendment path: " + path)
            expected_hash = reviews[i][field] if i in revised else row["current_hash"]
            if type(new[field]) is str and digest(new[field]) == expected_hash:
                matches[path] = dict(row, current_hash=expected_hash)
    if not matches:
        return {}
    if set(matches) != paths:
        raise ValueError("Mixed or altered childcare article revision")
    if set(pdfs or {}) != set(REGISTERED):
        raise ValueError("Both supplemental original PDFs are required for amended text")
    observed = verify(pdfs)
    receipt = json.loads(location.with_name("childcare-supplement-receipt.json").read_text())
    if observed != receipt:
        raise ValueError("Supplemental source fields do not match the registered receipt")
    for i, (article, source) in ARTICLE_SCOPE.items():
        m = current["markets"][i]
        paragraphs = m["text"].split("\n\n")
        if (
            paragraphs[0] != "# " + m["title"]
            or paragraphs[1] != m["summary"]
            or historical_urls[article] not in m["text"]
            or SOURCE_URLS[source] not in m["text"]
        ):
            raise ValueError("Amended article, summary, and official source linkage differ")
    return matches
