import { useEffect, useRef, useState } from 'react';
import heroBottom from '../assets/hero-bottom.png';
import githubIcon from '../assets/github.png';
import linkedinIcon from '../assets/linkedin.png';
import mailIcon from '../assets/computer.png';
import reefTopImage from '../assets/colorful-coral-reef-stockcake.jpg';
import reefBottomImage from '../assets/vibrant-coral-bloom-stockcake.jpg';

export function Landing({ onAuth, error }) {
  const [selectedPanel, setSelectedPanel] = useState('register');
  const [focusPanel, setFocusPanel] = useState('register');
  const [credentials, setCredentials] = useState({
    register: { username: '', password: '' },
    login: { username: '', password: '' },
  });
  const authRef = useRef(null);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll('.section-fade'));
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.02) {
          entry.target.classList.add('is-visible');
        } else {
          entry.target.classList.remove('is-visible');
        }
      });
    }, {
      threshold: [0.02, 0.08, 0.2],
      rootMargin: '0px 0px -18% 0px',
    });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const scrollToAuth = (panel) => {
    setSelectedPanel(panel);
    setFocusPanel(panel);
    authRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleChange = (section, key) => (event) => {
    setCredentials((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: event.target.value,
      },
    }));
  };

  const handleSubmit = (section) => (event) => {
    event.preventDefault();
    onAuth(credentials[section], section);
    setSelectedPanel(section);
    setFocusPanel(section);
  };

  return (
    <main className="page page-hero">
      <section
        className="landing-hero section-fade is-visible"
        style={{
          backgroundImage: `radial-gradient(circle at top, rgba(168, 243, 255, 0.28), transparent 25%), linear-gradient(180deg, rgba(141, 227, 255, 0.18) 0%, rgba(23, 101, 173, 0.32) 30%, rgba(1, 12, 35, 0.95) 75%, rgba(2, 10, 26, 1) 100%), url(${heroBottom})`,
        }}
      >
        <div className="landing-hero-content">
          <h1>SEAWAVE</h1>
          <p className="hero-subtitle">Coral Monitoring System</p>
          <p className="hero-copy">
            Coral reefs are the vibrant rainforests of the sea, harboring a quarter of all marine life
            despite covering less than one percent of the ocean floor. Their survival dictates the health
            of our oceans, making precise observation an environmental necessity.
          </p>
          <div className="hero-actions">
                      <button className="btn btn-primary hero-get-started liquid-glass-button" onClick={() => scrollToAuth('register')}>GET STARTED</button>
          </div>
        </div>
      </section>

      <section className="landing-story section-fade">
        <div className="story-spotlight glass-card">
          <div className="story-grid">
            <article className="story-tile story-image-tile story-top-left">
              <img src={reefTopImage} alt="Colourful coral reef" />
            </article>
            <article className="story-tile story-copy-tile story-top-right">
              <h2>Where we want to go</h2>
              <p>
                Seawave exists to make environmental stewardship effortless, giving communities the tools to
                preserve the blue planet with confidence and speed.
              </p>
            </article>
            <article className="story-tile story-copy-tile story-bottom-left">
              <h2>Our purpose is simple</h2>
              <p>
                We build intelligent reef monitoring that keeps eyes on the ocean, not just data in a lab.
                Every signal from pH to temperature and underwater imagery is captured to help protect reefs.
              </p>
            </article>
            <article className="story-tile story-image-tile story-bottom-right">
              <img src={reefBottomImage} alt="Vibrant coral bloom" />
            </article>
          </div>
        </div>
      </section>

      <section ref={authRef} className="landing-auth section-fade">
        <div className="auth-heading">
          <span className="eyebrow">Access the reef dashboard</span>
          <h2>Register or sign in to connect your device fleet and monitor coral health.</h2>
        </div>
        {error && <div className="error-panel glass-card">{error}</div>}
        <div className="auth-grid">
          <form className={`auth-panel ${focusPanel === 'register' ? 'focused' : ''}`} onSubmit={handleSubmit('register')}>
            <h3>Register</h3>
            <label>
              Username
              <input
                value={credentials.register.username}
                onFocus={() => setFocusPanel('register')}
                onChange={handleChange('register', 'username')}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={credentials.register.password}
                onFocus={() => setFocusPanel('register')}
                onChange={handleChange('register', 'password')}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary">Create account</button>
          </form>
          <form className={`auth-panel ${focusPanel === 'login' ? 'focused' : ''}`} onSubmit={handleSubmit('login')}>
            <h3>Login</h3>
            <label>
              Username
              <input
                value={credentials.login.username}
                onFocus={() => setFocusPanel('login')}
                onChange={handleChange('login', 'username')}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={credentials.login.password}
                onFocus={() => setFocusPanel('login')}
                onChange={handleChange('login', 'password')}
                required
              />
            </label>
            <button type="submit" className="btn btn-secondary">Sign in</button>
          </form>
        </div>
      </section>

      <footer className="landing-footer section-fade">
        <p>Seawave is here to protect reefs with clarity, speed, and a premium monitoring experience.</p>
        <div className="footer-row contact-row">
          <div className="contact-lines">
            <div className="contact-label">Contact</div>
            <div className="contact-name">Dineth Sankalpa</div>
          </div>
          <div className="social-links">
            <a href="https://www.github.com/Dineth-Sankalpa" target="_blank" rel="noreferrer" aria-label="GitHub" className="social-icon">
              <img src={githubIcon} alt="GitHub" />
            </a>
            <a href="https://www.linkedin.com/in/dineth-sankalpa/" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="social-icon">
              <img src={linkedinIcon} alt="LinkedIn" />
            </a>
            <a href="mailto:dinethsankalpaofficial@gmail.com" aria-label="Email" className="social-icon">
              <img src={mailIcon} alt="Email" />
            </a>
          </div>
        </div>
        <small>We are here to protect the environment.</small>
      </footer>
    </main>
  );
}
