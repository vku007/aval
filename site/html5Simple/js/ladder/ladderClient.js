/**
 * Ladder HTTP client. Returns { body, etag }. The etag is the raw header value.
 * Board ids contain slashes, so board() sends id as a query parameter.
 * Classic global: ladderClient, constructed with gameAPI.
 */

class LadderClient {
  constructor(gameAPI) {
    this.gameAPI = gameAPI;
    this.baseUrl = gameAPI.baseUrl;
  }

  async request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    const token = this.gameAPI.token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const url = `${this.baseUrl}${path}`;
    const requireEtag = options.requireEtag === true;
    const { requireEtag: _requireEtag, ...fetchOptions } = options;
    let response;
    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers
      });
    } catch (error) {
      throw new APIError(`Network error: ${error.message}`, 0);
    }

    const contentType = response.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
      data = await response.json();
    }

    if (!response.ok) {
      const message = (data && (data.detail || data.message)) || `HTTP ${response.status}`;
      throw new APIError(message, response.status, data);
    }

    const etag = response.headers.get('etag');
    if (requireEtag && !etag) {
      throw new APIError('Could not read the ladder', 0);
    }
    return { body: data, etag };
  }

  summary() {
    return this.request('/ladders/summary', { method: 'GET' });
  }

  chapter(definitionId) {
    return this.request(`/ladders/chapters/${encodeURIComponent(definitionId)}`, { method: 'GET' });
  }

  board(id, period) {
    const query = new URLSearchParams();
    query.set('id', id);
    if (period) query.set('period', period);
    return this.request(`/ladders/boards?${query.toString()}`, { method: 'GET' });
  }

  records(definitionId, period) {
    const path = `/ladders/records/${encodeURIComponent(definitionId)}`;
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return this.request(path + query, { method: 'GET' });
  }

  history() {
    return this.request('/ladders/history', { method: 'GET' });
  }

  inventory() {
    return this.request('/inventory', { method: 'GET', requireEtag: true });
  }

  melt(body, etag) {
    return this.request('/inventory/melt', {
      method: 'POST',
      requireEtag: true,
      headers: { 'If-Match': etag },
      body: JSON.stringify(body)
    });
  }
}

this.LadderClient = LadderClient;
if (typeof gameAPI !== 'undefined') {
  this.ladderClient = new LadderClient(gameAPI);
}
