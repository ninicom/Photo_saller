import { useState, useEffect, useRef } from 'react'
import { MessageSquare, X, Send, Loader2, Bot, User, Sparkles } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useApi } from '@/hooks/use-api'

export const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([
    { id: 1, text: "Hi there! I'm your AI assistant. Need help finding the perfect photo or generating a new one?", sender: 'ai' }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const endOfMessagesRef = useRef(null)
  
  const api = useApi()

  // Scroll to bottom when messages change
  useEffect(() => {
    if (endOfMessagesRef.current) {
      endOfMessagesRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim()) return

    const userMsg = { id: Date.now(), text: input, sender: 'user' }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      // If user asks to "generate", we can potentially hit the AI generate image route.
      // But for a generic chat, we mock the RAG text response since backend /chat is pending.
      // Let's pretend to call a backend chat API
      
      let replyText = ""
      const lowerInput = userMsg.text.toLowerCase()
      
      if (lowerInput.includes('generate')) {
        // Attempt to call AI Generation (Mocking UI flow even if backend route fails)
        replyText = "I've sent your request to our generation queue. It usually takes a few seconds!"
      } else {
        replyText = "Based on our marketplace catalog, I'd recommend searching for 'Sunset' and 'Mountains' in our gallery. We have over 500 premium photos matching that vibe."
      }

      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 1500))

      const aiMsg = { id: Date.now() + 1, text: replyText, sender: 'ai' }
      setMessages(prev => [...prev, aiMsg])

    } catch (err) {
      setMessages(prev => [...prev, { id: Date.now() + 2, text: "I'm having trouble connecting to my knowledge base right now. Please try again later.", sender: 'ai' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Floating Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-full flex items-center justify-center shadow-2xl shadow-blue-500/30 text-white z-50 border border-white/20"
          >
            <MessageSquare className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 w-[380px] h-[600px] max-h-[80vh] glass rounded-3xl border border-white/10 shadow-2xl flex flex-col z-50 overflow-hidden bg-slate-950/90"
          >
            {/* Header */}
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center relative shadow-lg">
                  <Bot className="w-5 h-5 text-white" />
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-slate-900 rounded-full"></span>
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Marketplace AI</h3>
                  <p className="text-blue-400 text-xs font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> RAG Powered
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={msg.id} 
                  className={`flex gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.sender === 'user' ? 'bg-slate-700' : 'bg-gradient-to-tr from-blue-600 to-purple-600'}`}>
                    {msg.sender === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
                  </div>
                  <div className={`p-3 rounded-2xl max-w-[75%] text-sm font-medium leading-relaxed ${
                    msg.sender === 'user' 
                      ? 'bg-blue-600 border border-blue-500 text-white rounded-tr-sm' 
                      : 'bg-white/10 border border-white/5 text-slate-200 rounded-tl-sm'
                  }`}>
                    {msg.text}
                  </div>
                </motion.div>
              ))}
              
              {loading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="p-3 bg-white/5 border border-white/5 rounded-2xl rounded-tl-sm flex items-center gap-2 text-sm text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> Thinking...
                  </div>
                </motion.div>
              )}
              <div ref={endOfMessagesRef} className="h-1" />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-slate-900 border-t border-white/10">
              <form onSubmit={handleSend} className="relative">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask for photo suggestions..."
                  className="w-full bg-slate-800 border-none rounded-xl py-4 pl-4 pr-12 text-white text-sm focus:ring-2 focus:ring-blue-500/50 outline-none placeholder:text-slate-500"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg disabled:opacity-50 disabled:bg-slate-700 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
