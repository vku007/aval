import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../shared/errors/index.js';
import {
  BoardQuerySchema,
  MeltBodySchema,
  RecordsQuerySchema,
  parseLadder
} from './ladderSchemas.js';

describe('MeltBodySchema', () => {
  it('accepts a medal id or a stack and count', () => {
    expect(parseLadder(MeltBodySchema, { medalId: 'medal-1' })).toEqual({ medalId: 'medal-1' });
    expect(parseLadder(MeltBodySchema, { stack: 'campaign:chapter-i', count: 3 })).toEqual({
      stack: 'campaign:chapter-i',
      count: 3
    });
  });

  it('rejects unknown keys, an empty id, and a count that is not a positive integer', () => {
    expect(() => parseLadder(MeltBodySchema, { medalId: 'medal-1', extra: true })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { stack: 'match:copper', count: 1, extra: 1 })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { medalId: 'medal-1', stack: 'match:copper', count: 1 }))
      .toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { medalId: '' })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { stack: '', count: 1 })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { stack: 'campaign:chapter-i', count: 0 })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, { stack: 'campaign:chapter-i', count: 1.5 })).toThrow(ValidationError);
    expect(() => parseLadder(MeltBodySchema, {})).toThrow(ValidationError);
    try {
      parseLadder(MeltBodySchema, { medalId: 'medal-1', extra: true });
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).statusCode).toBe(400);
    }
  });
});

describe('BoardQuerySchema', () => {
  it('requires id and defaults period to week', () => {
    expect(parseLadder(BoardQuerySchema, { id: 'score/global' })).toEqual({
      id: 'score/global',
      period: 'week'
    });
    expect(parseLadder(BoardQuerySchema, { id: 'record/chapter/chapter-i/time', period: 'day' })).toEqual({
      id: 'record/chapter/chapter-i/time',
      period: 'day'
    });
    expect(() => parseLadder(BoardQuerySchema, { period: 'week' })).toThrow(ValidationError);
    expect(() => parseLadder(BoardQuerySchema, { id: '' })).toThrow(ValidationError);
  });

  it('rejects an unknown period', () => {
    expect(() => parseLadder(BoardQuerySchema, { id: 'score/global', period: 'month' })).toThrow(ValidationError);
    try {
      parseLadder(BoardQuerySchema, { id: 'score/global', period: 'month' });
    } catch (error) {
      expect((error as ValidationError).statusCode).toBe(400);
    }
  });
});

describe('RecordsQuerySchema', () => {
  it('defaults period to season and rejects an unknown period', () => {
    expect(parseLadder(RecordsQuerySchema, {})).toEqual({ period: 'season' });
    expect(parseLadder(RecordsQuerySchema, { period: 'week' })).toEqual({ period: 'week' });
    expect(() => parseLadder(RecordsQuerySchema, { period: 'year' })).toThrow(ValidationError);
  });
});
