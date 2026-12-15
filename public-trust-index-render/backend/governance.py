"""Read-only fictional group-aggregate governance & budget oversight demo data.

Persisted in SQLite via `init_governance(conn)` and loaded via
`load_governance(conn)` for inclusion on `/api/dashboard`. All numbers are
invented group-level examples using simple raw ratios and counts, not real
evaluations of any party, institution, or individual.
"""
from datetime import datetime, timezone
from typing import Any, Dict, List

if __package__:
    from .governance_metrics import METRICS
else:
    from governance_metrics import METRICS


DEMO_LABEL = "데모 데이터 · 가상 집단 집계(실제 정당·기관 평가 아님)"
METHODOLOGY_NOTE = (
    "모든 지표는 임의의 가중치나 복합 수식 없이 단순 건수와 원비율(분자 ÷ 분모)로만 "
    "표시한 가상 예시입니다. 대리 지표(Proxy)는 직접 측정이 어려운 개념을 단순 비율로 "
    "대신 나타낸 것이며 실제 성격을 단정하지 않습니다."
)
OVERLAP_OVERVIEW = (
    "비례대표 의원 집계는 소속 정당에 따라 '정부·여당' 또는 '야당' 집계 대상과 "
    "중복될 수 있으므로, 세 집단의 표본 수를 단순 합산하지 않고 별도 비교 범주로만 제공합니다."
)
NEUTRALITY_NOTE = (
    "탄핵소추·권한대행 관련 항목은 헌법상 절차 진행 중의 안건 처리 비율과 기간만을 "
    "집계하며, 인용·기각 여부나 위법성을 미리 전제하거나 단정하지 않습니다."
)

CATEGORIES = [
    (
        "ruling",
        "정부·여당",
        "가상 집권당 및 행정부 연계 국정·예산 운영 집단(단순 집계 예시)",
        "독립 집계 범주(단, 소속 비례대표 의원은 '비례대표 의원' 범주에도 중복 포함될 수 있음)",
        False,
        "가상 집단 표본 148석 · 결산 심의 240개 사업 기준",
        148,
        45,
        2,
        12,
        "직무정지 및 권한대행 체제 기간 중 필수 안건 처리 현황만 집계하며 절차의 정당성·위법성은 판단하지 않습니다.",
        1,
    ),
    (
        "opposition",
        "야당",
        "가상 원내 야권 교섭·비교섭 집단(단순 집계 예시)",
        "독립 집계 범주(단, 소속 비례대표 의원은 '비례대표 의원' 범주에도 중복 포함될 수 있음)",
        False,
        "가상 집단 표본 132석 · 결산 심의 170개 사업 기준",
        132,
        45,
        2,
        14,
        "탄핵소추 절차 진행 기간의 입법·심의 처리율만 표시하며 최종 사법·헌재 판단을 전제하지 않습니다.",
        2,
    ),
    (
        "proportional",
        "비례대표 의원",
        "정당명부 비례대표 가상 집계(여·야 소속과 중복되는 별도 관찰 범주)",
        "중복 안내: 비례대표 의원은 소속 정당에 따라 '정부·여당' 또는 '야당'에 이미 포함된 인원이므로 다른 범주와 단순 합산할 수 없습니다.",
        True,
        "가상 집단 표본 46석(여·야 중복 포함) · 결산 심의 100개 사업 기준",
        46,
        45,
        2,
        11,
        "비례대표 표결·심의 참여율의 절차적 변화만 집계하며 탄핵 사유의 위법 여부를 단정하지 않습니다.",
        3,
    ),
]

