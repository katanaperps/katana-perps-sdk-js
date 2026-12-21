import type {
  IcebergOrderEventType,
  MessageEventType,
} from '#types/enums/index';
import type { KatanaPerpsIcebergOrder } from '#types/rest/endpoints/internal';
import type { KatanaPerpsSubscriptionEventBase } from '#types/webSocket/base';
import type {
  KatanaPerpsOrderFillEventData,
  WebSocketResponseOrderFillShort,
} from './ordersFill.js';

/**
 * @category WebSocket - Message Types
 * @internal
 */
export interface KatanaPerpsIcebergOrderEvent
  extends KatanaPerpsSubscriptionEventBase {
  type: typeof MessageEventType.icebergOrders;
  data: KatanaPerpsIcebergOrderEventData;
}

interface KatanaPerpsIcebergOrderEventDataBase
  extends Pick<KatanaPerpsIcebergOrder, 'market' | 'orderId' | 'wallet'> {
  event: IcebergOrderEventType;
  /**
   * Timestamp of the update
   */
  time: number;
}

type KatanaPerpsIcebergOrderEventDataOrderFields = Pick<
  KatanaPerpsIcebergOrder,
  | 'clientOrderId'
  | 'side'
  | 'originalQuantity'
  | 'executedQuantity'
  | 'cumulativeQuoteQuantity'
  | 'avgExecutionPrice'
  | 'price'
  | 'reduceOnly'
  | 'timeInForce'
  | 'priceMode'
  | 'priceDistance'
  | 'quantityPerSlice'
> &
  Required<Pick<KatanaPerpsIcebergOrder, 'slicePrice'>>;

export interface KatanaPerpsIcebergOrderEventDataAdded
  extends KatanaPerpsIcebergOrderEventDataBase,
    KatanaPerpsIcebergOrderEventDataOrderFields {
  event: typeof IcebergOrderEventType.added;
}

export interface KatanaPerpsIcebergOrderEventDataReplenished
  extends KatanaPerpsIcebergOrderEventDataBase,
    KatanaPerpsIcebergOrderEventDataOrderFields {
  event: typeof IcebergOrderEventType.replenished;
}

export interface KatanaPerpsIcebergOrderEventDataExecution
  extends KatanaPerpsIcebergOrderEventDataBase,
    KatanaPerpsIcebergOrderEventDataOrderFields {
  event: typeof IcebergOrderEventType.execution;
  fills: KatanaPerpsOrderFillEventData[];
}

export interface KatanaPerpsIcebergOrderEventDataCanceled
  extends KatanaPerpsIcebergOrderEventDataBase {
  event: typeof IcebergOrderEventType.canceled;
  cancellationReason: NonNullable<
    KatanaPerpsIcebergOrder['cancellationReason']
  >;
}

export interface KatanaPerpsIcebergOrderEventDataFilled
  extends KatanaPerpsIcebergOrderEventDataBase {
  event: typeof IcebergOrderEventType.filled;
}

export interface KatanaPerpsIcebergOrderEventDataSliceFilled
  extends KatanaPerpsIcebergOrderEventDataBase {
  event: typeof IcebergOrderEventType.sliceFilled;
}

/**
 * @see parent {@link KatanaPerpsIcebergOrderEvent}
 *
 * @category WebSocket - Message Types
 * @internal
 */
export type KatanaPerpsIcebergOrderEventData =
  | KatanaPerpsIcebergOrderEventDataAdded
  | KatanaPerpsIcebergOrderEventDataReplenished
  | KatanaPerpsIcebergOrderEventDataExecution
  | KatanaPerpsIcebergOrderEventDataCanceled
  | KatanaPerpsIcebergOrderEventDataFilled
  | KatanaPerpsIcebergOrderEventDataSliceFilled;

/**
 * @internal
 */
export interface WebSocketResponseSubscriptionMessageShortIcebergOrders
  extends KatanaPerpsSubscriptionEventBase {
  type: typeof MessageEventType.icebergOrders;
  data: WebSocketResponseIcebergOrderShort;
}

/**
 * @internal
 */
