import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { sepolia } from 'wagmi/chains';

export const config = getDefaultConfig({
  appName: 'Data Sanctum',
  projectId: 'b80c2741a6d84d32ac4e8b063f492f6b',
  chains: [sepolia],
  ssr: false,
});
