import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { SocketContext } from "./socketState";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);

  // Admins have no live screens yet, so they do not need a connection
  const wantsSocket = Boolean(user) && user.role !== "admin";

  // Creating the socket object does not connect it (autoConnect is off)
  const socket = useMemo(() => {
    if (!wantsSocket) return null;
    return io(SOCKET_URL, {
      autoConnect: false,
      // A function, so the token is read fresh on every (re)connection attempt
      auth: (cb) => cb({ token: localStorage.getItem("token") }),
    });
  }, [wantsSocket]);

  useEffect(() => {
    if (!socket) return;

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onRefused = (err) =>
      console.warn("Socket connection refused:", err.message);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onRefused);
    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onRefused);
      socket.disconnect(); // runs on logout, and when the page closes
      setConnected(false);
    };
  }, [socket]);

  const value = useMemo(() => ({ socket, connected }), [socket, connected]);

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}
