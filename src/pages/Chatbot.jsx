import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Flag,
  AlertTriangle,
  IndianRupee,
  Lock,
  BarChart3,
  Send,
  Trash2,
  ArrowRight,
  Info,
} from 'lucide-react';
import { queryLocalAssistant } from '../services/chatbotService';
import { getChatHistory, saveChatHistory, clearChatHistory } from '../services/storageService';
import useViewport from '../hooks/useViewport';
import { PageHeader, StatusBadge } from '../components/ui';

const DEFAULT_WELCOME = [
  {
    sender: 'bot',
    text: "Welcome to ClearTrace's **Local Rule-Based Investigation Assistant**. I query the local synthetic dataset and browser investigation state directly — no external AI API or backend server is required.\n\nAsk me to show suspicious transactions, list critical anomalies, look up a customer by UPI ID, explain why a transaction (e.g. `TXN063`) was flagged, or check blocked cards and frozen accounts.",
  },
];

const QUICK_PROMPTS = [
  { label: 'Suspicious Transactions', query: 'Show suspicious transactions', icon: Flag },
  { label: 'Critical Anomalies', query: 'List critical anomalies', icon: AlertTriangle },
  { label: 'High-Value (> ₹50k)', query: 'Show high-value transactions', icon: IndianRupee },
  { label: 'Blocked & Frozen', query: 'Show blocked cards and frozen accounts', icon: Lock },
  { label: 'Dataset Overview', query: 'Show dataset overview', icon: BarChart3 },
];

