import { useEffect, useRef } from "react";

export default function VideoPlayer({ videoFile, socket }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (!videoRef.current || !socket) return;

    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    let intervalId;

    const sendFrame = () => {
      if (video.paused || video.ended) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const dataURL = canvas.toDataURL("image/jpeg");

      if (socket.readyState === WebSocket.OPEN) {
        socket.send(dataURL);
        console.log(
          "Frame sent at",
          new Date().toLocaleTimeString(),
          "Video time:",
          video.currentTime.toFixed(2),
          "s"
        );
      } else {
        console.warn("WebSocket not open, frame not sent");
      }
    };

    video.addEventListener("play", () => {
      intervalId = setInterval(sendFrame, 400); // every 0.4 sec
    });

    video.addEventListener("pause", () => clearInterval(intervalId));
    video.addEventListener("ended", () => clearInterval(intervalId));

    return () => clearInterval(intervalId);
  }, [videoFile, socket]);

  return (
    <video
      ref={videoRef}
      src={videoFile}
      controls
      autoPlay
      className="dashboard-video"
    />
  );
}