def init_governance(conn: Any) -> None:
    """Create governance SQLite tables and seed fictional aggregate demo data."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS governance_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS governance_categories (
            id TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            short_desc TEXT NOT NULL,
            overlap_note TEXT NOT NULL,
            is_overlap_group INTEGER NOT NULL DEFAULT 0,
            sample_label TEXT NOT NULL,
            sample_size INTEGER NOT NULL,
            impeachment_suspended_days INTEGER NOT NULL,
            impeachment_pending_procedures INTEGER NOT NULL,
            impeachment_deferred_bills INTEGER NOT NULL,
            impeachment_neutral_notice TEXT NOT NULL,
            sort_order INTEGER NOT NULL
        )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS governance_metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category_id TEXT NOT NULL REFERENCES governance_categories(id),
            domain TEXT NOT NULL,
            metric_key TEXT NOT NULL,
            title TEXT NOT NULL,
            numerator INTEGER NOT NULL CHECK (numerator >= 0),
            denominator INTEGER NOT NULL CHECK (denominator >= 0),
            unit TEXT NOT NULL,
            count_label TEXT NOT NULL,
            denominator_label TEXT NOT NULL,
            measure_desc TEXT NOT NULL,
            limit_note TEXT NOT NULL,
            is_proxy INTEGER NOT NULL DEFAULT 0,
            tone TEXT NOT NULL,
            sort_order INTEGER NOT NULL,
            UNIQUE (category_id, metric_key)
        )"""
    )

    if conn.execute("SELECT 1 FROM governance_meta WHERE key = 'updatedAt'").fetchone():
        return

    updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    conn.executemany(
        "INSERT INTO governance_meta (key, value) VALUES (?, ?)",
        [
            ("updatedAt", updated_at),
            ("demoLabel", DEMO_LABEL),
            ("methodologyNote", METHODOLOGY_NOTE),
            ("overlapOverview", OVERLAP_OVERVIEW),
            ("neutralityNote", NEUTRALITY_NOTE),
        ],
    )
    conn.executemany(
        """INSERT INTO governance_categories (
            id, label, short_desc, overlap_note, is_overlap_group,
            sample_label, sample_size,
            impeachment_suspended_days, impeachment_pending_procedures,
            impeachment_deferred_bills, impeachment_neutral_notice, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        [
            (
                cid, label, short_desc, overlap_note, 1 if is_overlap else 0,
                sample_label, sample_size,
                susp_days, pend_proc, def_bills, neut_notice, sort_order,
            )
            for (
                cid, label, short_desc, overlap_note, is_overlap,
                sample_label, sample_size,
                susp_days, pend_proc, def_bills, neut_notice, sort_order,
            ) in CATEGORIES
        ],
    )
    conn.executemany(
        """INSERT INTO governance_metrics (
            category_id, domain, metric_key, title,
            numerator, denominator, unit,
            count_label, denominator_label,
            measure_desc, limit_note, is_proxy, tone, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        METRICS,
    )


def load_governance(conn: Any) -> Dict[str, Any]:
    """Load persisted fictional governance & budget oversight panel data."""
    meta_rows = conn.execute("SELECT key, value FROM governance_meta").fetchall()
    meta = {row[0]: row[1] for row in meta_rows}

    cat_rows = conn.execute(
        """SELECT id, label, short_desc, overlap_note, is_overlap_group,
                  sample_label, sample_size,
                  impeachment_suspended_days, impeachment_pending_procedures,
                  impeachment_deferred_bills, impeachment_neutral_notice
           FROM governance_categories
           ORDER BY sort_order ASC, id ASC"""
    ).fetchall()

    metric_rows = conn.execute(
        """SELECT category_id, domain, metric_key, title,
                  numerator, denominator, unit,
                  count_label, denominator_label,
                  measure_desc, limit_note, is_proxy, tone
           FROM governance_metrics
           ORDER BY sort_order ASC, id ASC"""
    ).fetchall()

    metrics_by_cat: Dict[str, List[Dict[str, Any]]] = {}
    for row in metric_rows:
        category_id = row[0]
        numerator = int(row[4])
        denominator = int(row[5])
        ratio_percent = round((numerator / denominator) * 100, 1) if denominator > 0 else None
        metrics_by_cat.setdefault(category_id, []).append(
            {
                "key": row[2],
                "domain": row[1],
                "title": row[3],
                "numerator": numerator,
                "denominator": denominator,
                "ratioPercent": ratio_percent,
                "unit": row[6],
                "countLabel": row[7],
                "denominatorLabel": row[8],
                "measureDesc": row[9],
                "limitNote": row[10],
                "isProxy": bool(row[11]),
                "tone": row[12],
            }
        )

    categories: List[Dict[str, Any]] = []
    for row in cat_rows:
        cid = row[0]
        categories.append(
            {
                "id": cid,
                "label": row[1],
                "shortDesc": row[2],
                "overlapNote": row[3],
                "isOverlapGroup": bool(row[4]),
                "sampleLabel": row[5],
                "sampleSize": int(row[6]),
                "impeachmentContext": {
                    "suspendedDays": int(row[7]),
                    "pendingProcedures": int(row[8]),
                    "deferredBills": int(row[9]),
                    "neutralNotice": row[10],
                },
                "metrics": metrics_by_cat.get(cid, []),
            }
        )

    return {
        "demoLabel": meta.get("demoLabel", DEMO_LABEL),
        "updatedAt": meta.get("updatedAt", ""),
        "methodologyNote": meta.get("methodologyNote", METHODOLOGY_NOTE),
        "overlapOverview": meta.get("overlapOverview", OVERLAP_OVERVIEW),
        "neutralityNote": meta.get("neutralityNote", NEUTRALITY_NOTE),
        "categories": categories,
    }
