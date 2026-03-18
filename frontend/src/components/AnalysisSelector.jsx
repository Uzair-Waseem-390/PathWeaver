import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiX, 
  FiBriefcase, 
  FiMapPin, 
  FiStar, 
  FiClock,
  FiSearch,
  FiCheckCircle,
  FiAlertCircle
} from 'react-icons/fi';
import Button from './Button';
import LoadingSpinner from './LoadingSpinner';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';

const AnalysisSelector = ({ onClose, onSelect, apiBaseUrl }) => {
  const [analyses, setAnalyses] = useState([]);
  const [filteredAnalyses, setFilteredAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    fetchAnalyses();
  }, []);

  useEffect(() => {
    filterAnalyses();
  }, [searchTerm, analyses]);

  const fetchAnalyses = async () => {
    try {
      const response = await axios.get(`${apiBaseUrl}/api/jobs/analyses/`);
      setAnalyses(response.data.results || []);
      setFilteredAnalyses(response.data.results || []);
    } catch (error) {
      console.error('Failed to fetch analyses:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAnalyses = () => {
    if (!searchTerm) {
      setFilteredAnalyses(analyses);
      return;
    }

    const filtered = analyses.filter(a => 
      a.job_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.job_company?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredAnalyses(filtered);
  };

  const handleSelect = () => {
    const selected = analyses.find(a => a.id === selectedId);
    if (selected) {
      onSelect(selected);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-400 bg-green-600/20 border-green-600/30';
    if (score >= 60) return 'text-yellow-400 bg-yellow-600/20 border-yellow-600/30';
    return 'text-gray-400 bg-gray-600/20 border-gray-600/30';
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
        className="bg-gray-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Fixed at top */}
        <div className="flex-none px-6 py-4 border-b border-gray-700">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-2xl font-bold text-white">Select Job Analysis</h3>
              <p className="text-gray-400 mt-1">Choose a job analysis to build a resume for</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
            >
              <FiX size={24} />
            </button>
          </div>
        </div>

        {/* Search - Fixed below header */}
        <div className="flex-none px-6 py-4 border-b border-gray-700">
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

        {/* Results - Scrollable area with fixed height */}
        <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: '400px' }}>
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <LoadingSpinner size="lg" />
            </div>
          ) : filteredAnalyses.length > 0 ? (
            <div className="space-y-4">
              {filteredAnalyses.map((analysis) => (
                <div
                  key={analysis.id}
                  onClick={() => setSelectedId(analysis.id)}
                  className={`p-5 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedId === analysis.id
                      ? 'border-indigo-600 bg-indigo-600/10'
                      : 'border-gray-700 hover:border-indigo-600/50 bg-gray-700/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <h4 className="text-lg font-semibold text-white">{analysis.job_title}</h4>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getScoreColor(analysis.match_score)}`}>
                        {analysis.match_score}% Match
                      </span>
                    </div>
                    {selectedId === analysis.id && (
                      <FiCheckCircle className="w-5 h-5 text-indigo-400" />
                    )}
                  </div>
                  
                  <p className="text-indigo-400 text-sm mb-3">{analysis.job_company}</p>
                  
                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
                    <span className="flex items-center">
                      <FiBriefcase className="mr-1" size={12} />
                      {analysis.job_source}
                    </span>
                    {analysis.job_location && (
                      <span className="flex items-center">
                        <FiMapPin className="mr-1" size={12} />
                        {analysis.job_location}
                      </span>
                    )}
                    <span className="flex items-center">
                      <FiClock className="mr-1" size={12} />
                      {formatDistanceToNow(new Date(analysis.analyzed_at), { addSuffix: true })}
                    </span>
                  </div>

                  {analysis.matching_skills && analysis.matching_skills.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-700">
                      <p className="text-xs text-gray-400 mb-2">Matching Skills:</p>
                      <div className="flex flex-wrap gap-1">
                        {analysis.matching_skills.slice(0, 5).map((skill, i) => (
                          <span key={i} className="px-2 py-1 bg-green-600/20 text-green-400 text-xs rounded-full">
                            {skill}
                          </span>
                        ))}
                        {analysis.matching_skills.length > 5 && (
                          <span className="px-2 py-1 bg-gray-600/20 text-gray-400 text-xs rounded-full">
                            +{analysis.matching_skills.length - 5}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64">
              <FiAlertCircle className="w-12 h-12 text-gray-500 mb-4" />
              <p className="text-gray-400">No job analyses found</p>
            </div>
          )}
        </div>

        {/* Footer with buttons - Fixed at bottom */}
        <div className="flex-none px-6 py-4 border-t border-gray-700 bg-gray-900/50 rounded-b-2xl">
          <div className="flex justify-end space-x-4">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handleSelect}
              disabled={!selectedId}
            >
              Build Resume
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AnalysisSelector;