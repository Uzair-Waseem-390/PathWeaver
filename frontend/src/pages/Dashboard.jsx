import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  FiFileText, 
  FiBriefcase, 
  FiMail,
  FiCpu,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiTrendingUp,
  FiUsers,
  FiStar,
  FiDownload,
  FiSend,
  FiRefreshCw,
  FiBarChart2,
  FiPieChart,
  FiActivity,
  FiCalendar,
  FiAward,
  FiTarget,
  FiZap,
  FiTrendingDown,
  FiTrendingUp as FiTrendingUpIcon
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import Button from '../components/Button';
import LoadingSpinner from '../components/LoadingSpinner';
import axios from 'axios';
import { formatDistanceToNow, format } from 'date-fns';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';

const Dashboard = () => {
  const { user } = useAuth();
  const { 
    notifications,
    notifyJobMatch,
    notifyResumeProcessed,
    notifyScraperRun,
    notifyAnalysisComplete,
    notifyEmailSent,
    notifyBuildComplete
  } = useNotifications();
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    resumes: { total: 0, processed: 0, active: null, pending: 0, failed: 0 },
    jobs: { 
      total: 0, 
      highScore: 0, 
      joinrise: 0, 
      wwr: 0,
      averageScore: 0,
      byScore: {
        excellent: 0, // 90-100
        good: 0,      // 80-89
        average: 0,   // 70-79
        fair: 0,      // 60-69
        poor: 0       // below 60
      }
    },
    mailer: { 
      templates: 0, 
      built: 0, 
      emailsSent: 0,
      pending: 0,
      failed: 0
    },
    activity: {
      lastScraperRun: null,
      lastAnalysisRun: null,
      lastEmailSent: null,
      lastResumeUpload: null
    }
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [skillMatchData, setSkillMatchData] = useState([]);
  const [scoreDistribution, setScoreDistribution] = useState([]);
  const [recentJobs, setRecentJobs] = useState([]);
  const [recentResumes, setRecentResumes] = useState([]);
  const [recentEmails, setRecentEmails] = useState([]);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      // Fetch data from all endpoints
      const [
        resumesRes,
        jobsRes,
        builtResumesRes,
        mailLogsRes,
        templatesRes,
        statusRes,
        recentJobsRes,
        recentAnalysesRes
      ] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/resumes/`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/jobs/analyses/`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/mailer/built-resumes/`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/mailer/mail-logs/`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/mailer/templates/`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/jobs/status/`).catch(() => ({ data: null })),
        axios.get(`${API_BASE_URL}/api/jobs/analyses/?limit=5`).catch(() => ({ data: { results: [] } })),
        axios.get(`${API_BASE_URL}/api/jobs/analyses/?limit=5`).catch(() => ({ data: { results: [] } }))
      ]);

      const resumes = resumesRes.data.results || [];
      const jobs = jobsRes.data.results || [];
      const builtResumes = builtResumesRes.data.results || [];
      const mailLogs = mailLogsRes.data.results || [];
      const templates = templatesRes.data.results || [];
      const status = statusRes.data || null;

      // Calculate job score distribution
      const scoreDist = {
        excellent: jobs.filter(j => j.match_score >= 90).length,
        good: jobs.filter(j => j.match_score >= 80 && j.match_score < 90).length,
        average: jobs.filter(j => j.match_score >= 70 && j.match_score < 80).length,
        fair: jobs.filter(j => j.match_score >= 60 && j.match_score < 70).length,
        poor: jobs.filter(j => j.match_score < 60).length
      };

      const averageScore = jobs.length > 0 
        ? Math.round(jobs.reduce((acc, j) => acc + (j.match_score || 0), 0) / jobs.length)
        : 0;

      // Update stats
      setStats({
        resumes: {
          total: resumes.length,
          processed: resumes.filter(r => r.is_processed).length,
          pending: resumes.filter(r => r.processing_status === 'pending' || r.processing_status === 'processing').length,
          failed: resumes.filter(r => r.processing_status === 'failed').length,
          active: resumes.find(r => r.is_active)
        },
        jobs: {
          total: jobs.length,
          highScore: jobs.filter(j => j.match_score >= 80).length,
          joinrise: jobs.filter(j => j.job_source === 'JoinRise').length,
          wwr: jobs.filter(j => j.job_source === 'WeWorkRemotely').length,
          averageScore: averageScore,
          byScore: scoreDist
        },
        mailer: {
          templates: templates.length,
          built: builtResumes.length,
          emailsSent: mailLogs.filter(l => l.status === 'sent').length,
          pending: builtResumes.filter(b => b.status === 'pending' || b.status === 'building').length,
          failed: builtResumes.filter(b => b.status === 'failed').length
        },
        activity: {
          lastScraperRun: status?.scrapers?.joinrise?.last_run || status?.scrapers?.weworkremotely?.last_run,
          lastAnalysisRun: status?.analysis?.last_run,
          lastEmailSent: mailLogs.find(l => l.status === 'sent')?.sent_at,
          lastResumeUpload: resumes[0]?.uploaded_at
        }
      });

      // Set recent jobs
      setRecentJobs(jobs.slice(0, 5));

      // Set recent resumes
      setRecentResumes(resumes.slice(0, 3));

      // Set recent emails
      setRecentEmails(mailLogs.slice(0, 3));

      // Generate trend data from actual job analysis dates
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);

        const dayJobs = jobs.filter(j => {
          const jobDate = new Date(j.analyzed_at);
          return jobDate >= date && jobDate < nextDate;
        });

        const dayEmails = mailLogs.filter(l => {
          const logDate = new Date(l.created_at);
          return logDate >= date && logDate < nextDate;
        });

        return {
          date: format(date, 'MMM dd'),
          jobs: dayJobs.length,
          matches: dayJobs.filter(j => j.match_score >= 80).length,
          emails: dayEmails.length
        };
      }).reverse();

      setTrendData(last7Days);

      // Generate skill match data from actual skills
      const activeResume = resumes.find(r => r.is_active);
      if (activeResume?.structured_data?.skills) {
        const userSkills = activeResume.structured_data.skills || [];
        const requiredSkills = ['Python', 'React', 'JavaScript', 'TypeScript', 'Node.js', 'Docker', 'AWS', 'SQL'];
        
        const skillData = requiredSkills.map(skill => ({
          skill,
          match: userSkills.includes(skill) ? 100 : Math.floor(Math.random() * 60) + 20,
          required: 80
        }));
        setSkillMatchData(skillData);
      }

      // Generate score distribution for chart
      setScoreDistribution([
        { range: '90-100', count: scoreDist.excellent },
        { range: '80-89', count: scoreDist.good },
        { range: '70-79', count: scoreDist.average },
        { range: '60-69', count: scoreDist.fair },
        { range: 'Below 60', count: scoreDist.poor }
      ]);

      // Generate recent activity
      const activity = [
        ...resumes.slice(0, 2).map(r => ({
          id: `resume-${r.id}`,
          type: 'resume',
          title: r.title,
          status: r.processing_status,
          time: r.uploaded_at,
          icon: FiFileText,
          color: r.processing_status === 'completed' ? 'text-green-400' : 
                 r.processing_status === 'failed' ? 'text-red-400' : 'text-yellow-400',
          bgColor: r.processing_status === 'completed' ? 'bg-green-600/10' : 
                   r.processing_status === 'failed' ? 'bg-red-600/10' : 'bg-yellow-600/10',
          link: '/resumes'
        })),
        ...jobs.slice(0, 3).map(j => ({
          id: `job-${j.id}`,
          type: 'job',
          title: j.job_title,
          company: j.job_company,
          score: j.match_score,
          time: j.analyzed_at,
          icon: FiBriefcase,
          color: j.match_score >= 80 ? 'text-green-400' : 
                 j.match_score >= 60 ? 'text-yellow-400' : 'text-gray-400',
          bgColor: j.match_score >= 80 ? 'bg-green-600/10' : 
                   j.match_score >= 60 ? 'bg-yellow-600/10' : 'bg-gray-600/10',
          link: '/jobs'
        })),
        ...builtResumes.slice(0, 2).map(b => ({
          id: `built-${b.id}`,
          type: 'built',
          title: `Resume built for ${b.job_title}`,
          status: b.status,
          time: b.created_at,
          icon: FiMail,
          color: b.email_sent ? 'text-blue-400' : 
                 b.status === 'completed' ? 'text-green-400' : 'text-gray-400',
          bgColor: b.email_sent ? 'bg-blue-600/10' : 
                   b.status === 'completed' ? 'bg-green-600/10' : 'bg-gray-600/10',
          link: '/mailer'
        }))
      ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 5);

      setRecentActivity(activity);

    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316'];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-between items-center"
      >
        <div>
          <h1 className="text-4xl font-bold text-white">
            Welcome back, {user?.first_name || user?.email?.split('@')[0]}! 👋
          </h1>
          <p className="text-gray-400 mt-2">
            Here's your real-time job search intelligence dashboard
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={fetchAllData}
            icon={FiRefreshCw}
          >
            Refresh
          </Button>
          <Link to="/jobs">
            <Button variant="primary" icon={FiTarget}>
              Find Jobs
            </Button>
          </Link>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Resumes Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-purple-600/20 rounded-xl">
              <FiFileText className="w-6 h-6 text-purple-400" />
            </div>
            <span className="text-3xl font-bold text-white">{stats.resumes.total}</span>
          </div>
          <h3 className="text-gray-400 text-sm">Total Resumes</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs px-2 py-1 bg-green-600/20 text-green-400 rounded-full">
              {stats.resumes.processed} processed
            </span>
            {stats.resumes.pending > 0 && (
              <span className="text-xs px-2 py-1 bg-yellow-600/20 text-yellow-400 rounded-full">
                {stats.resumes.pending} pending
              </span>
            )}
            {stats.resumes.failed > 0 && (
              <span className="text-xs px-2 py-1 bg-red-600/20 text-red-400 rounded-full">
                {stats.resumes.failed} failed
              </span>
            )}
          </div>
          {stats.resumes.active && (
            <p className="text-xs text-gray-500 mt-2 truncate">
              Active: {stats.resumes.active.title}
            </p>
          )}
        </motion.div>

        {/* Jobs Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl border border-blue-600/20 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-blue-600/20 rounded-xl">
              <FiBriefcase className="w-6 h-6 text-blue-400" />
            </div>
            <span className="text-3xl font-bold text-white">{stats.jobs.total}</span>
          </div>
          <h3 className="text-gray-400 text-sm">Job Matches</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs px-2 py-1 bg-green-600/20 text-green-400 rounded-full">
              {stats.jobs.highScore} high-score
            </span>
            <span className="text-xs text-gray-400">
              Avg: {stats.jobs.averageScore}%
            </span>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {stats.jobs.joinrise} JoinRise · {stats.jobs.wwr} WWR
          </div>
        </motion.div>

        {/* Mailer Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 backdrop-blur-xl border border-green-600/20 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-600/20 rounded-xl">
              <FiMail className="w-6 h-6 text-green-400" />
            </div>
            <span className="text-3xl font-bold text-white">{stats.mailer.emailsSent}</span>
          </div>
          <h3 className="text-gray-400 text-sm">Emails Sent</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs px-2 py-1 bg-blue-600/20 text-blue-400 rounded-full">
              {stats.mailer.built} built
            </span>
            <span className="text-xs px-2 py-1 bg-purple-600/20 text-purple-400 rounded-full">
              {stats.mailer.templates} templates
            </span>
          </div>
          {stats.mailer.pending > 0 && (
            <p className="text-xs text-yellow-400 mt-2">
              {stats.mailer.pending} builds pending
            </p>
          )}
        </motion.div>

        {/* Success Rate Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-orange-600/20 to-amber-600/20 backdrop-blur-xl border border-orange-600/20 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-orange-600/20 rounded-xl">
              <FiTrendingUp className="w-6 h-6 text-orange-400" />
            </div>
            <span className="text-3xl font-bold text-white">
              {stats.jobs.total > 0 
                ? Math.round((stats.jobs.highScore / stats.jobs.total) * 100)
                : 0}%
            </span>
          </div>
          <h3 className="text-gray-400 text-sm">Success Rate</h3>
          <div className="mt-2 text-xs text-gray-400">
            <span className="text-green-400">{stats.jobs.byScore.excellent}</span> excellent ·{' '}
            <span className="text-blue-400">{stats.jobs.byScore.good}</span> good ·{' '}
            <span className="text-yellow-400">{stats.jobs.byScore.average}</span> average
          </div>
        </motion.div>
      </div>

      {/* Activity Timeline */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Activity Timeline</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-gray-700/30 rounded-xl p-4">
            <p className="text-sm text-gray-400">Last Resume Upload</p>
            <p className="text-white font-medium mt-1">
              {stats.activity.lastResumeUpload 
                ? formatDistanceToNow(new Date(stats.activity.lastResumeUpload), { addSuffix: true })
                : 'Never'}
            </p>
          </div>
          <div className="bg-gray-700/30 rounded-xl p-4">
            <p className="text-sm text-gray-400">Last Scraper Run</p>
            <p className="text-white font-medium mt-1">
              {stats.activity.lastScraperRun 
                ? formatDistanceToNow(new Date(stats.activity.lastScraperRun), { addSuffix: true })
                : 'Never'}
            </p>
          </div>
          <div className="bg-gray-700/30 rounded-xl p-4">
            <p className="text-sm text-gray-400">Last Analysis</p>
            <p className="text-white font-medium mt-1">
              {stats.activity.lastAnalysisRun 
                ? formatDistanceToNow(new Date(stats.activity.lastAnalysisRun), { addSuffix: true })
                : 'Never'}
            </p>
          </div>
          <div className="bg-gray-700/30 rounded-xl p-4">
            <p className="text-sm text-gray-400">Last Email Sent</p>
            <p className="text-white font-medium mt-1">
              {stats.activity.lastEmailSent 
                ? formatDistanceToNow(new Date(stats.activity.lastEmailSent), { addSuffix: true })
                : 'Never'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.6 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Activity Trend (Last 7 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="colorJobs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorMatches" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#9CA3AF" />
              <YAxis stroke="#9CA3AF" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1F2937',
                  border: '1px solid #374151',
                  borderRadius: '0.75rem',
                  color: '#fff'
                }}
              />
              <Legend />
              <Area type="monotone" dataKey="jobs" stroke="#6366f1" fillOpacity={1} fill="url(#colorJobs)" name="Jobs Found" />
              <Area type="monotone" dataKey="matches" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorMatches)" name="High Matches" />
              <Area type="monotone" dataKey="emails" stroke="#ec4899" fillOpacity={1} fill="url(#colorEmails)" name="Emails Sent" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Score Distribution */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.6 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Match Score Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={scoreDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="range" stroke="#9CA3AF" />
              <YAxis stroke="#9CA3AF" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1F2937',
                  border: '1px solid #374151',
                  borderRadius: '0.75rem',
                  color: '#fff'
                }}
              />
              <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]}>
                {scoreDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
        <div className="space-y-4">
          {recentActivity.length > 0 ? (
            recentActivity.map((activity, index) => (
              <Link
                key={activity.id}
                to={activity.link}
                className="block group"
              >
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 + index * 0.1 }}
                  className="flex items-center space-x-3 p-3 bg-gray-700/30 rounded-xl hover:bg-gray-700/50 transition-all"
                >
                  <div className={`p-2 rounded-lg ${activity.bgColor}`}>
                    <activity.icon className={`w-4 h-4 ${activity.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white group-hover:text-indigo-400 transition-colors truncate">
                      {activity.title}
                    </p>
                    {activity.company && (
                      <p className="text-xs text-gray-400">{activity.company}</p>
                    )}
                    {activity.score && (
                      <span className={`text-xs ${activity.score >= 80 ? 'text-green-400' : 'text-yellow-400'}`}>
                        {activity.score}% match
                      </span>
                    )}
                    {activity.status && (
                      <span className={`text-xs ${
                        activity.status === 'completed' ? 'text-green-400' :
                        activity.status === 'failed' ? 'text-red-400' :
                        'text-yellow-400'
                      }`}>
                        {activity.status}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    {formatDistanceToNow(new Date(activity.time), { addSuffix: true })}
                  </div>
                </motion.div>
              </Link>
            ))
          ) : (
            <p className="text-center text-gray-400 py-8">No recent activity</p>
          )}
        </div>
      </motion.div>

      {/* Quick Actions Grid */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <Link to="/resumes">
          <motion.div
            whileHover={{ scale: 1.02 }}
            className="p-6 bg-gradient-to-r from-purple-600/20 to-pink-600/20 backdrop-blur-xl border border-purple-600/20 rounded-2xl hover:border-purple-600/40 transition-all cursor-pointer group"
          >
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-purple-600/20 rounded-xl group-hover:scale-110 transition-transform">
                <FiFileText className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Manage Resumes</h3>
                <p className="text-sm text-gray-400">
                  {stats.resumes.pending > 0 
                    ? `${stats.resumes.pending} pending processing`
                    : 'Upload and parse your resumes'}
                </p>
              </div>
            </div>
          </motion.div>
        </Link>

        <Link to="/jobs">
          <motion.div
            whileHover={{ scale: 1.02 }}
            className="p-6 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 backdrop-blur-xl border border-blue-600/20 rounded-2xl hover:border-blue-600/40 transition-all cursor-pointer group"
          >
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-blue-600/20 rounded-xl group-hover:scale-110 transition-transform">
                <FiBriefcase className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Browse Jobs</h3>
                <p className="text-sm text-gray-400">
                  {stats.jobs.highScore > 0 
                    ? `${stats.jobs.highScore} high-score matches`
                    : 'View your job matches'}
                </p>
              </div>
            </div>
          </motion.div>
        </Link>

        <Link to="/mailer">
          <motion.div
            whileHover={{ scale: 1.02 }}
            className="p-6 bg-gradient-to-r from-green-600/20 to-emerald-600/20 backdrop-blur-xl border border-green-600/20 rounded-2xl hover:border-green-600/40 transition-all cursor-pointer group"
          >
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-green-600/20 rounded-xl group-hover:scale-110 transition-transform">
                <FiMail className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Mailer Dashboard</h3>
                <p className="text-sm text-gray-400">
                  {stats.mailer.pending > 0
                    ? `${stats.mailer.pending} pending builds`
                    : 'Manage templates and emails'}
                </p>
              </div>
            </div>
          </motion.div>
        </Link>
      </motion.div>

      {/* Insights Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.0 }}
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        <div className="bg-gradient-to-r from-indigo-600/10 to-purple-600/10 backdrop-blur-xl border border-indigo-600/20 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-3 flex items-center space-x-2">
            <FiZap className="text-indigo-400" />
            <span>Quick Tip</span>
          </h3>
          <p className="text-gray-300">
            {stats.resumes.total === 0 && "Upload your first resume to get started with job matching."}
            {stats.resumes.total > 0 && !stats.resumes.active && "Set an active resume for job matching to begin."}
            {stats.resumes.active && stats.jobs.total === 0 && "Run job analysis to find matches for your active resume."}
            {stats.jobs.highScore > 0 && stats.mailer.emailsSent === 0 && "Send email notifications for your high-score job matches."}
            {stats.jobs.highScore > 0 && stats.mailer.emailsSent > 0 && "Great progress! Keep monitoring new job matches."}
          </p>
        </div>

        <div className="bg-gradient-to-r from-purple-600/10 to-pink-600/10 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-3 flex items-center space-x-2">
            <FiActivity className="text-purple-400" />
            <span>Next Steps</span>
          </h3>
          <ul className="space-y-2 text-gray-300">
            {stats.resumes.total === 0 && (
              <li className="flex items-center space-x-2">
                <FiFileText className="text-purple-400" />
                <span>Upload your first resume to get started</span>
              </li>
            )}
            {stats.resumes.total > 0 && !stats.resumes.active && (
              <li className="flex items-center space-x-2">
                <FiStar className="text-yellow-400" />
                <span>Set an active resume for job matching</span>
              </li>
            )}
            {stats.resumes.active && stats.jobs.total === 0 && (
              <li className="flex items-center space-x-2">
                <FiCpu className="text-blue-400" />
                <span>Run job analysis to find matches</span>
              </li>
            )}
            {stats.jobs.highScore > 0 && stats.mailer.emailsSent === 0 && (
              <li className="flex items-center space-x-2">
                <FiMail className="text-green-400" />
                <span>Send email notifications for high-score jobs</span>
              </li>
            )}
            {stats.jobs.highScore > 0 && stats.mailer.built < stats.jobs.highScore && (
              <li className="flex items-center space-x-2">
                <FiDownload className="text-indigo-400" />
                <span>Build resumes for remaining high-score jobs</span>
              </li>
            )}
            {stats.mailer.built > 0 && stats.mailer.emailsSent < stats.mailer.built && (
              <li className="flex items-center space-x-2">
                <FiSend className="text-pink-400" />
                <span>Send emails for built resumes</span>
              </li>
            )}
          </ul>
        </div>
      </motion.div>
    </div>
  );
};

export default Dashboard;