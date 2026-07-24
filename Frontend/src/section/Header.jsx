import React from 'react';
import './Header.css';
import { NavLink } from 'react-router-dom';

const Header = () => (
  <header className="dashboard-header">
    <div className="dashboard-logo">
      <span className="dashboard-dot" /> Ambulance Assistance Dashboard
    </div>
    <div className="dashboard-nav">
      <NavLink to="/detection" className={({isActive}) => isActive ? 'dashboard-nav-btn active' : 'dashboard-nav-btn'}>Traffic Camera</NavLink>
      <NavLink to="/enroute" className={({isActive}) => isActive ? 'dashboard-nav-btn active' : 'dashboard-nav-btn'}>Route to Hospital</NavLink>
    </div>
  </header>
);

export default Header;
