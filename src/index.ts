import express from 'express';
import { createServer } from 'http';
import WsBridge from './ws-bridge.js';
import { createMcpApp } from './mcp/server.js';
import type { IncomingMessage } from 'http';

const PORT = Number(process.argv[2] || process.env.PORT || 8080);

// 创建 Express 应用
const app = express();
app.use(express.json());

// 创建核心桥接实例
const bridge = new WsBridge({});

// 创建 MCP 应用并直接使用
createMcpApp(bridge, app);

// 原有的 /send 接口
app.post('/send', async (req, res) => {
    try {
        const { sessionId, type, payload } = req.body;
        const result = await bridge.sendMessage(sessionId, type, payload);
        res.json({ success: true, data: result });
    } catch (err: any) {
        res.status(err.code || 500).json({ success: false, error: err.message });
    }
});

// 创建 HTTP 服务器
const server = createServer(app);

// 获取 WebSocket Server 实例
const wss = bridge.getWebSocketServer();

// 处理 WebSocket 升级
server.on('upgrade', (request: IncomingMessage, socket: any, head: Buffer) => {
    const url = new URL(request.url!, `http://${request.headers.host}`);
    const sessionId = url.searchParams.get('sessionId');

    if (!sessionId) {
        socket.destroy();
        return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
        bridge.addClient(sessionId, ws);
    });
});

// 启动服务器
server.listen(PORT, () => {
    console.log(`--------------------------------------------------`);
    console.log(`🚀 服务运行在 http://localhost:${PORT}`);
    console.log(`📡 MCP 端点: http://localhost:${PORT}/mcp`);
    console.log(`📡 HTTP POST 接口: http://localhost:${PORT}/send`);
    console.log(`🔌 WebSocket 地址: ws://localhost:${PORT}?sessionId=YOUR_ID`);
    console.log(`--------------------------------------------------`);
});
