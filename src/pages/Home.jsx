import { Link } from 'react-router-dom';
import './Home.css';

const iconProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

const features = [
  {
    to: '/quiz',
    title: 'Find your level',
    text: 'A 15-question diagnostic, drawn from a 30-question bank with shuffled options, scored on the server.',
    cta: 'Take the diagnostic quiz',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    to: '/dashboard',
    title: 'Weakest-first roadmap',
    text: 'Your concepts are ranked by exact score, weakest first, so every study session starts where it matters most.',
    cta: 'View your roadmap',
    icon: (
      <svg {...iconProps}>
        <path d="M9 20l-5.5-2.5v-13L9 7l6-2.5L20.5 7v13L15 17.5 9 20z" />
        <path d="M9 7v13M15 4.5v13" />
      </svg>
    ),
  },
  {
    to: '/notes',
    title: 'Notes Assistant with sources',
    text: 'Ask a doubt and get an answer only from your course notes, with the source section cited — or an honest refusal.',
    cta: 'Ask from your notes',
    icon: (
      <svg {...iconProps}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13z" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
      </svg>
    ),
  },
  {
    to: '/ai-tutor',
    title: 'AI Tutor',
    text: 'A Gemini-powered tutor for JavaScript doubts, with saved conversations you can return to.',
    cta: 'Chat with the tutor',
    icon: (
      <svg {...iconProps}>
        <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z" />
      </svg>
    ),
  },
  {
    to: '/learn/practice',
    title: 'Focused practice',
    text: 'Practice sets aimed at your weak concepts, with results saved so progress is measured, not guessed.',
    cta: 'Start practice',
    icon: (
      <svg {...iconProps}>
        <path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" />
      </svg>
    ),
  },
  {
    to: '/dashboard',
    title: 'Track real progress',
    text: 'Quiz history, concept scores and roadmap progress on one dashboard — only your real data, nothing invented.',
    cta: 'See your progress',
    icon: (
      <svg {...iconProps}>
        <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />
      </svg>
    ),
  },
];

const steps = [
  {
    title: 'Take the diagnostic',
    text: 'Answer 15 questions across core JavaScript concepts. Options are shuffled and scoring happens on the server.',
  },
  {
    title: 'See your weak concepts',
    text: 'LearnAdapt ranks every concept by your exact score and builds a weakest-first roadmap from the result.',
  },
  {
    title: 'Learn, practise, ask',
    text: 'Study notes and videos in roadmap order, practise weak topics, and ask the Notes Assistant or AI Tutor when stuck.',
  },
];

