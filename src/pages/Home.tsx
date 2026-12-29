import { Link } from 'react-router-dom'
import { BRAND, HISTORY } from '../../shared/lore/brecha'

export default function Home() {
  return (
    <div className="home">
      <header className="home-hero">
        <div className="home-mark" aria-hidden>🦋</div>
        <h1>{BRAND.name}</h1>
        <p>{BRAND.tagline}</p>
      </header>
      <nav className="home-cards">
        <Link to="/jugar" className="home-card">
          <span className="hc-icon">⚔</span><b>Soy jugador</b><span>Entra con el código de sala y elige a tu Reclamado.</span>
        </Link>
        <Link to="/escena" className="home-card">
          <span className="hc-icon">🖥</span><b>Pantalla escénica</b><span>Ábrela en la TV o el proyector de la mesa.</span>
        </Link>
        <Link to="/dm" className="home-card">
          <span className="hc-icon">♛</span><b>Consola del DM</b><span>Requiere la clave que imprime el servidor.</span>
        </Link>
        <Link to="/catalogo" className="home-card">
          <span className="hc-icon">📖</span><b>Catálogo</b><span>Equipo, bestiario, catacumbas, gremios y química.</span>
        </Link>
      </nav>
      <section className="home-lore">
        {HISTORY.map((h) => (
          <article key={h.id}><small>{h.era}</small><h3>{h.title}</h3><p>{h.text}</p></article>
        ))}
      </section>
    </div>
  )
}
