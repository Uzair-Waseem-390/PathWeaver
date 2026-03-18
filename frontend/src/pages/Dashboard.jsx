import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  FiUser, 
  FiBriefcase, 
  FiSettings, 
  FiLogOut,
  FiFileText,
  FiUpload,
  FiTrendingUp,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiArrowRight,
  FiStar,
  FiHardDrive,
  FiCpu
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/Button';
import axios from 'axios';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({
    totalResumes: 0,
    activeResume: null,
    processedResumes: 0,
    recentActivity: []
  });
  const [loading, setLoading] = useState(true);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Fetch resumes data
      const resumesResponse = await axios.get(`${API_BASE_URL}/api/resumes/`);
      const resumes = resumesResponse.data;
      
      const activeResume = resumes.find(r => r.is_active);
      
      setStats({
        totalResumes: resumes.length,
        activeResume: activeResume,
        processedResumes: resumes.filter(r => r.is_processed).length,
        recentActivity: resumes.slice(0, 3).map(r => ({
          id: r.id,
          title: r.title,
          status: r.processing_status,
          time: r.uploaded_at,
          isActive: r.is_active
        }))
      });
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'completed':
        return 'text-green-400 bg-green-600/10';
      case 'processing':
        return 'text-blue-400 bg-blue-600/10';
      case 'pending':
        return 'text-yellow-400 bg-yellow-600/10';
      case 'failed':
        return 'text-red-400 bg-red-600/10';
      default:
        return 'text-gray-400 bg-gray-600/10';
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'completed':
        return <FiCheckCircle className="w-4 h-4" />;
      case 'processing':
        return <FiCpu className="w-4 h-4 animate-pulse" />;
      case 'pending':
        return <FiClock className="w-4 h-4" />;
      case 'failed':
        return <FiAlertCircle className="w-4 h-4" />;
      default:
        return <FiClock className="w-4 h-4" />;
    }
  };

  const quickActions = [
    {
      title: 'Upload Resume',
      description: 'Add a new resume for parsing',
      icon: FiUpload,
      color: 'from-blue-600 to-blue-400',
      bgColor: 'bg-blue-600/10',
      textColor: 'text-blue-400',
      link: '/resumes',
      action: 'upload'
    },
    {
      title: 'Manage Resumes',
      description: 'View and edit your resumes',
      icon: FiFileText,
      color: 'from-purple-600 to-purple-400',
      bgColor: 'bg-purple-600/10',
      textColor: 'text-purple-400',
      link: '/resumes',
      action: 'manage'
    },
    {
      title: 'View Profile',
      description: 'Update your personal information',
      icon: FiUser,
      color: 'from-green-600 to-green-400',
      bgColor: 'bg-green-600/10',
      textColor: 'text-green-400',
      link: '/profile',
      action: 'profile'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Welcome Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-white">
              Welcome back, {user?.first_name || user?.email?.split('@')[0] || 'User'}! 👋
            </h1>
            <p className="text-gray-400 mt-2">
              Here's an overview of your job search progress and resume status.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={logout}
              icon={FiLogOut}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-indigo-600/10 rounded-xl">
              <FiFileText className="w-6 h-6 text-indigo-400" />
            </div>
            <span className="text-3xl font-bold text-white">{stats.totalResumes}</span>
          </div>
          <h3 className="text-gray-400 text-sm">Total Resumes</h3>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-yellow-600/10 rounded-xl">
              <FiStar className="w-6 h-6 text-yellow-400" />
            </div>
            <span className="text-3xl font-bold text-white">
              {stats.activeResume ? 1 : 0}
            </span>
          </div>
          <h3 className="text-gray-400 text-sm">Active Resume</h3>
          {stats.activeResume && (
            <p className="text-xs text-gray-500 mt-2 truncate">
              {stats.activeResume.title}
            </p>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-600/10 rounded-xl">
              <FiCheckCircle className="w-6 h-6 text-green-400" />
            </div>
            <span className="text-3xl font-bold text-white">{stats.processedResumes}</span>
          </div>
          <h3 className="text-gray-400 text-sm">Processed Resumes</h3>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-purple-600/10 rounded-xl">
              <FiHardDrive className="w-6 h-6 text-purple-400" />
            </div>
            <span className="text-3xl font-bold text-white">
              {stats.totalResumes > 0 ? 'Ready' : 'No Data'}
            </span>
          </div>
          <h3 className="text-gray-400 text-sm">System Status</h3>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mb-8"
      >
        <h2 className="text-xl font-semibold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {quickActions.map((action, index) => (
            <Link
              key={action.title}
              to={action.link}
              className="group block"
            >
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 hover:border-indigo-600/50 transition-all duration-300"
              >
                <div className="flex items-center space-x-4">
                  <div className={`p-3 ${action.bgColor} rounded-xl group-hover:scale-110 transition-transform`}>
                    <action.icon className={`w-6 h-6 ${action.textColor}`} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-white font-semibold group-hover:text-indigo-400 transition-colors">
                      {action.title}
                    </h3>
                    <p className="text-sm text-gray-400">{action.description}</p>
                  </div>
                  <FiArrowRight className="w-5 h-5 text-gray-400 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
                </div>
              </motion.div>
            </Link>
          ))}
        </div>
      </motion.div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-white">Recent Resume Activity</h2>
          <Link
            to="/resumes"
            className="text-sm text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 transition-colors"
          >
            <span>View All</span>
            <FiArrowRight size={16} />
          </Link>
        </div>

        {stats.recentActivity.length > 0 ? (
          <div className="space-y-4">
            {stats.recentActivity.map((activity, index) => (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + index * 0.1 }}
                className="flex items-center justify-between p-4 bg-gray-700/30 rounded-xl hover:bg-gray-700/50 transition-all duration-200"
              >
                <div className="flex items-center space-x-4">
                  <div className={`p-2 rounded-lg ${getStatusColor(activity.status)}`}>
                    {getStatusIcon(activity.status)}
                  </div>
                  <div>
                    <h4 className="text-white font-medium flex items-center space-x-2">
                      <span>{activity.title}</span>
                      {activity.isActive && (
                        <span className="px-2 py-0.5 bg-yellow-600/20 text-yellow-400 text-xs rounded-full flex items-center space-x-1">
                          <FiStar size={10} />
                          <span>Active</span>
                        </span>
                      )}
                    </h4>
                    <p className="text-sm text-gray-400">
                      Uploaded {new Date(activity.time).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Link
                  to="/resumes"
                  className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
                >
                  View Details →
                </Link>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
              <FiFileText className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-white font-semibold mb-2">No resumes yet</h3>
            <p className="text-gray-400 mb-4">Get started by uploading your first resume</p>
            <Link to="/resumes">
              <Button variant="primary" size="sm" icon={FiUpload}>
                Upload Resume
              </Button>
            </Link>
          </div>
        )}
      </motion.div>

      {/* Tips Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        <div className="bg-gradient-to-r from-indigo-600/10 to-purple-600/10 backdrop-blur-xl border border-indigo-600/20 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-3 flex items-center space-x-2">
            <FiTrendingUp className="text-indigo-400" />
            <span>Pro Tip</span>
          </h3>
          <p className="text-gray-300">
            Keep your active resume updated for better job matches. The AI analyzes your active resume to find the most relevant opportunities.
          </p>
        </div>

        <div className="bg-gradient-to-r from-purple-600/10 to-pink-600/10 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-3 flex items-center space-x-2">
            <FiCpu className="text-purple-400" />
            <span>AI Processing</span>
          </h3>
          <p className="text-gray-300">
            Resumes are automatically processed by our AI reader. Check back in a few minutes to see your parsed data.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default Dashboard;