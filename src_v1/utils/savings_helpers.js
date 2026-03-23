const { SavingFrequency } = require("../enums/eunms_permission");

/**
 * Per-release slice of the monthly budget (e.g. daily → monthlyTarget / 30).
 */
function perPeriodAmountFromMonthly(monthlyTarget, frequency, customDays) {
  const m = Number(monthlyTarget);
  if (!Number.isFinite(m) || m <= 0) return 0;

  let divisor = 1;
  switch (frequency) {
    case SavingFrequency.DAILY:
      divisor = 30;
      break;
    case SavingFrequency.WEEKLY:
      divisor = 4.345;
      break;
    case SavingFrequency.BI_WEEKLY:
      divisor = 2;
      break;
    case SavingFrequency.MONTHLY:
      divisor = 1;
      break;
    case SavingFrequency.YEARLY:
      divisor = 12;
      break;
    case SavingFrequency.CUSTOM: {
      const d = Number(customDays);
      const days = Number.isFinite(d) && d > 0 ? d : 30;
      divisor = 30 / days;
      break;
    }
    default:
      divisor = 30;
  }

  const raw = m / divisor;
  return Math.round(raw * 100) / 100;
}

function parseReleaseTimeParts(releaseTimeOfDay) {
  if (!releaseTimeOfDay || typeof releaseTimeOfDay !== "string") {
    return [9, 0, 0];
  }
  const parts = releaseTimeOfDay.split(":");
  return [Number(parts[0]) || 0, Number(parts[1]) || 0, Number(parts[2]) || 0];
}

/**
 * Roll `nextReleaseAt` forward by `frequency` until it is strictly after `now`
 * (same step rules as category create).
 */
function advanceNextReleaseUntilFuture(categoryLike) {
  const frequency = categoryLike.frequency;
  const customDays = categoryLike.customDays;
  const [h, m, s] = parseReleaseTimeParts(categoryLike.releaseTimeOfDay);
  let next = new Date(categoryLike.nextReleaseAt);
  if (Number.isNaN(next.getTime())) {
    next = new Date();
  }
  const now = new Date();
  let guard = 0;
  while (next <= now && guard < 10000) {
    guard++;
    switch (frequency) {
      case SavingFrequency.DAILY:
        next.setDate(next.getDate() + 1);
        break;
      case SavingFrequency.WEEKLY:
        next.setDate(next.getDate() + 7);
        break;
      case SavingFrequency.BI_WEEKLY:
        next.setDate(next.getDate() + 14);
        break;
      case SavingFrequency.MONTHLY:
        next.setMonth(next.getMonth() + 1);
        break;
      case SavingFrequency.YEARLY:
        next.setFullYear(next.getFullYear() + 1);
        break;
      case SavingFrequency.CUSTOM: {
        const days = Number(customDays) || 30;
        next.setDate(next.getDate() + days);
        break;
      }
      default:
        next.setDate(next.getDate() + 1);
    }
    next.setHours(h, m, s, 0);
  }
  return next;
}

module.exports = {
  perPeriodAmountFromMonthly,
  advanceNextReleaseUntilFuture,
};
