export default function TrafficLight({ status }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`w-14 h-14 rounded-full border-2 border-white transition-all duration-300 ${
          status === "red"
            ? "bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.7)] opacity-100 scale-105"
            : "bg-red-900/40 opacity-40"
        }`}
      />
      <div
        className={`w-14 h-14 rounded-full border-2 border-white transition-all duration-300 ${
          status === "yellow"
            ? "bg-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.7)] opacity-100 scale-105"
            : "bg-amber-900/40 opacity-40"
        }`}
      />
      <div
        className={`w-14 h-14 rounded-full border-2 border-white transition-all duration-300 ${
          status === "green"
            ? "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.7)] opacity-100 scale-105"
            : "bg-emerald-900/40 opacity-40"
        }`}
      />
    </div>
  );
}