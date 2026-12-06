function Navbar({ currentPage, onHome, onServices, onLogin, onRegister }) {
  return (
    <header className="site-header">
      <button type="button" className="wordmark" onClick={onHome} aria-label="SecureBank home">
        <span className="brand-mark">S</span>
        <span>SecureBank</span>
      </button>
      <nav className="site-nav" aria-label="Main navigation">
        <button type="button" className={currentPage === 'home' ? 'nav-link active' : 'nav-link'} onClick={onHome}>Home</button>
        <button type="button" className="nav-link" onClick={onServices}>Our services</button>
      </nav>
      <div className="header-actions">
        <button type="button" className="header-signin" onClick={onLogin}>Sign in</button>
        <button type="button" className="button button-primary header-open" onClick={onRegister}>Open an account <span aria-hidden="true">↗</span></button>
      </div>
    </header>
  )
}

export default Navbar
