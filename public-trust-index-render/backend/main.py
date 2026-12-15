"""Read-only demonstration API backed by locally seeded SQLite data.
All people, parties and scores here are invented examples, not assessments.
"""
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from typing import Optional
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
if __package__:
    from .assembly_bills import router as assembly_bills_router
    from .assembly_members import router as assembly_members_router
    from .member_activity import router as member_activity_router
    from .member_votes import router as member_votes_router
    from .governance import init_governance, load_governance
    from .law_terms import router as law_terms_router
    from .legislative import init_legislative, legislative_record
else:
    from assembly_bills import router as assembly_bills_router
    from assembly_members import router as assembly_members_router
    from member_activity import router as member_activity_router
    from member_votes import router as member_votes_router
    from governance import init_governance, load_governance
    from law_terms import router as law_terms_router
    from legislative import init_legislative, legislative_record
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = os.getenv("DATABASE_PATH", str(PROJECT_ROOT / "data" / "app.db"))
SOURCE = "데모용 가상 데이터 · 모든 인물과 정당, 수치는 실제와 무관합니다."
METHODOLOGY = (
    "화면 기능을 보여주기 위해 임의로 생성한 분기별 예시 점수입니다. "
    "청렴 점수와 부패지수는 각각 0~100 범위의 별도 가상 지표이며 "
    "실제 평가나 조사 결과가 아닙니다. 그룹 점수는 선택된 인물의 "
    "가장 최근 분기 청렴 점수를 산술평균하고 표본 수를 함께 표시합니다."
)
# name, initials, fictional party, region, role, summary, tone, latest integrity,
# latest corruption. No record represents a real person or organization.
DEMO_PEOPLE = [
    ("한서윤", "한", "달빛나래당", "서울", "국회의원", "투명한 의사결정을 강조하는 가상 인물", "blue", 92, 8),
    ("이도현", "이", "별빛마루당", "경기", "국회의원", "열린 소통을 중시하는 가상 인물", "purple", 88, 15),
    ("정하린", "정", "푸른가람연합", "부산", "광역단체장", "공공 책임을 강조하는 가상 인물", "teal", 85, 19),
    ("윤지안", "윤", "달빛나래당", "인천", "국회의원", "정책 과정의 공개를 중시하는 가상 인물", "amber", 82, 24),
    ("서민준", "서", "별빛마루당", "대전", "장관", "시민 참여를 강조하는 가상 인물", "blue", 79, 27),
    ("강수아", "강", "푸른가람연합", "대구", "국회의원", "책임 있는 행정을 추구하는 가상 인물", "purple", 76, 32),
    ("임시우", "임", "달빛나래당", "광주", "광역단체장", "정보 공개를 중시하는 가상 인물", "teal", 73, 38),
    ("오나린", "오", "별빛마루당", "강원", "국회의원", "공정한 절차를 강조하는 가상 인물", "amber", 70, 43),
    ("차유준", "차", "푸른가람연합", "제주", "장관", "의견 수렴을 중시하는 가상 인물", "blue", 67, 48),
]
def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn
def init_db():
    # Schema and seed are committed together; subsequent starts preserve the
    # original timestamp and any existing persisted data.
    with closing(get_db()) as conn, conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
        conn.execute("""CREATE TABLE IF NOT EXISTS demo_people (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            initials TEXT NOT NULL,
            party TEXT NOT NULL,
            region TEXT NOT NULL,
            role TEXT NOT NULL,
            summary TEXT NOT NULL,
            tone TEXT NOT NULL
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS demo_history (
            person_id INTEGER NOT NULL REFERENCES demo_people(id),
            year INTEGER NOT NULL,
            quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
            integrity INTEGER NOT NULL CHECK (integrity BETWEEN 0 AND 100),
            corruption INTEGER NOT NULL CHECK (corruption BETWEEN 0 AND 100),
            PRIMARY KEY (person_id, year, quarter)
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS demo_metadata (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )""")
        init_governance(conn)
        if conn.execute("SELECT 1 FROM demo_metadata WHERE key = 'updatedAt'").fetchone():
            init_legislative(conn)
            return
        for person_id, (name, initials, party, region, role, summary, tone, latest, corruption) in enumerate(DEMO_PEOPLE, 1):
            conn.execute(
                "INSERT INTO demo_people VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (person_id, name, initials, party, region, role, summary, tone),
            )
            for index in range(20):
                year, quarter = 2021 + index // 4, index % 4 + 1
                # Both series are independently constructed; corruption is not
                # computed as 100 minus the integrity score.
                distance = 19 - index
                integrity = max(0, min(100, latest - distance // 3 + (index % 3 - 1 if distance else 0)))
                risk = max(0, min(100, corruption + distance // 5 + ((index + person_id) % 4 - (3 + person_id) % 4 if distance else 0)))
                conn.execute(
                    "INSERT INTO demo_history VALUES (?, ?, ?, ?, ?)",
                    (person_id, year, quarter, integrity, risk),
                )
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        conn.executemany(
            "INSERT INTO demo_metadata(key, value) VALUES (?, ?)",
            [("updatedAt", updated_at), ("source", SOURCE), ("methodology", METHODOLOGY)],
        )
        init_legislative(conn)
def _get_people(conn, name=None, region=None, party=None, role=None, years=None, person_id=None):
    if years is not None and years < 1:
        raise HTTPException(status_code=422, detail="years must be at least 1")
    conditions, params = [], []
    if name and name.strip():
        # Escape wildcard characters so a search always means a literal name.
        text = name.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        conditions.append("p.name LIKE ? ESCAPE '\\'")
        params.append("%" + text + "%")
    for column, value in (("region", region), ("party", party), ("role", role)):
        if value and value.strip():
            conditions.append("p." + column + " = ?")
            params.append(value.strip())
    if person_id is not None:
        conditions.append("p.id = ?")
        params.append(person_id)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    rows = conn.execute(
        "SELECT p.*, l.criminal_count, l.pledges_completed, l.pledges_total, l.as_of, f.incorrect, f.checked "
        "FROM demo_people p LEFT JOIN demo_legislative l ON p.id = l.person_id "
        "LEFT JOIN demo_fact_checks f ON l.person_id = f.person_id" + where +
        " ORDER BY (SELECT h.integrity FROM demo_history h WHERE h.person_id = p.id "
        "ORDER BY h.year DESC, h.quarter DESC LIMIT 1) DESC, p.id ASC", params
    ).fetchall()
    max_year_row = conn.execute("SELECT MAX(year) FROM demo_history").fetchone()
    max_year = max_year_row[0] if max_year_row else None
    people = []
    for row in rows:
        history_sql = "SELECT year, quarter, integrity, corruption FROM demo_history WHERE person_id = ?"
        history_params = [row["id"]]
        if years is not None and max_year is not None:
            history_sql += " AND year >= ?"
            history_params.append(max_year - years + 1)
        history_sql += " ORDER BY year, quarter"
        person = dict(row)
        for key in ("criminal_count", "pledges_completed", "pledges_total", "as_of", "incorrect", "checked"):
            del person[key]
        if person["role"] == "국회의원":
            person["legislative"] = legislative_record(row)
        person["history"] = [dict(item) for item in conn.execute(history_sql, history_params)]
        people.append(person)
    return people
app = FastAPI()
app.include_router(law_terms_router)
app.include_router(assembly_bills_router)
app.include_router(assembly_members_router)
app.include_router(member_activity_router)
app.include_router(member_votes_router)
init_db()
@app.get("/api/health")
def health():
    return {"ok": True}
@app.get("/api/dashboard")
def dashboard(
    name: Optional[str] = None,
    region: Optional[str] = None,
    party: Optional[str] = None,
    role: Optional[str] = None,
    years: Optional[int] = None,
):
    with closing(get_db()) as conn:
        metadata = dict(conn.execute("SELECT key, value FROM demo_metadata").fetchall())
        people = _get_people(conn, name=name, region=region, party=party, role=role, years=years)
        governance = load_governance(conn)
    return {
        "people": people,
        "governance": governance,
        "updatedAt": metadata["updatedAt"],
        "source": metadata["source"],
        "methodology": metadata["methodology"],
    }
@app.get("/api/people/{person_id}")
def person_detail(person_id: int, years: Optional[int] = None):
    with closing(get_db()) as conn:
        people = _get_people(conn, person_id=person_id, years=years)
    if not people:
        raise HTTPException(status_code=404, detail="Person not found")
    return people[0]


# Serve the built React app from the same origin as the API in production.
DIST_PATH = PROJECT_ROOT / "dist"
if DIST_PATH.is_dir():
    app.mount("/", StaticFiles(directory=str(DIST_PATH), html=True), name="frontend")
