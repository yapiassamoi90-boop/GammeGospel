/* ==========================================================================
   DEVELOPER SIGNATURE: H@B
   ========================================================================= */

/* ==========================================================================
   1. INITIALISATION DE LA BASE DE DONNÉES FIREBASE (FIRESTORE)
   ========================================================================== */
const firebaseConfig = {
  apiKey: "AIzaSyCg-Mr57fbbu_FRzUvKEYXhSxLTueJq7tQ",
  authDomain: "gammegospel.firebaseapp.com",
  projectId: "gammegospel",
  storageBucket: "gammegospel.firebasestorage.app",
  messagingSenderId: "411909566593",
  appId: "1:411909566593:web:c5e001e39fda0465ab9d80"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// 🚀 CLÉ API YOUTUBE CONFIGURÉE
const YOUTUBE_API_KEY = "AIzaSyDmsbGR64F8M0JlV3ZuX240W3J9oRLJSmg";

/* ==========================================================================
   2. DICTIONNAIRE & UTILS
   ========================================================================== */
const noteMapping = {
    "C": "Do",   "C#": "Do#", "D": "Ré",   "D#": "Ré#", "E": "Mi",
    "F": "Fa",   "F#": "Fa#", "G": "Sol",  "G#": "Sol#", "A": "La",   
    "A#": "La#", "B": "Si"
};

function convertirEnLatine(noteAnglaise) {
    return noteMapping[noteAnglaise] || noteAnglaise;
}

function extraireVideoID(texteSaisie) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = texteSaisie.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

/* ==========================================================================
   3. GESTION DE LA NAVIGATION (Bottom Nav)
   ========================================================================== */
const navRecherche = document.getElementById('nav-recherche');
const navMicro = document.getElementById('nav-micro');
const sectionRecherche = document.getElementById('section-recherche');
const sectionMicro = document.getElementById('section-micro');

navRecherche.addEventListener('click', () => {
    navRecherche.classList.add('active');
    navMicro.classList.remove('active');
    sectionRecherche.classList.remove('hidden');
    sectionMicro.classList.add('hidden');
});

navMicro.addEventListener('click', () => {
    navMicro.classList.add('active');
    navRecherche.classList.remove('active');
    sectionMicro.classList.remove('hidden'); 
    sectionRecherche.classList.add('hidden');
    
    desactiverDisquesDJ();
    
    setTimeout(() => {
        initialiserCanvas(); 
    }, 50);
});/* ==========================================================================
   4. MOTEUR DE RECHERCHE HYBRIDE & INTERFACES (STYLE VIDMATE)
   ========================================================================== */
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const detectedScale = document.getElementById('detected-scale');
const lyricsContent = document.getElementById('lyrics-content');
const videoPlayerContainer = document.getElementById('video-container');
const googleSearchShortcut = document.getElementById('google-search-shortcut');
const djBars = document.querySelectorAll('#dj-equalizer .bar');

// Liaison avec le module VidMate
const vidmateBox = document.getElementById('vidmate-downloader-box');
const downloadTitle = document.getElementById('download-title');
const downloadAuthor = document.getElementById('download-author');
const downloadThumbnail = document.getElementById('download-thumbnail');
const actionDownloadBtn = document.getElementById('action-download-btn');

let simulationInterval = null;

async function exécuterRecherche() {
    const requete = searchInput.value.trim();
    if (!requete) return;

    if (vidmateBox) vidmateBox.classList.add('hidden');

    const idExtraitDirectement = extraireVideoID(requete);
    if (idExtraitDirectement) {
        lyricsContent.innerHTML = `<p style="color: #ffca28; text-align:center; padding: 20px; font-weight: 600;">✨ Lien détecté ! Alignement...</p>`;
        await chercherEtEnregistrerViaYouTube(idExtraitDirectement, true);
        return; 
    }

    try {
        const requeteMinuscule = requete.toLowerCase();
        const snapshot = await db.collection('chants').get();
        let chantsTrouves = [];

        snapshot.forEach(doc => {
            const data = doc.data();
            const titre = data.titre ? data.titre.toLowerCase() : "";
            const artiste = data.artiste ? data.artiste.toLowerCase() : "";
            
            if (titre.includes(requeteMinuscule) || artiste.includes(requeteMinuscule)) {
                chantsTrouves.push(data);
            }
        });

        if (chantsTrouves.length === 1) {
            afficherChant(chantsTrouves[0]);
        } else if (chantsTrouves.length > 1) {
            creerListeChoixChants(chantsTrouves);
        } else {
            lyricsContent.innerHTML = `<p style="color: #ffca28; text-align:center; padding: 20px; font-weight: 600;">✨ Chant inconnu. Liaison automatique avec YouTube...</p>`;
            await chercherEtEnregistrerViaYouTube(requete, false);
        }
    } catch (erreur) {
        console.error("Erreur Firestore : ", erreur);
    }
}

searchBtn.addEventListener('click', exécuterRecherche);
searchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') exécuterRecherche(); });

async function chercherEtEnregistrerViaYouTube(valeurRecherche, estUnIdDirect = false) {
    try {
        let url = estUnIdDirect 
            ? `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${valeurRecherche}&key=${YOUTUBE_API_KEY}`
            : `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=${encodeURIComponent(valeurRecherche)}&type=video&key=${YOUTUBE_API_KEY}`;

        const reponse = await fetch(url);
        const data = await reponse.json();

        if (data.items && data.items.length > 0) {
            const video = data.items[0];
            const autoYoutubeId = estUnIdDirect ? video.id : video.id.videoId;
            const autoTitre = video.snippet.title;
            const autoArtiste = video.snippet.channelTitle;

            const nouveauChant = {
                titre: autoTitre,
                artiste: autoArtiste,
                gamme: "À détecter",
                youtubeId: autoYoutubeId,
                paroles: [{ accords: "", texte: "[Chant synchronisé. Options disponibles.]" }]
            };

            await db.collection('chants').add(nouveauChant);
            afficherChant(nouveauChant);
        } else {
            lyricsContent.innerHTML = `<p style="color: #e11d48; text-align:center; padding: 20px;">🔍 Aucun résultat trouvé sur YouTube.</p>`;
        }
    } catch (err) {
        console.error("Erreur API YouTube : ", err);
        lyricsContent.innerHTML = `<p style="color: #e11d48; text-align:center; padding: 20px;">❌ Erreur lors de la liaison YouTube.</p>`;
    }
}

function creerListeChoixChants(liste) {
    if (!videoPlayerContainer) return;
    detectedScale.innerText = "--";
    lyricsContent.innerHTML = "<p style='text-align:center; color:#8a94b4;'>Sélectionnez un chant.</p>";
    googleSearchShortcut.innerHTML = "";
    if (vidmateBox) vidmateBox.classList.add('hidden');

    const conteneurListe = document.createElement('div');
    conteneurListe.style = "display: flex; flex-direction: column; width: 100%; padding: 15px; background: #131725; border-radius: 12px; gap: 10px; border: 1px solid #22293f; max-height: 180px; overflow-y: auto;";
    
    liste.forEach((chant) => {
        const btn = document.createElement('button');
        btn.style = "background: #0a0c14; color: white; border: 1px solid #22293f; padding: 12px; border-radius: 8px; text-align: left; width: 100%; cursor: pointer;";
        btn.innerHTML = `<strong>🎵 ${chant.titre}</strong><br><span style="font-size: 12px; color: #ffca28;">Artiste : ${chant.artiste}</span>`;
        btn.addEventListener('click', () => afficherChant(chant));
        conteneurListe.appendChild(btn);
    });
    videoPlayerContainer.innerHTML = "";
    videoPlayerContainer.appendChild(conteneurListe);
}

function afficherChant(chant) {
    if (!chant.youtubeId) return;

    detectedScale.innerText = chant.gamme || "-";
    const lienGoogleLyrics = `https://www.google.com/search?q=${encodeURIComponent(chant.titre + " " + chant.artiste + " lyrics paroles -video")}`;

    if (videoPlayerContainer) {
        videoPlayerContainer.innerHTML = `
            <div style="position: relative; width: 100%; padding-bottom: 56.25%; height: 0; border-radius: 12px; overflow: hidden; border: 1px solid #22293f; box-shadow: 0 4px 20px rgba(0,0,0,0.4); margin-bottom: 15px;">
                <iframe 
                    src="https://www.youtube.com/embed/${chant.youtubeId}?autoplay=1&rel=0" 
                    title="${chant.titre}" 
                    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0;" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                    allowfullscreen>
                </iframe>
            </div>
        `;
    }

    if (vidmateBox && downloadTitle && downloadAuthor && downloadThumbnail && actionDownloadBtn) {
        downloadTitle.innerText = chant.titre;
        downloadAuthor.innerText = chant.artiste;
        downloadThumbnail.src = `https://img.youtube.com/vi/${chant.youtubeId}/mqdefault.jpg`;
        
        actionDownloadBtn.setAttribute('data-youtube-id', chant.youtubeId);
        vidmateBox.classList.remove('hidden');
    }

    lyricsContent.innerHTML = ""; 
    const estGénérique = !chant.paroles || chant.paroles.length === 0 || chant.paroles[0].texte.includes("indisponibles") || chant.paroles[0].texte.includes("synchronisé") || chant.paroles[0].texte.includes("Ouvrez Google");

    if (!estGénérique) {
        chant.paroles.forEach(ligne => {
            if (ligne) {
                const p = document.createElement('p');
                const accordTxt = ligne.accords || '';
                const parolesTxt = ligne.texte || ligne.text || '';
                p.innerHTML = `<span class="chord">${accordTxt}</span>${parolesTxt}`;
                lyricsContent.appendChild(p);
            }
        });
    } else {
        lyricsContent.innerHTML = `<p style='text-align:center; font-size:14px; padding:10px; color:var(--text-muted);'>Le chant a été traité avec succès. Choisissez votre format ci-dessus pour lancer le téléchargement direct.</p>`;
    }

    if (googleSearchShortcut) {
        googleSearchShortcut.innerHTML = `
            <a href="${lienGoogleLyrics}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; background: #22293f; color: var(--color-primary); text-decoration: none; padding: 12px 24px; border-radius: 25px; font-size: 13px; border: 1px solid var(--color-primary); font-weight: bold; width: 100%; justify-content: center; box-shadow: 0 4px 10px rgba(255, 202, 40, 0.1);">
               🔍 Voir le Texte des Paroles sur Google
            </a>
        `;
    }

    if (typeof activerAnimationStudioEgaliseur === 'function') {
        activerAnimationStudioEgaliseur();
    }
}

function activerAnimationStudioEgaliseur() {
    if (isRecording) return; 
    if (simulationInterval) clearInterval(simulationInterval);

    activerDisquesDJ();

    simulationInterval = setInterval(() => {
        djBars.forEach(bar => {
            let hauteurAleatoire = Math.floor(Math.random() * 95) + 15;
            bar.style.height = `${hauteurAleatoire}px`;
            
            if (hauteurAleatoire > 85) {
                bar.style.filter = 'drop-shadow(0px 0px 6px #ff3b30)';
            } else if (hauteurAleatoire > 55) {
                bar.style.filter = 'drop-shadow(0px 0px 5px #ffca28)';
            } else {
                bar.style.filter = 'drop-shadow(0px 0px 4px #00e676)';
            }
        });
    }, 90);
}

function activerDisquesDJ() {
    const leftDisc = document.getElementById('deck-left') ? document.getElementById('deck-left').querySelector('.deck-disc') : null;
    const rightDisc = document.getElementById('deck-right') ? document.getElementById('deck-right').querySelector('.deck-disc') : null;
    if (leftDisc) leftDisc.classList.add('spinning');
    if (rightDisc) rightDisc.classList.add('spinning');
}

function desactiverDisquesDJ() {
    const leftDisc = document.getElementById('deck-left') ? document.getElementById('deck-left').querySelector('.deck-disc') : null;
    const rightDisc = document.getElementById('deck-right') ? document.getElementById('deck-right').querySelector('.deck-disc') : null;
    if (leftDisc) leftDisc.classList.remove('spinning');
    if (rightDisc) rightDisc.classList.remove('spinning');
}

/* ==========================================================================
   4B. SYSTÈME DE TÉLÉCHARGEMENT DIRECT ADAPTÉ AUX VPN (CONVERSION RAPIDE)
   ========================================================================== */
if (actionDownloadBtn) {
    actionDownloadBtn.addEventListener('click', () => {
        const idVideo = actionDownloadBtn.getAttribute('data-youtube-id');
        if (!idVideo) {
            alert("Aucun média sélectionné.");
            return;
        }

        const videoFullUrl = `https://www.youtube.com/watch?v=${idVideo}`;
        
        navigator.clipboard.writeText(videoFullUrl).then(() => {
            alert("Lien copié ! Collez-le (Ctrl+V) sur le site qui va s'ouvrir pour télécharger le MP3.");
        }).catch(err => {
            console.log("Copie manuelle requise.");
        });

        window.open("https://ytmp3s.nu/fr112/", '_blank');
    });
}

/* ==========================================================================
   5. MOTEUR AUDIO POUR LE MICRO EN DIRECT
   ========================================================================== */
const micToggleBtn = document.getElementById('mic-toggle-btn');
const micStatus = document.getElementById('mic-status');
const liveNoteDisplay = document.getElementById('live-note');
const liveFreqDisplay = document.getElementById('live-freq');
const liveSuggestedScale = document.getElementById('live-suggested-scale');

let audioContext = null; let analyser = null; let microphone = null; let isRecording = false;
let pitchAnimationFrameId = null; let waveAnimationFrameId = null;

micToggleBtn.addEventListener('click', async () => {
    if (!isRecording) {
        if (simulationInterval) {
            clearInterval(simulationInterval);
            simulationInterval = null;
        }
        
        activerDisquesDJ();

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            microphone = audioContext.createMediaStreamSource(stream);
            analyser.fftSize = 2048;
            microphone.connect(analyser);
            isRecording = true;
            micToggleBtn.classList.add('recording');
            micStatus.innerText = "Écoute active...";
            analyserLePitch();
            dessinerOnde();
        } catch (err) {
            alert("Microphone inaccessible.");
        }
    } else {
        interrompreEcoute();
    }
});

