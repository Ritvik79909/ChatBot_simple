import { useState, useRef, useEffect } from 'react'
import './App.css'

function App() {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [copiedMessageId, setCopiedMessageId] = useState(null)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Copy to clipboard function
  const copyToClipboard = async (text, messageId) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMessageId(messageId)
      setTimeout(() => setCopiedMessageId(null), 2000) // Reset after 2 seconds
    } catch (err) {
      console.error('Failed to copy text: ', err)
    }
  }

  // Rate message functions
  const rateMessage = (messageId, rating) => {
    setMessages(prev =>
      prev.map(msg =>
        msg.id === messageId
          ? { ...msg, rating: msg.rating === rating ? null : rating }
          : msg
      )
    )
  }

  // Share message function
  const shareMessage = (text) => {
    if (navigator.share) {
      navigator.share({
        title: 'AI Assistant Response',
        text: text,
      })
    } else {
      // Fallback to copy to clipboard
      copyToClipboard(text)
    }
  }

  // Typewriter effect function
  const typeWriterEffect = (text, messageId, setMessages) => {
    let index = 0;
    const speed = 20;

    const typeChar = () => {
      // Use functional state update to ensure we always have the latest messages
      // and check if message still exists/needs update inside the interval if needed
      // But for simple recursive timeout pattern:
      if (index < text.length) {
        setMessages(prev =>
          prev.map(msg =>
            msg.id === messageId
              ? { ...msg, text: text.substring(0, index + 1) }
              : msg
          )
        );
        index++;
        setTimeout(typeChar, speed);
      }
    };

    typeChar();
  };

  const extractTextFromResponse = (responseData) => {
    try {
      const parsedData = typeof responseData === 'string'
        ? JSON.parse(responseData)
        : responseData;

      if (parsedData.candidates && parsedData.candidates[0] &&
        parsedData.candidates[0].content && parsedData.candidates[0].content.parts &&
        parsedData.candidates[0].content.parts[0]) {
        return parsedData.candidates[0].content.parts[0].text;
      }

      return responseData;
    } catch (error) {
      console.error('Error parsing response:', error);
      return 'Sorry, I could not process the response.';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!inputValue.trim() || isLoading) return

    const userMessage = {
      id: Date.now(),
      text: inputValue,
      sender: 'user',
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    const botMessageId = Date.now() + 1;
    const botMessage = {
      id: botMessageId,
      text: '',
      sender: 'bot',
      timestamp: new Date(),
      isTyping: true,
      rating: null
    }

    setMessages(prev => [...prev, botMessage])

    try {
      const response = await fetch('http://localhost:8080/api/qna/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: inputValue }),
      })

      if (response.ok) {
        const botResponse = await response.text()
        const extractedText = extractTextFromResponse(botResponse)

        setMessages(prev =>
          prev.map(msg =>
            msg.id === botMessageId
              ? { ...msg, isTyping: false }
              : msg
          )
        );

        typeWriterEffect(extractedText, botMessageId, setMessages)
      } else {
        throw new Error('Failed to get response')
      }
    } catch {
      const errorText = 'Sorry, I encountered an error. Please try again.'
      setMessages(prev =>
        prev.map(msg =>
          msg.id === botMessageId
            ? { ...msg, text: errorText, isTyping: false }
            : msg
        )
      );
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleInputChange = (e) => {
    setInputValue(e.target.value)
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px'
    }
  }

  const clearChat = () => {
    setMessages([])
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <h1 className="title">AI Assistant</h1>
          <button className="clear-btn" onClick={clearChat}>
            Clear Chat
          </button>
        </div>
      </header>

      <main className="main">
        <div className="chat-container">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-content">
                <h2>Welcome to AI Assistant</h2>
                <p>How can I help you today?</p>
                <div className="suggestion-cards">
                  <div className="suggestion-card" onClick={() => setInputValue("What is artificial intelligence?")}>
                    <span>What is artificial intelligence?</span>
                  </div>
                  <div className="suggestion-card" onClick={() => setInputValue("Explain machine learning")}>
                    <span>Explain machine learning</span>
                  </div>
                  <div className="suggestion-card" onClick={() => setInputValue("How does deep learning work?")}>
                    <span>How does deep learning work?</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {messages.map((message) => (
                <div key={message.id} className={`message ${message.sender}`}>
                  <div className="message-avatar">
                    {message.sender === 'user' ? '👤' : '🤖'}
                  </div>
                  <div className="message-wrapper">
                    <div className="message-content">
                      <div className="message-text">
                        {message.text}
                        {message.isTyping && (
                          <span className="cursor">|</span>
                        )}
                      </div>
                      <div className="message-time">
                        {message.timestamp.toLocaleTimeString()}
                      </div>
                    </div>

                    {/* Action buttons for bot messages */}
                    {message.sender === 'bot' && message.text && !message.isTyping && (
                      <div className="message-actions">
                        <button
                          className={`action-btn copy-btn ${copiedMessageId === message.id ? 'copied' : ''}`}
                          onClick={() => copyToClipboard(message.text, message.id)}
                          title={copiedMessageId === message.id ? 'Copied!' : 'Copy'}
                        >
                          {copiedMessageId === message.id ? (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                              <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" strokeWidth="2" />
                              <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" strokeWidth="2" />
                            </svg>
                          )}
                        </button>

                        <button
                          className={`action-btn like-btn ${message.rating === 'like' ? 'active' : ''}`}
                          onClick={() => rateMessage(message.id, 'like')}
                          title="Good response"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <path d="M7 10v12l4 1 6-1 1-12-1-1h-9z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M7 10L12 3H9v4L7 10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        <button
                          className={`action-btn dislike-btn ${message.rating === 'dislike' ? 'active' : ''}`}
                          onClick={() => rateMessage(message.id, 'dislike')}
                          title="Bad response"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <path d="M17 14V2l-4-1-6 1-1 12 1 1h9z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M17 14l-5 7h3v-4l2-3z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        <button
                          className="action-btn share-btn"
                          onClick={() => shareMessage(message.text)}
                          title="Share"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <circle cx="18" cy="5" r="3" stroke="currentColor" strokeWidth="2" />
                            <circle cx="6" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                            <circle cx="18" cy="19" r="3" stroke="currentColor" strokeWidth="2" />
                            <path d="M8.59 13.51l6.83 3.98" stroke="currentColor" strokeWidth="2" />
                            <path d="M15.41 6.51l-6.82 3.98" stroke="currentColor" strokeWidth="2" />
                          </svg>
                        </button>

                        <button
                          className="action-btn more-btn"
                          title="More options"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <circle cx="12" cy="12" r="1" stroke="currentColor" strokeWidth="2" />
                            <circle cx="12" cy="5" r="1" stroke="currentColor" strokeWidth="2" />
                            <circle cx="12" cy="19" r="1" stroke="currentColor" strokeWidth="2" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && messages[messages.length - 1]?.sender !== 'bot' && (
                <div className="message bot">
                  <div className="message-avatar">🤖</div>
                  <div className="message-content">
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        <form className="input-form" onSubmit={handleSubmit}>
          <div className="input-container">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Type your message here..."
              className="message-input"
              rows="1"
              disabled={isLoading}
            />
            <button
              type="submit"
              className={`send-button ${inputValue.trim() && !isLoading ? 'active' : ''}`}
              disabled={!inputValue.trim() || isLoading}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M.5 1.163A1 1 0 0 1 1.97.28l12.868 6.837a1 1 0 0 1 0 1.766L1.969 15.72A1 1 0 0 1 .5 14.836V10.33a1 1 0 0 1 .816-.983L8.5 8 1.316 6.653A1 1 0 0 1 .5 5.67V1.163Z" fill="currentColor" />
              </svg>
            </button>
          </div>
        </form>
      </footer>
    </div>
  )
}

export default App

