import { ConnectButton } from '@rainbow-me/rainbowkit';
import '../styles/Header.css';

export function Header() {
  return (
    <header className="ds-header">
      <div className="ds-header__logo">
        <div className="ds-logo-mark">DS</div>
        <div>
          <p className="ds-eyebrow">Data Sanctum</p>
          <h1 className="ds-title">Encrypted data orchestration</h1>
          <p className="ds-subtitle">Built with Zama FHE + viem + ethers</p>
        </div>
      </div>
      <div className="ds-header__actions">
        <ConnectButton showBalance={false} />
      </div>
    </header>
  );
}
