"""Official bill search by lead proposer; no ratings or inferred attendance."""
import json, os, re
from urllib.parse import urlencode
from urllib.request import Request, build_opener
from urllib.error import HTTPError, URLError
from fastapi import APIRouter, HTTPException, Query
if __package__:
    from .law_terms import NoRedirect
else:
    from law_terms import NoRedirect
router = APIRouter()
DATASET = 'nzmimeepazxkubdpn'
URL = 'https://open.assembly.go.kr/portal/openapi/' + DATASET
SIZE = 10

def parse_activity(body, page, name):
    blocks = body.get(DATASET, [])
    heads = [h for b in blocks for h in b.get('head', [])]
    result = body.get('RESULT') or next((h['RESULT'] for h in heads if 'RESULT' in h), {})
    code = result.get('CODE')
    if code == 'INFO-200':
        return {'items': [], 'totalCount': 0 if page == 1 else None, 'hasNext': False}
    if code != 'INFO-000':
        safe = code if isinstance(code, str) and re.fullmatch(r'(?:INFO|ERROR)-\d{3}', code) else 'UNKNOWN'
        raise HTTPException(403 if code in ('ERROR-290','ERROR-291') else 502, f'국회 API 응답 오류 ({safe})')
    total = int(next(h['list_total_count'] for h in heads if 'list_total_count' in h))
    rows = next((b['row'] for b in blocks if 'row' in b), [])
    fields = {'id':'BILL_ID','number':'BILL_NO','title':'BILL_NAME','date':'PROPOSE_DT','committee':'COMMITTEE','status':'PROC_RESULT','lead':'RST_PROPOSER','co':'PUBL_PROPOSER'}
    items = [{k:str(r.get(v) or '') for k,v in fields.items()} for r in rows]
    # A name search is not an identity assertion; display the returned lead names.
    return {'items':items, 'totalCount':total, 'hasNext':page*SIZE<total}

@router.get('/api/member-bills')
def member_bills(name: str = Query(min_length=1,max_length=50), page: int = Query(1,ge=1,le=10000)):
    name = name.strip()
    if not name: raise HTTPException(422,'이름을 입력하세요.')
    key = os.getenv('ASSEMBLY_API_KEY','').strip()
    if not key: raise HTTPException(503,'국회 API 인증키 미등록')
    params = urlencode({'KEY':key,'Type':'json','pIndex':page,'pSize':SIZE,'AGE':22,'PROPOSER':name})
    try:
        with build_opener(NoRedirect()).open(Request(URL+'?'+params,headers={'Accept':'application/json','User-Agent':'PublicTrustIndex/1.0'}),timeout=15) as res:
            raw=res.read(2000001)
        if len(raw)>2000000: raise ValueError('oversize')
        return parse_activity(json.loads(raw),page,name)
    except HTTPException: raise
    except HTTPError as exc:
        status=exc.code; exc.close()
        raise HTTPException(403 if status in (401,403) else 502,f'국회 API 요청 실패 (외부 HTTP {status})') from None
    except TimeoutError: raise HTTPException(504,'국회 API 응답 시간 초과') from None
    except URLError: raise HTTPException(502,'국회 API 네트워크 연결 실패') from None
    except (ValueError,TypeError,AttributeError,KeyError,StopIteration): raise HTTPException(502,'국회 API 응답 형식 오류') from None
