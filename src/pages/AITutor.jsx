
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

function AITutor() {
  const [messages, setMessages] = useState([]);
    const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [failedMessage, setFailedMessage] = useState("");
  const messagesEndRef = useRef(null);
  const [conversations, setConversations] = useState([]);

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

    const response = await fetch(`${API_BASE_URL}/api/ai-chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        message: userMessage,
        conversationId: conversationId,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || data.message || "Unable to get AI response."
      );
    }

    setConversationId(data.conversationId);

    setMessages([
      ...updatedMessages,
      {
        role: "assistant",
        content: data.reply,
      },
    ]);

    await loadConversations();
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

{message.content}
</ReactMarkdown>
</div>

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
