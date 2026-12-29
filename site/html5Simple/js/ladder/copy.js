/**
 * Ladder sentences. Classic global: LadderCopy.
 * Remaining time is milliseconds. A period key is only a label.
 */
const LadderCopy = {
  countdown(remainingMs) {
    return countdown(remainingMs);
  },

  periodLabel(periodKey) {
    return periodLabel(periodKey);
  },

  standing(standing) {
    return standingLine(standing);
  },

  chase(chase, remainingMs) {
    return chaseLine(chase, remainingMs);
  },

  activity(activity) {
    return activityLine(activity);
  },

  coinLines(coins) {
    return coinLines(coins);
  },

  victoryLines(notice) {
    return victoryLines(notice);
  },

  leaveSheet(coins) {
    return ['Left. No score.'].concat(coinLines(coins));
  },

  recordLine(record) {
    return recordLine(record);
  },

  recordsBlurb(period) {
    return recordsBlurb(period);
  },

  chapterWeekly(weekly, remainingMs) {
    return chapterWeekly(weekly, remainingMs);
  },

  medalSentence(medal) {
    return medalSentence(medal);
  },

  medalShort(medal) {
    return medalShort(medal);
  },

  historyLine(row) {
    return historyLine(row);
  },

  historyView(row) {
    return historyView(row);
  },

  historyBlurb() {
    return 'Closed ladders, newest first. The small line is the period. Your place is beside it. A gold picture is the top 10% medal. A silver picture is the top 50% medal. No picture means that close paid no medal.';
  },

  emptyBoard() {
    return 'No finishes yet';
  },

  boardPlace(view) {
    return boardPlace(view);
  }
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const DOT = ' · ';
const METRIC_RANK = { time: 0, score: 1, silver: 2, copper: 3 };
const METAL_RANK = { gold: 0, silver: 1, copper: 2 };

function countdown(remainingMs) {
  let ms = Number(remainingMs);
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  ms = Math.floor(ms);
  if (ms < HOUR) return `resets in ${Math.floor(ms / MINUTE)}m`;
  if (ms < DAY) {
    const hours = Math.floor(ms / HOUR);
    const minutes = Math.floor((ms % HOUR) / MINUTE);
    return minutes === 0 ? `resets in ${hours}h` : `resets in ${hours}h ${minutes}m`;
  }
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  return hours === 0 ? `resets in ${days}d` : `resets in ${days}d ${hours}h`;
}

function periodLabel(periodKey) {
  const key = String(periodKey || '');
  const week = /^(\d{4})-W(\d{1,2})$/i.exec(key);
  if (week) return `Week ${Number(week[2])} ${week[1]}`;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (day) {
    const month = MONTHS[Number(day[2]) - 1];
    if (!month) return key;
    return `${Number(day[3])} ${month} ${day[1]}`;
  }
  const season = /^(\d{4})-Q([1-4])$/i.exec(key);
  if (season) return `Season ${Number(season[2])} ${season[1]}`;
  return key;
}

function standingLine(standing) {
  if (standing == null) return null;
  const metric = standingMetric(standing);
  const percent = standing.topPercent;
  let line;
  if (metric === 'campaigns') {
    line = `Top ${percent}%${DOT}${campaignsWhen(standing.period)}${DOT}campaigns`;
  } else if (metric === 'silver') {
    line = `Top ${percent}%${DOT}${scoreWhen(standing.period)} silver`;
  } else {
    line = `Top ${percent}%${DOT}${scoreWhen(standing.period)} score`;
  }
  const chapter = standingChapter(standing);
  if (chapter) line += `${DOT}${chapter}`;
  return line;
}

function standingMetric(standing) {
  if (standing.metric === 'campaigns' || standing.metric === 'silver' || standing.metric === 'score') {
    return standing.metric;
  }
  const id = standing.boardId || standing.ladderId || '';
  if (id.indexOf('campaigns') === 0) return 'campaigns';
  if (id.indexOf('silver') === 0) return 'silver';
  return 'score';
}

function scoreWhen(period) {
  if (period === 'day') return 'day';
  if (period === 'week') return 'week';
  return 'season';
}

function campaignsWhen(period) {
  if (period === 'week') return 'this week';
  if (period === 'season') return 'this season';
  return 'today';
}

function standingChapter(standing) {
  if (standing.title) return standing.title;
  if (standing.definitionId) return standing.definitionId;
  return parseLadderId(standing.boardId || standing.ladderId || '').definitionId || '';
}

function chaseLine(chase, remainingMs) {
  const tail = countdown(remainingMs);
  const period = chase && chase.period;
  if (!chase || chase.kind === 'empty' || !chase.kind) {
    return `Play a chapter${DOT}${emptyClock(period)} ${tail}`;
  }
  const when = chaseWhen(period);
  if (chase.kind === 'ahead') {
    if (chase.gap == null) return `Leading ${when}${DOT}${tail}`;
    return `Leading ${when} by ${chase.gap}${DOT}${tail}`;
  }
  if (chase.kind === 'bracket') {
    return `${countWord(chase.gap, 'point', 'points')} to top ${bracketNumber(chase.bracket)}% ${when}${DOT}${tail}`;
  }
  return `${countWord(chase.gap, 'point', 'points')} to 1st ${when}${DOT}${tail}`;
}

function chaseWhen(period) {
  if (period === 'day') return 'today';
  if (period === 'season') return 'this season';
  return 'this week';
}

function emptyClock(period) {
  if (period === 'day') return 'today';
  if (period === 'season') return 'season';
  return 'week';
}

function bracketNumber(bracket) {
  if (bracket === 'top10' || bracket === 10) return 10;
  if (bracket === 'top50' || bracket === 50) return 50;
  if (typeof bracket === 'number') return bracket;
  const match = /(\d+)/.exec(String(bracket == null ? '' : bracket));
  return match ? Number(match[1]) : bracket;
}

function activityLine(activity) {
  if (!activity) return '';
  const count = typeof activity.count === 'number' ? activity.count : 0;
  let line = `${countWord(count, 'campaign', 'campaigns')} today`;
  if (count > 0 && activity.topPercent != null) {
    line += `${DOT}top ${activity.topPercent}%`;
    if (activity.tied) line += ', tied';
  }
  return line;
}

function coinLines(coins) {
  if (!coins) return [];
  const lines = [];
  if (typeof coins.silver === 'number' && coins.silver > 0) lines.push(`${coins.silver} silver added`);
  if (typeof coins.gold === 'number' && coins.gold > 0) lines.push(`${coins.gold} gold added`);
  return lines;
}

function victoryLines(notice) {
  if (!notice) return [];
  const lines = [];
  const mastery = bestMastery(notice.mastery);
  if (mastery) {
    const line = masteryLine(mastery);
    if (line) lines.push(line);
  }
  if (lines.length < 2) {
    const record = bestRecord(notice.records, mastery);
    if (record) {
      const line = personalBest(record);
      if (line) lines.push(line);
    }
  }
  if (lines.length < 2) {
    const weekly = weeklyLine(notice.weekly);
    if (weekly) lines.push(weekly);
  }
  return lines;
}

function bestMastery(list) {
  const rows = asList(list).filter(row => row && row.metric);
  if (!rows.length) return null;
  rows.sort((a, b) => {
    const metal = rankOf(METAL_RANK, a.madeOf) - rankOf(METAL_RANK, b.madeOf);
    if (metal) return metal;
    return rankOf(METRIC_RANK, a.metric) - rankOf(METRIC_RANK, b.metric);
  });
  return rows[0];
}

function bestRecord(list, mastery) {
  const skip = mastery ? mastery.metric : '';
  const rows = asList(list).filter(row => {
    return row && row.metric && row.value != null && row.metric !== skip;
  });
  if (!rows.length) return null;
  rows.sort((a, b) => rankOf(METRIC_RANK, a.metric) - rankOf(METRIC_RANK, b.metric));
  return rows[0];
}

function masteryLine(mastery) {
  const metal = metalName(mastery.madeOf);
  const n = mastery.threshold;
  if (mastery.metric === 'time') return `${metal} mastery${DOT}${countWord(n, 'turn', 'turns')}`;
  if (mastery.metric === 'score') return `${metal} mastery${DOT}score ${n}`;
  if (mastery.metric === 'silver') return `${metal} mastery${DOT}${n} silver`;
  if (mastery.metric === 'copper') return `${metal} mastery${DOT}${n} copper`;
  return '';
}

function personalBest(record) {
  const body = bestBody(record);
  if (!body) return '';
  if (String(record.held || '').toLowerCase() === 'gold') {
    return `New personal best: ${body}, gold held`;
  }
  if (typeof record.gap === 'number') {
    return `New personal best: ${body}, ${gapBody(record)}`;
  }
  return `New personal best: ${body}`;
}

function bestBody(record) {
  if (record.metric === 'time') return countWord(record.value, 'turn', 'turns');
  if (record.metric === 'score') return countWord(record.value, 'point', 'points');
  if (record.metric === 'silver') return `${record.value} silver`;
  if (record.metric === 'copper') return `${record.value} copper`;
  return '';
}

function gapBody(record) {
  const metal = String(record.madeOf || 'gold').toLowerCase();
  if (record.metric === 'time') return `${countWord(record.gap, 'turn', 'turns')} from ${metal}`;
  if (record.metric === 'score') return `${countWord(record.gap, 'point', 'points')} from ${metal}`;
  if (record.metric === 'silver') return `${record.gap} silver from ${metal}`;
  if (record.metric === 'copper') return `${record.gap} copper from ${metal}`;
  return `${record.gap} from ${metal}`;
}

function weeklyLine(weekly) {
  if (!weekly || weekly.after == null) return '';
  const after = asInt(weekly.after);
  if (after == null) return '';
  const before = asInt(weekly.before);
  if (before == null) return `Weekly score: top ${after}%`;
  if (before === after) return '';
  return `Weekly score: top ${before}% → top ${after}%`;
}

function asInt(value) {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.trunc(number);
}

function recordsBlurb(period) {
  const when = period === 'day' ? 'today' : period === 'week' ? 'this week' : 'this season';
  return `Your best, then ${when}. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.`;
}

function recordLine(record) {
  if (!record) return '';
  const parts = [metricLabel(record.metric)];
  if (record.you != null) parts.push(`you ${record.you}`);
  const board = boardPhrase(record);
  if (board) parts.push(board);
  const prize = prizePhrase(record);
  if (prize) parts.push(prize);
  return parts.join(DOT);
}

function metricLabel(metric) {
  if (metric === 'time') return 'Time';
  if (metric === 'score') return 'Score';
  if (metric === 'silver') return 'Silver';
  if (metric === 'copper') return 'Copper';
  return metric ? String(metric) : '';
}

function boardPhrase(record) {
  if (record.seasonBest == null) return '';
  const tied = record.tied ? ', tied' : '';
  return `${boardLabel(record)} ${record.seasonBest}${tied}`;
}

function boardLabel(record) {
  const period = record.period || 'season';
  if (record.scope === 'period') {
    if (period === 'day') return 'today';
    if (period === 'week') return 'this week';
    return 'this season';
  }
  if (period === 'day') return 'today';
  if (period === 'week') return 'this week';
  return 'season best';
}

function prizePhrase(record) {
  if (String(record.held || '').toLowerCase() === 'gold') return 'gold held';
  if (record.goldAt == null) return '';
  return `gold at ${record.goldAt}`;
}

function chapterWeekly(weekly, remainingMs) {
  const tail = countdown(remainingMs);
  if (!weekly || weekly.topPercent == null) {
    return `This week${DOT}no score yet${DOT}${tail}`;
  }
  let percent = `top ${weekly.topPercent}%`;
  if (weekly.tied) percent += ', tied';
  const parts = ['This week', percent];
  if (weekly.rank != null && weekly.n != null) parts.push(`${ordinal(weekly.rank)} of ${weekly.n}`);
  parts.push(tail);
  return parts.join(DOT);
}

function medalSentence(medal) {
  const view = flattenMedal(medal);
  if (!view) return '';
  if (view.type === 'ladder') return ladderSentence(view);
  if (view.type === 'mastery') return masterySentence(view);
  if (view.type === 'campaign') return `${metalName(view.madeOf)}: finished ${chapterTitle(view)}`;
  if (view.type === 'match') return `${metalName(view.madeOf)}: played a battle`;
  return '';
}

function medalShort(medal) {
  const view = flattenMedal(medal);
  if (!view) return '';
  if (view.type === 'ladder') return ladderShort(view);
  if (view.type === 'mastery') return masteryShort(view);
  if (view.type === 'campaign') return stackShort(view, chapterTitle(view));
  if (view.type === 'match') return stackShort(view, 'played');
  return '';
}

function ladderSentence(medal) {
  const metal = metalName(medal.madeOf);
  const percent = paidPercent(medal);
  const adj = clockAdjective(clockOf(medal));
  const board = boardWord(boardMetric(medal));
  const when = periodLabel(medal.periodKey);
  const head = percent == null
    ? `${metal}: ${adj} ${board}`
    : `${metal}: Top ${percent}% ${adj} ${board}`;
  if (isChapterLadder(medal)) return `${head}, ${chapterTitle(medal)}, ${when}`;
  return `${head}, ${when}`;
}

function ladderShort(medal) {
  const metal = metalName(medal.madeOf);
  const when = shortPeriod(medal.periodKey);
  if (isChapterLadder(medal)) return `${metal}${DOT}${when}${DOT}${chapterTitle(medal)}`;
  return `${metal}${DOT}${when}${DOT}${boardWord(boardMetric(medal))}`;
}

function masterySentence(medal) {
  const metal = metalName(medal.madeOf);
  const title = chapterTitle(medal);
  const n = medal.threshold;
  if (medal.metric === 'time') return `${metal}: ${title} in ${countWord(n, 'turn', 'turns')} or fewer`;
  if (medal.metric === 'score') return `${metal}: ${title} score ${n} or more`;
  if (medal.metric === 'silver') return `${metal}: ${title} silver ${n} or more`;
  if (medal.metric === 'copper') return `${metal}: ${title} copper ${n} or more`;
  return `${metal}: ${title}`;
}

function masteryShort(medal) {
  const metal = metalName(medal.madeOf);
  const title = chapterTitle(medal);
  const n = medal.threshold;
  let bar = String(n);
  if (medal.metric === 'time') bar = countWord(n, 'turn', 'turns');
  else if (medal.metric === 'score') bar = `score ${n}`;
  else if (medal.metric === 'silver') bar = `${n} silver`;
  else if (medal.metric === 'copper') bar = `${n} copper`;
  return `${metal}${DOT}${title}${DOT}${bar}`;
}

function stackShort(medal, name) {
  const metal = metalName(medal.madeOf);
  if (typeof medal.count === 'number' && medal.count > 0) {
    return `${metal}${DOT}${name} × ${medal.count}`;
  }
  return `${metal}${DOT}${name}`;
}

function historyLine(row) {
  if (!row) return '';
  const metric = parseLadderId(row.ladderId || '').metric || row.metric || 'score';
  const parts = [historyPeriod(row.periodKey)];
  parts.push(metric === 'campaigns' ? 'campaigns' : metric === 'silver' ? 'silver' : 'score');
  if (row.rank != null && row.n != null) parts.push(`${ordinal(row.rank)} of ${row.n}`);
  if (row.topPercent != null) parts.push(`top ${row.topPercent}%`);
  const medal = bracketMedal(row.bracket);
  if (medal) parts.push(medal);
  return parts.join(DOT);
}

function historyView(row) {
  if (!row) return { date: '', scoreText: '', parts: [] };
  const parsed = parseLadderId(row.ladderId || '');
  const metric = parsed.metric || row.metric || 'score';
  const place = [];
  if (row.rank != null && row.n != null) place.push(`${ordinal(row.rank)} of ${row.n}`);
  if (row.topPercent != null) place.push(`top ${row.topPercent}%`);
  const parts = [];
  if (metric === 'silver') parts.push({ resource: 'silver', word: 'silver' });
  else if (metric === 'campaigns') parts.push({ word: 'campaigns' });
  else parts.push({ word: 'score' });
  if (parsed.scope === 'chapter') {
    const title = chapterTitle({ ladderId: row.ladderId, definitionId: parsed.definitionId });
    if (title) parts.push({ word: title });
  } else if (parsed.scope) {
    parts.push({ word: parsed.scope });
  }
  if (row.bracket === 'top10') parts.push({ resource: 'gold', role: 'medal', word: 'Gold' });
  else if (row.bracket === 'top50') parts.push({ resource: 'silver', role: 'medal', word: 'Silver' });
  return {
    date: historyPeriod(row.periodKey),
    scoreText: place.join(DOT),
    parts: parts,
    detail: historyDetail(row, parsed, metric)
  };
}

function historyDetail(row, parsed, metric) {
  const clock = clockOf({ ladderId: row.ladderId, periodKey: row.periodKey, period: parsed.period });
  const where = parsed.scope === 'chapter'
    ? chapterTitle({ ladderId: row.ladderId, definitionId: parsed.definitionId })
    : (parsed.scope || 'global');
  const board = metric === 'campaigns' ? 'campaigns' : metric === 'silver' ? 'silver' : 'score';
  let line = `${clockAdjective(clock)} ${where} ${board} closed`;
  if (row.rank != null && row.n != null) {
    line += `. ${ordinal(row.rank)} of ${row.n}`;
    if (row.topPercent != null) line += `, top ${row.topPercent}%`;
  }
  line += `. ${historyMedalSentence(row)}`;
  return line;
}

function historyMedalSentence(row) {
  if (row.bracket === 'top10') return 'Gold medal for the top 10%.';
  if (row.bracket === 'top50') return 'Silver medal for the top 50%.';
  const n = Number(row.n);
  if (Number.isFinite(n) && n < 10) return 'No medal. Fewer than 10 players.';
  return 'No medal. Outside the top 50%.';
}

function historyPeriod(periodKey) {
  const week = /^(\d{4})-W(\d{1,2})$/i.exec(String(periodKey || ''));
  if (week) return `Week ${Number(week[2])}`;
  return periodLabel(periodKey);
}

function shortPeriod(periodKey) {
  const key = String(periodKey || '');
  const week = /^(\d{4})-W(\d{1,2})$/i.exec(key);
  if (week) return `Week ${Number(week[2])}`;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (day) {
    const month = MONTHS[Number(day[2]) - 1];
    if (month) return `${Number(day[3])} ${month}`;
  }
  const season = /^(\d{4})-Q([1-4])$/i.exec(key);
  if (season) return `Season ${Number(season[2])}`;
  return periodLabel(key);
}

function boardPlace(view) {
  if (!view || view.rank == null || view.n == null) return '';
  const tied = view.tied ? ', tied' : '';
  const place = `${ordinal(view.rank)} of ${view.n}${tied}`;
  if (view.topPercent == null) return place;
  return `${place}${DOT}top ${view.topPercent}%`;
}

function ordinal(n) {
  const value = Math.trunc(Number(n));
  const abs = Math.abs(value);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (mod10 === 1) suffix = 'st';
    else if (mod10 === 2) suffix = 'nd';
    else if (mod10 === 3) suffix = 'rd';
  }
  return `${value}${suffix}`;
}

