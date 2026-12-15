"""Server-side adapter for Digital Convergence Platform's legal terminology search."""
import os
from typing import Annotated
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree as ET

from fastapi import APIRouter, HTTPException, Query, Response

URL = (
    "https://api.koreaconnect.kr/01/1/2603101713597416530PDP/"
    "PUBAD/1170000/law/lstrmSearchList.do"
)
KEY_ENV = "KOREACONNECT_API_USER_KEY_ID"
PAGE_SIZE = 10
MAX_RESPONSE = 1024 * 1024
router = APIRouter()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        # Never forward authentication headers to a redirect target.
        return None


class NoDTD(ET.TreeBuilder):
    def doctype(self, name, pubid, system):
        raise ValueError("DTD not allowed")


def tag(element):
    return element.tag.rsplit("}", 1)[-1].casefold()


def field(element, *names):
    for child in element:
        if tag(child) in names:
            value = "".join(child.itertext()).strip()
            if value:
                return value
    return None


def detail_link(value, key):
    if not value:
        return None
    try:
        parts = urlsplit(urljoin("https://www.law.go.kr/", value))
        host = parts.hostname or ""
        official = any(host == domain or host.endswith("." + domain)
                       for domain in ("law.go.kr", "koreaconnect.kr"))
        if not official or parts.scheme not in {"http", "https"}:
            return None
        if parts.username or parts.password or parts.port or key in parts.path:
            return None
        params = [(name, value) for name, value in parse_qsl(parts.query, keep_blank_values=True)
                  if name.casefold() not in {"api_user_key_id", "api_key", "apikey", "key", "servicekey", "token"}
                  and key not in value and key not in name]
        return urlunsplit(("https", host, parts.path, urlencode(params), ""))
    except ValueError:
        return None


def parse_results(xml, page, key):
    if len(xml) > MAX_RESPONSE:
        raise ValueError("Response too large")
    root = ET.fromstring(xml, parser=ET.XMLParser(target=NoDTD()))
    if tag(root) not in {"lstrmsearch", "lstrmsearchlist"}:
        raise ValueError("Unexpected search XML")
    if any(tag(node) in {"errorcode", "errormessage"} for node in root.iter()):
        raise ValueError("Upstream error body")
    total_text = field(root, "totalcnt", "totalcount", "총건수")
    total = int(total_text) if total_text is not None else None
    reported_page = field(root, "page", "pageno")
    if (total is not None and total < 0) or (reported_page and int(reported_page) != page):
        raise ValueError("Invalid pagination")

    items = []
    for row in root.iter():
        if tag(row) != "lstrm":
            continue
        name = field(row, "법령용어명", "법령용어", "lstrmname")
        if not name:
            raise ValueError("Missing term name")
        term_id = field(row, "법령용어id", "법령용어일련번호", "lstrmid") or row.get("id") or name
        detail = field(row, "법령용어상세검색", "상세검색", "법령용어정의", "법령용어설명", "definition")
        link = field(row, "법령용어상세링크", "법령용어상세검색링크", "상세링크", "detailurl")
        if detail and detail.startswith(("https://", "http://", "/")):
            link, detail = link or detail, None
        items.append({
            "id": term_id.replace(key, "[비공개]"),
            "name": name.replace(key, "[비공개]"),
            "detail": detail.replace(key, "[비공개]") if detail else None,
            "detailUrl": detail_link(link, key),
        })
    if not items and (total is None or total > (page - 1) * PAGE_SIZE):
        raise ValueError("Missing result rows")
    return {
        "items": items,
        "page": page,
        "totalCount": total,
        "hasNext": page * PAGE_SIZE < total if total is not None else len(items) == PAGE_SIZE,
    }


@router.get("/api/law-terms")
def search_law_terms(
    response: Response,
    query: Annotated[str, Query(min_length=1, max_length=100)],
    page: Annotated[int, Query(ge=1, le=1_000_000)] = 1,
):
    query = query.strip()
    if not query:
        raise HTTPException(422, "검색어를 입력해 주세요.")
    key = os.getenv(KEY_ENV, "").strip()
    if not key:
        raise HTTPException(503, "법령용어 서비스 인증키가 등록되지 않았습니다.")
    params = urlencode({"target": "lstrm", "query": query, "numOfRows": PAGE_SIZE, "pageNo": page})
    request = Request(f"{URL}?{params}", headers={"api_user_key_id": key, "Accept": "application/xml"})
    try:
        with build_opener(NoRedirect()).open(request, timeout=7) as upstream:
            results = parse_results(upstream.read(MAX_RESPONSE + 1), page, key)
    except HTTPError as exc:
        exc.close()
        status, detail = {
            401: (403, "외부 서비스 인증에 실패했습니다."),
            403: (403, "외부 서비스 인증에 실패했습니다."),
            429: (429, "외부 서비스 요청 한도를 초과했습니다."),
            503: (503, "외부 서비스를 현재 이용할 수 없습니다."),
            504: (504, "외부 서비스 응답 시간이 초과되었습니다."),
        }.get(exc.code, (502, "외부 서비스 조회에 실패했습니다."))
        raise HTTPException(status, detail) from None
    except TimeoutError:
        raise HTTPException(504, "외부 서비스 응답 시간이 초과되었습니다.") from None
    except URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise HTTPException(504, "외부 서비스 응답 시간이 초과되었습니다.") from None
        raise HTTPException(502, "외부 서비스에 연결하지 못했습니다.") from None
    except (OSError, ValueError, LookupError, ET.ParseError):
        raise HTTPException(502, "외부 서비스 응답을 처리하지 못했습니다.") from None
    response.headers["Cache-Control"] = "no-store"
    return results
