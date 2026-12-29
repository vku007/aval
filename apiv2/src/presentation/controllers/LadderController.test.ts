import { describe, expect, it, vi } from 'vitest';
import { LadderController } from './LadderController.js';
import type { LadderService } from '../../application/services/LadderService.js';
import type { Logger } from '../../shared/logging/Logger.js';
import type { HttpRequest } from '../../infrastructure/http/HttpTypes.js';
import { HttpResponse } from '../../infrastructure/http/HttpTypes.js';
import { Router } from '../routing/Router.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  NotFoundError,
  PreconditionFailedError,
  PreconditionRequiredError,
  UnauthorizedError,
  ValidationError
} from '../../shared/errors/index.js';
import { PlayerInventory } from '../../domain/player/PlayerInventory.js';

function serviceMock() {
  return {
    summary: vi.fn(),
    chapter: vi.fn(),
    board: vi.fn(),
    records: vi.fn(),
    history: vi.fn(),
    inventory: vi.fn(),
    melt: vi.fn()
  };
}

function httpRequest(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'GET',
    path: '/apiv2/external/ladders/summary',
    headers: {},
    query: {},
    params: {},
    requestId: 'req-1',
    user: { userId: 'ada' },
    ...overrides
  };
}

describe('LadderController', () => {
  const logger = { warn: vi.fn() } as unknown as Logger;

  function controllerFor(service = serviceMock()) {
    return {
      service,
      controller: new LadderController(service as unknown as LadderService, logger)
    };
  }

  it('fails when the request has no user', async () => {
    const { service, controller } = controllerFor();
    await expect(controller.summary(httpRequest({ user: undefined }))).rejects.toBeInstanceOf(NotFoundError);
    expect(service.summary).not.toHaveBeenCalled();
  });

  it('rejects a bad melt body before calling the service', async () => {
    const { service, controller } = controllerFor();
    const request = httpRequest({
      method: 'POST',
      path: '/apiv2/external/inventory/melt',
      headers: { 'if-match': '"etag"' },
      body: { medalId: 'medal-1', extra: true }
    });
    await expect(controller.melt(request)).rejects.toMatchObject({ statusCode: 400 });
    await expect(controller.melt(request)).rejects.toBeInstanceOf(ValidationError);
    expect(service.melt).not.toHaveBeenCalled();
  });

  it('requires If-Match on melt', async () => {
    const { service, controller } = controllerFor();
    const request = httpRequest({
      method: 'POST',
      path: '/apiv2/external/inventory/melt',
      headers: {},
      body: { medalId: 'medal-1' }
    });
    await expect(controller.melt(request)).rejects.toBeInstanceOf(PreconditionRequiredError);
    await expect(controller.melt(request)).rejects.toMatchObject({ statusCode: 428 });
    expect(service.melt).not.toHaveBeenCalled();
  });

  it('propagates a stale etag from the service', async () => {
    const { service, controller } = controllerFor();
    const failure = new PreconditionFailedError('stale');
    service.melt.mockRejectedValue(failure);
    const request = httpRequest({
      method: 'POST',
      path: '/apiv2/external/inventory/melt',
      headers: { 'if-match': '"stale"' },
      body: { stack: 'campaign:chapter-i', count: 1 }
    });
    await expect(controller.melt(request)).rejects.toBe(failure);
    expect(failure.statusCode).toBe(412);
  });

  it('sends cache-control no-store on summary and ignores If-None-Match', async () => {
    const { service, controller } = controllerFor();
    const summary = {
      serverNow: 1,
      standing: null,
      closestChase: {
        kind: 'empty' as const,
        period: 'week' as const,
        resetAt: 2,
        gap: null,
        boardId: null,
        bracket: null
      },
      weeklyChase: {
        kind: 'empty' as const,
        period: 'week' as const,
        resetAt: 2,
        gap: null,
        boardId: null,
        bracket: null
      },
      activity: { count: 0, topPercent: null, tied: false, resetAt: 3 },
      valuableMedal: null
    };
    service.summary.mockResolvedValue(summary);
    const response = await controller.summary(httpRequest({
      headers: { 'if-none-match': '"abc"' }
    }));
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual(summary);
    expect(service.summary).toHaveBeenCalledWith('ada');
  });

  it('passes board query id score/global and period week into service.board', async () => {
    const { service, controller } = controllerFor();
    const window = {
      resetAt: 1,
      serverNow: 2,
      rank: 4,
      n: 40,
      topPercent: 10,
      tied: false,
      value: 12,
      rewarded: true,
      chase: null,
      neighbors: []
    };
    service.board.mockResolvedValue(window);
    const response = await controller.board(httpRequest({
      path: '/apiv2/external/ladders/boards',
      query: { id: 'score/global', period: 'week' }
    }));
    expect(service.board).toHaveBeenCalledWith('ada', 'score/global', 'week');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual(window);
  });

  it('rejects an unknown board period before calling the service', async () => {
    const { service, controller } = controllerFor();
    await expect(controller.board(httpRequest({
      query: { id: 'score/global', period: 'month' }
    }))).rejects.toBeInstanceOf(ValidationError);
    expect(service.board).not.toHaveBeenCalled();
  });

  it('propagates an unknown board id from the service', async () => {
    const { service, controller } = controllerFor();
    service.board.mockRejectedValue(new NotFoundError("Board 'nope' not found"));
    await expect(controller.board(httpRequest({
      query: { id: 'nope', period: 'week' }
    }))).rejects.toMatchObject({ statusCode: 404 });
  });

  it('defaults records to season and chapter to the path definition', async () => {
    const { service, controller } = controllerFor();
    service.records.mockResolvedValue({ serverNow: 1, period: 'season', records: [] });
    service.chapter.mockResolvedValue({ serverNow: 1, records: [], weekly: null, weeklyResetAt: 9 });
    const records = await controller.records(httpRequest({
      path: '/apiv2/external/ladders/records/chapter-i',
      params: { definitionId: 'chapter-i' },
      query: {}
    }));
    const chapter = await controller.chapter(httpRequest({
      path: '/apiv2/external/ladders/chapters/chapter-i',
      params: { definitionId: 'chapter-i' }
    }));
    expect(service.records).toHaveBeenCalledWith('ada', 'chapter-i', 'season');
    expect(service.chapter).toHaveBeenCalledWith('ada', 'chapter-i');
    expect(records.headers['cache-control']).toBe('no-store');
    expect(chapter.headers['cache-control']).toBe('no-store');
  });

  it('returns history with no-store and inventory without it', async () => {
    const { service, controller } = controllerFor();
    const inventory = PlayerInventory.empty().toJSON();
    service.history.mockResolvedValue([]);
    service.inventory.mockResolvedValue({ inventory, etag: 'user-etag' });
    const history = await controller.history(httpRequest({ path: '/apiv2/external/ladders/history' }));
    const stored = await controller.inventory(httpRequest({ path: '/apiv2/external/inventory' }));
    expect(history.headers['cache-control']).toBe('no-store');
    expect(history.body).toEqual([]);
    expect(stored.headers['cache-control']).toBeUndefined();
    expect(stored.body).toEqual(inventory);
    expect(stored.headers.etag).toBe('"user-etag"');
    expect(service.history).toHaveBeenCalledWith('ada');
    expect(service.inventory).toHaveBeenCalledWith('ada');
  });
});

describe('ladder auth', () => {
  it('rejects GET /apiv2/external/ladders/summary with no Authorization header', async () => {
    const previous = process.env.SKIP_AUTH;
    delete process.env.SKIP_AUTH;
    const handler = vi.fn(async () => HttpResponse.ok({ ok: true }));
    const router = new Router().get(
      '/apiv2/external/ladders/summary',
      authMiddleware(),
      handler
    );
    const request: HttpRequest = {
      method: 'GET',
      path: '/apiv2/external/ladders/summary',
      headers: {},
      query: {},
      params: {},
      requestId: 'auth-1'
    };
    try {
      await expect(router.handle(request)).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(router.handle(request)).rejects.toMatchObject({
        statusCode: 401,
        message: 'Missing authorization header'
      });
      expect(handler).not.toHaveBeenCalled();
    } finally {
      if (previous === undefined) delete process.env.SKIP_AUTH;
      else process.env.SKIP_AUTH = previous;
    }
  });
});
