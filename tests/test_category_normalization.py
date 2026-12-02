import unittest

from core.extensions import normalize_scheme_category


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


if __name__ == "__main__":
    unittest.main()
