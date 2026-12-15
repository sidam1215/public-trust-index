"""Run from the project root with: python -m unittest backend.test_main"""
import os
import tempfile
import unittest
from contextlib import closing
from datetime import datetime
from fastapi import HTTPException
from backend import main
class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.original_db_path = main.DB_PATH
        main.DB_PATH = os.path.join(self.directory.name, "test.db")
        main.init_db()
    def tearDown(self):
        main.DB_PATH = self.original_db_path
        self.directory.cleanup()
    def test_seed_contract_and_independent_indicators(self):
        result = main.dashboard()
        self.assertEqual(set(result), {"people", "updatedAt", "source", "methodology", "governance"})
        self.assertEqual(len(result["people"]), 9)
        self.assertIn("가상", result["source"])
        self.assertIn("가상", result["methodology"])
        self.assertIsNotNone(datetime.fromisoformat(result["updatedAt"].replace("Z", "+00:00")).tzinfo)
        self.assertEqual([p["history"][-1]["integrity"] for p in result["people"][:3]], [92, 88, 85])
        self.assertEqual([p["tone"] for p in result["people"]], ["blue", "purple", "teal", "amber", "blue", "purple", "teal", "amber", "blue"])
        self.assertGreaterEqual(len({p["party"] for p in result["people"]}), 3)
        for person in result["people"]:
            self.assertEqual(len(person["history"]), 20)
            self.assertEqual((person["history"][0]["year"], person["history"][0]["quarter"]), (2021, 1))
            self.assertEqual((person["history"][-1]["year"], person["history"][-1]["quarter"]), (2025, 4))
            for point in person["history"]:
                self.assertTrue(0 <= point["integrity"] <= 100)
                self.assertTrue(0 <= point["corruption"] <= 100)
        latest = result["people"][1]["history"][-1]
        self.assertNotEqual(latest["corruption"], 100 - latest["integrity"])
    def test_filters_and_years(self):
        person = main.dashboard(name="서윤", region="서울", party="달빛나래당", role="국회의원", years=2)["people"]
        self.assertEqual(len(person), 1)
        self.assertEqual(person[0]["name"], "한서윤")
        self.assertEqual(len(person[0]["history"]), 8)
        self.assertEqual(person[0]["history"][0]["year"], 2024)
        self.assertEqual(main.dashboard(name="서윤", region="부산")["people"], [])
        self.assertEqual(main.dashboard(name="%")["people"], [])
        with self.assertRaises(HTTPException) as exc:
            main.dashboard(years=0)
        self.assertEqual(exc.exception.status_code, 422)
    def test_detail_and_stable_update_time(self):
        first = main.dashboard()
        main.init_db()
        self.assertEqual(first["updatedAt"], main.dashboard()["updatedAt"])
        self.assertEqual(main.person_detail(1), first["people"][0])
        self.assertEqual(len(main.person_detail(1, years=1)["history"]), 4)
        with self.assertRaises(HTTPException) as exc:
            main.person_detail(999)
        self.assertEqual(exc.exception.status_code, 404)
        self.assertEqual(main.health(), {"ok": True})
    def test_legislative_indicators_distinguish_zero_and_missing(self):
        lawmakers = main.dashboard(role="국회의원")["people"]
        by_id = {p["id"]: p["legislative"] for p in lawmakers}
        self.assertEqual(by_id[1], {
            "criminalCount": 0, "pledges": {"completed": 18, "total": 24},
            "factChecks": {"incorrect": 2, "checked": 16}, "asOf": "2025-12-31"
        })
        self.assertIsNone(by_id[4]["criminalCount"])
        self.assertIsNone(by_id[4]["factChecks"])
        self.assertIsNone(by_id[6]["pledges"])
        self.assertEqual(by_id[8]["pledges"]["completed"], 0)
        self.assertEqual(by_id[8]["factChecks"]["incorrect"], 0)
        self.assertNotIn("legislative", main.person_detail(3))
        self.assertEqual(main.person_detail(1)["legislative"], by_id[1])
    def test_additive_seed_preserves_existing_rows(self):
        with closing(main.get_db()) as conn, conn:
            conn.execute("UPDATE demo_legislative SET criminal_count = 3 WHERE person_id = 1")
            conn.execute("DELETE FROM demo_legislative WHERE person_id = 4")
        self.assertIsNone(main.person_detail(4)["legislative"])
        main.init_db()
        self.assertEqual(main.person_detail(1)["legislative"]["criminalCount"], 3)
        self.assertIsNotNone(main.person_detail(4)["legislative"])

    def test_governance_ratios_and_scope(self):
        groups = main.dashboard()["governance"]["categories"]
        self.assertEqual([group["id"] for group in groups], ["ruling", "opposition", "proportional"])
        self.assertEqual([group["isOverlapGroup"] for group in groups], [False, False, True])
        for group in groups:
            self.assertEqual({m["domain"] for m in group["metrics"]}, {
                "checks", "alignment", "budget", "impeachment"
            })
            for metric in group["metrics"]:
                self.assertLessEqual(metric["numerator"], metric["denominator"])
                self.assertAlmostEqual(metric["ratioPercent"], round(100 * metric["numerator"] / metric["denominator"], 1))
        self.assertEqual(main.dashboard(name="없는인물")["governance"]["categories"], groups)
if __name__ == "__main__":
    unittest.main()
