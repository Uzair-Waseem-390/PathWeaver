import { createContext, useState, useContext, useEffect } from 'react';
import toast from 'react-hot-toast';

const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Load notifications from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('notifications');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setNotifications(parsed);
        setUnreadCount(parsed.filter(n => !n.read).length);
      } catch (e) {
        console.error('Failed to parse notifications', e);
      }
    }
  }, []);

  // Save notifications to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('notifications', JSON.stringify(notifications));
    setUnreadCount(notifications.filter(n => !n.read).length);
  }, [notifications]);

  const addNotification = (type, message, details = {}) => {
    const newNotification = {
      id: Date.now() + Math.random(),
      type,
      message,
      details,
      time: new Date().toISOString(),
      read: false
    };

    setNotifications(prev => [newNotification, ...prev]);

    // Show toast based on type
    switch(type) {
      case 'success':
        toast.success(message);
        break;
      case 'error':
        toast.error(message);
        break;
      case 'warning':
        toast.error(message);
        break;
      case 'info':
        toast.success(message);
        break;
      default:
        toast.success(message);
    }

    return newNotification.id;
  };

  const markAsRead = (id) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev =>
      prev.map(n => ({ ...n, read: true }))
    );
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Event listeners for various actions
  const notifyJobMatch = (jobTitle, company, score) => {
    return addNotification(
      'success',
      `🎯 New Job Match: ${jobTitle} at ${company}`,
      { jobTitle, company, score, type: 'job_match' }
    );
  };

  const notifyResumeProcessed = (resumeTitle, status) => {
    if (status === 'completed') {
      return addNotification(
        'success',
        `✅ Resume processed: ${resumeTitle}`,
        { resumeTitle, status, type: 'resume_processed' }
      );
    } else if (status === 'failed') {
      return addNotification(
        'error',
        `❌ Resume processing failed: ${resumeTitle}`,
        { resumeTitle, status, type: 'resume_failed' }
      );
    }
  };

  const notifyScraperRun = (source, jobsFound) => {
    return addNotification(
      'info',
      `🔄 ${source} scraper completed: ${jobsFound} new jobs found`,
      { source, jobsFound, type: 'scraper_run' }
    );
  };

  const notifyAnalysisComplete = (jobsAnalyzed, highScoreCount) => {
    return addNotification(
      'success',
      `📊 Job analysis complete: ${jobsAnalyzed} jobs analyzed, ${highScoreCount} high-score matches`,
      { jobsAnalyzed, highScoreCount, type: 'analysis_complete' }
    );
  };

  const notifyEmailSent = (jobTitle, recipient) => {
    return addNotification(
      'success',
      `📧 Job notification sent: ${jobTitle}`,
      { jobTitle, recipient, type: 'email_sent' }
    );
  };

  const notifyBuildComplete = (jobTitle, templateName) => {
    return addNotification(
      'success',
      `📄 Resume built for ${jobTitle} using ${templateName}`,
      { jobTitle, templateName, type: 'build_complete' }
    );
  };

  const notifyTaskStarted = (taskName, taskId) => {
    return addNotification(
      'info',
      `⚙️ Task started: ${taskName}`,
      { taskName, taskId, type: 'task_started' }
    );
  };

  const notifyTaskFailed = (taskName, error) => {
    return addNotification(
      'error',
      `❌ Task failed: ${taskName}`,
      { taskName, error, type: 'task_failed' }
    );
  };

  const value = {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    removeNotification,
    notifyJobMatch,
    notifyResumeProcessed,
    notifyScraperRun,
    notifyAnalysisComplete,
    notifyEmailSent,
    notifyBuildComplete,
    notifyTaskStarted,
    notifyTaskFailed
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};