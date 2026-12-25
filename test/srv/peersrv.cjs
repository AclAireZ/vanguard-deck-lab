// local PeerJS meeting server (stands in for the free cloud one in tests): node peersrv.cjs <port>
const { PeerServer } = require('peer');
PeerServer({ port: +process.argv[2] || 9123, host: '127.0.0.1', path: '/' });
