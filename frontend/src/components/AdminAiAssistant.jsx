import { useState, useEffect, useRef } from 'react';
import {
  BsStars,
  BsSendFill,
  BsTrash,
  BsExclamationTriangle,
  BsShieldLock,
  BsBoxSeam,
  BsGraphUpArrow,
} from 'react-icons/bs';
import { formatPrice } from '../data/storeData';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';
import {
  sendAdminMessage,
  getAdminHistory,
  clearAdminHistory,
  getStoredSessionKey,
  setStoredSessionKey,
} from '../services/agentService';
import './AiChatWidget.css';

const DEFAULT_ADMIN_PROMPTS = [
  'Which products are low on stock?',
  'Give me a sales and revenue summary',
  'What are our most popular selling products?',
  'Show full inventory summary by category',
];

function resolveProductImage(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') {
    return DEFAULT_PRODUCT_IMAGE;
  }
  const trimmed = imagePath.trim();
  if (!trimmed) {
    return DEFAULT_PRODUCT_IMAGE;
  }
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `http://localhost:8080/uploads/products/${trimmed}`;
}

export default function AdminAiAssistant() {
  const [sessionKey, setSessionKey] = useState(() => getStoredSessionKey('ADMIN'));
  const [messages, setMessages] = useState([]);
  const [suggestedPrompts, setSuggestedPrompts] = useState(DEFAULT_ADMIN_PROMPTS);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const messagesEndRef = useRef(null);

  useEffect(() => {
    let active = true;
    getAdminHistory()
      .then((data) => {
        if (!active) return;
        if (data?.sessionKey) {
          setSessionKey(data.sessionKey);
        }
        if (Array.isArray(data?.history)) {
          setMessages(
            data.history.map((m, idx) => ({
              id: m.id || `admin-hist-${idx}`,
              role: m.role || 'ASSISTANT',
              content: m.content || '',
              products: Array.isArray(m.products) ? m.products : [],
            }))
          );
        }
        if (Array.isArray(data?.suggestedPrompts) && data.suggestedPrompts.length > 0) {
          setSuggestedPrompts(data.suggestedPrompts);
        }
      })
      .catch((err) => {
        if (!active) return;
        const status = err?.response?.status;
        if (status === 403 || status === 401) {
          setErrorMsg('Admin authentication required to access Admin AI insights.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingHistory(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const submitPrompt = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;

    if (text.length > 2000) {
      setErrorMsg('Message must be 2000 characters or fewer.');
      return;
    }

    setErrorMsg('');
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `admin-user-${Date.now()}`, role: 'USER', content: text, products: [] },
    ]);
    setSending(true);

    try {
      const data = await sendAdminMessage({ message: text, sessionKey });
      if (data?.sessionKey) {
        setSessionKey(data.sessionKey);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `admin-ai-${Date.now()}`,
          role: 'ASSISTANT',
          content: data?.reply || 'Done.',
          products: Array.isArray(data?.products) ? data.products : [],
        },
      ]);

      if (Array.isArray(data?.suggestedPrompts) && data.suggestedPrompts.length > 0) {
        setSuggestedPrompts(data.suggestedPrompts);
      }
    } catch (err) {
      const status = err?.response?.status;
      const serverMsg = err?.response?.data?.message || err?.response?.data?.error;
      if (status === 403 || status === 401) {
        setErrorMsg('Unauthorized: Admin session is invalid or expired.');
      } else if (status === 503) {
        setErrorMsg(
          serverMsg || 'OPENAI_API_KEY is not configured on the backend server.'
        );
      } else {
        setErrorMsg(serverMsg || 'Failed to get response from Admin AI Assistant.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitPrompt(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitPrompt(input);
    }
  };

  const handleClear = async () => {
    if (sending) return;
    setErrorMsg('');
    try {
      await clearAdminHistory(sessionKey);
    } catch {
      setStoredSessionKey('', 'ADMIN');
    }
    setSessionKey('');
    setMessages([]);
  };

  return (
    <div className="nex-admin-ai-panel">
      {/* Admin AI Header */}
      <div className="nex-ai-header">
        <div className="nex-ai-header-left">
          <div className="nex-ai-avatar-badge">
            <BsStars size={17} />
          </div>
          <div>
            <div className="nex-ai-title d-flex align-items-center gap-2">
              NexCart Admin AI Assistant
              <span
                className="badge rounded-pill"
                style={{
                  background: 'rgba(201, 162, 39, 0.2)',
                  color: '#E5C158',
                  fontSize: '10px',
                }}
              >
                <BsShieldLock size={10} className="me-1" /> Admin Only
              </span>
            </div>
            <div className="nex-ai-subtitle">
              <span className="nex-ai-online-dot" />
              Inventory intelligence, low-stock alerts &amp; sales summaries
            </div>
          </div>
        </div>

        <button
          type="button"
          className="nex-ai-icon-btn"
          onClick={handleClear}
          title="Clear Admin AI chat"
          aria-label="Clear Admin AI chat"
        >
          <BsTrash size={15} />
        </button>
      </div>

      {/* Chat Body */}
      <div className="nex-ai-body">
        {loadingHistory && messages.length === 0 ? (
          <div className="nex-ai-empty-state">
            <div className="nex-ai-typing-dots mb-2">
              <span />
              <span />
              <span />
            </div>
            <p className="mb-0 small">Loading Admin AI workspace...</p>
          </div>
        ) : (
          <>
            {messages.length === 0 && (
              <div className="nex-ai-welcome-card">
                <div className="nex-ai-welcome-badge">
                  <BsGraphUpArrow size={12} className="me-1" /> Operations &amp; Analytics Copilot
                </div>
                <h6>Ask about NexCart inventory, revenue, or order performance</h6>
                <p className="mb-3">
                  Every metric comes directly from your authorized MySQL inventory, orders, and catalog
                  records via Spring Boot backend tools.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="nex-ai-chip"
                    onClick={() => submitPrompt('Which products have low stock (5 or fewer units)?')}
                  >
                    <BsBoxSeam className="me-1" /> Check Low Stock
                  </button>
                  <button
                    type="button"
                    className="nex-ai-chip"
                    onClick={() => submitPrompt('Provide full sales and revenue summary')}
                  >
                    <BsGraphUpArrow className="me-1" /> Sales Summary
                  </button>
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = String(msg.role).toUpperCase() === 'USER';
              return (
                <div
                  key={msg.id}
                  className={`nex-ai-msg-row ${isUser ? 'nex-ai-msg-user' : 'nex-ai-msg-assistant'}`}
                >
                  <div className={`nex-ai-bubble ${isUser ? 'nex-ai-bubble-user' : 'nex-ai-bubble-ai'}`}>
                    <div className="nex-ai-bubble-text">{msg.content}</div>
                  </div>

                  {!isUser && Array.isArray(msg.products) && msg.products.length > 0 && (
                    <div className="nex-ai-cards-grid">
                      {msg.products.map((card) => (
                        <div key={`${msg.id}-adm-prod-${card.id}`} className="nex-ai-product-card">
                          <div className="nex-ai-product-img-btn">
                            <img
                              src={resolveProductImage(card.imagePath)}
                              alt={card.productName}
                              className="nex-ai-product-img"
                              onError={(e) => {
                                e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
                              }}
                            />
                          </div>
                          <div className="nex-ai-product-info">
                            <div className="nex-ai-product-cat">{card.categoryName || 'Catalog'}</div>
                            <div className="nex-ai-product-name" style={{ cursor: 'default' }}>
                              {card.productName}
                            </div>
                            <div className="nex-ai-product-meta">
                              <span className="nex-ai-product-price">
                                {formatPrice(Number(card.price) || 0)}
                              </span>
                              <span
                                className={`nex-ai-stock-tag ${
                                  Number(card.stockQuantity ?? 0) <= 5
                                    ? 'nex-ai-stock-out'
                                    : 'nex-ai-stock-in'
                                }`}
                              >
                                Stock: {card.stockQuantity}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="nex-ai-msg-row nex-ai-msg-assistant">
                <div className="nex-ai-bubble nex-ai-bubble-ai nex-ai-typing-bubble">
                  <div className="nex-ai-typing-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="ms-2 small">Analyzing store data...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="nex-ai-error-banner" role="alert">
                <BsExclamationTriangle size={15} className="flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      {suggestedPrompts.length > 0 && !sending && (
        <div className="nex-ai-suggestions">
          {suggestedPrompts.slice(0, 4).map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="nex-ai-chip"
              onClick={() => submitPrompt(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <form className="nex-ai-input-bar" onSubmit={handleFormSubmit}>
        <textarea
          rows={1}
          className="nex-ai-textarea"
          placeholder="Ask about low-stock items, top selling products, or revenue..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={2000}
          disabled={sending}
        />
        <button
          type="button"
          className="nex-ai-send-btn"
          onClick={() => submitPrompt(input)}
          disabled={sending || !input.trim()}
          aria-label="Send admin query"
        >
          <BsSendFill size={14} />
        </button>
      </form>
    </div>
  );
}
