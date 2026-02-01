const socket = io();

let localStream;
let peer;

// WebRTC
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
.then(stream => {
    localStream = stream;
    document.getElementById('localVideo').srcObject = stream;

    peer = new RTCPeerConnection({
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
        ]
    });

 
    localStream.getTracks().forEach(track => peer.addTrack(track, localStream));

    peer.ontrack = (event) => {
        document.getElementById('remoteVideo').srcObject = event.streams[0];
    };

    
    peer.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice_candidate', event.candidate);
        }
    };

  
    peer.createOffer().then(offer => {
        peer.setLocalDescription(offer);
        socket.emit('offer', offer);
    });

    socket.on('answer', answer => {
        peer.setRemoteDescription(answer);
    });

   
    socket.on('offer', offer => {
        peer.setRemoteDescription(offer);
        peer.createAnswer().then(answer => {
            peer.setLocalDescription(answer);
            socket.emit('answer', answer);
        });
    });


    socket.on('ice_candidate', async (candidate) => {
        if (peer) {
            try {
                await peer.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (e) {
                console.error('Erreur ICE:', e);
            }
        }
    });
})
.catch(err => console.error("Erreur accès caméra/micro:", err));


//Contrôles 
const muteBtn = document.querySelector('.control-btn:nth-child(1)');
const videoBtn = document.querySelector('.control-btn:nth-child(2)');
const endCallBtn = document.querySelector('.control-btn:nth-child(3)');

muteBtn.addEventListener('click', () => {
    if (!localStream) return;
    const audioTrack = localStream.getAudioTracks()[0];
    audioTrack.enabled = !audioTrack.enabled;
    muteBtn.classList.toggle('active', !audioTrack.enabled);
    
});

videoBtn.addEventListener('click', () => {
    if (!localStream) return;
    const videoTrack = localStream.getVideoTracks()[0];
    videoTrack.enabled = !videoTrack.enabled;
    videoBtn.classList.toggle('active', !videoTrack.enabled);
});

endCallBtn.addEventListener('click', () => {
    if (peer) {
        peer.close();
        peer = null;
    }

    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
    }
    document.getElementById('remoteVideo').srcObject = null;
    endCallBtn.classList.add('active');
    setTimeout(() => {
        window.location.href = '/';
    }, 300); 
});

//Chat en temps réel
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const chatMessages = document.getElementById('chatMessages');
const username = sessionStorage.getItem('bnk_username')


//key entrer 
chatInput.addEventListener('keydown', (e) => {
    if(e.key === 'Enter') sendBtn.click();
});


// Envoi message
sendBtn.addEventListener('click', () => {
    const msg = chatInput.value.trim();
    if(msg) {
        socket.emit('chat_message', { username, message: msg });
        chatInput.value = '';
    }
});

socket.on('chat_message', (data) => {
    const div = document.createElement('div');
    div.classList.add('chat-msg');
    div.textContent = `${data.username}: ${data.message}`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
});
