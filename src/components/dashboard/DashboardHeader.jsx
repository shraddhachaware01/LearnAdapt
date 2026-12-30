import './DashboardHeader.css';

function DashboardHeader() {
  let name = 'Student';
  try {
    const user = JSON.parse(localStorage.getItem('user')) || {};
    if (user.name) name = user.name;
  } catch {
    // Keep the fallback greeting if stored user data is unreadable.
  }
  const firstName = name.split(' ')[0];
  const initial = firstName.charAt(0).toUpperCase() || 'S';

  return (
    <header className="dashboard-welcome">
      <div className="welcome-content">
        <span className="welcome-label">
          YOUR PERSONAL LEARNING SPACE
        </span>

        <h1>
          Welcome back, {firstName}! <span>👋</span>
        </h1>

        <p>
          Every step forward brings you closer to your learning goals.
          Let's make today productive!
        </p>
      </div>

      <div className="welcome-profile">
        <div className="profile-avatar">
          {initial}
        </div>

        <div className="profile-details">
          <strong>{name}</strong>
          <span>Learning Enthusiast</span>
        </div>
      </div>
    </header>
  );
}

export default DashboardHeader;
