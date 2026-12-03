import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

const features = [
  { title: 'Weekly report', text: 'See bonuses, discounts and rewards together. Open a detail to check the source.', art: 'discount' },
  { title: 'Vehicle directory', text: 'Look up manufacturers and models, see photos, and compare specifications.', art: 'vehicle' },
  { title: 'Intel Hub', text: 'Keep a wishlist, plan a crew session, and track what you want to do this week.', art: 'activity' },
]

export default function Landing() {
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const respectPreference = event => setPaused(event.matches)
    media.addEventListener('change', respectPreference)
    return () => media.removeEventListener('change', respectPreference)
  }, [])
  return <div className="public-site">
    <header className="public-header">
      <Link to="/" className="public-brand"><img className="brand-logo" src="/icons/gta-intel-192.png" alt="" width="42" height="42" />GTA Intel</Link>
      <nav aria-label="Public navigation"><a href="#features">Explore features</a><Link to="/sign-in" className="outline-action">Sign in <span aria-hidden="true">↗</span></Link></nav>
    </header>
    <main>
      <section className={`public-hero${paused ? ' motion-paused' : ''}`} aria-labelledby="landing-title">
        <div className="hero-scene" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <div className="public-hero-copy">
          <p className="eyebrow">Your GTA Online weekly briefing</p>
          <h1 id="landing-title">Make the most<br />of this week<span>.</span></h1>
          <p>Find the deals, see what pays extra, and pick your next ride. One workspace for your GTA Online week.</p>
          <Link to="/sign-in" className="primary-btn">Open workspace <span aria-hidden="true">→</span></Link>
        </div>
        <button type="button" className="outline-action motion-control" onClick={() => setPaused(value => !value)}>
          {paused ? 'Play background' : 'Pause background'}
        </button>
      </section>
      <section className="public-features" id="features" aria-labelledby="feature-title">
        <h2 id="feature-title">Inside the workspace</h2>
        <div className="feature-tiles">{features.map(feature => <article key={feature.title}>
          <div className={`category-art art-${feature.art}`} aria-hidden="true" />
          <div><h3>{feature.title}</h3><p>{feature.text}</p></div>
        </article>)}</div>
      </section>
    </main>
    <footer className="public-footer">GTA Intel · by Omar Solanki</footer>
  </div>
}
