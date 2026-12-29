/**
 * Inventory medal rows. Sorts a flat medals array to the rulebook order.
 * A payload that is already grouped keeps the server order.
 * Classic globals: ladderMedalRows, ladderMeltAsk.
 */

function ladderMedalRows(medals) {
  if (!Array.isArray(medals) || medals.length === 0) return [];
  if (isFlatMedals(medals)) return groupFlat(medals);
  return medals.map((medal) => rowFromGrouped(medal));
}

function ladderMeltAsk(row, count) {
  if (!row || !row.melt) return '';
  const weight = typeof row.weight === 'number' && row.weight > 0 ? row.weight : 1;
  const metal = metalWord(row.madeOf);
  if (row.melt.medalId) return `Melt this medal for ${weight} ${metal}?`;
  const max = typeof row.melt.count === 'number' && row.melt.count > 0 ? row.melt.count : 1;
  const chosen = typeof count === 'number' && count > 0 ? count : max;
  const n = chosen > max ? max : chosen;
  return `Melt ${n} for ${n * weight} ${metal}?`;
}

function isFlatMedals(medals) {
  return medals.every((medal) => {
    return medal && medal.source && typeof medal.source === 'object' && medal.source.type;
  });
}

function groupFlat(medals) {
  const singles = [];
  const finish = new Map();
  const copper = [];
  medals.forEach((medal, index) => {
    const source = medal.source;
    const made = medal.madeOf;
    if (made === 'Silver' && source.type === 'campaign') {
      const id = source.definitionId || '';
      const list = finish.get(id) || [];
      list.push({ medal, index });
      finish.set(id, list);
      return;
    }
    if (made === 'Copper' && source.type === 'match') {
      copper.push({ medal, index });
      return;
    }
    singles.push({ medal, index });
  });

  const rows = singles.map((item) => singleRow(item.medal, item.index, priorityOf(item.medal)));
  finish.forEach((list, definitionId) => {
    rows.push(stackRow(4, list, `campaign:${definitionId}`));
  });
  if (copper.length) rows.push(stackRow(5, copper, 'match:copper'));
  rows.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.newest !== b.newest) return b.newest - a.newest;
    return b.index - a.index;
  });
  return rows.map(publish);
}

function singleRow(medal, index, priority) {
  return {
    priority,
    newest: timeOf(medal),
    index,
    view: viewFromMedal(medal, 1),
    madeOf: medal.madeOf,
    weight: weightOf(medal),
    melt: medal.id ? { medalId: medal.id } : null
  };
}

function stackRow(priority, list, stack) {
  const newest = newestOf(list);
  const count = list.length;
  const medal = newest.medal;
  const grouped = count > 1;
  return {
    priority,
    newest: timeOf(medal),
    index: newest.index,
    view: viewFromMedal(medal, grouped ? count : 1),
    madeOf: medal.madeOf,
    weight: weightOf(medal),
    melt: grouped
      ? { stack, count }
      : (medal.id ? { medalId: medal.id } : null)
  };
}

function newestOf(list) {
  let best = list[0];
  for (let i = 1; i < list.length; i += 1) {
    const item = list[i];
    const time = timeOf(item.medal);
    const bestTime = timeOf(best.medal);
    if (time > bestTime || (time === bestTime && item.index > best.index)) best = item;
  }
  return best;
}

function rowFromGrouped(medal) {
  const type = medal && (medal.type || (medal.source && medal.source.type));
  const count = medal && typeof medal.count === 'number' && medal.count > 0 ? medal.count : 1;
  let melt = null;
  if (type === 'campaign' && medal.definitionId && count > 1) {
    melt = { stack: `campaign:${medal.definitionId}`, count };
  } else if (type === 'match' && count > 1) {
    melt = { stack: 'match:copper', count };
  } else if (medal && medal.id) {
    melt = { medalId: medal.id };
  } else if (medal && medal.medalId) {
    melt = { medalId: medal.medalId };
  }
  return {
    view: medal,
    madeOf: medal && medal.madeOf,
    weight: weightOf(medal),
    melt
  };
}

function publish(row) {
  return {
    view: row.view,
    madeOf: row.madeOf,
    weight: row.weight,
    melt: row.melt
  };
}

function viewFromMedal(medal, count) {
  const source = medal.source || {};
  const view = {
    type: source.type,
    madeOf: medal.madeOf
  };
  if (source.definitionId) view.definitionId = source.definitionId;
  if (source.periodKey) view.periodKey = source.periodKey;
  if (source.ladderId) view.ladderId = source.ladderId;
  if (source.metric) view.metric = source.metric;
  if (source.threshold != null) view.threshold = source.threshold;
  if (source.bracket) view.bracket = source.bracket;
  if ((source.type === 'campaign' || source.type === 'match') && count > 1) view.count = count;
  return view;
}

function priorityOf(medal) {
  const made = medal.madeOf;
  const type = medal.source && medal.source.type;
  if (made === 'Gold' && type === 'mastery') return 0;
  if (made === 'Gold' && type === 'ladder') return 1;
  if (made === 'Silver' && type === 'mastery') return 2;
  if (made === 'Silver' && type === 'ladder') return 3;
  return 6;
}

function timeOf(medal) {
  const time = medal && medal.createdTime;
  return typeof time === 'number' ? time : 0;
}

function weightOf(medal) {
  const weight = medal && medal.weight;
  return typeof weight === 'number' && weight > 0 ? weight : 1;
}

function metalWord(madeOf) {
  const text = String(madeOf || '');
  return text ? text.toLowerCase() : '';
}

this.ladderMedalRows = ladderMedalRows;
this.ladderMeltAsk = ladderMeltAsk;
