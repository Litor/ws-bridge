// ws-bridge.js
const WebSocket = require('ws');
const http = require('http');
const { v4: uuidv4 } = require('uuid');

class WsBridge {
    constructor(options = {}) {
        this.port = options.port || 3000;
        this.pingIntervalTime = options.pingInterval || 30000; // 默认30秒心跳一次
        this.timeout = options.timeout || 30000; // 默认30秒超时

        // 存储 sessionId -> ws 实例
        this.clients = new Map();
        // 存储 requestId -> { resolve, reject, timer }
        this.pendingRequests = new Map();

        this.server = http.createServer();
        this.wss = new WebSocket.Server({ noServer: true });
        this.setupHeartbeat(); // 启动心跳定时器
        this.init();
    }

    init() {
        // 1. 处理 WebSocket 升级
        this.server.on('upgrade', (request, socket, head) => {
            const url = new URL(request.url, `http://${request.headers.host}`);
            const sessionId = url.searchParams.get('sessionId');

            if (!sessionId) {
                socket.destroy();
                return;
            }

            this.wss.handleUpgrade(request, socket, head, (ws) => {
                // 1. 初始化标记为存活
                ws.isAlive = true;

                // 2. 监听 Pong 响应
                // 当收到客户端的 pong 时，说明连接正常
                ws.on('pong', () => {
                    ws.isAlive = true;
                });

                const sessionId = new URL(request.url, 'http://x').searchParams.get('sessionId');
                this.clients.set(sessionId, ws);

                ws.on('message', (data) => this.handleWsMessage(sessionId, data));
                ws.on('close', () => {
                    this.clients.delete(sessionId);
                });
            });
        });

        // 2. 处理 HTTP POST 接口
        this.server.on('request', async (req, res) => {
            if (req.method === 'POST' && req.url === '/send') {
                let body = '';
                req.on('data', chunk => { body += chunk; });
                req.on('end', async () => {
                    try {
                        const { sessionId, type, payload } = JSON.parse(body);
                        const result = await this.sendToClientA(sessionId, type, payload);
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true, data: result }));
                    } catch (err) {
                        res.writeHead(err.code || 500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, error: err.message }));
                    }
                });
            } else {
                res.writeHead(404);
                res.end();
            }
        });
    }

    // 发送给项目A并等待回传
    sendToClientA(sessionId, type, payload) {
        return new Promise((resolve, reject) => {
            const ws = this.clients.get(sessionId);
            if (!ws || ws.readyState !== WebSocket.OPEN) {
                return reject({ code: 404, message: 'Session not found or offline' });
            }

            const requestId = uuidv4();

            // 设置超时处理
            const timer = setTimeout(() => {
                this.pendingRequests.delete(requestId);
                reject({ code: 504, message: 'Request timeout from Project A' });
            }, this.timeout);

            // 存储回执信息
            this.pendingRequests.set(requestId, { resolve, timer });

            // 发送给 A
            ws.send(JSON.stringify({
                requestId,
                type,
                payload
            }));
        });
    }

    // 处理项目A回传的消息
    handleWsMessage(sessionId, message) {
        try {
            const { requestId, data } = JSON.parse(message);
            if (requestId && this.pendingRequests.has(requestId)) {
                const { resolve, timer } = this.pendingRequests.get(requestId);
                clearTimeout(timer);
                resolve(data);
                this.pendingRequests.delete(requestId);
            }
        } catch (e) {
            console.error('Failed to parse WS message', e);
        }
    }

    setupHeartbeat() {
        this.heartbeatTimer = setInterval(() => {
            this.wss.clients.forEach((ws) => {
                // 如果在上一轮检查后，isAlive 依然是 false，说明没收到 pong
                if (ws.isAlive === false) {
                    console.log('Terminate unresponsive client');
                    return ws.terminate(); // 强制断开连接
                }

                // 每一轮检查前，先设为 false，然后发送 ping
                ws.isAlive = false;
                ws.ping(); // 发送内置的 Ping 帧
            });
        }, this.pingIntervalTime);

        // 停止服务时清理定时器
        this.wss.on('close', () => {
            clearInterval(this.heartbeatTimer);
        });
    }

    listen(callback) {
        this.server.listen(this.port, callback);
    }
}

module.exports = WsBridge;