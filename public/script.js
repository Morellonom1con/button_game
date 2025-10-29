// script.js
const socket = io();

const createBtn = document.getElementById('create-btn');
const joinBtn = document.getElementById('join-btn');
const codeInput = document.getElementById('code-input');
const nameInput = document.getElementById('name');

const joinPanel = document.getElementById('join-panel');
const roomPanel = document.getElementById('room-panel');
const roomCodeEl = document.getElementById('room-code');
const participantsEl = document.getElementById('participants');
const bigBtn = document.getElementById('big-btn');
const leaveBtn = document.getElementById('leave-btn');
const notice = document.getElementById('notice');
const status = document.getElementById('status');

let currentRoom = null;

// helper UI funcs
function showNotice(msg, timeout = 3000) {
	notice.textContent = msg || '';
	if (timeout) setTimeout(() => { if (notice.textContent === msg) notice.textContent = '' }, timeout);
}

function enterRoomUI(code, state, participants) {
	currentRoom = code;
	roomCodeEl.textContent = code;
	updateButton(state);
	participantsEl.textContent = (participants || []).join(', ') || '—';
	joinPanel.classList.add('hidden');
	roomPanel.classList.remove('hidden');
	status.textContent = 'Connected';
}

function leaveRoomUI() {
	currentRoom = null;
	joinPanel.classList.remove('hidden');
	roomPanel.classList.add('hidden');
	roomCodeEl.textContent = '';
	participantsEl.textContent = '';
	updateButton(false);
	status.textContent = '';
}

// update big button
function updateButton(isOn) {
	if (isOn) {
		bigBtn.classList.remove('off');
		bigBtn.classList.add('on');
		bigBtn.textContent = 'ON';
	} else {
		bigBtn.classList.remove('on');
		bigBtn.classList.add('off');
		bigBtn.textContent = 'OFF';
	}
}

// Create room
createBtn.addEventListener('click', () => {
	const name = nameInput.value.trim();
	socket.emit('createRoom', name, (res) => {
		if (!res || !res.ok) return showNotice('Failed to create room');
		enterRoomUI(res.code, res.state, res.participants);
		showNotice('Room created — share code with friends 🔥', 4000);
	});
});

// Join room
joinBtn.addEventListener('click', () => {
	const name = nameInput.value.trim();
	const code = codeInput.value.trim().toUpperCase();
	if (!code) return showNotice('Enter a room code');
	socket.emit('joinRoom', { code, name }, (res) => {
		if (!res) return showNotice('Server error');
		if (!res.ok) return showNotice(res.error || 'Failed to join');
		enterRoomUI(res.code, res.state, res.participants);
		showNotice(`Joined ${res.code}`);
	});
});

// Toggle
bigBtn.addEventListener('click', () => {
	if (!currentRoom) return showNotice('Join a room first');
	socket.emit('toggle'); // server knows socket's room
});

// Leave
leaveBtn.addEventListener('click', () => {
	// simple way: reload to leave room (state kept server-side)
	location.reload();
});

// socket listeners
socket.on('stateUpdate', (state) => {
	updateButton(state);
});

socket.on('participants', (arr) => {
	participantsEl.textContent = (arr || []).join(', ') || '—';
});

socket.on('connect', () => {
	status.textContent = 'Connected';
});

socket.on('disconnect', () => {
	status.textContent = 'Disconnected';
	showNotice('Lost connection...');
});
