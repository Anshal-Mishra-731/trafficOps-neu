import React from 'react';
import { NavLink } from 'react-router-dom';

const Header = () => (
  <header className="flex items-center justify-between py-[18px] pr-8 pb-3 pl-0 border-b border-[#f0f0f0] bg-white">
    <div className="font-semibold text-xl flex items-center ml-6">
      <span className="w-6 h-6 bg-[#111] rounded-md inline-block mr-3" /> 
      Ambulance Assistance Dashboard
    </div>
    <div className="flex gap-3">
      <NavLink 
        to="/detection" 
        className={({ isActive }) => 
          `rounded-lg px-[22px] py-2 text-base font-medium transition-colors duration-200 inline-block border ${
            isActive 
              ? 'bg-[#111] text-white border-[#111]' 
              : 'bg-white text-[#111] border-[#ddd] hover:bg-slate-50'
          }`
        }
      >
        Traffic Camera
      </NavLink>
      <NavLink 
        to="/enroute" 
        className={({ isActive }) => 
          `rounded-lg px-[22px] py-2 text-base font-medium transition-colors duration-200 inline-block border ${
            isActive 
              ? 'bg-[#111] text-white border-[#111]' 
              : 'bg-white text-[#111] border-[#ddd] hover:bg-slate-50'
          }`
        }
      >
        Route to Hospital
      </NavLink>
    </div>
  </header>
);

export default Header;