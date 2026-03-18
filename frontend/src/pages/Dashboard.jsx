import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiUser, FiBriefcase, FiSettings, FiLogOut } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';

const Dashboard = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Navigation */}
      <nav className="bg-gray-800/50 backdrop-blur-xl border-b border-gray-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">P</span>
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                PathWeaver
              </span>
            </div>
            
            <div className="flex items-center space-x-4">
              <Link
                to="/profile"
                className="flex items-center space-x-2 px-4 py-2 text-gray-300 hover:text-white transition-colors"
              >
                <FiUser />
                <span>Profile</span>
              </Link>
              <button
                onClick={logout}
                className="flex items-center space-x-2 px-4 py-2 text-red-400 hover:text-red-300 transition-colors"
              >
                <FiLogOut />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-white">
            Welcome back, {user?.first_name || user?.email?.split('@')[0] || 'User'}! 👋
          </h1>
          <p className="text-gray-400 mt-2">
            This is your dashboard. More features coming soon!
          </p>
        </motion.div>

        {/* Stats Cards (Demo) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
          >
            <h3 className="text-gray-400 text-sm mb-2">Total Jobs</h3>
            <p className="text-3xl font-bold text-white">24</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
          >
            <h3 className="text-gray-400 text-sm mb-2">Matches Found</h3>
            <p className="text-3xl font-bold text-white">12</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
          >
            <h3 className="text-gray-400 text-sm mb-2">Applications</h3>
            <p className="text-3xl font-bold text-white">8</p>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <Link
            to="/profile"
            className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 hover:border-indigo-600/50 transition-all duration-300 group"
          >
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-indigo-600/10 rounded-xl group-hover:scale-110 transition-transform">
                <FiUser className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-lg">View Profile</h3>
                <p className="text-gray-400 text-sm">Manage your account settings</p>
              </div>
            </div>
          </Link>

          <Link
            to="/settings"
            className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 hover:border-indigo-600/50 transition-all duration-300 group"
          >
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-purple-600/10 rounded-xl group-hover:scale-110 transition-transform">
                <FiSettings className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-lg">Settings</h3>
                <p className="text-gray-400 text-sm">Configure your preferences</p>
              </div>
            </div>
          </Link>
        </motion.div>

        {/* User Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-8 bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Your Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-400">Email</p>
              <p className="text-white">{user?.email}</p>
            </div>
            <div>
              <p className="text-sm text-gray-400">Name</p>
              <p className="text-white">
                {user?.first_name || user?.last_name 
                  ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
                  : 'Not provided'}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-400">Location</p>
              <p className="text-white">
                {user?.city || user?.country 
                  ? `${user.city || ''}${user.city && user.country ? ', ' : ''}${user.country || ''}` 
                  : 'Not provided'}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-400">Keywords</p>
              <p className="text-white">
                {user?.keywords?.length > 0 
                  ? user.keywords.join(', ') 
                  : 'No keywords set'}
              </p>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default Dashboard;