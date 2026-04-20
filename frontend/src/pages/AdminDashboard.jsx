import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { adminAPI } from '../api'

const PLAN_COLORS = { free: '#6366f1', premium: '#8b5cf6', pro: '#a78bfa', unlimited: '#c4b5fd' }

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const [statsRes, usersRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getUsers()
      ])
      setStats(statsRes.data.data)
      setUsers(usersRes.data.data)
    } catch (err) {
      if (err.response?.status === 401) navigate('/login')
    } finally {
      setLoading(false)
    }
  }

  const approveUser = async (id) => {
    await adminAPI.approveUser(id)
    loadData()
  }

  const changePlan = async (id, plan) => {
    await adminAPI.changePlan(id, plan)
    loadData()
  }

  const logout = () => {
    localStorage.clear()
    navigate('/login')
  }

  // Build pie chart data from users
  const planData = users.reduce((acc, u) => {
    const existing = acc.find(a => a.name === u.planType)
    if (existing) existing.value++
    else acc.push({ name: u.planType, value: 1 })
    return acc
  }, [])

  // Fake request trend data (replace with real ApiLog data later)
  const trendData = [
    { day: 'Mon', requests: 1200 },
    { day: 'Tue', requests: 1900 },
    { day: 'Wed', requests: 1500 },
    { day: 'Thu', requests: 2800 },
    { day: 'Fri', requests: 2200 },
    { day: 'Sat', requests: 900 },
    { day: 'Sun', requests: 1100 },
  ]

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
      <div className="text-indigo-400 text-lg">Loading dashboard...</div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex">

      {/* Sidebar */}
      <div className="w-56 bg-[#13131a] border-r border-white/10 flex flex-col p-5 fixed h-full">
        <div className="flex items-center gap-2 mb-10">
          <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-xs">V</div>
          <span className="text-white font-semibold">VillageAPI</span>
        </div>

        <nav className="space-y-1 flex-1">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'users', label: 'Users' },
          ].map(item => (
            <button key={item.id} onClick={() => setTab(item.id)}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium transition ${tab === item.id ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-white/10 pt-4">
          <p className="text-xs text-gray-500 mb-1">Logged in as</p>
          <p className="text-sm text-white font-medium truncate">{user.email}</p>
          <button onClick={logout} className="mt-3 text-xs text-gray-500 hover:text-red-400 transition">Sign out</button>
        </div>
      </div>

      {/* Main content */}
      <div className="ml-56 flex-1 p-8">

        {tab === 'overview' && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-8">Overview</h1>

            {/* Stat cards */}
            <div className="grid grid-cols-3 gap-5 mb-8">
              {[
                { label: 'Total users', value: stats?.totalUsers || 0, color: 'indigo' },
                { label: 'Active users', value: stats?.activeUsers || 0, color: 'green' },
                { label: 'Total API requests', value: (stats?.totalApiRequests || 0).toLocaleString(), color: 'purple' },
              ].map(card => (
                <div key={card.label} className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                  <p className="text-gray-400 text-sm mb-2">{card.label}</p>
                  <p className="text-3xl font-bold text-white">{card.value}</p>
                </div>
              ))}
            </div>

            {/* Charts row */}
            <div className="grid grid-cols-2 gap-5">
              <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                <h3 className="text-white font-semibold mb-6">API requests this week</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={trendData}>
                    <XAxis dataKey="day" stroke="#444" tick={{ fill: '#666', fontSize: 12 }} />
                    <YAxis stroke="#444" tick={{ fill: '#666', fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid #333', borderRadius: 8 }} />
                    <Line type="monotone" dataKey="requests" stroke="#6366f1" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                <h3 className="text-white font-semibold mb-6">Users by plan</h3>
                {planData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={planData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                        {planData.map((entry, i) => (
                          <Cell key={i} fill={PLAN_COLORS[entry.name] || '#6366f1'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid #333', borderRadius: 8 }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-48 flex items-center justify-center text-gray-600">No users yet</div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-8">User management</h1>
            <div className="bg-[#13131a] border border-white/10 rounded-2xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    {['Business', 'Email', 'Plan', 'Status', 'Actions'].map(h => (
                      <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wider px-6 py-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b border-white/5 hover:bg-white/2">
                      <td className="px-6 py-4 text-white text-sm font-medium">{u.businessName}</td>
                      <td className="px-6 py-4 text-gray-400 text-sm">{u.email}</td>
                      <td className="px-6 py-4">
                        <select
                          value={u.planType}
                          onChange={e => changePlan(u.id, e.target.value)}
                          className="bg-white/5 border border-white/10 rounded-lg px-3 py-1 text-sm text-white focus:outline-none focus:border-indigo-500"
                        >
                          {['free', 'premium', 'pro', 'unlimited'].map(p => (
                            <option key={p} value={p} className="bg-[#1a1a2e]">{p}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs px-3 py-1 rounded-full font-medium ${
                          u.status === 'active' ? 'bg-green-500/20 text-green-400' :
                          u.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>{u.status}</span>
                      </td>
                      <td className="px-6 py-4">
                        {u.status === 'pending' && (
                          <button onClick={() => approveUser(u.id)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-4 py-2 rounded-lg transition">
                            Approve
                          </button>
                        )}
                        {u.status === 'active' && (
                          <span className="text-green-400 text-xs">✓ Active</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-600">No users yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}