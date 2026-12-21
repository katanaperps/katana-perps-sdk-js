/* eslint-disable lines-between-class-members */
import * as http from 'http';
import * as https from 'https';

import Axios from 'axios';
import BigNumber from 'bignumber.js';
import { ethers } from 'ethers';

import { REST_API_KEY_HEADER } from '#constants';
import {
  createPrivateKeyTypedDataSigner,
  getDelegatedKeyAuthorizationSignatureTypedData,
  getInitialMarginFractionOverrideSettingsSignatureTypedData,
  getOrderCancellationSignatureTypedData,
  getOrderSignatureTypedData,
  getSetVaultDetailsSignatureTypedData,
  getSetVaultXConnectionSignatureTypedData,
  getWalletAssociationSignatureTypedData,
  getWithdrawalFromManagedAccountByQuantitySignatureTypedData,
  getWithdrawalFromManagedAccountBySharesSignatureTypedData,
  getTransferSignatureTypedData,
  getWithdrawalSignatureTypedData,
} from '#signatures';
import {
  deriveBaseURL,
  isNode,
  createHmacRestRequestSignatureHeader,
  INTERNAL_SYMBOL,
  sanitizeSearchParams,
} from '#utils';

import { getEncodedWithdrawalPayloadForBridgeTarget } from '#bridge/withdraw';
import { RestPublicClient } from '#client/rest/public';
import { BridgeTarget } from '#types/enums/request';

import type * as katanaPerps from '#index';
import type { AnyObj, Paginated } from '#types/utils';
import type {
  AxiosInstance,
  AxiosRequestConfig,
  CreateAxiosDefaults,
} from 'axios';

/**
 * Authenticated API client configuration options.
 *
 * @example
 * ```typescript
 * import { RestAuthenticatedClient } from '@katanaperps/katana-perps-sdk';
 *
 * // Edit the values before for your environment
 * const authenticatedClient = new RestAuthenticatedClient({
 *   sandbox: false,
 *   apiKey: '1f7c4f52-4af7-4e1b-aa94-94fac8d931aa',
 *   apiSecret: 'axuh3ywgg854aq7m73oy6gnnpj5ar9a67szuw5lclbz77zqu0j',
 *   walletPrivateKey: '0x...'
 * });
 * ```
 *
 * <br />
 *
 * ---
 *
 * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/interfaces/RestAuthenticatedClientOptions.html)
 * @see client   {@link RestAuthenticatedClient}
 *
 * @category API Clients
 */
export interface RestAuthenticatedClientOptions {
  /**
   * - Used to authenticate the requesting user making requests to the API.
   */
  apiKey: string;
  /**
   * - Used to compute HMAC signature for authenticated requests
   */
  apiSecret: string;
  /**
   * The private key for the wallet making requests to the API.
   *
   * **Note:** This should always be provided except in advanced use case scenarios.
   *
   * - When **provided**, used to create ECDSA signatures for authenticated requests automatically.
   * - When **not provided**, must provider your own {@link katanaperps.SignTypedData signer} to sign requests
   *   that require an ECDSA signature.
   */
  walletPrivateKey?: string;

  /**
   * - If `true`, the client will point to [Katana Perps Sandbox API](https;//api-docs-v1-perps.katana.network/#sandbox)
   * - If not provided or `false`, will point to the Katana Perps Production API.
   *
   * @defaultValue false
   */
  sandbox?: boolean;

  /* Note that most items below are optional and rarely required for users. */

  /**
   * - Optionally provide a custom baseURL to use instead of the automatically
   *   derived value based on the {@link sandbox} option.
   *
   * @internal
   */
  baseURL?: string;
  /**
   * **Optionally** provide the `exchangeContractAddress` as returned by the public clients
   * {@link RestPublicClient.getExchange getExchange} response's
   * {@link katanaperps.KatanaPerpsExchange.exchangeContractAddress exchangeContractAddress} property.
   *
   * - If not provided, this will be fetched and cached automatically from the public client before
   *   making the first request which requires it.
   *
   * @internal
   */
  exchangeContractAddress?: string;
  /**
   * Optionally provide the `chainId` as returned by the public clients
   * {@link RestPublicClient.getExchange getExchange} response's
   * {@link katanaperps.KatanaPerpsExchange.chainId chainId} property.
   *
   * - If not provided, this will be fetched and cached automatically from the public client before
   *   making the first request which requires it.
   *
   * @internal
   */
  chainId?: number;
  /**
   * Optionally provide the `stargateBridgeAdapterV1KatanaContractAddress` as returned by the public clients
   * {@link RestPublicClient.getExchange getExchange} response's
   * {@link katanaperps.KatanaPerpsExchange.bridgeAdapters.stargateBridgeAdapterV1KatanaContractAddress stargateBridgeAdapterV1KatanaContractAddress}
   * property.
   *
   * - If not provided, this will be fetched and cached automatically from the public client before
   *   making the first request which requires it.
   *
   * @internal
   */
  bridgeAdapterContractAddress?: string;
  /**
   * Optionally provide the `localDepositAdapterV1KatanaContractAddress` as returned by the public clients
   * {@link RestPublicClient.getExchange getExchange} response's
   * {@link katanaperps.KatanaPerpsExchange.bridgeAdapters.localDepositAdapterV1KatanaContractAddress localDepositAdapterV1KatanaContractAddress}
   * property.
   *
   * - If not provided, this will be fetched and cached automatically from the public client before
   *   making the first request which requires it.
   *
   * @internal
   */
  localDepositAdapterContractAddress?: string;
  /**
   * - Changing this value will likely result in a broken client, internal use only.
   *
   * @defaultValue true
   * @internal
   */
  autoCreateHmacHeader?: boolean;
  /**
   * - This is for internal use only and may not work as expected if used.
   *
   * @internal
   */
  axiosConfig?: CreateAxiosDefaults;
}

/**
 * The {@link RestAuthenticatedClient} is used to make authenticated requests to the Katana Perps API.  It includes
 * methods that make requests on behalf of a specific wallet such as creating and cancelling orders.
 *
 * - The client requires the following properties to automatically handle authentication
 *   of requests:
 *   - {@link RestAuthenticatedClientOptions.apiKey apiKey}
 *   - {@link RestAuthenticatedClientOptions.apiSecret apiSecret}
 *   - {@link RestAuthenticatedClientOptions.walletPrivateKey walletPrivateKey}
 * - Optionally, a {@link RestAuthenticatedClientOptions.sandbox sandbox} option can
 *   be set to `true` in order to point to the Katana Perps Sandbox API.
 *
 * @example
 * ```typescript
 * import { RestAuthenticatedClient } from '@katanaperps/katana-perps-sdk';
 *
 * // Edit the values before for your environment
 * const authenticatedClient = new RestAuthenticatedClient({
 *   sandbox: false,
 *   apiKey: '1f7c4f52-4af7-4e1b-aa94-94fac8d931aa',
 *   apiSecret: 'axuh3ywgg854aq7m73oy6gnnpj5ar9a67szuw5lclbz77zqu0j',
 *   walletPrivateKey: '0x...'
 * });
 * ```
 *
 * <br />
 *
 * ---
 *
 * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html)
 * @see options  {@link RestAuthenticatedClientOptions}
 *
 * @category API Clients
 * @category KatanaPerps - Get Market Maker Rewards Epochs
 * @category KatanaPerps - Get Wallets
 * @category KatanaPerps - Get Positions
 * @category KatanaPerps - Associate Wallet
 * @category KatanaPerps - Delegated Keys
 * @category KatanaPerps - Create Order
 * @category KatanaPerps - Cancel Order
 * @category KatanaPerps - Get Orders
 * @category KatanaPerps - Get Fills
 * @category KatanaPerps - Get Payouts
 * @category KatanaPerps - Authorize Payout
 * @category KatanaPerps - Get Deposits
 * @category KatanaPerps - Get Withdrawals
 * @category KatanaPerps - Withdraw Funds
 * @category KatanaPerps - Get Funding Payments
 * @category KatanaPerps - Get Historical PnL
 * @category KatanaPerps - Get WebSocket Token
 */
export class RestAuthenticatedClient {
  /**
   * When creating an authenticated client, a {@link katanaperps.RestPublicClient RestPublicClient} is automatically
   * created and can be used based on the config given for this client.
   *
   * - Can be utilized to fetch public data instead of creating both clients.
   * - Used when fetching the {@link katanaperps.KatanaPerpsExchange.exchangeContractAddress exchangeContractAddress}
   *   and {@link katanaperps.KatanaPerpsExchange.chainId chainId} properties from the public client's
   *   {@link RestPublicClient.getExchange getExchange} method.
   *
   * @example
   * ```typescript
   * import { RestAuthenticatedClient } from '@katanaperps/katana-perps-sdk';
   *
   * // Edit the values before for your environment
   * const client = new RestAuthenticatedClient({
   *   sandbox: true,
   *   apiKey: '1f7c4f52-4af7-4e1b-aa94-94fac8d931aa',
   *   apiSecret: 'axuh3ywgg854aq7m73oy6gnnpj5ar9a67szuw5lclbz77zqu0j',
   *   walletPrivateKey: '0x...'
   * });
   *
   * const wallets = await client.getWallets();
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see client {@link katanaperps.RestPublicClient RestPublicClient}
   *
   * @category Accessors
   */
  readonly public: katanaPerps.RestPublicClient;

  #exchange: null | katanaPerps.KatanaPerpsExchange = null;

  readonly #signer: undefined | katanaPerps.SignTypedData = undefined;

  readonly #apiSecret: string;

  readonly #axiosConfig: RestAuthenticatedClientOptions['axiosConfig'];

  readonly axios: AxiosInstance;

