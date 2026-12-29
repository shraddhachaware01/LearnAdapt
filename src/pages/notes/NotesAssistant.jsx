import { useState } from 'react';
import { Link } from 'react-router-dom';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5001';

const EXAMPLES = [
  'What are the three states of a promise?',
  'What is the difference between let and const?',
  'How do I remove the last element of an array?',
  'How does await work in async functions?',
];

// Notes Assistant panel for the Notes page.
// Backend: POST /api/rag-chat (authenticated) — extractive TF-IDF
// retrieval over the JavaScript course notes. It quotes note sentences
// with citations and refuses questions the notes do not cover.
// It is keyword matching, not an LLM and not semantic search.
function NotesAssistant() {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem('token');

  async function ask(text) {
    const trimmed = (text ?? question).trim();
    if (!trimmed || loading) return;

    setQuestion(trimmed);
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/rag-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: trimmed }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        throw new Error('Your login has expired. Please log in again.');
      }
      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            'The notes assistant could not answer right now. Please try again.'
        );
      }

      setResult({
        answer: data.answer || data.reply || '',
        citations: data.citations || [],
        refused: Boolean(data.refused),
        grounded: Boolean(data.grounded),
      });
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Could not reach the backend. It may be waking up from sleep (free tier) — wait a few seconds and try again.'
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="notes-assistant" id="notes-assistant">
      <div className="notes-assistant-header">
        <div>
          <p className="notes-eyebrow">ASK A DOUBT</p>
          <h2>Notes Assistant</h2>
          <p>
            Searches your JavaScript course notes and quotes the answer
            with sources. TF-IDF keyword matching — not an LLM, and not
            semantic search. If the notes do not cover your question, it
            will say so instead of guessing.
          </p>
        </div>
        <div className="notes-header-icon">💬</div>
      </div>

      {!token ? (
        <p className="notes-assistant-login">
          Please <Link to="/login">log in</Link> to ask the Notes
          Assistant.
        </p>
      ) : (
        <>
          <div className="notes-assistant-examples">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={loading}
                onClick={() => ask(example)}
              >
                {example}
              </button>
            ))}
          </div>

          <form
            className="notes-assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              ask();
            }}
          >
            <input
              type="text"
              value={question}
              maxLength={1000}
              placeholder="Ask a doubt from your JavaScript notes..."
              onChange={(event) => setQuestion(event.target.value)}
              disabled={loading}
              aria-label="Question for the Notes Assistant"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
            >
              {loading ? 'Searching notes...' : 'Ask'}
            </button>
          </form>

          {loading && (
            <p className="notes-assistant-status">
              Searching your notes... first request after a pause can be
              slow on the free tier.
            </p>
          )}

          {error && (
            <div className="notes-assistant-error" role="alert">
              <strong>Something went wrong.</strong> {error}
            </div>
          )}

          {result && (
            <div
              className={`notes-assistant-answer${
                result.refused ? ' refused' : ''
              }`}
            >
              <strong>
                {result.refused
                  ? 'Not covered in your notes'
                  : 'Answer from your notes'}
              </strong>
              <pre>{result.answer}</pre>

              {result.citations.length > 0 && (
                <div className="notes-assistant-citations">
                  <span>Sources from your notes</span>
                  <ul>
                    {result.citations.map((citation, index) => (
                      <li
                        key={`${citation.topicId}-${citation.heading}`}
                      >
                        [{index + 1}]{' '}
                        <Link to={`/notes/${citation.topicId}`}>
                          {citation.title} — {citation.heading}
                        </Link>
                        <span className="notes-assistant-score">
                          match {Number(citation.score).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default NotesAssistant;
