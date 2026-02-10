const WsBridge = require('./ws-bridge');
const PORT = process.argv[2] || process.env.PORT || 8080
const bridge = new WsBridge({ port: PORT });

bridge.listen(() => {
    console.log(`Bridge server running on ${PORT}`);
});