function flattenMedal(medal) {
  if (!medal || typeof medal !== 'object') return null;
  const source = medal.source && typeof medal.source === 'object' ? medal.source : {};
  function pick(key) {
    if (medal[key] != null && medal[key] !== '') return medal[key];
    if (source[key] != null && source[key] !== '') return source[key];
    return null;
  }
  return {
    type: pick('type'),
    madeOf: pick('madeOf'),
    title: pick('title'),
    definitionId: pick('definitionId'),
    periodKey: pick('periodKey'),
    ladderId: pick('ladderId'),
    boardId: pick('boardId'),
    bracket: pick('bracket'),
    metric: pick('metric'),
    threshold: pick('threshold'),
    count: pick('count'),
    period: pick('period')
  };
}

function chapterTitle(medal) {
  if (medal.title) return medal.title;
  const id = medal.definitionId || parseLadderId(medal.ladderId || medal.boardId || '').definitionId || '';
  if (id === 'chapter-i') return 'Chapter I';
  return id;
}

function isChapterLadder(medal) {
  if (medal.definitionId) return true;
  return parseLadderId(medal.ladderId || medal.boardId || '').scope === 'chapter';
}

function clockOf(medal) {
  if (medal.period === 'day' || medal.period === 'week' || medal.period === 'season') return medal.period;
  const parsed = parseLadderId(medal.ladderId || '');
  if (parsed.period === 'day' || parsed.period === 'week' || parsed.period === 'season') return parsed.period;
  const key = String(medal.periodKey || '');
  if (/^\d{4}-W\d{1,2}$/i.test(key)) return 'week';
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return 'day';
  if (/^\d{4}-Q[1-4]$/i.test(key)) return 'season';
  return 'week';
}

