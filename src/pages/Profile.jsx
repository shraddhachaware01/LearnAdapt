
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import './Profile.css';

function Profile() {
  const navigate = useNavigate();

  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  });

  const name = user.name || 'Student';
  const email = user.email || 'Email not available';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-change'));
    navigate('/login');
  };

  return (
    <div className="profile-page">
      <div className="profile-container">
        <button
          className="profile-back"
          onClick={() => navigate('/dashboard')}
        >
          ← Back to Dashboard
        </button>

        <div className="profile-card">
          <div className="profile-heading">
            <span>ACCOUNT SETTINGS</span>
            <h1>My Profile</h1>
            <p>Manage your LearnAdapt account information.</p>
          </div>

          <div className="profile-avatar">
            {initials || 'S'}
          </div>

          <h2 className="profile-name">{name}</h2>
          <p className="profile-role">LearnAdapt Student</p>

          <div className="profile-details">
            <div className="profile-detail">
              <span>Full Name</span>
              <strong>{name}</strong>
            </div>

            <div className="profile-detail">
              <span>Email Address</span>
              <strong>{email}</strong>
            </div>

            <div className="profile-detail">
              <span>Account Type</span>
              <strong>Student</strong>
            </div>
          </div>

          <button
            className="profile-logout"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export default Profile;
