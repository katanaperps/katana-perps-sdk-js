import * as chai from 'chai';

import { transformWebsocketShortResponseMessage } from '#client/webSocket/transform';
import {
  CandleInterval,
  CandlePriceType,
  MessageEventType,
} from '#types/enums/index';

import type {
  KatanaPerpsCandleEventData,
  WebSocketResponseCandleShort,
} from '#types/webSocket/response/candles';

const { expect } = chai;

const lastCandleShort: WebSocketResponseCandleShort = {
  m: 'ETH-USD',
  t: 1765497630000,
  i: CandleInterval.ONE_MINUTE,
  p: CandlePriceType.last,
  s: 1765497600000,
  e: 1765497660000,
  o: '3000.00000000',
  h: '3010.00000000',
  l: '2990.00000000',
  c: '3005.00000000',
  v: '1.50000000',
  q: '4507.50000000',
  n: 2,
  u: 42,
};

function transformCandle(
  short: WebSocketResponseCandleShort,
): KatanaPerpsCandleEventData {
  const message = transformWebsocketShortResponseMessage({
    type: MessageEventType.candles,
    data: short,
  });
  if (message.type !== MessageEventType.candles) {
    throw new Error(`Expected a candles message but got ${message.type}`);
  }
  return message.data;
}

describe('transformWebsocketShortResponseMessage candles', () => {
  it('inflates every field of a last candle', () => {
    expect(transformCandle(lastCandleShort)).to.eql({
      market: 'ETH-USD',
      time: 1765497630000,
      interval: CandleInterval.ONE_MINUTE,
      priceType: CandlePriceType.last,
      start: 1765497600000,
      end: 1765497660000,
      open: '3000.00000000',
      high: '3010.00000000',
      low: '2990.00000000',
      close: '3005.00000000',
      baseVolume: '1.50000000',
      quoteVolume: '4507.50000000',
      trades: 2,
      sequence: 42,
    });
  });

  it('inflates p as the price type of an index candle', () => {
    const candle = transformCandle({
      ...lastCandleShort,
      p: CandlePriceType.index,
    });

    expect(candle.priceType).to.equal(CandlePriceType.index);
  });
});
