import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('codemind_token');
    if (!token) {
      setLoading(false);
      return;
    }

    authApi
      .getMe()
      .then((currentUser) => setUser(currentUser))
      .catch(() => {
        localStorage.removeItem('codemind_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { user: loggedInUser, token } = await authApi.login({ email, password });
    localStorage.setItem('codemind_token', token);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (name, email, password) => {
    const { user: createdUser, token } = await authApi.register({
      name,
      email,
      password,
    });
    localStorage.setItem('codemind_token', token);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('codemind_token');
      setUser(null);
    }
  };

  const updateProfile = async (name) => {
    const updatedUser = await authApi.updateProfile({ name });
    setUser(updatedUser);
    return updatedUser;
  };

  const refreshUser = async () => {
    const currentUser = await authApi.getMe();
    setUser(currentUser);
    return currentUser;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateProfile, refreshUser, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
