import { Search, Upload, LogIn, User, LogOut } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Link, useNavigate } from 'react-router-dom'

export const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleSearch = (e) => {
    e.preventDefault();
    const query = new FormData(e.target).get('search');
    if (query) {
      navigate(`/?search=${encodeURIComponent(query)}`);
    } else {
      navigate(`/`);
    }
  }

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 glass border-b border-white/5">
      <Link to="/" className="flex items-center gap-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">
          P
        </div>
        <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent hidden sm:block">
          PhotoMarket
        </span>
      </Link>

      <form className="flex-1 max-w-md px-4 mx-4 hidden md:block" onSubmit={handleSearch}>
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-400 transition-colors" />
          <input 
            type="text" 
            name="search"
            placeholder="Search stunning photos..."
            className="w-full bg-slate-900/50 border border-white/10 rounded-full py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder:text-slate-500 text-white"
          />
        </div>
      </form>

      <div className="flex items-center gap-4">
        {isAuthenticated ? (
          <>
            <Link to="/upload" className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-full transition-all text-sm font-medium shadow-lg shadow-blue-600/20 active:scale-95">
              <Upload className="w-4 h-4" />
              <span>Upload</span>
            </Link>
            <div className="flex items-center gap-2 group cursor-pointer relative">
              <div className="w-10 h-10 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center hover:bg-slate-700 transition-colors">
                <User className="w-5 h-5 text-slate-300" />
              </div>
              <button 
                onClick={logout}
                className="absolute top-12 right-0 bg-slate-900 border border-white/10 py-2 px-4 rounded-xl text-red-400 flex items-center gap-2 hover:bg-white/5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          </>
        ) : (
          <Link to="/login" className="flex items-center gap-2 px-4 py-2 hover:bg-white/5 rounded-full transition-all text-sm font-medium border border-white/10">
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </Link>
        )}
      </div>
    </nav>
  )
}
