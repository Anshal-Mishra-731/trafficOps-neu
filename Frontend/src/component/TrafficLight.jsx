export default function TrafficLight({ status }) {
  const getOpacity = (color) => (status === color ? 1 : 0.3);

  console.log("Traffic light status:", status); 

  return (
    <div className="dashboard-trafficlight-lights">
      <div 
        className="light red" 
        style={{ opacity: getOpacity("red") }}
      ></div>
      <div 
        className="light yellow" 
        style={{ opacity: getOpacity("yellow") }}
      ></div>
      <div 
        className="light green" 
        style={{ opacity: getOpacity("green") }}
      ></div>
    </div>
  );
}
