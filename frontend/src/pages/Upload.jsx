import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload as UploadIcon, X, FileImage, CheckCircle, Loader2 } from 'lucide-react'
import { useApi } from '@/hooks/use-api'
import { useSocket } from '@/hooks/use-socket'
import { motion, AnimatePresence } from 'framer-motion'

export const Upload = () => {
  const api = useApi()
  const { subscribe } = useSocket()
  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [results, setResults] = useState([])

  // Listen for AI completion events
  useState(() => {
    const unsub = subscribe('ai_processing_complete', (data) => {
      setResults(prev => prev.map(item => 
        item.mediaId === data.mediaId 
          ? { ...item, status: 'Completed', category: data.category } 
          : item
      ))
    })
    return unsub
  })

  const onDrop = useCallback(acceptedFiles => {
    setFiles(prev => [...prev, ...acceptedFiles.map(file => Object.assign(file, {
      preview: URL.createObjectURL(file),
      status: 'Ready',
      progress: 0
    }))])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: { 'image/*': [] }
  })

  const removeFile = (name) => {
    setFiles(prev => prev.filter(f => f.name !== name))
  }

  const handleUpload = async () => {
    setUploading(true)
    
    for (const file of files) {
      if (file.status === 'Completed') continue
      
      const formData = new FormData()
      formData.append('file', file)
      formData.append('title', file.name.split('.')[0])
      formData.append('price', '1500') // Default price for demo
      formData.append('is_public', 'true')

      try {
        setFiles(prev => prev.map(f => f.name === file.name ? { ...f, status: 'Uploading' } : f))
        
        const res = await api.post('/media', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })

        setResults(prev => [...prev, { mediaId: res.data.id, name: file.name, status: 'Processing AI...' }])
        setFiles(prev => prev.map(f => f.name === file.name ? { ...f, status: 'Processing AI' } : f))
      } catch (err) {
        setFiles(prev => prev.map(f => f.name === file.name ? { ...f, status: 'Error' } : f))
      }
    }
    
    setUploading(false)
  }

  return (
    <div className="max-w-4xl mx-auto py-12 space-y-12 pb-32">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-white">Upload Your Media</h1>
        <p className="text-slate-400">Share your stunning photos with the world and earn.</p>
      </div>

      <div 
        {...getRootProps()} 
        className={`glass rounded-3xl p-12 border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center gap-6 ${isDragActive ? 'border-blue-500 bg-blue-500/5' : 'border-white/10 hover:border-white/20'}`}
      >
        <input {...getInputProps()} />
        <div className="w-20 h-20 rounded-full bg-slate-900 flex items-center justify-center border border-white/5">
          <UploadIcon className={`w-10 h-10 ${isDragActive ? 'text-blue-500 animate-bounce' : 'text-slate-500'}`} />
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-white">Drag & drop files here</p>
          <p className="text-slate-500">or click to browse from your computer</p>
        </div>
      </div>

      {/* File List */}
      <div className="grid grid-cols-1 gap-4">
        <AnimatePresence>
          {files.map((file) => (
            <motion.div 
              key={file.name}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="glass p-4 rounded-2xl flex items-center justify-between border-white/5"
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/10">
                  <img src={file.preview} className="w-full h-full object-cover" alt="preview" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white max-w-[200px] truncate">{file.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    {file.status === 'Uploading' && <Loader2 className="w-3 h-3 text-blue-500 animate-spin" />}
                    <span className={`text-xs ${file.status === 'Error' ? 'text-red-400' : 'text-slate-500'}`}>
                      {file.status}
                    </span>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => removeFile(file.name)}
                className="p-2 hover:bg-white/10 rounded-full transition-colors text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {files.length > 0 && (
        <div className="flex justify-center pt-8">
          <button 
            disabled={uploading}
            onClick={handleUpload}
            className="px-12 py-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-full font-bold transition-all shadow-xl shadow-blue-600/30 active:scale-95"
          >
            {uploading ? 'Uploading...' : `Upload ${files.length} Files`}
          </button>
        </div>
      )}

      {/* AI Results */}
      {results.length > 0 && (
        <div className="space-y-6 pt-12 border-t border-white/5">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-500" />
            AI Processing Status
          </h2>
          <div className="space-y-3">
            {results.map(res => (
              <div key={res.mediaId} className="p-4 glass rounded-2xl flex justify-between items-center border-l-4 border-l-blue-500">
                <span className="text-sm font-medium text-slate-300">{res.name}</span>
                <span className="text-xs px-3 py-1 bg-white/5 rounded-full text-blue-400 font-bold border border-white/10">
                  {res.status} {res.category ? `(${res.category})` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
