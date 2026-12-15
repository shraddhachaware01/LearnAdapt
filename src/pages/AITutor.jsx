
import { useState, useRef, useEffect } from "react";
import "./AITutor.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001";
  console.log("AI Tutor API URL:", API_BASE_URL);

const suggestions = [
  {
    icon: "💻",
    title: "Learn programming",
    prompt: "Teach me programming from beginner to advanced level.",
  },
  {
    icon: "🤖",
    title: "Explore AI",
    prompt: "Explain Artificial Intelligence and how it works.",
  },
  {
    icon: "🎯",
    title: "Prepare for interviews",
    prompt: "Help me prepare for a fresher software developer interview.",
  },
  {
    icon: "📚",
    title: "Understand concepts",
    prompt: "Explain a difficult technical concept using simple examples.",
  },
];

function AITutor() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text = input) => {
    const userMessage = text.trim();

    if (!userMessage || loading) return;

    const updatedMessages = [
      ...messages,
      { role: "user", content: userMessage },
    ];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(`${API_BASE_URL}/api/ai-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: userMessage,
          history: messages.slice(-12),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || data.message || "Unable to get AI response.");
      }

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);
    } catch (error) {
      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: `Sorry, something went wrong: ${error.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const clearChat = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <div className="ai-tutor-page">
      <aside className="ai-tutor-sidebar">
        <div className="ai-tutor-brand">
          <span className="ai-brand-icon">✦</span>
          <div>
            <h2>LearnAdapt</h2>
            <p>AI Tutor</p>
          </div>
        </div>

        <button className="new-chat-btn" onClick={clearChat}>
          <span>＋</span> New Chat
        </button>

        <div className="ai-sidebar-info">
          <span>✦</span>
          <div>
            <strong>Your AI Learning Partner</strong>
            <p>Learn anything, one question at a time.</p>
          </div>
        </div>

        <div className="ai-sidebar-footer">
          Powered by Gemini AI
        </div>
      </aside>

      <main className="ai-tutor-main">
        <header className="ai-tutor-header">
          <div>
            <h2>AI Tutor</h2>
            <p>Your personal learning assistant</p>
          </div>
          <span className="ai-online-status">
            <span></span> AI Assistant
          </span>
        </header>

        <section className="ai-chat-area">
          {messages.length === 0 ? (
            <div className="ai-welcome">
              <div className="ai-welcome-icon">✦</div>
              <h1>What would you like to learn today?</h1>
              <p>
                Ask me anything about programming, AI, engineering,
                academics, career development, or general knowledge.
              </p>

              <div className="ai-suggestions">
                {suggestions.map((item) => (
                  <button
                    className="ai-suggestion-card"
                    key={item.title}
                    onClick={() => sendMessage(item.prompt)}
                  >
                    <span>{item.icon}</span>
                    <strong>{item.title}</strong>
                    <p>{item.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="ai-messages">
              {messages.map((message, index) => (
                <div
                  className={`ai-message ${message.role}`}
                  key={index}
                >
                  <div className="ai-message-avatar">
                    {message.role === "user" ? "👤" : "✦"}
                  </div>
                  <div className="ai-message-content">
                    <strong>
                      {message.role === "user" ? "You" : "LearnAdapt AI"}
                    </strong>
                    <p>{message.content}</p>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="ai-message assistant">
                  <div className="ai-message-avatar">✦</div>
                  <div className="ai-message-content">
                    <strong>LearnAdapt AI</strong>
                    <p className="ai-typing">Thinking...</p>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </section>

        <div className="ai-input-container">
          <form onSubmit={handleSubmit} className="ai-input-form">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask LearnAdapt AI anything..."
              rows="1"
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="ai-send-btn"
            >
              ➤
            </button>
          </form>
          <p>LearnAdapt AI can make mistakes. Verify important information.</p>
        </div>
      </main>
    </div>
  );
}

export default AITutor;
