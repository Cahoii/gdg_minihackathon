// ===== GestureBooth Main App =====
class GestureBooth {
    constructor() {
        this.video = document.getElementById('video');
        this.canvasOverlay = document.getElementById('canvas-overlay');
        this.ctxOverlay = this.canvasOverlay.getContext('2d');
        this.canvasCapture = document.getElementById('canvas-capture');
        this.ctxCapture = this.canvasCapture.getContext('2d');

        this.currentFilter = 0;
        this.currentFrame = 'none';
        this.mode = 'single'; // single | strip
        this.stripPhotos = [];
        this.photos = JSON.parse(localStorage.getItem('gestureBooth_photos') || '[]');
        this.soundEnabled = true;
        this.isCapturing = false;
        this.isPreviewOpen = false;
        this.lastGesture = GESTURES.NONE;
        this.gestureHoldStart = 0;
        this.gestureHoldThreshold = 800; // ms to hold gesture
        this.gestureCooldown = false;
        this.lastPreviewData = null;
        this.handDetected = false;

        this.initUI();
        this.initCamera();
        this.initMediaPipe();
        this.updateGalleryCount();
        this.renderRecentPhotos();
    }

    // ===== INIT =====
    initUI() {
        // Mode switcher
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.mode = btn.dataset.mode;
                this.stripPhotos = [];
                document.getElementById('strip-progress').classList.toggle('hidden', this.mode !== 'strip');
                if (this.mode === 'strip') this.updateStripProgress();
            });
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = FILTERS.findIndex(f => f.id === btn.dataset.filter);
                if (idx >= 0) this.setFilter(idx);
            });
        });

        // Frame buttons
        document.querySelectorAll('.frame-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.frame-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFrame = btn.dataset.frame;
            });
        });

        // Header buttons
        document.getElementById('btn-gallery').addEventListener('click', () => this.openGallery());
        document.getElementById('btn-help').addEventListener('click', () => this.toggleModal('help-modal'));
        document.getElementById('btn-sound').addEventListener('click', () => this.toggleSound());

        // Modal closes
        ['preview-close', 'preview-backdrop', 'gallery-close', 'gallery-backdrop', 'help-close', 'help-backdrop'].forEach(id => {
            document.getElementById(id).addEventListener('click', () => {
                document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
                this.isPreviewOpen = false;
            });
        });

        // Preview actions
        document.getElementById('preview-save').addEventListener('click', () => this.saveCurrentPreview());
        document.getElementById('preview-delete').addEventListener('click', () => this.deleteCurrentPreview());
        document.getElementById('preview-download').addEventListener('click', () => this.downloadCurrentPreview());

        // Gallery actions
        document.getElementById('gallery-download-all').addEventListener('click', () => this.downloadAll());
        document.getElementById('gallery-clear').addEventListener('click', () => this.clearGallery());
    }

    async initCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
            });
            this.video.srcObject = stream;
            await this.video.play();
            this.canvasOverlay.width = this.video.videoWidth || 1280;
            this.canvasOverlay.height = this.video.videoHeight || 720;
            this.canvasCapture.width = this.canvasOverlay.width;
            this.canvasCapture.height = this.canvasOverlay.height;
            this.updateLoading(30, 'Camera đã sẵn sàng');
        } catch (e) {
            this.updateLoading(0, '❌ Không thể truy cập camera: ' + e.message);
        }
    }

    initMediaPipe() {
        this.updateLoading(10, 'Đang tải MediaPipe Hands...');
        const hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`
        });
        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.5
        });
        hands.onResults((results) => this.onHandResults(results));
        this.updateLoading(60, 'Đang khởi tạo AI...');

        const camera = new Camera(this.video, {
            onFrame: async () => { await hands.send({ image: this.video }); },
            width: 1280, height: 720
        });
        camera.start().then(() => {
            this.updateLoading(100, 'Sẵn sàng!');
            setTimeout(() => {
                document.getElementById('loading-screen').classList.add('hidden');
                document.getElementById('app').classList.remove('hidden');
            }, 600);
        });
    }

    updateLoading(pct, msg) {
        const bar = document.getElementById('loading-bar-fill');
        const status = document.getElementById('loading-status');
        if (bar) bar.style.width = pct + '%';
        if (status) status.textContent = msg;
    }

    // ===== HAND RESULTS =====
    onHandResults(results) {
        const ctx = this.ctxOverlay;
        const w = this.canvasOverlay.width;
        const h = this.canvasOverlay.height;
        ctx.clearRect(0, 0, w, h);

        const trackingEl = document.getElementById('tracking-status');
        const gestureEl = document.getElementById('gesture-indicator');

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            this.handDetected = true;
            trackingEl.classList.add('detected');
            trackingEl.querySelector('span').textContent = 'Nhận diện tay ✓';

            // Draw hand skeleton
            this.drawHand(ctx, landmarks, w, h);

            // Recognize gesture
            const gesture = recognizeGesture(landmarks);
            this.handleGesture(gesture, gestureEl);
        } else {
            this.handDetected = false;
            trackingEl.classList.remove('detected');
            trackingEl.querySelector('span').textContent = 'Đang tìm bàn tay...';
            gestureEl.classList.add('hidden');
            this.lastGesture = GESTURES.NONE;
            this.gestureHoldStart = 0;
        }
    }

    drawHand(ctx, landmarks, w, h) {
        // Draw connections
        const connections = [
            [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
            [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
            [13,17],[17,18],[18,19],[19,20],[0,17]
        ];
        ctx.save();
        // Mirror the drawing to match mirrored video
        ctx.translate(w, 0);
        ctx.scale(-1, 1);

        ctx.strokeStyle = 'rgba(76, 201, 240, 0.6)';
        ctx.lineWidth = 2;
        connections.forEach(([a, b]) => {
            ctx.beginPath();
            ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
            ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
            ctx.stroke();
        });
        // Draw points
        landmarks.forEach((lm, i) => {
            const x = lm.x * w, y = lm.y * h;
            ctx.beginPath();
            ctx.arc(x, y, [4,8,12,16,20].includes(i) ? 6 : 3, 0, Math.PI * 2);
            ctx.fillStyle = [4,8,12,16,20].includes(i) ? '#f72585' : '#4cc9f0';
            ctx.fill();
            if ([4,8,12,16,20].includes(i)) {
                ctx.shadowColor = '#f72585';
                ctx.shadowBlur = 10;
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        });
        ctx.restore();
    }

    // ===== GESTURE HANDLING =====
    handleGesture(gesture, gestureEl) {
        if (gesture === GESTURES.NONE || this.isCapturing || this.gestureCooldown) {
            if (gesture === GESTURES.NONE) {
                gestureEl.classList.add('hidden');
                this.lastGesture = GESTURES.NONE;
                this.gestureHoldStart = 0;
            }
            return;
        }

        const info = GESTURE_INFO[gesture];
        if (!info) return;

        // Show gesture indicator
        gestureEl.classList.remove('hidden');
        document.getElementById('gesture-emoji').textContent = info.emoji;
        document.getElementById('gesture-label').textContent = info.label;

        // Check if gesture held long enough
        if (gesture !== this.lastGesture) {
            this.lastGesture = gesture;
            this.gestureHoldStart = Date.now();
            return;
        }

        const holdTime = Date.now() - this.gestureHoldStart;
        if (holdTime < this.gestureHoldThreshold) return;

        // Execute action
        this.gestureHoldStart = Date.now() + 9999; // prevent repeat
        this.setCooldown();

        switch (info.action) {
            case 'capture': this.capturePhoto(); break;
            case 'save': if (this.isPreviewOpen) this.saveCurrentPreview(); break;
            case 'delete': if (this.isPreviewOpen) this.deleteCurrentPreview(); break;
            case 'next_filter': this.nextFilter(); break;
            case 'toggle_panel': this.toggleSidePanel(); break;
            case 'confetti': this.triggerConfetti(); break;
        }
    }

    setCooldown() {
        this.gestureCooldown = true;
        setTimeout(() => { this.gestureCooldown = false; }, 1500);
    }

    // ===== CAPTURE =====
    async capturePhoto() {
        if (this.isCapturing) return;
        this.isCapturing = true;
        this.playSound('beep');

        // Countdown
        const overlay = document.getElementById('countdown-overlay');
        const numEl = document.getElementById('countdown-number');
        overlay.classList.remove('hidden');

        for (let i = 3; i >= 1; i--) {
            numEl.textContent = i;
            numEl.style.animation = 'none';
            void numEl.offsetWidth;
            numEl.style.animation = 'countPulse 1s ease-in-out';
            this.playSound('beep');
            await this.sleep(1000);
        }
        overlay.classList.add('hidden');

        // Flash
        const flash = document.getElementById('flash-overlay');
        flash.classList.remove('hidden');
        this.playSound('shutter');
        setTimeout(() => flash.classList.add('hidden'), 500);

        // Capture frame
        const w = this.canvasCapture.width;
        const h = this.canvasCapture.height;
        const ctx = this.ctxCapture;

        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(this.video, 0, 0, w, h);
        ctx.restore();

        // Apply filter
        const filter = FILTERS[this.currentFilter];
        if (filter.apply) filter.apply(ctx, w, h);

        // Apply frame
        if (this.currentFrame !== 'none') applyFrame(ctx, w, h, this.currentFrame);

        const dataUrl = this.canvasCapture.toDataURL('image/png');

        if (this.mode === 'strip') {
            this.stripPhotos.push(dataUrl);
            this.updateStripProgress();
            if (this.stripPhotos.length >= 4) {
                const stripData = await this.createPhotoStrip();
                this.lastPreviewData = stripData;
                this.stripPhotos = [];
                this.updateStripProgress();
                this.showPreview(stripData);
            }
            this.isCapturing = false;
        } else {
            this.lastPreviewData = dataUrl;
            this.showPreview(dataUrl);
            this.isCapturing = false;
        }
    }

    async createPhotoStrip() {
        const stripCanvas = document.createElement('canvas');
        const imgW = 400, imgH = 300, pad = 20, gap = 10;
        stripCanvas.width = imgW + pad * 2;
        stripCanvas.height = (imgH * 4) + (gap * 3) + pad * 2 + 60;
        const ctx = stripCanvas.getContext('2d');

        // Background
        const grad = ctx.createLinearGradient(0, 0, 0, stripCanvas.height);
        grad.addColorStop(0, '#1a1a2e');
        grad.addColorStop(1, '#16213e');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, stripCanvas.width, stripCanvas.height);

        // Draw each photo
        for (let i = 0; i < 4; i++) {
            const img = await this.loadImage(this.stripPhotos[i]);
            const y = pad + i * (imgH + gap);
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(pad, y, imgW, imgH, 8);
            ctx.clip();
            ctx.drawImage(img, pad, y, imgW, imgH);
            ctx.restore();
            ctx.strokeStyle = 'rgba(247,37,133,0.3)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(pad, y, imgW, imgH, 8);
            ctx.stroke();
        }

        // Branding
        const by = stripCanvas.height - 40;
        ctx.fillStyle = '#f72585';
        ctx.font = 'bold 16px "Be Vietnam Pro"';
        ctx.textAlign = 'center';
        ctx.fillText('Gesture Booth ✌️', stripCanvas.width / 2, by);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '11px "Be Vietnam Pro"';
        ctx.fillText(new Date().toLocaleDateString('vi-VN'), stripCanvas.width / 2, by + 18);

        return stripCanvas.toDataURL('image/png');
    }

    loadImage(src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
        });
    }

    updateStripProgress() {
        const dots = document.querySelectorAll('.strip-dot');
        dots.forEach((dot, i) => {
            dot.classList.remove('done', 'current');
            if (i < this.stripPhotos.length) dot.classList.add('done');
            else if (i === this.stripPhotos.length) dot.classList.add('current');
        });
        document.getElementById('strip-text').textContent = `Ảnh ${this.stripPhotos.length + 1}/4`;
    }

    // ===== PREVIEW =====
    showPreview(dataUrl) {
        document.getElementById('preview-image').src = dataUrl;
        document.getElementById('preview-modal').classList.remove('hidden');
        this.isPreviewOpen = true;
        this.playSound('success');
    }

    saveCurrentPreview() {
        if (!this.lastPreviewData) return;
        this.photos.unshift({ data: this.lastPreviewData, time: Date.now() });
        if (this.photos.length > 50) this.photos.pop();
        localStorage.setItem('gestureBooth_photos', JSON.stringify(this.photos));
        document.getElementById('preview-modal').classList.add('hidden');
        this.isPreviewOpen = false;
        this.updateGalleryCount();
        this.renderRecentPhotos();
        this.playSound('success');
    }

    deleteCurrentPreview() {
        this.lastPreviewData = null;
        document.getElementById('preview-modal').classList.add('hidden');
        this.isPreviewOpen = false;
    }

    downloadCurrentPreview() {
        if (!this.lastPreviewData) return;
        this.downloadImage(this.lastPreviewData, `gesture-booth-${Date.now()}.png`);
    }

    // ===== FILTER =====
    setFilter(idx) {
        this.currentFilter = idx;
        document.querySelectorAll('.filter-btn').forEach((b, i) => {
            b.classList.toggle('active', FILTERS.findIndex(f => f.id === b.dataset.filter) === idx);
        });
        const fd = document.getElementById('filter-display');
        fd.classList.remove('hidden');
        document.getElementById('filter-name').textContent = FILTERS[idx].name;
        setTimeout(() => fd.classList.add('hidden'), 2000);
    }

    nextFilter() {
        this.setFilter((this.currentFilter + 1) % FILTERS.length);
    }

    toggleSidePanel() {
        const panel = document.getElementById('side-panel');
        panel.style.display = panel.style.display === 'none' ? '' : 'none';
    }

    // ===== GALLERY =====
    updateGalleryCount() {
        document.getElementById('gallery-count').textContent = this.photos.length;
    }

    renderRecentPhotos() {
        const container = document.getElementById('recent-photos');
        if (this.photos.length === 0) {
            container.innerHTML = '<div class="empty-photos"><span>✌️</span><p>Giơ tay ✌️ để chụp ảnh đầu tiên!</p></div>';
            return;
        }
        container.innerHTML = this.photos.slice(0, 4).map((p, i) => `
            <div class="recent-photo-item" data-index="${i}">
                <img src="${p.data}" alt="Ảnh ${i+1}">
                <span class="recent-photo-time">${this.timeAgo(p.time)}</span>
            </div>
        `).join('');
        container.querySelectorAll('.recent-photo-item').forEach(el => {
            el.addEventListener('click', () => {
                const idx = parseInt(el.dataset.index);
                this.lastPreviewData = this.photos[idx].data;
                this.showPreview(this.photos[idx].data);
            });
        });
    }

    openGallery() {
        this.toggleModal('gallery-modal');
        const grid = document.getElementById('gallery-grid');
        const empty = document.getElementById('gallery-empty');
        if (this.photos.length === 0) {
            empty.classList.remove('hidden');
            grid.innerHTML = '';
            return;
        }
        empty.classList.add('hidden');
        grid.innerHTML = this.photos.map((p, i) => `
            <div class="gallery-item" data-index="${i}">
                <img src="${p.data}" alt="Ảnh ${i+1}">
                <div class="gallery-item-actions">
                    <button class="gallery-item-btn" data-action="download" data-index="${i}" title="Tải về">⬇️</button>
                    <button class="gallery-item-btn" data-action="delete" data-index="${i}" title="Xóa">🗑️</button>
                </div>
            </div>
        `).join('');
        grid.querySelectorAll('.gallery-item-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = parseInt(btn.dataset.index);
                if (btn.dataset.action === 'download') {
                    this.downloadImage(this.photos[idx].data, `gesture-booth-${idx}.png`);
                } else {
                    this.photos.splice(idx, 1);
                    localStorage.setItem('gestureBooth_photos', JSON.stringify(this.photos));
                    this.updateGalleryCount();
                    this.renderRecentPhotos();
                    this.openGallery();
                }
            });
        });
    }

    downloadAll() {
        this.photos.forEach((p, i) => {
            setTimeout(() => this.downloadImage(p.data, `gesture-booth-${i+1}.png`), i * 300);
        });
    }

    clearGallery() {
        if (!confirm('Xóa tất cả ảnh?')) return;
        this.photos = [];
        localStorage.removeItem('gestureBooth_photos');
        this.updateGalleryCount();
        this.renderRecentPhotos();
        this.openGallery();
    }

    // ===== CONFETTI =====
    triggerConfetti() {
        const container = document.getElementById('confetti-container');
        const colors = ['#f72585', '#7209b7', '#4361ee', '#4cc9f0', '#00ff87', '#fee140', '#ff6b6b'];
        for (let i = 0; i < 80; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + '%';
            piece.style.background = colors[Math.floor(Math.random() * colors.length)];
            piece.style.width = (Math.random() * 10 + 5) + 'px';
            piece.style.height = (Math.random() * 10 + 5) + 'px';
            piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
            piece.style.animationDuration = (Math.random() * 2 + 2) + 's';
            piece.style.animationDelay = Math.random() * 0.5 + 's';
            container.appendChild(piece);
            setTimeout(() => piece.remove(), 4000);
        }
    }

    // ===== SOUND =====
    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        document.getElementById('sound-icon').textContent = this.soundEnabled ? '🔊' : '🔇';
    }

    playSound(type) {
        if (!this.soundEnabled) return;
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            gain.gain.value = 0.15;
            if (type === 'beep') { osc.frequency.value = 880; osc.type = 'sine'; gain.gain.value = 0.1; osc.start(); osc.stop(ctx.currentTime + 0.1); }
            else if (type === 'shutter') { osc.frequency.value = 1200; osc.type = 'square'; gain.gain.value = 0.08; osc.start(); osc.stop(ctx.currentTime + 0.05); }
            else if (type === 'success') {
                osc.frequency.value = 523;
                osc.type = 'sine';
                gain.gain.value = 0.1;
                osc.start();
                osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
                osc.frequency.setValueAtTime(784, ctx.currentTime + 0.2);
                osc.stop(ctx.currentTime + 0.3);
            }
        } catch (e) {}
    }

    // ===== UTILS =====
    toggleModal(id) {
        const modal = document.getElementById(id);
        const wasHidden = modal.classList.contains('hidden');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        if (wasHidden) modal.classList.remove('hidden');
        this.isPreviewOpen = (id === 'preview-modal' && wasHidden);
    }

    downloadImage(dataUrl, filename) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        a.click();
    }

    timeAgo(ts) {
        const diff = Date.now() - ts;
        if (diff < 60000) return 'Vừa xong';
        if (diff < 3600000) return Math.floor(diff / 60000) + ' phút';
        if (diff < 86400000) return Math.floor(diff / 3600000) + ' giờ';
        return new Date(ts).toLocaleDateString('vi-VN');
    }

    sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

// Start app
window.addEventListener('DOMContentLoaded', () => { window.app = new GestureBooth(); });
