import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiMail, 
  FiFileText, 
  FiDownload, 
  FiSend,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiEye,
  FiStar,
  FiCalendar,
  FiUser,
  FiBriefcase,
  FiCode,
  FiAward,
  FiActivity,
  FiCpu,
  FiServer,
  FiCheck,
  FiX,
  FiExternalLink,
  FiCopy,
  FiPlay,
  FiStopCircle,
  FiInfo,
  FiLoader,
  FiLayers,
  FiDatabase,
  FiTrash2,
  FiEdit2,
  FiSave,
  FiPlus,
  FiSettings,
  FiToggleLeft,
  FiToggleRight,
  FiPaperclip,
  FiLink,
  FiGlobe,
  FiMapPin,
  FiRefreshCcw
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/Button';
import LoadingSpinner from '../components/LoadingSpinner';
import TemplatePrompt from '../components/TemplatePrompt';
import AnalysisSelector from '../components/AnalysisSelector';
import BuiltResumeSelector from '../components/BuiltResumeSelector';
import toast from 'react-hot-toast';
import axios from 'axios';
import { formatDistanceToNow, format } from 'date-fns';

const MailerDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('templates');
  const [templates, setTemplates] = useState([]);
  const [builtResumes, setBuiltResumes] = useState([]);
  const [mailLogs, setMailLogs] = useState([]);
  const [preferredTemplate, setPreferredTemplate] = useState(null);
  const [runningTasks, setRunningTasks] = useState({});
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showBuildModal, setShowBuildModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showAnalysisSelector, setShowAnalysisSelector] = useState(false);
  const [showBuiltResumeSelector, setShowBuiltResumeSelector] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateForm, setTemplateForm] = useState({
    name: '',
    description: '',
    html_content: ''
  });
  const [availableAnalyses, setAvailableAnalyses] = useState([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  // Memoized values
  const hasRunningTasks = useMemo(() => Object.keys(runningTasks).length > 0, [runningTasks]);

  // Load initial data
  useEffect(() => {
    fetchAllData();
  }, []);

  // Poll for task status
  useEffect(() => {
    if (hasRunningTasks) {
      const interval = setInterval(() => {
        Object.keys(runningTasks).forEach(taskId => {
          checkTaskStatus(taskId);
        });
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [runningTasks]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchTemplates(),
        fetchBuiltResumes(),
        fetchMailLogs()
      ]);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load mailer data');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTemplates = useCallback(async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/mailer/templates/`);
    console.log('Templates response:', response.data);
    const templatesData = response.data.results || [];
    setTemplates(templatesData);
    
    // Find preferred template
    const pref = templatesData.find(t => t.is_preferred);
    setPreferredTemplate(pref || null);
    
    const builtinCount = templatesData.filter(t => t.template_type === 'builtin').length;
    console.log(`Found ${builtinCount} built-in templates`);
  } catch (error) {
    console.error('Failed to fetch templates:', error);
    toast.error('Failed to load templates');
  }
}, []);


  const fetchBuiltResumes = useCallback(async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/mailer/built-resumes/`);
    setBuiltResumes(response.data.results || []);
  } catch (error) {
    console.error('Failed to fetch built resumes:', error);
  }
}, []);

  const fetchMailLogs = useCallback(async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/mailer/mail-logs/`);
    setMailLogs(response.data.results || []);
  } catch (error) {
    console.error('Failed to fetch mail logs:', error);
  }
}, []);

  const fetchAvailableAnalyses = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/jobs/analyses/?limit=100`);
      setAvailableAnalyses(response.data.results || []);
    } catch (error) {
      console.error('Failed to fetch analyses:', error);
    }
  }, []);

  const createTemplate = useCallback(async () => {
    try {
      await axios.post(`${API_BASE_URL}/api/mailer/templates/`, templateForm);
      toast.success('Template created successfully');
      setShowTemplateModal(false);
      setTemplateForm({ name: '', description: '', html_content: '' });
      fetchTemplates();
    } catch (error) {
      console.error('Failed to create template:', error);
      toast.error(error.response?.data?.detail || 'Failed to create template');
    }
  }, [templateForm]);

  const updateTemplate = useCallback(async () => {
    if (!editingTemplate) return;
    
    try {
      await axios.put(`${API_BASE_URL}/api/mailer/templates/${editingTemplate.id}/`, templateForm);
      toast.success('Template updated successfully');
      setShowTemplateModal(false);
      setEditingTemplate(null);
      setTemplateForm({ name: '', description: '', html_content: '' });
      fetchTemplates();
    } catch (error) {
      console.error('Failed to update template:', error);
      toast.error(error.response?.data?.detail || 'Failed to update template');
    }
  }, [editingTemplate, templateForm]);

  const deleteTemplate = useCallback(async (templateId) => {
    if (!confirm('Are you sure you want to delete this template?')) return;
    
    try {
      await axios.delete(`${API_BASE_URL}/api/mailer/templates/${templateId}/`);
      toast.success('Template deleted');
      fetchTemplates();
    } catch (error) {
      console.error('Failed to delete template:', error);
      toast.error(error.response?.data?.detail || 'Failed to delete template');
    }
  }, []);

  const activateTemplate = useCallback(async (templateId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/mailer/templates/${templateId}/activate/`);
      toast.success(response.data.detail || 'Template activated');
      fetchTemplates();
    } catch (error) {
      console.error('Failed to activate template:', error);
      toast.error(error.response?.data?.detail || 'Failed to activate template');
    }
  }, []);

  const triggerBuild = useCallback(async (analysisId, templateId = null) => {
  try {
    const payload = templateId ? { template_id: templateId } : {};
    const response = await axios.post(`${API_BASE_URL}/api/mailer/trigger-build/${analysisId}/`, payload);
    
    const taskId = response.data.task_id;
    
    setRunningTasks(prev => ({
      ...prev,
      [taskId]: {
        id: taskId,
        type: 'build',
        name: 'Resume Build',
        status: 'PENDING'
      }
    }));
    
    toast.success(
      <div className="text-sm">
        <p className="font-semibold">Resume build started</p>
        <p className="text-xs text-gray-400 mt-1">Task ID: {taskId.slice(0, 8)}...</p>
      </div>
    );
    
    setActiveTab('tasks');
  } catch (error) {
    console.error('Failed to trigger build:', error);
    toast.error(error.response?.data?.detail || 'Failed to start build');
  }
}, []);

  const triggerBuildLatest = useCallback(async (templateId = null) => {
    try {
      const payload = templateId ? { template_id: templateId } : {};
      const response = await axios.post(`${API_BASE_URL}/api/mailer/trigger-build-latest/`, payload);
      
      const taskId = response.data.task_id;
      
      setRunningTasks(prev => ({
        ...prev,
        [taskId]: {
          id: taskId,
          type: 'build',
          name: `Build: ${response.data.job_title || 'Latest Job'}`,
          status: 'PENDING'
        }
      }));
      
      toast.success(
        <div className="text-sm">
          <p className="font-semibold">Building resume for {response.data.job_title}</p>
          <p className="text-xs text-gray-400 mt-1">Match score: {response.data.match_score}%</p>
        </div>
      );
      
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to trigger build latest:', error);
      if (error.response?.status === 404) {
        toast.error('No high-score analyses found. Run job analysis first.');
      } else {
        toast.error(error.response?.data?.detail || 'Failed to start build');
      }
    }
  }, []);

  const triggerMail = useCallback(async (builtResumeId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/mailer/trigger-mail/${builtResumeId}/`);
      
      const taskId = response.data.task_id;
      
      setRunningTasks(prev => ({
        ...prev,
        [taskId]: {
          id: taskId,
          type: 'mail',
          name: 'Email Send',
          status: 'PENDING'
        }
      }));
      
      toast.success('Email task started');
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to trigger mail:', error);
      toast.error(error.response?.data?.detail || 'Failed to send email');
    }
  }, []);

  const triggerMailLatest = useCallback(async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/mailer/trigger-mail-latest/`);
      
      const taskId = response.data.task_id;
      
      setRunningTasks(prev => ({
        ...prev,
        [taskId]: {
          id: taskId,
          type: 'mail',
          name: `Email: ${response.data.job_title || 'Latest Job'}`,
          status: 'PENDING'
        }
      }));
      
      toast.success(
        <div className="text-sm">
          <p className="font-semibold">Sending email for {response.data.job_title}</p>
          <p className="text-xs text-gray-400 mt-1">Previously sent: {response.data.already_sent ? 'Yes' : 'No'}</p>
        </div>
      );
      
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to trigger mail latest:', error);
      if (error.response?.status === 404) {
        toast.error('No completed built resumes found. Build a resume first.');
      } else {
        toast.error(error.response?.data?.detail || 'Failed to send email');
      }
    }
  }, []);

  const resendEmail = useCallback(async (builtResumeId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/mailer/built-resumes/${builtResumeId}/resend/`);
      
      const taskId = response.data.task_id;
      
      setRunningTasks(prev => ({
        ...prev,
        [taskId]: {
          id: taskId,
          type: 'mail',
          name: 'Email Resend',
          status: 'PENDING'
        }
      }));
      
      toast.success('Email resend started');
      setActiveTab('tasks');
    } catch (error) {
      console.error('Failed to resend email:', error);
      toast.error(error.response?.data?.detail || 'Failed to resend email');
    }
  }, []);

  const downloadResume = useCallback(async (builtResumeId, fileName) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mailer/built-resumes/${builtResumeId}/download/`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName || 'resume.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      toast.success('Resume downloaded');
    } catch (error) {
      console.error('Failed to download resume:', error);
      toast.error('Failed to download resume');
    }
  }, []);

  const checkTaskStatus = useCallback(async (taskId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mailer/task-status/${taskId}/`);
      const taskData = response.data;
      
      setRunningTasks(prev => {
        const updated = { ...prev };
        if (taskData.state === 'SUCCESS' || taskData.state === 'FAILURE') {
          delete updated[taskId];
          
          if (taskData.state === 'SUCCESS') {
            toast.success(`Task completed successfully`);
            // Refresh data after task completes
            fetchBuiltResumes();
            fetchMailLogs();
          } else {
            toast.error(`Task failed: ${taskData.error || 'Unknown error'}`);
          }
        } else {
          updated[taskId] = {
            ...updated[taskId],
            status: taskData.state,
            message: taskData.message
          };
        }
        return updated;
      });
    } catch (error) {
      console.error('Failed to check task status:', error);
    }
  }, [fetchBuiltResumes, fetchMailLogs]);

  const openTemplateModal = useCallback((template = null) => {
    if (template) {
      setEditingTemplate(template);
      setTemplateForm({
        name: template.name,
        description: template.description || '',
        html_content: template.html_content || ''
      });
    } else {
      setEditingTemplate(null);
      setTemplateForm({ name: '', description: '', html_content: '' });
    }
    setShowTemplateModal(true);
  }, []);

  const openBuildModal = useCallback(async () => {
    await fetchAvailableAnalyses();
    setShowBuildModal(true);
  }, [fetchAvailableAnalyses]);

  const handleAnalysisSelect = (analysis) => {
    setShowAnalysisSelector(false);
    triggerBuild(analysis.id, selectedTemplate?.id);
  };

  const handleBuiltResumeSelect = (resume) => {
    setShowBuiltResumeSelector(false);
    triggerMail(resume.id);
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'completed':
      case 'sent':
        return 'text-green-400 bg-green-600/10 border-green-600/20';
      case 'building':
      case 'pending':
        return 'text-yellow-400 bg-yellow-600/10 border-yellow-600/20';
      case 'failed':
        return 'text-red-400 bg-red-600/10 border-red-600/20';
      default:
        return 'text-gray-400 bg-gray-600/10 border-gray-600/20';
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'completed':
      case 'sent':
        return <FiCheckCircle className="w-4 h-4" />;
      case 'building':
      case 'pending':
        return <FiClock className="w-4 h-4" />;
      case 'failed':
        return <FiAlertCircle className="w-4 h-4" />;
      default:
        return <FiClock className="w-4 h-4" />;
    }
  };

  const tabs = [
    { id: 'templates', label: 'Resume Templates', icon: FiFileText },
    { id: 'built', label: 'Built Resumes', icon: FiLayers },
    { id: 'logs', label: 'Email History', icon: FiMail },
    { id: 'tasks', label: 'Active Tasks', icon: FiActivity, badge: hasRunningTasks ? Object.keys(runningTasks).length : 0 },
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
              <h1 className="text-4xl font-bold text-white">Mailer Dashboard</h1>
              <p className="text-gray-400 mt-2">
                Manage resume templates, built resumes, and email notifications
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
                onClick={() => setShowAnalysisSelector(true)}
                icon={FiCpu}
                disabled={hasRunningTasks}
              >
                Build Resume
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowBuiltResumeSelector(true)}
                icon={FiSend}
                disabled={hasRunningTasks}
              >
                Send Email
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
                <p className="text-indigo-400 text-sm">Templates</p>
                <p className="text-3xl font-bold text-white mt-2">{templates.length}</p>
              </div>
              <div className="p-3 bg-indigo-600/20 rounded-xl">
                <FiFileText className="w-6 h-6 text-indigo-400" />
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-500">
              {templates.filter(t => t.template_type === 'builtin').length} built-in ·{' '}
              {templates.filter(t => t.template_type === 'custom').length} custom
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 backdrop-blur-xl border border-green-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-400 text-sm">Built Resumes</p>
                <p className="text-3xl font-bold text-white mt-2">{builtResumes.length}</p>
              </div>
              <div className="p-3 bg-green-600/20 rounded-xl">
                <FiLayers className="w-6 h-6 text-green-400" />
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-500">
              {builtResumes.filter(r => r.status === 'completed').length} completed
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl border border-blue-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-400 text-sm">Emails Sent</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {mailLogs.filter(l => l.status === 'sent').length}
                </p>
              </div>
              <div className="p-3 bg-blue-600/20 rounded-xl">
                <FiMail className="w-6 h-6 text-blue-400" />
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-500">
              {mailLogs.filter(l => l.status === 'failed').length} failed
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl border border-purple-600/20 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-400 text-sm">Active Template</p>
                <p className="text-xl font-bold text-white mt-2 truncate max-w-[150px]">
                  {preferredTemplate?.name || 'Default (cv2)'}
                </p>
              </div>
              <div className="p-3 bg-purple-600/20 rounded-xl">
                <FiStar className="w-6 h-6 text-purple-400" />
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-500">
              {preferredTemplate?.template_type || 'built-in'}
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
          {/* Templates Tab */}
          {activeTab === 'templates' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-white">Available Templates</h2>
                <Button
                  onClick={() => setShowPromptModal(true)}
                  icon={FiPlus}
                  size="sm"
                >
                  New Template
                </Button>
              </div>

              {templates.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {templates.map((template, index) => (
                      <motion.div
                        key={template.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ delay: index * 0.05 }}
                        className={`group bg-gray-800/50 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 ${
                          template.is_preferred
                            ? 'border-indigo-600 bg-indigo-600/5'
                            : 'border-gray-700/50 hover:border-indigo-600/50'
                        }`}
                      >
                        <div className="p-6">
                          <div className="flex items-start justify-between mb-4">
                            <div className={`p-3 rounded-xl ${
                              template.is_preferred ? 'bg-indigo-600/20' : 'bg-gray-700/50'
                            }`}>
                              <FiFileText className={`w-6 h-6 ${
                                template.is_preferred ? 'text-indigo-400' : 'text-gray-400'
                              }`} />
                            </div>
                            <div className="flex items-center space-x-1">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                template.template_type === 'builtin'
                                  ? 'bg-blue-600/20 text-blue-400'
                                  : 'bg-purple-600/20 text-purple-400'
                              }`}>
                                {template.template_type}
                              </span>
                            </div>
                          </div>

                          <div className="mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center space-x-2">
                              <span>{template.name}</span>
                              {template.is_preferred && (
                                <FiStar className="w-4 h-4 text-yellow-400 fill-current" />
                              )}
                            </h3>
                            {template.description && (
                              <p className="text-sm text-gray-400 mt-1 line-clamp-2">
                                {template.description}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-gray-400">Status</span>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                template.is_active
                                  ? 'bg-green-600/20 text-green-400'
                                  : 'bg-red-600/20 text-red-400'
                              }`}>
                                {template.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-gray-400">Created</span>
                              <span className="text-white">
                                {formatDistanceToNow(new Date(template.created_at), { addSuffix: true })}
                              </span>
                            </div>
                            {template.is_mine && (
                              <div className="flex items-center justify-between">
                                <span className="text-gray-400">Owner</span>
                                <span className="text-white">You</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="border-t border-gray-700/50 p-4 bg-gray-900/30">
                          <div className="flex items-center justify-between">
                            <div className="flex space-x-1">
                              {template.is_mine && (
                                <>
                                  <button
                                    onClick={() => openTemplateModal(template)}
                                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                    title="Edit"
                                  >
                                    <FiEdit2 size={16} />
                                  </button>
                                  <button
                                    onClick={() => deleteTemplate(template.id)}
                                    className="p-2 hover:bg-red-600/20 rounded-lg text-red-400 hover:text-red-300 transition-colors"
                                    title="Delete"
                                  >
                                    <FiTrash2 size={16} />
                                  </button>
                                </>
                              )}
                            </div>
                            <div className="flex space-x-1">
                              {!template.is_preferred && template.is_active && (
                                <button
                                  onClick={() => activateTemplate(template.id)}
                                  className="p-2 hover:bg-indigo-600/20 rounded-lg text-indigo-400 hover:text-indigo-300 transition-colors"
                                  title="Set as preferred"
                                >
                                  <FiStar size={16} />
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setSelectedTemplate(template);
                                  setShowAnalysisSelector(true);
                                }}
                                className="p-2 hover:bg-green-600/20 rounded-lg text-green-400 hover:text-green-300 transition-colors"
                                title="Build with this template"
                              >
                                <FiCpu size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="text-center py-16 bg-gray-800/30 rounded-2xl">
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiFileText className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No templates found</h3>
                  <p className="text-gray-400 mb-4">Create your first custom template</p>
                  <Button onClick={() => setShowPromptModal(true)} icon={FiPlus}>
                    Create Template
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Built Resumes Tab */}
          {activeTab === 'built' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">Built Resumes</h2>

              {builtResumes.length > 0 ? (
                <div className="space-y-4">
                  <AnimatePresence>
                    {builtResumes.map((resume, index) => (
                      <motion.div
                        key={resume.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 hover:border-indigo-600/50 transition-all duration-300"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-start space-x-4">
                            <div className={`p-3 rounded-xl ${getStatusColor(resume.status)}`}>
                              {getStatusIcon(resume.status)}
                            </div>
                            <div>
                              <h3 className="text-lg font-semibold text-white">{resume.job_title}</h3>
                              <p className="text-indigo-400 text-sm">{resume.job_company}</p>
                              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                                <span className="flex items-center">
                                  <FiBriefcase className="mr-1" size={12} />
                                  {resume.job_source}
                                </span>
                                <span className="flex items-center">
                                  <FiStar className="mr-1" size={12} />
                                  {resume.match_score}% match
                                </span>
                                <span className="flex items-center">
                                  <FiClock className="mr-1" size={12} />
                                  {formatDistanceToNow(new Date(resume.created_at), { addSuffix: true })}
                                </span>
                              </div>
                              {resume.template_name && (
                                <p className="text-xs text-gray-500 mt-2">
                                  Template: {resume.template_name}
                                </p>
                              )}
                              {resume.error_message && (
                                <p className="text-xs text-red-400 mt-2">{resume.error_message}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            {resume.status === 'completed' && (
                              <>
                                <button
                                  onClick={() => downloadResume(resume.id, resume.file_name)}
                                  className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                  title="Download PDF"
                                >
                                  <FiDownload size={16} />
                                </button>
                                {resume.email_sent ? (
                                  <button
                                    onClick={() => resendEmail(resume.id)}
                                    className="p-2 hover:bg-blue-600/20 rounded-lg text-blue-400 hover:text-blue-300 transition-colors"
                                    title="Resend Email"
                                  >
                                    <FiMail size={16} />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => triggerMail(resume.id)}
                                    className="p-2 hover:bg-green-600/20 rounded-lg text-green-400 hover:text-green-300 transition-colors"
                                    title="Send Email"
                                  >
                                    <FiSend size={16} />
                                  </button>
                                )}
                                <a
                                  href={resume.job_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                                  title="Open Job"
                                >
                                  <FiExternalLink size={16} />
                                </a>
                              </>
                            )}
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(resume.status)}`}>
                              {resume.status}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="text-center py-16 bg-gray-800/30 rounded-2xl">
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiLayers className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No built resumes yet</h3>
                  <p className="text-gray-400 mb-4">Build a resume from a job analysis</p>
                  <Button onClick={() => setShowAnalysisSelector(true)} icon={FiCpu}>
                    Build Resume
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Email History Tab */}
          {activeTab === 'logs' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">Email History</h2>

              {mailLogs.length > 0 ? (
                <div className="space-y-4">
                  <AnimatePresence>
                    {mailLogs.map((log, index) => (
                      <motion.div
                        key={log.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 hover:border-indigo-600/50 transition-all duration-300 cursor-pointer"
                        onClick={() => {
                          setSelectedLog(log);
                          setShowLogModal(true);
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-start space-x-4">
                            <div className={`p-3 rounded-xl ${getStatusColor(log.status)}`}>
                              {log.status === 'sent' ? (
                                <FiCheckCircle className="w-6 h-6" />
                              ) : (
                                <FiMail className="w-6 h-6" />
                              )}
                            </div>
                            <div>
                              <h3 className="text-lg font-semibold text-white line-clamp-1">{log.subject}</h3>
                              <p className="text-indigo-400 text-sm">{log.recipient}</p>
                              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                                <span className="flex items-center">
                                  <FiClock className="mr-1" size={12} />
                                  {log.sent_at 
                                    ? formatDistanceToNow(new Date(log.sent_at), { addSuffix: true })
                                    : formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                                </span>
                                {log.error_message && (
                                  <span className="flex items-center text-red-400">
                                    <FiAlertCircle className="mr-1" size={12} />
                                    Failed
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(log.status)}`}>
                              {log.status}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="text-center py-16 bg-gray-800/30 rounded-2xl">
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiMail className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No emails sent yet</h3>
                  <p className="text-gray-400">Send job notifications to see email history</p>
                </div>
              )}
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
                              {task.type === 'build' ? (
                                <FiCpu className="w-6 h-6 text-indigo-400" />
                              ) : (
                                <FiMail className="w-6 h-6 text-purple-400" />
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
                              {task.name}
                            </h4>
                            <p className="text-sm text-gray-400 font-mono mt-1">{taskId.slice(0, 8)}...</p>
                            {task.message && (
                              <p className="text-xs text-gray-500 mt-1">{task.message}</p>
                            )}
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
                <div className="text-center py-16 bg-gray-800/30 rounded-2xl">
                  <div className="w-20 h-20 mx-auto bg-gray-700/30 rounded-full flex items-center justify-center mb-4">
                    <FiActivity className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">No active tasks</h3>
                  <p className="text-gray-400">Start building resumes or sending emails to see progress here</p>
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* Template Creation Modal */}
        <AnimatePresence>
          {showTemplateModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowTemplateModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-bold text-white">
                    {editingTemplate ? 'Edit Template' : 'Create New Template'}
                  </h3>
                  <button
                    onClick={() => setShowTemplateModal(false)}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                  >
                    <FiX size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Template Name
                    </label>
                    <input
                      type="text"
                      value={templateForm.name}
                      onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                      placeholder="e.g., Modern Resume Template"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Description
                    </label>
                    <textarea
                      value={templateForm.description}
                      onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })}
                      placeholder="Brief description of the template"
                      rows="3"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      HTML Content
                    </label>
                    <textarea
                      value={templateForm.html_content}
                      onChange={(e) => setTemplateForm({ ...templateForm, html_content: e.target.value })}
                      placeholder="<div>Your Jinja2 template here...</div>"
                      rows="10"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Use Jinja2 syntax with variables like {'{{ user_name }}'}, {'{{ job_title }}'}, etc.
                    </p>
                  </div>

                  <div className="flex space-x-4 pt-4">
                    <Button
                      onClick={editingTemplate ? updateTemplate : createTemplate}
                      fullWidth
                    >
                      {editingTemplate ? 'Update Template' : 'Create Template'}
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => setShowTemplateModal(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Build Modal */}
        <AnimatePresence>
          {showBuildModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowBuildModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-bold text-white">
                    Build Resume {selectedTemplate && `with ${selectedTemplate.name}`}
                  </h3>
                  <button
                    onClick={() => {
                      setShowBuildModal(false);
                      setSelectedTemplate(null);
                      setSelectedAnalysis(null);
                    }}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                  >
                    <FiX size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  {availableAnalyses.length > 0 ? (
                    <div className="space-y-4">
                      <p className="text-gray-400">Select a job analysis to build a resume for:</p>
                      {availableAnalyses.map((analysis) => (
                        <div
                          key={analysis.id}
                          onClick={() => setSelectedAnalysis(analysis)}
                          className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            selectedAnalysis?.id === analysis.id
                              ? 'border-indigo-600 bg-indigo-600/10'
                              : 'border-gray-700 hover:border-indigo-600/50 bg-gray-700/30'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-white font-semibold">{analysis.job_title}</h4>
                              <p className="text-indigo-400 text-sm">{analysis.job_company}</p>
                              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                                <span>{analysis.job_source}</span>
                                <span className="flex items-center">
                                  <FiMapPin className="mr-1" size={12} />
                                  {analysis.job_location || 'Remote'}
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                analysis.match_score >= 80 ? 'text-green-400 bg-green-600/20' : 'text-yellow-400 bg-yellow-600/20'
                              }`}>
                                {analysis.match_score}% Match
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-400 py-8">
                      No analyses available. Run job analysis first.
                    </p>
                  )}

                  <div className="flex space-x-4 pt-4">
                    <Button
                      onClick={() => {
                        if (selectedAnalysis) {
                          triggerBuild(selectedAnalysis.id, selectedTemplate?.id);
                          setShowBuildModal(false);
                          setSelectedTemplate(null);
                          setSelectedAnalysis(null);
                        }
                      }}
                      disabled={!selectedAnalysis}
                      fullWidth
                    >
                      Build Resume
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => {
                        setShowBuildModal(false);
                        setSelectedTemplate(null);
                        setSelectedAnalysis(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Log Modal */}
        <AnimatePresence>
          {showLogModal && selectedLog && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowLogModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-2xl w-full border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-bold text-white">Email Details</h3>
                  <button
                    onClick={() => setShowLogModal(false)}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                  >
                    <FiX size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className={`p-3 rounded-xl ${getStatusColor(selectedLog.status)}`}>
                        {selectedLog.status === 'sent' ? (
                          <FiCheckCircle className="w-6 h-6" />
                        ) : (
                          <FiMail className="w-6 h-6" />
                        )}
                      </div>
                      <div>
                        <p className="text-white font-semibold">{selectedLog.subject}</p>
                        <p className="text-indigo-400 text-sm">{selectedLog.recipient}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div>
                        <p className="text-sm text-gray-400">Status</p>
                        <p className={`text-white font-semibold capitalize ${getStatusColor(selectedLog.status)}`}>
                          {selectedLog.status}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-400">Sent At</p>
                        <p className="text-white">
                          {selectedLog.sent_at 
                            ? format(new Date(selectedLog.sent_at), 'PPpp')
                            : 'Not sent'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-400">Created</p>
                        <p className="text-white">
                          {format(new Date(selectedLog.created_at), 'PPpp')}
                        </p>
                      </div>
                    </div>

                    {selectedLog.error_message && (
                      <div className="mt-4 p-4 bg-red-600/10 border border-red-600/20 rounded-xl">
                        <p className="text-sm font-medium text-red-400 mb-2">Error Message</p>
                        <p className="text-sm text-gray-300">{selectedLog.error_message}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <Button onClick={() => setShowLogModal(false)}>
                    Close
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Template Prompt Modal */}
        <AnimatePresence>
          {showPromptModal && (
            <TemplatePrompt onClose={() => setShowPromptModal(false)} />
          )}
        </AnimatePresence>

        {/* Analysis Selector Modal */}
        <AnimatePresence>
          {showAnalysisSelector && (
            <AnalysisSelector
              apiBaseUrl={API_BASE_URL}
              onClose={() => setShowAnalysisSelector(false)}
              onSelect={handleAnalysisSelect}
            />
          )}
        </AnimatePresence>

        {/* Built Resume Selector Modal */}
        <AnimatePresence>
          {showBuiltResumeSelector && (
            <BuiltResumeSelector
              apiBaseUrl={API_BASE_URL}
              onClose={() => setShowBuiltResumeSelector(false)}
              onSelect={handleBuiltResumeSelect}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default MailerDashboard;