function interrompreEcoute() {
    isRecording = false;
    micToggleBtn.classList.remove('recording');
    micStatus.innerText = "Appuyez pour lancer l'écoute";
    liveNoteDisplay.innerText = "--";
    liveFreqDisplay.innerText = "0";
    
    desactiverDisquesDJ();

    djBars.forEach(bar => {
        bar.style.height = "6px";
        bar.style.filter = 'none';
    });

    if (audioContext) audioContext.close();
    cancelAnimationFrame(pitchAnimationFrameId);
    cancelAnimationFrame(waveAnimationFrameId);
    initialiserCanvas();
}

function analyserLePitch() {
    if (!isRecording) return;
    const bufferLength = analyser.fftSize;
    const buffer = new Float32Array(bufferLength);
    analyser.getFloatTimeDomainData(buffer);
    let autoCorrelFreq = calculerAutocorrelation(buffer, audioContext.sampleRate);

    if (autoCorrelFreq !== -1 && autoCorrelFreq > 60 && autoCorrelFreq < 1000) { 
        liveFreqDisplay.innerText = Math.round(autoCorrelFreq);
        let noteAnglaise = deFrequenceANote(autoCorrelFreq);
        let noteLatine = convertirEnLatine(noteAnglaise);
        liveNoteDisplay.innerText = noteLatine;
        liveSuggestedScale.innerText = `${noteLatine} MAJEUR / MINEUR`;
    }
    pitchAnimationFrameId = requestAnimationFrame(analyserLePitch);
}

