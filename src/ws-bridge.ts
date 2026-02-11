import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import {
    WsBridgeOptions,
    ExtendedWebSocket,
    PendingRequest,
    ClientMessage,
    ServerMessage,
    SessionInfo
} from './types.js';

class WsBridge {
    private pingIntervalTime: number;
    private timeout: number;
    private wss: WebSocket.Server;
    private clients: Map<string, ExtendedWebSocket>;
    private pendingRequests: Map<string, PendingRequest>;
    private heartbeatTimer: NodeJS.Timeout | null;

    constructor(options: WsBridgeOptions = {}) {
        this.pingIntervalTime = options.pingInterval || 30000;
        this.timeout = options.timeout || 30000;

        this.clients = new Map();
        this.pendingRequests = new Map();

        // 创建 WebSocket Server（但不绑定到端口）
        this.wss = new WebSocket.Server({ noServer: true });
        this.heartbeatTimer = null;

        this.setupHeartbeat();
    }

    /**
     * 添加 WebSocket 客户端连接
     */
    addClient(sessionId: string, ws: WebSocket): void {
        const extendedWs = ws as ExtendedWebSocket;

        // 初始化标记为存活
        extendedWs.isAlive = true;
        extendedWs.connectedAt = new Date();

        // 监听 Pong 响应
        extendedWs.on('pong', () => {
            extendedWs.isAlive = true;
        });

        this.clients.set(sessionId, extendedWs);

        extendedWs.on('message', (data: Buffer) => this.handleWsMessage(sessionId, data));
        extendedWs.on('close', () => {
            this.clients.delete(sessionId);
        });
    }

    /**
     * 获取 WebSocket Server 实例（用于升级处理）
     */
    getWebSocketServer(): WebSocket.Server {
        return this.wss;
    }

    // 处理客户端回传的消息
    private handleWsMessage(_sessionId: string, message: Buffer): void {
        try {
            const { requestId, data }: ServerMessage = JSON.parse(message.toString());
            if (requestId && this.pendingRequests.has(requestId)) {
                const pending = this.pendingRequests.get(requestId);
                if (pending) {
                    clearTimeout(pending.timer);
                    pending.resolve(data);
                    this.pendingRequests.delete(requestId);
                }
            }
        } catch (e) {
            console.error('Failed to parse WS message', e);
        }
    }

    private setupHeartbeat(): void {
        this.heartbeatTimer = setInterval(() => {
            this.wss.clients.forEach((ws: WebSocket) => {
                const extendedWs = ws as ExtendedWebSocket;

                if (extendedWs.isAlive === false) {
                    console.log('Terminate unresponsive client');
                    return ws.terminate();
                }

                extendedWs.isAlive = false;
                ws.ping();
            });
        }, this.pingIntervalTime);

        this.wss.on('close', () => {
            if (this.heartbeatTimer) {
                clearInterval(this.heartbeatTimer);
                this.heartbeatTimer = null;
            }
        });
    }

    // ========== 公共方法 ==========

    /**
     * 向指定会话发送消息并等待响应
     */
    public async sendMessage(sessionId: string, type: string, payload?: unknown): Promise<unknown> {
        return new Promise((resolve, reject) => {
            const ws = this.clients.get(sessionId);
            if (!ws || ws.readyState !== WebSocket.OPEN) {
                return reject({ code: 404, message: 'Session not found or offline' });
            }

            const requestId = uuidv4();

            const timer = setTimeout(() => {
                this.pendingRequests.delete(requestId);
                reject({ code: 504, message: 'Request timeout from client' });
            }, this.timeout);

            this.pendingRequests.set(requestId, { resolve, timer });

            const message: ClientMessage = { requestId, type, payload };
            ws.send(JSON.stringify(message));
        });
    }

    /**
     * 获取所有活跃会话列表
     */
    public getSessions(): SessionInfo[] {
        return Array.from(this.clients.entries()).map(([id, ws]) => ({
            sessionId: id,
            connectedAt: ws.connectedAt || new Date(),
            isAlive: ws.isAlive ?? false
        }));
    }

    /**
     * 检查指定会话是否存在且在线
     */
    public hasSession(sessionId: string): boolean {
        const ws = this.clients.get(sessionId);
        return ws !== undefined && ws.readyState === WebSocket.OPEN;
    }

    close(callback?: () => void): void {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        this.wss.close(() => {
            if (callback) callback();
        });
    }
}

export default WsBridge;
export { WsBridge, WsBridgeOptions };
