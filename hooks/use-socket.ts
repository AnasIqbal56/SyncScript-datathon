"use client";

import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

export const useSocket = (vaultId?: string) => {
    const [socket, setSocket] = useState<Socket | null>(null);

    useEffect(() => {
        const socketInstance = io(process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:4000", {
            transports: ["websocket"],
        });

        setSocket(socketInstance);

        if (vaultId) {
            socketInstance.emit("join_vault", vaultId);
        }

        return () => {
            socketInstance.disconnect();
        };
    }, [vaultId]);

    return socket;
};
