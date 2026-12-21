import type * as katanaPerps from '@katanaperps/katana-perps-sdk/types';

/**
 * - Rest Request: `GET /candles`
 *
 * @packageDocumentation
 */

/**
 * GET candles request interface
 *
 * @see response {@link RestResponseGetCandles}
 * @see type {@link KatanaPerpsCandle}
 *
 * @category KatanaPerps - Get Candles
 */
export interface RestRequestGetCandles
  extends katanaPerps.RestRequestPagination,
    katanaPerps.RestRequestByMarket {
  /**
   * Time interval for data
   *
   * - Use the {@link katanaPerps.CandleInterval CandleInterval} enum to get auto completion
   *   and inline documentation on the enumerations.
   *
   * @example
   * ```typescript
   * import { RestPublicClient, CandleInterval } from '@katanaperps/katana-perps-sdk';
   *
   * const client = new RestPublicClient();
   *
   * const candles = await client.getCandles({
   *  market: 'ETH-USD',
   *  interval: CandleInterval.ONE_HOUR
   * })
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see enum {@link katanaPerps.CandleInterval CandleInterval}
   */
  interval: katanaPerps.CandleInterval;
  /**
   * Price the candles are built from
   *
   * - `last` candles are built from trades.
   * - `index` candles are built from the market's index price and cover only the most recent
   *   30 days. Their volume, trade count and sequence still come from trades.
   *
   * @see enum {@link katanaPerps.CandlePriceType CandlePriceType}
   * @defaultValue 'last'
   */
  priceType?: katanaPerps.CandlePriceType;
  /**
   * - Max results to return from 1-1000.
   *
   * @inheritDoc
   * @defaultValue 50
   */
  limit?: number;
  /**
   * Only allowed in strict cases and for internal use only.
   *
   * @internal
   */
  countBack?: number;
}

/**
 * Candle (OHLCV) data points aggregated by time interval
 *
 * - Candles only include values from `fills`, not `liquidations` or `ADLs`.
 * - Index candles ({@link RestRequestGetCandles.priceType priceType} `index`) take their open,
 *   high, low and close from the index price instead of fills.
 *
 * @see request {@link RestRequestGetCandles}
 * @see response {@link RestResponseGetCandles}
 *
 * @category KatanaPerps - Get Candles
 * @category KatanaPerps Interfaces
 */
export interface KatanaPerpsCandle {
  /**
   * Time of the start of the interval
   */
  start: number;
  /**
   * Price of the first trade in the interval in quote terms, or the first index price for
   * index candles
   */
  open: string;
  /**
   * Highest traded price in the interval in quote terms, or the highest index price for
   * index candles
   */
  high: string;
  /**
   * Lowest traded price in the interval in quote terms, or the lowest index price for
   * index candles
   */
  low: string;
  /**
   * Price of the last trade in the interval in quote terms, or the last index price for
   * index candles
   */
  close: string;
  /**
   * Trading volume in the interval in base terms, `null` for some historical chart data
   */
  baseVolume: string | null;
  /**
   * Trading volume in the interval in quote terms, `null` for some historical chart data
   */
  quoteVolume: string | null;
  /**
   * Number of trades in the interval, `null` for some historical chart data
   */
  trades: number | null;
  /**
   * Fill sequence number of the last trade in the interval, `null` for some historical chart data
   * and for index candles in an interval without trades
   */
  sequence: number | null;
}

/**
 * Candle (OHLCV) data points aggregated by time interval
 *
 * - Candles only include values from `fills`: not `liquidations` or `ADLs`.
 *
 * @see type {@link KatanaPerpsCandle}
 * @see request {@link RestRequestGetCandles}
 *
 * @category KatanaPerps - Get Candles
 */
export type RestResponseGetCandles = KatanaPerpsCandle[];