function Home() {
  return (
    <div className="home-page">
      <header className="home-navbar">
        <Link to="/" className="home-logo">
          LearnAdapt<span> AI</span>
        </Link>
        <nav className="home-nav-links" aria-label="Main">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/notes">Notes</Link>
          <Link to="/learn/practice">Practice</Link>
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
          <Link to="/quiz" className="home-nav-button">
            Start Learning
          </Link>
        </nav>
      </header>

      <main>
        <section className="home-hero">
          <div>
            <span className="home-badge">Personalised JavaScript learning</span>
            <h1>
              Learn smarter.
              <br />
              <span>Grow at your own pace.</span>
            </h1>
            <p className="home-description">
              Discover your strengths, understand your weak concepts, and
              follow a personalised learning roadmap designed around your
              needs — measured by a real diagnostic, not guesswork.
            </p>
            <div className="home-actions">
              <Link to="/quiz" className="home-primary-button">
                Take Your First Quiz →
              </Link>
              <Link to="/dashboard" className="home-secondary-button">
                Explore Dashboard
              </Link>
            </div>
            <p className="home-hero-note">
              Free to use · 15-question diagnostic · Answers scored on the
              server
            </p>
          </div>

          <div className="home-preview" aria-label="Example roadmap preview">
            <div className="home-preview-head">
              <strong>Your roadmap</strong>
              <span className="home-preview-tag">Example</span>
            </div>
            <p>Weakest concepts first, ranked by your exact quiz score.</p>
            {[
              ['Promise States', '33%', '33%'],
              ['Async / Await', '50%', '50%'],
              ['Error Handling', '67%', '67%'],
              ['Variables & Scope', '100%', '100%'],
            ].map(([name, score, width]) => (
              <div className="home-preview-row" key={name}>
                <div className="home-preview-row-top">
                  <span>{name}</span>
                  <span>{score}</span>
                </div>
                <div className="home-preview-bar">
                  <i style={{ width }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="home-proof" aria-label="What is inside">
          <div className="home-proof-strip">
            <div className="home-proof-item">
              <strong>30</strong>
              <span>questions in the diagnostic bank</span>
            </div>
            <div className="home-proof-item">
              <strong>15</strong>
              <span>questions drawn per attempt</span>
            </div>
            <div className="home-proof-item">
              <strong>Cited</strong>
              <span>notes answers with source sections</span>
            </div>
            <div className="home-proof-item">
              <strong>Weakest-first</strong>
              <span>roadmap ranked by exact score</span>
            </div>
          </div>
        </section>

        <section className="home-section">
          <p className="home-section-eyebrow">How it works</p>
          <h2>From diagnostic to roadmap in minutes</h2>
          <p className="home-section-sub">
            No generic course order. Your results decide what you study next.
          </p>
          <div className="home-steps">
            {steps.map((step, index) => (
              <article className="home-step" key={step.title}>
                <span className="home-step-number">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-section">
          <p className="home-section-eyebrow">Features</p>
          <h2>Everything you need to close the gaps</h2>
          <p className="home-section-sub">
            Diagnostic, roadmap, notes, practice and an AI tutor — one
            connected learning loop.
          </p>
          <div className="home-features">
            {features.map((feature) => (
              <Link to={feature.to} className="home-feature" key={feature.title}>
                <span className="home-feature-icon">{feature.icon}</span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
                <span>{feature.cta} →</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="home-cta">
          <h2>Find your weak concepts today</h2>
          <p>
            Take the diagnostic quiz and get a roadmap that starts exactly
            where you need help most.
          </p>
          <Link to="/quiz" className="home-primary-button">
            Take Your First Quiz →
          </Link>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-main">
          <div className="home-footer-brand">
            <Link to="/" className="home-logo">
              LearnAdapt<span> AI</span>
            </Link>
            <p>
              Personalised JavaScript learning: a server-scored diagnostic, a
              weakest-first roadmap, and notes answers with cited sources.
            </p>
            <p className="home-footer-honest">
              Final-year project built solo. The Notes Assistant answers only
              from course notes — or honestly refuses.
            </p>
          </div>
          <nav className="home-footer-col" aria-label="Product">
            <h3>Product</h3>
            <Link to="/quiz">Diagnostic quiz</Link>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/notes">Notes Assistant</Link>
            <Link to="/ai-tutor">AI Tutor</Link>
            <Link to="/learn/practice">Practice</Link>
          </nav>
          <nav className="home-footer-col" aria-label="Account">
            <h3>Account</h3>
            <Link to="/login">Login</Link>
            <Link to="/register">Create account</Link>
            <Link to="/dashboard">Your roadmap</Link>
          </nav>
          <div className="home-footer-col">
            <h3>Project</h3>
            <a
              href="https://learn-adapt-nine.vercel.app"
              target="_blank"
              rel="noreferrer"
            >
              Live demo
            </a>
            <a
              href="https://github.com/shraddhachaware01/LearnAdapt"
              target="_blank"
              rel="noreferrer"
            >
              GitHub repository
            </a>
            <a
              href="https://github.com/shraddhachaware01/LearnAdapt#readme"
              target="_blank"
              rel="noreferrer"
            >
              README &amp; evaluation
            </a>
          </div>
        </div>
        <div className="home-footer-bottom">
          <span>LearnAdapt AI · Learn smarter. Grow at your own pace.</span>
          <span>Personalised JavaScript learning platform</span>
        </div>
      </footer>
    </div>
  );
}

export default Home;
