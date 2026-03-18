import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiX, 
  FiBriefcase, 
  FiMail, 
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiSearch
} from 'react-icons/fi';
import Button from './Button';
import LoadingSpinner from './LoadingSpinner';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';

const BuiltResumeSelector = ({ onClose, onSelect, apiBaseUrl }) => {
  const [resumes, setResumes] = useState([]);
  const [filteredResumes, setFilteredResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    fetchBuiltResumes();
  }, []);

  useEffect(() => {
    filterResumes();
  }, [searchTerm, resumes]);

  const fetchBuiltResumes = async () => {
    try {
      const response = await axios.get(`${apiBaseUrl}/api/mailer/built-resumes/`);
      setResumes(response.data.results || []);
      setFilteredResumes(response.data.results || []);
    } catch (error) {
      console.error('Failed to fetch built resumes:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterResumes = () => {
    if (!searchTerm) {
      setFilteredResumes(resumes);
      return;
    }

    const filtered = resumes.filter(r => 
      r.job_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.job_company?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredResumes(filtered);
  };

  const handleSelect = () => {
    const selected = resumes.find(r => r.id === selectedId);
    if (selected) {
      onSelect(selected);
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'completed':
        return <FiCheckCircle className="w-4 h-4 text-green-400" />;
      case 'building':
      case 'pending':
        return <FiClock className="w-4 h-4 text-yellow-400" />;
      case 'failed':
        return <FiAlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <FiClock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'completed':
        return 'text-green-400 bg-green-600/20';
      case 'building':
      case 'pending':
        return 'text-yellow-400 bg-yellow-600/20';
      case 'failed':
        return 'text-red-400 bg-red-600/20';
      default:
        return 'text-gray-400 bg-gray-600/20';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-gray-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden border border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-6 border-b border-gray-700">
          <div>
            <h3 className="text-2xl font-bold text-white">Select Built Resume</h3>
            <p className="text-gray-400 mt-1">Choose a resume to send email for</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
          >
            <FiX size={24} />
          </button>
        </div>

        <div className="p-6 border-b border-gray-700">
          <div className="relative">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search jobs or companies..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-12 pr-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-250px)]">
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : filteredResumes.length > 0 ? (
            <div className="space-y-4">
              {filteredResumes.map((resume) => (
                <div
                  key={resume.id}
                  onClick={() => setSelectedId(resume.id)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedId === resume.id
                      ? 'border-indigo-600 bg-indigo-600/10'
                      : 'border-gray-700 hover:border-indigo-600/50 bg-gray-700/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(resume.status)}
                        <h4 className="text-lg font-semibold text-white">{resume.job_title}</h4>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(resume.status)}`}>
                          {resume.status}
                        </span>
                      </div>
                      <p className="text-indigo-400 text-sm mt-1">{resume.job_company}</p>
                      <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                        <span className="flex items-center">
                          <FiBriefcase className="mr-1" size={12} />
                          {resume.job_source}
                        </span>
                        <span className="flex items-center">
                          <FiMail className="mr-1" size={12} />
                          {resume.email_sent ? 'Email sent' : 'Email pending'}
                        </span>
                        <span className="flex items-center">
                          <FiClock className="mr-1" size={12} />
                          {formatDistanceToNow(new Date(resume.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    {resume.match_score && (
                      <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                        resume.match_score >= 80 ? 'text-green-400 bg-green-600/20' : 'text-yellow-400 bg-yellow-600/20'
                      }`}>
                        {resume.match_score}% Match
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-400">No built resumes found</p>
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-4 p-6 border-t border-gray-700">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSelect}
            disabled={!selectedId}
          >
            Send Email
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default BuiltResumeSelector;