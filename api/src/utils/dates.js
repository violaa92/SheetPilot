// Agli due date: lastUpdated + frequency. (Step 9 mein isay aur behtar karenge)
function computeNextDue(frequency, customDays, from = new Date()) {
  const d = new Date(from);
  switch (frequency) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      return d;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      return d;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      return d;
    case 'custom':
      if (customDays > 0) {
        d.setDate(d.getDate() + customDays);
        return d;
      }
      return null;
    default:
      return null;
  }
}

module.exports = { computeNextDue };