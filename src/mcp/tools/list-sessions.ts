import { z } from 'zod';
import type { WsBridge } from '../../ws-bridge.js';

// 使用 Zod 定义输入 schema
export const listSessionsInputSchema = z.object({});

export const listSessionsTool = {
    name: 'list_sessions',
    description: '列出所有当前连接的 WebSocket 会话',
    inputSchema: listSessionsInputSchema
};

export function createListSessionsHandler(wsBridge: WsBridge) {
    return async () => {
        try {
            const sessions = wsBridge.getSessions();
            return {
                content: [{
                    type: 'text' as const,
                    text: JSON.stringify({
                        success: true,
                        sessions,
                        count: sessions.length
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
