import type {
  DepositSource,
  KatanaPerpsOrder,
  PayoutProgram,
  RestRequestByMarketOptional,
  RestRequestByWallet,
  RestRequestOrderTypeLimit,
  RestRequestOrderTypeMarket,
  RestRequestPagination,
  RestRequestPaginationWithFromId,
} from '#index';
import type { RestRequestWithSignature } from '#types/utils';
import type { KatanaPerpsDeposit } from './GetDeposits';
import type { KatanaPerpsFill, RestRequestGetFills } from './GetFills';
import type { RestRequestGetFundingPayments } from './GetFundingPayments';
import type { RestRequestGetHistoricalPnL } from './GetHistoricalPnL';
import type { RestRequestGetInitialMarginFractionOverride } from './GetInitialMarginFractionOverride';
import type { KatanaPerpsWithdrawal } from './GetWithdrawals';
import type { DelegatedKeyParams } from '../../delegatedKeys';

export type VaultType = 'fixedIncomeVaultV1' | 'profitShareVaultV1';

/**
 * @hidden
 */
export interface KatanaPerpsVaultDeposit {
  /**
   * Exchange-assigned deposit identifier
   */
  depositId: string;
  /**
   * Depositor address
   */
  wallet: string;
  /**
   * Quantity of the deposit
   */
  quantity: string;
  /**
   * Source of the deposit
   */
  bridgeSource: DepositSource;
  /**
   * Timestamp of crediting the deposited funds on the exchange
   */
  time: number;
}

/**
 * @hidden
 */
export interface KatanaPerpsVaultWithdrawal {
  /**
   * Exchange-assigned withdrawal identifier
   */
  withdrawalId: string;
  /**
   * Depositor address
   */
  wallet: string;
  /**
   * Quantity of the withdrawal
   */
  quantity: string;
  /**
   * Timestamp of withdrawal API request
   */
  time: number;
  /**
   * Timestamp of withdrawal application
   */
  processedTime: number;
}

/*
 * Get vaults
 */

/**
 * @hidden
 */
export interface RestRequestGetVaults {
  /**
   * Manager wallet address, returns all vaults if not specified
   */
  manager?: string;
}

/**
 * @hidden
 */
export interface KatanaPerpsVaultBase {
  /**
   * Address of the managed account provider contract
   */
  provider: string;
  /**
   * Address of the state aggregator contract of the vault's provider instance
   */
  stateAggregator: string;
  /**
   * Manager wallet address
   */
  manager: string;
  /**
   * Timestamp at which the vault was exited on-chain; null if not exited
   */
  exitedTime: number | null;
  /**
   * Timestamp at which the vault manager wallet was liquidated; null if not
   * liquidated
   */
  liquidatedTime: number | null;
  /**
   * true if a new configuration is awaiting application
   */
  pendingConfiguration: boolean;
  /**
   * Days since vault creation
   */
  age: number;
  /**
   * Manager-defined name
   */
  name: string;
  /**
   * Manager-provided description
   */
  description: string;
  /**
   * X display name
   */
  managerXName: string;
  /**
   * X @ handle
   */
  managerXUsername: string;
  /**
   * X profile image URL
   */
  managerXProfileImageUrl: string;
  /**
   * Vault farm APY in decimal notation with 8 decimals.
   * For example, `1.00%` is expressed as `0.01000000`.
   */
  apyFarm: string | null;
  /**
   * Vault TVL
   */
  tvl: string;
}

/**
 * @hidden
 */
export interface KatanaPerpsFixedIncomeVault extends KatanaPerpsVaultBase {
  type: 'fixedIncomeVaultV1';
  /**
   * Total vault APY in decimal notation with 8 decimals.
   * For example, `1.00%` is expressed as `0.01000000`.
   */
  apy: string;
  /**
   * Vault fixed APY in decimal notation with 8 decimals.
   * For example, `1.00%` is expressed as `0.01000000`.
   */
  apyFixed: string;
  /**
   * Total account value / depositor obligations
   */
  collateralization: string;
}

/**
 * @hidden
 */
export interface KatanaPerpsProfitShareVault extends KatanaPerpsVaultBase {
  type: 'profitShareVaultV1';
  /**
   * Current share price in quote terms.
   */
  sharePrice: string;
  /**
   * Total PnL for the vault since its first deposit in quote terms
   */
  pnl: string;
}

