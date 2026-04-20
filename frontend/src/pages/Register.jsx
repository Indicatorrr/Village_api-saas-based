import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../api'

export default function Register() {
  const [form, setForm] = useState({ email: '', password: '', businessName: '' })
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await authAPI.register(form)
      setDone(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  if (done) return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <span className="text-green-400 text-2xl">✓</span>
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">Registration submitted!</h2>
        <p className="text-gray-400 mb-6">Your account is pending admin approval. You'll be able to log in once approved.</p>
        <button onClick={() => navigate('/login')} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-semibold transition">
          Back to login
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-sm">V</div>
            <span className="text-white font-semibold text-lg">VillageAPI</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Get API access</h1>
          <p className="text-gray-400 text-sm">Register your business to get started</p>
        </div>

        <div className="bg-[#13131a] border border-white/10 rounded-2xl p-8">
          <form onSubmit={submit} className="space-y-5">
            <div>
              <label className="block text-sm text-gray-400 mb-2">Business name</label>
              <input name="businessName" value={form.businessName} onChange={handle}
                placeholder="Acme Logistics Pvt Ltd"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition"
                required />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">Business email</label>
              <input name="email" type="email" value={form.email} onChange={handle}
                placeholder="you@company.com"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition"
                required />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">Password</label>
              <input name="password" type="password" value={form.password} onChange={handle}
                placeholder="••••••••"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition"
                required />
            </div>
            {error && <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">{error}</div>}
            <button type="submit" disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition">
              {loading ? 'Registering...' : 'Register business'}
            </button>
          </form>
          <p className="text-center text-gray-500 text-sm mt-6">
            Already registered? <Link to="/login" className="text-indigo-400 hover:text-indigo-300">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}