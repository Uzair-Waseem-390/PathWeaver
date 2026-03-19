import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiMenu, 
  FiBell, 
  FiCheck,
  FiX,
  FiClock,
  FiBriefcase,
  FiFileText,
  FiMail,
  FiCpu,
  FiRefreshCw,
  FiCheckCircle,
  FiAlertCircle,
  FiInfo,
  FiTrash2,
  FiCheckSquare,
  FiUpload,
  FiDownload,
  FiSend,
  FiZap,
  FiStar,
  FiTrendingUp
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const Navbar = ({ sidebarOpen, setSidebarOpen }) => {
  const { user, logout } = useAuth();
  const { 
    notifications, 
    unreadCount, 
    markAsRead, 
    markAllAsRead, 
    clearNotifications,
    removeNotification 
  } = useNotifications();
  
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const notificationRef = useRef(null);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  // Close notifications when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getNotificationIcon = (type) => {
    switch(type) {
      case 'success':
        return <FiCheckCircle className="w-4 h-4 text-green-400" />;
      case 'error':
        return <FiAlertCircle className="w-4 h-4 text-red-400" />;
      case 'warning':
        return <FiAlertCircle className="w-4 h-4 text-yellow-400" />;
      case 'info':
        return <FiInfo className="w-4 h-4 text-blue-400" />;
      default:
        // Resume events
        if (type?.includes('resume_uploaded')) 
          return <FiUpload className="w-4 h-4 text-purple-400" />;
        if (type?.includes('resume_processed')) 
          return <FiCheckCircle className="w-4 h-4 text-green-400" />;
        if (type?.includes('resume_failed')) 
          return <FiAlertCircle className="w-4 h-4 text-red-400" />;
        if (type?.includes('resume_active')) 
          return <FiStar className="w-4 h-4 text-yellow-400" />;
        
        // Job events
        if (type?.includes('job_match')) 
          return <FiBriefcase className="w-4 h-4 text-indigo-400" />;
        if (type?.includes('scraper_run')) 
          return <FiRefreshCw className="w-4 h-4 text-blue-400" />;
        if (type?.includes('analysis_complete')) 
          return <FiTrendingUp className="w-4 h-4 text-cyan-400" />;
        
        // Mailer events
        if (type?.includes('email_sent')) 
          return <FiSend className="w-4 h-4 text-pink-400" />;
        if (type?.includes('build_complete')) 
          return <FiDownload className="w-4 h-4 text-green-400" />;
        if (type?.includes('build_failed')) 
          return <FiAlertCircle className="w-4 h-4 text-red-400" />;
        
        // Task events
        if (type?.includes('task_started')) 
          return <FiCpu className="w-4 h-4 text-orange-400" />;
        if (type?.includes('task_failed')) 
          return <FiAlertCircle className="w-4 h-4 text-red-400" />;
        
        return <FiInfo className="w-4 h-4 text-gray-400" />;
    }
  };

  const getNotificationColor = (type) => {
    if (type?.includes('success') || type?.includes('processed') || type?.includes('complete') || type?.includes('sent'))
      return 'bg-green-600/10 border-green-600/20';
    if (type?.includes('error') || type?.includes('failed'))
      return 'bg-red-600/10 border-red-600/20';
    if (type?.includes('warning'))
      return 'bg-yellow-600/10 border-yellow-600/20';
    if (type?.includes('info') || type?.includes('started'))
      return 'bg-blue-600/10 border-blue-600/20';
    return 'bg-gray-600/10 border-gray-600/20';
  };

  const getNotificationBadgeColor = (type) => {
    if (type?.includes('success') || type?.includes('processed') || type?.includes('complete') || type?.includes('sent'))
      return 'bg-green-600/20 text-green-400';
    if (type?.includes('error') || type?.includes('failed'))
      return 'bg-red-600/20 text-red-400';
    if (type?.includes('warning'))
      return 'bg-yellow-600/20 text-yellow-400';
    if (type?.includes('info') || type?.includes('started'))
      return 'bg-blue-600/20 text-blue-400';
    return 'bg-gray-600/20 text-gray-400';
  };

  const formatNotificationType = (type) => {
    if (!type) return 'General';
    return type
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleNotificationClick = (notification) => {
    markAsRead(notification.id);
    
    // Navigate based on notification type
    if (notification.details?.type?.includes('resume')) {
      navigate('/resumes');
    } else if (notification.details?.type?.includes('job') || notification.details?.type?.includes('scraper') || notification.details?.type?.includes('analysis')) {
      navigate('/jobs');
    } else if (notification.details?.type?.includes('email') || notification.details?.type?.includes('build')) {
      navigate('/mailer');
    }
    
    setShowNotifications(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 bg-gray-800/50 backdrop-blur-xl border-b border-gray-700/50 z-40">
      <div className="px-4 h-16 flex items-center justify-between">
        {/* Left section */}
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-gray-700/50 text-gray-400 hover:text-white transition-colors"
            aria-label="Toggle sidebar"
          >
            <FiMenu size={20} />
          </button>
          
          <Link to="/dashboard" className="flex items-center space-x-2 group">
            <div className="w-8 h-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <span className="text-white font-bold text-lg">P</span>
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              PathWeaver
            </span>
          </Link>
        </div>

        {/* Right section */}
        <div className="flex items-center space-x-3">
          {/* Notifications */}
          <div className="relative" ref={notificationRef}>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-lg hover:bg-gray-700/50 text-gray-400 hover:text-white transition-colors relative group"
              aria-label="Notifications"
            >
              <FiBell size={20} />
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-bold px-1"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </motion.span>
              )}
              <span className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                Notifications
              </span>
            </motion.button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute right-0 mt-2 w-96 bg-gray-800 rounded-xl shadow-2xl border border-gray-700 overflow-hidden z-50"
                >
                  {/* Header */}
                  <div className="p-4 border-b border-gray-700 flex items-center justify-between bg-gray-900/50">
                    <div>
                      <h3 className="text-lg font-semibold text-white">Notifications</h3>
                      <p className="text-xs text-gray-400 mt-1">
                        {unreadCount} unread · {notifications.length} total
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      {unreadCount > 0 && (
                        <button
                          onClick={() => {
                            markAllAsRead();
                            toast.success('All notifications marked as read');
                          }}
                          className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors group relative"
                          title="Mark all as read"
                        >
                          <FiCheckSquare size={16} />
                          <span className="absolute -bottom-8 right-0 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                            Mark all read
                          </span>
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          onClick={() => {
                            clearNotifications();
                            toast.success('All notifications cleared');
                          }}
                          className="p-2 hover:bg-red-600/20 rounded-lg text-red-400 hover:text-red-300 transition-colors group relative"
                          title="Clear all"
                        >
                          <FiTrash2 size={16} />
                          <span className="absolute -bottom-8 right-0 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                            Clear all
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Notifications List */}
                  <div className="max-h-[400px] overflow-y-auto">
                    {notifications.length > 0 ? (
                      notifications.map((notif) => (
                        <motion.div
                          key={notif.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          className={`p-4 border-b border-gray-700 hover:bg-gray-700/50 cursor-pointer transition-all ${
                            !notif.read ? 'bg-indigo-600/5' : ''
                          }`}
                          onClick={() => handleNotificationClick(notif)}
                        >
                          <div className="flex items-start space-x-3">
                            <div className={`p-2 rounded-lg ${
                              !notif.read ? 'bg-indigo-600/20' : 'bg-gray-700/50'
                            }`}>
                              {getNotificationIcon(notif.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <p className={`text-sm ${
                                  !notif.read ? 'text-white font-medium' : 'text-gray-300'
                                }`}>
                                  {notif.message}
                                </p>
                                <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${getNotificationBadgeColor(notif.type)}`}>
                                  {formatNotificationType(notif.type)}
                                </span>
                              </div>
                              <div className="flex items-center space-x-2 mt-1">
                                <FiClock className="w-3 h-3 text-gray-500" />
                                <span className="text-xs text-gray-500">
                                  {formatDistanceToNow(new Date(notif.time), { addSuffix: true })}
                                </span>
                              </div>
                              
                              {/* Notification Details */}
                              {notif.details && Object.keys(notif.details).length > 0 && (
                                <div className="mt-2 space-y-1">
                                  {notif.details.resumeTitle && (
                                    <p className="text-xs text-gray-400">
                                      Resume: <span className="text-gray-300">{notif.details.resumeTitle}</span>
                                    </p>
                                  )}
                                  {notif.details.jobTitle && (
                                    <p className="text-xs text-gray-400">
                                      Job: <span className="text-gray-300">{notif.details.jobTitle}</span>
                                    </p>
                                  )}
                                  {notif.details.company && (
                                    <p className="text-xs text-gray-400">
                                      Company: <span className="text-gray-300">{notif.details.company}</span>
                                    </p>
                                  )}
                                  {notif.details.score && (
                                    <p className="text-xs">
                                      <span className={`inline-block px-2 py-0.5 rounded-full ${
                                        notif.details.score >= 80 ? 'bg-green-600/20 text-green-400' :
                                        notif.details.score >= 60 ? 'bg-yellow-600/20 text-yellow-400' :
                                        'bg-gray-600/20 text-gray-400'
                                      }`}>
                                        {notif.details.score}% Match
                                      </span>
                                    </p>
                                  )}
                                  {notif.details.source && (
                                    <p className="text-xs text-gray-400">
                                      Source: <span className="text-gray-300">{notif.details.source}</span>
                                    </p>
                                  )}
                                  {notif.details.jobsFound && (
                                    <p className="text-xs text-gray-400">
                                      Jobs Found: <span className="text-gray-300">{notif.details.jobsFound}</span>
                                    </p>
                                  )}
                                  {notif.details.jobsAnalyzed && (
                                    <p className="text-xs text-gray-400">
                                      Jobs Analyzed: <span className="text-gray-300">{notif.details.jobsAnalyzed}</span>
                                    </p>
                                  )}
                                  {notif.details.highScoreCount && (
                                    <p className="text-xs text-gray-400">
                                      High Score: <span className="text-green-400">{notif.details.highScoreCount}</span>
                                    </p>
                                  )}
                                  {notif.details.templateName && (
                                    <p className="text-xs text-gray-400">
                                      Template: <span className="text-gray-300">{notif.details.templateName}</span>
                                    </p>
                                  )}
                                  {notif.details.recipient && (
                                    <p className="text-xs text-gray-400">
                                      To: <span className="text-gray-300">{notif.details.recipient}</span>
                                    </p>
                                  )}
                                  {notif.details.taskName && (
                                    <p className="text-xs text-gray-400">
                                      Task: <span className="text-gray-300">{notif.details.taskName}</span>
                                    </p>
                                  )}
                                  {notif.details.error && (
                                    <p className="text-xs text-red-400">
                                      Error: {notif.details.error}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                            
                            {!notif.read && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(notif.id);
                                }}
                                className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                              >
                                <FiCheck size={14} />
                              </button>
                            )}
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <div className="p-8 text-center">
                        <div className="w-16 h-16 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-3">
                          <FiBell className="w-6 h-6 text-gray-500" />
                        </div>
                        <p className="text-gray-400 text-sm">No notifications yet</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Events will appear here as they happen
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  {notifications.length > 0 && (
                    <div className="p-3 border-t border-gray-700 bg-gray-900/50">
                      <button
                        onClick={() => {
                          setShowNotifications(false);
                          navigate('/notifications');
                        }}
                        className="w-full py-2 text-sm text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        View all notifications
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User Menu */}
          <div className="relative" ref={userMenuRef}>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center space-x-3 ml-2 pl-2 border-l border-gray-700 group"
            >
              <div className="text-right hidden md:block">
                <p className="text-sm font-medium text-white group-hover:text-indigo-400 transition-colors">
                  {user?.first_name || user?.email?.split('@')[0]}
                </p>
                <p className="text-xs text-gray-400">{user?.email}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                <span className="text-white font-semibold text-lg">
                  {user?.first_name?.charAt(0) || user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
            </motion.button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-56 bg-gray-800 rounded-xl shadow-2xl border border-gray-700 overflow-hidden z-50"
                >
                  <div className="p-3 border-b border-gray-700 bg-gray-900/50">
                    <p className="text-sm font-medium text-white">Signed in as</p>
                    <p className="text-xs text-gray-400 mt-1 truncate">{user?.email}</p>
                  </div>

                  <div className="p-2">
                    <Link
                      to="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-700/50 text-gray-300 hover:text-white transition-colors"
                    >
                      <FiFileText size={16} />
                      <span className="text-sm">Profile</span>
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-700/50 text-gray-300 hover:text-white transition-colors"
                    >
                      <FiCpu size={16} />
                      <span className="text-sm">Settings</span>
                    </Link>
                    <Link
                      to="/notifications"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-700/50 text-gray-300 hover:text-white transition-colors"
                    >
                      <FiBell size={16} />
                      <span className="text-sm">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="ml-auto px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                  </div>

                  <div className="border-t border-gray-700 p-2">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-red-600/20 text-red-400 hover:text-red-300 transition-colors"
                    >
                      <FiX size={16} />
                      <span className="text-sm">Sign out</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;