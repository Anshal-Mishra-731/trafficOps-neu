import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './section/Dashboard';
import EnRoute from './section/EnRoute';
import Detection from './section/Detection';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />}>
        <Route index element={<Navigate to="detection" replace />} />
        <Route path="detection" element={<Detection />} />
        <Route path="enroute" element={<EnRoute />} />
      </Route>
    </Routes>
  );
}

export default App;