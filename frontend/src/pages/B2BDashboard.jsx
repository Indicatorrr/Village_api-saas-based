import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { authAPI, villageAPI } from '../api'

export default function B2BDashboard() {
  const [tab, setTab] = useState('overview')
  const [apiKeys, setApiKeys] = useState([])
  const [newKeyName, setNewKeyName] = useState('')
  const [newKey, setNewKey] = useState(null)
  const [searchQ, setSearchQ] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)

  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  useEffect(() => {
    const savedApiKey = localStorage.getItem('apiKey')
    const savedApiKeys = JSON.parse(localStorage.getItem('apiKeys') || '[]')

    if (savedApiKeys.length > 0) {
      setApiKeys(savedApiKeys)
    }

    if (savedApiKey) {
      setNewKey({
        apiKey: savedApiKey,
        apiSecret: 'Saved previously',
      })
    }
  }, [])

  const usageData = [
    { day: 'Mon', calls: 320 },
    { day: 'Tue', calls: 580 },
    { day: 'Wed', calls: 420 },
    { day: 'Thu', calls: 890 },
    { day: 'Fri', calls: 760 },
    { day: 'Sat', calls: 230 },
    { day: 'Sun', calls: 410 },
  ]

  const generateKey = async () => {
    if (!newKeyName.trim()) return

    try {
      const res = await authAPI.generateKey({ name: newKeyName })
      const keyData = res.data.data

      const generated = {
        name: newKeyName,
        key: keyData.apiKey,
        status: 'Active',
      }

      setNewKey(keyData)

      const updatedKeys = [...apiKeys, generated]
      setApiKeys(updatedKeys)

      localStorage.setItem('apiKey', keyData.apiKey)
      localStorage.setItem('apiKeys', JSON.stringify(updatedKeys))

      setNewKeyName('')
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to generate API key')
    }
  }

  const searchVillage = async () => {
    if (searchQ.trim().length < 2) {
      alert('Please type at least 2 characters')
      return
    }

    const savedApiKey = localStorage.getItem('apiKey')

    if (!savedApiKey) {
      alert('Please generate an API key first')
      return
    }

    setSearching(true)

    try {
      const res = await villageAPI.searchVillages(searchQ, savedApiKey)
      setResults(res.data.data || [])
    } catch (err) {
      alert(err.response?.data?.message || 'Search failed. Please check your API key.')
    } finally {
      setSearching(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const planLimits = {
    free: 5000,
    premium: 50000,
    pro: 300000,
    unlimited: 1000000,
  }

  const limit = planLimits[user.planType] || 5000

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex">
      {/* Sidebar */}
      <div className="w-56 bg-[#13131a] border-r border-white/10 flex flex-col p-5 fixed h-full">
        <div className="flex items-center gap-2 mb-10">
          <div className="w-7 h-7 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-xs">
            V
          </div>
          <span className="text-white font-semibold">VillageAPI</span>
        </div>

        <nav className="space-y-1 flex-1">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'apikeys', label: 'API Keys' },
            { id: 'test', label: 'Test API' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                tab === item.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-white/10 pt-4">
          <p className="text-xs text-gray-500 mb-1">Plan</p>
          <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-1 rounded-full capitalize">
            {user.planType}
          </span>

          <p className="text-sm text-white font-medium truncate mt-2">
            {user.email}
          </p>

          <button
            onClick={logout}
            className="mt-3 text-xs text-gray-500 hover:text-red-400 transition"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="ml-56 flex-1 p-8">
        {tab === 'overview' && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-2">
              Welcome, {user.businessName}
            </h1>
            <p className="text-gray-400 mb-8">Your API usage overview</p>

            <div className="grid grid-cols-3 gap-5 mb-8">
              <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                <p className="text-gray-400 text-sm mb-2">Daily limit</p>
                <p className="text-3xl font-bold text-white">
                  {limit.toLocaleString()}
                </p>
                <p className="text-indigo-400 text-xs mt-1 capitalize">
                  {user.planType} plan
                </p>
              </div>

              <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                <p className="text-gray-400 text-sm mb-2">Today's calls</p>
                <p className="text-3xl font-bold text-white">0</p>
                <p className="text-green-400 text-xs mt-1">
                  All requests available
                </p>
              </div>

              <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
                <p className="text-gray-400 text-sm mb-2">Active API keys</p>
                <p className="text-3xl font-bold text-white">{apiKeys.length}</p>
              </div>
            </div>

            <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6">
              <h3 className="text-white font-semibold mb-6">
                API calls this week
              </h3>

              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={usageData}>
                  <XAxis dataKey="day" stroke="#444" tick={{ fill: '#666', fontSize: 12 }} />
                  <YAxis stroke="#444" tick={{ fill: '#666', fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="calls"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'apikeys' && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-8">API Keys</h1>

            <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6 mb-6">
              <h3 className="text-white font-semibold mb-4">Generate new key</h3>

              <div className="flex gap-3">
                <input
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Key name e.g. Production Server"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none"
                />

                <button
                  onClick={generateKey}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-semibold"
                >
                  Generate
                </button>
              </div>
            </div>

            {newKey && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-6 mb-6">
                <p className="text-green-400 font-semibold mb-4">
                  API key generated successfully
                </p>

                <p className="text-xs text-gray-500 mb-1">API Key</p>
                <p className="font-mono text-sm text-white bg-black/30 px-4 py-2 rounded-lg">
                  {newKey.apiKey}
                </p>
              </div>
            )}

            <div className="bg-[#13131a] border border-white/10 rounded-2xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left text-xs text-gray-500 uppercase tracking-wider px-6 py-4">
                      Name
                    </th>
                    <th className="text-left text-xs text-gray-500 uppercase tracking-wider px-6 py-4">
                      API Key
                    </th>
                    <th className="text-left text-xs text-gray-500 uppercase tracking-wider px-6 py-4">
                      Status
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {apiKeys.map((k, i) => (
                    <tr key={i} className="border-b border-white/5">
                      <td className="px-6 py-4 text-white text-sm">{k.name}</td>
                      <td className="px-6 py-4 text-gray-400 font-mono text-sm">
                        {k.key}
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-green-500/20 text-green-400 text-xs px-3 py-1 rounded-full">
                          {k.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {apiKeys.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-12 text-center text-gray-600">
                        No API keys yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'test' && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-2">Test API</h1>
            <p className="text-gray-400 mb-8">
              Search villages using your generated API key
            </p>

            <div className="bg-[#13131a] border border-white/10 rounded-2xl p-6 mb-6">
              <div className="flex gap-3">
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && searchVillage()}
                  placeholder="Enter village name e.g. Manibeli"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none"
                />

                <button
                  onClick={searchVillage}
                  disabled={searching}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-3 rounded-xl font-semibold"
                >
                  {searching ? 'Searching...' : 'Search'}
                </button>
              </div>
            </div>

            {results.length > 0 && (
              <div className="bg-[#13131a] border border-white/10 rounded-2xl overflow-hidden">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className="px-6 py-4 border-b border-white/5 last:border-0"
                  >
                    <p className="text-white font-medium">
                      {r.label || r.name}
                    </p>
                    <p className="text-gray-500 text-sm mt-1">
                      {r.fullAddress || r.address}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}