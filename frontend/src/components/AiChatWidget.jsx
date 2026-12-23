import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BsChatDotsFill,
  BsStars,
  BsX,
  BsSendFill,
  BsBagPlus,
  BsCheck2,
  BsTrash,
  BsArrowsAngleExpand,
  BsArrowsAngleContract,
  BsExclamationTriangle,
  BsShieldCheck,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/storeData';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';
import {
  sendCustomerMessage,
  getCustomerHistory,
  clearCustomerHistory,
  getStoredSessionKey,
  setStoredSessionKey,
} from '../services/agentService';
import './AiChatWidget.css';

const DEFAULT_SUGGESTIONS = [
  'Show me in-stock products under ₹5,000',
  'What categories are available?',
  'Recommend trending products',
  'Show my shopping bag',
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

export default function AiChatWidget() {
  const navigate = useNavigate();
  const {
    user,
    products: catalogProducts,
    addToCart,
    refreshCart,
    openQuickView,
    addToast,
  } = useStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [sessionKey, setSessionKey] = useState(() => getStoredSessionKey('CUSTOMER'));
  const [messages, setMessages] = useState([]);
  const [suggestedPrompts, setSuggestedPrompts] = useState(DEFAULT_SUGGESTIONS);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [addedProductId, setAddedProductId] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const loadedUserRef = useRef(undefined);

  useEffect(() => {
    if (!isOpen) return;
    const currentEmail = user?.email || '';
    const timer = setTimeout(() => inputRef.current?.focus(), 120);

    if (loadedUserRef.current === currentEmail) {
      return () => clearTimeout(timer);
    }

    let active = true;
    getCustomerHistory()
      .then((data) => {
        if (!active) return;
        loadedUserRef.current = currentEmail;
        if (data?.sessionKey) {
          setSessionKey(data.sessionKey);
        }
        if (Array.isArray(data?.history)) {
          setMessages(
            data.history.map((m, idx) => ({
              id: m.id || `hist-${idx}`,
              role: m.role || 'ASSISTANT',
              content: m.content || '',
              products: Array.isArray(m.products) ? m.products : [],
            }))
          );
        }
        if (Array.isArray(data?.suggestedPrompts) && data.suggestedPrompts.length > 0) {
          setSuggestedPrompts(data.suggestedPrompts);
        }
        setPendingConfirmation(data?.pendingConfirmation || null);
      })
      .catch(() => {
        if (active) {
          loadedUserRef.current = currentEmail;
        }
      })
      .finally(() => {
        if (active) {
          setLoadingHistory(false);
        }
      });

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, user?.email]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, pendingConfirmation, isOpen]);

  const submitMessage = async (rawText, confirmationOptions = {}) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;

    if (text.length > 2000) {
      setErrorMsg('Please keep your message under 2000 characters.');
      return;
    }

    setErrorMsg('');
    setInput('');
    const optimisticId = `user-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: 'USER', content: text, products: [] },
    ]);
    setSending(true);

    try {
      const data = await sendCustomerMessage({
        message: text,
        sessionKey,
        confirmAction: confirmationOptions.confirmAction ?? null,
        confirmOrderId: confirmationOptions.confirmOrderId ?? null,
      });

      if (data?.sessionKey) {
        setSessionKey(data.sessionKey);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ASSISTANT',
          content: data?.reply || 'Done.',
          products: Array.isArray(data?.products) ? data.products : [],
        },
      ]);

      setPendingConfirmation(data?.pendingConfirmation || null);
      if (Array.isArray(data?.suggestedPrompts) && data.suggestedPrompts.length > 0) {
        setSuggestedPrompts(data.suggestedPrompts);
      }

      if (data?.cartUpdated) {
        await refreshCart();
        addToast('Shopping bag updated by NexCart AI.', 'success', 'Bag Synced');
      }
      if (data?.orderUpdated) {
        window.dispatchEvent(new CustomEvent('nexcart:orders-updated'));
        addToast('Your order status has been updated.', 'info', 'Order Update');
      }
    } catch (err) {
      const status = err?.response?.status;
      const serverMsg = err?.response?.data?.message || err?.response?.data?.error;

      if (status === 401) {
        setErrorMsg('Please sign in first to chat with order & cart tools.');
      } else if (status === 503) {
        setErrorMsg(
          serverMsg || 'AI Assistant is not configured yet (OPENAI_API_KEY missing on server).'
        );
      } else {
        setErrorMsg(serverMsg || 'Unable to reach NexCart AI right now. Please try again.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitMessage(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage(input);
    }
  };

  const handleClearChat = async () => {
    if (sending) return;
    setErrorMsg('');
    try {
      await clearCustomerHistory(sessionKey);
    } catch {
      setStoredSessionKey('', 'CUSTOMER');
    }
    setSessionKey('');
    setMessages([]);
    setPendingConfirmation(null);
  };

  const handleCardAddToCart = async (card) => {
    const matched = catalogProducts.find((p) => String(p.id) === String(card.id));
    const productPayload = matched || {
      id: card.id,
      name: card.productName,
      productName: card.productName,
      price: Number(card.price) || 0,
      originalPrice: Number(card.price) || 0,
      stock: Number(card.stockQuantity) || 0,
      stockQuantity: Number(card.stockQuantity) || 0,
      image: resolveProductImage(card.imagePath),
      imagePath: card.imagePath,
    };

    const ok = await addToCart(productPayload, 1, false);
    if (ok) {
      setAddedProductId(card.id);
      setTimeout(() => setAddedProductId(null), 1600);
    }
  };

  const handleCardInspect = (card) => {
    const matched = catalogProducts.find((p) => String(p.id) === String(card.id));
    if (matched) {
      openQuickView(matched);
    } else if (card?.id) {
      navigate(`/product/${card.id}`);
      setIsOpen(false);
    }
  };

  const handleConfirmOrderAction = (approve) => {
    if (!pendingConfirmation || sending) return;
    const text = approve
      ? `Yes, confirm cancelling Order #${pendingConfirmation.targetId}`
      : `No, keep Order #${pendingConfirmation.targetId}`;
    submitMessage(text, {
      confirmAction: approve,
      confirmOrderId: pendingConfirmation.targetId,
    });
  };

  return (
    <div className="nex-ai-root">
      {!isOpen && (
        <button
          type="button"
          className="nex-ai-fab"
          onClick={() => {
            setErrorMsg('');
            if (loadedUserRef.current !== (user?.email || '')) {
              setLoadingHistory(true);
            }
            setIsOpen(true);
          }}
          aria-label="Open NexCart AI Assistant"
        >
          <span className="nex-ai-fab-icon">
            <BsStars size={18} />
          </span>
          <span className="nex-ai-fab-label">NexCart AI</span>
        </button>
      )}

      {isOpen && (
        <div
          className={`nex-ai-window ${isExpanded ? 'nex-ai-window-expanded' : ''}`}
          role="dialog"
          aria-label="NexCart AI Shopping Assistant"
        >
          {/* Header */}
          <div className="nex-ai-header">
            <div className="nex-ai-header-left">
              <div className="nex-ai-avatar-badge">
                <BsChatDotsFill size={16} />
              </div>
              <div>
                <div className="nex-ai-title">NexCart AI Assistant</div>
                <div className="nex-ai-subtitle">
                  <span className="nex-ai-online-dot" />
                  Live catalog, bag &amp; order help
                </div>
              </div>
            </div>

            <div className="nex-ai-header-actions">
              <button
                type="button"
                className="nex-ai-icon-btn"
                onClick={handleClearChat}
                title="New Conversation"
                aria-label="Clear chat history"
              >
                <BsTrash size={14} />
              </button>
              <button
                type="button"
                className="nex-ai-icon-btn d-none d-md-inline-flex"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Compact view' : 'Expand view'}
                aria-label={isExpanded ? 'Compact view' : 'Expand view'}
              >
                {isExpanded ? <BsArrowsAngleContract size={14} /> : <BsArrowsAngleExpand size={14} />}
              </button>
              <button
                type="button"
                className="nex-ai-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Close"
                aria-label="Close NexCart AI"
              >
                <BsX size={20} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="nex-ai-body">
            {loadingHistory && messages.length === 0 ? (
              <div className="nex-ai-empty-state">
                <div className="nex-ai-typing-dots mb-2">
                  <span />
                  <span />
                  <span />
                </div>
                <p className="mb-0 small">Loading your conversation...</p>
              </div>
            ) : (
              <>
                {messages.length === 0 && (
                  <div className="nex-ai-welcome-card">
                    <div className="nex-ai-welcome-badge">
                      <BsStars size={14} className="me-1" /> Smart Shopping Concierge
                    </div>
                    <h6>Namaste{user?.name ? `, ${user.name}` : ''}! How can I help you today?</h6>
                    <p className="mb-2">
                      Ask me to search products, check stock, compare items, manage your shopping bag,
                      or track orders using real NexCart data.
                    </p>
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
                          {msg.products.map((card) => {
                            const outOfStock = Number(card.stockQuantity ?? 0) <= 0;
                            const isJustAdded = String(addedProductId) === String(card.id);
                            return (
                              <div key={`${msg.id}-prod-${card.id}`} className="nex-ai-product-card">
                                <button
                                  type="button"
                                  className="nex-ai-product-img-btn"
                                  onClick={() => handleCardInspect(card)}
                                  title="View product details"
                                >
                                  <img
                                    src={resolveProductImage(card.imagePath)}
                                    alt={card.productName}
                                    className="nex-ai-product-img"
                                    onError={(e) => {
                                      e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
                                    }}
                                  />
                                </button>
                                <div className="nex-ai-product-info">
                                  <div className="nex-ai-product-cat">{card.categoryName || 'NexCart'}</div>
                                  <button
                                    type="button"
                                    className="nex-ai-product-name"
                                    onClick={() => handleCardInspect(card)}
                                  >
                                    {card.productName}
                                  </button>
                                  <div className="nex-ai-product-meta">
                                    <span className="nex-ai-product-price">
                                      {formatPrice(Number(card.price) || 0)}
                                    </span>
                                    <span
                                      className={`nex-ai-stock-tag ${
                                        outOfStock ? 'nex-ai-stock-out' : 'nex-ai-stock-in'
                                      }`}
                                    >
                                      {outOfStock ? 'Out of stock' : `${card.stockQuantity} left`}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    className={`nex-ai-add-btn ${isJustAdded ? 'added' : ''}`}
                                    disabled={outOfStock}
                                    onClick={() => handleCardAddToCart(card)}
                                  >
                                    {isJustAdded ? (
                                      <>
                                        <BsCheck2 size={14} /> Added
                                      </>
                                    ) : (
                                      <>
                                        <BsBagPlus size={13} /> {outOfStock ? 'Sold Out' : 'Add to Bag'}
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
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
                      <span className="ms-2 small">Thinking...</span>
                    </div>
                  </div>
                )}

                {pendingConfirmation && !sending && (
                  <div className="nex-ai-confirm-card">
                    <div className="nex-ai-confirm-title">
                      <BsShieldCheck size={16} /> {pendingConfirmation.title || 'Action Confirmation'}
                    </div>
                    <p className="nex-ai-confirm-msg">{pendingConfirmation.message}</p>
                    <div className="nex-ai-confirm-actions">
                      <button
                        type="button"
                        className="nex-ai-confirm-yes"
                        onClick={() => handleConfirmOrderAction(true)}
                      >
                        Yes, Confirm Cancel
                      </button>
                      <button
                        type="button"
                        className="nex-ai-confirm-no"
                        onClick={() => handleConfirmOrderAction(false)}
                      >
                        Keep Order
                      </button>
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

          {/* Suggested Prompts */}
          {suggestedPrompts.length > 0 && !sending && (
            <div className="nex-ai-suggestions">
              {suggestedPrompts.slice(0, 4).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="nex-ai-chip"
                  onClick={() => submitMessage(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form className="nex-ai-input-bar" onSubmit={handleFormSubmit}>
            <textarea
              ref={inputRef}
              rows={1}
              className="nex-ai-textarea"
              placeholder="Ask about products, prices, bag, or orders..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={2000}
              disabled={sending}
            />
            <button
              type="button"
              className="nex-ai-send-btn"
              onClick={() => submitMessage(input)}
              disabled={sending || !input.trim()}
              aria-label="Send message"
            >
              <BsSendFill size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
