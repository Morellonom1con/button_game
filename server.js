// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static('public'));

// In-memory rooms store.
// rooms = {
//   ROOMCODE: { state: false, clients: { socketId: username,... } }
// }
const rooms = {};

// Utility: generate a human-friendly 4-letter room code
function makeRoomCode() {
	const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I,O,1,0
	let code = '';
	for (let i = 0; i < 4; i++) {
		code += chars[Math.floor(Math.random() * chars.length)];
	}
	// avoid collisions (very unlikely)
	if (rooms[code]) return makeRoomCode();
	return code;
}

io.on('connection', (socket) => {
	console.log('Socket connected', socket.id);

	// store which room this socket joined
	socket.data.room = null;
	socket.data.name = null;

	socket.on('createRoom', (displayName, cb) => {
		const code = makeRoomCode();
		rooms[code] = { state: false, clients: {} };
		socket.join(code);
		socket.data.room = code;
		socket.data.name = (displayName || 'Anon').slice(0, 20);
		rooms[code].clients[socket.id] = socket.data.name;
		// ack with code and full room state
		cb({ ok: true, code, state: rooms[code].state, participants: Object.values(rooms[code].clients) });
		// notify room (only one now) about participants
		io.to(code).emit('participants', Object.values(rooms[code].clients));
	});

	socket.on('joinRoom', (payload, cb) => {
		// payload = { code, name }
		const code = String(payload?.code || '').toUpperCase().trim();
		if (!code || !rooms[code]) {
			return cb({ ok: false, error: 'Room not found' });
		}
		// join
		socket.join(code);
		socket.data.room = code;
		socket.data.name = (payload?.name || 'Anon').slice(0, 20);
		rooms[code].clients[socket.id] = socket.data.name;

		// send current state and participants
		cb({ ok: true, code, state: rooms[code].state, participants: Object.values(rooms[code].clients) });

		// broadcast updated participants list
		io.to(code).emit('participants', Object.values(rooms[code].clients));
	});

	socket.on('toggle', () => {
		const code = socket.data.room;
		if (!code || !rooms[code]) return;
		// flip state
		rooms[code].state = !rooms[code].state;
		// broadcast new state to everyone in the room
		io.to(code).emit('stateUpdate', rooms[code].state);
	});

	socket.on('requestState', (cb) => {
		const code = socket.data.room;
		if (!code || !rooms[code]) return cb && cb({ ok: false, error: 'not in room' });
		cb && cb({ ok: true, state: rooms[code].state, participants: Object.values(rooms[code].clients) });
	});

	socket.on('disconnect', () => {
		const code = socket.data.room;
		if (code && rooms[code]) {
			delete rooms[code].clients[socket.id];
			// notify remaining clients
			io.to(code).emit('participants', Object.values(rooms[code].clients));
			// if room empty, delete to free memory
			if (Object.keys(rooms[code].clients).length === 0) {
				delete rooms[code];
				console.log('Deleted empty room', code);
			}
		}
		console.log('Socket disconnected', socket.id);
	});
});

server.listen(PORT, '0.0.0.0', () =>
	console.log(`Accessible on http://0.0.0.0:${PORT}`)
);
