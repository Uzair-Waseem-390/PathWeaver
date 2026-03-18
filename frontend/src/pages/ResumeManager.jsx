import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { 
  FiUpload, 
  FiFileText, 
  FiCheckCircle, 
  FiXCircle,
  FiTrash2,
  FiStar,
  FiDownload,
  FiEye,
  FiRefreshCw,
  FiClock,
  FiAlertCircle,
  FiCheck,
  FiPlus,
  FiEdit2,
  FiSave,
  FiX,
  FiSearch,
  FiFilter,
  FiGrid,
  FiList,
  FiCalendar,
  FiHardDrive,
  FiUser,
  FiMail,
  FiPhone,
  FiMapPin,
  FiLinkedin,
  FiGithub,
  FiBriefcase,
  FiAward,
  FiBookOpen,
  FiCode
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/Button';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';

const ResumeManager = () => {
  const { user } = useAuth();
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'active', 'processed', 'pending', 'failed'
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadForm, setUploadForm] = useState({ title: '', file: null });
  const [editingResume, setEditingResume] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [processingIds, setProcessingIds] = useState(new Set());
  const [showDataModal, setShowDataModal] = useState(false);
  const [selectedData, setSelectedData] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [statusPolling, setStatusPolling] = useState({});

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  // Fetch resumes on mount
  useEffect(() => {
    fetchResumes();
  }, []);

  // Set up polling for processing status
  useEffect(() => {
    const interval = setInterval(() => {
      processingIds.forEach(id => {
        checkProcessingStatus(id);
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [processingIds]);

  const fetchResumes = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/resumes/`);
      setResumes(response.data);
      
      // Check for any processing resumes
      const processing = new Set();
      response.data.forEach(r => {
        if (r.processing_status === 'processing' || r.processing_status === 'pending') {
          processing.add(r.id);
        }
      });
      setProcessingIds(processing);
    } catch (error) {
      console.error('Failed to fetch resumes:', error);
      toast.error('Failed to load resumes');
    } finally {
      setLoading(false);
    }
  };

  const checkProcessingStatus = async (resumeId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/resumes/${resumeId}/status/`);
      const status = response.data;
      
      setResumes(prev => prev.map(r => 
        r.id === resumeId ? { ...r, ...status } : r
      ));

      if (status.processing_status === 'completed' || status.processing_status === 'failed') {
        setProcessingIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(resumeId);
          return newSet;
        });

        if (status.processing_status === 'completed') {
          toast.success(`Resume "${status.title}" processed successfully`);
        } else if (status.processing_status === 'failed') {
          toast.error(`Failed to process "${status.title}": ${status.processing_error}`);
        }
      }
    } catch (error) {
      console.error('Status check failed:', error);
    }
  };

  const onDrop = async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setUploadForm({
      title: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
      file: file
    });
    setShowUploadModal(true);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const handleUpload = async () => {
    if (!uploadForm.file || !uploadForm.title) {
      toast.error('Please provide both file and title');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('title', uploadForm.title);
    formData.append('file', uploadForm.file);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/resumes/upload/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      toast.success('Resume uploaded successfully. Processing started...');
      setShowUploadModal(false);
      setUploadForm({ title: '', file: null });
      fetchResumes();
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error(error.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const setActiveResume = async (resumeId) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/resumes/set-active/`, {
        resume_id: resumeId
      });
      
      setResumes(prev => prev.map(r => ({
        ...r,
        is_active: r.id === resumeId
      })));
      
      toast.success('Active resume updated');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update active resume');
    }
  };

  const deleteResume = async (resumeId) => {
    if (!confirm('Are you sure you want to delete this resume? This action cannot be undone.')) return;

    try {
      await axios.delete(`${API_BASE_URL}/api/resumes/${resumeId}/delete/`);
      toast.success('Resume deleted');
      setResumes(prev => prev.filter(r => r.id !== resumeId));
      if (selectedResume?.id === resumeId) {
        setSelectedResume(null);
      }
    } catch (error) {
      toast.error('Failed to delete resume');
    }
  };

  const reprocessResume = async (resumeId) => {
    try {
      await axios.post(`${API_BASE_URL}/api/resumes/${resumeId}/reprocess/`);
      toast.success('Reprocessing started');
      
      setProcessingIds(prev => new Set(prev).add(resumeId));
      setResumes(prev => prev.map(r => 
        r.id === resumeId 
          ? { ...r, processing_status: 'pending', is_processed: false }
          : r
      ));
    } catch (error) {
      toast.error('Failed to start reprocessing');
    }
  };

  const updateResume = async (resumeId, data) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/api/resumes/${resumeId}/update/`, data);
      setResumes(prev => prev.map(r => r.id === resumeId ? response.data.resume : r));
      setEditingResume(null);
      toast.success('Resume updated');
    } catch (error) {
      toast.error('Failed to update resume');
    }
  };

  const fetchResumeData = async (resumeId) => {
    setDataLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/api/resumes/${resumeId}/data/`);
      setSelectedData(response.data);
      setShowDataModal(true);
    } catch (error) {
      if (error.response?.status === 404) {
        toast.error('No structured data found for this resume. It may still be processing.');
      } else {
        toast.error('Failed to fetch resume data');
      }
    } finally {
      setDataLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'completed':
        return <FiCheckCircle className="w-5 h-5 text-green-400" />;
      case 'processing':
        return <FiRefreshCw className="w-5 h-5 text-blue-400 animate-spin" />;
      case 'pending':
        return <FiClock className="w-5 h-5 text-yellow-400" />;
      case 'failed':
        return <FiAlertCircle className="w-5 h-5 text-red-400" />;
      default:
        return <FiClock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusText = (status) => {
    switch(status) {
      case 'completed':
        return 'Processed';
      case 'processing':
        return 'Processing';
      case 'pending':
        return 'Pending';
      case 'failed':
        return 'Failed';
      default:
        return 'Unknown';
    }
  };

  const filteredResumes = resumes.filter(resume => {
    const matchesSearch = resume.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         resume.file_name.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterStatus === 'all') return matchesSearch;
    if (filterStatus === 'active') return matchesSearch && resume.is_active;
    if (filterStatus === 'processed') return matchesSearch && resume.is_processed;
    return matchesSearch && resume.processing_status === filterStatus;
  });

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
              <h1 className="text-4xl font-bold text-white">Resume Manager</h1>
              <p className="text-gray-400 mt-2">
                Upload, manage, and analyze your resumes. Your active resume is used for job matching.
              </p>
            </div>
            <Button
              onClick={() => setShowUploadModal(true)}
              icon={FiPlus}
              size="lg"
            >
              Upload Resume
            </Button>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8"
        >
          <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Total Resumes</p>
                <p className="text-3xl font-bold text-white mt-2">{resumes.length}</p>
              </div>
              <div className="p-3 bg-indigo-600/20 rounded-xl">
                <FiFileText className="w-6 h-6 text-indigo-400" />
              </div>
            </div>
          </div>

          <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Active Resume</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {resumes.filter(r => r.is_active).length}
                </p>
              </div>
              <div className="p-3 bg-yellow-600/20 rounded-xl">
                <FiStar className="w-6 h-6 text-yellow-400" />
              </div>
            </div>
          </div>

          <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Processed</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {resumes.filter(r => r.is_processed).length}
                </p>
              </div>
              <div className="p-3 bg-green-600/20 rounded-xl">
                <FiCheckCircle className="w-6 h-6 text-green-400" />
              </div>
            </div>
          </div>

          <div className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Total Size</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {(resumes.reduce((acc, r) => acc + (r.file_size || 0), 0) / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
              <div className="p-3 bg-purple-600/20 rounded-xl">
                <FiHardDrive className="w-6 h-6 text-purple-400" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Search and Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-4 mb-8"
        >
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search resumes by title or filename..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-12 pr-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            
            <div className="flex gap-2">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="processed">Processed</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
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
                  <FiGrid size={20} />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'list' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <FiList size={20} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Upload Area (when no resumes) */}
        {resumes.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-all duration-300 ${
              isDragActive
                ? 'border-indigo-600 bg-indigo-600/10'
                : 'border-gray-600 hover:border-indigo-600 hover:bg-gray-800/50'
            }`}
          >
            <input {...getInputProps()} />
            <FiUpload className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-xl font-semibold text-white mb-2">
              {isDragActive ? 'Drop your resume here' : 'Upload your first resume'}
            </h3>
            <p className="text-gray-400">
              Drag and drop your resume here, or click to browse
            </p>
            <p className="text-sm text-gray-500 mt-2">
              Supports PDF and DOCX (max 10MB)
            </p>
          </motion.div>
        )}

        {/* Resumes Grid/List */}
        {resumes.length > 0 && (
          <div className={viewMode === 'grid' 
            ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
            : 'space-y-4'
          }>
            <AnimatePresence>
              {filteredResumes.map((resume, index) => (
                <motion.div
                  key={resume.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.05 }}
                  className={`group relative bg-gray-800/50 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 ${
                    resume.is_active
                      ? 'border-indigo-600 bg-indigo-600/5'
                      : 'border-gray-700/50 hover:border-indigo-600/50'
                  }`}
                >
                  {viewMode === 'grid' ? (
                    // Grid View
                    <div>
                      <div className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className={`p-3 rounded-xl ${
                            resume.is_active ? 'bg-indigo-600/20' : 'bg-gray-700/50'
                          }`}>
                            <FiFileText className={`w-6 h-6 ${
                              resume.is_active ? 'text-indigo-400' : 'text-gray-400'
                            }`} />
                          </div>
                          <div className="flex items-center space-x-1">
                            {getStatusIcon(resume.processing_status)}
                          </div>
                        </div>

                        <div className="mb-4">
                          {editingResume === resume.id ? (
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                autoFocus
                              />
                              <button
                                onClick={() => updateResume(resume.id, { title: editTitle })}
                                className="p-2 bg-green-600/20 text-green-400 rounded-lg hover:bg-green-600/30"
                              >
                                <FiSave size={16} />
                              </button>
                              <button
                                onClick={() => setEditingResume(null)}
                                className="p-2 bg-red-600/20 text-red-400 rounded-lg hover:bg-red-600/30"
                              >
                                <FiX size={16} />
                              </button>
                            </div>
                          ) : (
                            <h3 className="text-lg font-semibold text-white">
                              {resume.title}
                            </h3>
                          )}
                          <p className="text-sm text-gray-400 mt-1">
                            {resume.file_name}
                          </p>
                        </div>

                        <div className="space-y-2 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400">Size</span>
                            <span className="text-white">
                              {(resume.file_size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400">Uploaded</span>
                            <span className="text-white">
                              {formatDistanceToNow(new Date(resume.uploaded_at), { addSuffix: true })}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400">Status</span>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              resume.processing_status === 'completed' ? 'bg-green-600/20 text-green-400' :
                              resume.processing_status === 'processing' ? 'bg-blue-600/20 text-blue-400' :
                              resume.processing_status === 'pending' ? 'bg-yellow-600/20 text-yellow-400' :
                              resume.processing_status === 'failed' ? 'bg-red-600/20 text-red-400' :
                              'bg-gray-600/20 text-gray-400'
                            }`}>
                              {getStatusText(resume.processing_status)}
                            </span>
                          </div>
                        </div>

                        {resume.is_active && (
                          <div className="absolute top-2 right-2">
                            <span className="px-2 py-1 bg-indigo-600/20 text-indigo-400 text-xs rounded-full flex items-center space-x-1">
                              <FiStar size={12} />
                              <span>Active</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-gray-700/50 p-4 bg-gray-900/30">
                        <div className="flex items-center justify-between">
                          <div className="flex space-x-1">
                            <button
                              onClick={() => fetchResumeData(resume.id)}
                              disabled={!resume.is_processed || dataLoading}
                              className={`p-2 rounded-lg transition-colors ${
                                resume.is_processed
                                  ? 'hover:bg-gray-700 text-gray-400 hover:text-white'
                                  : 'text-gray-600 cursor-not-allowed'
                              }`}
                              title="View parsed data"
                            >
                              <FiEye size={16} />
                            </button>
                            <button
                              onClick={() => {
                                setEditingResume(resume.id);
                                setEditTitle(resume.title);
                              }}
                              className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                              title="Edit"
                            >
                              <FiEdit2 size={16} />
                            </button>
                            <button
                              onClick={() => reprocessResume(resume.id)}
                              disabled={resume.processing_status === 'processing' || resume.processing_status === 'pending'}
                              className={`p-2 rounded-lg transition-colors ${
                                resume.processing_status === 'processing' || resume.processing_status === 'pending'
                                  ? 'text-gray-600 cursor-not-allowed'
                                  : 'hover:bg-gray-700 text-gray-400 hover:text-white'
                              }`}
                              title="Reprocess"
                            >
                              <FiRefreshCw size={16} className={resume.processing_status === 'processing' ? 'animate-spin' : ''} />
                            </button>
                          </div>
                          <div className="flex space-x-1">
                            {!resume.is_active && (
                              <button
                                onClick={() => setActiveResume(resume.id)}
                                className="p-2 hover:bg-indigo-600/20 rounded-lg text-indigo-400 hover:text-indigo-300 transition-colors"
                                title="Set as active"
                              >
                                <FiStar size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => deleteResume(resume.id)}
                              className="p-2 hover:bg-red-600/20 rounded-lg text-red-400 hover:text-red-300 transition-colors"
                              title="Delete"
                            >
                              <FiTrash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // List View
                    <div className="flex items-center p-4">
                      <div className={`p-3 rounded-xl mr-4 ${
                        resume.is_active ? 'bg-indigo-600/20' : 'bg-gray-700/50'
                      }`}>
                        <FiFileText className={`w-6 h-6 ${
                          resume.is_active ? 'text-indigo-400' : 'text-gray-400'
                        }`} />
                      </div>
                      
                      <div className="flex-1 grid grid-cols-5 gap-4 items-center">
                        <div className="col-span-2">
                          {editingResume === resume.id ? (
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                autoFocus
                              />
                              <button
                                onClick={() => updateResume(resume.id, { title: editTitle })}
                                className="p-2 bg-green-600/20 text-green-400 rounded-lg hover:bg-green-600/30"
                              >
                                <FiSave size={16} />
                              </button>
                              <button
                                onClick={() => setEditingResume(null)}
                                className="p-2 bg-red-600/20 text-red-400 rounded-lg hover:bg-red-600/30"
                              >
                                <FiX size={16} />
                              </button>
                            </div>
                          ) : (
                            <div>
                              <h3 className="text-white font-medium">{resume.title}</h3>
                              <p className="text-sm text-gray-400">{resume.file_name}</p>
                            </div>
                          )}
                        </div>
                        
                        <div className="text-gray-300">
                          {(resume.file_size / 1024).toFixed(1)} KB
                        </div>
                        
                        <div className="text-gray-300">
                          {formatDistanceToNow(new Date(resume.uploaded_at), { addSuffix: true })}
                        </div>
                        
                        <div>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            resume.processing_status === 'completed' ? 'bg-green-600/20 text-green-400' :
                            resume.processing_status === 'processing' ? 'bg-blue-600/20 text-blue-400' :
                            resume.processing_status === 'pending' ? 'bg-yellow-600/20 text-yellow-400' :
                            resume.processing_status === 'failed' ? 'bg-red-600/20 text-red-400' :
                            'bg-gray-600/20 text-gray-400'
                          }`}>
                            {getStatusText(resume.processing_status)}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-end space-x-2">
                          {resume.is_active && (
                            <span className="px-2 py-1 bg-indigo-600/20 text-indigo-400 text-xs rounded-full flex items-center space-x-1">
                              <FiStar size={12} />
                              <span>Active</span>
                            </span>
                          )}
                          
                          <button
                            onClick={() => fetchResumeData(resume.id)}
                            disabled={!resume.is_processed}
                            className={`p-2 rounded-lg transition-colors ${
                              resume.is_processed
                                ? 'hover:bg-gray-700 text-gray-400 hover:text-white'
                                : 'text-gray-600 cursor-not-allowed'
                            }`}
                            title="View parsed data"
                          >
                            <FiEye size={16} />
                          </button>
                          
                          <button
                            onClick={() => {
                              setEditingResume(resume.id);
                              setEditTitle(resume.title);
                            }}
                            className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
                            title="Edit"
                          >
                            <FiEdit2 size={16} />
                          </button>
                          
                          <button
                            onClick={() => reprocessResume(resume.id)}
                            disabled={resume.processing_status === 'processing' || resume.processing_status === 'pending'}
                            className={`p-2 rounded-lg transition-colors ${
                              resume.processing_status === 'processing' || resume.processing_status === 'pending'
                                ? 'text-gray-600 cursor-not-allowed'
                                : 'hover:bg-gray-700 text-gray-400 hover:text-white'
                            }`}
                            title="Reprocess"
                          >
                            <FiRefreshCw size={16} className={resume.processing_status === 'processing' ? 'animate-spin' : ''} />
                          </button>
                          
                          {!resume.is_active && (
                            <button
                              onClick={() => setActiveResume(resume.id)}
                              className="p-2 hover:bg-indigo-600/20 rounded-lg text-indigo-400 hover:text-indigo-300 transition-colors"
                              title="Set as active"
                            >
                              <FiStar size={16} />
                            </button>
                          )}
                          
                          <button
                            onClick={() => deleteResume(resume.id)}
                            className="p-2 hover:bg-red-600/20 rounded-lg text-red-400 hover:text-red-300 transition-colors"
                            title="Delete"
                          >
                            <FiTrash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Upload Modal */}
        <AnimatePresence>
          {showUploadModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowUploadModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-md w-full border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-2xl font-bold text-white mb-6">Upload Resume</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Resume Title
                    </label>
                    <input
                      type="text"
                      value={uploadForm.title}
                      onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                      placeholder="e.g., Software Engineer Resume"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      File
                    </label>
                    <div className="border-2 border-dashed border-gray-600 rounded-xl p-4">
                      <p className="text-gray-400 text-sm mb-2">
                        {uploadForm.file ? uploadForm.file.name : 'No file selected'}
                      </p>
                      <button
                        {...getRootProps()}
                        className="w-full px-4 py-2 bg-indigo-600/20 text-indigo-400 rounded-lg hover:bg-indigo-600/30 transition-colors"
                      >
                        Choose File
                      </button>
                      <input {...getInputProps()} />
                    </div>
                  </div>

                  <div className="flex space-x-4 pt-4">
                    <Button
                      onClick={handleUpload}
                      loading={uploading}
                      fullWidth
                    >
                      Upload
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => setShowUploadModal(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Resume Data Modal */}
<AnimatePresence>
  {showDataModal && selectedData && (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={() => setShowDataModal(false)}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-gray-800 rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-2xl font-bold text-white">Parsed Resume Data</h3>
          <button
            onClick={() => setShowDataModal(false)}
            className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
          >
            <FiX size={24} />
          </button>
        </div>

        <div className="space-y-6">
          {/* Personal Information */}
          <div className="bg-gray-700/30 rounded-xl p-6">
            <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
              <FiUser className="text-indigo-400" />
              <span>Personal Information</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedData.full_name && (
                <div>
                  <p className="text-sm text-gray-400">Full Name</p>
                  <p className="text-white">{selectedData.full_name}</p>
                </div>
              )}
              {selectedData.email && (
                <div>
                  <p className="text-sm text-gray-400">Email</p>
                  <p className="text-white flex items-center space-x-2">
                    <FiMail className="w-4 h-4 text-gray-400" />
                    <span>{selectedData.email}</span>
                  </p>
                </div>
              )}
              {selectedData.phone && (
                <div>
                  <p className="text-sm text-gray-400">Phone</p>
                  <p className="text-white flex items-center space-x-2">
                    <FiPhone className="w-4 h-4 text-gray-400" />
                    <span>{selectedData.phone}</span>
                  </p>
                </div>
              )}
              {selectedData.location && (
                <div>
                  <p className="text-sm text-gray-400">Location</p>
                  <p className="text-white flex items-center space-x-2">
                    <FiMapPin className="w-4 h-4 text-gray-400" />
                    <span>{selectedData.location}</span>
                  </p>
                </div>
              )}
              {selectedData.linkedin_url && (
                <div>
                  <p className="text-sm text-gray-400">LinkedIn</p>
                  <a href={selectedData.linkedin_url} target="_blank" rel="noopener noreferrer" 
                     className="text-indigo-400 hover:text-indigo-300 flex items-center space-x-2">
                    <FiLinkedin className="w-4 h-4" />
                    <span>Profile</span>
                  </a>
                </div>
              )}
              {selectedData.github_url && (
                <div>
                  <p className="text-sm text-gray-400">GitHub</p>
                  <a href={selectedData.github_url} target="_blank" rel="noopener noreferrer" 
                     className="text-indigo-400 hover:text-indigo-300 flex items-center space-x-2">
                    <FiGithub className="w-4 h-4" />
                    <span>Profile</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Professional Summary */}
          {selectedData.professional_summary && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiBriefcase className="text-indigo-400" />
                <span>Professional Summary</span>
              </h4>
              <p className="text-gray-300">{selectedData.professional_summary}</p>
            </div>
          )}

          {/* Skills */}
          {selectedData.skills && selectedData.skills.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiCode className="text-indigo-400" />
                <span>Skills</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(selectedData.skills) ? (
                  selectedData.skills.map((skill, index) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30"
                    >
                      {skill}
                    </span>
                  ))
                ) : typeof selectedData.skills === 'string' ? (
                  <span className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30">
                    {selectedData.skills}
                  </span>
                ) : null}
              </div>
            </div>
          )}

          {/* Experience */}
          {selectedData.experience && selectedData.experience.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiBriefcase className="text-indigo-400" />
                <span>Experience</span>
              </h4>
              <div className="space-y-4">
                {Array.isArray(selectedData.experience) ? (
                  selectedData.experience.map((exp, index) => (
                    <div key={index} className="border-l-2 border-indigo-600 pl-4">
                      <h5 className="text-white font-semibold">{exp.title || 'Position'}</h5>
                      <p className="text-indigo-400 text-sm">{exp.company || ''}</p>
                      <p className="text-gray-400 text-sm mt-1">{exp.duration || ''}</p>
                      <p className="text-gray-300 mt-2">{exp.description || ''}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400">Experience data format not recognized</p>
                )}
              </div>
            </div>
          )}

          {/* Education */}
          {selectedData.education && selectedData.education.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiBookOpen className="text-indigo-400" />
                <span>Education</span>
              </h4>
              <div className="space-y-4">
                {Array.isArray(selectedData.education) ? (
                  selectedData.education.map((edu, index) => (
                    <div key={index} className="border-l-2 border-indigo-600 pl-4">
                      <h5 className="text-white font-semibold">{edu.degree || 'Degree'}</h5>
                      <p className="text-indigo-400 text-sm">{edu.institution || ''}</p>
                      <p className="text-gray-400 text-sm mt-1">{edu.year || ''}</p>
                      {edu.gpa && (
                        <p className="text-gray-300 text-sm mt-1">GPA: {edu.gpa}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400">Education data format not recognized</p>
                )}
              </div>
            </div>
          )}

          {/* Projects - FIXED VERSION */}
          {selectedData.projects && selectedData.projects.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiCode className="text-indigo-400" />
                <span>Projects</span>
              </h4>
              <div className="space-y-4">
                {Array.isArray(selectedData.projects) ? (
                  selectedData.projects.map((project, index) => (
                    <div key={index} className="border-l-2 border-indigo-600 pl-4">
                      <h5 className="text-white font-semibold">{project.name || 'Unnamed Project'}</h5>
                      <p className="text-gray-300 text-sm mt-1">{project.description || ''}</p>
                      {project.technologies && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {Array.isArray(project.technologies) ? (
                            project.technologies.map((tech, i) => (
                              <span key={i} className="text-xs px-2 py-1 bg-gray-600/50 rounded-full text-gray-300">
                                {tech}
                              </span>
                            ))
                          ) : typeof project.technologies === 'string' ? (
                            project.technologies.split(',').map((tech, i) => (
                              <span key={i} className="text-xs px-2 py-1 bg-gray-600/50 rounded-full text-gray-300">
                                {tech.trim()}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs px-2 py-1 bg-gray-600/50 rounded-full text-gray-300">
                              {String(project.technologies)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400">Projects data format not recognized</p>
                )}
              </div>
            </div>
          )}

          {/* Certifications */}
          {selectedData.certifications && selectedData.certifications.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiAward className="text-indigo-400" />
                <span>Certifications</span>
              </h4>
              <ul className="space-y-2">
                {Array.isArray(selectedData.certifications) ? (
                  selectedData.certifications.map((cert, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <FiCheck className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-300">{cert}</span>
                    </li>
                  ))
                ) : typeof selectedData.certifications === 'string' ? (
                  <li className="flex items-start space-x-2">
                    <FiCheck className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-300">{selectedData.certifications}</span>
                  </li>
                ) : null}
              </ul>
            </div>
          )}

          {/* Languages */}
          {selectedData.languages && selectedData.languages.length > 0 && (
            <div className="bg-gray-700/30 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <FiGlobe className="text-indigo-400" />
                <span>Languages</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(selectedData.languages) ? (
                  selectedData.languages.map((lang, index) => (
                    <span key={index} className="px-3 py-1 bg-gray-600/50 text-gray-300 rounded-full text-sm">
                      {lang}
                    </span>
                  ))
                ) : typeof selectedData.languages === 'string' ? (
                  <span className="px-3 py-1 bg-gray-600/50 text-gray-300 rounded-full text-sm">
                    {selectedData.languages}
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={() => setShowDataModal(false)}>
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

export default ResumeManager;