"""Shared financial projection calculations."""


def effective_monthly_rate(annual_rate_pct):
    """Convert an effective annual return into its equivalent monthly rate."""
    annual_growth = 1 + float(annual_rate_pct) / 100
    if annual_growth <= 0:
        raise ValueError("Annual return must be greater than -100%.")
    return annual_growth ** (1 / 12) - 1


def sip_future_value(monthly_amount, months, annual_rate_pct):
    """Calculate SIP future value with installments invested at each month's start."""
    amount = float(monthly_amount)
    periods = int(months)
    if periods <= 0 or amount == 0:
        return 0.0

    monthly_rate = effective_monthly_rate(annual_rate_pct)
    if monthly_rate == 0:
        return amount * periods
    return amount * (
        ((1 + monthly_rate) ** periods - 1) / monthly_rate
    ) * (1 + monthly_rate)
