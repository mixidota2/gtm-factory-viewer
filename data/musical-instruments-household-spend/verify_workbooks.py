"""Verify saved official e-Stat workbooks without networking or external packages."""

import argparse
import hashlib
import json
import posixpath
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def cells(path, receipt):
    raw = path.read_bytes()
    if len(raw) != receipt["bytes"] or hashlib.sha256(raw).hexdigest() != receipt["sha256"]:
        raise ValueError(f"{path.name}: workbook bytes differ from the source receipt")
    with zipfile.ZipFile(path) as z:
        sheets = ET.fromstring(z.read("xl/workbook.xml")).findall("m:sheets/m:sheet", NS)
        selected = next(x for x in sheets if x.attrib["name"] == receipt["sheet"])
        rel = next(x for x in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
                   if x.attrib["Id"] == selected.attrib[REL])
        name = rel.attrib["Target"]
        name = name.lstrip("/") if name.startswith("/") else posixpath.join("xl", name)
        xml = ET.fromstring(z.read(name))
        shared = [text_child(x) for x in ET.fromstring(z.read("xl/sharedStrings.xml"))] if (
            "xl/sharedStrings.xml" in z.namelist()) else []

    def read(addr):
        node = xml.find(f".//m:c[@r='{addr}']", NS)
        if node is None:
            raise ValueError(f"{path.name}: missing {addr}")
        datatype = node.attrib.get("t")
        text = node.findtext("m:v", namespaces=NS)
        if datatype == "inlineStr":
            return text_child(node)
        if datatype == "s":
            return shared[int(text)]
        return text

    return read


def text_child(node):
    return "".join(e.text or "" for n in (node.findall("m:t", NS), node.findall("m:r/m:t", NS)) for e in n)


def validate_receipt(folder, receipt_path):
    manifest = json.loads(receipt_path.read_text(encoding="utf-8"))
    if len(manifest) != 8:
        raise ValueError("expected the two numbered tables in four periods")
    for name, r in manifest.items():
        read = cells(folder / f"{name}.xlsx", r)
        actual = (
            read("B41").strip(), read("C41").strip(), read("K41"), read("L41"),
            read("M41"), read("N8"), int(read(r["cell"])),
        )
        expected = (
            r["period"].replace("-", ""), "03", r["item_code"], r["item"],
            r["unit"], r["area"], r["value"],
        )
        if actual != expected:
            raise ValueError(f"{name}: period, household group, item, area, unit or value differs")
        print(name, r["unit"], r["value"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook_directory", type=Path)
    args = parser.parse_args()
    validate_receipt(args.workbook_directory, Path(__file__).with_name("receipts.json"))
