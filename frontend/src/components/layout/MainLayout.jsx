import { Navbar } from './Navbar'
import { ChatWidget } from '../ai/ChatWidget'
import { Outlet } from 'react-router-dom'

export const MainLayout = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <Outlet />
      </main>
      <footer className="py-12 border-t border-white/5 bg-slate-950/50">
        <div className="max-w-7xl mx-auto px-6 text-center space-y-4">
          <div className="text-xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            PhotoMarket
          </div>
          <p className="text-sm text-slate-500">
            © 2026 Photo Marketplace. Powered by AI and High-Speed Backend.
          </p>
        </div>
      </footer>
      <ChatWidget />
    </div>
  )
}
