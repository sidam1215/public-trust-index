"""Official member lookup, separate from all demonstration scores."""
import os, json, re
from urllib.parse import urlencode
from urllib.request import Request, build_opener
from urllib.error import HTTPError, URLError
from fastapi import APIRouter, HTTPException, Query
if __package__:
    from .law_terms import NoRedirect
else:
    from law_terms import NoRedirect
router = APIRouter()
URL = 'https://open.assembly.go.kr/portal/openapi/ALLNAMEMBER'

def parse_members(body):
    blocks = body.get('ALLNAMEMBER', [])
    result = body.get('RESULT') or next((h['RESULT'] for b in blocks for h in b.get('head', []) if 'RESULT' in h), {})
    code = result.get('CODE')
    if code == 'INFO-200': return []
    if code in ('ERROR-290', 'ERROR-291'): raise HTTPException(403, '국회 API 인증 실패')
    if code != 'INFO-000':
        safe_code = code if isinstance(code, str) and re.fullmatch(r'(?:INFO|ERROR)-[0-9]{3}', code) else 'UNKNOWN'
        raise HTTPException(502, f'국회 API 응답 오류 ({safe_code})')
    rows = next((b['row'] for b in blocks if 'row' in b), [])
    fields = {'id':'NAAS_CD','name':'NAAS_NM','party':'PLPT_NM','district':'ELECD_NM','districtType':'ELECD_DIV_NM','committee':'BLNG_CMIT_NM','terms':'GTELT_ERACO','elected':'RLCT_DIV_NM','photo':'NAAS_PIC','career':'BRF_HST'}
    return [{k: str(r.get(v) or '') for k,v in fields.items()} for r in rows if r.get('NAAS_NM')]

@router.get('/api/assembly-members')
def search_members(query: str = Query(min_length=1,max_length=50)):
    query = query.strip()
    if not query: raise HTTPException(422, '이름을 입력하세요.')
    key = os.getenv('ASSEMBLY_API_KEY','').strip()
    if not key: raise HTTPException(503, '국회 API 인증키 미등록')
    params = urlencode({'KEY':key,'Type':'json','pIndex':1,'pSize':100,'NAAS_NM':query})
    try:
        with build_opener(NoRedirect()).open(Request(URL+'?'+params, headers={'Accept':'application/json', 'User-Agent':'PublicTrustIndex/1.0'}),timeout=12) as response:
            raw = response.read(2000001)
        if len(raw)>2000000: raise ValueError('oversize')
        items = parse_members(json.loads(raw))
        return {'items':[i for i in items if query in i['name']], 'source':'열린국회정보 국회의원 정보 통합 API'}
    except HTTPException: raise
    except HTTPError as exc:
        status = exc.code
        exc.close()
        raise HTTPException(403 if status in (401,403) else 502, f'국회 API 요청 실패 (외부 HTTP {status})') from None
    except TimeoutError:
        raise HTTPException(504, '국회 API 응답 시간 초과') from None
    except URLError:
        raise HTTPException(502, '국회 API 네트워크 연결 실패') from None
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(502, '국회 API 응답 형식 오류') from None
