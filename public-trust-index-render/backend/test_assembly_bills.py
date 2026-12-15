"""Isolated server-side tests with fixture data, not a live upstream check."""
import os
import unittest
from io import BytesIO
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit

from fastapi import HTTPException, Response

from backend import assembly_bills as service

ROW = """<row><BILL_ID>example</BILL_ID><BILL_NO>2200000</BILL_NO>
<BILL_NAME>예시 법률안</BILL_NAME><PROPOSER>예시 의원</PROPOSER>
<COMMITTEE>예시 위원회</COMMITTEE><PROC_RESULT>예시 결과</PROC_RESULT>
<PROPOSE_DT>2026-01-02</PROPOSE_DT></row>"""


def dataset(count, rows):
    return (f"<{service.DATASET}><head><list_total_count>{count}</list_total_count>"
            f"<RESULT><CODE>INFO-000</CODE></RESULT></head>{rows}</{service.DATASET}>").encode()


class AssemblyBillsTests(unittest.TestCase):
    def test_paginated_search_and_fields(self):
        with patch.dict(os.environ, {service.KEY_ENV: "test-secret"}), patch.object(service, "build_opener") as build:
            opener = build.return_value
            opener.open.return_value = BytesIO(dataset(11, ROW))
            response = Response()
            results = service.search_bills(response, query=" 법률안 & 예시 ", page=2)
            request = opener.open.call_args.args[0]
            parts = urlsplit(request.full_url)
            self.assertEqual(parts.hostname, "open.assembly.go.kr")
            self.assertEqual(parse_qs(parts.query), {
                "KEY": ["test-secret"], "Type": ["xml"], "AGE": ["22"],
                "pIndex": ["2"], "pSize": ["10"], "BILL_NAME": ["법률안 & 예시"],
            })
            self.assertEqual(response.headers["cache-control"], "no-store")
            self.assertEqual(results, {
                "items": [{"id": "example", "number": "2200000", "name": "예시 법률안", "proposer": "예시 의원",
                           "committee": "예시 위원회", "status": "예시 결과", "proposedAt": "2026-01-02"}],
                "page": 2, "totalCount": 11, "hasNext": False,
            })
            self.assertTrue(service.parse_bills(dataset(11, ROW * 10), 1, "test-secret")["hasNext"])

    def test_empty_error_and_incomplete_results(self):
        self.assertEqual(service.parse_bills(b"<RESULT><CODE>INFO-200</CODE></RESULT>", 1, "secret"), {
            "items": [], "page": 1, "totalCount": 0, "hasNext": False,
        })
        for data in (b"<html/>", b"<!DOCTYPE doc><RESULT/>", dataset(1, "")):
            with self.subTest(data=data), self.assertRaises(ValueError):
                service.parse_bills(data, 1, "secret")

    def test_missing_key_and_blank_query_do_not_call_upstream(self):
        with patch.dict(os.environ, {service.KEY_ENV: ""}), patch.object(service, "build_opener") as build:
            for query, status in (("예산", 503), ("  ", 422)):
                with self.assertRaises(HTTPException) as exc:
                    service.search_bills(Response(), query=query)
                self.assertEqual(exc.exception.status_code, status)
            build.assert_not_called()

    def test_upstream_errors_are_sanitized(self):
        with patch.dict(os.environ, {service.KEY_ENV: "test-secret"}), patch.object(service, "build_opener") as build:
            opener = build.return_value
            cases = [
                (HTTPError("https://example.invalid/?KEY=test-secret", 401, "test-secret", {}, None), 403),
                (URLError("test-secret"), 502), (TimeoutError("test-secret"), 504),
                (b"<RESULT><CODE>ERROR-290</CODE><MESSAGE>test-secret</MESSAGE></RESULT>", 403),
                (b"<malformed", 502),
            ]
            for outcome, status in cases:
                with self.subTest(status=status), self.assertRaises(HTTPException) as exc:
                    opener.open.side_effect = outcome if isinstance(outcome, Exception) else None
                    if isinstance(outcome, bytes):
                        opener.open.return_value = BytesIO(outcome)
                    service.search_bills(Response(), query="예산")
                self.assertEqual(exc.exception.status_code, status)
                self.assertNotIn("test-secret", exc.exception.detail)
