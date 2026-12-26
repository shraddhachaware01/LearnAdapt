
import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github.css";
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

const ragSuggestions = [
  {
    icon: "📖",
    title: "Promise states",
    prompt: "What are the three states of a promise?",
  },
  {
    icon: "🔀",
    title: "let vs const",
    prompt: "What is the difference between let and const?",
  },
  {
    icon: "🧺",
    title: "Array methods",
    prompt: "How do I remove the last element of an array?",
  },
  {
    icon: "⏳",
    title: "Async / await",
    prompt: "How does await work in async functions?",
  },
];

function AITutor() {
  const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [failedMessage, setFailedMessage] = useState("");
  const messagesEndRef = useRef(null);
  const [conversations, setConversations] = useState([]);
  const [mode, setMode] = useState("tutor");
  const isRagMode = mode === "rag";

const loadConversations = async () => {
  try {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `${API_BASE_URL}/api/ai-conversations`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load conversations.");
    }

    setConversations(data.conversations || []);
  } catch (error) {
    console.error("Load conversations error:", error);
  }
};
const openConversation = async (id) => {
  try {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `${API_BASE_URL}/api/ai-conversations/${id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to open conversation.");
    }

    setConversationId(data.conversation._id);
    setMessages(data.conversation.messages || []);
    setInput("");

  } catch (error) {
    console.error("Open conversation error:", error);
    alert(error.message);
  }
};
const deleteConversation = async (id) => {
  const confirmed = window.confirm(
    "Are you sure you want to delete this conversation?"
  );

  if (!confirmed) return;

  try {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `${API_BASE_URL}/api/ai-conversations/${id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to delete conversation.");
    }

    if (conversationId === id) {
      clearChat();
    }

    await loadConversations();

  } catch (error) {
    console.error("Delete conversation error:", error);
    alert(error.message);
  }
};
useEffect(() => {
  loadConversations();
}, []);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  
const sendMessage = async (
  text = input,
  isRetry = false,
  isRegenerate = false
) => {
  const userMessage = text.trim();

  if (!userMessage || loading) return;

  // Avoid adding the same user question again during retry
  const updatedMessages =
  isRetry || isRegenerate
    ? messages.slice(0, -1)
    : [...messages, { role: "user", content: userMessage }];

  if (!isRetry) {
    setMessages(updatedMessages);
    setInput("");
  } else {
    setMessages(updatedMessages);
  }

  setLoading(true);

  try {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `${API_BASE_URL}${isRagMode ? "/api/rag-chat" : "/api/ai-chat"}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(
          isRagMode
            ? { question: userMessage }
            : { message: userMessage, conversationId: conversationId }
        ),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || data.message || "Unable to get AI response."
      );
    }

    if (!isRagMode) {
      setConversationId(data.conversationId);
    }

    setMessages([
      ...updatedMessages,
      {
        role: "assistant",
        content: data.reply,
        citations: data.citations || [],
        refused: Boolean(data.refused),
      },
    ]);

    if (!isRagMode) {
      await loadConversations();
    }
  } catch (error) {
    console.error("AI Tutor error:", error);

    setMessages([
      ...updatedMessages,
      {
        role: "assistant",
        content: `Sorry, something went wrong: ${error.message}`,
        isError: true,
        retryText: userMessage,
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
  setConversationId(null);
};

  const switchMode = (nextMode) => {
    if (nextMode === mode || loading) return;
    setMode(nextMode);
    clearChat();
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
        {!isRagMode && (
        <div className="ai-conversation-list">
  <h3>Recent Conversations</h3>

  {conversations.length === 0 ? (
    <p className="ai-empty-history">No saved chats yet.</p>
  ) : (
    conversations.map((conversation) => (
     <div className="ai-conversation-item-wrapper" key={conversation._id}>
  <button
    className={`ai-conversation-item ${
      conversationId === conversation._id ? "active" : ""
    }`}
    onClick={() => openConversation(conversation._id)}
  >
    <span>💬</span>
    <span className="ai-conversation-title">
      {conversation.title}
    </span>
  </button>

  <button
    className="ai-delete-chat-btn"
    onClick={() => deleteConversation(conversation._id)}
    title="Delete conversation"
  >
    🗑️
  </button>
</div>
    ))
  )}
</div>

        )}
        {isRagMode && (
          <div className="ai-rag-sidebar-note">
            <h3>Course Notes Mode</h3>
            <p>
              Answers come only from your JavaScript notes, with the source
              topic cited. If the notes do not cover a question, it says so
              instead of guessing.
            </p>
          </div>
        )}

        <div className="ai-sidebar-info">
          <span>✦</span>
          <div>
            <strong>Your AI Learning Partner</strong>
            <p>
            {isRagMode
              ? "Doubts answered from your course notes."
              : "Learn anything, one question at a time."}
          </p>
          </div>
        </div>

        <div className="ai-sidebar-footer">
          {isRagMode
            ? "Extractive TF-IDF RAG · no LLM"
            : "Powered by Gemini AI"}
        </div>
      </aside>

      <main className="ai-tutor-main">
        <header className="ai-tutor-header">
          <div>
            <h2>{isRagMode ? "Notes Assistant" : "AI Tutor"}</h2>
            <p>
              {isRagMode
                ? "Grounded answers from your JavaScript course notes"
                : "Your personal learning assistant"}
            </p>
          </div>
          <div className="ai-mode-toggle" role="tablist" aria-label="Assistant mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRagMode}
              className={!isRagMode ? "active" : ""}
              onClick={() => switchMode("tutor")}
            >
              AI Tutor
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRagMode}
              className={isRagMode ? "active" : ""}
              onClick={() => switchMode("rag")}
            >
              Course Notes (RAG)
            </button>
          </div>
        </header>

        <section className="ai-chat-area">
          {messages.length === 0 ? (
            <div className="ai-welcome">
              <div className="ai-welcome-icon">✦</div>
              <h1>
                {isRagMode
                  ? "Ask a doubt from your notes"
                  : "What would you like to learn today?"}
              </h1>
              <p>
                {isRagMode
                  ? "Answers are quoted from the JavaScript notes topics (variables to error handling) and cite their source. Questions outside the notes are declined, not guessed."
                  : "Ask me anything about programming, AI, engineering, academics, career development, or general knowledge."}
              </p>

              <div className="ai-suggestions">
                {(isRagMode ? ragSuggestions : suggestions).map((item) => (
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
                  <div className="ai-markdown-content">
  <ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[rehypeHighlight]}
  components={{
    pre: ({ children, ...props }) => {
      const codeText = String(
        children?.props?.children ?? ""
      );

      return (
        <div className="ai-code-block">
          <button
            className="ai-copy-code-btn"
            onClick={() =>
              navigator.clipboard.writeText(codeText)
            }
            type="button"
          >
            Copy Code
          </button>

          <pre {...props}>{children}</pre>
        </div>
      );
    },
  }}
>
  {message.content}
</ReactMarkdown>
</div>

{message.citations?.length > 0 && (
  <div className="ai-citations">
    <span className="ai-citations-label">Sources from your notes</span>
    <ul>
      {message.citations.map((citation, citationIndex) => (
        <li key={`${citation.topicId}-${citation.heading}`}>
          [{citationIndex + 1}] {citation.title} — {citation.heading}
          <span className="ai-citation-score">
            match {citation.score.toFixed(2)}
          </span>
        </li>
      ))}
    </ul>
  </div>
)}

{message.role === "assistant" &&
  !message.isError &&
  index === messages.length - 1 &&
  messages[index - 1]?.role === "user" && (
    <button
      type="button"
      className="ai-regenerate-btn"
      disabled={loading}
      onClick={() =>
        sendMessage(messages[index - 1].content, false, true)
      }
    >
      🔄 Regenerate
    </button>
  )}


{message.isError && (
  <button
    type="button"
    className="ai-retry-btn"
    disabled={loading}
    onClick={() => sendMessage(message.retryText, true)}
  >
    🔄 Retry
  </button>
)}

</div>
</div>
))}


              {loading && (
                <div className="ai-message assistant">
                  <div className="ai-message-avatar">✦</div>
                  <div className="ai-message-content">
                    <strong>LearnAdapt AI</strong>
                    <p className="ai-typing">
                      {isRagMode ? "Searching your notes..." : "Thinking..."}
                    </p>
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
              placeholder={
                isRagMode
                  ? "Ask a doubt from your JavaScript notes..."
                  : "Ask LearnAdapt AI anything..."
              }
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
          <p>
            {isRagMode
              ? "Notes mode quotes your course notes with citations and declines questions they do not cover."
              : "LearnAdapt AI can make mistakes. Verify important information."}
          </p>
        </div>
      </main>
    </div>
  );
}

export default AITutor;