function calculerAutocorrelation(buffer, sampleRate) {
    let size = buffer.length; let rms = 0;
    for (let i = 0; i < size; i++) { let val = buffer[i]; rms += val * val; }
    rms = Math.sqrt(rms / size);
    if (rms < 0.005) return -1; 
    let r1 = 0, r2 = size - 1, thres = 0.2;
    for (let i = 0; i < size / 2; i++) { if (Math.abs(buffer[i]) < thres) { r1 = i; break; } }
    for (let i = size / 2; i < size; i++) { if (Math.abs(buffer[i]) < thres) { r2 = i; break; } }
    buffer = buffer.slice(r1, r2); size = buffer.length;
    let c = new Float32Array(size);
    for (let i = 0; i < size; i++) {
        for (let j = 0; j < size - i; j++) { c[i] = c[i] + buffer[j] * buffer[j + i]; }
    }
    let d = 0; while (c[d] > c[d + 1]) d++;
    let maxval = -1, maxpos = -1;
    for (let i = d; i < size; i++) { if (c[i] > maxval) { maxval = c[i]; maxpos = i; } }
    let T0 = maxpos;
    if (T0 !== -1) return sampleRate / T0;
    return -1;
}

function deFrequenceANote(frequency) {
    const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    let noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
    let roundedNoteNum = Math.round(noteNum) + 69;
    let index = (roundedNoteNum % 12 + 12) % 12;
    return noteStrings[index];
}

