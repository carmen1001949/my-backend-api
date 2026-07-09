import http from "http"
import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import { Server } from "socket.io"
import apiRouter from "./routes/api.js"
import { registerChatHandlers } from "./socket/chat.js"
import { socketAuth } from "./middleware/auth.js"
import { initAiObserver } from "./ai/observer.js"

dotenv.config()

const PORT = Number(process.env.PORT) || 3001
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000"

const app = express()
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }))
app.use(express.json())
app.use("/api", apiRouter)

const server = http.createServer(app)

const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ["GET", "POST"],
  },
})

app.set("io", io)

io.use(socketAuth)

initAiObserver(io)

io.on("connection", (socket) => {
  console.log("[socket] connected:", socket.id, socket.data.userId)
  registerChatHandlers(io, socket)
})

server.listen(PORT, () => {
  console.log(`[server] HTTP + WebSocket listening on http://localhost:${PORT}`)
})
