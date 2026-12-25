import { useEffect, useState } from 'react'
import { DownloadAndWaitlist } from '../waitlist/DownloadAndWaitlist'
import { desktopRelease, terminalInstall, terminalPackage, terminalChecksum } from '../../lib/distribution.mjs'

const github = 'https://github.com/skdevforge/dev-atlas'
const asset = (name: string) => './demo/' + name

export function LandingPage({ onOpenWorkspace, onAccount, accountLabel }: { onOpenWorkspace: () => void; onAccount?: () => void; accountLabel: string }) {
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setPlaying(!query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(terminalInstall)
      setCopyStatus('Copied')
    } catch {
      setCopyStatus('Select and copy the command manually.')
    }
  }
  return (
    <div className="landing">
      <header className="landing-nav">
        <a className="landing-brand" href="#" aria-label="DevAtlas home"><span className="brand-mark">D</span><strong>devatlas</strong></a>
        <nav aria-label="Product navigation">
          <a className="landing-star" href={github} target="_blank" rel="noopener noreferrer" aria-label="Star on GitHub"><span aria-hidden="true">☆ </span>Star<span className="star-long"> on GitHub</span></a>
          {onAccount && <button type="button" className="landing-account-entry" onClick={onAccount}>{accountLabel}</button>}
          <button type="button" className="landing-outline" onClick={onOpenWorkspace}>Open workspace</button>
        </nav>
      </header>
      <main className="landing-main">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker"><span/> OPEN SOURCE · LOCAL-FIRST</p>
            <h1 id="landing-title">See how your<br className="landing-break"/> code connects<span>.</span></h1>
            <p className="landing-description">Explore complex repositories, trace frontend-to-database relationships, and give coding agents structured architecture context.</p>
            <div className="landing-actions">
              <a className="landing-primary" href={desktopRelease.installer}>↓ Download for Windows</a>
              <button type="button" className="landing-outline" onClick={onOpenWorkspace}>Try in browser <span aria-hidden="true">↗</span></button>
            </div>
            <p className="landing-caption">Windows x64 · v{desktopRelease.version} · No account required</p>
            <a className="landing-link" href="#install">Prefer the terminal? npm / npx installation ↓</a>
          </div>
          <figure className="landing-demo">
            <div className="landing-demo-top"><span className="landing-demo-dots" aria-hidden="true"><i/><i/><i/></span><span>DevAtlas · sample repository demo</span><button type="button" onClick={()=>setPlaying(p=>!p)} aria-pressed={playing} aria-label={playing?'Pause demo':'Play demo'}>{playing?'Ⅱ Pause':'▶ Play'}</button></div>
            <img src={asset(playing?'devatlas-ui-demo.gif':'devatlas-ui-demo.png')} alt="Actual dark-mode desktop-size DevAtlas screenshots: repository imports, full-stack relationships, optional backend metadata, and MCP setup" width="1440" height="1024" fetchPriority="high" />
            <figcaption><span className="landing-demo-status"/> Real UI · sample source · simulated provider responses</figcaption>
          </figure>
        </section>
        <section className="landing-features" aria-label="Three key features">
          <article><span className="landing-feature-icon feature-blue" aria-hidden="true">◇</span><h2>Visual code architecture</h2><p>Explore modules, files, verified imports and potential change impact.</p></article>
          <article><span className="landing-feature-icon feature-teal" aria-hidden="true">⇄</span><h2>Cross-layer tracing</h2><p>Follow supported API, handler, Edge Function and SQL relationships with source evidence.</p></article>
          <article><span className="landing-feature-icon feature-purple" aria-hidden="true">⌘</span><h2>27 MCP tools</h2><p>Connect compatible coding agents to local repository, architecture and opt-in Git intelligence.</p></article>
        </section>
        <section id="install" className="landing-install" aria-labelledby="install-title">
          <div><h2 id="install-title">Choose how to install</h2><p>Start in your browser, download the Windows installer, or run the local web workspace and MCP server from a terminal.</p></div>
          <div className="landing-install-grid">
            <article className="landing-install-card">
              <span className="landing-install-label">WINDOWS DESKTOP · X64</span>
              <h3>Windows installer</h3>
              <p>The native Electron app is distributed from GitHub Releases. The latest web/CLI workspace is available separately. Existing installer v{desktopRelease.version} is unsigned; SmartScreen may show a warning.</p>
              <a className="landing-primary" href={desktopRelease.installer}>↓ Download .exe</a>
              <div className="landing-install-links"><a href={desktopRelease.checksums}>SHA-256 checksum</a><a href={desktopRelease.release}>Release notes</a></div>
              <p className="landing-small">Verify the publisher, source and checksum; keep Windows security enabled. A checksum is not a code-signing certificate.</p>
            </article>
            <article className="landing-install-card">
              <span className="landing-install-label">NODE.JS 22+ · CROSS-PLATFORM</span>
              <h3>Install with npm / npx</h3>
              <p>Install the versioned DevAtlas CLI package directly from GitHub Pages. No separate registry account or unsigned DevAtlas .exe required.</p>
              <div className="landing-command"><code>{terminalInstall}</code><button type="button" onClick={()=>void copyInstall()}>Copy</button></div>
              {copyStatus&&<p className="landing-small" role="status">{copyStatus}</p>}
              <p className="landing-small">Then run <code>devatlas web</code> or <code>devatlas mcp "D:/YourProject"</code>. The terminal package includes the browser workspace and MCP, not native Electron-only connections.</p>
              <div className="landing-install-links"><a href={terminalPackage}>Package (.tgz)</a><a href={terminalChecksum}>SHA-256 checksum</a><a href={github+'/blob/main/docs/INSTALLATION.md'} target="_blank" rel="noopener noreferrer">Install guide ↗</a></div>
            </article>
          </div>
        </section>
        <DownloadAndWaitlist waitlistOnly />
      </main>
      <footer className="landing-footer"><span>DevAtlas · Open source · Local-first</span><a href={github} target="_blank" rel="noopener noreferrer">View source on GitHub ↗</a></footer>
    </div>
  )
}