/* ==========================================================================
   6. VISUALIZER CANVAS & CALCULATEUR SPECTRAL
   ========================================================================== */
const canvas = document.getElementById('wave-canvas');
let canvasCtx = canvas.getContext('2d');

function initialiserCanvas() {
    if (!canvas || !canvas.parentElement) return;
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    canvasCtx.fillStyle = '#131725';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
    canvasCtx.lineWidth = 3; canvasCtx.strokeStyle = '#ffca28';
    canvasCtx.beginPath(); canvasCtx.moveTo(0, canvas.height / 2); canvasCtx.lineTo(canvas.width, canvas.height / 2); canvasCtx.stroke();
}

function dessinerOnde() {
    if (!isRecording) return;
    waveAnimationFrameId = requestAnimationFrame(dessinerOnde);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(dataArray);
    canvasCtx.fillStyle = '#131725'; canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
    canvasCtx.lineWidth = 3; canvasCtx.strokeStyle = '#ffca28'; canvasCtx.beginPath();
    let sliceWidth = canvas.width * 1.0 / bufferLength; let x = 0;
    for (let i = 0; i < bufferLength; i++) {
        let v = dataArray[i] / 128.0; let y = v * canvas.height / 2;
        if (i === 0) canvasCtx.moveTo(x, y); else canvasCtx.lineTo(x, y);
        x += sliceWidth;
    }
    canvasCtx.lineTo(canvas.width, canvas.height / 2); canvasCtx.stroke();

    const frequencyData = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(frequencyData);

    const totalBars = djBars.length;
    if (totalBars === 0) return;
    
    const step = Math.floor(frequencyData.length / totalBars);

    for (let i = 0; i < totalBars; i++) {
        let amplitudeSum = 0;
        for (let j = 0; j < step; j++) {
            amplitudeSum += frequencyData[(i * step) + j];
        }
        let amplitudeMoyenne = amplitudeSum / step;

        let hauteurBarre = Math.min(120, Math.max(8, (amplitudeMoyenne / 255) * 120 * 2.2));
        djBars[i].style.height = `${hauteurBarre}px`;

        if (hauteurBarre > 95) {
            djBars[i].style.filter = 'drop-shadow(0px 0px 6px #ff3b30)';
        } else if (hauteurBarre > 60) {
            djBars[i].style.filter = 'drop-shadow(0px 0px 5px #ffca28)';
        } else {
            djBars[i].style.filter = 'drop-shadow(0px 0px 4px #00e676)';
        }
    }
}

/* ==========================================================================
   7. STUDIO IA
   ========================================================================== */
const splitAudioBtn = document.getElementById('split-audio-btn');
if (splitAudioBtn) {
    splitAudioBtn.addEventListener('click', () => {
        window.open("https://vocalremover.org/fr/", '_blank');
    });
}