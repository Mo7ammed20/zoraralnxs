'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Megaphone, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, X, Loader2,
} from 'lucide-react'
import toast from 'react-hot-toast'

type AdPlacement = 'STEP_1' | 'STEP_2' | 'STEP_3' | 'GLOBAL'
type AdType = 'BANNER' | 'POPUP' | 'NATIVE' | 'INTERSTITIAL' | 'CUSTOM'

interface Ad {
  id: string
  name: string
  type: AdType
  placement: AdPlacement
  code: string
  isActive: boolean
  createdAt: string
}

const placementColors: Record<AdPlacement, string> = {
  STEP_1: 'text-blue-400 bg-blue-400/20',
  STEP_2: 'text-purple-400 bg-purple-400/20',
  STEP_3: 'text-green-400 bg-green-400/20',
  GLOBAL: 'text-yellow-400 bg-yellow-400/20',
}

const adTypes: AdType[] = ['BANNER', 'POPUP', 'NATIVE', 'INTERSTITIAL', 'CUSTOM']
const placements: AdPlacement[] = ['STEP_1', 'STEP_2', 'STEP_3', 'GLOBAL']

export default function AdminAdsPage() {
  const [ads, setAds] = useState<Ad[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingAd, setEditingAd] = useState<Ad | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', type: 'BANNER' as AdType, placement: 'STEP_1' as AdPlacement, code: '', isActive: true })

  useEffect(() => {
    fetchAds()
  }, [])

  const fetchAds = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/ads')
      const data = await res.json()
      setAds(data.ads || [])
    } finally {
      setLoading(false)
    }
  }

  const openCreate = () => {
    setEditingAd(null)
    setForm({ name: '', type: 'BANNER', placement: 'STEP_1', code: '', isActive: true })
    setShowModal(true)
  }

  const openEdit = (ad: Ad) => {
    setEditingAd(ad)
    setForm({ name: ad.name, type: ad.type, placement: ad.placement, code: ad.code, isActive: ad.isActive })
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.name || !form.code) return toast.error('Name and code are required')
    setSaving(true)
    try {
      const res = await fetch('/api/admin/ads', {
        method: editingAd ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingAd ? { id: editingAd.id, ...form } : form),
      })
      if (!res.ok) throw new Error()
      toast.success(editingAd ? 'Ad updated!' : 'Ad created!')
      setShowModal(false)
      fetchAds()
    } catch {
      toast.error('Failed to save ad')
    } finally {
      setSaving(false)
    }
  }

  const toggleAd = async (ad: Ad) => {
    try {
      await fetch('/api/admin/ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ad.id, isActive: !ad.isActive }),
      })
      setAds(prev => prev.map(a => a.id === ad.id ? { ...a, isActive: !a.isActive } : a))
      toast.success(ad.isActive ? 'Ad disabled' : 'Ad enabled')
    } catch {
      toast.error('Failed to toggle ad')
    }
  }

  const deleteAd = async (id: string) => {
    if (!confirm('Delete this ad?')) return
    try {
      await fetch(`/api/admin/ads?id=${id}`, { method: 'DELETE' })
      setAds(prev => prev.filter(a => a.id !== id))
      toast.success('Ad deleted')
    } catch {
      toast.error('Failed to delete ad')
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-neon-blue" /> Ads Manager
          </h1>
          <p className="text-dark-muted text-sm mt-1">Manage ad slots for each redirect step</p>
        </div>
        <motion.button onClick={openCreate} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          className="btn-neon flex items-center gap-2 px-4 py-2.5">
          <Plus className="w-4 h-4" /> Add Ad
        </motion.button>
      </div>

      {/* Ads by step */}
      {(['STEP_1', 'STEP_2', 'STEP_3'] as AdPlacement[]).map(step => {
        const stepAds = ads.filter(a => a.placement === step)
        return (
          <div key={step} className="glass-card p-6">
            <h2 className="text-lg font-display font-semibold text-white mb-4 flex items-center gap-2">
              <span className={`text-sm px-2 py-0.5 rounded-full font-medium ${placementColors[step]}`}>
                {step.replace('_', ' ')}
              </span>
              <span className="text-dark-muted text-sm font-normal">({stepAds.length} ads)</span>
            </h2>
            {stepAds.length === 0 ? (
              <p className="text-dark-muted text-sm">No ads for this step. <button onClick={openCreate} className="text-neon-blue hover:underline">Add one</button></p>
            ) : (
              <div className="space-y-3">
                {stepAds.map(ad => (
                  <motion.div key={ad.id} layout className={`flex items-center justify-between p-4 rounded-xl border transition-all ${ad.isActive ? 'border-neon-blue/20 bg-neon-blue/5' : 'border-white/5 bg-white/2 opacity-60'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{ad.name}</span>
                        <span className="text-xs text-dark-muted bg-white/5 px-2 py-0.5 rounded">{ad.type}</span>
                        {!ad.isActive && <span className="text-xs text-red-400 bg-red-400/10 px-2 py-0.5 rounded">disabled</span>}
                      </div>
                      <p className="text-dark-muted text-xs mt-1 truncate">{ad.code.slice(0, 80)}...</p>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button onClick={() => toggleAd(ad)} className="text-dark-muted hover:text-white transition-colors">
                        {ad.isActive ? <ToggleRight className="w-5 h-5 text-green-400" /> : <ToggleLeft className="w-5 h-5" />}
                      </button>
                      <button onClick={() => openEdit(ad)} className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-dark-muted hover:text-white transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteAd(ad.id)} className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center text-red-400 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )
      })}

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={e => e.target === e.currentTarget && setShowModal(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-6 w-full max-w-2xl space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-white">{editingAd ? 'Edit Ad' : 'Create Ad'}</h2>
                <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-dark-muted hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1 col-span-2">
                  <label className="text-sm text-dark-muted">Ad Name</label>
                  <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Google AdSense Step 1" className="input-neon w-full" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-dark-muted">Ad Type</label>
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as AdType }))} className="input-neon w-full">
                    {adTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-dark-muted">Placement</label>
                  <select value={form.placement} onChange={e => setForm(f => ({ ...f, placement: e.target.value as AdPlacement }))} className="input-neon w-full">
                    {placements.map(p => <option key={p} value={p}>{p.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-sm text-dark-muted">Ad Code (HTML / Script)</label>
                  <textarea
                    value={form.code}
                    onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                    placeholder="<!-- Paste your ad code here -->"
                    rows={8}
                    className="input-neon w-full font-mono text-sm resize-none"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))} className="relative">
                    {form.isActive ? <ToggleRight className="w-6 h-6 text-green-400" /> : <ToggleLeft className="w-6 h-6 text-dark-muted" />}
                  </button>
                  <span className="text-sm text-dark-muted">{form.isActive ? 'Active' : 'Inactive'}</span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowModal(false)} className="btn-ghost flex-1 py-3">Cancel</button>
                <motion.button onClick={handleSave} disabled={saving} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  className="btn-neon flex-1 py-3 flex items-center justify-center gap-2 disabled:opacity-50">
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : 'Save Ad'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
