export default function SystemLog({ logs }) {
  return (
    <div className="events-list">
      {logs.length === 0 ? (
        <span className="text-slate-400 italic">No logs recorded yet.</span>
      ) : (
        <ul className="space-y-1">
          {logs.map((log, index) => (
            <li key={log.id || index} className="text-sm font-mono py-1 border-b border-slate-100 last:border-b-0">
              <span className="text-slate-500 mr-2">[{log.time || log.timestamp}]</span>
              <span className="text-slate-800 font-medium">{log.message || `${log.junction}: Signal set to ${log.signal}`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}