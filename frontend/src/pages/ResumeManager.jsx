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
  FiEye
} from 'react-icons/fi';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Button from '../components/Button';
import toast from 'react-hot-toast';

const ResumeManager = () => {
  const { user } = useAuth();
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);
  const [parsedData, setParsedData] = useState(null);

  useEffect(() => {
    fetchResumes();
  }, []);

  const fetchResumes = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/resumes/`);
      setResumes(response.data);
      
      // Find active resume
      const active = response.data.find(r => r.is_active);
      if (active) {
        setSelectedResume(active);
        fetchParsedData(active.id);
      }
    } catch (error) {
      console.error('Failed to fetch resumes:', error);
      toast.error('Failed to load resumes');
    } finally {
      setLoading(false);
    }
  };

  const fetchParsedData = async (resumeId) => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/resumes/${resumeId}/parse/`);
      setParsedData(response.data);
    } catch (error) {
      console.error('Failed to fetch parsed data:', error);
    }
  };

  const onDrop = async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('resume', file);

    setUploading(true);
    try {
      const response = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/resumes/upload/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      toast.success('Resume uploaded successfully');
      fetchResumes();
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error(error.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    maxFiles: 1,
    maxSize: 5242880, // 5MB
  });

  const setActiveResume = async (resumeId) => {
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/resumes/${resumeId}/set-active/`);
      toast.success('Active resume updated');
      fetchResumes();
    } catch (error) {
      toast.error('Failed to update active resume');
    }
  };

  const deleteResume = async (resumeId) => {
    if (!confirm('Are you sure you want to delete this resume?')) return;

    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/resumes/${resumeId}/`);
      toast.success('Resume deleted');
      fetchResumes();
      if (selectedResume?.id === resumeId) {
        setSelectedResume(null);
        setParsedData(null);
      }
    } catch (error) {
      toast.error('Failed to delete resume');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Resume Manager</h1>
          <p className="text-gray-400 mt-2">
            Upload and manage your resumes. Your active resume is used for job matching.
          </p>
        </div>
      </div>

      {/* Upload Area */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        {...getRootProps()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragActive
            ? 'border-indigo-600 bg-indigo-600/10'
            : 'border-gray-600 hover:border-indigo-600 hover:bg-gray-800/50'
        }`}
      >
        <input {...getInputProps()} />
        <FiUpload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        {uploading ? (
          <div className="space-y-3">
            <LoadingSpinner size="md" />
            <p className="text-gray-400">Uploading...</p>
          </div>
        ) : (
          <>
            <p className="text-white font-semibold mb-2">
              {isDragActive ? 'Drop your resume here' : 'Drag & drop your resume here'}
            </p>
            <p className="text-gray-400 text-sm">
              or click to browse (PDF, DOCX up to 5MB)
            </p>
          </>
        )}
      </motion.div>

      {/* Resumes List */}
      {resumes.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold text-white">Your Resumes</h2>
          
          <AnimatePresence>
            {resumes.map((resume, index) => (
              <motion.div
                key={resume.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.1 }}
                className={`bg-gray-800/50 backdrop-blur-xl border rounded-2xl p-6 transition-all duration-300 ${
                  resume.is_active
                    ? 'border-indigo-600 bg-indigo-600/5'
                    : 'border-gray-700/50 hover:border-indigo-600/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className={`p-3 rounded-xl ${
                      resume.is_active ? 'bg-indigo-600/20' : 'bg-gray-700/50'
                    }`}>
                      <FiFileText className={`w-6 h-6 ${
                        resume.is_active ? 'text-indigo-400' : 'text-gray-400'
                      }`} />
                    </div>
                    <div>
                      <h3 className="text-white font-semibold flex items-center space-x-2">
                        <span>{resume.file_name}</span>
                        {resume.is_active && (
                          <span className="px-2 py-1 bg-indigo-600/20 text-indigo-400 text-xs rounded-full flex items-center space-x-1">
                            <FiStar size={12} />
                            <span>Active</span>
                          </span>
                        )}
                      </h3>
                      <p className="text-sm text-gray-400">
                        Uploaded {new Date(resume.uploaded_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedResume(resume);
                        fetchParsedData(resume.id);
                      }}
                    >
                      <FiEye size={16} />
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(resume.file_url, '_blank')}
                    >
                      <FiDownload size={16} />
                    </Button>

                    {!resume.is_active && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setActiveResume(resume.id)}
                      >
                        Set Active
                      </Button>
                    )}

                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => deleteResume(resume.id)}
                    >
                      <FiTrash2 size={16} />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Parsed Resume Data */}
      {selectedResume && parsedData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-6 space-y-6"
        >
          <h2 className="text-xl font-semibold text-white">Parsed Resume Data</h2>

          {/* Personal Info */}
          {parsedData.personal_info && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Personal Information</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Object.entries(parsedData.personal_info).map(([key, value]) => (
                  <div key={key} className="bg-gray-700/30 rounded-xl p-4">
                    <p className="text-sm text-gray-400 capitalize">{key.replace('_', ' ')}</p>
                    <p className="text-white font-medium">{value || 'Not provided'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Skills */}
          {parsedData.skills && parsedData.skills.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Skills</h3>
              <div className="flex flex-wrap gap-2">
                {parsedData.skills.map((skill, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Experience */}
          {parsedData.experience && parsedData.experience.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Experience</h3>
              <div className="space-y-4">
                {parsedData.experience.map((exp, index) => (
                  <div key={index} className="bg-gray-700/30 rounded-xl p-4">
                    <h4 className="text-white font-semibold">{exp.title}</h4>
                    <p className="text-indigo-400 text-sm">{exp.company}</p>
                    <p className="text-gray-400 text-sm mt-1">{exp.duration}</p>
                    <p className="text-gray-300 mt-2">{exp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Education */}
          {parsedData.education && parsedData.education.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Education</h3>
              <div className="space-y-4">
                {parsedData.education.map((edu, index) => (
                  <div key={index} className="bg-gray-700/30 rounded-xl p-4">
                    <h4 className="text-white font-semibold">{edu.degree}</h4>
                    <p className="text-indigo-400 text-sm">{edu.institution}</p>
                    <p className="text-gray-400 text-sm mt-1">{edu.year}</p>
                    {edu.gpa && (
                      <p className="text-gray-300 text-sm mt-1">GPA: {edu.gpa}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Projects */}
          {parsedData.projects && parsedData.projects.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Projects</h3>
              <div className="space-y-4">
                {parsedData.projects.map((project, index) => (
                  <div key={index} className="bg-gray-700/30 rounded-xl p-4">
                    <h4 className="text-white font-semibold">{project.name}</h4>
                    <p className="text-gray-300 text-sm mt-1">{project.description}</p>
                    {project.technologies && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {project.technologies.map((tech, i) => (
                          <span key={i} className="text-xs px-2 py-1 bg-gray-600/50 rounded-full text-gray-300">
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Achievements */}
          {parsedData.achievements && parsedData.achievements.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-white mb-3">Achievements</h3>
              <ul className="space-y-2">
                {parsedData.achievements.map((achievement, index) => (
                  <li key={index} className="flex items-start space-x-2">
                    <FiCheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-300">{achievement}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};

export default ResumeManager;