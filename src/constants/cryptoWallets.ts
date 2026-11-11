export interface CryptoNetworkOption {
  id: string;
  name: string;
  shortName: string;
  network: string;
  address: string;
  explorerUrl: string;
  memoOrTag?: string;
  note?: string;
}

export interface CryptoAsset {
  symbol: 'USDT' | 'BTC' | 'ETH' | 'SOL';
  name: string;
  color: string;
  textColor: string;
  borderColor: string;
  bgColor: string;
  defaultNetwork: string;
  networks: CryptoNetworkOption[];
}

export const CRYPTO_RECEIVE_ACCOUNTS: Record<string, CryptoAsset> = {
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD',
    color: '#26A17B',
    textColor: 'text-emerald-500',
    borderColor: 'border-emerald-500',
    bgColor: 'bg-emerald-500/10',
    defaultNetwork: 'TRC20',
    networks: [
      {
        id: 'TRC20',
        name: 'Tron (TRC-20)',
        shortName: 'TRC20',
        network: 'Tron Network',
        address: 'TYDxh8yH1WbN5Zp5Gq4R9kX8tY9xMn2J7K',
        explorerUrl: 'https://tronscan.org/#/address/TYDxh8yH1WbN5Zp5Gq4R9kX8tY9xMn2J7K',
        note: 'Fastest & Recommended (Zero or ~$1 transfer fee)'
      },
      {
        id: 'ERC20',
        name: 'Ethereum (ERC-20)',
        shortName: 'ERC20',
        network: 'Ethereum Mainnet',
        address: '0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        explorerUrl: 'https://etherscan.io/address/0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        note: 'Standard Ethereum network'
      },
      {
        id: 'POLYGON',
        name: 'Polygon (POS)',
        shortName: 'Polygon',
        network: 'Polygon Network',
        address: '0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        explorerUrl: 'https://polygonscan.com/address/0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        note: 'Ultra-low gas fee'
      },
      {
        id: 'BSC',
        name: 'BNB Smart Chain (BEP-20)',
        shortName: 'BEP20',
        network: 'BNB Chain',
        address: '0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        explorerUrl: 'https://bscscan.com/address/0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        note: 'Binance Smart Chain'
      }
    ]
  },
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin',
    color: '#F7931A',
    textColor: 'text-amber-500',
    borderColor: 'border-amber-500',
    bgColor: 'bg-amber-500/10',
    defaultNetwork: 'LIGHTNING_SPEED',
    networks: [
      {
        id: 'LIGHTNING_SPEED',
        name: 'Bitcoin Lightning (Speed.app)',
        shortName: 'Lightning',
        network: 'Lightning Network',
        address: 'itelstar@speed.app',
        explorerUrl: 'https://speed.app',
        note: 'Instant settlement via Speed Lightning Address (itelstar@speed.app) - 0% gas fee'
      },
      {
        id: 'BTC',
        name: 'Bitcoin Mainnet (Native SegWit)',
        shortName: 'Native SegWit',
        network: 'Bitcoin Core',
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        explorerUrl: 'https://mempool.space/address/bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        note: 'Send only BTC to this Bitcoin Native SegWit address'
      }
    ]
  },
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    color: '#627EEA',
    textColor: 'text-indigo-500',
    borderColor: 'border-indigo-500',
    bgColor: 'bg-indigo-500/10',
    defaultNetwork: 'ETH',
    networks: [
      {
        id: 'ETH',
        name: 'Ethereum Mainnet',
        shortName: 'ERC20',
        network: 'Ethereum Mainnet',
        address: '0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        explorerUrl: 'https://etherscan.io/address/0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        note: 'Native ETH or EVM tokens'
      },
      {
        id: 'BASE',
        name: 'Base Layer 2',
        shortName: 'Base L2',
        network: 'Base',
        address: '0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        explorerUrl: 'https://basescan.org/address/0x95a647D37829fa22a48eaB3D2A980594B8f0E58F',
        note: 'Coinbase Base Layer 2'
      }
    ]
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana',
    color: '#14F195',
    textColor: 'text-teal-400',
    borderColor: 'border-teal-400',
    bgColor: 'bg-teal-400/10',
    defaultNetwork: 'SOL',
    networks: [
      {
        id: 'SOL',
        name: 'Solana Mainnet (SPL)',
        shortName: 'Solana',
        network: 'Solana Network',
        address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
        explorerUrl: 'https://solscan.io/account/7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
        note: 'High speed sub-second confirmations'
      }
    ]
  }
};

export function getCryptoQrPayload(
  symbol: string,
  address: string,
  amount?: number | null
): string {
  if (!address) return '';
  const cleanAddress = address.trim();

  switch (symbol.toUpperCase()) {
    case 'BTC':
      if (cleanAddress.includes('@')) {
        return `lightning:${cleanAddress}`;
      }
      return amount && amount > 0 
        ? `bitcoin:${cleanAddress}?amount=${amount}`
        : `bitcoin:${cleanAddress}`;
    case 'ETH':
      return amount && amount > 0 
        ? `ethereum:${cleanAddress}?value=${amount}`
        : `ethereum:${cleanAddress}`;
    case 'SOL':
      return amount && amount > 0
        ? `solana:${cleanAddress}?amount=${amount}`
        : `solana:${cleanAddress}`;
    case 'USDT':
    default:
      return cleanAddress;
  }
}