  #config: {
    baseURL: string;
    sandbox: boolean;
    autoCreateHmacHeader: boolean;
  } & Partial<{
    exchangeContractAddress: string;
    chainId: number;
    bridgeAdapterContractAddress: string;
    localDepositAdapterContractAddress: string;
  }>;

  /**
   * Gets the current configured options for the client.
   *
   * - The `baseURL` is automatically derived from the {@link sandbox} option during construction
   *   unless a custom `baseURL` is given.
   * - The `sandbox` will either default to `false` unless provided in the client constructor.
   * - Both `exchangeContractAddress` and `chainId` use the provided values during construction
   *   or are automatically fetched from the {@link public} client.
   *
   * @category Accessors
   *
   * @internal
   */
  public get config() {
    return Object.freeze({
      ...this.#config,
    });
  }

  /**
   * The {@link RestAuthenticatedClient} is used to make authenticated requests to the Katana Perps API.  It includes
   * methods that make requests on behalf of a specific wallet such as creating and cancelling orders.
   *
   * - The client requires the following properties to automatically handle authentication
   *   of requests:
   *   - {@link RestAuthenticatedClientOptions.apiKey apiKey}
   *   - {@link RestAuthenticatedClientOptions.apiSecret apiSecret}
   *   - {@link RestAuthenticatedClientOptions.walletPrivateKey walletPrivateKey}
   * - Optionally, a {@link RestAuthenticatedClientOptions.sandbox sandbox} option can
   *   be set to `true` in order to point to the Katana Perps Sandbox API.
   *
   * @example
   * ```typescript
   * import { RestAuthenticatedClient } from '@katanaperps/katana-perps-sdk';
   *
   * // Edit the values before for your environment
   * const client = new RestAuthenticatedClient({
   *   sandbox: true,
   *   apiKey: '1f7c4f52-4af7-4e1b-aa94-94fac8d931aa',
   *   apiSecret: 'axuh3ywgg854aq7m73oy6gnnpj5ar9a67szuw5lclbz77zqu0j',
   *   walletPrivateKey: '0x...'
   * });
   *
   * const wallets = await client.getWallets();
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/WebSocketClient.html)
   * @see options {@link RestAuthenticatedClientOptions}
   *
   * @category Constructor
   */
  public constructor(options: RestAuthenticatedClientOptions) {
    const {
      sandbox = false,
      exchangeContractAddress,
      chainId,
      bridgeAdapterContractAddress,
      localDepositAdapterContractAddress,
      autoCreateHmacHeader = true,
    } = options;

    const baseURL = deriveBaseURL({
      sandbox,
      api: 'rest',
      overrideBaseURL: options.baseURL ?? options.axiosConfig?.baseURL,
    });

    if (!baseURL) {
      throw new Error(
        `Invalid configuration, baseURL could not be derived (sandbox? ${String(
          sandbox,
        )})`,
      );
    }

    this.#config = {
      baseURL,
      sandbox,
      bridgeAdapterContractAddress,
      localDepositAdapterContractAddress,
      exchangeContractAddress,
      chainId,
      autoCreateHmacHeader,
    };

    this.public = new RestPublicClient({
      apiKey: options.apiKey,
      baseURL,
      sandbox,
    });

    this.#axiosConfig = Object.freeze({
      paramsSerializer(params) {
        return sanitizeSearchParams(params ?? {}).toString();
      },
      ...(isNode ?
        {
          httpAgent:
            options.axiosConfig?.httpAgent ??
            new http.Agent({ keepAlive: true }),
          httpsAgent:
            options.axiosConfig?.httpsAgent ??
            new https.Agent({ keepAlive: true }),
        }
      : {}),
      ...(options.axiosConfig ?? {}),

      baseURL,
      headers: {
        ...(options.axiosConfig?.headers ?? {
          [REST_API_KEY_HEADER]: options.apiKey,
        }),
      },
    });

    this.#apiSecret = options.apiSecret;

    if (options.walletPrivateKey) {
      this.#signer = createPrivateKeyTypedDataSigner(options.walletPrivateKey);
    }

    this.axios = Axios.create(this.#axiosConfig);

    if (options.axiosConfig?.headers) {
      Object.assign(
        this.axios.defaults.headers.common,
        options.axiosConfig.headers,
      );
    }
  }

  /**
   * <br />
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - HTTP Request:      `GET /v1/marketMakerRewardsV1/epoch`
   * > - Endpoint Security: [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - API Key Scope:     [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * <br />
   *
   * <details>
   *  <summary><span style="font-size:1.4em;font-weight:bold;">About Overloads</span></summary>
   *    <p>
   *      This method has two overloads to provide type-safe responses:
   *      <ul>
   *      <li>
   *        Calling this method with a {@link katanaperps.RestRequestGetMarketMakerRewardsEpochWithWallet.wallet wallet}
   *        parameter returns {@link katanaperps.MarketMakerRewardsEpochDetailedWithWallet MarketMakerRewardsEpochDetailedWithWallet}
   *      </li>
   *      <li>
   *        Calling this method without a {@link katanaperps.RestRequestGetMarketMakerRewardsEpochWithWallet.wallet wallet}
   *        parameter returns {@link katanaperps.MarketMakerRewardsEpochDetailedWithoutWallet MarketMakerRewardsEpochDetailedWithoutWallet}
   *      </li>
   *    </ul>
   * </p>
   * </details>
   * <br />
   *
   * <br />
   *
   * <h3>Overload 1: With Wallet</h3>
   *
   * <p>The Get Epoch endpoint provides detailed information about
   * epoch configuration as well as wallet epoch performance.</p>
   *
   * > When **providing** a wallet address, the resulting response will
   * > be {@link katanaperps.MarketMakerRewardsEpochDetailedWithWallet MarketMakerRewardsEpochDetailedWithWallet}
   */
  public async getMarketMakerRewardsEpoch(
    params: katanaPerps.RestRequestGetMarketMakerRewardsEpochWithWallet,
  ): Promise<katanaPerps.MarketMakerRewardsEpochDetailedWithWallet>;
  /**
   * <h3>Overload 2: Without Wallet</h3>
   *
   * > When **not** providing a {@link katanaperps.RestRequestGetMarketMakerRewardsEpochWithWallet.wallet wallet},
   * > the resulting response will be {@link katanaperps.MarketMakerRewardsEpochDetailedWithoutWallet MarketMakerRewardsEpochDetailedWithoutWallet}
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getMarketMakerRewardsEpoch)
   * @see request   {@link katanaperps.RestRequestGetMarketMakerRewardsEpoch RestRequestGetMarketMakerRewardsEpoch}
   * @see response  {@link katanaperps.RestResponseGetMarketMakerRewardsEpoch RestResponseGetMarketMakerRewardsEpoch}
   * @see type      {@link katanaperps.KatanaPerpsMarketMakerRewardsEpoch KatanaPerpsMarketMakerRewardsEpoch}
   * @see related   {@link getMarketMakerRewardsEpochs this.getMarketMakerRewardsEpochs}
   *
   * @category Rewards & Payouts
   */
  public async getMarketMakerRewardsEpoch(
    params: katanaPerps.RestRequestGetMarketMakerRewardsEpochWithoutWallet,
  ): Promise<katanaPerps.MarketMakerRewardsEpochDetailedWithoutWallet>;
  public async getMarketMakerRewardsEpoch<
    R extends katanaPerps.RestRequestGetMarketMakerRewardsEpoch,
  >(params: R) {
    return this.get<katanaPerps.RestResponseGetMarketMakerRewardsEpoch<R>>(
      '/marketMakerRewardsV1/epoch',
      params,
    );
  }

  /**
   * The Get Epochs endpoint provides a list of the defined
   * market maker rewards epochs.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - HTTP Request:      `GET /v1/marketMakerRewardsV1/epochs`
   * > - Endpoint Security: [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - API Key Scope:     [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * @see typedoc   [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getMarketMakerRewardsEpochs)
   * @see request   {@link katanaperps.RestRequestGetMarketMakerRewardsEpochs RestRequestGetMarketMakerRewardsEpochs}
   * @see response  {@link katanaperps.RestResponseGetMarketMakerRewardsEpochs RestResponseGetMarketMakerRewardsEpochs}
   * @see type      {@link katanaperps.KatanaPerpsMarketMakerRewardsEpochSummary KatanaPerpsMarketMakerRewardsEpochSummary}
   * @see related   {@link getMarketMakerRewardsEpoch client.getMarketMakerRewardsEpoch}
   *
   * @category Rewards & Payouts
   */
  public async getMarketMakerRewardsEpochs(
    params: katanaPerps.RestRequestGetMarketMakerRewardsEpochs = {},
  ) {
    return this.get<katanaPerps.RestResponseGetMarketMakerRewardsEpochs>(
      '/marketMakerRewardsV1/epochs',
      params,
    );
  }

  /**
   * Associates a wallet with an API account, allowing access to private data such as fills.
   * Associating a wallet with an API account is often the first step in interacting with private
   * read endpoints.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/wallets`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns the {@link katanaperps.KatanaPerpsWallet KatanaPerpsWallet} which was associated by the request.
   *
   * ---
   *
   * @example
   * ```typescript
   * const wallet = await client.associateWallet({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#associateWallet)
   * @see request  {@link katanaperps.RestRequestAssociateWallet RestRequestAssociateWallet}
   * @see response {@link katanaperps.RestResponseAssociateWallet RestResponseAssociateWallet}
   * @see type     {@link katanaperps.KatanaPerpsWallet KatanaPerpsWallet}
   *
   * @category Wallets & Positions
   */
  public async associateWallet(
    params: katanaPerps.RestRequestAssociateWallet,
    referralCode?: string,
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.post<katanaPerps.RestResponseAssociateWallet>('/wallets', {
      referralCode,
      parameters: params,
      signature: await signer(
        ...getWalletAssociationSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    } satisfies katanaPerps.RestRequestAssociateWalletSigned);
  }

  /**
   * Returns information about the wallets associated with the API account.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/wallets`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   *  - An array of {@link katanaperps.KatanaPerpsWallet KatanaPerpsWallet} objects representing all associated wallets.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getWallets)
   * @see request  {@link katanaperps.RestRequestGetWallets RestRequestGetWallets}
   * @see response {@link katanaperps.RestResponseGetWallets RestResponseGetWallets}
   * @see type     {@link katanaperps.KatanaPerpsWallet KatanaPerpsWallet}
   *
   * @category Wallets & Positions
   */
  public async getWallets(params: katanaPerps.RestRequestGetWallets) {
    return this.get<katanaPerps.RestResponseGetWallets>('/wallets', params);
  }

  /**
   * Returns all wallet addresses associated with the API key used to make the
   * request, sorted alphabetically.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/walletList`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   *  - A {@link katanaperps.KatanaPerpsWalletList KatanaPerpsWalletList} object with the
   *    addresses of all associated wallets.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getWalletList)
   * @see request  {@link katanaperps.RestRequestGetWalletList RestRequestGetWalletList}
   * @see response {@link katanaperps.RestResponseGetWalletList RestResponseGetWalletList}
   * @see type     {@link katanaperps.KatanaPerpsWalletList KatanaPerpsWalletList}
   *
   * @category Wallets & Positions
   */
  public async getWalletList(params: katanaPerps.RestRequestGetWalletList) {
    return this.get<katanaPerps.RestResponseGetWalletList>(
      '/walletList',
      params,
    );
  }

  /**
   * Returns delegated keys authorized for the requested wallet.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/delegatedKeys`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getDelegatedKeys)
   * @see request  {@link katanaperps.RestRequestGetDelegatedKeys RestRequestGetDelegatedKeys}
   * @see response {@link katanaperps.RestResponseDelegatedKeyEntry RestResponseDelegatedKeyEntry}
   *
   * @category Wallets & Positions
   */
  public async getDelegatedKeys(
    params: katanaPerps.RestRequestGetDelegatedKeys,
  ) {
    return this.get<katanaPerps.RestResponseDelegatedKeyEntry[]>(
      '/delegatedKeys',
      params,
    );
  }

  /**
   * Authorizes a delegated public key for API trading on behalf of the custody wallet (signed).
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/delegatedKeys`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Trade](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * Optional `name` on the request is a client label and must be **64 characters or fewer** when provided.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#authorizeDelegatedKey)
   * @see request  {@link katanaperps.RestRequestAuthorizeDelegatedKeyParameters RestRequestAuthorizeDelegatedKeyParameters}
   * @see response {@link katanaperps.RestResponseDelegatedKeyEntry RestResponseDelegatedKeyEntry}
   *
   * @category Wallets & Positions
   */
  public async authorizeDelegatedKey(
    params: katanaPerps.RestRequestAuthorizeDelegatedKeyParameters,
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.post<katanaPerps.RestResponseDelegatedKeyEntry>(
      '/delegatedKeys',
      {
        parameters: params,
        signature: await signer(
          ...getDelegatedKeyAuthorizationSignatureTypedData(
            {
              delegatedKey: params.delegatedKey,
              nonce: params.nonce,
            },
            exchangeContractAddress,
            chainId,
            this.#config.sandbox,
          ),
        ),
      } satisfies katanaPerps.RestRequestAuthorizeDelegatedKeySigned,
    );
  }

  /**
   * Revokes a previously authorized delegated key (signed).
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `DELETE /v1/delegatedKeys`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Trade](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * @returns
   * - The removed delegated key {@link katanaperps.RestResponseRemoveDelegatedKey RestResponseRemoveDelegatedKey}
   *   (same fields as {@link katanaperps.RestResponseDelegatedKeyEntry RestResponseDelegatedKeyEntry}).
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#removeDelegatedKey)
   * @see request  {@link katanaperps.RestRequestRemoveDelegatedKeyParameters RestRequestRemoveDelegatedKeyParameters}
   * @see response {@link katanaperps.RestResponseRemoveDelegatedKey RestResponseRemoveDelegatedKey}
   *
   * @category Wallets & Positions
   */
  public async removeDelegatedKey(
    params: katanaPerps.RestRequestRemoveDelegatedKeyParameters,
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ): Promise<katanaPerps.RestResponseRemoveDelegatedKey> {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.delete<katanaPerps.RestResponseRemoveDelegatedKey>(
      '/delegatedKeys',
      {
        parameters: params,
        signature: await signer(
          ...getDelegatedKeyAuthorizationSignatureTypedData(
            {
              delegatedKey: params.delegatedKey,
              nonce: params.nonce,
            },
            exchangeContractAddress,
            chainId,
            this.#config.sandbox,
          ),
        ),
      } satisfies katanaPerps.RestRequestRemoveDelegatedKeySigned,
    );
  }

  /**
   * Get Positions
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/positions`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   *  - An array of {@link katanaperps.KatanaPerpsPosition KatanaPerpsPosition} objects representing all matching positions based
   *    on your requested params.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getPositions)
   * @see request  {@link katanaperps.RestRequestGetPositions RestRequestGetPositions}
   * @see response {@link katanaperps.RestResponseGetPositions RestResponseGetPositions}
   * @see type     {@link katanaperps.KatanaPerpsPosition KatanaPerpsPosition}
   *
   * @category Wallets & Positions
   */
  public async getPositions(params: katanaPerps.RestRequestGetPositions) {
    return this.get<katanaPerps.RestResponseGetPositions>('/positions', params);
  }

  /**
   * Create and submit an order to the matching engine.
   *
   * - It is recommended to use the {@link katanaPerps.OrderType OrderType} enum when creating
   *   your requests. This provides inline documentation and ensures accuracy of the values.
   * - Check out the {@link katanaperps.RestRequestOrder RestRequestOrder} type for an overview
   *   of the various parameters needed for different order types.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/orders`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Trade](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   *  - Returns the {@link katanaPerps.KatanaPerpsOrder KatanaPerpsOrder} which was created by the request.
   *
   * ---
   *
   * @example
   * ```typescript
   * import { OrderType, OrderSide } from '@katanaperps/katana-perps-sdk';
   *
   * try {
   *   const order = await client.createOrder({
   *     // always use the enum and define it first so that
   *     // the type of this params object change to the
   *     // appropriate interface with completion hints in IDE!
   *     type: OrderType.market,
   *     // this object is now narrowed to
   *     // interface: RestRequestOrderTypeMarket
   *     side: OrderSide.buy,
   *     nonce: uuidv1(),
   *     wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   *     market: 'ETH-USD',
   *     quantity: '10.00000000'
   *   });
   * } catch(e) {
   *   // order placement failed with an unexpected error
   *   // you may use isAxiosError(e) for stronger typing here if desired
   *   if (e.response?.data?.code === 'INSUFFICIENT_FUNDS') {
   *      // handle insufficient funds errors
   *      console.log('Insufficient funds to create order');
   *   }
   * }
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#createOrder)
   * @see request  {@link katanaperps.RestRequestOrder RestRequestOrder}
   * @see response {@link katanaperps.RestResponseGetOrder RestResponseGetOrder}
   * @see type     {@link katanaPerps.KatanaPerpsOrder KatanaPerpsOrder}
   *
   * @category Orders
   */
  public async createOrder<T extends katanaPerps.OrderType>(
    params: katanaPerps.RestRequestOrder & { type: T },
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.post<katanaPerps.RestResponseGetOrder>('/orders', {
      parameters: params,
      signature: await signer(
        ...getOrderSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    });
  }

  /**
   * Cancel multiple matching orders using one of the following methods:
   *
   * - By {@link katanaperps.RestRequestCancelOrdersByWallet.wallet wallet} (params: {@link katanaperps.RestRequestCancelOrdersByWallet RestRequestCancelOrdersByWallet})
   * - By {@link katanaperps.RestRequestCancelOrdersByMarket.wallet wallet} & {@link katanaperps.RestRequestCancelOrdersByMarket.market market} (params: {@link katanaperps.RestRequestCancelOrdersByMarket RestRequestCancelOrdersByMarket})
   * - By {@link katanaperps.RestRequestCancelOrdersByMarket.wallet wallet} & {@link katanaperps.RestRequestCancelOrdersByOrderIds.orderIds orderIds} (params: {@link katanaperps.RestRequestCancelOrdersByOrderIds RestRequestCancelOrdersByOrderIds})
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `DELETE /v1/orders`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Trade](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns an array of cancelled orders matching {@link katanaperps.KatanaPerpsCanceledOrder KatanaPerpsCanceledOrder}
   *
   * ---
   *
   * @example
   * ```typescript
   * const allOrders = client.cancelOrders({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   * });
   *
   * const ordersForMarket = client.cancelOrders({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   *   market: 'ETH-USD'
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#cancelOrders)
   * @see request  {@link katanaperps.RestRequestCancelOrders RestRequestCancelOrders}
   * @see response {@link katanaperps.RestResponseCancelOrders RestResponseCancelOrders}
   * @see type     {@link katanaperps.KatanaPerpsCanceledOrder KatanaPerpsCanceledOrder}
   * @see related  {@link cancelOrder client.cancelOrder}
   *
   * @category Orders
   */
  public async cancelOrders(
    params: katanaPerps.RestRequestCancelOrders,
    signer: katanaPerps.SignTypedData | undefined = this.#signer,
  ) {
    return this.makeCancelOrdersRequest('/orders', params, signer);
  }

  private async makeCancelOrdersRequest(
    endpoint: string,
    params: katanaPerps.RestRequestCancelOrders,
    signer: katanaPerps.SignTypedData | undefined = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.delete<katanaPerps.RestResponseCancelOrders>(endpoint, {
      parameters: params,
      signature: await signer(
        ...getOrderCancellationSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    });
  }

  /**
   * Returns an order matching your {@link katanaperps.RestRequestGetOrder.orderId orderId} request parameter.
   *
   * - Can be an order's {@link katanaPerps.KatanaPerpsOrder.orderId orderId}
   * - To get an order by its {@link katanaPerps.KatanaPerpsOrder.clientOrderId clientOrderId},
   *   you should prefix the value with `client:`.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/orders`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getOrder)
   * @see request  {@link katanaperps.RestRequestGetOrder RestRequestGetOrder}
   * @see response {@link katanaperps.RestResponseGetOrder RestResponseGetOrder}
   * @see type     {@link katanaPerps.KatanaPerpsOrder KatanaPerpsOrder}
   * @see related  {@link getOrders client.getOrders}
   *
   * @category Orders
   */
  public async getOrder(params: katanaPerps.RestRequestGetOrder) {
    return this.get<katanaPerps.RestResponseGetOrder>('/orders', params);
  }

  /**
   * Returns information about open and past {@link katanaPerps.KatanaPerpsOrder orders}.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/orders`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit},
   * > {@link katanaperps.RestRequestPaginationWithFromId.fromId fromId}
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getOrders)
   * @see request  {@link katanaperps.RestRequestGetOrders RestRequestGetOrders}
   * @see response {@link katanaperps.RestResponseGetOrders RestResponseGetOrders}
   * @see type     {@link katanaPerps.KatanaPerpsOrder KatanaPerpsOrder}
   * @see related  {@link getOrder client.getOrder}
   *
   * @category Orders
   */
  public async getOrders(params: katanaPerps.RestRequestGetOrders) {
    return this.get<katanaPerps.RestResponseGetOrders>('/orders', params);
  }

  /**
   * Get a single fill from the API by your requests {@link katanaperps.RestRequestGetFill.fillId fillId}
   * parameter.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/fills`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getFill)
   * @see request  {@link katanaperps.RestRequestGetFill RestRequestGetFill}
   * @see response {@link katanaperps.RestResponseGetFill RestResponseGetFill}
   * @see type     {@link katanaperps.KatanaPerpsFill KatanaPerpsFill}
   * @see related  {@link getFills client.getFills}
   *
   * @category Fills & Historical
   */
  public async getFill(params: katanaPerps.RestRequestGetFill) {
    return this.get<katanaPerps.RestResponseGetFill>('/fills', params);
  }

  /**
   * Get an array of {@link KatanaPerpsFill} objects matching your request parameters.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/fills`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit},
   * > {@link katanaperps.RestRequestPaginationWithFromId.fromId fromId}
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getFills)
   * @see request  {@link katanaperps.RestRequestGetFills RestRequestGetFills}
   * @see response {@link katanaperps.RestResponseGetFills RestResponseGetFills}
   * @see type     {@link katanaperps.KatanaPerpsFill KatanaPerpsFill}
   * @see related  {@link getFill client.getFill}
   *
   * @category Fills & Historical
   */
  public async getFills(params: katanaPerps.RestRequestGetFills) {
    return this.get<katanaPerps.RestResponseGetFills>('/fills', params);
  }

  /**
   * Returns information about a payout program and the requested wallets earned/paid amounts for
   * the program.
   *
   * - Includes the data required to authorize a payout using the `distribute`
   *   function of the escrow contract.
   * - Throws an error if the {@link katanaperps.KatanaPerpsPayoutProgram.quantityOwed quantityOwed}
   *   is `0`
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/payouts`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @example
   * ```typescript
   * import { PayoutProgram } from '@katanaperps/katana-perps-sdk';
   *
   * // create client
   *
   * await client.authorizePayout({
   *  wallet: '0x...',
   *  nonce: uuidv1(),
   *  // use the PayoutProgram enum for inline auto completion
   *  program: PayoutProgram.tradingRewardsV2
   * });
   * ```
   *
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#authorizePayout)
   * @see request  {@link katanaperps.RestRequestAuthorizePayout RestRequestAuthorizePayout}
   * @see response {@link katanaperps.RestResponseAuthorizePayout RestResponseAuthorizePayout}
   * @see type     {@link katanaperps.KatanaPerpsPayoutProgramAuthorization KatanaPerpsPayoutProgramAuthorization}
   *
   * @category Rewards & Payouts
   */
  public async authorizePayout(params: katanaPerps.RestRequestAuthorizePayout) {
    return this.post<katanaPerps.RestResponseAuthorizePayout>(
      '/payouts',
      params,
    );
  }

  /**
   * Returns information about a payout program and the requested wallets
   * earned/paid amounts for the program.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**       `GET /v1/payouts`
   * > - **Endpoint Security:**  [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**      [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**         `None`
   * ---
   *
   * @example
   * ```typescript
   * import { PayoutProgram } from '@katanaperps/katana-perps-sdk';
   *
   * // create client
   *
   * await client.getPayouts({
   *  wallet: '0x...',
   *  nonce: uuidv1(),
   *  // use the PayoutProgram enum for inline auto completion
   *  program: PayoutProgram.tradingRewardsV2
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getPayouts)
   * @see request  {@link katanaperps.RestRequestGetPayouts RestRequestGetPayouts}
   * @see response {@link katanaperps.RestResponseGetPayouts RestResponseGetPayouts}
   * @see type     {@link katanaperps.KatanaPerpsPayoutProgram KatanaPerpsPayoutProgram}
   *
   * @category Rewards & Payouts
   */
  public async getPayouts(params: katanaPerps.RestRequestGetPayouts) {
    return this.get<katanaPerps.RestResponseGetPayouts>('/payouts', params);
  }

  /**
   * Returns information about deposits made by a wallet.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/deposits`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns a single {@link katanaperps.KatanaPerpsDeposit KatanaPerpsDeposit} object matching your parameters.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getDeposit)
   * @see request  {@link katanaperps.RestRequestGetDeposit RestRequestGetDeposit}
   * @see response {@link katanaperps.RestResponseGetDeposit RestResponseGetDeposit}
   * @see type     {@link katanaperps.KatanaPerpsDeposit KatanaPerpsDeposit}
   * @see related  {@link getDeposits client.getDeposits}
   *
   * @category Deposits & Withdrawals
   */
  public async getDeposit(params: katanaPerps.RestRequestGetDeposit) {
    return this.get<katanaPerps.RestResponseGetDeposit>('/deposits', params);
  }

  /**
   * Returns information about deposits made by a wallet.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/deposits`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit},
   * > {@link katanaperps.RestRequestPaginationWithFromId.fromId fromId}
   * ---
   *
   * @returns
   * - Returns an array of {@link katanaperps.KatanaPerpsDeposit KatanaPerpsDeposit} objects matching your parameters.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getDeposits)
   * @see request  {@link katanaperps.RestRequestGetDeposits RestRequestGetDeposits}
   * @see response {@link katanaperps.RestResponseGetDeposits RestResponseGetDeposits}
   * @see type     {@link katanaperps.KatanaPerpsDeposit KatanaPerpsDeposit}
   * @see related  {@link getDeposit client.getDeposit}
   *
   * @category Deposits & Withdrawals
   */
  public async getDeposits(params: katanaPerps.RestRequestGetDeposits) {
    return this.get<katanaPerps.RestResponseGetDeposits>('/deposits', params);
  }

  /**
   * A convenience method that helps capture the appropriate value for the
   * {@link withdraw} method's {@link katanaperps.RestRequestWithdrawFundsBase.maximumGasFee maximumGasFee}
   * parameter.
   *
   * - Calls `publicClient.getGasFees` and adds the defined `maximumSlippagePercent` to it.
   * - User should then confirm the value is acceptable before calling {@link withdraw} method.
   * - If gas were `0.05000000` and `maximumSlippagePercent` is `0.10000000` (10%) then result would be `0.05500000`
   * - The value is represented in USD.
   *
   * ---
   *
   * @returns
   * - A value indicating the max gas fee that should be allowed (in USD) based on the
   *   core gas fee with your `maximumSlippagePercent` added.  This value should always
   *   be validated by your application before calling {@link withdraw} method with this
   *   as your {@link katanaperps.RestRequestWithdrawFundsBase.maximumGasFee maximumGasFee}
   *   parameter.
   *
   * ---
   *
   * @example
   * ```typescript
   * // returns the max gas fee in USD you will accept for a withdrawal
   * const maximumGasFee = await client.calculateWithdrawalMaximumGasFee({
   *  bridgeTarget: BridgeTarget.STARGATE_ETHEREUM,
   *  // 10% slippage alllowed (default)
   *  maximumSlippagePercent: '0.10000000'
   * });
   *
   * // never pay more than $1 USD in gas fees to withdrawal
   * if (Number(maximumGasFee) >= 1) {
   *  throw new Error('Too Much Gas cost to Withdraw! ${maximumGasFee} USD >= 1 USD!');
   * }
   *
   * const withdrawal = await client.withdraw({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   *   quantity: '100.00000000',
   *   maximumGasFee,
   *   bridgeTarget: BridgeTarget.STARGATE_ETHEREUM
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc   [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#calculateWithdrawalMaximumGasFee)
   * @see related {@link withdraw client.withdraw}
   */
  public async calculateWithdrawalMaximumGasFee({
    bridgeTarget,
    maximumSlippagePercent,
  }: {
    /**
     * The bridge target for the withdrawal of funds.
     *
     * - Utilize the {@link BridgeTarget} enum for convenience and
     *   auto-completion.
     * - Automatically calculates the {@link bridgeAdapterAddress} &
     *   {@link bridgeAdapterPayload} parameters for the targeted network.
     *
     * @see enum {@link BridgeTarget}
     */
    bridgeTarget: katanaPerps.BridgeTarget;
    /**
     *  Maximum slippage percent in pips percent format (ex `0.10000000` for 10%)
     *
     * @example
     * ```typescript
     * // 10%
     * '0.10000000'
     * ```
     */
    maximumSlippagePercent: string;
  }) {
    const maximumSlippagePercentBN = BigNumber(maximumSlippagePercent);

    if (maximumSlippagePercentBN.gt(1) || maximumSlippagePercentBN.lt(0)) {
      throw new Error(
        `maximumSlippagePercent must be a value between 0 and 1. Value of ${maximumSlippagePercent} was provided`,
      );
    }

    const gasFees = await this.public.getGasFees();
    const fees = gasFees.withdrawal[bridgeTarget];

    if (!fees) {
      // in testnet we only define katana so need this - mainnet should have all of them.
      throw new Error(
        `Could not estimate withdrawal maximumGasFee for ${bridgeTarget} as the "gasFees" endpoint does not provide the gas fee for the target.`,
      );
    }

    const slippage = BigNumber(fees).multipliedBy(maximumSlippagePercent);

    return BigNumber(fees).plus(slippage).toFixed(8, BigNumber.ROUND_DOWN);
  }

  /**
   * Withdraw funds from the exchange.
   *
   * - Unlike deposits, withdrawals are initiated via this REST API endpoint.
   * - Once the withdrawal is validated, Katana Perps automatically dispatches the
   *   resulting transaction to send funds to the wallet.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/withdrawals`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Withdraw](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns an {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal} object providing the details of the
   *   withdrawal.
   *
   * ---
   *
   * @example
   * ```typescript
   * // returns the max gas fee in USD you will accept for a withdrawal
   * const maximumGasFee = await client.calculateWithdrawalMaximumGasFee({
   *  bridgeTarget: BridgeTarget.STARGATE_ETHEREUM,
   *  // 10% slippage alllowed (default)
   *  maximumSlippagePercent: '0.10000000'
   * });
   *
   * // never pay more than $1 USD in gas fees to withdrawal
   * if (Number(maximumGasFee) >= 1) {
   *  throw new Error('Too Much Gas cost to Withdraw! ${maximumGasFee} USD >= 1 USD!');
   * }
   *
   * const withdrawal = await client.withdraw({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   *   quantity: '100.00000000',
   *   maximumGasFee,
   *   bridgeTarget: BridgeTarget.STARGATE_ETHEREUM
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#withdraw)
   * @see request  {@link katanaperps.RestRequestWithdrawFunds RestRequestWithdrawFunds}
   * @see response {@link katanaperps.RestResponseWithdrawFunds RestResponseWithdrawFunds}
   * @see type     {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal}
   * @see related  {@link calculateWithdrawalMaximumGasFee}
   *
   * @category Deposits & Withdrawals
   */
  public async withdraw(
    $params:
      | katanaPerps.RestRequestWithdrawFundsSDK
      | katanaPerps.RestRequestWithdrawFunds,
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress, bridgeAdapterContractAddress } =
      await this.getContractAndChainId();

    let params: katanaPerps.RestRequestWithdrawFunds;

    if ($params.bridgeTarget) {
      const { bridgeTarget, ...rest } = $params;
      params = {
        ...rest,
        ...getWithdrawalRequestBridgeAdapterParametersForTarget(
          bridgeTarget,
          bridgeAdapterContractAddress,
          this.#config.sandbox,
        ),
      };
    } else {
      params = $params;
    }

    return this.post<katanaPerps.RestResponseWithdrawFunds>('/withdrawals', {
      parameters: params,
      signature: await signer(
        ...getWithdrawalSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    });
  }

  /**
   * Transfer collateral to another wallet without leaving the exchange.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/transfers`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Withdraw](https://api-docs-v1-perps.katana.network/#api-keys)
   * ---
   *
   * @example
   * ```typescript
   * const transfer = await client.transfer({
   *   nonce: uuidv1(),
   *   wallet: '0xA71C4aeeAabBBB8D2910F41C2ca3964b81F7310d',
   *   targetWallet: '0x8bC1a9B2b6b1a17c8574c9E3fC5A2c2b1DfF9D1e',
   *   quantity: '100.00000000',
   *   maximumGasFee: '0.00000000',
   * });
   * ```
   *
   * <br />
   *
   * ---
   *
   * @see request  {@link katanaperps.RestRequestTransferFunds RestRequestTransferFunds}
   * @see response {@link katanaperps.RestResponseTransferFunds RestResponseTransferFunds}
   * @see type     {@link katanaperps.KatanaPerpsOutgoingTransfer KatanaPerpsOutgoingTransfer}
   *
   * @category Deposits & Withdrawals
   */
  public async transfer(
    params: katanaPerps.RestRequestTransferFunds,
    signer: undefined | katanaPerps.SignTypedData = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.post<katanaPerps.RestResponseTransferFunds>('/transfers', {
      parameters: params,
      signature: await signer(
        ...getTransferSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    });
  }

  /**
   * Returns information about a single withdrawal matching the request.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/withdrawals`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns an {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal} object matching your request.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getWithdrawal)
   * @see request  {@link katanaperps.RestRequestGetWithdrawal RestRequestGetWithdrawal}
   * @see response {@link katanaperps.RestResponseGetWithdrawal RestResponseGetWithdrawal}
   * @see type     {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal}
   * @see related  {@link getWithdrawals client.getWithdrawals}
   *
   * @category Deposits & Withdrawals
   */
  public async getWithdrawal(params: katanaPerps.RestRequestGetWithdrawal) {
    return this.get<katanaPerps.RestResponseGetWithdrawal>(
      '/withdrawals',
      params,
    );
  }

  /**
   * Returns information about withdrawals to a wallet.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/withdrawals`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit},
   * > {@link katanaperps.RestRequestPaginationWithFromId.fromId fromId}
   * ---
   *
   * @returns
   * - Returns an array of {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal} objects matching your request.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getWithdrawals)
   * @see request  {@link katanaperps.RestRequestGetWithdrawals RestRequestGetWithdrawals}
   * @see response {@link katanaperps.RestResponseGetWithdrawals RestResponseGetWithdrawals}
   * @see type     {@link katanaperps.KatanaPerpsWithdrawal KatanaPerpsWithdrawal}
   * @see related  {@link getWithdrawal client.getWithdrawal}
   *
   * @category Deposits & Withdrawals
   */
  public async getWithdrawals(params: katanaPerps.RestRequestGetWithdrawals) {
    return this.get<katanaPerps.RestResponseGetWithdrawals>(
      '/withdrawals',
      params,
    );
  }

  /**
   * Get Funding Payments for wallet matching {@link katanaperps.KatanaPerpsFundingPayment KatanaPerpsFundingPayment}
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/fundingPayments`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit}
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getFundingPayments)
   * @see request  {@link katanaperps.RestRequestGetFundingPayments RestRequestGetFundingPayments}
   * @see response {@link katanaperps.RestResponseGetFundingPayments RestResponseGetFundingPayments}
   * @see type     {@link katanaperps.KatanaPerpsFundingPayment KatanaPerpsFundingPayment}
   *
   * @category Fills & Historical
   */
  public async getFundingPayments<
    R = katanaPerps.RestResponseGetFundingPayments,
  >(params: katanaPerps.RestRequestGetFundingPayments) {
    return this.get<R>('/fundingPayments', params);
  }

  /**
   * Override minimum Initial Margin Fraction for wallet for a market
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `POST /v1/initialMarginFractionOverride`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * ---
   *
   * @returns
   * - Returns an {@link katanaperps.KatanaPerpsInitialMarginFractionOverride KatanaPerpsInitialMarginFractionOverride}
   *   object providing the details of the new  setting.

   *
   * @category Wallets & Positions
   */
  public async setInitialMarginFractionOverride<
    R = katanaPerps.RestResponseSetInitialMarginFractionOverride,
  >(
    params: katanaPerps.RestRequestSetInitialMarginFractionOverride,
    signer: katanaPerps.SignTypedData | undefined = this.#signer,
  ) {
    ensureSigner(signer);

    const { chainId, exchangeContractAddress } =
      await this.getContractAndChainId();

    return this.post<R>('/initialMarginFractionOverride', {
      parameters: params,
      signature: await signer(
        ...getInitialMarginFractionOverrideSettingsSignatureTypedData(
          params,
          exchangeContractAddress,
          chainId,
          this.#config.sandbox,
        ),
      ),
    });
  }

  /**
   * Get Initial Margin Fraction overrides for wallet for a market or all markets
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/initialMarginFractionOverride`
   * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * ---
   *
   * @returns
   * - Returns an {@link katanaperps.KatanaPerpsInitialMarginFractionOverride KatanaPerpsInitialMarginFractionOverride}
   *   object providing the details of the setting.

   *
   * @category Wallets & Positions
   */
  public async getInitialMarginFractionOverride<
    R = katanaPerps.RestResponseGetInitialMarginFractionOverride,
  >(params: katanaPerps.RestRequestGetInitialMarginFractionOverride) {
    return this.get<R>('/initialMarginFractionOverride', params);
  }

  /**
   * Get Historical PnL for the wallet / market matching {@link katanaperps.KatanaPerpsHistoricalProfitLoss KatanaPerpsHistoricalProfitLoss}
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/historicalPnL`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**
   * > {@link katanaperps.RestRequestPaginationWithFromId.start start},
   * > {@link katanaperps.RestRequestPaginationWithFromId.end end},
   * > {@link katanaperps.RestRequestPaginationWithFromId.limit limit}
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getHistoricalPnL)
   * @see request  {@link katanaperps.RestRequestGetHistoricalPnL RestRequestGetHistoricalPnL}
   * @see response {@link katanaperps.RestResponseGetHistoricalPnL RestResponseGetHistoricalPnL}
   * @see type     {@link katanaperps.KatanaPerpsHistoricalProfitLoss KatanaPerpsHistoricalProfitLoss}
   *
   * @category Fills & Historical
   */
  public async getHistoricalPnL(
    params: katanaPerps.RestRequestGetHistoricalPnL,
  ) {
    return this.get<katanaPerps.RestResponseGetHistoricalPnL>(
      '/historicalPnL',
      params,
    );
  }

  /**
   * Returns a single-use authentication token as a string for access
   * to {@link katanaperps.SubscriptionNameAuthenticated authenticated subscriptions}
   * in the WebSocket API.
   *
   * ---
   * **Endpoint Parameters**
   *
   * > - **HTTP Request:**         `GET /v1/wsToken`
   * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
   * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
   * > - **Pagination:**           `None`
   * ---
   *
   * @returns
   * - Returns the {@link katanaperps.KatanaPerpsWebSocketToken.token KatanaPerpsWebSocketToken.token} string
   *   directly which you can use to authenticate with the WebSocket server.
   *
   * ---
   *
   * @see typedoc  [Reference Documentation](https://sdk-js-docs-v1-perps.katana.network/classes/RestAuthenticatedClient.html#getWsToken)
   * @see request  {@link katanaperps.RestRequestGetAuthenticationToken RestRequestGetAuthenticationToken}
   * @see response {@link katanaperps.RestResponseGetAuthenticationToken RestResponseGetAuthenticationToken}
   *
   * @category WebSocket
   */
  public async getWsToken(
    params: katanaPerps.RestRequestGetAuthenticationToken,
  ) {
    if (!params.nonce || !params.wallet) {
      throw new Error('Invalid request, nonce and wallet are required');
    }

    return (
      await this.get<katanaPerps.RestResponseGetAuthenticationToken>(
        '/wsToken',
        params,
      )
    ).token;
  }

  /**
   * Third-party vendor integration endpoints (`/vendor/integrations/v1/...`).
   *
   * Authenticate with an API key. GET requires **read** scope; POST requires
   * **trade** scope. These paths are not under `/v1`. Every call must include a
   * uuid v1 `nonce` (query string on GET, top-level JSON field on POST).
   *
   * @category Vendor Integrations
   */
  public readonly vendor = Object.freeze({
    /**
     * Lists upcoming and active v3 taker competitions.
     *
     * ---
     * **Endpoint Parameters**
     *
     * > - **HTTP Request:**         `GET /vendor/integrations/v1/takerCompetitionV3/list`
     * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
     * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
     * ---
     *
     * @see request  {@link katanaperps.RestRequestGetVendorTakerCompetitionV3List RestRequestGetVendorTakerCompetitionV3List}
     * @see response {@link katanaperps.RestResponseGetVendorTakerCompetitionV3List RestResponseGetVendorTakerCompetitionV3List}
     *
     * @category Vendor Integrations
     */
    getTakerCompetitionV3List: async (
      params: katanaPerps.RestRequestGetVendorTakerCompetitionV3List,
    ) => {
      return this.get<katanaPerps.RestResponseGetVendorTakerCompetitionV3List>(
        '/vendor/integrations/v1/takerCompetitionV3/list',
        params,
        this.#vendorIntegrationsAxiosConfig(),
      );
    },

    /**
     * Returns a v3 taker competition by name, including leaderboards and the
     * optional wallet's registration state.
     *
     * ---
     * **Endpoint Parameters**
     *
     * > - **HTTP Request:**         `GET /vendor/integrations/v1/takerCompetitionV3/name/{name}`
     * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
     * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
     * ---
     *
     * @see request  {@link katanaperps.RestRequestGetVendorTakerCompetitionV3ByName RestRequestGetVendorTakerCompetitionV3ByName}
     * @see response {@link katanaperps.RestResponseGetVendorTakerCompetitionV3ByName RestResponseGetVendorTakerCompetitionV3ByName}
     *
     * @category Vendor Integrations
     */
    getTakerCompetitionV3ByName: async ({
      name,
      ...params
    }: katanaPerps.RestRequestGetVendorTakerCompetitionV3ByName) => {
      return this.get<katanaPerps.RestResponseGetVendorTakerCompetitionV3ByName>(
        `/vendor/integrations/v1/takerCompetitionV3/name/${encodeURIComponent(name)}`,
        params,
        this.#vendorIntegrationsAxiosConfig(),
      );
    },

    /**
     * Registers a wallet in a v3 taker competition.
     *
     * ---
     * **Endpoint Parameters**
     *
     * > - **HTTP Request:**         `POST /vendor/integrations/v1/takerCompetitionV3/register`
     * > - **Endpoint Security:**    [Trade](https://api-docs-v1-perps.katana.network/#endpointSecurityTrade)
     * > - **API Key Scope:**        [Trade](https://api-docs-v1-perps.katana.network/#api-keys)
     * ---
     *
     * @see request  {@link katanaperps.RestRequestRegisterVendorTakerCompetitionV3 RestRequestRegisterVendorTakerCompetitionV3}
     * @see response {@link katanaperps.RestResponseRegisterVendorTakerCompetitionV3 RestResponseRegisterVendorTakerCompetitionV3}
     *
     * @category Vendor Integrations
     */
    registerTakerCompetitionV3: async (
      params: katanaPerps.RestRequestRegisterVendorTakerCompetitionV3,
    ) => {
      return this.post<katanaPerps.RestResponseRegisterVendorTakerCompetitionV3>(
        '/vendor/integrations/v1/takerCompetitionV3/register',
        params,
        this.#vendorIntegrationsAxiosConfig(),
      );
    },

    /**
     * Lists points-program seasons and their periods.
     *
     * ---
     * **Endpoint Parameters**
     *
     * > - **HTTP Request:**         `GET /vendor/integrations/v1/pointsProgram/seasons`
     * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
     * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
     * ---
     *
     * @see request  {@link katanaperps.RestRequestGetVendorPointsProgramSeasons RestRequestGetVendorPointsProgramSeasons}
     * @see response {@link katanaperps.RestResponseGetVendorPointsProgramSeasons RestResponseGetVendorPointsProgramSeasons}
     *
     * @category Vendor Integrations
     */
    getPointsProgramSeasons: async (
      params: katanaPerps.RestRequestGetVendorPointsProgramSeasons,
    ) => {
      return this.get<katanaPerps.RestResponseGetVendorPointsProgramSeasons>(
        '/vendor/integrations/v1/pointsProgram/seasons',
        params,
        this.#vendorIntegrationsAxiosConfig(),
      );
    },

    /**
     * Returns points-program status for a wallet.
     *
     * ---
     * **Endpoint Parameters**
     *
     * > - **HTTP Request:**         `GET /vendor/integrations/v1/pointsProgram/status`
     * > - **Endpoint Security:**    [User Data](https://api-docs-v1-perps.katana.network/#endpointSecurityUserData)
     * > - **API Key Scope:**        [Read](https://api-docs-v1-perps.katana.network/#api-keys)
     * ---
     *
     * @see request  {@link katanaperps.RestRequestGetVendorPointsProgramStatus RestRequestGetVendorPointsProgramStatus}
     * @see response {@link katanaperps.RestResponseGetVendorPointsProgramStatus RestResponseGetVendorPointsProgramStatus}
     *
     * @category Vendor Integrations
     */
    getPointsProgramStatus: async (
      params: katanaPerps.RestRequestGetVendorPointsProgramStatus,
    ) => {
      return this.get<katanaPerps.RestResponseGetVendorPointsProgramStatus>(
        '/vendor/integrations/v1/pointsProgram/status',
        params,
        this.#vendorIntegrationsAxiosConfig(),
      );
    },
  });

  /**
   * - All requests within the internal symbol are undocumented internal methods which may change or be removed without notice.
   * - API handling of the parameters used within these methods is likely to change without notice without changes to the SDK to match.
   * - These methods or parameters may require additional permissions to use and result in errors or blocking of your request if used.
   * - If you need to use these methods for your use case, please contact support to discuss your requirements before using them.
   *
   * @internal
   */
  public readonly [INTERNAL_SYMBOL] = Object.freeze({
    /*
     * Conditional TP/SL orders
     */

    /**
     * Requires the public IDs (`orderIds`) of the stop loss orders' parent
     * orders. Do not provide the public IDs of the stop loss orders themselves.
     */
    cancelConditionalStopLossOrders: async (
      params: katanaPerps.RestRequestCancelOrders,
      signer: katanaPerps.SignTypedData | undefined = this.#signer,
    ) => {
      return this.makeCancelOrdersRequest(
        '/internal/orders/conditionalStopLossOrders',
        params,
        signer,
      );
    },

    /**
     * Requires the public IDs (`orderIds`) of the take profit orders' parent
     * orders. Do not provide the public IDs of the take profit orders themselves.
     */
    cancelConditionalTakeProfitOrders: async (
      params: katanaPerps.RestRequestCancelOrders,
      signer: katanaPerps.SignTypedData | undefined = this.#signer,
    ) => {
      return this.makeCancelOrdersRequest(
        '/internal/orders/conditionalTakeProfitOrders',
        params,
        signer,
      );
    },

    placeConditionalTpSlOrder: async <
      T extends
        | typeof katanaPerps.OrderType.takeProfitMarket
        | typeof katanaPerps.OrderType.stopLossMarket,
    >(
      takeProfitOrStopLossOrder: katanaPerps.RestRequestOrder & { type: T },
      conditionalParentOrderId: string,
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ): Promise<katanaPerps.RestResponseGetOrder & { type: T }> => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      return this.post<katanaPerps.RestResponseGetOrder & { type: T }>(
        '/internal/orders/conditionalTpSlOrders',
        {
          order: {
            parameters: takeProfitOrStopLossOrder,
            signature: await signer(
              ...getOrderSignatureTypedData(
                takeProfitOrStopLossOrder,
                exchangeContractAddress,
                chainId,
                this.#config.sandbox,
              ),
            ),
          },
          conditionalParentOrderPublicId: conditionalParentOrderId,
        } satisfies {
          order: katanaPerps.RestRequestCreateOrderSigned;
          conditionalParentOrderPublicId: string;
        },
      );
    },

    placeOrderWithConditionalTpSlOrders: async <
      T extends katanaPerps.OrderType,
    >(
      params: {
        order: katanaPerps.RestRequestOrder & { type: T };
        conditionalTakeProfitOrder?: katanaPerps.RestRequestOrder & {
          type: typeof katanaPerps.OrderType.takeProfitMarket;
        };
        conditionalStopLossOrder?: katanaPerps.RestRequestOrder & {
          type: typeof katanaPerps.OrderType.stopLossMarket;
        };
      },
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ): Promise<{
      order: katanaPerps.RestResponseGetOrder & { type: T };
      conditionalTakeProfitOrder?: katanaPerps.RestResponseGetOrder & {
        type: typeof katanaPerps.OrderType.takeProfitMarket;
      };
      conditionalStopLossOrder?: katanaPerps.RestResponseGetOrder & {
        type: typeof katanaPerps.OrderType.stopLossMarket;
      };
    }> => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      const signOrder = (
        order: katanaPerps.RestRequestOrder,
      ): Promise<string> =>
        signer(
          ...getOrderSignatureTypedData(
            order,
            exchangeContractAddress,
            chainId,
            this.#config.sandbox,
          ),
        );

      return this.post<{
        order: katanaPerps.RestResponseGetOrder & { type: T };
        conditionalTakeProfitOrder?: katanaPerps.RestResponseGetOrder & {
          type: typeof katanaPerps.OrderType.takeProfitMarket;
        };
        conditionalStopLossOrder?: katanaPerps.RestResponseGetOrder & {
          type: typeof katanaPerps.OrderType.stopLossMarket;
        };
      }>('/internal/orders/orderWithConditionalTpSlOrders', {
        order: {
          parameters: params.order,
          signature: await signOrder(params.order),
        },
        conditionalTakeProfitOrder:
          params.conditionalTakeProfitOrder ?
            {
              parameters: params.conditionalTakeProfitOrder,
              signature: await signOrder(params.conditionalTakeProfitOrder),
            }
          : undefined,
        conditionalStopLossOrder:
          params.conditionalStopLossOrder ?
            {
              parameters: params.conditionalStopLossOrder,
              signature: await signOrder(params.conditionalStopLossOrder),
            }
          : undefined,
      } satisfies {
        order: katanaPerps.RestRequestCreateOrderSigned;
        conditionalTakeProfitOrder?: katanaPerps.RestRequestCreateOrderSigned;
        conditionalStopLossOrder?: katanaPerps.RestRequestCreateOrderSigned;
      });
    },

    /*
     * Iceberg orders
     */

    createIcebergOrder: async (
      params: katanaPerps.RestRequestIcebergOrder,
      iceberg: katanaPerps.IcebergOrderParameters,
      signer: katanaPerps.SignTypedData | undefined = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      return this.post<katanaPerps.KatanaPerpsIcebergOrder>(
        '/internal/orders/iceberg',
        {
          parameters: params,
          signature: await signer(
            ...getOrderSignatureTypedData(
              params,
              exchangeContractAddress,
              chainId,
              this.#config.sandbox,
            ),
          ),
          iceberg,
        },
      );
    },

    getIcebergOrders: async (
      params: katanaPerps.RestRequestGetIcebergOrders,
    ) => {
      return this.get<katanaPerps.KatanaPerpsIcebergOrder[]>(
        '/internal/orders/iceberg',
        params,
      );
    },

    /*
     * TWAP strategies/orders
     */

    cancelTwapOrders: async (
      params: katanaPerps.RestRequestCancelOrders,
      signer: katanaPerps.SignTypedData | undefined = this.#signer,
    ) => {
      return this.makeCancelOrdersRequest(
        '/internal/orders/twap',
        params,
        signer,
      );
    },

    createTwapOrder: async (
      params: katanaPerps.RestRequestTwapOrder & {
        selfTradePrevention: typeof katanaPerps.SelfTradePrevention.co;
      },
      twapSchedule: katanaPerps.TwapSchedule,
      signer: katanaPerps.SignTypedData | undefined = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      return this.post<katanaPerps.KatanaPerpsTwapOrder>(
        '/internal/orders/twap',
        {
          parameters: params,
          signature: await signer(
            ...getOrderSignatureTypedData(
              params,
              exchangeContractAddress,
              chainId,
              this.#config.sandbox,
            ),
          ),
          twapSchedule,
        },
      );
    },

    getTwapOrders: async (params: katanaPerps.RestRequestGetTwapOrders) => {
      return this.get<katanaPerps.KatanaPerpsTwapOrder[]>(
        '/internal/orders/twap',
        params,
      );
    },

    getTwapOrderExecutionLog: async ({
      orderId,
      ...params
    }: katanaPerps.RestRequestGetTwapOrderExecutionLog) => {
      return this.get<katanaPerps.KatanaPerpsTwapOrderExecutionLogEntry[]>(
        `/internal/orders/twap/${encodeURIComponent(orderId)}/executionLog`,
        params,
      );
    },

    /*
     * Fills
     */

    getFills: async (params: katanaPerps.RestRequestGetInternalFills) => {
      return this.get<Paginated<katanaPerps.RestResponseGetFills>>(
        '/internal/fills',
        params,
      );
    },

    /*
     * Funding payments
     */

    getFundingPayments: async (
      ...[params, ...args]: Parameters<
        RestAuthenticatedClient['getFundingPayments']
      >
    ) => {
      const result = await this.getFundingPayments<
        Paginated<katanaPerps.RestResponseGetFundingPayments>
      >(
        {
          ...params,
          page: Math.max(typeof params.page === 'number' ? params.page : 1, 1),
        },
        ...args,
      );

      return result;
    },

    /*
     * Taker competitions
     */

    getTakerCompetitionV3List: async (
      params: katanaPerps.RestRequestGetTakerCompetitionV3List = {},
    ) => {
      return this.get<katanaPerps.RestResponseGetTakerCompetitionV3List>(
        '/internal/takerCompetitionV3/list',
        params,
      );
    },

    getTakerCompetitionV3ByName: async ({
      name,
      ...params
    }: katanaPerps.RestRequestGetTakerCompetitionV3ByName) => {
      return this.get<katanaPerps.RestResponseGetTakerCompetitionV3ByName>(
        `/internal/takerCompetitionV3/name/${encodeURIComponent(name)}`,
        params,
      );
    },

    registerTakerCompetitionV3: async (
      params: katanaPerps.RestRequestRegisterTakerCompetitionV3,
    ) => {
      return this.post<katanaPerps.RestResponseRegisterTakerCompetitionV3>(
        '/internal/takerCompetitionV3/register',
        params,
      );
    },

    setTakerCompetitionV3DisplayName: async (
      params: katanaPerps.RestRequestSetTakerCompetitionV3DisplayName,
    ) => {
      return this.post<katanaPerps.RestResponseSetTakerCompetitionV3DisplayName>(
        '/internal/takerCompetitionV3/displayName',
        params,
      );
    },

    getTakerCompetitionV3Payout: async (
      params: katanaPerps.RestRequestGetTakerCompetitionV3Payout,
    ) => {
      return this.get<katanaPerps.RestResponseGetTakerCompetitionV3Payout>(
        '/internal/takerCompetitionV3/payouts',
        params,
      );
    },

    authorizeTakerCompetitionV3Payout: async (
      params: katanaPerps.RestRequestAuthorizeTakerCompetitionV3Payout,
    ) => {
      return this.post<katanaPerps.RestResponseAuthorizeTakerCompetitionV3Payout>(
        '/internal/takerCompetitionV3/payouts',
        params,
      );
    },

    /*
     * Builder rewards
     */

    getBuilderRewards: async (
      params: katanaPerps.RestRequestGetBuilderRewards,
    ) => {
      return this.get<katanaPerps.RestResponseGetBuilderRewards>(
        '/internal/builderRewards',
        params,
      );
    },

    getBuilderRewardsDailyFees: async (
      params: katanaPerps.RestRequestGetBuilderRewardsDailyFees,
    ) => {
      return this.get<katanaPerps.RestResponseGetBuilderRewardsDailyFees>(
        '/internal/builderRewards/dailyFees',
        params,
      );
    },

    /*
     * Vaults
     */

    getXChallenge: async (
      params: katanaPerps.RestRequestGetVaultXConnectionChallenge,
    ) => {
      const result =
        await this.get<katanaPerps.RestResponseGetVaultXConnectionChallenge>(
          '/internal/vaults/xchallenge',
          params,
        );

      return result;
    },

    setVaultDetails: async (
      params: katanaPerps.RestRequestSetVaultDetails,
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      return this.post<katanaPerps.RestResponseSetVaultDetails>(
        '/internal/vaults/details',
        {
          parameters: params,
          signature: await signer(
            ...getSetVaultDetailsSignatureTypedData(
              params,
              exchangeContractAddress,
              chainId,
              this.#config.sandbox,
            ),
          ),
        },
      );
    },

    removeVaultXConnection: async (
      params: katanaPerps.RestRequestRemoveVaultXConnection,
    ) => {
      await this.delete('/internal/vaults/xconnection', params);
    },

    setVaultXConnection: async (
      params: katanaPerps.RestRequestSetVaultXConnection,
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress } =
        await this.getContractAndChainId();

      await this.post('/internal/vaults/xconnection', {
        parameters: params,
        signature: await signer(
          ...getSetVaultXConnectionSignatureTypedData(
            params,
            exchangeContractAddress,
            chainId,
            this.#config.sandbox,
          ),
        ),
      });
    },

    withdrawFromManagedAccountByQuantity: async (
      $params:
        | katanaPerps.RestRequestWithdrawFundsFromManagedAccountByQuantitySDK
        | katanaPerps.RestRequestWithdrawFundsFromManagedAccountByQuantity,
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress, bridgeAdapterContractAddress } =
        await this.getContractAndChainId();

      let params: katanaPerps.RestRequestWithdrawFundsFromManagedAccountByQuantity;

      if ($params.bridgeTarget) {
        const { bridgeTarget, ...rest } = $params;
        params = {
          ...rest,
          ...getWithdrawalRequestBridgeAdapterParametersForTarget(
            bridgeTarget,
            bridgeAdapterContractAddress,
            this.#config.sandbox,
          ),
        };
      } else {
        params = $params;
      }

      return this.post<katanaPerps.RestResponseWithdrawFundsFromManagedAccountByQuantity>(
        '/internal/vaults/withdrawByQuantity',
        {
          parameters: params,
          signature: await signer(
            ...getWithdrawalFromManagedAccountByQuantitySignatureTypedData(
              params,
              exchangeContractAddress,
              chainId,
              this.#config.sandbox,
            ),
          ),
        },
      );
    },

    withdrawFromManagedAccountByShares: async (
      $params:
        | katanaPerps.RestRequestWithdrawFundsFromManagedAccountBySharesSDK
        | katanaPerps.RestRequestWithdrawFundsFromManagedAccountByShares,
      signer: undefined | katanaPerps.SignTypedData = this.#signer,
    ) => {
      ensureSigner(signer);

      const { chainId, exchangeContractAddress, bridgeAdapterContractAddress } =
        await this.getContractAndChainId();

      let params: katanaPerps.RestRequestWithdrawFundsFromManagedAccountByShares;

      if ($params.bridgeTarget) {
        const { bridgeTarget, ...rest } = $params;
        params = {
          ...rest,
          ...getWithdrawalRequestBridgeAdapterParametersForTarget(
            bridgeTarget,
            bridgeAdapterContractAddress,
            this.#config.sandbox,
          ),
        };
      } else {
        params = $params;
      }

      return this.post<katanaPerps.RestResponseWithdrawFundsFromManagedAccountByShares>(
        '/internal/vaults/withdrawByShares',
        {
          parameters: params,
          signature: await signer(
            ...getWithdrawalFromManagedAccountBySharesSignatureTypedData(
              params,
              exchangeContractAddress,
              chainId,
              this.#config.sandbox,
            ),
          ),
        },
      );
    },

    /**
     * `GET /v1/internal/walletSession`
     *
     * @see response {@link katanaperps.RestResponseGetWalletSession}
     *
     * @internal
     */
    getWalletSession: async () => {
      return this.get<katanaPerps.RestResponseGetWalletSession>(
        '/internal/walletSession',
      );
    },
  } as const);

  // Internal methods exposed for advanced usage

  protected async getContractAndChainId(): Promise<{
    chainId: number;
    exchangeContractAddress: string;
    bridgeAdapterContractAddress: string;
    localDepositAdapterContractAddress: string;
  }> {
    let {
      chainId,
      exchangeContractAddress,
      bridgeAdapterContractAddress,
      localDepositAdapterContractAddress,
    } = this.#config;

    if (
      !chainId ||
      !exchangeContractAddress ||
      !bridgeAdapterContractAddress ||
      !localDepositAdapterContractAddress
    ) {
      if (!this.#exchange) {
        this.#exchange = await this.public.getExchange();
      }

      if (this.#exchange.chainId && this.#exchange.exchangeContractAddress) {
        this.#config.chainId ??= this.#exchange.chainId;
        chainId ??= this.#config.chainId;

        this.#config.exchangeContractAddress ??=
          this.#exchange.exchangeContractAddress;
        exchangeContractAddress ??= this.#config.exchangeContractAddress;
      }

      this.#config.bridgeAdapterContractAddress ??=
        this.#exchange.bridgeAdapters.stargateBridgeAdapterV1KatanaContractAddress;
      bridgeAdapterContractAddress ??=
        this.#config.bridgeAdapterContractAddress;

      this.#config.localDepositAdapterContractAddress ??=
        this.#exchange.bridgeAdapters.localDepositAdapterV1KatanaContractAddress;
      localDepositAdapterContractAddress ??=
        this.#config.localDepositAdapterContractAddress;
    }

    if (
      !chainId ||
      !exchangeContractAddress ||
      !bridgeAdapterContractAddress ||
      !localDepositAdapterContractAddress
    ) {
      throw new Error(
        `Could not determine chainId (${typeof chainId}) or exchangeContractAddress (${typeof exchangeContractAddress}) or bridgeAdapterContractAddress (${typeof bridgeAdapterContractAddress} or localDepositAdapterContractAddress (${typeof localDepositAdapterContractAddress})`,
      );
    }

    return {
      chainId,
      exchangeContractAddress,
      bridgeAdapterContractAddress,
      localDepositAdapterContractAddress,
    } as const;
  }

  /**
   * Vendor integration routes live at `/vendor/integrations/v1/...`, not under
   * the REST client's `/v1` base URL.
   */
  #vendorIntegrationsAxiosConfig(): { baseURL: string } {
    return {
      baseURL: this.#config.baseURL.replace(/\/v1\/?$/, ''),
    };
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  protected async get<R>(
    endpoint: string,
    params: AnyObj | undefined = undefined,
    axiosConfig: Omit<
      Partial<AxiosRequestConfig>,
      'method' | 'url' | 'params'
    > = {},
  ) {
    return (
      await this.request<R>(endpoint, {
        ...axiosConfig,
        method: 'GET',
        params: sanitizeSearchParams(params),
      })
    ).data;
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  protected async post<R>(
    endpoint: string,
    data: AnyObj = {},
    axiosConfig: Omit<
      Partial<AxiosRequestConfig>,
      'method' | 'url' | 'data'
    > = {},
  ) {
    return (
      await this.request<R>(endpoint, {
        ...axiosConfig,
        method: 'POST',
        data,
      })
    ).data;
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  protected async delete<R>(
    endpoint: string,
    data: AnyObj = {},
    axiosConfig: Omit<
      Partial<AxiosRequestConfig>,
      'method' | 'url' | 'data'
    > = {},
  ) {
    return (
      await this.request<R>(endpoint, {
        ...axiosConfig,
        method: 'DELETE',
        data,
      })
    ).data;
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  protected async put<R>(
    endpoint: string,
    data: AnyObj = {},
    axiosConfig: Omit<
      Partial<AxiosRequestConfig>,
      'method' | 'url' | 'data'
    > = {},
  ) {
    return (
      await this.request<R>(endpoint, {
        ...axiosConfig,
        method: 'PUT',
        data,
      })
    ).data;
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  protected async patch<R>(
    endpoint: string,
    data: AnyObj = {},
    axiosConfig: Omit<
      Partial<AxiosRequestConfig>,
      'method' | 'url' | 'data'
    > = {},
  ) {
    return (
      await this.request<R>(endpoint, {
        ...axiosConfig,
        method: 'PATCH',
        data,
      })
    ).data;
  }

  /**
   * - Internal Use and may change or break without notice
   *
   * @internal
   * @hidden
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected request<R = any>(
    endpoint: string,
    config: Partial<AxiosRequestConfig> &
      (
        | { method: 'GET' }
        | {
            method: Exclude<AxiosRequestConfig['method'], 'GET' | 'get'>;
            data: { [key: string]: unknown };
          }
      ),
    createHmacSignatureHeader = this.#config.autoCreateHmacHeader,
  ) {
    const request: Omit<AxiosRequestConfig, 'headers'> & {
      headers: Record<string, unknown> & AxiosRequestConfig['headers'];
    } = {
      ...config,
      headers: config.headers ?? {},
      url: endpoint,
    };

    if (createHmacSignatureHeader) {
      const paramsSerialized =
        config.method === 'GET' ?
          new URLSearchParams(config.params ?? {}).toString()
        : JSON.stringify(config.data);

      Object.assign(
        request.headers,
        createHmacRestRequestSignatureHeader(paramsSerialized, this.#apiSecret),
      );
    }

    return this.axios<R>(request);
  }
}

/**
 * @internal
 *
 * Ensures that {@link signer} is provided either by constructor definition
 * or manually dependent on the use-case.
 *
 * - SDK use case by end-user should always be provided via constructor
 *   definition so the manual define case is for internal purposes only.
 */
function ensureSigner(
  signer: katanaPerps.SignTypedData | undefined,
): asserts signer is katanaPerps.SignTypedData {
  if (!signer) {
    throw new Error(
      'A "signer" function is required but was not provided during RestAuthenticatedClient constructor or when calling the method',
    );
  }
}

/**
 * @internal
 */
function getWithdrawalRequestBridgeAdapterParametersForTarget(
  bridgeTarget: BridgeTarget,
  bridgeAdapterContractAddress: string,
  sandbox: boolean,
): {
  bridgeAdapterAddress: string;
  bridgeAdapterPayload: string;
} {
  return {
    bridgeAdapterAddress:
      bridgeTarget === BridgeTarget.KATANA_KATANA ?
        ethers.ZeroAddress
      : bridgeAdapterContractAddress,
    bridgeAdapterPayload:
      bridgeTarget === BridgeTarget.KATANA_KATANA ?
        '0x'
      : getEncodedWithdrawalPayloadForBridgeTarget(bridgeTarget, sandbox),
  };
}
