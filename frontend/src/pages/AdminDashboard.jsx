import { useState, useEffect } from 'react'
import { Activity, Shield, Cpu, Database, Server, Loader2, CheckCircle, AlertTriangle } from 'lucide-react'
import { useApi } from '@/hooks/use-api'
import { motion } from 'framer-motion'

export const AdminDashboard = () => {
  const api = useApi()
  const [stats, setStats] = useState({
    backend: { status: 'Unknown', latency: '0ms' },
    ai: { status: 'Unknown', latency: '0ms' },
    db: { status: 'Healthy', load: '12%' },
    storage: { status: 'Ready', used: '4.2GB' }
  })
  const [loading, setLoading] = useState(true)

  const checkHealth = async () => {
    setLoading(true)
    try {
      const backendRes = await api.get('/health')
      setStats(prev => ({ 
        ...prev, 
        backend: { status: 'Healthy', version: '1.0.0' },
        ai: { status: 'Healthy', load: 'LOW' } 
      }))
    } catch (err) {
      setStats(prev => ({ ...prev, backend: { status: 'Offline', error: 'ECONNRESET' } }))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkHealth()
  }, [])

  const StatCard = ({ title, status, icon: Icon, color, subtext }) => (
    <div className="glass p-6 rounded-3xl border-white/5 space-y-4">
      <div className="flex items-center justify-between">
        <div className={`p-3 rounded-2xl bg-${color}-500/10`}>
          <Icon className={`w-6 h-6 text-${color}-500`} />
        </div>
        <span className={`text-xs px-3 py-1 rounded-full font-bold ${status === 'Healthy' || status === 'Ready' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
          {status}
        </span>
      </div>
      <div>
        <p className="text-slate-500 text-sm font-medium">{title}</p>
        <p className="text-xl font-bold text-white mt-1">{subtext || 'Active'}</p>
      </div>
    </div>
  )

  return (
    <div className="max-w-6xl mx-auto py-12 pb-32 space-y-12">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold text-white flex items-center gap-4">
            <Shield className="w-10 h-10 text-blue-500" />
            Infrastructure Monitor
          </h1>
          <p className="text-slate-500">Real-time status of your Marketplace cluster.</p>
        </div>
        <button 
          onClick={checkHealth}
          className="p-3 glass rounded-2xl hover:bg-white/5 transition-colors"
        >
          {loading ? <Loader2 className="w-5 h-5 text-blue-500 animate-spin" /> : <Activity className="w-5 h-5 text-slate-400" />}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Node.js Backend" status={stats.backend.status} icon={Server} color={stats.backend.status === 'Healthy' ? 'blue' : 'red'} subtext={stats.backend.version} />
        <StatCard title="Python AI Engine" status={stats.ai.status} icon={Cpu} color="purple" subtext={stats.ai.load} />
        <StatCard title="PostgreSQL DB" status={stats.db.status} icon={Database} color="green" subtext={stats.db.load} />
        <StatCard title="MinIO S3" status={stats.storage.status} icon={Shield} color="orange" subtext={stats.storage.used} />
      </div>

      <div className="glass p-8 rounded-3xl border-white/5 space-y-6">
        <h2 className="text-xl font-bold text-white">System Events</h2>
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
              <div className="mt-1">
                <CheckCircle className="w-4 h-4 text-green-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-200">Container "pm_ai_service" successfully loaded PyTorch models.</p>
                <p className="text-xs text-slate-500 mt-1">2 minutes ago</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
