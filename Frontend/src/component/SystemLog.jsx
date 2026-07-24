const SystemLog = ({ logs }) => {
  return (
    <div className="events-list">
      {logs.length === 0 ? (
        <span>No logs yet.</span>
      ) : (
        <ul>
          {logs.map((log, index) => (
            <li key={index}>
              <span>[{log}]</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SystemLog;
