import { useState, useEffect, useCallback } from 'react'
import { MediaCard } from '@/components/media/MediaCard'
import { useApi } from '@/hooks/use-api'
import { Loader2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

export const Home = () => {
  const api = useApi()
  const [searchParams] = useSearchParams()
  const searchQuery = searchParams.get('search') || ''

  const [media, setMedia] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  const fetchMedia = useCallback(async (reset = false) => {
    try {
      setLoading(true)
      const currentPage = reset ? 1 : page
      const res = await api.get(`/media?page=${currentPage}&limit=12${searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ''}`)
      const newMedia = res.data || []
      
      setMedia(prev => reset ? newMedia : [...prev, ...newMedia])
      setHasMore(newMedia.length === 12)
      if (reset) setPage(1)
    } catch (err) {
      console.error('Failed to fetch media:', err)
      if (reset) setMedia([])
    } finally {
      setLoading(false)
    }
  }, [api, page, searchQuery])

  // Trigger re-fetch when search query changes
  useEffect(() => {
    fetchMedia(true)
  }, [searchQuery])

  // Pagination fetch
  useEffect(() => {
    if (page > 1) {
      fetchMedia(false)
    }
  }, [page])

  // Mock data if API is not yet ready/connected
  const mockMedia = [
    { id: 1, title: 'Mountain Sunset', url: '/demo.png', price: 1500, is_public: false },
    { id: 2, title: 'Alpine Lake', url: '/demo.png', price: 2500, is_public: true },
    { id: 3, title: 'Golden Hour Peak', url: '/demo.png', price: 1200, is_public: false },
    { id: 4, title: 'Misty Valley', url: '/demo.png', price: 1800, is_public: true },
    { id: 5, title: 'Forest Trail', url: '/demo.png', price: 900, is_public: false },
    { id: 6, title: 'Ocean Breeze', url: '/demo.png', price: 2100, is_public: true },
  ]

  const displayMedia = media.length > 0 ? media : mockMedia

  return (
    <div className="space-y-12 pb-24">
      {/* Hero Section */}
      <section className="text-center space-y-6 pt-12 pb-20 relative">
        <div className="absolute inset-0 bg-blue-500/10 blur-[120px] -z-10 rounded-full w-2/3 mx-auto h-full opacity-50" />
        <h1 className="text-5xl md:text-7xl font-black tracking-tight bg-gradient-to-br from-white to-white/40 bg-clip-text text-transparent">
          The Future of <br />
          <span className="text-blue-500">Photo Marketplace</span>
        </h1>
        <p className="max-w-2xl mx-auto text-slate-400 text-lg md:text-xl font-medium">
          Buy and sell high-quality media with AI-powered tagging and instant previews.
        </p>
      </section>

      {/* Media Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 px-2">
        {displayMedia.map((item, idx) => (
          <MediaCard key={item.id + idx} media={item} />
        ))}
      </div>

      {loading && (
        <div className="flex justify-center py-10">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      )}

      {!loading && hasMore && (
        <div className="flex justify-center pt-8">
          <button 
            onClick={() => setPage(p => p + 1)}
            className="px-8 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-white font-bold transition-all hover:scale-105 active:scale-95"
          >
            Load More Assets
          </button>
        </div>
      )}
    </div>
  )
}
