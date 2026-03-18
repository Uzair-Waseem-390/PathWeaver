import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { 
  FiUser, 
  FiMail, 
  FiMapPin, 
  FiGlobe, 
  FiKey,
  FiLock,
  FiBell,
  FiCpu,
  FiClock,
  FiCalendar,
  FiSave,
  FiEdit2,
  FiTrash2,
  FiAlertCircle,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiSmartphone,
  FiLink,
  FiGithub,
  FiLinkedin,
  FiBriefcase,
  FiAward,
  FiBookOpen,
  FiCode,
  FiX
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/Button';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Profile = () => {
  const { user, updateUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('personal');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [keywords, setKeywords] = useState([]);
  const [keywordInput, setKeywordInput] = useState('');

  const navigate = useNavigate();
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm({
    defaultValues: {
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      email: user?.email || '',
      city: user?.city || '',
      country: user?.country || '',
      gemini_api_key: '',
      phone_number: '',
      linkedin_url: '',
      github_url: '',
      portfolio_url: '',
      scraping_frequency: user?.scraping_frequency || 60,
      job_freshness_hours: user?.job_freshness_hours || 24,
    }
  });

  // Watch for changes
  const watchGeminiKey = watch('gemini_api_key');

  // Fetch profile data
  useEffect(() => {
    if (user) {
      fetchProfileData();
      setKeywords(user.keywords || []);
    }
  }, [user]);

  useEffect(() => {
    if (profileData) {
      setValue('phone_number', profileData.phone_number || '');
      setValue('linkedin_url', profileData.linkedin_url || '');
      setValue('github_url', profileData.github_url || '');
      setValue('portfolio_url', profileData.portfolio_url || '');
    }
    // Don't set the API key value in the form - keep it empty for security
    setValue('gemini_api_key', '');
  }, [profileData, setValue]);

  const fetchProfileData = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/auth/me/profile/`);
      setProfileData(response.data);
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  };

  const updateUserProfile = async (data) => {
    setLoading(true);
    try {
      // Prepare user update data - only include fields that have values
      const userUpdateData = {
        first_name: data.first_name || '',
        last_name: data.last_name || '',
        city: data.city || '',
        country: data.country || '',
        keywords: keywords,
        scraping_frequency: parseInt(data.scraping_frequency) || 60,
        job_freshness_hours: parseInt(data.job_freshness_hours) || 24
      };
      
      // Handle Gemini API key
      if (data.gemini_api_key) {
        if (data.gemini_api_key === '__REMOVE__') {
          // Special flag to remove API key
          userUpdateData.gemini_api_key = '';
        } else if (!data.gemini_api_key.startsWith('****')) {
          // Only include if it's a new key (not the masked version)
          userUpdateData.gemini_api_key = data.gemini_api_key.trim();
        }
      }
      // If no API key provided, don't include it (keeps existing)

      console.log('Sending update data:', userUpdateData);

      // 1. Update user details via PUT to me/update/
      await axios.put(`${API_BASE_URL}/api/auth/me/update/`, userUpdateData);
      
      // 2. Update profile via PUT to me/profile/
      await axios.put(`${API_BASE_URL}/api/auth/me/profile/`, {
        phone_number: data.phone_number || '',
        linkedin_url: data.linkedin_url || '',
        github_url: data.github_url || '',
        portfolio_url: data.portfolio_url || ''
      });

      toast.success('Profile updated successfully');
      setIsEditing(false);
      
      // Refresh user data
      const userResponse = await axios.get(`${API_BASE_URL}/api/auth/me/`);
      // Update user in context
      await updateUser(userResponse.data);
      
      fetchProfileData();
      
      // Clear API key field after successful update
      setValue('gemini_api_key', '');
    } catch (error) {
      console.error('Update error:', error);
      console.error('Error response:', error.response?.data);
      
      // Handle specific error messages
      if (error.response?.data?.gemini_api_key) {
        toast.error(`Gemini API Key: ${error.response.data.gemini_api_key}`);
      } else if (error.response?.data?.error) {
        toast.error(error.response.data.error);
      } else if (error.response?.data) {
        // Handle field-specific errors
        const errors = error.response.data;
        Object.keys(errors).forEach(key => {
          if (Array.isArray(errors[key])) {
            toast.error(`${key}: ${errors[key][0]}`);
          } else if (typeof errors[key] === 'string') {
            toast.error(`${key}: ${errors[key]}`);
          }
        });
      } else {
        toast.error('Failed to update profile');
      }
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (data) => {
    setLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/auth/me/change-password/`, {
        old_password: data.old_password,
        new_password: data.new_password,
        confirm_new_password: data.confirm_new_password
      });
      toast.success('Password changed successfully');
      // Reset form
      document.getElementById('password-form').reset();
    } catch (error) {
      console.error('Password change error:', error);
      const errorMsg = error.response?.data?.old_password || 
                      error.response?.data?.new_password ||
                      error.response?.data?.error || 
                      'Failed to change password';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const deleteAccount = async () => {
    setLoading(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/auth/me/delete/`);
      toast.success('Account deleted successfully');
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(error.response?.data?.error || 'Failed to delete account');
    } finally {
      setLoading(false);
      setShowDeleteConfirm(false);
    }
  };

  const addKeyword = () => {
    if (keywordInput.trim() && !keywords.includes(keywordInput.trim())) {
      setKeywords([...keywords, keywordInput.trim()]);
      setKeywordInput('');
    }
  };

  const removeKeyword = (keywordToRemove) => {
    setKeywords(keywords.filter(k => k !== keywordToRemove));
  };

  const handleRemoveApiKey = () => {
    if (confirm('Are you sure you want to remove your Gemini API key?')) {
      setValue('gemini_api_key', '__REMOVE__');
    }
  };

  const tabs = [
    { id: 'personal', label: 'Personal Info', icon: FiUser },
    { id: 'professional', label: 'Professional', icon: FiBriefcase },
    { id: 'preferences', label: 'Preferences', icon: FiCpu },
    { id: 'security', label: 'Security', icon: FiLock },
  ];

  if (!user) {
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
          className="mb-8 flex justify-between items-center"
        >
          <div>
            <h1 className="text-4xl font-bold text-white">Profile Settings</h1>
            <p className="text-gray-400 mt-2">Manage your account and professional information</p>
          </div>
          {!isEditing && activeTab !== 'security' && (
            <Button
              onClick={() => setIsEditing(true)}
              icon={FiEdit2}
              variant="primary"
            >
              Edit Profile
            </Button>
          )}
        </motion.div>

        {/* Profile Overview Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-r from-indigo-600/10 to-purple-600/10 backdrop-blur-xl border border-indigo-600/20 rounded-2xl p-6 mb-8"
        >
          <div className="flex items-center space-x-6">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 flex items-center justify-center">
                <span className="text-white text-4xl font-bold">
                  {user.first_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-white">
                {user.first_name || user.last_name 
                  ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
                  : 'Welcome to PathWeaver!'}
              </h2>
              <p className="text-indigo-400">{user.email}</p>
              <div className="flex items-center space-x-4 mt-2">
                <span className="flex items-center space-x-1 text-sm text-gray-400">
                  <FiMapPin size={14} />
                  <span>{user.city || user.country ? `${user.city || ''}${user.city && user.country ? ', ' : ''}${user.country || ''}` : 'Location not set'}</span>
                </span>
                <span className="flex items-center space-x-1 text-sm text-gray-400">
                  <FiClock size={14} />
                  <span>Member since {new Date(user.created_at || Date.now()).toLocaleDateString()}</span>
                </span>
              </div>
            </div>
            <div className="flex space-x-2">
              {profileData?.linkedin_url && (
                <a
                  href={profileData.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-gray-800/50 rounded-xl text-gray-400 hover:text-white hover:bg-gray-700/50 transition-all"
                >
                  <FiLinkedin size={20} />
                </a>
              )}
              {profileData?.github_url && (
                <a
                  href={profileData.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-gray-800/50 rounded-xl text-gray-400 hover:text-white hover:bg-gray-700/50 transition-all"
                >
                  <FiGithub size={20} />
                </a>
              )}
              {profileData?.portfolio_url && (
                <a
                  href={profileData.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-gray-800/50 rounded-xl text-gray-400 hover:text-white hover:bg-gray-700/50 transition-all"
                >
                  <FiLink size={20} />
                </a>
              )}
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
                  onClick={() => {
                    setActiveTab(tab.id);
                    setIsEditing(false);
                  }}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-indigo-500 text-indigo-400'
                      : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                  }`}
                >
                  <Icon size={18} />
                  <span>{tab.label}</span>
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
          className="bg-gray-800/50 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-8"
        >
          {/* Personal Info Tab */}
          {activeTab === 'personal' && (
            <div className="space-y-6">
              {!isEditing ? (
                // View Mode
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-gray-400">Full Name</label>
                      <p className="text-white font-medium">
                        {user.first_name || user.last_name 
                          ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                          : 'Not provided'}
                      </p>
                    </div>
                    <div>
                      <label className="text-sm text-gray-400">Email Address</label>
                      <p className="text-white font-medium">{user.email}</p>
                    </div>
                    <div>
                      <label className="text-sm text-gray-400">Location</label>
                      <p className="text-white font-medium">
                        {user.city || user.country 
                          ? `${user.city || ''}${user.city && user.country ? ', ' : ''}${user.country || ''}`
                          : 'Not provided'}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-gray-400">Gemini API Key</label>
                      <div className="flex items-center space-x-2">
                        <p className="text-white font-medium">
                          {user.gemini_api_key ? '••••••••' + user.gemini_api_key.slice(-4) : 'Not configured'}
                        </p>
                        {user.gemini_api_key && (
                          <FiCheckCircle className="w-4 h-4 text-green-400" />
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm text-gray-400">Job Keywords</label>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {user.keywords?.length > 0 ? (
                          user.keywords.map((keyword) => (
                            <span
                              key={keyword}
                              className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30"
                            >
                              {keyword}
                            </span>
                          ))
                        ) : (
                          <p className="text-gray-500">No keywords set</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                // Edit Mode
                <form onSubmit={handleSubmit(updateUserProfile)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        First Name
                      </label>
                      <input
                        type="text"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('first_name')}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Last Name
                      </label>
                      <input
                        type="text"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('last_name')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white bg-gray-800/50 cursor-not-allowed"
                      {...register('email')}
                      disabled
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        City
                      </label>
                      <input
                        type="text"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('city')}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Country
                      </label>
                      <input
                        type="text"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('country')}
                      />
                    </div>
                  </div>

                  {/* Gemini API Key */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Gemini API Key
                    </label>
                    <div className="relative">
                      <FiKey className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type={apiKeyVisible ? 'text' : 'password'}
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-12 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        placeholder={user.gemini_api_key ? 'Enter new API key to update' : 'Enter your Gemini API key'}
                        {...register('gemini_api_key')}
                      />
                      <button
                        type="button"
                        onClick={() => setApiKeyVisible(!apiKeyVisible)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        {apiKeyVisible ? <FiEyeOff size={20} /> : <FiEye size={20} />}
                      </button>
                    </div>
                    {user.gemini_api_key && (
                      <div className="mt-2 flex items-center justify-between">
                        <p className="text-xs text-gray-500">
                          Current key: ••••••••{user.gemini_api_key.slice(-4)} (leave blank to keep existing)
                        </p>
                        <button
                          type="button"
                          onClick={handleRemoveApiKey}
                          className="text-xs text-red-400 hover:text-red-300 transition-colors flex items-center space-x-1"
                        >
                          <FiTrash2 size={12} />
                          <span>Remove Key</span>
                        </button>
                      </div>
                    )}
                    {watchGeminiKey === '__REMOVE__' && (
                      <p className="text-xs text-red-400 mt-1">
                        API key will be removed on save
                      </p>
                    )}
                  </div>

                  {/* Keywords */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Job Keywords
                    </label>
                    <div className="flex space-x-2">
                      <input
                        type="text"
                        value={keywordInput}
                        onChange={(e) => setKeywordInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                        placeholder="Add a keyword"
                        className="flex-1 bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                      <button
                        type="button"
                        onClick={addKeyword}
                        className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
                      >
                        Add
                      </button>
                    </div>
                    {keywords.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {keywords.map((keyword) => (
                          <span
                            key={keyword}
                            className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-sm border border-indigo-600/30 flex items-center space-x-2"
                          >
                            <span>{keyword}</span>
                            <button
                              type="button"
                              onClick={() => removeKeyword(keyword)}
                              className="text-indigo-400 hover:text-indigo-300"
                            >
                              <FiX size={14} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center space-x-4 pt-4">
                    <Button type="submit" loading={loading} icon={FiSave}>
                      Save Changes
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Professional Info Tab */}
          {activeTab === 'professional' && (
            <div className="space-y-6">
              {!isEditing ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-sm text-gray-400">Phone Number</label>
                    <p className="text-white font-medium">{profileData?.phone_number || 'Not provided'}</p>
                  </div>
                  <div>
                    <label className="text-sm text-gray-400">LinkedIn</label>
                    {profileData?.linkedin_url ? (
                      <a href={profileData.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 block">
                        {profileData.linkedin_url}
                      </a>
                    ) : (
                      <p className="text-gray-500">Not provided</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm text-gray-400">GitHub</label>
                    {profileData?.github_url ? (
                      <a href={profileData.github_url} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 block">
                        {profileData.github_url}
                      </a>
                    ) : (
                      <p className="text-gray-500">Not provided</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm text-gray-400">Portfolio</label>
                    {profileData?.portfolio_url ? (
                      <a href={profileData.portfolio_url} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 block">
                        {profileData.portfolio_url}
                      </a>
                    ) : (
                      <p className="text-gray-500">Not provided</p>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(updateUserProfile)} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Phone Number
                    </label>
                    <div className="relative">
                      <FiSmartphone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type="tel"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        placeholder="+1 (555) 123-4567"
                        {...register('phone_number')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      LinkedIn URL
                    </label>
                    <div className="relative">
                      <FiLinkedin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type="url"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        placeholder="https://linkedin.com/in/username"
                        {...register('linkedin_url')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      GitHub URL
                    </label>
                    <div className="relative">
                      <FiGithub className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type="url"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        placeholder="https://github.com/username"
                        {...register('github_url')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Portfolio URL
                    </label>
                    <div className="relative">
                      <FiLink className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type="url"
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        placeholder="https://yourportfolio.com"
                        {...register('portfolio_url')}
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-4 pt-4">
                    <Button type="submit" loading={loading} icon={FiSave}>
                      Save Changes
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Preferences Tab */}
          {activeTab === 'preferences' && (
            <div className="space-y-6">
              {!isEditing ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-sm text-gray-400">Scraping Frequency</label>
                    <p className="text-white font-medium">{user.scraping_frequency || 60} minutes</p>
                  </div>
                  <div>
                    <label className="text-sm text-gray-400">Job Freshness</label>
                    <p className="text-white font-medium">{user.job_freshness_hours || 24} hours</p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(updateUserProfile)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Scraping Frequency (minutes)
                      </label>
                      <select
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('scraping_frequency')}
                      >
                        <option value="15">Every 15 minutes</option>
                        <option value="30">Every 30 minutes</option>
                        <option value="60">Every hour</option>
                        <option value="120">Every 2 hours</option>
                        <option value="360">Every 6 hours</option>
                        <option value="720">Every 12 hours</option>
                        <option value="1440">Once a day</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Job Freshness (hours)
                      </label>
                      <select
                        className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        {...register('job_freshness_hours')}
                      >
                        <option value="1">Last hour</option>
                        <option value="6">Last 6 hours</option>
                        <option value="12">Last 12 hours</option>
                        <option value="24">Last 24 hours</option>
                        <option value="48">Last 48 hours</option>
                        <option value="72">Last 3 days</option>
                        <option value="168">Last week</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4 pt-4">
                    <Button type="submit" loading={loading} icon={FiSave}>
                      Save Changes
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <div className="space-y-8">
              {/* Change Password Form */}
              <form id="password-form" onSubmit={handleSubmit(changePassword)} className="space-y-6">
                <h3 className="text-xl font-semibold text-white">Change Password</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Current Password
                  </label>
                  <div className="relative">
                    <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="password"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      placeholder="Enter current password"
                      {...register('old_password', { required: 'Current password is required' })}
                    />
                  </div>
                  {errors.old_password && (
                    <p className="mt-1 text-sm text-red-500">{errors.old_password.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    New Password
                  </label>
                  <div className="relative">
                    <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="password"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      placeholder="Enter new password"
                      {...register('new_password', { 
                        required: 'New password is required',
                        minLength: {
                          value: 8,
                          message: 'Password must be at least 8 characters'
                        }
                      })}
                    />
                  </div>
                  {errors.new_password && (
                    <p className="mt-1 text-sm text-red-500">{errors.new_password.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <FiLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      type="password"
                      className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      placeholder="Confirm new password"
                      {...register('confirm_new_password', { 
                        required: 'Please confirm your password',
                        validate: (value, formValues) => 
                          value === formValues.new_password || 'Passwords do not match'
                      })}
                    />
                  </div>
                  {errors.confirm_new_password && (
                    <p className="mt-1 text-sm text-red-500">{errors.confirm_new_password.message}</p>
                  )}
                </div>

                <Button type="submit" loading={loading}>
                  Update Password
                </Button>
              </form>

              {/* Danger Zone */}
              <div className="pt-6 border-t border-gray-700">
                <h3 className="text-xl font-semibold text-red-400 mb-4">Danger Zone</h3>
                <div className="bg-red-600/10 border border-red-600/20 rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-start space-x-3">
                      <FiAlertCircle className="w-6 h-6 text-red-400 mt-1" />
                      <div>
                        <h4 className="text-white font-semibold">Delete Account</h4>
                        <p className="text-gray-400 text-sm mt-1">
                          Once you delete your account, there is no going back. Please be certain.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="danger"
                      onClick={() => setShowDeleteConfirm(true)}
                    >
                      Delete Account
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* Delete Account Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
              onClick={() => setShowDeleteConfirm(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-gray-800 rounded-2xl p-8 max-w-md w-full border border-gray-700"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FiAlertCircle className="w-8 h-8 text-red-500" />
                </div>
                
                <h3 className="text-2xl font-bold text-white text-center mb-2">
                  Delete Account
                </h3>
                
                <p className="text-gray-400 text-center mb-6">
                  Are you sure you want to delete your account? This action cannot be undone. All your data will be permanently removed.
                </p>

                <div className="flex space-x-4">
                  <Button
                    variant="danger"
                    fullWidth
                    onClick={deleteAccount}
                    loading={loading}
                  >
                    Yes, Delete My Account
                  </Button>
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => setShowDeleteConfirm(false)}
                  >
                    Cancel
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

export default Profile;