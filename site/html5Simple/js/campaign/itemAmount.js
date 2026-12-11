/**
 * Size of the campaign stock amount tables.
 * Gestures (`rows`) are two rows and enough columns for the cap.
 * Effects (`columns`) are two columns and enough rows for the cap.
 * The pixel box still fits `count` tables on the row after the icon
 * and the amount number. Height stays inside the row. Classic global:
 * CampaignItemAmount.
 */
const CampaignItemAmount = {
  ROWS: 2,
  COLUMNS: 2,
  CAP: 64,

  grid(cap, layout) {
    const wanted = Math.max(1, Math.min(this.CAP, whole(cap) || 1));
    if (layout === 'columns') {
      const columns = this.COLUMNS;
      let rows = Math.ceil(wanted / columns);
      if (columns * rows > this.CAP) {
        rows = Math.floor(this.CAP / columns);
      }
      return {
        columns: columns,
        rows: rows,
        maxAmount: columns * rows
      };
    }
    let columns = Math.ceil(wanted / this.ROWS);
    if (columns * this.ROWS > this.CAP) {
      columns = Math.floor(this.CAP / this.ROWS);
    }
    return {
      columns: columns,
      rows: this.ROWS,
      maxAmount: columns * this.ROWS
    };
  },

  box(rowWidth, rowHeight, icon, numberWidth, count, maxHeight) {
    const n = Math.max(1, whole(count) || 1);
    const left = 4;
    const right = 4;
    const pad = 6;
    const iconGap = 2;
    const tableGap = 3;
    const fixed = left + right
      + n * (icon + iconGap + numberWidth + tableGap)
      + Math.max(0, n - 1) * pad;
    const width = Math.floor((Math.max(0, rowWidth) - fixed) / n);
    const limit = typeof maxHeight === 'number' && maxHeight > 0 ? maxHeight : 22;
    const inner = Math.max(14, (rowHeight || 0) - 10);
    const height = Math.min(limit, inner, Math.max(8, rowHeight || inner));
    return {
      width: Math.max(8, width),
      height: height
    };
  }
};

function whole(value) {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
  return n > 0 ? n : 0;
}

this.CampaignItemAmount = CampaignItemAmount;
