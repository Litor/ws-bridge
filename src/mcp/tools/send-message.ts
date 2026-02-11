import { z } from 'zod';
import type { WsBridge } from '../../ws-bridge.js';

// 使用 Zod 定义输入 schema
export const sendMessageInputSchema = z.object({
    sessionId: z.string().describe('目标 WebSocket 会话 ID'),
    type: z.string().describe('消息类型（如：GET_STATUS, EXECUTE_CMD, PING 等）'),
    payload: z.record(z.string(), z.unknown()).optional().describe('消息负载数据（可选）')
});

export const sendMessageTool = {
    name: 'send_message',
    description: '向指定的 WebSocket 会话发送消息并等待响应',
    inputSchema: sendMessageInputSchema
};

export function createSendMessageHandler(wsBridge: WsBridge) {
    return async (args: z.infer<typeof sendMessageInputSchema>) => {
        try {
            const { sessionId, type, payload } = args;
            const result = await wsBridge.sendMessage(sessionId, type, payload);
            return {
                content: [{
                    type: 'text' as const,
                    text: JSON.stringify({
                        success: true,
                        sessionId,
                        data: result
                    }, null, 2)
                }]
            };
        } catch (error: any) {
            return {
                content: [{
                    type: 'text' as const,
                    text: JSON.stringify({
                        success: false,
                        error: error.message || 'Unknown error'
                    }, null, 2)
                }],
                isError: true
            };
        }
    };
}
