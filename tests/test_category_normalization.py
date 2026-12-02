import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from core.extensions import normalize_scheme_category
from services.market_data import get_all_schemes_list


class CategoryNormalizationTests(unittest.TestCase):
    def test_overnight_schemes_have_distinct_category(self):
        self.assertEqual(
            normalize_scheme_category("Debt Scheme", "Overnight Fund - Direct Plan - Growth"),
            "Overnight",
        )

    def test_liquid_schemes_remain_in_liquid_category(self):
        self.assertEqual(
            normalize_scheme_category("Debt Scheme", "Liquid Fund - Direct Plan - Growth"),
            "Liquid",
        )

    def test_overnight_classification_precedes_etf_and_liquid_labels(self):
        self.assertEqual(
            normalize_scheme_category("ETF", "Liquid Overnight ETF"),
            "Overnight",
        )

    def test_cached_overnight_schemes_are_reclassified(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            schemes_path = Path(temp_dir) / "active_funds.json"
            schemes_path.write_text(
                json.dumps([
                    {
                        "code": "12345",
                        "name": "Example Overnight Fund - Direct Plan - Growth",
                        "category": "Liquid",
                    },
                    {
                        "code": "12346",
                        "name": "Example Liquid Fund - Direct Plan - Growth",
                        "category": "Liquid",
                    },
                ]),
                encoding="utf-8",
            )

            with patch("services.market_data.get_data_path", return_value=str(schemes_path)):
                schemes = get_all_schemes_list()

        self.assertEqual([scheme["category"] for scheme in schemes], ["Overnight", "Liquid"])


if __name__ == "__main__":
    unittest.main()