interface WebSocketResponseIcebergOrderShortBase {
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataBase.event}
   */
  e: KatanaPerpsIcebergOrderEventData['event'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataBase.wallet}
   */
  w: KatanaPerpsIcebergOrderEventDataBase['wallet'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataBase.market}
   */
  m: KatanaPerpsIcebergOrderEventDataBase['market'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataBase.orderId}
   */
  i: KatanaPerpsIcebergOrderEventDataBase['orderId'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataBase.time}
   */
  t: KatanaPerpsIcebergOrderEventDataBase['time'];
}

/**
 * @internal
 */
interface WebSocketResponseIcebergOrderShortOrderFields {
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.clientOrderId}
   */
  c: KatanaPerpsIcebergOrderEventDataOrderFields['clientOrderId'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.side}
   */
  s: KatanaPerpsIcebergOrderEventDataOrderFields['side'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.originalQuantity}
   */
  q: KatanaPerpsIcebergOrderEventDataOrderFields['originalQuantity'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.executedQuantity}
   */
  z: KatanaPerpsIcebergOrderEventDataOrderFields['executedQuantity'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.cumulativeQuoteQuantity}
   */
  Z: KatanaPerpsIcebergOrderEventDataOrderFields['cumulativeQuoteQuantity'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.avgExecutionPrice}
   */
  v?: KatanaPerpsIcebergOrderEventDataOrderFields['avgExecutionPrice'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.price}
   */
  p?: KatanaPerpsIcebergOrderEventDataOrderFields['price'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.reduceOnly}
   */
  r: KatanaPerpsIcebergOrderEventDataOrderFields['reduceOnly'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.timeInForce}
   */
  f?: KatanaPerpsIcebergOrderEventDataOrderFields['timeInForce'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.priceMode}
   */
  M: KatanaPerpsIcebergOrderEventDataOrderFields['priceMode'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.priceDistance}
   */
  D?: KatanaPerpsIcebergOrderEventDataOrderFields['priceDistance'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.quantityPerSlice}
   */
  Q: KatanaPerpsIcebergOrderEventDataOrderFields['quantityPerSlice'];
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataAdded.slicePrice}
   */
  S: KatanaPerpsIcebergOrderEventDataOrderFields['slicePrice'];
}

export interface WebSocketResponseIcebergOrderShortAdded
  extends WebSocketResponseIcebergOrderShortBase,
    WebSocketResponseIcebergOrderShortOrderFields {
  e: typeof IcebergOrderEventType.added;
}

export interface WebSocketResponseIcebergOrderShortReplenished
  extends WebSocketResponseIcebergOrderShortBase,
    WebSocketResponseIcebergOrderShortOrderFields {
  e: typeof IcebergOrderEventType.replenished;
}

export interface WebSocketResponseIcebergOrderShortExecution
  extends WebSocketResponseIcebergOrderShortBase,
    WebSocketResponseIcebergOrderShortOrderFields {
  e: typeof IcebergOrderEventType.execution;
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataExecution.fills}
   */
  F: WebSocketResponseOrderFillShort[];
}

export interface WebSocketResponseIcebergOrderShortCanceled
  extends WebSocketResponseIcebergOrderShortBase {
  e: typeof IcebergOrderEventType.canceled;
  /**
   * @see inflated {@link KatanaPerpsIcebergOrderEventDataCanceled.cancellationReason}
   */
  R: KatanaPerpsIcebergOrderEventDataCanceled['cancellationReason'];
}

export interface WebSocketResponseIcebergOrderShortFilled
  extends WebSocketResponseIcebergOrderShortBase {
  e: typeof IcebergOrderEventType.filled;
}

export interface WebSocketResponseIcebergOrderShortSliceFilled
  extends WebSocketResponseIcebergOrderShortBase {
  e: typeof IcebergOrderEventType.sliceFilled;
}

/**
 * @internal
 */
export type WebSocketResponseIcebergOrderShort =
  | WebSocketResponseIcebergOrderShortAdded
  | WebSocketResponseIcebergOrderShortReplenished
  | WebSocketResponseIcebergOrderShortExecution
  | WebSocketResponseIcebergOrderShortCanceled
  | WebSocketResponseIcebergOrderShortFilled
  | WebSocketResponseIcebergOrderShortSliceFilled;
