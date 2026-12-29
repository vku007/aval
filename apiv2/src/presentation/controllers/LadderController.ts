import type { HttpRequest } from '../../infrastructure/http/HttpTypes.js';
import { HttpResponse } from '../../infrastructure/http/HttpTypes.js';
import type { LadderService } from '../../application/services/LadderService.js';
import {
  BoardQuerySchema,
  MeltBodySchema,
  RecordsQuerySchema,
  parseLadder
} from '../../application/dto/ladder/ladderSchemas.js';
import type { Logger } from '../../shared/logging/Logger.js';
import { NotFoundError, PreconditionRequiredError } from '../../shared/errors/index.js';

/**
 * Ladder and inventory routes for the authenticated caller.
 * Ladder GETs may close a period. They send Cache-Control: no-store and ignore If-None-Match.
 */
export class LadderController {
  constructor(
    private readonly ladders: LadderService,
    private readonly logger: Logger
  ) {}

  async summary(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    return this.noStore(await this.ladders.summary(userId));
  }

  async chapter(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    return this.noStore(await this.ladders.chapter(userId, request.params.definitionId));
  }

  async board(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    const query = parseLadder(BoardQuerySchema, {
      id: request.query.id,
      period: request.query.period
    });
    return this.noStore(await this.ladders.board(userId, query.id, query.period));
  }

  async records(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    const query = parseLadder(RecordsQuerySchema, { period: request.query.period });
    return this.noStore(await this.ladders.records(userId, request.params.definitionId, query.period));
  }

  async history(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    return this.noStore(await this.ladders.history(userId));
  }

  async inventory(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    const result = await this.ladders.inventory(userId);
    return HttpResponse.ok(result.inventory).withETag(result.etag);
  }

  async melt(request: HttpRequest): Promise<HttpResponse> {
    const userId = this.requireCaller(request);
    const ifMatch = this.requireIfMatch(request);
    const body = parseLadder(MeltBodySchema, request.body);
    const result = await this.ladders.melt(userId, body, ifMatch);
    return HttpResponse.ok(result.inventory).withETag(result.etag);
  }

  private noStore(body: unknown): HttpResponse {
    return HttpResponse.ok(body).withHeader('cache-control', 'no-store');
  }

  private requireCaller(request: HttpRequest): string {
    const userId = request.user?.userId;
    if (!userId) {
      this.logger.warn('User ID not found in request', { path: request.path });
      throw new NotFoundError('User profile not found');
    }
    return userId;
  }

  private requireIfMatch(request: HttpRequest): string {
    const header = request.headers['if-match'];
    if (!header) {
      throw new PreconditionRequiredError();
    }
    return header;
  }
}
