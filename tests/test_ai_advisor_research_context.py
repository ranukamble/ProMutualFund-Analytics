import unittest
from unittest.mock import patch

from services.ai_advisor import build_mf_research_context, build_research_fallback_response


class AIAdvisorResearchContextTests(unittest.TestCase):
    def test_comparison_maps_market_data_service_fields(self):
        schemes = [
            {"code": "100001", "name": "Alpha Direct Growth"},
            {"code": "100002", "name": "Beta Direct Growth"},
        ]

        def quote_and_metrics(code):
            return (
                {
                    "quote": {
                        "scheme_name": f"Fund {code}",
                        "nav": "25.50",
                        "last_updated": "01-Dec-2026",
                    },
                    "details": {
                        "meta": {
                            "fund_house": f"AMC {code}",
                            "scheme_category": "Equity",
                        }
                    },
                },
                {
                    "return_1yr": 8.2,
                    "return_3yr": 12.3,
                    "return_5yr": 14.5,
                    "volatility": 10.1,
                    "sharpe_ratio": 0.81,
                    "sortino_ratio": 1.05,
                    "beta": 0.92,
                    "alpha": 1.4,
                    "max_drawdown": 5.6,
                },
            )

        with (
            patch("services.ai_advisor._find_matching_schemes", return_value=schemes),
            patch("services.ai_advisor._safe_quote_and_metrics", side_effect=quote_and_metrics),
            patch("services.analytics.compare_funds_metrics", return_value=([], None)),
        ):
            context = build_mf_research_context("Compare Alpha Fund vs Beta Fund")

        first_fund = context["matched_funds"][0]
        self.assertEqual(first_fund["amc"], "AMC 100001")
        self.assertEqual(first_fund["category"], "Equity")
        self.assertEqual(first_fund["cagr_1y"], 8.2)
        self.assertEqual(first_fund["cagr_3y"], 12.3)
        self.assertEqual(first_fund["cagr_5y"], 14.5)
        self.assertEqual(first_fund["std_dev"], 10.1)

        response = build_research_fallback_response("Compare Alpha Fund vs Beta Fund", context)
        for value in ("AMC 100001", "Equity", "8.2%", "12.3%", "14.5%", "10.1%"):
            self.assertIn(value, response)
        self.assertNotIn("Unavailable", response)


if __name__ == "__main__":
    unittest.main()
