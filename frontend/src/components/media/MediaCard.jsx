import { motion } from 'framer-motion'
import { Eye, ShoppingCart, CheckCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export const MediaCard = ({ media }) => {
  const navigate = useNavigate()

  // Logic from requirements:
  // If not owned/purchased/public => show url_watermark (which we pass to img src)
  // For demo, we use media.url
  const isPurchased = media.isPurchased || false
  const isOwner = media.isOwner || false
  const canAccessOriginal = isPurchased || isOwner || media.is_public

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      onClick={() => navigate(`/media/${media.id}`)}
      className="group relative glass-card rounded-2xl overflow-hidden cursor-pointer"
    >
      <div className="relative aspect-[3/4] sm:aspect-square overflow-hidden bg-slate-900">
        <img 
          src={media.url || '/demo.png'} 
          alt={media.title}
          className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 ${!canAccessOriginal ? 'blur-sm grayscale' : ''}`}
        />
        
        {/* Watermark Overlay for non-purchased */}
        {!canAccessOriginal && (
          <div className="absolute inset-0 flex items-center justify-center opacity-40 select-none pointer-events-none rotate-[-30deg]">
            <span className="text-2xl font-bold tracking-widest text-white border-2 border-white px-4 py-2 uppercase">
              Photo Market
            </span>
          </div>
        )}

        {/* Action Overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-white font-bold truncate">{media.title}</span>
              <span className="text-slate-300 text-xs">${(media.price / 100).toFixed(2)}</span>
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={(e) => { e.stopPropagation(); navigate(`/media/${media.id}`) }}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-all backdrop-blur-sm"
              >
                <Eye className="w-4 h-4 text-white" />
              </button>
              {canAccessOriginal ? (
                <div className="p-2 bg-green-500 rounded-full cursor-help" title="Already Purchased/Owned">
                  <CheckCircle className="w-4 h-4 text-white" />
                </div>
              ) : (
                <button 
                  onClick={(e) => { e.stopPropagation(); navigate(`/media/${media.id}`) }}
                  className="p-2 bg-blue-600 hover:bg-blue-500 rounded-full transition-all"
                  title="Purchase"
                >
                  <ShoppingCart className="w-4 h-4 text-white" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
