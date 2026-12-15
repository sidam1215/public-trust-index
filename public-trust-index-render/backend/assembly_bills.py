"""Read-only search of 22nd Assembly member-proposed bills from Open Assembly."""
import os
from typing import Annotated
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, build_opener
from xml.etree import ElementTree as ET

from fastapi import APIRouter, HTTPException, Query, Response

if __package__:
    from .law_terms import NoDTD, NoRedirect, field, tag
else:
    from law_terms import NoDTD, NoRedirect, field, tag

URL = "https://open.assembly.go.kr/portal/openapi/nzmimeepazxkubdpn"
KEY_ENV = "ASSEMBLY_API_KEY"
DATASET = "nzmimeepazxkubdpn"
PAGE_SIZE = 10
MAX_RESPONSE = 1024 * 1024
router = APIRouter()


def parse_bills(xml, page, key):
    if len(xml) > MAX_RESPONSE:
        raise ValueError("Response too large")
    root = ET.fromstring(xml, parser=ET.XMLParser(target=NoDTD()))
    if tag(root) not in {DATASET, "result"}:
        raise ValueError("Unexpected search XML")
    items = []
    for result in root.iter():
        if tag(result) != "result":
            continue
        code = field(result, "code")
        if code == "INFO-200" and not any(tag(node) == "row" for node in root):
            return {"items": [], "page": page, "totalCount": 0 if page == 1 else None, "hasNext": False}
        if code in {"ERROR-290", "ERROR-291"}:
            raise HTTPException(403, "국회 데이터 서비스 인증에 실패했습니다.")
        if code != "INFO-000":
            raise ValueError("Upstream error body")
    if tag(root) != DATASET:
        raise ValueError("Missing dataset")
    head = next((child for child in root if tag(child) == "head"), None)
    count = field(head, "list_total_count") if head is not None else None
    if count is None:
        raise ValueError("Missing result count")
    total = int(count)
    for row in root:
        if tag(row) != "row":
            continue
        def read(*names):
            value = field(row, *names)
            return value.replace(key, "[비공개]") if value else None

        name = read("bill_name")
        if not name:
            raise ValueError("Missing bill name")
        items.append({
            "id": read("bill_id", "bill_no") or name,
            "name": name,
            "number": read("bill_no"),
            "proposer": read("proposer"),
            "committee": read("committee"),
            "status": read("proc_result"),
            "proposedAt": read("propose_dt"),
        })
    expected = min(PAGE_SIZE, max(0, total - (page - 1) * PAGE_SIZE))
    if total < 0 or len(items) != expected:
        raise ValueError("Invalid result count")
    return {"items": items, "page": page, "totalCount": total, "hasNext": page * PAGE_SIZE < total}


@router.get("/api/assembly-bills")
def search_bills(
    response: Response,
    query: Annotated[str, Query(min_length=1, max_length=100)],
    page: Annotated[int, Query(ge=1, le=1_000_000)] = 1,
):
    query = query.strip()
    if not query:
        raise HTTPException(422, "검색어를 입력해 주세요.")
    key = os.getenv(KEY_ENV, "").strip()
    if not key:
        raise HTTPException(503, "국회 데이터 서비스 인증키가 등록되지 않았습니다.")
    params = urlencode({
        "KEY": key, "Type": "xml", "pIndex": page, "pSize": PAGE_SIZE, "AGE": 22, "BILL_NAME": query,
    })
    request = Request(f"{URL}?{params}", headers={"Accept": "application/xml, text/xml"})
    try:
        with build_opener(NoRedirect()).open(request, timeout=7) as upstream:
            results = parse_bills(upstream.read(MAX_RESPONSE + 1), page, key)
    except HTTPError as exc:
        exc.close()
        status, detail = {
            401: (403, "국회 데이터 서비스 인증에 실패했습니다."),
            403: (403, "국회 데이터 서비스 인증에 실패했습니다."),
            429: (429, "국회 데이터 서비스 요청 한도를 초과했습니다."),
            503: (503, "국회 데이터 서비스를 현재 이용할 수 없습니다."),
            504: (504, "국회 데이터 서비스 응답 시간이 초과되었습니다."),
        }.get(exc.code, (502, "국회 데이터 서비스가 정상 응답을 반환하지 않았습니다."))
        raise HTTPException(status, detail) from None
    except TimeoutError:
        raise HTTPException(504, "국회 데이터 서비스 응답 시간이 초과되었습니다.") from None
    except URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise HTTPException(504, "국회 데이터 서비스 응답 시간이 초과되었습니다.") from None
        raise HTTPException(502, "국회 데이터 서비스에 연결하지 못했습니다.") from None
    except (OSError, ValueError, LookupError, ET.ParseError):
        raise HTTPException(502, "국회 데이터 서비스 응답을 처리하지 못했습니다.") from None
    response.headers["Cache-Control"] = "no-store"
    return results