function boardMetric(medal) {
  const parsed = parseLadderId(medal.ladderId || medal.boardId || '');
  if (parsed.metric === 'campaigns' || parsed.metric === 'silver' || parsed.metric === 'score') {
    return parsed.metric;
  }
  return 'score';
}

function clockAdjective(clock) {
  if (clock === 'day') return 'Daily';
  if (clock === 'season') return 'Seasonal';
  return 'Weekly';
}

function boardWord(metric) {
  if (metric === 'campaigns') return 'Campaigns';
  if (metric === 'silver') return 'Silver';
  return 'Score';
}

function paidPercent(medal) {
  if (medal.bracket === 'top10' || medal.bracket === 10) return 10;
  if (medal.bracket === 'top50' || medal.bracket === 50) return 50;
  const metal = String(medal.madeOf || '').toLowerCase();
  if (metal === 'gold') return 10;
  if (metal === 'silver') return 50;
  return null;
}

function bracketMedal(bracket) {
  if (bracket === 'top10') return 'Gold medal';
  if (bracket === 'top50') return 'Silver medal';
  return '';
}

function parseLadderId(id) {
  const parts = String(id || '').split('/');
  if (!parts[0]) return {};
  if (parts[1] === 'chapter') {
    return {
      metric: parts[0],
      scope: 'chapter',
      definitionId: parts[2] || '',
      period: parts[3] || ''
    };
  }
  return { metric: parts[0], scope: parts[1] || '', period: parts[2] || '' };
}

function metalName(madeOf) {
  const text = String(madeOf || '');
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

function countWord(n, one, many) {
  const value = typeof n === 'number' ? n : 0;
  return `${value} ${value === 1 ? one : many}`;
}

function asList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function rankOf(table, key) {
  const rank = table[String(key || '').toLowerCase()];
  return rank == null ? 9 : rank;
}

this.LadderCopy = LadderCopy;
