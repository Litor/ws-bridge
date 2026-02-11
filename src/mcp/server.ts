import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { WsBridge } from '../ws-bridge.js';
import { sendMessageTool, createSendMessageHandler } from './tools/send-message.js';
import { listSessionsTool, createListSessionsHandler } from './tools/list-sessions.js';
import { checkSessionTool, createCheckSessionHandler } from './tools/check-session.js';

// 存储每个 session 的 transport
const transports: Record<string, StreamableHTTPServerTransport> = {};

/**
 * 创建 MCP Express 应用
 */
export function createMcpApp(wsBridge: WsBridge, expressApp: any) {

    // 创建单例 MCP 服务器
    const mcpServer = new McpServer(
        {
            name: 'ws-bridge',
            description: 'WebSocket 桥接服务 - 通过 MCP 向 WebSocket 会话发送消息',
            version: '0.0.1'
        },
        {
            capabilities: {
                tools: {}
            }
        }
    );

    // 注册工具
    mcpServer.registerTool(
        sendMessageTool.name,
        {
            title: sendMessageTool.name,
            description: sendMessageTool.description,
            inputSchema: sendMessageTool.inputSchema
        },
        createSendMessageHandler(wsBridge)
    );

    mcpServer.registerTool(
        listSessionsTool.name,
        {
            description: listSessionsTool.description,
            inputSchema: listSessionsTool.inputSchema
        },
        createListSessionsHandler(wsBridge)
    );

    mcpServer.registerTool(
        checkSessionTool.name,
        {
            description: checkSessionTool.description,
            inputSchema: checkSessionTool.inputSchema
        },
        createCheckSessionHandler(wsBridge)
    );

    // POST /mcp 处理 MCP 请求（注意：createMcpExpressApp 返回的应用已经配置了基础路由）
    expressApp.use('/mcp', async (req: any, res: any) => {
        console.log(`${req.method} ${req.url} - Headers: ${JSON.stringify(req.headers)}`);
            // Create a new transport for each request to prevent request ID collisions
            const transport = new StreamableHTTPServerTransport({
                sessionIdGenerator: undefined, // () =>randomUUID(),
                enableJsonResponse: true,
            });

            res.on('close', () => {
                transport.close();
            });

            await mcpServer.connect(transport);
            await transport.handleRequest(req, res, req.body);
    });
}
