import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, ShieldCheck, ShoppingCart, Loader2, Clock, CheckCircle } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApi } from '@/hooks/use-api'
import { useAuth } from '@/hooks/use-auth'

export const MediaDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const api = useApi()
  const { isAuthenticated, user } = useAuth()
  
  const [media, setMedia] = useState(null)
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState(false)
  
  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const res = await api.get(`/media/${id}`)
        setMedia(res.data)
      } catch (err) {
        console.error('Fetch media error:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchDetail()
  }, [api, id])

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
      </div>
    )
  }

  if (!media) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <h2 className="text-2xl font-bold text-white">Media Not Found</h2>
        <button onClick={() => navigate(-1)} className="text-blue-400 hover:text-blue-300">Go Back</button>
      </div>
    )
  }

  // Calculate permissions
  const isOwner = user && media.userId === user.id
  const isPurchased = media.isPurchased
  const canAccessOriginal = isOwner || isPurchased || media.is_public

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    setBuying(true)
    try {
      // Mock payment via backend route
      const res = await api.post('/payment/init', { mediaId: media.id })
      window.location.href = res.data.checkoutUrl || '/' // Redirect to stripe or mock
    } catch (err) {
      console.error(err)
    } finally {
      setBuying(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8 pb-32">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors w-fit px-4 py-2 hover:bg-white/5 rounded-full"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="font-bold">Back to Gallery</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Main Media Core */}
        <div className="lg:col-span-2 space-y-6">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`relative rounded-3xl overflow-hidden glass border-white/10 ${!canAccessOriginal ? 'bg-slate-900 border-dashed border-2' : ''}`}
          >
            <img 
              src={media.url || '/demo.png'} 
              alt={media.title}
              className={`w-full max-h-[70vh] object-contain transition-all duration-700 ${!canAccessOriginal ? 'blur-md grayscale scale-110 opacity-70' : ''}`}
              onContextMenu={(e) => !canAccessOriginal && e.preventDefault()}
            />
            
            {/* Watermark Overlay */}
            {!canAccessOriginal && (
              <div className="absolute inset-0 flex flex-col items-center justify-center select-none pointer-events-none">
                <div className="rotate-[-25deg] border-4 border-white/80 p-8">
                  <span className="text-5xl md:text-7xl font-black tracking-widest text-white/80 uppercase">
                    Premium
                  </span>
                </div>
                <div className="mt-8 bg-black/60 px-6 py-3 rounded-full backdrop-blur-md opacity-90">
                  <span className="text-white font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4 text-yellow-400" /> Protective Watermark Active
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Info Sidebar */}
        <div className="space-y-8">
          <div className="glass p-8 rounded-3xl border-white/10 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-10">
              <ShieldCheck className="w-32 h-32 text-blue-500" />
            </div>

            <div>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">{media.title}</h1>
              <p className="text-slate-400 font-medium mt-2 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Uploaded {new Date(media.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="py-6 border-y border-white/10 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">License Type</span>
                <span className="text-white font-bold px-3 py-1 bg-white/10 rounded-full text-sm">
                  {media.is_public ? 'Public Domain' : 'Standard Commercial'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">Resolution</span>
                <span className="text-white font-bold">4K Ultra HD</span>
              </div>
              {!media.is_public && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">Original Price</span>
                  <span className="text-3xl font-black text-green-400">${(media.price / 100).toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            {canAccessOriginal ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 text-green-400 font-bold bg-green-500/10 p-4 rounded-2xl border border-green-500/20">
                  <CheckCircle className="w-5 h-5" />
                  {isOwner ? 'You own this item' : (media.is_public ? 'Publicly Available' : 'Purchased successfully')}
                </div>
                <a 
                  href={media.url || '/demo.png'}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-500/30"
                >
                  <Download className="w-5 h-5" /> Download Maximum Quality
                </a>
              </div>
            ) : (
              <button 
                onClick={handlePurchase}
                disabled={buying}
                className="w-full py-5 bg-gradient-to-r from-green-500 to-emerald-400 hover:from-green-400 hover:to-emerald-300 text-neutral-950 rounded-2xl font-black text-lg transition-all shadow-xl shadow-green-500/30 active:scale-95 flex items-center justify-center gap-3 disabled:opacity-70 disabled:pointer-events-none"
              >
                {buying ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                  <>
                    <ShoppingCart className="w-6 h-6" /> Purhcase License
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const Lock = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
)
