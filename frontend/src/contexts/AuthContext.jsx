import { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokens, setTokens] = useState(() => {
    const access = localStorage.getItem('access_token');
    const refresh = localStorage.getItem('refresh_token');
    return { access, refresh };
  });

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  // Configure axios defaults
  axios.defaults.baseURL = API_BASE_URL;
  axios.defaults.headers.common['Content-Type'] = 'application/json';

  // Set authorization header if token exists
  useEffect(() => {
    if (tokens.access) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${tokens.access}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [tokens.access]);

  // Load user on mount if token exists
  useEffect(() => {
    const loadUser = async () => {
      if (tokens.access) {
        try {
          const response = await axios.get('/api/auth/me/');
          setUser(response.data);
        } catch (error) {
          console.error('Failed to load user:', error);
          // If token is invalid, clear it
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          setTokens({ access: null, refresh: null });
        }
      }
      setLoading(false);
    };

    loadUser();
  }, [tokens.access]);

  const register = async (userData) => {
    try {
      console.log('Sending registration data:', userData); // Debug log
      
      // Format the data properly
      const formattedData = {
        email: userData.email,
        password: userData.password,
        confirm_password: userData.confirm_password,
        first_name: userData.first_name || '',
        last_name: userData.last_name || '',
        city: userData.city || '',
        country: userData.country || '',
        keywords: userData.keywords || [],
        gemini_api_key: userData.gemini_api_key || '',
        scraping_frequency: parseInt(userData.scraping_frequency) || 60,
        job_freshness_hours: parseInt(userData.job_freshness_hours) || 24,
      };

      const response = await axios.post('/api/auth/register/', formattedData);
      
      console.log('Registration response:', response.data); // Debug log

      const { access, refresh, user } = response.data;
      
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      
      setTokens({ access, refresh });
      setUser(user);
      
      toast.success('Registration successful!');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Registration error:', error);
      console.error('Error response:', error.response?.data); // Debug log
      
      // Handle different error formats
      let errorMessage = 'Registration failed. Please try again.';
      
      if (error.response?.data) {
        if (typeof error.response.data === 'string') {
          errorMessage = error.response.data;
        } else if (error.response.data.error) {
          errorMessage = error.response.data.error;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        } else if (error.response.data.email) {
          errorMessage = error.response.data.email[0] || 'Email error';
        } else if (error.response.data.password) {
          errorMessage = error.response.data.password[0] || 'Password error';
        } else {
          // Try to get first error message from any field
          const firstError = Object.values(error.response.data)[0];
          errorMessage = Array.isArray(firstError) ? firstError[0] : firstError || errorMessage;
        }
      }
      
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post('/api/auth/login/', {
        email,
        password
      });

      const { access, refresh, user } = response.data;
      
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      
      setTokens({ access, refresh });
      setUser(user);
      
      toast.success('Welcome back!');
      return { success: true };
    } catch (error) {
      console.error('Login error:', error);
      const message = error.response?.data?.error || 'Login failed. Please check your credentials.';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      if (tokens.refresh) {
        await axios.post('/api/auth/logout/', {
          refresh: tokens.refresh
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setTokens({ access: null, refresh: null });
      setUser(null);
      toast.success('Logged out successfully');
    }
  };

  const updateUser = async (userData) => {
    try {
      const response = await axios.put('/api/auth/me/update/', userData);
      setUser(response.data.user);
      toast.success('Profile updated successfully');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Update error:', error);
      const message = error.response?.data?.error || 'Update failed. Please try again.';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    updateUser,
    isAuthenticated: !!user,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};