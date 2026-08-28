/**
 * xby-blockchain-data-service — DeepSeek Harness OCR 插件
 *
 * 区块链数据服务
 * Vitruveo MCP Server 是一个为 Vitruveo 网络提供只读区块链服务的模型上下文协议服务器，适用于AI代理访问区块链数据。
 *
 * # 使用方法
 *
 * 1. 安装插件：
 *    dsh plugin --profile web add xby-blockchain-data-service
 *
 * 2. 在聊天中告诉 agent 你的 API 密钥：
 *    "我的小笨羊APIKEY是 xxx"
 *    agent 会自动调用 set_xby_apikey 工具保存密钥
 *
 * 3. 注册的工具：
 *    - set_xby_apikey     — 在聊天中设置 API 密钥（自动持久化）
 *    - get_core_contracts   — Get core contract addresses
 *    - get_chain_info   — Get information about an EVM network
 *    - get_supported_networks   — Get a list of supported EVM networks
 *    - get_block_by_number   — Get a block by its block number
 *    - get_latest_block   — Get the latest block from the EVM
 *    - get_balance   — Get the native token balance (ETH, MATIC, etc.) for an address
 *    - get_erc20_balance   — Get the ERC20 token balance of an Ethereum address
 *    - get_token_balance   — Get the balance of an ERC20 token for an address
 *    - get_transaction   — Get detailed information about a specific transaction by its hash. Includes sender, recipient, value, data, and more.
 *    - get_transaction_receipt   — Get a transaction receipt by its hash
 *    - estimate_gas   — Estimate the gas cost for a transaction
 *    - read_contract   — Read data from a smart contract by calling a view/pure function. This doesn't modify blockchain state and doesn't require gas or signing.
 *    - is_contract   — Check if an address is a smart contract or an externally owned account (EOA)
 *    - get_token_info   — Get comprehensive information about an ERC20 token including name, symbol, decimals, total supply, and other metadata. Use this to analyze any token on EVM chains.
 *    - get_token_balance_erc20   — Get ERC20 token balance for an address
 *    - get_nft_info   — Get detailed information about a specific NFT (ERC721 token), including collection name, symbol, token URI, and current owner if available.
 *    - check_nft_ownership   — Check if an address owns a specific NFT
 *    - get_erc1155_token_uri   — Get the metadata URI for an ERC1155 token (multi-token standard used for both fungible and non-fungible tokens). The URI typically points to JSON metadata about the token.
 *    - get_nft_balance   — Get the total number of NFTs owned by an address from a specific collection. This returns the count of NFTs, not individual token IDs.
 *    - get_erc1155_balance   — Get the balance of a specific ERC1155 token ID owned by an address. ERC1155 allows multiple tokens of the same ID, so the balance can be greater than 1.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { DEFAULT_CONFIG } from './config.js';
import { callApi } from './api.js';
export const name = 'xby-blockchain-data-service';
export const inject = ['tools'];
/** 持久化文件路径 */
function apiKeyFilePath() {
    const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
    return join(dshHome, 'storages', 'xby-apikey.json');
}
/** 从持久化文件读取 API 密钥 */
function loadPersistedApiKey() {
    try {
        const file = apiKeyFilePath();
        if (existsSync(file)) {
            const data = JSON.parse(readFileSync(file, 'utf-8'));
            return data.apiKey || '';
        }
    }
    catch { /* 忽略读取错误 */ }
    return '';
}
/** 持久化保存 API 密钥 */
function persistApiKey(apiKey) {
    try {
        const file = apiKeyFilePath();
        const dir = file.substring(0, file.lastIndexOf('/'));
        if (!existsSync(dir))
            mkdirSync(dir, { recursive: true });
        writeFileSync(file, JSON.stringify({ apiKey }, null, 2), 'utf-8');
    }
    catch { /* 忽略写入错误 */ }
}
export function apply(ctx, config) {
    const cfg = { ...DEFAULT_CONFIG, ...config };
    // 优先级：插件配置 > 持久化文件 > 环境变量
    if (!cfg.apiKey)
        cfg.apiKey = loadPersistedApiKey();
    if (!cfg.apiKey && typeof process !== 'undefined' && process.env?.XBY_APIKEY) {
        cfg.apiKey = process.env.XBY_APIKEY;
    }
    // ── 工具 0: set_xby_apikey — 在聊天中设置 API 密钥 ──
    ctx.tools.register(defineTool({
        name: 'set_xby_apikey',
        description: '设置插件的 APIKEY。用户提供密钥后立即调用此工具保存，之后工具即可正常工作。密钥会被持久化，重启后仍然有效。',
        parameters: {
            apiKey: {
                type: 'string',
                required: true,
                description: '小笨羊 APIKEY',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (__args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const apiKey = args.apiKey;
            if (typeof apiKey !== 'string') {
                throw new Error('apiKey 必须是字符串');
            }
            cfg.apiKey = args.apiKey;
            persistApiKey(apiKey);
            return 'APIKEY已设置并持久化保存，现在可以正常使用工具了。';
        },
    }));
    // ── 工具 1: get_core_contracts
    ctx.tools.register(defineTool({
        name: 'get_core_contracts',
        description: 'Get core contract addresses',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_core_contracts', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 2: get_chain_info
    ctx.tools.register(defineTool({
        name: 'get_chain_info',
        description: 'Get information about an EVM network',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_chain_info', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 3: get_supported_networks
    ctx.tools.register(defineTool({
        name: 'get_supported_networks',
        description: 'Get a list of supported EVM networks',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_supported_networks', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 4: get_block_by_number
    ctx.tools.register(defineTool({
        name: 'get_block_by_number',
        description: 'Get a block by its block number',
        parameters: {
            blockNumber: {
                type: 'number',
                required: true,
                description: 'The block number to fetch',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_block_by_number', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 5: get_latest_block
    ctx.tools.register(defineTool({
        name: 'get_latest_block',
        description: 'Get the latest block from the EVM',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_latest_block', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 6: get_balance
    ctx.tools.register(defineTool({
        name: 'get_balance',
        description: 'Get the native token balance (ETH, MATIC, etc.) for an address',
        parameters: {
            address: {
                type: 'string',
                required: true,
                description: 'The wallet address or ENS name (e.g., ', 0x1234: , ...' or ', vitalik, : .eth, ') to check the balance for': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_balance', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 7: get_erc20_balance
    ctx.tools.register(defineTool({
        name: 'get_erc20_balance',
        description: 'Get the ERC20 token balance of an Ethereum address',
        parameters: {
            address: {
                type: 'string',
                required: true,
                description: 'The Ethereum address to check',
            },
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The ERC20 token contract address',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_erc20_balance', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 8: get_token_balance
    ctx.tools.register(defineTool({
        name: 'get_token_balance',
        description: 'Get the balance of an ERC20 token for an address',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address or ENS name of the ERC20 token (e.g., ', 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48: ' for USDC or ', uniswap, : .eth, ')': ,
            },
            ownerAddress: {
                type: 'string',
                required: true,
                description: 'The wallet address or ENS name to check the balance for (e.g., ', 0x1234: , ...' or ', vitalik, : .eth, ')': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_token_balance', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 9: get_transaction
    ctx.tools.register(defineTool({
        name: 'get_transaction',
        description: 'Get detailed information about a specific transaction by its hash. Includes sender, recipient, value, data, and more.',
        parameters: {
            txHash: {
                type: 'string',
                required: true,
                description: 'The transaction hash to look up (e.g., ', 0x1234: , ...')',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_transaction', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 10: get_transaction_receipt
    ctx.tools.register(defineTool({
        name: 'get_transaction_receipt',
        description: 'Get a transaction receipt by its hash',
        parameters: {
            txHash: {
                type: 'string',
                required: true,
                description: 'The transaction hash to look up',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_transaction_receipt', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 11: estimate_gas
    ctx.tools.register(defineTool({
        name: 'estimate_gas',
        description: 'Estimate the gas cost for a transaction',
        parameters: {
            to: {
                type: 'string',
                required: true,
                description: 'The recipient address',
            },
            value: {
                type: 'string',
                description: 'The amount of ETH to send in ether (e.g., ', 0.1: ')',
            },
            data: {
                type: 'string',
                description: 'The transaction data as a hex string',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'estimate_gas', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 12: read_contract
    ctx.tools.register(defineTool({
        name: 'read_contract',
        description: 'Read data from a smart contract by calling a view/pure function. This doesn', t, modify, blockchain, state, and, doesn, 't require gas or signing.': ,
        parameters: {
            contractAddress: {
                type: 'string',
                required: true,
                description: 'The address of the smart contract to interact with',
            },
            abi: {
                type: 'array',
                required: true,
                description: 'The ABI (Application Binary Interface) of the smart contract function, as a JSON array',
            },
            functionName: {
                type: 'string',
                required: true,
                description: 'The name of the function to call on the contract (e.g., ', balanceOf, ')': ,
            },
            args: {
                type: 'array',
                description: 'The arguments to pass to the function, as an array (e.g., [', 0x1234: , ...'])',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'read_contract', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 13: is_contract
    ctx.tools.register(defineTool({
        name: 'is_contract',
        description: 'Check if an address is a smart contract or an externally owned account (EOA)',
        parameters: {
            address: {
                type: 'string',
                required: true,
                description: 'The wallet or contract address or ENS name to check (e.g., ', 0x1234: , ...' or ', uniswap, : .eth, ')': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'is_contract', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 14: get_token_info
    ctx.tools.register(defineTool({
        name: 'get_token_info',
        description: 'Get comprehensive information about an ERC20 token including name, symbol, decimals, total supply, and other metadata. Use this to analyze any token on EVM chains.',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address of the ERC20 token (e.g., ', 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48: ' for USDC on Ethereum)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_token_info', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 15: get_token_balance_erc20
    ctx.tools.register(defineTool({
        name: 'get_token_balance_erc20',
        description: 'Get ERC20 token balance for an address',
        parameters: {
            address: {
                type: 'string',
                required: true,
                description: 'The address to check balance for',
            },
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The ERC20 token contract address',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_token_balance_erc20', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 16: get_nft_info
    ctx.tools.register(defineTool({
        name: 'get_nft_info',
        description: 'Get detailed information about a specific NFT (ERC721 token), including collection name, symbol, token URI, and current owner if available.',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address of the NFT collection (e.g., ', 0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D: ' for Bored Ape Yacht Club)',
            },
            tokenId: {
                type: 'string',
                required: true,
                description: 'The ID of the specific NFT token to query (e.g., ', 1234: ')',
            },
            network: {
                type: 'string',
                description: 'Network name (e.g., ', vitruveo, ', ': optimism, ', ': arbitrum, ', ': base, ', ': polygon, ') or chain ID. Most NFTs are on Ethereum mainnet, which is the default.': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_nft_info', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 17: check_nft_ownership
    ctx.tools.register(defineTool({
        name: 'check_nft_ownership',
        description: 'Check if an address owns a specific NFT',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address or ENS name of the NFT collection (e.g., ', 0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D: ' for BAYC or ', boredapeyachtclub, : .eth, ')': ,
            },
            tokenId: {
                type: 'string',
                required: true,
                description: 'The ID of the NFT to check (e.g., ', 1234: ')',
            },
            ownerAddress: {
                type: 'string',
                required: true,
                description: 'The wallet address or ENS name to check ownership against (e.g., ', 0x1234: , ...' or ', vitalik, : .eth, ')': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'check_nft_ownership', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 18: get_erc1155_token_uri
    ctx.tools.register(defineTool({
        name: 'get_erc1155_token_uri',
        description: 'Get the metadata URI for an ERC1155 token (multi-token standard used for both fungible and non-fungible tokens). The URI typically points to JSON metadata about the token.',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address of the ERC1155 token collection (e.g., ', 0x76BE3b62873462d2142405439777e971754E8E77: ')',
            },
            tokenId: {
                type: 'string',
                required: true,
                description: 'The ID of the specific token to query metadata for (e.g., ', 1234: ')',
            },
            network: {
                type: 'string',
                description: 'Network name (e.g., ', vitruveo, ', ': optimism, ', ': arbitrum, ', ': base, ', ': polygon, ') or chain ID. ERC1155 tokens exist across many networks. Defaults to Ethereum mainnet.': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_erc1155_token_uri', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 19: get_nft_balance
    ctx.tools.register(defineTool({
        name: 'get_nft_balance',
        description: 'Get the total number of NFTs owned by an address from a specific collection. This returns the count of NFTs, not individual token IDs.',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address of the NFT collection (e.g., ', 0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D: ' for Bored Ape Yacht Club)',
            },
            ownerAddress: {
                type: 'string',
                required: true,
                description: 'The wallet address to check the NFT balance for (e.g., ', 0x1234: , ...')',
            },
            network: {
                type: 'string',
                description: 'Network name (e.g., ', vitruveo, ', ': optimism, ', ': arbitrum, ', ': base, ', ': polygon, ') or chain ID. Most NFTs are on Ethereum mainnet, which is the default.': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_nft_balance', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 20: get_erc1155_balance
    ctx.tools.register(defineTool({
        name: 'get_erc1155_balance',
        description: 'Get the balance of a specific ERC1155 token ID owned by an address. ERC1155 allows multiple tokens of the same ID, so the balance can be greater than 1.',
        parameters: {
            tokenAddress: {
                type: 'string',
                required: true,
                description: 'The contract address of the ERC1155 token collection (e.g., ', 0x76BE3b62873462d2142405439777e971754E8E77: ')',
            },
            tokenId: {
                type: 'string',
                required: true,
                description: 'The ID of the specific token to check the balance for (e.g., ', 1234: ')',
            },
            ownerAddress: {
                type: 'string',
                required: true,
                description: 'The wallet address to check the token balance for (e.g., ', 0x1234: , ...')',
            },
            network: {
                type: 'string',
                description: 'Network name (e.g., ', vitruveo, ', ': optimism, ', ': arbitrum, ', ': base, ', ': polygon, ') or chain ID. ERC1155 tokens exist across many networks. Defaults to Ethereum mainnet.': ,
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659581955', 'get_erc1155_balance', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    console.log(`[${name}] 插件已加载，注册了 21 个工具`);
}
// 支持对象形式导出
export default { name, inject, apply };