/**
 * @hidden
 */
export type KatanaPerpsVault =
  | KatanaPerpsFixedIncomeVault
  | KatanaPerpsProfitShareVault;

/**
 * @hidden
 */
export type RestResponseGetVaults = {
  /**
   * Exchange-wide vault TVL
   */
  tvl: string;
  vaults: KatanaPerpsVault[];
};

/*
 * Get vault depositors
 */

/**
 * @hidden
 */
export interface RestRequestGetVaultDepositors {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * @hidden
 */
export interface KatanaPerpsVaultDepositor {
  /**
   * Depositor address
   */
  wallet: string;
  /**
   * Timestamp of the most recent zero to non-zero balance change
   */
  firstDepositTime: number;
}

/**
 * @hidden
 */
export type RestResponseGetVaultDepositors = KatanaPerpsVaultDepositor[];

/*
 * Get vault balance history
 */

/**
 * @hidden
 */
export interface RestRequestGetVaultBalanceHistory {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * @hidden
 */
export type RestResponseGetVaultBalanceHistory = {
  cursor?: string | null;
  count: number;
  items: (KatanaPerpsVaultDeposit | KatanaPerpsVaultWithdrawal)[];
};

/*
 * Get vault depositor balance history
 */

/**
 * @hidden
 */
export interface RestRequestGetVaultDepositorBalanceHistory {
  /**
   * Manager wallet address
   */
  manager: string;
  /**
   * Contributor wallet address, may be depositor or manager
   */
  depositor: string;
}

/**
 * @hidden
 */
export type RestResponseGetVaultDepositorBalanceHistory = {
  cursor?: string | null;
  count: number;
  items: (KatanaPerpsDeposit | KatanaPerpsWithdrawal)[];
};

/*
 * Get vault farm earnings
 */

/**
 * @hidden
 */
export interface RestRequestGetVaultFarmEarnings {
  /**
   * Manager wallet address
   */
  manager: string;
  /**
   * Depositor wallet address
   */
  depositor: string;
}

/**
 * @hidden
 */
export type RestResponseGetVaultFarmEarnings = {
  /**
   * Earned token quantity
   */
  quantity: string;
};

/*
 * Vault variants of the private read endpoints
 *
 * These mirror their public counterparts but identify the queried vault by the
 * `manager` param rather than `wallet` - the latter is reserved for the
 * authenticated caller wallet
 */

/**
 * @see related {@link RestRequestGetFills}
 * @see response {@link RestResponseGetFills}
 *
 * @hidden
 */
export interface RestRequestGetVaultFills
  extends Omit<RestRequestGetFills, 'wallet'> {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * @see related {@link RestRequestGetFundingPayments}
 * @see response {@link RestResponseGetFundingPayments}
 *
 * @hidden
 */
export interface RestRequestGetVaultFundingPayments
  extends Omit<RestRequestGetFundingPayments, 'wallet'> {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * @see related {@link RestRequestGetHistoricalPnL}
 * @see response {@link RestResponseGetHistoricalPnL}
 *
 * @hidden
 */
export interface RestRequestGetVaultHistoricalPnL
  extends Omit<RestRequestGetHistoricalPnL, 'wallet'> {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * @see related {@link RestRequestGetInitialMarginFractionOverride}
 * @see response {@link RestResponseGetInitialMarginFractionOverride}
 *
 * @hidden
 */
export interface RestRequestGetVaultInitialMarginFractionOverride
  extends Omit<RestRequestGetInitialMarginFractionOverride, 'wallet'> {
  /**
   * Manager wallet address
   */
  manager: string;
}

/**
 * Unlike {@link RestRequestGetWallets}, the vault variant does not accept
 * `wallets` and requires the vault's `manager`.
 *
 * @see response {@link RestResponseGetWallets}
 *
 * @hidden
 */
export interface RestRequestGetVaultWallets {
  /**
   * Manager wallet address
   */
  manager: string;
  /**
   * If false, do not include a positions array in the response.
   *
   * @defaultValue true
   */
  includePositions?: boolean;
}

/*
 * Set vault details
 */

/**
 * @hidden
 */
export interface RestRequestSetVaultDetails
  extends Required<RestRequestByWallet>,
    DelegatedKeyParams {
  /**
   * Max 30 characters
   * @see VAULT_NAME_CHARACTER_LIMIT
   */
  name: string;
  /**
   * Max 2,000 characters
   * @see VAULT_DESCRIPTION_CHARACTER_LIMIT
   */
  description: string;
}

/**
 * @hidden
 */
export interface RestResponseSetVaultDetails {
  name: string;
  description: string;
}

/**
 * @hidden
 */
export type RestRequestSetVaultDetailsSigned =
  RestRequestWithSignature<RestRequestSetVaultDetails>;

/*
 * X (Twitter) Connection Management for Vaults
 */

/**
 * @hidden
 */
export interface RestRequestGetVaultXConnectionChallenge
  extends Required<RestRequestByWallet> {
  manager: string;
}

/**
 * @hidden
 */
export interface RestResponseGetVaultXConnectionChallenge {
  challenge: string;
}

/**
 * @hidden
 */
export interface RestRequestSetVaultXConnection
  extends Required<RestRequestByWallet> {
  code: string;
  manager: string;
}

/**
 * @hidden
 */
export interface RestRequestRemoveVaultXConnection
  extends Required<RestRequestByWallet> {
  manager: string;
}

/**
 * @hidden
 */
export interface RestRequestFarmPayout extends Required<RestRequestByWallet> {
  program: PayoutProgram;
  managedAccount: string;
}

/**
 * @hidden
 */
export interface RestResponseFarmPayout {
  assetAddress: string;
  assetSymbol: string;
  txHash: string;
}

/*
 * Taker Competition V3
 */

/**
 * @hidden
 */
export interface RestRequestGetTakerCompetitionV3ByName {
  name: string;
  wallet?: string;
}

/**
 * @hidden
 */
export interface RestRequestGetTakerCompetitionV3List {}

/**
 * @hidden
 */
export interface RestRequestRegisterTakerCompetitionV3 {
  name: string;
  wallet: string;
}

/**
 * @hidden
 */
export interface RestRequestSetTakerCompetitionV3DisplayName
  extends RestRequestRegisterTakerCompetitionV3 {
  displayName: string;
}

/**
 * @hidden
 */
export interface RestRequestGetTakerCompetitionV3Payout {
  wallet: string;
  program: PayoutProgram;
}

/**
 * @hidden
 */
export type RestRequestAuthorizeTakerCompetitionV3Payout =
  RestRequestGetTakerCompetitionV3Payout;

/**
 * @hidden
 */
export interface KatanaPerpsTakerCompetitionV3Summary {
  name: string;
  startsAt: number;
  endsAt: number;
  reviewEndsAt: number;
  escrowContractAddress: string | null;
}

/**
 * @hidden
 */
export interface KatanaPerpsTakerCompetitionV3MilestoneCompetition {
  name: string;
  startsAt: number;
  endsAt: number;
  reviewEndsAt: number;
  escrowContractAddress: string | null;
  totalRewardQuantity: string;
  walletCount: number;
  pnlRewardPool: string;
  pnlMaxWinners: number;
  /**
   * Metric used to order the PnL leaderboard and assign PnL prizes.
   * - `pnlPercent` — rank by return % (default)
   * - `pnl` — rank by absolute PnL
   *
   * Optional for compatibility with older API responses that omit this field
   * (treat as `pnlPercent`).
   */
  pnlRankBy?: 'pnlPercent' | 'pnl';
  volumeRewardPool: string;
  totalVolume: string;
  qualifyingVolume: string;
  milestoneTiers: ReadonlyArray<{
    thresholdVolumeUsd: string;
    poolRewardQuantity: string;
  }>;
}

/**
 * @hidden
 */

export interface KatanaPerpsTakerCompetitionV3PnLLeaderboardEntry {
  rank: number;
  address: string;
  displayName: string;
  pnl: string;
  pnlPercent: string;
  volume: string;
  rewardQuantity: string;
}

/**
 * @hidden
 */

export interface KatanaPerpsTakerCompetitionV3VolumeLeaderboardEntry
  extends KatanaPerpsTakerCompetitionV3PnLLeaderboardEntry {}

/**
 * @hidden
 */

interface KatanaPerpsTakerCompetitionV3WalletBase {
  readonly isRegistered: boolean;
  readonly isBlacklisted: boolean;
  readonly hasSufficientEquity: boolean;
}

/**
 * @hidden
 */

export type KatanaPerpsTakerCompetitionV3WalletRegistered =
  KatanaPerpsTakerCompetitionV3WalletBase & {
    readonly isRegistered: true;
    readonly hasSufficientEquity: true;
    readonly address: string;
    readonly displayName: string;
    readonly pnl: string;
    readonly pnlPercent: string;
    readonly volume: string;
    readonly qualifiedVolume: string;
    readonly pnlRank: number | null;
    readonly volumeRank: number | null;
    readonly volumeRewardQuantity: string | null;
  };

/**
 * @hidden
 */

export type KatanaPerpsTakerCompetitionV3WalletUnregistered =
  KatanaPerpsTakerCompetitionV3WalletBase & {
    isRegistered: false;
  };

/**
 * @hidden
 */

export type KatanaPerpsTakerCompetitionV3Wallet =
  | KatanaPerpsTakerCompetitionV3WalletRegistered
  | KatanaPerpsTakerCompetitionV3WalletUnregistered;

/**
 * @hidden
 */
export interface RestResponseGetTakerCompetitionV3ByName {
  competition: KatanaPerpsTakerCompetitionV3MilestoneCompetition;
  pnlLeaderboard: KatanaPerpsTakerCompetitionV3PnLLeaderboardEntry[];
  volumeLeaderboard: KatanaPerpsTakerCompetitionV3VolumeLeaderboardEntry[];
  wallet: KatanaPerpsTakerCompetitionV3Wallet | null;
}

/**
 * @hidden
 */
export interface RestResponseGetTakerCompetitionV3List {
  competitions: KatanaPerpsTakerCompetitionV3Summary[];
}

/**
 * @hidden
 */
export type RestResponseRegisterTakerCompetitionV3 = Record<string, never>;

/**
 * @hidden
 */
export type RestResponseSetTakerCompetitionV3DisplayName = Record<
  string,
  never
>;

/**
 * @hidden
 */
export interface RestResponseGetTakerCompetitionV3Payout {
  assetAddress: string;
  assetSymbol: string;
  payoutWalletAddress: string;
  quantityEarned: string;
  quantityPaid: string;
  quantityOwed: string;
}

/**
 * @hidden
 */
export interface RestResponseAuthorizeTakerCompetitionV3Payout {
  assetAddress: string;
  assetSymbol: string;
  txHash: string;
}

/**
 * @hidden
 */
export interface RestRequestGetKatanaPoints {
  seasonId?: number;
  wallet?: string;
}

/**
 * @hidden
 */
export type KatanaPointsPeriod = {
  sequence: number;
  startsAt: number;
  endsAt: number;
  reviewEndsAt: number;
  points?: string | null;
  isWalletEligible?: boolean;
  walletRank?: PointsProgramRank;
};

/**
 * @hidden
 */
export const PointsProgramRank = {
  bronze: 'bronze',
  silver: 'silver',
  gold: 'gold',
  platinum: 'platinum',
  diamond: 'diamond',
  unranked: 'unranked',
} as const;

/**
 * @hidden
 */
export type PointsProgramRank =
  (typeof PointsProgramRank)[keyof typeof PointsProgramRank];

/**
 * @hidden
 */
export interface RestResponseGetKatanaPoints {
  currentSeasonId: number;
  currentSeasonEndsAt: number;
  currentPeriodWeek: number;
  currentPeriodEndsAt: number;
  pastPeriods: KatanaPointsPeriod[];
  isWalletEligible: boolean;
  walletRank: PointsProgramRank;
  walletTotalRewards: string;
  vbUsdcRewards: string | null;
  katRewards: string | null;
}

/**
 * @hidden
 */
export interface RestRequestGetKatanaPointSeasons {}

/**
 * @hidden
 */
export type RestResponseGetKatanaPointSeasons = Array<{
  seasonId: number;
  isCurrent: boolean;
  isPending: boolean;
  periods: Array<{
    id: number;
    sequence: number;
    startsAt: number;
    endsAt: number;
    reviewEndsAt: number;
  }>;
}>;

/*
 * Builder Rewards
 */

/**
 * @hidden
 */
export interface RestRequestGetBuilderRewards {
  wallet: string;
}

/**
 * @hidden
 */
export interface RestResponseGetBuilderRewards {
  /**
   * Builder code (`B:[A-Za-z0-9]{8}`) when the wallet is registered as a builder
   */
  code?: string;
  makerFeeRate: string;
  takerFeeRate: string;
  program: 'builderRewards';
  assetAddress: string;
  assetSymbol: string;
  quantityEarned: string;
  quantityPaid: string;
  quantityOwed: string;
}

/**
 * @hidden
 */
export interface RestRequestGetBuilderRewardsFills {
  wallet: string;
}

/**
 * @hidden
 */
export interface BuilderRewardFill extends KatanaPerpsFill {
  /**
   * Builder fee earned by the requesting builder wallet on this fill
   */
  builderFee: string;
  /**
   * Which trade side(s) generated the builder fee
   */
  builderFeeSide: 'maker' | 'taker' | 'both';
}

/**
 * @hidden
 */
export interface RestResponseGetBuilderRewardsFills {
  fills: BuilderRewardFill[];
}

/**
 * @hidden
 */
export interface RestRequestGetBuilderRewardsDailyFees {
  wallet: string;
}

/**
 * @hidden
 */
export interface BuilderRewardDailyFeesRow {
  /**
   * Inclusive UTC day range start, in milliseconds
   */
  startsAt: number;
  /**
   * Inclusive UTC day range end, in milliseconds
   */
  endsAt: number;
  builderFees: string;
  uniqueWallets: number;
}

/**
 * @hidden
 */
export interface RestResponseGetBuilderRewardsDailyFees {
  dailyFees: BuilderRewardDailyFeesRow[];
}

/*
 * Fills
 */

/**
 * @see related {@link RestRequestGetFills}
 * @see response {@link RestResponseGetFills}
 *
 * @hidden
 */
export interface RestRequestGetInternalFills
  extends Omit<RestRequestGetFills, 'nonce'> {
  /**
   * Base-quote pairs e.g. `['ETH-USD', 'BTC-USD']`. Ignored if `market` is
   * provided.
   */
  markets?: string[];
  /**
   * Public ID or `client:`-prefixed client order ID of the maker or taker
   * order. If present, only fills that involve the order as the maker or taker
   * are returned.
   */
  orderId?: string;
  /**
   * Paginate by order executions instead of individual fills
   */
  paginateByExecutions?: boolean;
}

/*
 * TWAP orders
 */

/**
 * @hidden
 */
export type RestRequestTwapOrder =
  | RestRequestOrderTypeLimit
  | RestRequestOrderTypeMarket;

/**
 * @hidden
 */
export interface TwapSchedule {
  /**
   * In seconds
   */
  duration: number;
  /**
   * In seconds, must be a divisor of the duration
   */
  frequency: number;
  /**
   * If an execution is attempted while a market is closed, the TWAP strategy/
   * order gets canceled.
   */
  cancelWhenMarketClosed?: boolean;
  /**
   * Don't spread the unfilled quantity over the remaining executions.
   *
   * A TWAP order's total quantity may not be divisible by the fixed execution
   * quantity (due to integer precision limitations and step size adjustments),
   * in which case it has an unfilled remainder left when it ends. The TWAP
   * strategy is then canceled with status "filled".
   */
  executeFixedQuantity?: boolean;
  /**
   * Randomize execution quantities by up to +/-20%
   */
  randomizeExecutionQuantity?: boolean;
}

/**
 * @hidden
 */
export type KatanaPerpsTwapOrderStatus =
  | 'creating'
  | 'running'
  | 'filled'
  | 'canceled'
  | 'expired';

/**
 * @hidden
 */
export type KatanaPerpsTwapOrder = Pick<
  KatanaPerpsOrder,
  | 'market'
  | 'orderId'
  | 'clientOrderId'
  | 'wallet'
  | 'type'
  | 'side'
  | 'originalQuantity'
  | 'executedQuantity'
  | 'cumulativeQuoteQuantity'
  | 'avgExecutionPrice'
  | 'price'
  | 'reduceOnly'
> & {
  status: KatanaPerpsTwapOrderStatus;
  /**
   * In seconds
   */
  duration: number;
  /**
   * In seconds
   */
  frequency: number;
  /**
   * Timestamp in ms
   */
  startsAt: number;
  cancelWhenMarketClosed: boolean;
  executeFixedQuantity: boolean;
  randomizeExecutionQuantity: boolean;
  lastExecutionError?: string;
  cancellationReason?:
    | 'ExecutionDidNotCrossSpread'
    | 'ExecutionError'
    | 'Expired'
    | 'Filled'
    | 'UserAction'
    | string;
};

/**
 * @hidden
 */
export interface RestRequestGetTwapOrders
  extends RestRequestByMarketOptional,
    RestRequestPaginationWithFromId {
  wallet: string;
}

/**
 * @hidden
 */
export interface RestRequestGetTwapOrderExecutionLog
  extends RestRequestPagination {
  wallet: string;
  orderId: string;
}

/**
 * @hidden
 */
export interface KatanaPerpsTwapOrderExecutionLogEntry {
  tick: number;
  /**
   * Timestamp in ms
   */
  executionTimestamp: number;
  executionQuantity: string;
  filledBaseQuantityBeforeExecution: string;
  filledQuoteQuantityBeforeExecution: string;
  filledBaseQuantityAfterExecution?: string;
  filledQuoteQuantityAfterExecution?: string;
  fillIds: string[];
  /**
   * Name of the trading engine's order placement error code
   */
  executionError?: string;
}

/*
 * Iceberg orders
 */

/**
 * @hidden
 */
export const IcebergPriceMode = Object.freeze({
  /**
   * Slices are priced at the order's fixed limit price
   */
  limit: 'limit',
  /**
   * Slices join the best bid (buy) or ask (sell)
   */
  bbo: 'bbo',
  /**
   * Slices are priced at a quote distance from the best bid (buy) or ask
   * (sell), away from the spread
   */
  distanceFromBboInQuote: 'distanceFromBboInQuote',
  /**
   * Slices are priced at a percentage distance from the best bid (buy) or ask
   * (sell), away from the spread
   */
  distanceFromBboInPercent: 'distanceFromBboInPercent',
  /**
   * Slices are priced at the best ask (buy) or bid (sell), i.e. they cross the
   * spread, and the remainder of a slice is added to the books
   */
  oppositeSideBbo: 'oppositeSideBbo',
} as const);

/**
 * @hidden
 */
export type IcebergPriceMode =
  (typeof IcebergPriceMode)[keyof typeof IcebergPriceMode];

/**
 * @hidden
 */
export interface IcebergOrderParameters {
  priceMode: IcebergPriceMode;
  /**
   * Required by the distance price modes: a quote amount for
   * `distanceFromBboInQuote`, or a decimal fraction (e.g. `0.01` for 1%) for
   * `distanceFromBboInPercent`
   */
  priceDistance?: string;
  /**
   * If the price of the next slice would exceed the order's limit price, the
   * order is paused instead of canceled. A paused order resumes when a trade
   * occurs at or within its limit price. Defaults to `false`.
   */
  pauseIfLimitPriceExceeded?: boolean;
  /**
   * In base terms
   */
  quantityPerSlice: string;
}

/**
 * Iceberg orders are limit orders
 *
 * @hidden
 */
export type RestRequestIcebergOrder = RestRequestOrderTypeLimit;

/**
 * @hidden
 */
export type KatanaPerpsIcebergOrderStatus =
  | 'active'
  | 'paused'
  | 'filled'
  | 'canceled';

/**
 * @hidden
 */
export type KatanaPerpsIcebergOrder = Pick<
  KatanaPerpsOrder,
  | 'market'
  | 'orderId'
  | 'clientOrderId'
  | 'wallet'
  | 'side'
  | 'originalQuantity'
  | 'executedQuantity'
  | 'cumulativeQuoteQuantity'
  | 'avgExecutionPrice'
  | 'price'
  | 'reduceOnly'
  | 'timeInForce'
> &
  IcebergOrderParameters &
  Required<Pick<IcebergOrderParameters, 'pauseIfLimitPriceExceeded'>> & {
    status: KatanaPerpsIcebergOrderStatus;
    /**
     * Timestamp in ms
     */
    time: number;
    /**
     * Price of the current slice; present only for active orders
     */
    slicePrice?: string;
    cancellationReason?:
      | 'Expired'
      | 'OrderBookIsEmpty'
      | 'PriceDistanceTooLarge'
      | 'SlicePriceExceedsLimitPrice'
      | 'UserAction'
      | string;
  };

/**
 * @hidden
 */
export interface RestRequestGetIcebergOrders
  extends RestRequestByMarketOptional,
    RestRequestPaginationWithFromId {
  wallet: string;
}