export default function Chatbot() {
  const navigate = useNavigate();
  const { isMobile } = useViewport();
  const [messages, setMessages] = useState(() => {
    const saved = getChatHistory();
    return saved && saved.length > 0 ? saved : DEFAULT_WELCOME;
  });
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    saveChatHistory(messages);
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendQuery = async (overrideText) => {
    const text = (overrideText !== undefined ? overrideText : input).trim();
    if (!text || isTyping) return;

    setMessages((prev) => [...prev, { sender: 'user', text }]);
    if (overrideText === undefined) setInput('');
    setIsTyping(true);

    try {
      const response = await queryLocalAssistant(text);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: response.text,
          links: response.links || [],
        },
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: 'Unable to process query against the local dataset.' },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClear = () => {
    clearChatHistory();
    setMessages(DEFAULT_WELCOME);
  };

  const renderFormattedText = (text) => {
    return String(text || '')
      .split('\n')
      .map((line, idx) => {
        if (line.startsWith('## ')) {
          return (
            <h3
              key={idx}
              style={{
                fontSize: '15px',
                fontWeight: 700,
                color: 'var(--color-navy-primary)',
                marginTop: idx === 0 ? 0 : '10px',
                marginBottom: '6px',
              }}
            >
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h4
              key={idx}
              style={{
                fontSize: '13.5px',
                fontWeight: 600,
                color: 'var(--color-navy-secondary)',
                marginTop: '8px',
                marginBottom: '4px',
              }}
            >
              {line.slice(4)}
            </h4>
          );
        }
        if (!line.trim()) {
          return <div key={idx} style={{ height: '6px' }} />;
        }

        const isBullet = line.startsWith('- ');
        const content = isBullet ? line.slice(2) : line;
        const segments = content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);

        return (
          <div
            key={idx}
            style={{
              paddingLeft: isBullet ? '14px' : 0,
              marginBottom: '4px',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}
          >
            {isBullet && (
              <span style={{ marginRight: '6px', color: 'var(--color-navy-secondary)', fontWeight: 700 }}>
                •
              </span>
            )}
            {segments.map((seg, sIdx) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return (
                  <strong key={sIdx} style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              if (seg.startsWith('`') && seg.endsWith('`')) {
                return (
                  <code
                    key={sIdx}
                    className="ct-mono"
                    style={{
                      fontSize: '12px',
                      background: 'var(--color-bg-hover)',
                      color: 'var(--color-navy-primary)',
                      padding: '1px 5px',
                      borderRadius: '4px',
                      border: '1px solid var(--color-divider)',
                      wordBreak: 'break-all',
                    }}
                  >
                    {seg.slice(1, -1)}
                  </code>
                );
              }
              return <span key={sIdx}>{seg}</span>;
            })}
          </div>
        );
      });
  };

  // =========================================================================
  // MOBILE NATIVE CONVERSATION INTERFACE (< 768px)
  // =========================================================================
  if (isMobile) {
    return (
      <main className="ct-mobile-chat-shell">
        {/* Compact Conversation Header */}
        <div className="ct-mobile-chat-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-navy-primary)' }}>
                Investigation Assistant
              </h1>
              <StatusBadge variant="info">Local Rules</StatusBadge>
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
              Deterministic local dataset queries (no external AI)
            </div>
          </div>
          <button
            type="button"
            className="ct-btn ct-btn-secondary ct-btn-sm"
            onClick={handleClear}
            aria-label="Clear chat history"
            style={{ minHeight: '38px', flexShrink: 0 }}
          >
            <Trash2 size={14} /> Clear
          </button>
        </div>

        {/* Horizontally Scrollable Suggested Commands */}
        <div className="ct-mobile-chat-chips" aria-label="Suggested commands">
          {QUICK_PROMPTS.map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.label}
                type="button"
                className="ct-btn ct-btn-secondary ct-btn-sm"
                style={{ flexShrink: 0, minHeight: '36px' }}
                onClick={() => sendQuery(chip.query)}
              >
                <Icon size={13} style={{ color: 'var(--color-navy-secondary)' }} />
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Full-Width Message Stream */}
        <div className="ct-mobile-chat-stream">
          {messages.map((msg, index) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={index}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                  gap: '8px',
                }}
              >
                {!isUser && (
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      background: 'var(--color-navy-primary)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'var(--radius-md)',
                      flexShrink: 0,
                      marginTop: '2px',
                    }}
                    aria-hidden="true"
                  >
                    <ShieldCheck size={14} />
                  </div>
                )}

                <div
                  className="ct-mobile-chat-bubble"
                  style={{
                    background: isUser ? 'var(--color-navy-primary)' : 'var(--color-bg-card)',
                    color: isUser ? '#FFFFFF' : 'var(--color-text-primary)',
                    border: `1px solid ${isUser ? 'var(--color-navy-primary)' : 'var(--color-border)'}`,
                  }}
                >
                  {!isUser ? renderFormattedText(msg.text) : <div style={{ fontWeight: 500 }}>{msg.text}</div>}

                  {msg.links && msg.links.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        flexWrap: 'wrap',
                        marginTop: '10px',
                        paddingTop: '10px',
                        borderTop: '1px solid var(--color-divider)',
                      }}
                    >
                      {msg.links.map((lnk, lIdx) => (
                        <button
                          key={lIdx}
                          type="button"
                          className="ct-btn ct-btn-secondary ct-btn-sm"
                          style={{ minHeight: '36px' }}
                          onClick={() => navigate(lnk.to)}
                        >
                          {lnk.label} <ArrowRight size={12} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isTyping && (
            <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', marginLeft: '36px' }}>
              Querying local dataset...
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Sticky Message Composer */}
        <form
          className="ct-mobile-chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery();
          }}
        >
          <input
            type="text"
            className="ct-mobile-chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask e.g. 'Explain TXN063'..."
            aria-label="Investigation query"
            disabled={isTyping}
          />
          <button
            type="submit"
            className="ct-mobile-chat-send"
            disabled={isTyping || !input.trim()}
            aria-label="Send query"
          >
            <Send size={18} />
          </button>
        </form>
      </main>
    );
  }

  // =========================================================================
  // DESKTOP ANALYST WORKSPACE (Preserved)
  // =========================================================================
  return (
    <main
      className="ct-page-scroll"
      style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <div
        className="ct-page-container"
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        <PageHeader
          title="Investigation Assistant"
          subtitle="Query local synthetic transactions, customer risk profiles, anomalies, and browser investigation state"
          actions={
            <button type="button" className="ct-btn ct-btn-secondary" onClick={handleClear}>
              <Trash2 size={14} /> Clear Chat
            </button>
          }
        />

        {/* Explicit Local Rule-Based Disclosure */}
        <div className="ct-callout ct-callout-info" style={{ flexShrink: 0 }}>
          <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Local Rule-Based Assistant:</strong> Responses are computed deterministically from your local synthetic dataset and browser storage — this is <strong>not</strong> a live Generative AI service or external API.
          </div>
        </div>

        {/* Main Analyst Workspace Card */}
        <section
          className="ct-card"
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Suggested Investigation Commands */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 18px',
              background: 'var(--color-bg-header)',
              borderBottom: '1px solid var(--color-divider)',
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginRight: '4px' }}>
              Quick Queries:
            </span>
            {QUICK_PROMPTS.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  className="ct-btn ct-btn-secondary ct-btn-sm"
                  onClick={() => sendQuery(chip.query)}
                >
                  <Icon size={13} style={{ color: 'var(--color-navy-secondary)' }} />
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Conversation Stream */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              padding: '20px 24px',
              overflowY: 'auto',
              background: 'var(--color-bg-app)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {messages.map((msg, index) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={index}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: isUser ? 'flex-end' : 'flex-start',
                    gap: '10px',
                  }}
                >
                  {!isUser && (
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        background: 'var(--color-navy-primary)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 'var(--radius-md)',
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      <ShieldCheck size={16} />
                    </div>
                  )}

                  <div
                    style={{
                      maxWidth: '78%',
                      padding: '13px 16px',
                      fontSize: '13.5px',
                      lineHeight: 1.6,
                      background: isUser ? 'var(--color-bg-selected)' : 'var(--color-bg-card)',
                      color: isUser ? 'var(--color-navy-primary)' : 'var(--color-text-primary)',
                      border: `1px solid ${isUser ? 'var(--color-info-border)' : 'var(--color-border)'}`,
                      borderRadius: 'var(--radius-lg)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {!isUser ? renderFormattedText(msg.text) : <div style={{ fontWeight: 500 }}>{msg.text}</div>}

                    {msg.links && msg.links.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          flexWrap: 'wrap',
                          marginTop: '12px',
                          paddingTop: '10px',
                          borderTop: '1px solid var(--color-divider)',
                        }}
                      >
                        {msg.links.map((lnk, lIdx) => (
                          <button
                            key={lIdx}
                            type="button"
                            className="ct-btn ct-btn-secondary ct-btn-sm"
                            onClick={() => navigate(lnk.to)}
                          >
                            {lnk.label} <ArrowRight size={12} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        background: 'var(--color-navy-secondary)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '12px',
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      D
                    </div>
                  )}
                </div>
              );
            })}

            {isTyping && (
              <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', marginLeft: '42px' }}>
                Querying local dataset...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Area */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery();
            }}
            style={{
              padding: '14px 18px',
              background: 'var(--color-bg-card)',
              borderTop: '1px solid var(--color-divider)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexShrink: 0,
            }}
          >
            <input
              type="text"
              className="ct-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. 'Explain TXN063', 'Find rahul49@oksbi', 'List critical anomalies'..."
              aria-label="Investigation query"
              disabled={isTyping}
              style={{ flex: 1, height: '40px', fontSize: '13.5px' }}
            />
            <button
              type="submit"
              className="ct-btn ct-btn-primary"
              disabled={isTyping || !input.trim()}
              style={{ height: '40px', padding: '0 18px' }}
            >
              <Send size={15} /> Send
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
