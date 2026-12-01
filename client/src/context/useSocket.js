import { useContext } from "react";
import { SocketContext } from "./socketState";

export const useSocket = () => useContext(SocketContext);
