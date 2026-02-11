import { z } from 'zod';
import type { WsBridge } from '../../ws-bridge.js';

// 使用 Zod 定义输入 schema
export const checkSessionInputSchema = z.object({
    sessionId: z.string().describe('要检查的会话 ID')
});

export const checkSessionTool = {
    name: 'check_session',
    description: '检查指定会话是否在线',
    inputSchema: checkSessionInputSchema
};

export function createCheckSessionHandler(wsBridge: WsBridge) {
    return async (args: z.infer<typeof checkSessionInputSchema>) => {
        try {
            const { sessionId } = args;
            const online = wsBridge.hasSession(sessionId);
            return {
                content: [{
                    type: 'text' as const,
                    text: JSON.stringify({
                        success: true,
                        online,
                        sessionId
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
