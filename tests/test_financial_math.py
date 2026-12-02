import unittest

from services.financial_math import effective_monthly_rate, sip_future_value
from services.portfolio import calculate_portfolio_metrics
from services.ai_advisor import _compute_sip_projection


class FinancialMathTests(unittest.TestCase):
    def test_monthly_rate_compounds_to_effective_annual_return(self):
        monthly_rate = effective_monthly_rate(12)
        self.assertAlmostEqual((1 + monthly_rate) ** 12 - 1, 0.12)

    def test_sip_projection_uses_effective_annual_return(self):
        monthly_rate = effective_monthly_rate(12)
        expected = 1000 * (
            ((1 + monthly_rate) ** 12 - 1) / monthly_rate
        ) * (1 + monthly_rate)
        self.assertAlmostEqual(sip_future_value(1000, 12, 12), expected)

    def test_sip_projection_handles_zero_and_negative_returns(self):
        self.assertEqual(sip_future_value(1000, 12, 0), 12000)
        self.assertGreater(sip_future_value(1000, 12, -12), 0)

    def test_portfolio_projection_uses_same_rate_conversion(self):
        result = calculate_portfolio_metrics(
            funds=[{"code": "1"}],
            allocation={"1": 100},
            investment_details={
                "sip_amount": 1000,
                "lumpsum_amount": 0,
                "horizon": 1,
                "expected_return": 12,
            },
        )
        self.assertEqual(result["status"], "success")
        self.assertAlmostEqual(
            result["projection"]["projected_value"],
            round(sip_future_value(1000, 12, 12), 2),
        )

    def test_rates_below_total_loss_are_rejected(self):
        with self.assertRaises(ValueError):
            effective_monthly_rate(-100)

    def test_ai_projection_uses_shared_sip_calculation(self):
        result = _compute_sip_projection(1000, 1, 12)
        self.assertEqual(result["future_value"], round(sip_future_value(1000, 12, 12), 2))


if __name__ == "__main__":
    unittest.main()
