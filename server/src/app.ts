import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createServer } from "http";
import { Server } from "socket.io";
import { createClient } from "redis";
// @ts-ignore
import { createAdapter } from "@socket.io/redis-adapter";
// import authRoutes from "./routes/auth.routes";
import vaultRoutes from "./routes/vault.routes";
import researchRoutes from "./routes/research.routes";
import aiRoutes from "./routes/ai.routes";
import documentRoutes from "./routes/document.routes";
// import sourceRoutes from "./routes/source.routes";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: process.env.CLIENT_URL || "http://localhost:3000",
        methods: ["GET", "POST", "PUT", "DELETE"],
    },
});

// Redis Setup
const pubClient = createClient({ url: process.env.REDIS_URL || "redis://localhost:6379" });
const subClient = pubClient.duplicate();

Promise.all([pubClient.connect(), subClient.connect()]).then(() => {
    console.log("Redis connected");
    io.adapter(createAdapter(pubClient, subClient));
}).catch(err => {
    console.error("Redis connection error:", err);
});


// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Routes (Placeholders)
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "SyncScript Backend" });
});

// app.use("/api/auth", authRoutes);
app.use("/api/vaults", vaultRoutes as any);
app.use("/api/research", researchRoutes as any);
app.use("/api/ai", aiRoutes as any);
app.use("/api/documents", documentRoutes as any);
// app.use("/api/sources", sourceRoutes);

// Socket.io
io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("join_vault", (vaultId) => {
        socket.join(vaultId);
        console.log(`Socket ${socket.id} joined vault ${vaultId}`);
    });

    socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id);
    });
});

const PORT = process.env.PORT || 4000;

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

export { app, io };
