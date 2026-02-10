# WsBridge

`WsBridge` 是一个轻量级的 **HTTP 转 WebSocket** 中继网关。它允许你通过简单的 HTTP POST 请求向特定的 WebSocket 客户端发送消息，并能够 **同步等待** 该客户端的回传响应。

### 核心特性
- **会话管理**：基于 `sessionId` 映射 WebSocket 连接。
- **双向同步**：支持 HTTP 请求 -> WS 发送 -> WS 回传 -> HTTP 响应的完整链路。
- **心跳检测**：内置 Ping/Pong 机制，自动清理断开的死连接。
- **简单易用**：无需复杂的配置，一行命令启动。

---

## 1. 安装

```bash
npm install <你的包名>
```

---

## 2. 快速启动（服务端）

在你的项目中创建一个 `index.js`：

```javascript
const WsBridge = require('ws-bridge');

// 获取端口优先级：命令行参数 > 环境变量 > 默认 8080
const PORT = process.argv[2] || process.env.PORT || 8080;

const bridge = new WsBridge({ 
    port: Number(PORT),
    timeout: 30000, // 等待客户端 A 回传的超时时间（毫秒）
    pingInterval: 30000 // 心跳检测间隔
});

bridge.listen(() => {
    console.log(`🚀 WsBridge Server is running on port ${PORT}`);
});
```

### 启动命令

你可以通过以下方式指定端口：

```bash
# 方式 A: 通过命令行参数
npm start -- 9000

# 方式 B: 通过环境变量
PORT=9000 npm start
```

---

## 3. 使用规范

### 项目 A (WebSocket 客户端)
项目 A 需要通过 WebSocket 连接到服务器，并携带唯一的 `sessionId`。

**连接地址：** `ws://your-server-ip:8080?sessionId=user_123`

**逻辑要求：**
1. 监听来自服务器的消息，格式为 `{ requestId, type, payload }`。
2. 处理完业务逻辑后，必须回传包含相同 `requestId` 的消息。

```javascript
// 项目 A 示例代码
const ws = new WebSocket('ws://localhost:8080?sessionId=user_123');

ws.on('message', (message) => {
    const { requestId, type, payload } = JSON.parse(message);
    
    if (type === 'GET_STATUS') {
        // 模拟业务处理
        const result = { status: 'running', uptime: 3600 };
        
        // 【关键】必须回传 requestId 才能让项目 B 收到响应
        ws.send(JSON.stringify({
            requestId,
            data: result
        }));
    }
});
```

---

### 项目 B (HTTP 调用方)
项目 B 只需要发送一个标准 POST 请求。

**接口地址：** `POST http://your-server-ip:8080/send`

**请求体 (JSON)：**
| 参数 | 类型 | 描述 |
| :--- | :--- | :--- |
| `sessionId` | String | 目标项目 A 连接时使用的标识 |
| `type` | String | 自定义消息类型 |
| `payload` | Object/Any | 发送给项目 A 的具体数据 |

**示例请求：**
```bash
curl -X POST http://localhost:8080/send \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "user_123",
    "type": "GET_STATUS",
    "payload": {}
  }'
```

**示例响应：**
```json
{
  "success": true,
  "data": {
    "status": "running",
    "uptime": 3600
  }
}
```

---

## 4. 异常处理

服务器返回的 HTTP 状态码说明：
- `200`: 成功获取项目 A 的响应。
- `404`: 对应的 `sessionId` 不在线。
- `504`: 项目 A 在规定时间内（默认 30s）未回传消息。
- `500`: 服务器内部错误或 JSON 解析失败。

---

## 5. 配置选项

在初始化 `new WsBridge(options)` 时可以传入以下参数：

| 参数 | 类型 | 默认值 | 描述 |
| :--- | :--- | :--- | :--- |
| `port` | Number | 8080 | 服务监听端口 |
| `timeout` | Number | 30000 | 等待客户端回传的超时毫秒数 |
| `pingInterval` | Number | 30000 | 服务端发送心跳包的间隔 |

---

## License

MIT