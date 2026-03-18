import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FiBell,
  FiCheckCircle,
  FiAlertCircle,
  FiInfo,
  FiBriefcase,
  FiFileText,
  FiMail,
  FiCpu,
  FiClock,
  FiTrash2,
  FiCheck,
  FiCheckSquare,
  FiFilter,
  FiSearch,
  FiCalendar,
  FiArrowLeft,
  FiRefreshCw,
  FiDownload,
  FiSend,
  FiStar,
  FiZap,
  FiX,
  FiEye,
  FiEyeOff
} from 'react-icons/fi';
import { useNotifications } from '../contexts/NotificationContext';
import Button from '../components/Button';
import { formatDistanceToNow, format } from 'date-fns';

const Notifications = () => {
  const navigate = useNavigate();
  const { 
    notifications, 
    unreadCount,
    markAsRead, 
    markAllAsRead, 
    clearNotifications,
    removeNotification 
  } = useNotifications();

  const [filteredNotifications, setFilteredNotifications] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterRead, setFilterRead] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [selectedNotifications, setSelectedNotifications] = useState([]);
  const [selectMode, setSelectMode] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    unread: 0,
    read: 0,
    byType: {}
  });

  useEffect(() => {
    filterAndSortNotifications();
    calculateStats();
  }, [notifications, searchTerm, filterType, filterRead, sortOrder]);

  const filterAndSortNotifications = () => {
    let filtered = [...notifications];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(n => 
        n.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (n.details?.jobTitle && n.details.jobTitle.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (n.details?.company && n.details.company.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Type filter
    if (filterType !== 'all') {
      filtered = filtered.filter(n => n.type === filterType);
    }

    // Read status filter
    if (filterRead !== 'all') {
      filtered = filtered.filter(n => n.read === (filterRead === 'read'));
    }

    // Sort
    filtered.sort((a, b) => {
      const dateA = new Date(a.time).getTime();
      const dateB = new Date(b.time).getTime();
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    setFilteredNotifications(filtered);
  };

  const calculateStats = () => {
    const byType = {};
    notifications.forEach(n => {
      byType[n.type] = (byType[n.type] || 0) + 1;
    });

    setStats({
      total: notifications.length,
      unread: unreadCount,
      read: notifications.length - unreadCount,
      byType
    });
  };

  const getNotificationIcon = (type) => {
    switch(type) {
      case 'success':
        return <FiCheckCircle className="w-5 h-5 text-green-400" />;
      case 'error':
        return <FiAlertCircle className="w-5 h-5 text-red-400" />;
      case 'warning':
        return <FiAlertCircle className="w-5 h-5 text-yellow-400" />;
      case 'info':
        return <FiInfo className="w-5 h-5 text-blue-400" />;
      default:
        if (type?.includes('job')) return <FiBriefcase className="w-5 h-5 text-indigo-400" />;
        if (type?.includes('resume')) return <FiFileText className="w-5 h-5 text-purple-400" />;
        if (type?.includes('email')) return <FiMail className="w-5 h-5 text-pink-400" />;
        if (type?.includes('task')) return <FiCpu className="w-5 h-5 text-orange-400" />;
        return <FiInfo className="w-5 h-5 text-gray-400" />;
    }
  };

  const getNotificationColor = (type) => {
    switch(type) {
      case 'success':
        return 'border-green-600/20 bg-green-600/5';
      case 'error':
        return 'border-red-600/20 bg-red-600/5';
      case 'warning':
        return 'border-yellow-600/20 bg-yellow-600/5';
      case 'info':
        return 'border-blue-600/20 bg-blue-600/5';
      default:
        if (type?.includes('job')) return 'border-indigo-600/20 bg-indigo-600/5';
        if (type?.includes('resume')) return 'border-purple-600/20 bg-purple-600/5';
        if (type?.includes('email')) return 'border-pink-600/20 bg-pink-600/5';
        if (type?.includes('task')) return 'border-orange-600/20 bg-orange-600/5';
        return 'border-gray-600/20 bg-gray-600/5';
    }
  };

  const getNotificationBadge = (type) => {
    switch(type) {
      case 'success':
        return 'bg-green-600/20 text-green-400';
      case 'error':
        return 'bg-red-600/20 text-red-400';
      case 'warning':
        return 'bg-yellow-600/20 text-yellow-400';
      case 'info':
        return 'bg-blue-600/20 text-blue-400';
      default:
        if (type?.includes('job')) return 'bg-indigo-600/20 text-indigo-400';
        if (type?.includes('resume')) return 'bg-purple-600/20 text-purple-400';
        if (type?.includes('email')) return 'bg-pink-600/20 text-pink-400';
        if (type?.includes('task')) return 'bg-orange-600/20 text-orange-400';
        return 'bg-gray-600/20 text-gray-400';
    }
  };

  const formatType = (type) => {
    if (!type) return 'General';
    return type.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  const handleSelectAll = () => {
    if (selectedNotifications.length === filteredNotifications.length) {
      setSelectedNotifications([]);
    } else {
      setSelectedNotifications(filteredNotifications.map(n => n.id));
    }
  };

  const handleBulkMarkRead = () => {
    selectedNotifications.forEach(id => markAsRead(id));
    setSelectedNotifications([]);
    setSelectMode(false);
  };

  const handleBulkDelete = () => {
    if (confirm(`Delete ${selectedNotifications.length} notification${selectedNotifications.length > 1 ? 's' : ''}?`)) {
      selectedNotifications.forEach(id => removeNotification(id));
      setSelectedNotifications([]);
      setSelectMode(false);
    }
  };

  const notificationTypes = [
    { value: 'all', label: 'All Types' },
    { value: 'success', label: 'Success' },
    { value: 'error', label: 'Error' },
    { value: 'warning', label: 'Warning' },
    { value: 'info', label: 'Info' },
    { value: 'job_match', label: 'Job Matches' },
    { value: 'resume_processed', label: 'Resume Processing' },
    { value: 'scraper_run', label: 'Scraper Runs' },
    { value: 'analysis_complete', label: 'Analysis' },
    { value: 'email_sent', label: 'Emails' },
    { value: 'build_complete', label: 'Resume Builds' },
    { value: 'task_started', label: 'Tasks Started' },
    { value: 'task_failed', label: 'Task Failures' }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate(-1)}
                className="p-2 hover:bg-gray-700/50 rounded-lg text-gray-400 hover:text-white transition-colors"
              >
                <FiArrowLeft size={24} />
              </button>
              <div>
                <h1 className="text-4xl font-bold text-white">Notifications</h1>
                <p className="text-gray-400 mt-2">
                  Stay updated with all your job search activities
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {selectMode ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectMode(false)}
                    icon={FiX}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleBulkMarkRead}
                    disabled={selectedNotifications.length === 0}
                    icon={FiCheck}
                  >
                    Mark Read
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleBulkDelete}
                    disabled={selectedNotifications.length === 0}
                    icon={FiTrash2}
                  >
                    Delete
                  </Button>
                </>
              ) : (
                <>
                  {unreadCount > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={markAllAsRead}
                      icon={FiCheckSquare}
                    >
                      Mark All Read
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectMode(true)}
                    icon={FiCheck}
                  >
                    Select
                  </Button>
                  {notifications.length > 0 && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        if (confirm('Clear all notifications?')) {
                          clearNotifications();
                        }
                      }}
                      icon={FiTrash2}
                    >
                      Clear All
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8"
        >
          <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/20 backdrop-blur-xl border border-indigo-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-indigo-400 text-sm">Total</p>
                <p className="text-3xl font-bold text-white mt-2">{stats.total}</p>
              </div>
              <div className="p-3 bg-indigo-600/20 rounded-xl">
                <FiBell className="w-6 h-6 text-indigo-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 backdrop-blur-xl border border-green-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-400 text-sm">Unread</p>
                <p className="text-3xl font-bold text-white mt-2">{stats.unread}</p>
              </div>
              <div className="p-3 bg-green-600/20 rounded-xl">
                <FiEye className="w-6 h-6 text-green-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl border border-blue-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-400 text-sm">Read</p>
                <p className="text-3xl font-bold text-white mt-2">{stats.read}</p>
              </div>
              <div className="p-3 bg-blue-600/20 rounded-xl">
                <FiEyeOff className="w-6 h-6 text-blue-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-400 text-sm">Types</p>
                <p className="text-3xl font-bold text-white mt-2">{Object.keys(stats.byType).length}</p>
              </div>
              <div className="p-3 bg-purple-600/20 rounded-xl">
                <FiZap className="w-6 h-6 text-purple-400" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 mb-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search notifications..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-2 pl-10 pr-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            {/* Type Filter */}
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-gray-700/50 border border-gray-600 rounded-xl py-2 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              {notificationTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>

            {/* Read Status Filter */}
            <select
              value={filterRead}
              onChange={(e) => setFilterRead(e.target.value)}
              className="bg-gray-700/50 border border-gray-600 rounded-xl py-2 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              <option value="all">All Status</option>
              <option value="unread">Unread Only</option>
              <option value="read">Read Only</option>
            </select>

            {/* Sort Order */}
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="bg-gray-700/50 border border-gray-600 rounded-xl py-2 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>

          {/* Active Filters */}
          {(searchTerm || filterType !== 'all' || filterRead !== 'all') && (
            <div className="flex items-center space-x-2 mt-4 pt-4 border-t border-gray-700">
              <span className="text-sm text-gray-400">Active filters:</span>
              {searchTerm && (
                <span className="px-2 py-1 bg-indigo-600/20 text-indigo-400 text-xs rounded-full flex items-center space-x-1">
                  <span>Search: {searchTerm}</span>
                  <button onClick={() => setSearchTerm('')}>
                    <FiX size={12} />
                  </button>
                </span>
              )}
              {filterType !== 'all' && (
                <span className="px-2 py-1 bg-purple-600/20 text-purple-400 text-xs rounded-full flex items-center space-x-1">
                  <span>Type: {notificationTypes.find(t => t.value === filterType)?.label}</span>
                  <button onClick={() => setFilterType('all')}>
                    <FiX size={12} />
                  </button>
                </span>
              )}
              {filterRead !== 'all' && (
                <span className="px-2 py-1 bg-green-600/20 text-green-400 text-xs rounded-full flex items-center space-x-1">
                  <span>{filterRead === 'unread' ? 'Unread' : 'Read'}</span>
                  <button onClick={() => setFilterRead('all')}>
                    <FiX size={12} />
                  </button>
                </span>
              )}
              <button
                onClick={() => {
                  setSearchTerm('');
                  setFilterType('all');
                  setFilterRead('all');
                  setSortOrder('newest');
                }}
                className="text-xs text-gray-400 hover:text-white transition-colors"
              >
                Clear all
              </button>
            </div>
          )}
        </motion.div>

        {/* Results Count */}
        <div className="flex justify-between items-center mb-4">
          <p className="text-sm text-gray-400">
            Showing <span className="text-white font-semibold">{filteredNotifications.length}</span> of{' '}
            <span className="text-white font-semibold">{notifications.length}</span> notifications
          </p>
          {selectMode && (
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedNotifications.length === filteredNotifications.length && filteredNotifications.length > 0}
                  onChange={handleSelectAll}
                  className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-indigo-600 focus:ring-indigo-600"
                />
                <span className="text-sm text-gray-300">Select all</span>
              </label>
              <span className="text-sm text-gray-400">
                {selectedNotifications.length} selected
              </span>
            </div>
          )}
        </div>

        {/* Notifications List */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="space-y-4"
        >
          <AnimatePresence mode="popLayout">
            {filteredNotifications.length > 0 ? (
              filteredNotifications.map((notification, index) => (
                <motion.div
                  key={notification.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * 0.05 }}
                  className={`relative group bg-gray-800/50 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 ${
                    getNotificationColor(notification.type)
                  } ${!notification.read ? 'border-indigo-600/50' : 'border-gray-700/50'}`}
                >
                  <div className="p-6">
                    <div className="flex items-start space-x-4">
                      {/* Checkbox for select mode */}
                      {selectMode && (
                        <div className="pt-1">
                          <input
                            type="checkbox"
                            checked={selectedNotifications.includes(notification.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedNotifications([...selectedNotifications, notification.id]);
                              } else {
                                setSelectedNotifications(selectedNotifications.filter(id => id !== notification.id));
                              }
                            }}
                            className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-indigo-600 focus:ring-indigo-600"
                          />
                        </div>
                      )}

                      {/* Icon */}
                      <div className={`p-3 rounded-xl ${getNotificationBadge(notification.type)}`}>
                        {getNotificationIcon(notification.type)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className={`text-lg font-semibold ${
                              !notification.read ? 'text-white' : 'text-gray-300'
                            }`}>
                              {notification.message}
                            </h3>
                            <div className="flex items-center space-x-3 mt-2">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getNotificationBadge(notification.type)}`}>
                                {formatType(notification.type)}
                              </span>
                              <span className="flex items-center text-xs text-gray-500">
                                <FiCalendar className="mr-1" size={12} />
                                {format(new Date(notification.time), 'PPp')}
                              </span>
                              <span className="flex items-center text-xs text-gray-500">
                                <FiClock className="mr-1" size={12} />
                                {formatDistanceToNow(new Date(notification.time), { addSuffix: true })}
                              </span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            {!notification.read && (
                              <button
                                onClick={() => markAsRead(notification.id)}
                                className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                title="Mark as read"
                              >
                                <FiEye size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => removeNotification(notification.id)}
                              className="p-2 hover:bg-red-600/20 rounded-lg text-red-400 hover:text-red-300 transition-colors"
                              title="Delete"
                            >
                              <FiTrash2 size={16} />
                            </button>
                          </div>
                        </div>

                        {/* Details */}
                        {notification.details && Object.keys(notification.details).length > 0 && (
                          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                            {notification.details.jobTitle && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Job Title</p>
                                <p className="text-sm text-white truncate">{notification.details.jobTitle}</p>
                              </div>
                            )}
                            {notification.details.company && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Company</p>
                                <p className="text-sm text-white truncate">{notification.details.company}</p>
                              </div>
                            )}
                            {notification.details.score && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Match Score</p>
                                <p className={`text-sm font-semibold ${
                                  notification.details.score >= 80 ? 'text-green-400' : 'text-yellow-400'
                                }`}>
                                  {notification.details.score}%
                                </p>
                              </div>
                            )}
                            {notification.details.resumeTitle && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Resume</p>
                                <p className="text-sm text-white truncate">{notification.details.resumeTitle}</p>
                              </div>
                            )}
                            {notification.details.source && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Source</p>
                                <p className="text-sm text-white">{notification.details.source}</p>
                              </div>
                            )}
                            {notification.details.jobsFound && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Jobs Found</p>
                                <p className="text-sm text-white">{notification.details.jobsFound}</p>
                              </div>
                            )}
                            {notification.details.jobsAnalyzed && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Jobs Analyzed</p>
                                <p className="text-sm text-white">{notification.details.jobsAnalyzed}</p>
                              </div>
                            )}
                            {notification.details.templateName && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Template</p>
                                <p className="text-sm text-white truncate">{notification.details.templateName}</p>
                              </div>
                            )}
                            {notification.details.recipient && (
                              <div className="bg-gray-700/30 rounded-lg p-2">
                                <p className="text-xs text-gray-400">Recipient</p>
                                <p className="text-sm text-white truncate">{notification.details.recipient}</p>
                              </div>
                            )}
                            {notification.details.error && (
                              <div className="col-span-2 bg-red-600/10 rounded-lg p-2">
                                <p className="text-xs text-red-400">Error</p>
                                <p className="text-sm text-red-300 truncate">{notification.details.error}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Quick Actions */}
                        <div className="mt-4 flex items-center space-x-3">
                          {notification.details?.type === 'job_match' && (
                            <Link
                              to="/jobs"
                              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center space-x-1"
                              onClick={() => markAsRead(notification.id)}
                            >
                              <FiBriefcase size={12} />
                              <span>View Job Matches</span>
                            </Link>
                          )}
                          {notification.details?.type === 'resume_processed' && (
                            <Link
                              to="/resumes"
                              className="text-xs text-purple-400 hover:text-purple-300 flex items-center space-x-1"
                              onClick={() => markAsRead(notification.id)}
                            >
                              <FiFileText size={12} />
                              <span>View Resumes</span>
                            </Link>
                          )}
                          {notification.details?.type === 'email_sent' && (
                            <Link
                              to="/mailer?tab=logs"
                              className="text-xs text-pink-400 hover:text-pink-300 flex items-center space-x-1"
                              onClick={() => markAsRead(notification.id)}
                            >
                              <FiMail size={12} />
                              <span>View Email Logs</span>
                            </Link>
                          )}
                          {notification.details?.type === 'build_complete' && (
                            <Link
                              to="/mailer?tab=built"
                              className="text-xs text-green-400 hover:text-green-300 flex items-center space-x-1"
                              onClick={() => markAsRead(notification.id)}
                            >
                              <FiDownload size={12} />
                              <span>View Built Resumes</span>
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Unread indicator */}
                  {!notification.read && !selectMode && (
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-600" />
                  )}
                </motion.div>
              ))
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-16 bg-gray-800/30 rounded-2xl"
              >
                <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                  <FiBell className="w-8 h-8 text-gray-500" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">No notifications found</h3>
                <p className="text-gray-400">
                  {searchTerm || filterType !== 'all' || filterRead !== 'all'
                    ? 'Try adjusting your filters'
                    : "You don't have any notifications yet"}
                </p>
                {(searchTerm || filterType !== 'all' || filterRead !== 'all') && (
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setFilterType('all');
                      setFilterRead('all');
                    }}
                    className="mt-4 text-indigo-400 hover:text-indigo-300 text-sm"
                  >
                    Clear filters
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Bulk Actions Bar (mobile/sticky) */}
        {selectMode && selectedNotifications.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-gray-800 rounded-2xl shadow-2xl border border-gray-700 p-4 flex items-center space-x-4 z-50"
          >
            <span className="text-white font-medium">{selectedNotifications.length} selected</span>
            <div className="h-6 w-px bg-gray-700" />
            <button
              onClick={handleBulkMarkRead}
              className="flex items-center space-x-2 text-green-400 hover:text-green-300 transition-colors"
            >
              <FiCheck size={16} />
              <span>Mark read</span>
            </button>
            <button
              onClick={handleBulkDelete}
              className="flex items-center space-x-2 text-red-400 hover:text-red-300 transition-colors"
            >
              <FiTrash2 size={16} />
              <span>Delete</span>
            </button>
            <button
              onClick={() => setSelectMode(false)}
              className="flex items-center space-x-2 text-gray-400 hover:text-white transition-colors"
            >
              <FiX size={16} />
              <span>Cancel</span>
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default Notifications;