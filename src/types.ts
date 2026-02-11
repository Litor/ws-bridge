import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';

// 配置选项接口
export interface WsBridgeOptions {
    port?: number;
    pingInterval?: number;
    timeout?: number;
}

// WebSocket 扩展接口
export interface ExtendedWebSocket extends WebSocket {
    isAlive?: boolean;
    connectedAt?: Date;
}

// 待处理请求的回调接口
export interface PendingRequest {
    resolve: (data: unknown) => void;
    timer: NodeJS.Timeout;
}

// HTTP POST 请求体接口
export interface SendRequest {
    sessionId: string;
    type: string;
    payload: unknown;
}

// HTTP 响应接口
export interface SendResponse {
    success: boolean;
    data?: unknown;
    error?: string;
}

// 发送给客户端的消息接口
export interface ClientMessage {
    requestId: string;
    type: string;
    payload: unknown;
}

// 从客户端收到的消息接口
export interface ServerMessage {
    requestId: string;
    data: unknown;
}

// 会话信息接口
export interface SessionInfo {
    sessionId: string;
    connectedAt: Date;
    isAlive: boolean;
}

// MCP Tool 参数接口
export interface SendMessageParams {
    sessionId: string;
    type: string;
    payload?: unknown;
}

export interface CheckSessionParams {
    sessionId: string;
}
