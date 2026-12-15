"""Fictional legislative indicator fixtures, separate from integrity scores."""
# Match the original demo identity before attaching invented observations.
RECORDS = [
    (1, '한서윤', '달빛나래당', 0, 18, 24),
    (2, '이도현', '별빛마루당', 1, 11, 20),
    (4, '윤지안', '달빛나래당', None, 12, 16),
    (6, '강수아', '푸른가람연합', 2, None, None),
    (8, '오나린', '별빛마루당', 0, 0, 8),
]
FACT_CHECKS = [(1, 2, 16), (2, 4, 20), (6, 1, 8), (8, 0, 10)]
def init_legislative(conn):
    conn.execute("""CREATE TABLE IF NOT EXISTS demo_legislative (
        person_id INTEGER PRIMARY KEY REFERENCES demo_people(id),
        criminal_count INTEGER CHECK (criminal_count IS NULL OR criminal_count >= 0),
        pledges_completed INTEGER,
        pledges_total INTEGER,
        as_of TEXT NOT NULL,
        CHECK ((pledges_completed IS NULL AND pledges_total IS NULL) OR (
            pledges_completed IS NOT NULL AND pledges_total IS NOT NULL AND
            pledges_total > 0 AND pledges_completed BETWEEN 0 AND pledges_total
        ))
    )""")
    conn.executemany("""INSERT OR IGNORE INTO demo_legislative
        (person_id, criminal_count, pledges_completed, pledges_total, as_of)
        SELECT id, ?, ?, ?, '2025-12-31' FROM demo_people
        WHERE id = ? AND name = ? AND party = ? AND role = '국회의원'
    """, [(criminal, complete, total, person_id, name, party)
          for person_id, name, party, criminal, complete, total in RECORDS])
    conn.execute("""CREATE TABLE IF NOT EXISTS demo_fact_checks (
        person_id INTEGER PRIMARY KEY REFERENCES demo_legislative(person_id),
        incorrect INTEGER NOT NULL,
        checked INTEGER NOT NULL CHECK (checked > 0),
        CHECK (incorrect BETWEEN 0 AND checked)
    )""")
    identities = {person_id: (name, party) for person_id, name, party, *_ in RECORDS}
    conn.executemany("""INSERT OR IGNORE INTO demo_fact_checks (person_id, incorrect, checked)
        SELECT l.person_id, ?, ? FROM demo_legislative l JOIN demo_people p ON p.id = l.person_id
        WHERE p.id = ? AND p.name = ? AND p.party = ? AND p.role = '국회의원'
    """, [(incorrect, checked, person_id, *identities[person_id])
          for person_id, incorrect, checked in FACT_CHECKS])
def legislative_record(row):
    if row['as_of'] is None:
        return None
    completed, total = row['pledges_completed'], row['pledges_total']
    incorrect, checked = row['incorrect'], row['checked']
    return {
        'criminalCount': row['criminal_count'],
        'pledges': {'completed': completed, 'total': total} if total is not None else None,
        'factChecks': {'incorrect': incorrect, 'checked': checked} if checked is not None else None,
        'asOf': row['as_of'],
    }
