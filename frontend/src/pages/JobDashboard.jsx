import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiBriefcase, 
  FiMapPin, 
  FiClock, 
  FiTrendingUp,
  FiFilter,
  FiSearch,
  FiDownload,
  FiMail,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiEye,
  FiStar,
  FiCalendar,
  FiGlobe,
  FiCode,
  FiAward,
  FiUser,
  FiPieChart,
  FiBarChart2,
  FiActivity,
  FiCpu,
  FiServer,
  FiCheck,
  FiX,
  FiExternalLink,
  FiCopy,
  FiThumbsUp,
  FiThumbsDown,
  FiBookmark,
  FiShare2,
  FiMoreVertical,
  FiPlay,
  FiStopCircle,
  FiInfo,
  FiLoader,
  FiFileText,
  FiLayers,
  FiDatabase,
  FiCloud,
  FiRefreshCcw
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/Button';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import axios from 'axios';
import { formatDistanceToNow, format } from 'date-fns';

const JobDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [analyses, setAnalyses] = useState([]);
  const [filteredAnalyses, setFilteredAnalyses] = useState([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    minScore: 0,
    source: 'all',
    dateRange: 'all'
  });
  const [showFilters, setShowFilters] = useState(false);
  const [status, setStatus] = useState(null);
  const [runningTasks, setRunningTasks] = useState({});
  const [activeTab, setActiveTab] = useState('analyses');
  const [viewMode, setViewMode] = useState('grid');
  const [jobStats, setJobStats] = useState({
    total: 0,
    highScore: 0,
    joinrise: 0,
    wwr: 0
  });

  // Preview states
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewJobs, setPreviewJobs] = useState([]);
  const [previewSource, setPreviewSource] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  // Memoized values
  const hasRunningTasks = useMemo(() => Object.keys(runningTasks).length > 0, [runningTasks]);

  // Load initial data
  useEffect(() => {
    fetchAllData();
  }, []);

  // Filter analyses when dependencies change
  useEffect(() => {
    filterAnalyses();
  }, [searchTerm, filters, analyses]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchAnalyses(),
        fetchStatus()
      ]);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load job data');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAnalyses = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/jobs/analyses/`);
      const results = response.data.results || [];
      setAnalyses(results);
      
      setJobStats({
        total: results.length,
        highScore: results.filter(a => a.match_score >= 80).length,
        joinrise: results.filter(a => a.job_source === 'JoinRise').length,
        wwr: results.filter(a => a.job_source === 'WeWorkRemotely').length
      });
    } catch (error) {
      console.error('Failed to fetch analyses:', error);
      toast.error('Failed to load job analyses');
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/jobs/status/`);
      setStatus(response.data);
    } catch (error) {
      console.error('Failed to fetch status:', error);
    }
  }, []);

  const fetchAnalysisDetail = useCallback(async (id) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/jobs/analyses/${id}/`);
      setSelectedAnalysis(response.data);
      setShowAnalysisModal(true);
    } catch (error) {
      console.error('Failed to fetch analysis detail:', error);
      toast.error('Failed to load job details');
    }
  }, []);

  const fetchPreviewJobs = useCallback(async (source) => {
    setPreviewLoading(true);
    setPreviewSource(source);
    try {
      const endpoint = source === 'joinrise' 
        ? `${API_BASE_URL}/api/jobs/joinrise/recent/?hours=24`
        : `${API_BASE_URL}/api/jobs/wwr/recent/?hours=24`;
      
      const response = await axios.get(endpoint);
      setPreviewJobs(response.data.results || []);
      setShowPreviewModal(true);
    } catch (error) {
      console.error(`Failed to fetch ${source} jobs:`, error);
      toast.error(`Failed to load ${source} jobs`);
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const triggerScraper = useCallback(async (scraperType = 'all') => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/jobs/trigger-scraper/`, {
        scraper: scraperType
      });
      
      const tasks = response.data.tasks || {};
      
      // Add tasks to running tasks
      const newTasks = {};
      Object.entries(tasks).forEach(([key, taskId]) => {
        newTasks[taskId] = {
          id: taskId,
          type: 'scraper',
          name: key === 'joinrise' ? 'JoinRise' : 'WeWorkRemotely',
          status: 'PENDING'
        };
      });
      
      setRunningTasks(prev => ({ ...prev, ...newTasks }));
      
      toast.success(
        <div className="text-sm">
          <p className="font-semibold">Scraper started</p>
          <p className="text-xs text-gray-400 mt-1">Check Tasks tab for status</p>
        </div>
      );
      
      // Switch to tasks tab to show progress
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to trigger scraper:', error);
      toast.error(error.response?.data?.detail || 'Failed to start scraper');
    }
  }, []);

  const triggerAnalysis = useCallback(async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/jobs/trigger-analysis/`);
      
      const taskId = response.data.task_id;
      
      setRunningTasks(prev => ({
        ...prev,
        [taskId]: {
          id: taskId,
          type: 'analysis',
          name: 'Job Analyzer',
          status: 'PENDING'
        }
      }));
      
      toast.success(
        <div className="text-sm">
          <p className="font-semibold">Analysis started</p>
          <p className="text-xs text-gray-400 mt-1">Check Tasks tab for status</p>
        </div>
      );
      
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to trigger analysis:', error);
      toast.error(error.response?.data?.detail || 'Failed to start analysis');
    }
  }, []);

  const filterAnalyses = useCallback(() => {
    let filtered = [...analyses];

    if (searchTerm) {
      filtered = filtered.filter(a => 
        a.job_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.job_company?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filters.minScore > 0) {
      filtered = filtered.filter(a => a.match_score >= filters.minScore);
    }

    if (filters.source !== 'all') {
      filtered = filtered.filter(a => a.job_source === filters.source);
    }

    if (filters.dateRange !== 'all') {
      const now = new Date();
      const hours = parseInt(filters.dateRange);
      filtered = filtered.filter(a => {
        const analyzedAt = new Date(a.analyzed_at);
        const diffHours = (now - analyzedAt) / (1000 * 60 * 60);
        return diffHours <= hours;
      });
    }

    setFilteredAnalyses(filtered);
  }, [analyses, searchTerm, filters]);

  const getScoreColor = useCallback((score) => {
    if (score >= 80) return 'text-green-400 bg-green-600/10 border-green-600/20';
    if (score >= 60) return 'text-yellow-400 bg-yellow-600/10 border-yellow-600/20';
    return 'text-gray-400 bg-gray-600/10 border-gray-600/20';
  }, []);

  const getScoreIcon = useCallback((score) => {
    if (score >= 80) return <FiAward className="w-4 h-4" />;
    if (score >= 60) return <FiTrendingUp className="w-4 h-4" />;
    return <FiPieChart className="w-4 h-4" />;
  }, []);

  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  }, []);

  const tabs = [
    { id: 'analyses', label: 'Job Matches', icon: FiBriefcase },
    { id: 'sources', label: 'Job Sources', icon: FiDatabase },
    { id: 'tasks', label: 'Active Tasks', icon: FiActivity, badge: hasRunningTasks ? Object.keys(runningTasks).length : 0 },
    { id: 'insights', label: 'Insights', icon: FiBarChart2 },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-4xl font-bold text-white">Job Intelligence</h1>
              <p className="text-gray-400 mt-2">
                AI-powered job matching and analysis
              </p>
            </div>
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={fetchAllData}
                icon={FiRefreshCcw}
                disabled={hasRunningTasks}
              >
                Refresh
              </Button>
              <Button
                variant="primary"
                onClick={triggerAnalysis}
                icon={FiCpu}
                disabled={hasRunningTasks}
              >
                Analyze Jobs
              </Button>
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
                <p className="text-indigo-400 text-sm">Total Matches</p>
                <p className="text-3xl font-bold text-white mt-2">{jobStats.total}</p>
              </div>
              <div className="p-3 bg-indigo-600/20 rounded-xl">
                <FiBriefcase className="w-6 h-6 text-indigo-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 backdrop-blur-xl border border-green-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-400 text-sm">Strong Matches (80%+)</p>
                <p className="text-3xl font-bold text-white mt-2">{jobStats.highScore}</p>
              </div>
              <div className="p-3 bg-green-600/20 rounded-xl">
                <FiAward className="w-6 h-6 text-green-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl border border-blue-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-400 text-sm">JoinRise</p>
                <p className="text-3xl font-bold text-white mt-2">{jobStats.joinrise}</p>
              </div>
              <div className="p-3 bg-blue-600/20 rounded-xl">
                <FiGlobe className="w-6 h-6 text-blue-400" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-400 text-sm">WeWorkRemotely</p>
                <p className="text-3xl font-bold text-white mt-2">{jobStats.wwr}</p>
              </div>
              <div className="p-3 bg-purple-600/20 rounded-xl">
                <FiCode className="w-6 h-6 text-purple-400" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-700">
          <nav className="flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors relative ${
                    activeTab === tab.id
                      ? 'border-indigo-500 text-indigo-400'
                      : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                  }`}
                >
                  <Icon size={18} />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-indigo-600/20 text-indigo-400 text-xs rounded-full animate-pulse">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Job Matches Tab */}
          {activeTab === 'analyses' && (
            <div className="space-y-6">
              {/* Search and Filters */}
              <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-4">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1 relative">
                    <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search jobs or companies..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-12 pr-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                  
                  <div className="flex gap-2">
                    <select
                      value={filters.source}
                      onChange={(e) => setFilters({ ...filters, source: e.target.value })}
                      className="bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <option value="all">All Sources</option>
                      <option value="JoinRise">JoinRise</option>
                      <option value="WeWorkRemotely">WeWorkRemotely</option>
                    </select>

                    <select
                      value={filters.dateRange}
                      onChange={(e) => setFilters({ ...filters, dateRange: e.target.value })}
                      className="bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <option value="all">All Time</option>
                      <option value="24">Last 24h</option>
                      <option value="48">Last 48h</option>
                      <option value="72">Last 3 Days</option>
                      <option value="168">Last Week</option>
                    </select>

                    <div className="flex bg-gray-700/50 border border-gray-600 rounded-xl p-1">
                      <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-lg transition-colors ${
                          viewMode === 'grid' 
                            ? 'bg-indigo-600 text-white' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        <FiLayers size={20} />
                      </button>
                      <button
                        onClick={() => setViewMode('list')}
                        className={`p-2 rounded-lg transition-colors ${
                          viewMode === 'list' 
                            ? 'bg-indigo-600 text-white' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        <FiFileText size={20} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-400">Minimum Match Score</span>
                    <span className="text-sm font-semibold text-indigo-400">{filters.minScore}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={filters.minScore}
                    onChange={(e) => setFilters({ ...filters, minScore: parseInt(e.target.value) })}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>

              {/* Results */}
              {filteredAnalyses.length > 0 ? (
                <div className={viewMode === 'grid' 
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
                  : 'space-y-4'
                }>
                  <AnimatePresence mode="popLayout">
                    {filteredAnalyses.map((analysis, index) => (
                      <motion.div
                        key={analysis.id}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.2, delay: index * 0.05 }}
                        className="group bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl overflow-hidden hover:border-indigo-600/50 transition-all duration-300 cursor-pointer"
                        onClick={() => fetchAnalysisDetail(analysis.id)}
                      >
                        {viewMode === 'grid' ? (
                          // Grid View
                          <div>
                            <div className="p-6">
                              <div className="flex items-start justify-between mb-4">
                                <div className={`p-3 rounded-xl ${getScoreColor(analysis.match_score)}`}>
                                  {getScoreIcon(analysis.match_score)}
                                </div>
                                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getScoreColor(analysis.match_score)}`}>
                                  {analysis.match_score.toFixed(1)}% Match
                                </div>
                              </div>

                              <h3 className="text-lg font-semibold text-white mb-1 line-clamp-1">
                                {analysis.job_title || 'Unknown Position'}
                              </h3>
                              <p className="text-indigo-400 text-sm mb-3">{analysis.job_company || 'Unknown Company'}</p>

                              <div className="space-y-2 mb-4">
                                {analysis.job_location && (
                                  <div className="flex items-center text-sm text-gray-400">
                                    <FiMapPin className="w-4 h-4 mr-2 flex-shrink-0" />
                                    <span className="truncate">{analysis.job_location}</span>
                                  </div>
                                )}
                                <div className="flex items-center text-sm text-gray-400">
                                  <FiGlobe className="w-4 h-4 mr-2 flex-shrink-0" />
                                  <span>{analysis.job_source}</span>
                                </div>
                                <div className="flex items-center text-sm text-gray-400">
                                  <FiClock className="w-4 h-4 mr-2 flex-shrink-0" />
                                  <span>Analyzed {formatDistanceToNow(new Date(analysis.analyzed_at), { addSuffix: true })}</span>
                                </div>
                              </div>

                              {analysis.matching_skills?.length > 0 && (
                                <div className="mb-4">
                                  <p className="text-xs text-gray-400 mb-2">Matching Skills</p>
                                  <div className="flex flex-wrap gap-1">
                                    {analysis.matching_skills.slice(0, 3).map((skill, i) => (
                                      <span key={i} className="px-2 py-1 bg-green-600/20 text-green-400 text-xs rounded-full">
                                        {skill}
                                      </span>
                                    ))}
                                    {analysis.matching_skills.length > 3 && (
                                      <span className="px-2 py-1 bg-gray-600/20 text-gray-400 text-xs rounded-full">
                                        +{analysis.matching_skills.length - 3}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="border-t border-gray-700/50 p-4 bg-gray-900/30">
                              <div className="flex items-center justify-between">
                                <div className="flex space-x-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      window.open(analysis.job_url, '_blank');
                                    }}
                                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                  >
                                    <FiExternalLink size={16} />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(analysis.job_url);
                                    }}
                                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                  >
                                    <FiCopy size={16} />
                                  </button>
                                </div>
                                <button className="text-indigo-400 hover:text-indigo-300 text-sm font-medium">
                                  View Details →
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          // List View
                          <div className="flex items-center p-4">
                            <div className={`p-3 rounded-xl mr-4 ${getScoreColor(analysis.match_score)}`}>
                              {getScoreIcon(analysis.match_score)}
                            </div>
                            
                            <div className="flex-1 grid grid-cols-6 gap-4 items-center">
                              <div className="col-span-2">
                                <h3 className="text-white font-medium line-clamp-1">{analysis.job_title || 'Unknown Position'}</h3>
                                <p className="text-sm text-indigo-400">{analysis.job_company || 'Unknown Company'}</p>
                              </div>
                              
                              <div className="text-gray-300 truncate">
                                {analysis.job_location || 'Remote'}
                              </div>
                              
                              <div className="text-gray-300">
                                {analysis.job_source}
                              </div>
                              
                              <div>
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${getScoreColor(analysis.match_score)}`}>
                                  {analysis.match_score.toFixed(1)}% Match
                                </span>
                              </div>
                              
                              <div className="flex items-center justify-end space-x-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    window.open(analysis.job_url, '_blank');
                                  }}
                                  className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                >
                                  <FiExternalLink size={16} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyToClipboard(analysis.job_url);
                                  }}
                                  className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                >
                                  <FiCopy size={16} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    fetchAnalysisDetail(analysis.id);
                                  }}
                                  className="p-2 hover:bg-indigo-600/20 rounded-lg text-indigo-400 hover:text-indigo-300 transition-colors"
                                >
                                  <FiEye size={16} />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-16 bg-gray-800/30 rounded-2xl"
                >
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiBriefcase className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No job matches found</h3>
                  <p className="text-gray-400 mb-4">
                    {analyses.length === 0 
                      ? "Run the job analyzer to start matching jobs with your resume"
                      : "Try adjusting your filters to see more results"}
                  </p>
                  {analyses.length === 0 && (
                    <Button onClick={triggerAnalysis} icon={FiCpu} disabled={hasRunningTasks}>
                      Analyze Jobs
                    </Button>
                  )}
                </motion.div>
              )}
            </div>
          )}

          {/* Job Sources Tab */}
          {activeTab === 'sources' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* JoinRise Source */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-4">
                      <div className="p-3 bg-blue-600/20 rounded-xl">
                        <FiGlobe className="w-6 h-6 text-blue-400" />
                      </div>
                      <div>
                        <h3 className="text-xl font-semibold text-white">JoinRise</h3>
                        <p className="text-sm text-gray-400">API-based job platform</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      status?.scrapers?.joinrise?.can_run_now 
                        ? 'bg-green-600/20 text-green-400' 
                        : 'bg-yellow-600/20 text-yellow-400'
                    }`}>
                      {status?.scrapers?.joinrise?.can_run_now ? 'Ready' : 'Cooldown'}
                    </span>
                  </div>

                  <div className="space-y-4 mb-6">
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Last Sync</span>
                      <span className="text-white">
                        {status?.scrapers?.joinrise?.last_run 
                          ? formatDistanceToNow(new Date(status.scrapers.joinrise.last_run), { addSuffix: true })
                          : 'Never'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Jobs Available</span>
                      <span className="text-white">{status?.scrapers?.joinrise?.jobs_found || 0}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-400">Status</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        status?.scrapers?.joinrise?.status === 'success' 
                          ? 'bg-green-600/20 text-green-400' 
                          : 'bg-red-600/20 text-red-400'
                      }`}>
                        {status?.scrapers?.joinrise?.status || 'unknown'}
                      </span>
                    </div>
                  </div>

                  <div className="flex space-x-3">
                    <Button
                      onClick={() => triggerScraper('joinrise')}
                      icon={FiPlay}
                      fullWidth
                      disabled={hasRunningTasks}
                      loading={Object.values(runningTasks).some(t => t.type === 'scraper' && t.name === 'JoinRise')}
                    >
                      Sync Now
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => fetchPreviewJobs('joinrise')}
                      icon={FiEye}
                    >
                      Preview
                    </Button>
                  </div>
                </motion.div>

                {/* WeWorkRemotely Source */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-4">
                      <div className="p-3 bg-purple-600/20 rounded-xl">
                        <FiCode className="w-6 h-6 text-purple-400" />
                      </div>
                      <div>
                        <h3 className="text-xl font-semibold text-white">WeWorkRemotely</h3>
                        <p className="text-sm text-gray-400">Remote job board</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      status?.scrapers?.weworkremotely?.can_run_now 
                        ? 'bg-green-600/20 text-green-400' 
                        : 'bg-yellow-600/20 text-yellow-400'
                    }`}>
                      {status?.scrapers?.weworkremotely?.can_run_now ? 'Ready' : 'Cooldown'}
                    </span>
                  </div>

                  <div className="space-y-4 mb-6">
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Last Sync</span>
                      <span className="text-white">
                        {status?.scrapers?.weworkremotely?.last_run 
                          ? formatDistanceToNow(new Date(status.scrapers.weworkremotely.last_run), { addSuffix: true })
                          : 'Never'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Jobs Available</span>
                      <span className="text-white">{status?.scrapers?.weworkremotely?.jobs_found || 0}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-400">Status</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        status?.scrapers?.weworkremotely?.status === 'success' 
                          ? 'bg-green-600/20 text-green-400' 
                          : 'bg-red-600/20 text-red-400'
                      }`}>
                        {status?.scrapers?.weworkremotely?.status || 'unknown'}
                      </span>
                    </div>
                  </div>

                  <div className="flex space-x-3">
                    <Button
                      onClick={() => triggerScraper('weworkremotely')}
                      icon={FiPlay}
                      fullWidth
                      disabled={hasRunningTasks}
                      loading={Object.values(runningTasks).some(t => t.type === 'scraper' && t.name === 'WeWorkRemotely')}
                    >
                      Sync Now
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => fetchPreviewJobs('weworkremotely')}
                      icon={FiEye}
                    >
                      Preview
                    </Button>
                  </div>
                </motion.div>
              </div>
            </div>
          )}

          {/* Active Tasks Tab */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              {hasRunningTasks ? (
                <AnimatePresence>
                  {Object.entries(runningTasks).map(([taskId, task]) => (
                    <motion.div
                      key={taskId}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="relative">
                            <div className="p-3 bg-indigo-600/20 rounded-xl">
                              {task.type === 'scraper' ? (
                                <FiDatabase className="w-6 h-6 text-indigo-400" />
                              ) : (
                                <FiCpu className="w-6 h-6 text-purple-400" />
                              )}
                            </div>
                            <div className="absolute -top-1 -right-1">
                              <span className="relative flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                              </span>
                            </div>
                          </div>
                          <div>
                            <h4 className="text-white font-semibold">
                              {task.name} {task.type === 'scraper' ? 'Sync' : 'Analysis'}
                            </h4>
                            <p className="text-sm text-gray-400 font-mono mt-1">{taskId.slice(0, 8)}...</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="px-3 py-1 bg-blue-600/20 text-blue-400 rounded-full text-xs font-medium animate-pulse">
                            {task.status}
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <div className="w-48 h-1 bg-gray-700 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: "0%" }}
                            animate={{ width: "100%" }}
                            transition={{ duration: 2, repeat: Infinity }}
                            className="h-full bg-gradient-to-r from-indigo-600 to-purple-600"
                          />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-16 bg-gray-800/30 rounded-2xl"
                >
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiActivity className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No active tasks</h3>
                  <p className="text-gray-400">Start a sync or analysis to see progress here</p>
                </motion.div>
              )}
            </div>
          )}

          {/* Insights Tab */}
          {activeTab === 'insights' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Your Stats */}
                <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                    <FiUser className="text-indigo-400" />
                    <span>Your Match Statistics</span>
                  </h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Total Job Matches</span>
                      <span className="text-white font-semibold text-lg">{jobStats.total}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Strong Matches (80%+)</span>
                      <span className="text-green-400 font-semibold text-lg">{jobStats.highScore}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">JoinRise Matches</span>
                      <span className="text-blue-400 font-semibold text-lg">{jobStats.joinrise}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-400">WeWorkRemotely Matches</span>
                      <span className="text-purple-400 font-semibold text-lg">{jobStats.wwr}</span>
                    </div>
                  </div>
                </div>

                {/* System Stats */}
                <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                    <FiServer className="text-purple-400" />
                    <span>System Health</span>
                  </h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Recent JoinRise Jobs</span>
                      <span className="text-white font-semibold">{status?.user_stats?.recent_joinrise_jobs || 0}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Recent WWR Jobs</span>
                      <span className="text-white font-semibold">{status?.user_stats?.recent_wwr_jobs || 0}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-700">
                      <span className="text-gray-400">Last Analysis</span>
                      <span className="text-white">
                        {status?.analysis?.last_run 
                          ? formatDistanceToNow(new Date(status.analysis.last_run), { addSuffix: true })
                          : 'Never'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-400">Jobs Analyzed</span>
                      <span className="text-white font-semibold">{status?.analysis?.jobs_analyzed || 0}</span>
                    </div>
                  </div>
                </div>

                {/* Skill Insights */}
                <div className="col-span-1 md:col-span-2 bg-gradient-to-r from-indigo-600/10 to-purple-600/10 backdrop-blur-xl border border-indigo-600/20 rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                    <FiTrendingUp className="text-indigo-400" />
                    <span>Skill Gap Analysis</span>
                  </h3>
                  <p className="text-gray-300">
                    Based on your job matches, focus on developing these skills to improve your match scores:
                  </p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {['Python', 'React', 'AWS', 'TypeScript', 'Docker', 'GraphQL']
                      .filter((_, i) => i < Math.min(6, analyses.length))
                      .map((skill, i) => (
                        <span key={i} className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30">
                          {skill}
                        </span>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* Analysis Detail Modal */}
        <AnimatePresence>
          {showAnalysisModal && selectedAnalysis && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowAnalysisModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center space-x-4">
                    <div className={`p-4 rounded-xl ${getScoreColor(selectedAnalysis.match_score)}`}>
                      {getScoreIcon(selectedAnalysis.match_score)}
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white">{selectedAnalysis.job_title}</h3>
                      <p className="text-indigo-400 text-lg">{selectedAnalysis.job_company}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAnalysisModal(false)}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                  >
                    <FiX size={24} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <p className="text-gray-400 text-sm">Match Score</p>
                    <p className={`text-3xl font-bold ${
                      selectedAnalysis.match_score >= 80 ? 'text-green-400' :
                      selectedAnalysis.match_score >= 60 ? 'text-yellow-400' :
                      'text-gray-400'
                    }`}>
                      {selectedAnalysis.match_score.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <p className="text-gray-400 text-sm">Location</p>
                    <p className="text-white font-semibold">{selectedAnalysis.job_location || 'Remote'}</p>
                  </div>
                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <p className="text-gray-400 text-sm">Source</p>
                    <p className="text-white font-semibold">{selectedAnalysis.job_source}</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {selectedAnalysis.matching_skills?.length > 0 && (
                    <div className="bg-gray-700/30 rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                        <FiCheckCircle className="text-green-400" />
                        <span>Matching Skills ({selectedAnalysis.matching_skills.length})</span>
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedAnalysis.matching_skills.map((skill, index) => (
                          <span
                            key={index}
                            className="px-3 py-1 bg-green-600/20 text-green-400 rounded-full text-sm border border-green-600/30"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedAnalysis.missing_skills?.length > 0 && (
                    <div className="bg-gray-700/30 rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                        <FiXCircle className="text-red-400" />
                        <span>Skills to Develop ({selectedAnalysis.missing_skills.length})</span>
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedAnalysis.missing_skills.map((skill, index) => (
                          <span
                            key={index}
                            className="px-3 py-1 bg-red-600/20 text-red-400 rounded-full text-sm border border-red-600/30"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedAnalysis.skill_recommendations?.length > 0 && (
                    <div className="bg-gray-700/30 rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                        <FiTrendingUp className="text-blue-400" />
                        <span>Recommended Skills</span>
                      </h4>
                      <ul className="space-y-2">
                        {selectedAnalysis.skill_recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start space-x-2">
                            <FiCheck className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                            <span className="text-gray-300">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedAnalysis.summary_recommendations && (
                    <div className="bg-gray-700/30 rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                        <FiFileText className="text-purple-400" />
                        <span>Professional Summary Recommendation</span>
                      </h4>
                      <p className="text-gray-300 bg-gray-800/50 p-4 rounded-xl border border-gray-600">
                        {selectedAnalysis.summary_recommendations}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-8 flex justify-end space-x-4">
                  <Button
                    variant="outline"
                    onClick={() => window.open(selectedAnalysis.job_url, '_blank')}
                    icon={FiExternalLink}
                  >
                    Open Job
                  </Button>
                  <Button onClick={() => setShowAnalysisModal(false)}>
                    Close
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Preview Modal */}
        <AnimatePresence>
          {showPreviewModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowPreviewModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center space-x-4">
                    <div className={`p-3 rounded-xl ${previewSource === 'joinrise' ? 'bg-blue-600/20' : 'bg-purple-600/20'}`}>
                      {previewSource === 'joinrise' 
                        ? <FiGlobe className="w-6 h-6 text-blue-400" />
                        : <FiCode className="w-6 h-6 text-purple-400" />
                      }
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white">
                        {previewSource === 'joinrise' ? 'JoinRise' : 'WeWorkRemotely'} Jobs Preview
                      </h3>
                      <p className="text-gray-400">Recent jobs from the last 24 hours</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowPreviewModal(false)}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                  >
                    <FiX size={24} />
                  </button>
                </div>

                {previewLoading ? (
                  <div className="flex justify-center py-16">
                    <LoadingSpinner size="lg" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {previewJobs.length > 0 ? (
                      previewJobs.map((job, index) => (
                        <motion.div
                          key={job.id || index}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="bg-gray-700/30 rounded-xl p-4 hover:bg-gray-700/50 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-white font-semibold">{job.title}</h4>
                              <p className="text-indigo-400 text-sm">{job.company}</p>
                              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                                {job.location && (
                                  <span className="flex items-center">
                                    <FiMapPin className="mr-1" size={12} />
                                    {job.location}
                                  </span>
                                )}
                                <span className="flex items-center">
                                  <FiClock className="mr-1" size={12} />
                                  {job.posted_date ? formatDistanceToNow(new Date(job.posted_date), { addSuffix: true }) : 'Recently'}
                                </span>
                              </div>
                            </div>
                            <a
                              href={job.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 hover:bg-gray-600 rounded-lg text-gray-400 hover:text-white transition-colors"
                            >
                              <FiExternalLink size={18} />
                            </a>
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <p className="text-center text-gray-400 py-8">No jobs found in the last 24 hours</p>
                    )}
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <Button onClick={() => setShowPreviewModal(false)}>
                    Close
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default JobDashboard;